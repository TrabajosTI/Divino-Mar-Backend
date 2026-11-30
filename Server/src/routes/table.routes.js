const express = require("express");
const router = express.Router();
const { createTable, getTables, updateTableStatus, deleteTable } = require("../controllers/table.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");

const ADMIN_ROLES = ["ADMIN", "ADMINISTRADOR", "ADMIN_ROLE", "SUPERADMIN"];

router.get("/", getTables);
router.post("/", checkAuth, checkRole(ADMIN_ROLES), createTable);
router.patch("/:id/status", checkAuth, updateTableStatus);
router.delete("/:id", checkAuth, checkRole(ADMIN_ROLES), deleteTable);

module.exports = router;