const mongoose = require("mongoose");
const Sale = require("../models/Sale");
const Booking = require("../models/Booking");
const Table = require("../models/Table");

const createSale = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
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

    // 3. Liberar la mesa para "Atención al Instante"
    if (targetTableId && mongoose.Types.ObjectId.isValid(targetTableId)) {
      const updatedTable = await Table.findByIdAndUpdate(
        targetTableId,
        { status: "DISPONIBLE" },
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

module.exports = { createSale, getSales };