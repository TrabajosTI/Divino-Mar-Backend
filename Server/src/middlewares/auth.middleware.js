const jwt = require("jsonwebtoken");

const checkAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ status: "error", msg: "Token no proporcionado o formato inválido." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

    const userData = decoded.user || decoded;
    const userRole = typeof userData.role === "object" ? userData.role?.name : userData.role;

    req.user = {
      ...userData,
      _id: userData._id || userData.id,
      id: userData.id || userData._id,
      role: userRole ? String(userRole).toUpperCase() : "CLIENT"
    };

    next();
  } catch (error) {
    return res.status(401).json({ status: "error", msg: "Token inválido o expirado." });
  }
};

module.exports = { checkAuth };