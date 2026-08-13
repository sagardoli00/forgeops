const pinoHttp = require("pino-http");
const logger = require("../config/logger");

const loggerMiddleware = pinoHttp({
  logger,
   
  customProps(req) {
  return {
    requestId: req.requestId,
    userId: req.user?._id || req.user?.id || null,
  };
},

  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },

  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} completed`;
  },

  customErrorMessage(req, res, err) {
    return err ? err.message : `${req.method} ${req.url} failed`;
  },

  

  serializers: {
    req(req) {
      return {
        method: req.method,
        url: req.url,
        ip: req.ip,
      };
    },

    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});

module.exports = loggerMiddleware;