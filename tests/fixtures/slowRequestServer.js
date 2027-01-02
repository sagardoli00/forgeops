// Test-only isolated child-process wrapper around the real index.js server.
// Intercepts only /__test/slow in-process without adding any public route to app.js.
const app = require("../../app");

const slowDelayMs = Number(process.env.SLOW_REQUEST_DELAY_MS) || 500;
const originalHandle = app.handle.bind(app);

app.handle = function testInterceptHandle(req, res, next) {
  if (req.url === "/__test/slow") {
    if (process.send) {
      process.send({ type: "request-accepted" });
    }

    const timer = setTimeout(() => {
      if (process.send) {
        process.send({ type: "response-sending" });
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, slow: true }));
      if (process.send) {
        process.send({ type: "response-sent" });
      }
    }, slowDelayMs);

    res.on("close", () => {
      clearTimeout(timer);
    });
    return;
  }

  return originalHandle(req, res, next);
};

// Track server listening port so the parent test can connect to the real HTTP server.
const originalListen = app.listen.bind(app);
app.listen = function testInterceptListen(...args) {
  const server = originalListen(...args);
  server.on("listening", () => {
    const addr = server.address();
    if (process.send) {
      process.send({
        type: "listening",
        port: typeof addr === "object" && addr ? addr.port : args[0],
      });
    }
  });
  return server;
};

// Allow deterministic SIGTERM triggering on Windows where child.kill("SIGTERM")
// forcibly terminates the process without firing Node's SIGTERM listener.
process.on("message", (msg) => {
  if (msg && msg.type === "trigger-sigterm") {
    if (process.send) {
      process.send({ type: "sigterm-emitted" });
    }
    process.emit("SIGTERM", "SIGTERM");
  }
});

// Observe mongoose close and process exit events for shutdown ordering assertions.
const mongoose = require("mongoose");
const originalClose = mongoose.connection.close.bind(mongoose.connection);
mongoose.connection.close = async function testObservedClose(...args) {
  if (process.send) {
    process.send({ type: "mongo-close-start" });
  }
  const result = await originalClose(...args);
  if (process.send) {
    process.send({ type: "mongo-close-done" });
  }
  return result;
};

process.on("exit", (code) => {
  if (process.send) {
    process.send({ type: "process-exit", code });
  }
});

// Start the real application entrypoint.
require("../../index");
