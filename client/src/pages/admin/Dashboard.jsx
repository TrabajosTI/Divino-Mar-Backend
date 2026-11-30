import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";

export default function Dashboard() {
  const [stats, setStats] = useState({
    tables: { occupied: 0, total: 0, percentage: 0 },
    menu: { activeDishes: 0 },
    staff: { receptionists: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await axiosInstance.get("/reports/dashboard");
        const data = response.data;

        if (data.status === "success") {
          const fetchedStats = data.stats || data.data || {};
          setStats({
            tables: {
              occupied: fetchedStats.tables?.occupied ?? 0,
              total: fetchedStats.tables?.total ?? 0,
              percentage: fetchedStats.tables?.percentage ?? 0
            },
            menu: {
              activeDishes: fetchedStats.menu?.activeDishes ?? 0
            },
            staff: {
              receptionists: fetchedStats.staff?.receptionists ?? 0
            }
          });
        }
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem("token");
          navigate("/login");
        } else {
          setErrorMsg("No se pudo conectar con el servidor para obtener las métricas.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [navigate]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 font-sans">
      {errorMsg && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm">
          <svg className="w-5 h-5 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Card Encabezado */}
      <div className="bg-white border-2 border-slate-300/80 rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#064E3B]" />
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">
              Panel Administrativo
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Resumen General
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-normal mt-0.5">
            Bienvenido al sistema de gestión de <strong className="text-[#064E3B] font-semibold">Divino Mar</strong>. Monitorea y administra la operación en tiempo real.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Operación En Vivo
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border-2 border-slate-300/80 p-5 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Estado Salón</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {loading ? "..." : `${stats?.tables?.occupied ?? 0} Mesas Ocupadas`}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              {loading ? "Cargando..." : `${stats?.tables?.percentage ?? 0}% de capacidad actual`}
            </p>
          </div>
        </div>

        <div className="bg-white border-2 border-slate-300/80 p-5 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Platillos Activos</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {loading ? "..." : `${stats?.menu?.activeDishes ?? 0} En Carta`}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Buffet y Bebidas actualizados</p>
          </div>
        </div>

        <div className="bg-white border-2 border-slate-300/80 p-5 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-between sm:col-span-2 lg:col-span-1">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Personal Activo</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {loading ? "..." : `${stats?.staff?.receptionists ?? 0} Recepcionistas`}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Turno activo</p>
          </div>
        </div>
      </div>

      {/* Cards de Módulos */}
      <div className="space-y-4 pt-2">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">Módulos de Gestión</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/admin/menu" className="bg-white border-2 border-slate-300/80 hover:border-[#064E3B] p-5 rounded-xl transition-all shadow-md hover:shadow-xl hover:-translate-y-0.5 group">
            <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-[#064E3B] transition-colors">Gestionar Menú</h3>
            <p className="text-xs text-slate-500">Crear, actualizar precios o eliminar platos.</p>
          </Link>
          <Link to="/admin/mesas" className="bg-white border-2 border-slate-300/80 hover:border-[#064E3B] p-5 rounded-xl transition-all shadow-md hover:shadow-xl hover:-translate-y-0.5 group">
            <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-[#064E3B] transition-colors">Gestionar Mesas</h3>
            <p className="text-xs text-slate-500">Configurar capacidad y zonas del salón.</p>
          </Link>
          <Link to="/admin/usuarios" className="bg-white border-2 border-slate-300/80 hover:border-[#064E3B] p-5 rounded-xl transition-all shadow-md hover:shadow-xl hover:-translate-y-0.5 group">
            <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-[#064E3B] transition-colors">Gestionar Usuarios</h3>
            <p className="text-xs text-slate-500">Administrar accesos del personal y roles.</p>
          </Link>
          <Link to="/admin/mesas" className="bg-white border-2 border-slate-300/80 hover:border-[#064E3B] p-5 rounded-xl transition-all shadow-md hover:shadow-xl hover:-translate-y-0.5 group">
            <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-[#064E3B] transition-colors">Ver Salón en Vivo</h3>
            <p className="text-xs text-slate-500">Visualizar mesas asignadas en tiempo real.</p>
          </Link>
        </div>
      </div>
    </div>
  );
}