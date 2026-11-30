const { Server } = require("socket.io");

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST", "PUT", "DELETE", "PATCH"] }
  });

  io.on("connection", (socket) => {
    console.log(`⚡ WebSocket cliente conectado: ${socket.id}`);
    socket.on("disconnect", () => console.log(`❌ WebSocket desconectado: ${socket.id}`));
  });

  return io;
};

const getIO = () => {
  if (!io) throw new Error("Socket.io no ha sido inicializado.");
  return io;
};

module.exports = { initSocket, getIO };