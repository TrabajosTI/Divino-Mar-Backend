const mongoose = require("mongoose");
const User = require("../models/User");

const connectDB = async () => {
  try {
    if (!process.env.DB_URI) {
      throw new Error("La variable de entorno DB_URI no está definida en el archivo .env");
    }

    const conn = await mongoose.connect(process.env.DB_URI);
    console.log(`🟢 MongoDB Conectado: ${conn.connection.host}`);

    // Limpia y reinicia las sesiones activas al iniciar el servidor
    await User.updateMany({}, { $set: { isLogged: false } });
    console.log("🧹 Estado de sesiones (isLogged) reiniciado a false.");
  } catch (error) {
    console.error(`❌ Error de conexión BD: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;