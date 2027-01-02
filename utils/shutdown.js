const SHUTDOWN_TIMEOUT_MS = 8000;

let shuttingDown = false;

function isShuttingDown() {
  return shuttingDown;
}

function setShuttingDown(value) {
  shuttingDown = Boolean(value);
}

function closeHttpServer(server) {
  return new Promise((resolve, reject) => {
    server.close((err) => {
      if (err) {
        return reject(err);
      }
      return resolve();
    });

    if (typeof server.closeIdleConnections === "function") {
      server.closeIdleConnections();
    }
  });
}

function createGracefulShutdown({
  getServer,
  closeDatabase,
  logger,
  exit = (code) => process.exit(code),
  timeoutMs = SHUTDOWN_TIMEOUT_MS,
  setShuttingDownFn = setShuttingDown,
}) {
  let shutdownPromise = null;

  return function shutdown(signal) {
    if (shutdownPromise) {
      logger.info({ signal }, "Shutdown already in progress; ignoring duplicate signal");
      return shutdownPromise;
    }

    setShuttingDownFn(true);
    logger.info({ signal, timeoutMs }, "Graceful shutdown started");

    let timedOut = false;
    const deadlineTimer = setTimeout(() => {
      timedOut = true;
      logger.error({ signal, timeoutMs }, "Graceful shutdown deadline exceeded");
      exit(1);
    }, timeoutMs);

    shutdownPromise = (async () => {
      try {
        const server = getServer();
        if (server && server.listening) {
          await closeHttpServer(server);
          if (timedOut) return;
          logger.info("HTTP server closed");
        }

        await closeDatabase();
        if (timedOut) return;
        logger.info("MongoDB connection closed");

        clearTimeout(deadlineTimer);
        exit(0);
      } catch (err) {
        clearTimeout(deadlineTimer);
        logger.error({ err, signal }, "Graceful shutdown failed");
        if (!timedOut) {
          exit(1);
        }
      }
    })();

    return shutdownPromise;
  };
}

module.exports = {
  SHUTDOWN_TIMEOUT_MS,
  isShuttingDown,
  setShuttingDown,
  closeHttpServer,
  createGracefulShutdown,
};
