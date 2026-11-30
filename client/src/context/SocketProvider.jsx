import { useState, useEffect, useContext, useRef } from "react";
import { io } from "socket.io-client";
import { SocketContext } from "./SocketContext";
import { AuthContext } from "./AuthContext";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3977";

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const socketRef = useRef(null);
  const { user } = useContext(AuthContext);

  const userId = user?.id || user?._id;

  useEffect(() => {
    const rawToken = sessionStorage.getItem("token") || localStorage.getItem("token");
    const token = rawToken ? rawToken.replace(/^"(.*)"$/, "$1") : null;

    if (!userId || !token) {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      return;
    }

    // Limpiar instancia previa si existe
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
    }

    // Crear conexión Socket.IO
    const activeSocket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      auth: { token },
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      autoConnect: true,
    });

    activeSocket.on("connect_error", (err) => {
      console.warn("Socket connection error:", err.message);
    });

    socketRef.current = activeSocket;

    // Conectar el estado de React únicamente cuando el socket se conecte activamente
    // Esto evita re-renders no deseados y satisface al compilador de React
    activeSocket.on("connect", () => {
      setSocket(activeSocket);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};