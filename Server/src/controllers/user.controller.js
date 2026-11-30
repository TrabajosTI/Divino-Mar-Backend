const mongoose = require("mongoose");
const userService = require("../services/user.service");

const getUsers = async (req, res) => {
  try {
    const users = await userService.getAllUsers();
    return res.status(200).json({ status: "success", users });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID proporcionado no es válido." });
    }

    const user = await userService.getUserById(id);
    if (!user) {
      return res.status(404).json({ status: "error", msg: "Usuario no encontrado." });
    }

    return res.status(200).json({ status: "success", user });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const createUser = async (req, res) => {
  try {
    // CORRECCIÓN: Si no hay archivo subido, asigna una imagen por defecto
    const avatarPath = req.file
      ? `/uploads/avatars/${req.file.filename}`
      : "/uploads/avatars/default.png";

    const userData = { ...req.body, avatar: avatarPath };

    const user = await userService.createUser(userData);
    return res.status(201).json({ status: "success", user });
  } catch (error) {
    return res.status(400).json({ status: "error", msg: error.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID proporcionado no es válido." });
    }

    const updateData = { ...req.body };
    if (req.file) {
      updateData.avatar = `/uploads/avatars/${req.file.filename}`;
    }

    const updatedUser = await userService.updateUser(id, updateData);
    if (!updatedUser) {
      return res.status(404).json({ status: "error", msg: "Usuario no encontrado." });
    }

    return res.status(200).json({ status: "success", user: updatedUser });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID proporcionado no es válido." });
    }

    const deletedUser = await userService.deleteUser(id);
    if (!deletedUser) {
      return res.status(404).json({ status: "error", msg: "Usuario no encontrado." });
    }

    return res.status(200).json({ status: "success", msg: "Usuario eliminado correctamente." });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser
};