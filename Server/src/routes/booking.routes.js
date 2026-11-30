const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const { 
  createBooking, 
  getBookings, 
  updateBookingStatus, 
  verifyBookingAndCheckIn 
} = require("../controllers/booking.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");

const allowedRoles = [
  "ADMIN", "RECEPTION", "RECEPCION", "RECEPCIONISTA", 
  "admin", "reception", "recepcion", "recepcinista"
];

// Middleware de autenticación opcional seguro sin interrupción de peticiones
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
      req.user = decoded;
    } catch (err) {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
};

// Rutas de Reservas
router.post("/", optionalAuth, createBooking);

router.get("/", checkAuth, checkRole(allowedRoles), getBookings);

router.patch("/:id", checkAuth, checkRole(allowedRoles), updateBookingStatus);
router.patch("/:id/status", checkAuth, checkRole(allowedRoles), updateBookingStatus);

router.patch("/verify/:bookingId", checkAuth, checkRole(allowedRoles), verifyBookingAndCheckIn);

module.exports = router;