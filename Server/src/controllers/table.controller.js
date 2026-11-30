const mongoose = require("mongoose");
const Table = require("../models/Table");
const Sale = require("../models/Sale");
const Booking = require("../models/Booking");
const logAudit = require("../utils/auditLogger");

/* ==========================================================================
   CONTROLADOR DE MESAS (TABLES)
   ========================================================================== */

const createTable = async (req, res) => {
  try {
    const { number, capacity, zone, status, position } = req.body;

    const existingTable = await Table.findOne({ number });
    if (existingTable) {
      return res.status(400).json({ status: "error", msg: "El número de mesa ya está registrado." });
    }

    const table = new Table({
      number,
      capacity,
      zone,
      status: status || "AVAILABLE", // Por defecto AVAILABLE si no viene uno
      position
    });

    await table.save();

    await logAudit("CREAR_MESA", `Se registró la Mesa N°${table.number} en la zona ${table.zone}`, req.user?.email);

    return res.status(201).json({ status: "success", table });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const getTables = async (req, res) => {
  try {
    const tables = await Table.find().sort({ number: 1 });
    return res.status(200).json({ status: "success", tables });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const updateTableStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID de la mesa no es válido." });
    }

    // Normalización: Si mandan "DISPONIBLE" se guarda como "AVAILABLE"
    const newStatus = status === "DISPONIBLE" ? "AVAILABLE" : status;

    const table = await Table.findByIdAndUpdate(id, { status: newStatus }, { new: true });

    if (!table) {
      return res.status(404).json({ status: "error", msg: "Mesa no encontrada." });
    }

    const io = req.app.get("io");
    if (io) io.emit("table_updated", table);

    await logAudit("CAMBIO_ESTADO_MESA", `Mesa N°${table.number} cambió su estado a ${newStatus}`, req.user?.email);

    return res.status(200).json({ status: "success", table });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const deleteTable = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID de la mesa no es válido." });
    }

    const table = await Table.findByIdAndDelete(id);

    if (!table) {
      return res.status(404).json({ status: "error", msg: "Mesa no encontrada." });
    }

    await logAudit("ELIMINAR_MESA", `Se eliminó la Mesa N°${table.number}`, req.user?.email);

    return res.status(200).json({ status: "success", msg: "Mesa eliminada correctamente." });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

/* ==========================================================================
   CONTROLADOR DE VENTAS (SALES)
   ========================================================================== */

const createSale = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || null;
    const { 
      booking, 
      bookingId, 
      client, 
      table, 
      tableId, 
      tableNumber, 
      items, 
      totalAmount, 
      paymentMethod, 
      invoiceType 
    } = req.body;

    const targetBookingId = bookingId || booking || null;
    const targetTableId = tableId || table || null;

    // 1. Crear el registro de Venta
    const newSale = new Sale({
      booking: targetBookingId && mongoose.Types.ObjectId.isValid(targetBookingId) ? targetBookingId : null,
      client: client && mongoose.Types.ObjectId.isValid(client) ? client : null,
      table: targetTableId && mongoose.Types.ObjectId.isValid(targetTableId) ? targetTableId : null,
      tableNumber: String(tableNumber || "Sin Mesa"),
      items: items || [],
      totalAmount: Number(totalAmount || 0),
      paymentMethod: paymentMethod || "EFECTIVO",
      invoiceType: invoiceType || "Sin Comprobante",
      processedBy: userId
    });

    await newSale.save();

    // 2. Si hay reserva/ocupación vinculada, marcarla como COMPLETADA
    if (targetBookingId && mongoose.Types.ObjectId.isValid(targetBookingId)) {
      const updatedBooking = await Booking.findByIdAndUpdate(
        targetBookingId,
        { status: "COMPLETADA" },
        { new: true }
      );

      const io = req.app.get("io");
      if (io && updatedBooking) {
        io.emit("booking_updated", updatedBooking);
      }
    }

    // 3. Liberar la mesa para "Atención al Instante" (Cambiado a 'AVAILABLE')
    if (targetTableId && mongoose.Types.ObjectId.isValid(targetTableId)) {
      const updatedTable = await Table.findByIdAndUpdate(
        targetTableId,
        { status: "AVAILABLE" },
        { new: true }
      );

      const io = req.app.get("io");
      if (io && updatedTable) {
        io.emit("table_updated", updatedTable);
      }
    }

    // 4. Notificar la venta generada por WebSockets
    const io = req.app.get("io");
    if (io) io.emit("sale_created", newSale);

    return res.status(201).json({ status: "success", sale: newSale });
  } catch (error) {
    console.error("🔥 Error en createSale:", error);
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const getSales = async (req, res) => {
  try {
    const sales = await Sale.find()
      .populate("client", "firstname lastname email")
      .populate("items.menuItem", "name price category")
      .populate("processedBy", "firstname lastname role")
      .populate("booking")
      .sort({ createdAt: -1 });

    return res.status(200).json({ status: "success", sales });
  } catch (error) {
    console.error("🔥 Error en getSales:", error);
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = { 
  createTable, 
  getTables, 
  updateTableStatus, 
  deleteTable, 
  createSale, 
  getSales 
};