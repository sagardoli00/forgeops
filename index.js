require("dotenv").config();

const mongoose = require("mongoose");

const app = require("./app");
const config = require("./config/config");
const logger = require("./config/logger");
const {
  SHUTDOWN_TIMEOUT_MS,
  isShuttingDown,
  createGracefulShutdown,
} = require("./utils/shutdown");

let server = null;

mongoose.connection.on("connected", () => {
  logger.info("MongoDB connected");
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});

mongoose.connection.on("reconnected", () => {
  logger.info("MongoDB reconnected");
});

mongoose.connection.on("error", (err) => {
  logger.error({ err }, "MongoDB connection error");
});

async function startServer() {
  try {
    await mongoose.connect(config.mongoUri);

    if (isShuttingDown()) {
      logger.info(
        "Shutdown in progress after MongoDB connect; skipping HTTP server start"
      );
      return;
    }

    server = app.listen(config.port, () => {
      logger.info(`ForgeOps server is running on port ${config.port}`);
    });
  } catch (err) {
    if (isShuttingDown()) {
      logger.info(
        { err },
        "Ignoring startup error because shutdown is in progress"
      );
      return;
    }

    logger.fatal({ err }, "Failed to connect to MongoDB");
    process.exit(1);
  }
}

const shutdown = createGracefulShutdown({
  getServer: () => server,
  closeDatabase: async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  },
  logger,
  timeoutMs: SHUTDOWN_TIMEOUT_MS,
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
