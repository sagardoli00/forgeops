require("dotenv").config();

const mongoose = require("mongoose");

const app = require("./app");
const config = require("./config/config");
const logger = require("./config/logger");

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
    
    app.listen(config.port, () => {
      logger.info(`ForgeOps server is running on port ${config.port}`);
    });
  } catch (err) {
    logger.fatal({ err }, "Failed to connect to MongoDB");
    process.exit(1);
  }
}

startServer();

process.on("SIGINT", async () => {
  logger.info("SIGINT received");

  try {
    await mongoose.connection.close();
    logger.info("MongoDB connection closed");
    process.exit(0);
  } catch (err) {
    logger.error({ err }, "Failed to close MongoDB connection");
    process.exit(1);
  }
});

process.on("SIGTERM", async () => {
  logger.info("SIGTERM received");

  try {
    await mongoose.connection.close();
    logger.info("MongoDB connection closed");
    process.exit(0);
  } catch (err) {
    logger.error({ err }, "Failed to close MongoDB connection");
    process.exit(1);
  }
});