const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const MenuItem = require("../models/MenuItem");
const logAudit = require("../utils/auditLogger");

const deleteLocalImageIfExists = (imageUrl) => {
  if (!imageUrl || !imageUrl.startsWith("/uploads/")) return;
  const fullPath = path.join(process.cwd(), imageUrl.replace(/^\//, ""));
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, (err) => {
      if (err) console.warn("No se pudo eliminar imagen anterior:", err.message);
    });
  }
};

const getMenuItems = async (req, res) => {
  try {
    const { category, available } = req.query;
    const filter = {};

    if (category) filter.category = category;
    if (available !== undefined) filter.available = available === "true";

    const items = await MenuItem.find(filter).sort({ category: 1, title: 1 });
    return res.status(200).json({ status: "success", items });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const createMenuItem = async (req, res) => {
  try {
    const imagePath = req.file
      ? `/uploads/dishes/${req.file.filename}`
      : req.body.imageUrl || "";

    const newItem = new MenuItem({
      ...req.body,
      imageUrl: imagePath
    });

    await newItem.save();

    const io = req.app.get("io");
    if (io) io.emit("menu_item_created", newItem);

    await logAudit(
      "CREAR_PLATO",
      `Se agregó el platillo '${newItem.title || newItem.name}' al menú`,
      req.user?.email
    );

    return res.status(201).json({ status: "success", item: newItem });
  } catch (error) {
    return res.status(400).json({ status: "error", msg: error.message });
  }
};

const updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID del platillo no es válido." });
    }

    const existingItem = await MenuItem.findById(id);
    if (!existingItem) {
      return res.status(404).json({ status: "error", msg: "Platillo no encontrado." });
    }

    const updateData = { ...req.body };

    // Si se subió una imagen nueva, reemplazar ruta y limpiar la anterior
    if (req.file) {
      deleteLocalImageIfExists(existingItem.imageUrl);
      updateData.imageUrl = `/uploads/dishes/${req.file.filename}`;
    }

    const updatedItem = await MenuItem.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    const io = req.app.get("io");
    if (io) io.emit("menu_item_updated", updatedItem);

    await logAudit(
      "ACTUALIZAR_PLATO",
      `Se actualizó el platillo '${updatedItem.title || updatedItem.name}'`,
      req.user?.email
    );

    return res.status(200).json({ status: "success", item: updatedItem });
  } catch (error) {
    return res.status(400).json({ status: "error", msg: error.message });
  }
};

const deleteMenuItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID del platillo no es válido." });
    }

    const deletedItem = await MenuItem.findByIdAndDelete(id);
    if (!deletedItem) {
      return res.status(404).json({ status: "error", msg: "Platillo no encontrado." });
    }

    deleteLocalImageIfExists(deletedItem.imageUrl);

    const io = req.app.get("io");
    if (io) io.emit("menu_item_deleted", id);

    await logAudit(
      "ELIMINAR_PLATO",
      `Se eliminó el platillo '${deletedItem.title || deletedItem.name}' del menú`,
      req.user?.email
    );

    return res.status(200).json({
      status: "success",
      msg: "Platillo eliminado correctamente."
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const toggleAvailability = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID del platillo no es válido." });
    }

    const item = await MenuItem.findById(id);
    if (!item) {
      return res.status(404).json({ status: "error", msg: "Platillo no encontrado." });
    }

    item.available = !item.available;
    await item.save();

    const io = req.app.get("io");
    if (io) io.emit("menu_item_updated", item);

    const estado = item.available ? "Disponible" : "No disponible";
    await logAudit(
      "CAMBIO_ESTADO_PLATO",
      `Platillo '${item.title || item.name}' cambió a ${estado}`,
      req.user?.email
    );

    return res.status(200).json({ status: "success", item });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = {
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability
};