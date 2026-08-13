const jwt = require("jsonwebtoken")
const config = require("../config/config")

function authMiddleware(req, res, next) {

    const authHeader = req.headers.authorization

if (!authHeader) {
    return res.status(401).json({
    success: false,
    message: "Access Denied",
    });
}

const token = authHeader.split(" ")[1]
 
   try {

    const decoded = jwt.verify(token, config.jwtSecret)

req.user = decoded;

req.log = req.log.child({
  userId: decoded.id || decoded._id,
});

next();

} catch (error) {

    return res.status(401).json({
    success: false,
    message: "Invalid Token",
    });

}

}

module.exports = authMiddleware