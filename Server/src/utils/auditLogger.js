const AuditLog = require("../models/AuditLog");

const logAudit = async (action, details, userEmail = "Sistema") => {
  try {
    await AuditLog.create({
      action,
      details,
      user: userEmail,
    });
  } catch (error) {
    console.error("🔥 Error al guardar log de auditoría:", error.message);
  }
};

module.exports = logAudit;