const request = require("supertest");
const mongoose = require("mongoose");

jest.mock("../services/emailService");

const app = require("../app");

require("./helpers/setup");

describe("Health and liveness endpoints", () => {
  const originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
    mongoose.connection,
    "readyState"
  );

  function setReadyState(state) {
    Object.defineProperty(mongoose.connection, "readyState", {
      configurable: true,
      get: () => state,
    });
  }

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalReadyStateDescriptor) {
      Object.defineProperty(
        mongoose.connection,
        "readyState",
        originalReadyStateDescriptor
      );
    } else {
      delete mongoose.connection.readyState;
    }
  });

  test("GET /live returns 200 without database connectivity or ping", async () => {
    const commandSpy = jest.spyOn(mongoose.connection.db, "command");
    setReadyState(0);

    const res = await request(app).get("/live");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "alive" });
    expect(commandSpy).not.toHaveBeenCalled();
  });

  test("GET /health returns 200 when database ping succeeds", async () => {
    const commandSpy = jest.spyOn(mongoose.connection.db, "command");

    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "healthy" });
    expect(commandSpy).toHaveBeenCalledTimes(1);
    expect(commandSpy.mock.calls[0][0]).toEqual({ ping: 1 });
    expect(commandSpy.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  test("GET /health returns 503 without calling ping when database is disconnected", async () => {
    const commandSpy = jest.spyOn(mongoose.connection.db, "command");
    setReadyState(0);

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "unhealthy" });
    expect(commandSpy).not.toHaveBeenCalled();
  });

  test("GET /health returns 503 when database ping rejects", async () => {
    jest
      .spyOn(mongoose.connection.db, "command")
      .mockRejectedValue(new Error("MongoDB unavailable"));

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "unhealthy" });
  });

  test("GET /health aborts and returns 503 when database ping exceeds 1000 ms", async () => {
    let observedSignal;
    let abortFired = false;

    jest
      .spyOn(mongoose.connection.db, "command")
      .mockImplementation((cmd, options) => {
        observedSignal = options?.signal;
        return new Promise((resolve, reject) => {
          if (!observedSignal) {
            return reject(new Error("Expected AbortSignal"));
          }
          observedSignal.addEventListener(
            "abort",
            () => {
              abortFired = true;
              reject(observedSignal.reason);
            },
            { once: true }
          );
        });
      });

    const start = Date.now();
    const res = await request(app).get("/health");
    const elapsedMs = Date.now() - start;

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "unhealthy" });
    expect(observedSignal).toBeInstanceOf(AbortSignal);
    expect(observedSignal.aborted).toBe(true);
    expect(observedSignal.reason?.name).toBe("TimeoutError");
    expect(abortFired).toBe(true);
    expect(elapsedMs).toBeGreaterThanOrEqual(900);
    expect(elapsedMs).toBeLessThan(2500);
  });
});
