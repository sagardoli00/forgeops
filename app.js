require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const cors = require("cors");

const userRoutes = require("./routes/userRoutes");
const projectRoutes = require("./routes/projectRoutes");
const organizationRoutes = require("./routes/organizationRoutes");
const errorMiddleware = require("./middleware/errorMiddleware");
const loggerMiddleware = require("./middleware/loggerMiddleware");
const requestIdMiddleware = require("./middleware/requestIdMiddleware");
const healthRoutes = require("./routes/healthRoutes");
const { isShuttingDown } = require("./utils/shutdown");

const app = express();
const mongoose = require("mongoose");

app.get("/debug/disconnect", async (req, res) => {
  await mongoose.disconnect();
  res.send("MongoDB disconnected");
});
app.use(express.json());
app.use(cookieParser());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(helmet());
app.use(requestIdMiddleware);
app.use((req, res, next) => {
  res.setHeader(
    "X-ForgeOps-Release",
    process.env.FORGEOPS_RELEASE_SHA?.trim() || "unknown"
  );
  next();
});
app.use(loggerMiddleware);
app.use((req, res, next) => {
  if (!isShuttingDown()) {
    return next();
  }

  res.setHeader("Connection", "close");
  if (req.path === "/live") {
    return next();
  }
  if (req.path === "/health") {
    return res.status(503).json({ status: "unhealthy" });
  }

  return res.status(503).json({
    success: false,
    message: "Server is shutting down",
  });
});

app.use(userRoutes);
app.use("/projects", projectRoutes);
app.use("/organizations", organizationRoutes);
app.use(healthRoutes);

app.get("/", (req, res) => {
  res.send("Welcome to ForgeOps");
});


app.use(errorMiddleware);

module.exports = app;
