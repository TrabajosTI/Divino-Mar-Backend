const Table = require("../models/Table");
const MenuItem = require("../models/MenuItem");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");

const getDashboardStats = async (req, res) => {
  try {
    const totalTables = await Table.countDocuments();
    const occupiedTables = await Table.countDocuments({
      status: { $in: ["OCUPADA", "OCCUPIED"] }
    });
    const percentage = totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0;

    const activeDishes = await MenuItem.countDocuments({ available: true });

    const receptionists = await User.countDocuments({ 
      role: { $in: ["RECEPTION", "RECEPCIONISTA", "STAFF"] }, 
      isLogged: true 
    });

    return res.status(200).json({
      status: "success",
      stats: {
        tables: { occupied: occupiedTables, total: totalTables, percentage },
        menu: { activeDishes },
        staff: { receptionists }
      }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 });
    return res.status(200).json({
      status: "success",
      data: logs
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = { getDashboardStats, getAuditLogs };