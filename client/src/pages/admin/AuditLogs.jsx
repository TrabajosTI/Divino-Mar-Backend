import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAuditLogs = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        const res = await axiosInstance.get("/reports/audit");
        const responseData = res?.data;

        let logsList = [];
        if (Array.isArray(responseData)) {
          logsList = responseData;
        } else if (Array.isArray(responseData?.data)) {
          logsList = responseData.data;
        } else if (Array.isArray(responseData?.logs)) {
          logsList = responseData.logs;
        }

        setLogs(logsList);
      } catch (error) {
        console.error("Error al cargar auditoría:", error);
        if (error.response?.status === 401 || error.response?.status === 403) {
          sessionStorage.clear();
          localStorage.clear();
          navigate("/login");
        } else {
          setErrorMessage("Error al obtener los registros de auditoría.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAuditLogs();
  }, [navigate]);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleString("es-ES", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#064E3B]">
          Historial de Auditoría
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Registro de acciones y eventos realizados en el sistema.
        </p>
      </div>

      <div className="bg-white border border-emerald-900/10 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700 min-w-[600px]">
            <thead className="bg-[#064E3B] text-xs uppercase text-emerald-100 border-b border-[#043E2E] font-bold tracking-wider">
              <tr>
                <th className="p-3.5 sm:p-4">Acción</th>
                <th className="p-3.5 sm:p-4">Detalles</th>
                <th className="p-3.5 sm:p-4">Usuario</th>
                <th className="p-3.5 sm:p-4">Fecha / Hora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-slate-500 font-bold text-xs animate-pulse">
                    Cargando historial de auditoría...
                  </td>
                </tr>
              ) : errorMessage ? (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-rose-600 font-bold text-xs">
                    {errorMessage}
                  </td>
                </tr>
              ) : logs.length > 0 ? (
                logs.map((log, index) => (
                  <tr key={log._id || log.id || index} className="hover:bg-[#F5F2EB]/60 transition">
                    <td className="p-3.5 sm:p-4 font-bold text-[#00B4D8] whitespace-nowrap">
                      {log.action || log.accion || "Acción Registrada"}
                    </td>
                    <td className="p-3.5 sm:p-4 text-slate-700">
                      {log.details || log.detalles || log.description || "Sin detalles"}
                    </td>
                    <td className="p-3.5 sm:p-4 text-slate-500 text-xs whitespace-nowrap">
                      {log.user?.email || log.user || log.usuario || "Sistema"}
                    </td>
                    <td className="p-3.5 sm:p-4 text-slate-400 text-xs whitespace-nowrap">
                      {formatDate(log.createdAt || log.date || log.fecha)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-slate-500 font-medium text-xs">
                    No hay registros de auditoría en el sistema.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}