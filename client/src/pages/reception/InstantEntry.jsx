import { useState, useEffect, useMemo } from "react";
import { getTablesRequest, updateTableStatusRequest } from "../../api/tables.api";
import { createBookingRequest } from "../../api/bookings.api";
import "./InstantEntry.scss";

// Precio base del Buffet sincronizado con la vista de Cobros (S/ 79.00)
const BUFFET_PRICE_PER_PERSON = 79.0;

export default function InstantEntry() {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [peopleCount, setPeopleCount] = useState(1);
  const [serviceType, setServiceType] = useState("A la Carta"); // "A la Carta" | "Buffet"
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [reload, setReload] = useState(false);

  useEffect(() => {
    const fetchTables = async () => {
      try {
        setLoading(true);
        const res = await getTablesRequest();
        const rawTables = res.data?.tables || res.data || [];
        setTables(Array.isArray(rawTables) ? rawTables : []);
      } catch (e) {
        console.error("Error al cargar mesas:", e);
      } finally {
        setLoading(false);
      }
    };
    fetchTables();
  }, [reload]);

  // Filtrado de mesas libres + Búsqueda por número
  const availableTables = useMemo(() => {
    return tables.filter((t) => {
      const statusUpper = String(t.status || "").toUpperCase();
      const isFree = statusUpper === "DISPONIBLE" || statusUpper === "AVAILABLE" || statusUpper === "LIBRE";
      const matchesSearch = t.number.toString().includes(searchQuery);
      return isFree && matchesSearch;
    });
  }, [tables, searchQuery]);

  // Contadores rápidos
  const stats = useMemo(() => {
    const total = tables.length;
    const free = tables.filter((t) => {
      const status = String(t.status || "").toUpperCase();
      return status === "DISPONIBLE" || status === "AVAILABLE" || status === "LIBRE";
    }).length;
    return { total, free, occupied: total - free };
  }, [tables]);

  // Cálculo del total para Buffet
  const calculatedTotal = useMemo(() => {
    if (serviceType === "Buffet") {
      return (peopleCount * BUFFET_PRICE_PER_PERSON).toFixed(2);
    }
    return "0.00";
  }, [serviceType, peopleCount]);

  const handleOccupyTable = async (e) => {
    e.preventDefault();
    if (!selectedTable) return;

    try {
      setProcessing(true);
      const tableId = selectedTable._id || selectedTable.id;

      // 1. Crear el registro Walk-In para abrir la comanda en backend
      await createBookingRequest({
        tableId: tableId,
        guestsCount: peopleCount,
        serviceType: serviceType,
        totalInitialAmount: serviceType === "Buffet" ? parseFloat(calculatedTotal) : 0,
        status: "EN_SALON",
        customerName: "Cliente Walk-In"
      });

      // 2. Cambiar estado de la mesa a OCCUPIED (Estandarizado con Backend)
      await updateTableStatusRequest(tableId, "OCCUPIED");

      alert(`✅ Mesa #${selectedTable.number} asignada correctamente.`);

      // Resetear estado
      setSelectedTable(null);
      setPeopleCount(1);
      setServiceType("A la Carta");
      setReload((prev) => !prev);
    } catch (e) {
      console.error("Error al asignar la mesa:", e);
      alert("⚠️ No se pudo iniciar el servicio de la mesa. Revisa la conexión con el servidor.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="instant-container">
      {/* Cabecera Principal */}
      <div className="instant-header">
        <div className="header-text">
          <h1 className="header-title">⚡ Atención al Instante</h1>
          <p className="header-subtitle">
            Asigna mesas de inmediato para clientes sin reserva (Buffet o A la Carta).
          </p>
        </div>

        <div className="kpi-group">
          <div className="kpi-card free">
            <span className="kpi-value">{stats.free}</span>
            <span className="kpi-label">Disponibles</span>
          </div>
          <div className="kpi-card busy">
            <span className="kpi-value">{stats.occupied}</span>
            <span className="kpi-label">Ocupadas</span>
          </div>
          <div className="kpi-card total">
            <span className="kpi-value">{stats.total}</span>
            <span className="kpi-label">Total Mesas</span>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="loading-state">Cargando disponibilidad de salón...</p>
      ) : (
        <div className="instant-grid">
          {/* Panel Izquierdo: Lista de Mesas */}
          <div className="tables-panel">
            <div className="panel-toolbar">
              <h2 className="panel-title">Mesas Libres ({availableTables.length})</h2>
              <div className="search-box">
                <input
                  type="text"
                  placeholder="🔍 Buscar N° de mesa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {availableTables.length > 0 ? (
              <div className="tables-list">
                {availableTables.map((t) => {
                  const isSelected = (selectedTable?._id || selectedTable?.id) === (t._id || t.id);
                  return (
                    <button
                      key={t._id || t.id}
                      type="button"
                      onClick={() => {
                        setSelectedTable(t);
                        setPeopleCount(t.capacity || 1);
                      }}
                      className={`table-card ${isSelected ? "selected" : ""}`}
                    >
                      <div className="card-top">
                        <span className="table-number">Mesa #{t.number}</span>
                        <span className="status-dot"></span>
                      </div>
                      <div className="table-details">
                        <span className="table-capacity">👥 Capacidad: {t.capacity}</span>
                      </div>
                      <span className="badge-free">DISPONIBLE</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="empty-tables">
                No hay mesas disponibles con ese número.
              </div>
            )}
          </div>

          {/* Panel Derecho: Ticket de Ocupación */}
          <div className="action-panel">
            {selectedTable ? (
              <form onSubmit={handleOccupyTable} className="instant-form">
                <div className="form-header-badge">ASIGNACIÓN RÁPIDA</div>
                <h3 className="form-title">Mesa #{selectedTable.number}</h3>

                {/* Selección de Modalidad */}
                <div className="form-field">
                  <label className="field-label">Modalidad de Servicio</label>
                  <div className="service-selector">
                    <button
                      type="button"
                      className={`btn-service ${serviceType === "A la Carta" ? "active" : ""}`}
                      onClick={() => setServiceType("A la Carta")}
                    >
                      🍽️ A la Carta
                    </button>
                    <button
                      type="button"
                      className={`btn-service ${serviceType === "Buffet" ? "active" : ""}`}
                      onClick={() => setServiceType("Buffet")}
                    >
                      🎪 Buffet
                    </button>
                  </div>
                </div>

                {/* Comensales */}
                <div className="form-field">
                  <label htmlFor="peopleCount" className="field-label">
                    Cantidad de Comensales
                  </label>
                  <div className="stepper-control">
                    <button
                      type="button"
                      onClick={() => setPeopleCount((p) => Math.max(1, p - 1))}
                    >
                      -
                    </button>
                    <input
                      id="peopleCount"
                      type="number"
                      min="1"
                      max={selectedTable.capacity || 20}
                      value={peopleCount}
                      onChange={(e) => setPeopleCount(Number(e.target.value))}
                      className="field-input"
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPeopleCount((p) =>
                          Math.min(selectedTable.capacity || 20, p + 1)
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Resumen dinámico según la modalidad */}
                <div className="summary-box">
                  <div className="summary-item">
                    <span>Modalidad:</span>
                    <strong>{serviceType}</strong>
                  </div>
                  {serviceType === "Buffet" ? (
                    <>
                      <div className="summary-item">
                        <span>Precio p/p:</span>
                        <span>S/ {BUFFET_PRICE_PER_PERSON.toFixed(2)}</span>
                      </div>
                      <div className="summary-item total">
                        <span>Total Inicial:</span>
                        <strong>S/ {calculatedTotal}</strong>
                      </div>
                    </>
                  ) : (
                    <div className="summary-item">
                      <span>Cuenta:</span>
                      <span className="text-muted">Abierta (Comanda según pedido)</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={processing}
                  className="btn-occupy"
                >
                  {processing ? "Abriendo Mesa..." : `⚡ Iniciar Servicio ${serviceType}`}
                </button>
              </form>
            ) : (
              <div className="empty-action">
                <div className="icon">🪑</div>
                <p>Selecciona una mesa libre del panel para comenzar la asignación.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}