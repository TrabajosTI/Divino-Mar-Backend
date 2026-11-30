const express = require("express");
const router = express.Router();
const { 
  register, 
  login, 
  logout, 
  refreshAccessToken, 
  getMe 
} = require("../controllers/auth.controller");
const { checkAuth } = require("../middlewares/auth.middleware");

router.post("/register", register);
router.post("/login", login);
router.post("/logout", checkAuth, logout);
router.post("/refresh-access-token", refreshAccessToken);
router.get("/me", checkAuth, getMe);

module.exports = router;