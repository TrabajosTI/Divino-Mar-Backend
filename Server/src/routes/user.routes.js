const express = require("express");
const router = express.Router();
const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser
} = require("../controllers/user.controller");
const { checkAuth } = require("../middlewares/auth.middleware");
const { checkRole } = require("../middlewares/role.middleware");
const upload = require("../middlewares/upload.middleware");

// Obtener todos los usuarios
router.get("/", checkAuth, checkRole(["ADMIN"]), getUsers);

// Obtener un usuario por ID
router.get("/:id", checkAuth, checkRole(["ADMIN"]), getUserById);

// Crear usuario (con avatar)
router.post("/", checkAuth, checkRole(["ADMIN"]), upload.single("avatar"), createUser);

// Actualizar usuario (con avatar opcional)
router.put("/:id", checkAuth, checkRole(["ADMIN"]), upload.single("avatar"), updateUser);

// Eliminar usuario
router.delete("/:id", checkAuth, checkRole(["ADMIN"]), deleteUser);

module.exports = router;