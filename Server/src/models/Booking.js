const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    client: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      default: null 
    },
    table: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Table", 
      default: null 
    },
    tableIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Table"
    }],
    isFullVenue: {
      type: Boolean,
      default: false
    },
    bookingDate: { 
      type: String, 
      default: () => new Date().toISOString().split("T")[0] // Si no viene, pone la fecha de hoy
    }, 
    startTime: { 
      type: String, 
      default: () => new Date().toTimeString().slice(0, 5) // Si no viene, pone la hora actual (HH:mm)
    }, 
    endTime: { 
      type: String, 
      default: "23:59" // Asegura un horario de fin automático sin dar error
    }, 
    guestsCount: { 
      type: Number, 
      default: 1, 
      min: 1 
    },
    eventType: { 
      type: String, 
      default: "Casual" 
    },
    serviceType: { 
      type: String, 
      default: "A la Carta" 
    },
    
    // CAMPOS DE COBRO Y COMPROBANTE
    totalPrice: { 
      type: Number, 
      default: 0 
    },
    advancePayment: { 
      type: Number, 
      default: 0 
    },
    paymentMethod: { 
      type: String, 
      enum: ["Efectivo", "Yape / Plin", "Tarjeta de Débito/Crédito", "Transferencia Bancaria"], 
      default: "Efectivo" 
    },
    invoiceType: { 
      type: String, 
      enum: ["Sin Comprobante", "Boleta", "Factura"], 
      default: "Sin Comprobante" 
    },
    
    specialRequests: { 
      type: String, 
      default: "" 
    },
    status: {
      type: String,
      enum: ["PENDIENTE", "CONFIRMADA", "EN_SALON", "INGRESADO", "COMPLETADA", "CANCELADA"],
      default: "PENDIENTE"
    },
    walkInDetails: {
      name: { type: String, default: "Cliente Presencial" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      docType: { type: String, default: "DNI" },
      docNumber: { type: String, default: "" }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booking", bookingSchema);