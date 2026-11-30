const mongoose = require("mongoose");

const saleSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    table: { type: mongoose.Schema.Types.ObjectId, ref: "Table", default: null },
    tableNumber: { type: String, required: true },
    items: [
      {
        menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: false },
        name: { type: String, required: true },
        price: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
        subtotal: { type: Number, required: true }
      }
    ],
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ["EFECTIVO", "YAPE", "PLIN", "TARJETA", "Efectivo", "Yape / Plin", "Tarjeta de Débito/Crédito", "Transferencia Bancaria"],
      required: true
    },
    invoiceType: { 
      type: String, 
      enum: ["Sin Comprobante", "Boleta", "Factura"], 
      default: "Sin Comprobante" 
    },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Sale", saleSchema);