import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export const ProtectedRoute = ({ allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white font-medium">
        <p className="animate-pulse">Cargando sesión...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Soporta formato string ("ADMIN") u objeto ({ name: "ADMIN" })
  const userRole = typeof user.role === "object" ? user.role?.name : user.role;
  let normalizedRole = userRole ? String(userRole).toUpperCase().trim() : "";

  // Normalizador de alias para el rol de recepción
  if (["RECEPCION", "RECEPCIONISTA", "RECEPTIONIST"].includes(normalizedRole)) {
    normalizedRole = "RECEPTION";
  }

  const normalizedAllowedRoles = allowedRoles?.map((r) => {
    const roleUpper = String(r).toUpperCase().trim();
    if (["RECEPCION", "RECEPCIONISTA", "RECEPTIONIST"].includes(roleUpper)) {
      return "RECEPTION";
    }
    return roleUpper;
  });

  if (normalizedAllowedRoles && !normalizedAllowedRoles.includes(normalizedRole)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};