export default function InteractiveMap({ tables = [], selectedTable, onSelectTable }) {
  const safeTables = Array.isArray(tables) ? tables : [];

  if (safeTables.length === 0) {
    return (
      <div className="bg-slate-950 p-8 rounded-2xl border border-slate-800 text-center text-slate-500 text-sm">
        No hay mesas cargadas o disponibles.
      </div>
    );
  }

  return (
    <div className="bg-slate-950 p-4 sm:p-6 rounded-2xl border border-slate-800 text-center space-y-4 sm:space-y-6">
      {/* Vista al mar / Escenario */}
      <div className="w-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 py-2 rounded-lg text-xs font-bold tracking-widest uppercase">
        FRENTE AL MAR / ESCENARIO
      </div>

      {/* Grid de mesas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
        {safeTables.map((t, idx) => {
          const isSelected = selectedTable?._id === t._id;
          
          // Evalúa en mayúsculas por si el backend responde con minúsculas
          const statusVal = String(t.status || t.estado || "AVAILABLE").toUpperCase();
          const isAvailable = statusVal === "AVAILABLE" || statusVal === "LIBRE" || statusVal === "DISPONIBLE";

          const number = t.number || t.numero || t.tableNumber || idx + 1;
          const capacity = t.capacity || t.capacidad || 2;

          return (
            <button
              key={t._id || idx}
              type="button"
              disabled={!isAvailable}
              onClick={() => onSelectTable(t)}
              className={`p-3 sm:p-4 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                isSelected
                  ? "bg-cyan-500 text-slate-950 border-cyan-300 font-bold scale-105 shadow-lg shadow-cyan-500/20"
                  : isAvailable
                  ? "bg-slate-900 border-slate-700 text-white hover:border-cyan-500"
                  : "bg-slate-800/40 border-slate-800 text-slate-600 opacity-60"
              }`}
            >
              <span className="text-xs sm:text-sm font-semibold">Mesa {number}</span>
              <span className="text-[10px] opacity-75">{capacity} Pers.</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}