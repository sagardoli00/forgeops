const { fork } = require("child_process");
const http = require("http");
const net = require("net");
const path = require("path");
const mongoose = require("mongoose");
const request = require("supertest");

jest.mock("../services/emailService");

const app = require("../app");
const { getTestMongoUri } = require("./helpers/db");
const {
  SHUTDOWN_TIMEOUT_MS,
  setShuttingDown,
  createGracefulShutdown,
} = require("../utils/shutdown");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });
}

function createStubLogger() {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}

describe("Graceful shutdown", () => {
  afterEach(() => {
    setShuttingDown(false);
    jest.restoreAllMocks();
  });

  test("configures an 8000 ms shutdown deadline constant", () => {
    expect(SHUTDOWN_TIMEOUT_MS).toBe(8000);
  });

  test("completes an in-flight slow HTTP request before closing MongoDB on SIGTERM", async () => {
    const port = await getFreePort();
    const events = [];
    const fixturePath = path.join(__dirname, "fixtures", "slowRequestServer.js");

    const child = fork(fixturePath, [], {
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: String(port),
        MONGO_URI: getTestMongoUri(),
        TEST_MONGO_URI: getTestMongoUri(),
        JWT_SECRET: "forgeops-test-jwt-secret",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "2525",
        SMTP_USER: "test@example.com",
        SMTP_PASS: "test-pass",
        EMAIL_FROM: "noreply@forgeops.test",
        CLIENT_URL: "http://localhost:5173",
        SLOW_REQUEST_DELAY_MS: "500",
      },
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });

    child.on("message", (msg) => {
      events.push(msg.type);
    });

    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Child server failed to listen")),
        5000
      );
      child.on("message", (msg) => {
        if (msg.type === "listening") {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Child exited early with code ${code}`));
      });
    });

    const httpResult = new Promise((resolve) => {
      const req = http.get(
        { host: "127.0.0.1", port, path: "/__test/slow" },
        (res) => {
          let body = "";
          res.on("data", (chunk) => {
            body += chunk;
          });
          res.on("end", () => {
            resolve({ ok: true, status: res.statusCode, body });
          });
          res.on("aborted", () => {
            resolve({ ok: false, error: "aborted" });
          });
        }
      );
      req.on("error", (err) => {
        resolve({ ok: false, error: err.code || err.message });
      });
    });

    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Slow request was not accepted")),
        3000
      );
      child.on("message", (msg) => {
        if (msg.type === "request-accepted") {
          clearTimeout(timer);
          resolve();
        }
      });
    });

    if (process.platform === "win32") {
      child.send({ type: "trigger-sigterm" });
    } else {
      child.kill("SIGTERM");
    }

    const [response, exitCode] = await Promise.all([
      httpResult,
      new Promise((resolve) => child.once("exit", (code) => resolve(code))),
    ]);

    expect(response.ok).toBe(true);
    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ ok: true, slow: true });
    expect(exitCode).toBe(0);

    const acceptedIdx = events.indexOf("request-accepted");
    const responseSentIdx = events.indexOf("response-sent");
    const mongoCloseStartIdx = events.indexOf("mongo-close-start");
    const mongoCloseDoneIdx = events.indexOf("mongo-close-done");

    expect(acceptedIdx).toBeGreaterThanOrEqual(0);
    expect(responseSentIdx).toBeGreaterThan(acceptedIdx);
    expect(mongoCloseStartIdx).toBeGreaterThan(responseSentIdx);
    expect(mongoCloseDoneIdx).toBeGreaterThan(mongoCloseStartIdx);
  }, 15000);

  test("drains HTTP server before closing MongoDB and clears deadline timer", async () => {
    const order = [];
    const logger = createStubLogger();
    const exit = jest.fn();
    let releaseClose;

    const server = {
      listening: true,
      closeIdleConnections: jest.fn(() => {
        order.push("close-idle-connections");
      }),
      close: jest.fn((cb) => {
        order.push("http-close-start");
        releaseClose = () => {
          order.push("http-close-done");
          cb();
        };
      }),
    };

    const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

    const shutdown = createGracefulShutdown({
      getServer: () => server,
      closeDatabase: jest.fn(async () => {
        order.push("mongo-close-start");
        order.push("mongo-close-done");
      }),
      logger,
      exit,
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
      setShuttingDownFn: (value) => order.push(`shutting-down:${value}`),
    });

    const promise = shutdown("SIGTERM");
    await Promise.resolve();

    // MongoDB must not close while HTTP draining is still pending.
    expect(order).not.toContain("mongo-close-start");
    expect(server.closeIdleConnections).toHaveBeenCalledTimes(1);

    releaseClose();
    await promise;

    expect(order).toEqual([
      "shutting-down:true",
      "http-close-start",
      "close-idle-connections",
      "http-close-done",
      "mongo-close-start",
      "mongo-close-done",
    ]);
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
  });

  test("handles duplicate termination signals idempotently", async () => {
    const logger = createStubLogger();
    const exit = jest.fn();
    let finishHttpClose;

    const server = {
      listening: true,
      closeIdleConnections: jest.fn(),
      close: jest.fn((cb) => {
        finishHttpClose = cb;
      }),
    };

    const closeDatabase = jest.fn().mockResolvedValue(undefined);

    const shutdown = createGracefulShutdown({
      getServer: () => server,
      closeDatabase,
      logger,
      exit,
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    });

    const first = shutdown("SIGTERM");
    const second = shutdown("SIGINT");

    expect(second).toBe(first);
    finishHttpClose();
    await Promise.all([first, second]);

    expect(server.close).toHaveBeenCalledTimes(1);
    expect(closeDatabase).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    expect(logger.info).toHaveBeenCalledWith(
      { signal: "SIGINT" },
      "Shutdown already in progress; ignoring duplicate signal"
    );
  });

  test("returns 503 for readiness and new business requests during shutdown while preserving /live", async () => {
    const pingSpy = mongoose.connection.db
      ? jest.spyOn(mongoose.connection.db, "command")
      : null;

    setShuttingDown(true);

    const healthRes = await request(app).get("/health");
    expect(healthRes.status).toBe(503);
    expect(healthRes.body).toEqual({ status: "unhealthy" });
    expect(healthRes.headers.connection).toBe("close");
    if (pingSpy) {
      expect(pingSpy).not.toHaveBeenCalled();
    }

    const rootRes = await request(app).get("/");
    expect(rootRes.status).toBe(503);
    expect(rootRes.body).toEqual({
      success: false,
      message: "Server is shutting down",
    });
    expect(rootRes.headers.connection).toBe("close");

    const liveRes = await request(app).get("/live");
    expect(liveRes.status).toBe(200);
    expect(liveRes.body).toEqual({ status: "alive" });
    expect(liveRes.headers.connection).toBe("close");
  });

  test("logs error and exits nonzero when shutdown deadline expires", async () => {
    const logger = createStubLogger();
    const exit = jest.fn();
    const closeDatabase = jest.fn().mockResolvedValue(undefined);

    const server = {
      listening: true,
      closeIdleConnections: jest.fn(),
      close: jest.fn(() => {
        // Intentionally never invoke callback to simulate stalled HTTP draining.
      }),
    };

    const shutdown = createGracefulShutdown({
      getServer: () => server,
      closeDatabase,
      logger,
      exit,
      timeoutMs: 80,
    });

    shutdown("SIGTERM");

    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(logger.error).toHaveBeenCalledWith(
      { signal: "SIGTERM", timeoutMs: 80 },
      "Graceful shutdown deadline exceeded"
    );
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(closeDatabase).not.toHaveBeenCalled();
  });

  test("keeps the shutdown deadline timer referenced and clears it after cleanup", async () => {
    const logger = createStubLogger();
    const exit = jest.fn();
    const unrefSpy = jest.fn();
    const realSetTimeout = global.setTimeout;
    const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

    jest.spyOn(global, "setTimeout").mockImplementation((fn, ms, ...args) => {
      const handle = realSetTimeout(fn, ms, ...args);
      handle.unref = unrefSpy;
      return handle;
    });

    const shutdown = createGracefulShutdown({
      getServer: () => null,
      closeDatabase: jest.fn().mockResolvedValue(undefined),
      logger,
      exit,
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    });

    await shutdown("SIGTERM");

    expect(unrefSpy).not.toHaveBeenCalled();
    expect(clearTimeoutSpy).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
  });

  test("registers signal handlers before startServer and skips app.listen if SIGTERM arrives during connect", async () => {
    const events = [];
    let resolveConnect;
    const registeredHandlers = {};

    const originalOn = process.on.bind(process);
    const onSpy = jest
      .spyOn(process, "on")
      .mockImplementation((event, handler) => {
        if (event === "SIGINT" || event === "SIGTERM") {
          events.push(`on:${event}`);
          registeredHandlers[event] = handler;
          return process;
        }
        return originalOn(event, handler);
      });
    const exitSpy = jest.spyOn(process, "exit").mockImplementation(() => {});

    let mockApp;
    let mockMongoose;
    jest.isolateModules(() => {
      const isolatedLogger = require("../config/logger");
      jest.spyOn(isolatedLogger, "info").mockImplementation(() => {});
      jest.spyOn(isolatedLogger, "warn").mockImplementation(() => {});
      jest.spyOn(isolatedLogger, "error").mockImplementation(() => {});
      jest.spyOn(isolatedLogger, "fatal").mockImplementation(() => {});
      mockMongoose = require("mongoose");
      jest.spyOn(mockMongoose, "connect").mockImplementation(() => {
        events.push("mongoose.connect");
        return new Promise((resolve) => {
          resolveConnect = resolve;
        });
      });
      jest
        .spyOn(mockMongoose.connection, "close")
        .mockResolvedValue(undefined);
      mockApp = require("../app");
      jest.spyOn(mockApp, "listen").mockImplementation(() => {
        events.push("app.listen");
        return { listening: true, close: (cb) => cb() };
      });

      require("../index");
    });

    expect(events.indexOf("on:SIGINT")).toBeGreaterThanOrEqual(0);
    expect(events.indexOf("on:SIGTERM")).toBeGreaterThanOrEqual(0);
    expect(events.indexOf("on:SIGTERM")).toBeLessThan(
      events.indexOf("mongoose.connect")
    );

    registeredHandlers.SIGTERM();
    resolveConnect();
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockApp.listen).not.toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledWith(0);

    onSpy.mockRestore();
  });

  test("does not fatally exit from startup catch path when connect rejects during shutdown", async () => {
    let rejectConnect;
    let mockLogger;
    let mockApp;
    const registeredHandlers = {};

    const originalOn = process.on.bind(process);
    const onSpy = jest
      .spyOn(process, "on")
      .mockImplementation((event, handler) => {
        if (event === "SIGINT" || event === "SIGTERM") {
          registeredHandlers[event] = handler;
          return process;
        }
        return originalOn(event, handler);
      });
    const exitSpy = jest.spyOn(process, "exit").mockImplementation(() => {});

    jest.isolateModules(() => {
      mockLogger = require("../config/logger");
      jest.spyOn(mockLogger, "info").mockImplementation(() => {});
      jest.spyOn(mockLogger, "warn").mockImplementation(() => {});
      jest.spyOn(mockLogger, "error").mockImplementation(() => {});
      jest.spyOn(mockLogger, "fatal").mockImplementation(() => {});
      const mockMongoose = require("mongoose");
      jest.spyOn(mockMongoose, "connect").mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            rejectConnect = reject;
          })
      );
      jest
        .spyOn(mockMongoose.connection, "close")
        .mockResolvedValue(undefined);
      mockApp = require("../app");
      jest.spyOn(mockApp, "listen").mockImplementation(() => ({
        listening: true,
        close: (cb) => cb(),
      }));

      require("../index");
    });

    registeredHandlers.SIGTERM();
    rejectConnect(new Error("Connection aborted by shutdown"));
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockApp.listen).not.toHaveBeenCalled();
    expect(mockLogger.fatal).not.toHaveBeenCalled();
    expect(exitSpy).not.toHaveBeenCalledWith(1);

    onSpy.mockRestore();
  });
});
