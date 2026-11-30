import { useState, useEffect } from "react";
import { AuthContext } from "./AuthContext";
import { loginRequest, getMeRequest, logoutRequest } from "../api/auth.api";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuthStorage = () => {
    sessionStorage.removeItem("token");
    localStorage.removeItem("token");
  };

  useEffect(() => {
    const checkAuth = async () => {
      const rawToken = sessionStorage.getItem("token") || localStorage.getItem("token");

      if (!rawToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await getMeRequest();
        const userData = res?.data?.user || res?.data?.data?.user || res?.data || null;
        setUser(userData);
      } catch (error) {
        console.error("Sesión expirada o inválida:", error);
        clearAuthStorage();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();

    // Listener cuando Axios intercepta un 401
    const handleUnauthorized = () => {
      clearAuthStorage();
      setUser(null);
    };

    window.addEventListener("unauthorized", handleUnauthorized);

    return () => {
      window.removeEventListener("unauthorized", handleUnauthorized);
    };
  }, []);

  const login = async (credentials) => {
    const res = await loginRequest(credentials);
    
    const token = res?.data?.token || res?.data?.data?.token;
    const userData = res?.data?.user || res?.data?.data?.user || res?.data;

    if (!token) {
      throw new Error("No se recibió un token válido del servidor");
    }

    clearAuthStorage();
    sessionStorage.setItem("token", token);
    setUser(userData);
    
    return userData;
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } catch (error) {
      console.error("Error al notificar logout al servidor:", error);
    } finally {
      clearAuthStorage();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};