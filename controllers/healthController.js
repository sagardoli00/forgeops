const mongoose = require("mongoose");

function health(req, res) {
    if (mongoose.connection.readyState === 1) {
        return res.status(200).json({
            status: "healthy",
        });
    }

    return res.status(503).json({
        status: "unhealthy",
    });
}

module.exports = {
    health,
};