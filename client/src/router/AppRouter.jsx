import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";

import PublicLayout from "../layouts/PublicLayout";
import AdminLayout from "../layouts/AdminLayout";
import ReceptionLayout from "../layouts/ReceptionLayout";

import Home from "../pages/public/Home";
import BuffetMenu from "../pages/public/BuffetMenu";
import Reserve from "../pages/public/Reserve";
import Login from "../pages/public/Login";
import Register from "../pages/public/Register";

import Dashboard from "../pages/admin/Dashboard";
import ManageMenu from "../pages/admin/ManageMenu";
import ManageTables from "../pages/admin/ManageTables";
import ManageUsers from "../pages/admin/ManageUsers";
import AuditLogs from "../pages/admin/AuditLogs";

import InstantEntry from "../pages/reception/InstantEntry";
import LiveRoom from "../pages/reception/LiveRoom";
import WalkInRegister from "../pages/reception/WalkInRegister";
import ReservationsList from "../pages/reception/ReservationsList";
import Billing from "../pages/reception/Billing";

export const AppRouter = () => {
  return (
    <Routes>
      {/* Rutas Públicas */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/menu" element={<BuffetMenu />} />
        <Route path="/reservar" element={<Reserve />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Rutas Administración */}
      <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<Dashboard />} />
          <Route path="/admin/menu" element={<ManageMenu />} />
          <Route path="/admin/mesas" element={<ManageTables />} />
          <Route path="/admin/usuarios" element={<ManageUsers />} />
          <Route path="/admin/auditoria" element={<AuditLogs />} />
          <Route path="/admin/salon" element={<LiveRoom />} />
        </Route>
      </Route>

      {/* Rutas Recepción */}
      <Route element={<ProtectedRoute allowedRoles={["ADMIN", "RECEPTION"]} />}>
        <Route element={<ReceptionLayout />}>
          <Route path="/recepcion" element={<Navigate to="/recepcion/al-instante" replace />} />
          <Route path="/recepcion/al-instante" element={<InstantEntry />} />
          <Route path="/recepcion/mapa" element={<LiveRoom />} />
          <Route path="/recepcion/registro-presencial" element={<WalkInRegister />} />
          <Route path="/recepcion/reservas" element={<ReservationsList />} />
          <Route path="/recepcion/cobros" element={<Billing />} />
        </Route>
      </Route>

      {/* Redirección por defecto */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};