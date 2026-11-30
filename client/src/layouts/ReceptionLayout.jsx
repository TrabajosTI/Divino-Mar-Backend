import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function ReceptionLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navStyle = ({ isActive }) =>
    `px-3.5 py-2 rounded-xl transition text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap ${
      isActive
        ? "bg-emerald-600 text-white shadow-sm"
        : "text-emerald-100/80 hover:bg-[#043E2E] hover:text-white"
    }`;

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-screen bg-[#EBF1EE] text-slate-800 flex flex-col font-sans">
      {/* Header en Verde Esmeralda/Petróleo */}
      <header className="bg-[#064E3B] border-b border-[#043E2E] sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            
            {/* LOGO + TÍTULO */}
            <div className="flex items-center gap-3 shrink-0">
              <div>
                <h2 className="font-black text-white text-lg sm:text-xl tracking-tight leading-none">
                  Divino Mar
                </h2>
                <p className="text-[10px] text-emerald-200/80 font-medium tracking-wide">
                  Módulo Recepción
                </p>
              </div>
            </div>

            {/* MENÚ DE NAVEGACIÓN (Escritorio) */}
            <nav className="hidden md:flex items-center space-x-1.5">
              <NavLink to="/recepcion/al-instante" className={navStyle}>
                ⚡ Ingreso Inmediato
              </NavLink>
              <NavLink to="/recepcion/mapa" className={navStyle}>
                Mapa en Vivo
              </NavLink>
              <NavLink to="/recepcion/reservas" className={navStyle}>
                Reservas
              </NavLink>
              <NavLink to="/recepcion/registro-presencial" className={navStyle}>
                Registro Walk-In
              </NavLink>
              <NavLink to="/recepcion/cobros" className={navStyle}>
                Cobros y Tickets
              </NavLink>
            </nav>

            {/* PERFIL Y BOTÓN SALIR (Escritorio) */}
            <div className="hidden md:flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-white font-medium max-w-[160px] truncate">
                  {user?.email || "maria.fernandez@recepcion.com"}
                </p>
                <span className="inline-block px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-[9px] font-bold border border-emerald-500/30">
                  RECEPCIÓN
                </span>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 text-xs font-bold text-rose-200 bg-rose-950/40 hover:bg-rose-800 hover:text-white rounded-lg border border-rose-800/50 transition cursor-pointer"
              >
                Cerrar Sesión
              </button>
            </div>

            {/* BOTÓN HAMBURGUESA (Móviles) */}
            <div className="md:hidden">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-2 text-emerald-100 hover:text-white bg-[#043E2E] rounded-lg focus:outline-none"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {menuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* MENÚ DESPLEGABLE (Móviles) */}
        {menuOpen && (
          <div className="md:hidden bg-[#064E3B] border-b border-[#043E2E] px-4 pt-2 pb-4 space-y-2">
            <NavLink to="/recepcion/al-instante" className={navStyle} onClick={closeMenu}>
              ⚡ Ingreso Inmediato
            </NavLink>
            <NavLink to="/recepcion/mapa" className={navStyle} onClick={closeMenu}>
              Mapa en Vivo
            </NavLink>
            <NavLink to="/recepcion/reservas" className={navStyle} onClick={closeMenu}>
              Reservas
            </NavLink>
            <NavLink to="/recepcion/registro-presencial" className={navStyle} onClick={closeMenu}>
              Registro Walk-In
            </NavLink>
            <NavLink to="/recepcion/cobros" className={navStyle} onClick={closeMenu}>
              Cobros y Tickets
            </NavLink>

            <div className="pt-3 border-t border-[#043E2E] flex items-center justify-between">
              <div>
                <p className="text-xs text-white font-medium truncate max-w-[200px]">
                  {user?.email || "maria.fernandez@recepcion.com"}
                </p>
                <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-[9px] font-bold border border-emerald-500/30">
                  RECEPCIÓN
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

      {/* Contenido Principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}