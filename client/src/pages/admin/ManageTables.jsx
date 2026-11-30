import { useState, useEffect } from "react";
import { getTablesRequest, createTableRequest, deleteTableRequest } from "../../api/tables.api";

export default function ManageTables() {
  const [tables, setTables] = useState([]);
  const [number, setNumber] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [zone, setZone] = useState("SALON_PRINCIPAL");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  // Función para recargar datos tras crear/eliminar
  const loadTables = async () => {
    try {
      const res = await getTablesRequest();
      const data = Array.isArray(res?.data?.tables)
        ? res.data.tables
        : Array.isArray(res?.data)
        ? res.data
        : [];
      setTables(data);
    } catch (err) {
      console.error("Error al cargar mesas:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const fetchTables = async () => {
      try {
        const res = await getTablesRequest();
        if (isMounted) {
          const data = Array.isArray(res?.data?.tables)
            ? res.data.tables
            : Array.isArray(res?.data)
            ? res.data
            : [];
          setTables(data);
        }
      } catch (err) {
        if (isMounted) console.error("Error al cargar mesas:", err);
      }
    };

    fetchTables();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreateTable = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    setLoading(true);

    try {
      await createTableRequest({
        number: Number(number),
        capacity: Number(capacity),
        zone,
        status: "DISPONIBLE",
      });

      setMessage({ type: "success", text: `¡Mesa #${number} creada exitosamente!` });
      setNumber("");
      setCapacity(4);
      await loadTables();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Error al crear la mesa.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTable = async (id, tableNumber) => {
    if (!window.confirm(`¿Estás seguro de eliminar la Mesa #${tableNumber}?`)) return;

    try {
      await deleteTableRequest(id);
      await loadTables();
    } catch (err) {
      console.error("Error al eliminar la mesa:", err);
      alert("No se pudo eliminar la mesa.");
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Encabezado visible sobre fondo claro */}
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-[#064E3B] tracking-tight">
          Gestionar Mesas
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 font-medium">
          Agrega nuevas mesas al restaurante o elimina las existentes.
        </p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl text-xs font-bold border ${
            message.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Formulario Crear Mesa */}
        <form
          onSubmit={handleCreateTable}
          className="lg:col-span-5 bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            ➕ Nueva Mesa
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Número de Mesa
            </label>
            <input
              type="number"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Ej. 10"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 text-sm focus:bg-white focus:border-[#064E3B] focus:ring-2 focus:ring-[#064E3B]/20 outline-none transition font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Capacidad (Personas)
            </label>
            <input
              type="number"
              min="1"
              max="20"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 text-sm focus:bg-white focus:border-[#064E3B] focus:ring-2 focus:ring-[#064E3B]/20 outline-none transition font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
              Zona
            </label>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 text-sm focus:bg-white focus:border-[#064E3B] focus:ring-2 focus:ring-[#064E3B]/20 outline-none transition font-medium cursor-pointer"
            >
              <option value="SALON_PRINCIPAL">Salón Principal</option>
              <option value="TERRAZA_MAR">Terraza Mar</option>
              <option value="ZONA_FAMILIAR">Zona Familiar</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#064E3B] hover:bg-[#043E2E] text-white font-bold py-3 rounded-xl transition text-sm cursor-pointer disabled:opacity-50 shadow-sm"
          >
            {loading ? "Guardando..." : "Guardar Mesa"}
          </button>
        </form>

        {/* Lista de Mesas */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            🪑 Mesas Registradas ({tables.length})
          </h2>

          {tables.length === 0 ? (
            <p className="text-slate-500 text-xs text-center py-8 font-medium">
              No hay mesas registradas en la base de datos.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {tables.map((t) => (
                <div
                  key={t._id || t.id}
                  className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl flex flex-col justify-between space-y-3 hover:border-slate-300 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Mesa #{t.number}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                      {t.capacity} Personas
                    </div>
                    <div className="text-[10px] text-[#064E3B] font-bold uppercase tracking-wider mt-1">
                      {t.zone ? t.zone.replace("_", " ") : "GENERAL"}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteTable(t._id || t.id, t.number)}
                    className="w-full text-xs text-rose-700 hover:text-rose-800 font-bold bg-rose-50 hover:bg-rose-100 py-1.5 px-2 rounded-lg transition border border-rose-200 cursor-pointer"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}