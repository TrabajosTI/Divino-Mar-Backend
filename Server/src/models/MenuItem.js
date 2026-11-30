const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    category: {
      type: String,
      enum: ["BUFFET_FRIO", "BUFFET_CALIENTE", "MARISCOS", "POSTRES", "LICORES", "BEBIDAS", "PROMOS_COMBOS"],
      required: true
    },
    imageUrl: { type: String, default: "" },
    available: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("MenuItem", menuItemSchema);