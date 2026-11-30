const express = require("express");
const router = express.Router();
const { createSale, getSales } = require("../controllers/sale.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");

router.post("/", checkAuth, checkRole(["ADMIN", "RECEPTION"]), createSale);
router.get("/", checkAuth, checkRole(["ADMIN", "RECEPTION"]), getSales);

module.exports = router;