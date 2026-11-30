const express = require("express");
const router = express.Router();
const {
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability
} = require("../controllers/menu.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");
const upload = require("../middlewares/upload.middleware");

const ADMIN_ROLES = ["ADMIN", "ADMINISTRADOR", "ADMIN_ROLE", "SUPERADMIN"];

router.get("/", getMenuItems);
router.post("/", checkAuth, checkRole(ADMIN_ROLES), upload.single("image"), createMenuItem);
router.put("/:id", checkAuth, checkRole(ADMIN_ROLES), upload.single("image"), updateMenuItem);
router.patch("/:id/toggle", checkAuth, checkRole(ADMIN_ROLES), toggleAvailability);
router.delete("/:id", checkAuth, checkRole(ADMIN_ROLES), deleteMenuItem);

module.exports = router;