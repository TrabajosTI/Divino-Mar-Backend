const mongoose = require("mongoose");

const tableSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true },
    capacity: { type: Number, required: true },
    zone: {
      type: String,
      enum: ["SALON_PRINCIPAL", "TERRAZA_MAR", "ZONA_FAMILIAR"],
      default: "SALON_PRINCIPAL"
    },
    status: {
      type: String,
      enum: [
        "DISPONIBLE", 
        "AVAILABLE", 
        "OCUPADA", 
        "OCCUPIED", 
        "RESERVADA", 
        "RESERVED", 
        "LIMPIEZA"
      ],
      default: "DISPONIBLE"
    },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Table", tableSchema);