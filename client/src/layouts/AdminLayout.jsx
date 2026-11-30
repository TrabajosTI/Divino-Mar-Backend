import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const linkStyle = ({ isActive }) =>
    `px-3.5 py-2 rounded-xl transition flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap ${
      isActive
        ? "bg-emerald-600 text-white shadow-sm"
        : "text-emerald-100/80 hover:bg-[#043E2E] hover:text-white"
    }`;

  const userRole = (user?.role || "ADMIN").toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#EBF1EE] text-slate-800 font-sans">
      {/* Top Navbar */}
      <header className="bg-[#064E3B] border-b border-[#043E2E] sticky top-0 z-50 shadow-md">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            
            {/* Logo / Brand */}
            <div className="flex items-center gap-3 shrink-0">
              <div>
                <h2 className="font-black text-white text-lg sm:text-xl tracking-tight leading-none">
                  Divino Mar
                </h2>
                <p className="text-[10px] text-emerald-200/80 font-medium tracking-wide">
                  Panel de Administración
                </p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1.5">
              <NavLink to="/admin/dashboard" className={linkStyle}>
                Dashboard
              </NavLink>

              <NavLink to="/admin/menu" className={linkStyle}>
                Gestionar Menú
              </NavLink>

              <NavLink to="/admin/usuarios" className={linkStyle}>
                Usuarios y Roles
              </NavLink>

              <NavLink to="/admin/auditoria" className={linkStyle}>
                Historial Auditoría
              </NavLink>

              <NavLink to="/admin/salon" className={linkStyle}>
                <span>Ver Salón en Vivo</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              </NavLink>
            </nav>

            {/* User Profile / Logout */}
            <div className="hidden lg:flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-white font-medium max-w-[160px] truncate">
                  {user?.email || "usuario@divinomar.com"}
                </p>
                <span className="inline-block px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-[9px] font-bold border border-emerald-500/30">
                  {userRole}
                </span>
              </div>

              <button
                onClick={logout}
                className="px-3 py-1.5 text-xs font-bold text-rose-200 bg-rose-950/40 hover:bg-rose-800 hover:text-white rounded-lg border border-rose-800/50 transition cursor-pointer"
              >
                Cerrar Sesión
              </button>
            </div>

            {/* Mobile Menu Button */}
            <div className="lg:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 text-emerald-100 hover:text-white bg-[#043E2E] rounded-lg focus:outline-none"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isMobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </div>

          </div>
        </div>

        {/* Mobile Dropdown */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-[#064E3B] border-b border-[#043E2E] px-4 pt-2 pb-4 space-y-3">
            <nav className="flex flex-col gap-1.5">
              <NavLink to="/admin/dashboard" onClick={() => setIsMobileMenuOpen(false)} className={linkStyle}>
                Dashboard
              </NavLink>
              <NavLink to="/admin/menu" onClick={() => setIsMobileMenuOpen(false)} className={linkStyle}>
                Gestionar Menú
              </NavLink>
              <NavLink to="/admin/usuarios" onClick={() => setIsMobileMenuOpen(false)} className={linkStyle}>
                Usuarios y Roles
              </NavLink>
              <NavLink to="/admin/auditoria" onClick={() => setIsMobileMenuOpen(false)} className={linkStyle}>
                Historial Auditoría
              </NavLink>
              <NavLink to="/admin/salon" onClick={() => setIsMobileMenuOpen(false)} className={linkStyle}>
                <span>Ver Salón en Vivo</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              </NavLink>
            </nav>

            <div className="pt-3 border-t border-[#043E2E] flex items-center justify-between">
              <div>
                <p className="text-xs text-white font-medium truncate">
                  {user?.email || "usuario@divinomar.com"}
                </p>
                <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-[9px] font-bold border border-emerald-500/30">
                  {userRole}
                </span>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 text-xs font-bold text-rose-200 bg-rose-950/40 hover:bg-rose-800 hover:text-white rounded-lg border border-rose-800/50 transition cursor-pointer"
              >
                Cerrar Sesión
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Body */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 w-full overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}