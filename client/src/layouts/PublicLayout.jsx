import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function PublicLayout() {
  const { user = null, logout = () => {} } = useAuth() || {};
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#EBF1EE] text-slate-800 font-sans antialiased">
      {/* Header en Verde Petróleo */}
      <header className="border-b border-[#043E2E] bg-[#064E3B] text-white sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <Link 
            to="/" 
            onClick={closeMenu}
            className="inline-flex flex-col select-none group focus:outline-none w-fit my-auto"
          >
            <div className="font-black text-sm sm:text-base text-white uppercase tracking-tight leading-none group-hover:text-emerald-200 transition-colors">
              DIVINO
            </div>
            <div className="font-black text-sm sm:text-base text-white uppercase tracking-tight leading-none mt-0.5 group-hover:text-emerald-200 transition-colors">
              MAR
            </div>
            <div className="flex justify-between items-center text-[6.5px] sm:text-[7.5px] font-extrabold text-emerald-300 leading-none mt-0.5 uppercase w-full">
              <span>REST.</span>
              <span>BUFFET</span>
            </div>
          </Link>

          {/* Menú Desktop */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link 
              to="/" 
              className="text-emerald-100/90 hover:text-white transition-colors duration-150 py-1"
            >
              Inicio
            </Link>
            <Link 
              to="/menu" 
              className="text-emerald-100/90 hover:text-white transition-colors duration-150 py-1"
            >
              Carta / Buffet
            </Link>
            <Link 
              to="/reservar" 
              className="text-emerald-100/90 hover:text-white transition-colors duration-150 py-1"
            >
              Reservar
            </Link>
            
            {user ? (
              <div className="flex items-center gap-3 ml-2 pl-4 border-l border-emerald-800/80">
                <div className="flex items-center gap-2 bg-[#043E2E] px-3 py-1.5 rounded-full border border-emerald-600/40 shadow-inner">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="text-xs text-emerald-100 font-medium max-w-[200px] truncate">
                    {user?.name || user?.email || "Usuario"}
                  </span>
                </div>

                <button 
                  onClick={logout}
                  className="text-xs font-semibold text-rose-200 hover:text-white bg-rose-950/40 hover:bg-rose-800 px-3.5 py-1.5 rounded-full border border-rose-800/50 transition-all cursor-pointer shadow-sm"
                >
                  Salir
                </button>
              </div>
            ) : (
              <Link 
                to="/login" 
                className="bg-emerald-500 hover:bg-emerald-400 text-white px-4 py-1.5 rounded-full font-bold transition shadow-md text-xs uppercase tracking-wider ml-2"
              >
                Ingresar
              </Link>
            )}
          </nav>

          {/* Botón Menú Móvil */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden text-emerald-100 hover:text-white p-2 focus:outline-none text-2xl"
            aria-label="Abrir menú"
          >
            {isMenuOpen ? "✕" : "☰"}
          </button>
        </div>

        {/* Menú Móvil Desplegable */}
        {isMenuOpen && (
          <div className="md:hidden bg-[#043E2E] border-b border-emerald-900/60 px-4 pt-2 pb-6 space-y-3">
            <Link 
              to="/" 
              onClick={closeMenu} 
              className="block text-emerald-100 hover:text-emerald-300 font-medium py-1 transition"
            >
              Inicio
            </Link>
            <Link 
              to="/menu" 
              onClick={closeMenu} 
              className="block text-emerald-100 hover:text-emerald-300 font-medium py-1 transition"
            >
              Carta / Buffet
            </Link>
            <Link 
              to="/reservar" 
              onClick={closeMenu} 
              className="block text-emerald-100 hover:text-emerald-300 font-medium py-1 transition"
            >
              Reservar
            </Link>

            <div className="pt-3 border-t border-emerald-800/50">
              {user ? (
                <div className="flex flex-col gap-3">
                  <span className="text-emerald-100/80 text-xs">
                    Conectado como: <strong className="text-white">{user?.name || user?.email || "Usuario"}</strong>
                  </span>
                  <button 
                    onClick={() => { logout(); closeMenu(); }}
                    className="w-full bg-rose-950/60 hover:bg-rose-900 text-rose-200 py-2 rounded-lg border border-rose-800/50 text-center transition font-medium text-xs"
                  >
                    Cerrar Sesión
                  </button>
                </div>
              ) : (
                <Link 
                  to="/login" 
                  onClick={closeMenu}
                  className="block w-full bg-emerald-500 hover:bg-emerald-400 text-white text-center py-2.5 rounded-lg font-bold transition text-xs uppercase tracking-wider"
                >
                  Ingresar
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Contenido Dinámico */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-[#043E2E] bg-[#064E3B] py-6 text-center text-xs text-emerald-100/70">
        © {new Date().getFullYear()} Restobar Divino Mar - La Punta. Todos los derechos reservados.
      </footer>
    </div>
  );
}