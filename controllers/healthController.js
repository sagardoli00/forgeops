const mongoose = require("mongoose");
const { isShuttingDown } = require("../utils/shutdown");

const HEALTH_PING_TIMEOUT_MS = 1000;

function live(req, res) {
    return res.status(200).json({
        status: "alive",
    });
}

async function health(req, res) {
    if (
        isShuttingDown() ||
        mongoose.connection.readyState !== 1 ||
        !mongoose.connection.db
    ) {
        return res.status(503).json({
            status: "unhealthy",
        });
    }

    try {
        const result = await mongoose.connection.db.command(
            { ping: 1 },
            { signal: AbortSignal.timeout(HEALTH_PING_TIMEOUT_MS) }
        );

        if (result?.ok === 1) {
            return res.status(200).json({
                status: "healthy",
            });
        }

        return res.status(503).json({
            status: "unhealthy",
        });
    } catch (error) {
        return res.status(503).json({
            status: "unhealthy",
        });
    }
}

module.exports = {
    live,
    health,
};
