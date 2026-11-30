const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    firstname: { type: String, required: true, trim: true },
    lastname: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    password: { type: String, required: true },
    phone: { type: String, default: "", trim: true },
    avatar: { type: String, default: "" },
    role: {
      type: String,
      enum: ["ADMIN", "RECEPTION", "WAITER", "CLIENT"],
      default: "CLIENT"
    },
    isActive: { type: Boolean, default: true }, // Para habilitar o inhabilitar personal
    isLogged: { type: Boolean, default: false } // 👈 Esencial para el conteo de personal activo
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);