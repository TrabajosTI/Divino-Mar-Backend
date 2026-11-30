const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    details: { type: String },
    user: { type: String, default: "Sistema" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);