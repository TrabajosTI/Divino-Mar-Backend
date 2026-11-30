const express = require("express");
const router = express.Router();
const { getDashboardStats, getAuditLogs } = require("../controllers/report.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");

const ADMIN_ROLES = ["ADMIN", "ADMINISTRADOR", "ADMIN_ROLE", "SUPERADMIN"];

router.get("/dashboard", checkAuth, checkRole(ADMIN_ROLES), getDashboardStats);
router.get("/audit", checkAuth, checkRole(ADMIN_ROLES), getAuditLogs);

module.exports = router;