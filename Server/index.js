require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const app = require('./app');
const User = require('./src/models/User'); // Ajusta a './models/User' si no usas la carpeta src
const { initSocket } = require('./src/config/socket');

const PORT = process.env.PORT || 3977;
const DB_URI = process.env.DB_URI;

const server = http.createServer(app);

// Inicializar Sockets
const io = initSocket(server);
app.set('io', io);

// Conexión y arranque unificado
const startServer = async () => {
  try {
    if (!DB_URI) {
      throw new Error("La variable DB_URI no está definida en el archivo .env");
    }

    const conn = await mongoose.connect(DB_URI);
    console.log(`🟢 Conexión exitosa a MongoDB Atlas: ${conn.connection.host}`);

    // Reiniciar estados de sesión
    await User.updateMany({}, { $set: { isLogged: false } });
    console.log("🧹 Estado de sesiones (isLogged) reiniciado a false.");

    server.listen(PORT, () => {
      console.log(`🚀 Servidor Divino Mar en: http://localhost:${PORT}`);
      console.log(`🌐 Health check: http://localhost:${PORT}/api/v1/health`);
    });
  } catch (error) {
    console.error('❌ Error fatal al iniciar el servidor:', error.message);
    process.exit(1);
  }
};

startServer();