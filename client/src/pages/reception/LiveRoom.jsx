import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { getTablesRequest, updateTableStatusRequest } from "../../api/tables.api";
import { getBookingsRequest } from "../../api/bookings.api";
import "./LiveRoom.scss";

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3977";

// Estados de reserva que ya cerraron su ciclo y no deben mostrarse como activas en la mesa
const CLOSED_BOOKING_STATUSES = [
  "CANCELLED",
  "CANCELADO",
  "CANCELADA",
  "COMPLETED",
  "COMPLETADO",
  "COMPLETADA",
  "FINALIZADO",
  "FINALIZADA",
  "PAID",
  "PAGADO",
  "PAGADA",
  "CERRADA"
];

export default function LiveRoom() {
  const [tables, setTables] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [reload, setReload] = useState(false);

  // MESA SELECCIONADA PARA DETALLE EN MODAL
  const [selectedTableDetails, setSelectedTableDetails] = useState(null);

  // FILTROS DE BÚSQUEDA (Fecha local YYYY-MM-DD)
  const todayStr = new Date().toLocaleDateString("en-CA");
  const [dateFilterMode, setDateFilterMode] = useState("TODAY");
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [serviceTypeFilter, setServiceTypeFilter] = useState("ALL");

  useEffect(() => {
    const fetchTablesAndBookings = async () => {
      try {
        setLoading(true);

        const [tablesRes, bookingsRes] = await Promise.all([
          getTablesRequest().catch(() => ({ data: [] })),
          getBookingsRequest().catch(() => ({ data: [] }))
        ]);

        const rawTablesData = tablesRes.data;
        const tablesList = Array.isArray(rawTablesData)
          ? rawTablesData
          : rawTablesData?.tables || rawTablesData?.data || [];

        const rawBookingsData = bookingsRes.data;
        const bookingsList = Array.isArray(rawBookingsData)
          ? rawBookingsData
          : rawBookingsData?.bookings || rawBookingsData?.data || [];

        tablesList.sort((a, b) => (a.number || 0) - (b.number || 0));

        setTables(tablesList);
        setBookings(bookingsList);
      } catch (error) {
        console.error("Error al obtener datos:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTablesAndBookings();
  }, [reload]);

  // Escuchar cambios en tiempo real de mesas y reservas
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ["polling", "websocket"],
      reconnectionAttempts: 3,
      timeout: 5000,
      autoConnect: true
    });

    socket.on("booking_created", (newBooking) => {
      setBookings((prev) => {
        const idNew = newBooking._id || newBooking.id;
        const exists = prev.some((b) => (b._id || b.id) === idNew);
        return exists ? prev : [newBooking, ...prev];
      });
    });

    socket.on("booking_updated", (updatedBooking) => {
      setBookings((prev) =>
        prev.map((item) => {
          const isMatch =
            (item._id && item._id === updatedBooking._id) ||
            (item.id && item.id === updatedBooking.id);
          return isMatch ? { ...item, ...updatedBooking } : item;
        })
      );
    });

    socket.on("table_updated", (updatedTable) => {
      if (!updatedTable) return;
      setTables((prev) =>
        prev.map((t) => {
          const isMatch =
            (t._id && t._id === updatedTable._id) ||
            (t.id && t.id === updatedTable.id);
          return isMatch ? { ...t, ...updatedTable } : t;
        })
      );
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleStatusChange = async (id, status) => {
    try {
      setUpdatingId(id);
      await updateTableStatusRequest(id, status);
      setReload((prev) => !prev);
      if (selectedTableDetails) {
        setSelectedTableDetails(null);
      }
    } catch (error) {
      console.error("Error al actualizar estado:", error);
      alert("⚠️ No se pudo cambiar el estado de la mesa.");
    } finally {
      setUpdatingId(null);
    }
  };

  // EXTRACTOR ROBUSTO DE FECHA
  const getBookingDateRaw = (b) => {
    if (!b) return null;
    return (
      b.date ||
      b.fecha ||
      b.Fecha ||
      b.bookingDate ||
      b.reservationDate ||
      b.booking_date ||
      b.created_at ||
      b.createdAt ||
      null
    );
  };

  // EXTRACTOR ROBUSTO DE HORA (INCLUYE "HORARIO")
  const getBookingTimeRaw = (b) => {
    if (!b) return "Sin hora";

    let rawTime =
      b.horario ||
      b.Horario ||
      b.time ||
      b.hora ||
      b.bookingTime ||
      b.reservationTime ||
      b.hour ||
      b.booking_time ||
      b.scheduledTime ||
      b.scheduled_time ||
      b.turno ||
      b.turn ||
      b.schedule?.time ||
      b.schedule?.hora;

    if (rawTime && typeof rawTime === "string") {
      const match = rawTime.match(/\b\d{1,2}:\d{2}\b/);
      if (match) {
        const [hh, mm] = match[0].split(":");
        return `${hh.padStart(2, "0")}:${mm}`;
      }
      return rawTime;
    }

    const rawDate = getBookingDateRaw(b);
    if (rawDate && typeof rawDate === "string" && rawDate.includes("T")) {
      const timePart = rawDate.split("T")[1];
      if (timePart && timePart.includes(":")) {
        const [hh, mm] = timePart.split(":");
        if (hh !== "00" || mm !== "00") {
          return `${hh}:${mm}`;
        }
      }
    }

    return "Sin hora";
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    let clean = String(dateStr);
    if (clean.includes("T")) {
      clean = clean.split("T")[0];
    } else if (clean.includes(" ")) {
      clean = clean.split(" ")[0];
    }

    const parts = clean.split("-");
    if (parts.length === 3) {
      const [year, month, day] = parts;
      if (year && month && day) return `${day}/${month}/${year}`;
    }

    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const year = d.getUTCFullYear();
      return `${day}/${month}/${year}`;
    }

    return "N/A";
  };

  const getServiceBadgeInfo = (serviceRaw) => {
    const service = String(serviceRaw || "").toUpperCase();
    if (service.includes("BUFFET")) {
      return {
        label: "🍲 BUFFET LIBRE",
        className: "bg-purple-100 text-purple-800 border-purple-300"
      };
    }
    if (service.includes("CARTA")) {
      return {
        label: "🍽️ A LA CARTA",
        className: "bg-amber-100 text-amber-800 border-amber-300"
      };
    }
    return {
      label: `📌 ${service.replace(/_/g, " ") || "POR DEFINIR"}`,
      className: "bg-blue-100 text-blue-800 border-blue-300"
    };
  };

  // CRUCE Y FILTRADO DIRECTO
  const processedTables = tables
    .map((table) => {
      const tableId = String(table._id || table.id);
      const tableNum = String(table.number || table.numero);

      // Todas las reservas históricas de la mesa (excluyendo canceladas)
      const allTableBookings = bookings.filter((b) => {
        const bTableId =
          typeof b.table === "object"
            ? String(b.table?._id || b.table?.id)
            : String(b.table);
        const bTableNum = String(b.tableNumber || b.numeroMesa || b.mesa);
        const status = String(b.status || "").toUpperCase();

        return (
          (bTableId === tableId || bTableNum === tableNum) &&
          !["CANCELLED", "CANCELADO", "CANCELADA"].includes(status)
        );
      });

      // Solo reservas ACTIVAS (excluye canceladas, completadas y pagadas)
      const activeTableBookings = allTableBookings.filter((b) => {
        const status = String(b.status || "").toUpperCase();
        return !CLOSED_BOOKING_STATUSES.includes(status);
      });

      const activeQueryDate =
        dateFilterMode === "TODAY"
          ? todayStr
          : dateFilterMode === "SPECIFIC"
          ? selectedDate
          : null;

      const matchingBooking = activeTableBookings.find((b) => {
        const rawDate = getBookingDateRaw(b);
        const bDate = rawDate ? String(rawDate).split("T")[0] : "";
        const bTime = getBookingTimeRaw(b);
        const bService = String(
          b.servicio || b.serviceType || b.service || ""
        ).toUpperCase();
        const clientName = String(
          b.titular || b.clientName || b.client || b.nombre || ""
        ).toLowerCase();

        const matchDate = !activeQueryDate || bDate === activeQueryDate;
        const matchTime = !selectedTime || bTime.includes(selectedTime);

        let matchService = true;
        if (serviceTypeFilter === "BUFFET") {
          matchService = bService.includes("BUFFET");
        } else if (serviceTypeFilter === "CARTA") {
          matchService = bService.includes("CARTA");
        }

        const query = searchQuery.trim().toLowerCase();
        const matchSearch =
          !query ||
          clientName.includes(query) ||
          String(table.number).includes(query);

        return matchDate && matchTime && matchService && matchSearch;
      });

      const nextFutureBooking = activeTableBookings
        .filter((b) => {
          const rawDate = getBookingDateRaw(b);
          const bDate = rawDate ? String(rawDate).split("T")[0] : "";
          return activeQueryDate
            ? bDate > activeQueryDate
            : bDate >= todayStr;
        })
        .sort(
          (a, b) =>
            new Date(getBookingDateRaw(a)) - new Date(getBookingDateRaw(b))
        )[0];

      return {
        ...table,
        matchingBooking,
        nextFutureBooking,
        allBookings: allTableBookings
      };
    })
    .filter((table) => {
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      const numMatch = String(table.number).includes(query);
      return numMatch || Boolean(table.matchingBooking);
    });

  return (
    <div className="liveroom-container">
      {/* ENCABEZADO */}
      <div className="liveroom-header">
        <div>
          <h1 className="header-title">Panel de Recepción - Control de Mesas</h1>
          <p className="header-subtitle">
            Haz clic en una mesa para ver todos los detalles de su consumo y reservas.
          </p>
        </div>
        <button
          onClick={() => setReload((prev) => !prev)}
          className="btn-refresh"
          disabled={loading}
        >
          🔄 Actualizar Datos
        </button>
      </div>

      {/* CONTROLES Y FILTROS */}
      <div className="filters-bar">
        <div className="filter-group">
          <label className="filter-label">📅 Fecha de Consulta:</label>
          <div className="filter-input-row">
            <select
              value={dateFilterMode}
              onChange={(e) => setDateFilterMode(e.target.value)}
              className="filter-control"
            >
              <option value="TODAY">Hoy ({formatDate(todayStr)})</option>
              <option value="SPECIFIC">Fecha Específica</option>
              <option value="ALL">Cualquier Fecha</option>
            </select>

            {dateFilterMode === "SPECIFIC" && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="filter-control date-input"
              />
            )}
          </div>
        </div>

        <div className="filter-group">
          <label className="filter-label">👤 Nombre de Cliente / Mesa:</label>
          <input
            type="text"
            placeholder="Buscar cliente o mesa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="filter-control"
          />
        </div>

        <div className="filter-group">
          <label className="filter-label">⏰ Hora Estimada:</label>
          <input
            type="time"
            value={selectedTime}
            onChange={(e) => setSelectedTime(e.target.value)}
            className="filter-control"
          />
        </div>

        <div className="filter-group">
          <label className="filter-label">🍴 Tipo de Consumo:</label>
          <div className="filter-input-row">
            <select
              value={serviceTypeFilter}
              onChange={(e) => setServiceTypeFilter(e.target.value)}
              className="filter-control"
            >
              <option value="ALL">Todos los Tipos</option>
              <option value="BUFFET">🍲 Buffet Libre</option>
              <option value="CARTA">🍽️ A la Carta</option>
            </select>

            {(searchQuery ||
              selectedTime ||
              dateFilterMode !== "TODAY" ||
              serviceTypeFilter !== "ALL") && (
              <button
                onClick={() => {
                  setDateFilterMode("TODAY");
                  setSelectedDate(todayStr);
                  setSelectedTime("");
                  setSearchQuery("");
                  setServiceTypeFilter("ALL");
                }}
                className="btn-clear-filters"
                title="Limpiar filtros"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {loading && <p className="loading-state">Cargando mesas y detalles...</p>}

      {!loading && (
        <div className="tables-grid">
          {processedTables.length > 0 ? (
            processedTables.map((table) => {
              const tableId = table._id || table.id;
              const currentStatus = String(table.status || "").toUpperCase();

              const isAvailable =
                currentStatus === "AVAILABLE" ||
                currentStatus === "DISPONIBLE" ||
                currentStatus === "LIBRE";
              const isOccupied =
                currentStatus === "OCCUPIED" || currentStatus === "OCUPADA";
              const isUpdating = updatingId === tableId;

              const { matchingBooking, nextFutureBooking } = table;

              let badgeText = "DISPONIBLE";
              let badgeClass = "status-badge badge-available";

              if (isOccupied) {
                badgeText = "OCUPADA AHORA";
                badgeClass = "status-badge badge-occupied";
              } else if (matchingBooking) {
                badgeText =
                  dateFilterMode === "TODAY" ? "RESERVADA HOY" : "RESERVADA";
                badgeClass = "status-badge badge-reserved-today";
              } else if (nextFutureBooking) {
                badgeText = "PRÓXIMA RESERVA";
                badgeClass = "status-badge badge-reserved-future";
              }

              return (
                <div
                  key={tableId || table.number}
                  className="table-card"
                  onClick={() => setSelectedTableDetails(table)}
                >
                  <div className="card-header">
                    <span className="table-number">Mesa #{table.number}</span>
                    <span className={badgeClass}>{badgeText}</span>
                  </div>

                  <p className="capacity-text">
                    👥 Capacidad: {table.capacity} personas
                  </p>

                  {matchingBooking && (
                    <div className="booking-info-box today">
                      <div className="booking-box-header">
                        <span className="booking-title">📅 Reserva Encontrada</span>
                        {(() => {
                          const service = getServiceBadgeInfo(
                            matchingBooking.servicio ||
                              matchingBooking.serviceType ||
                              matchingBooking.service
                          );
                          return (
                            <span
                              className={`service-badge ${service.className}`}
                            >
                              {service.label}
                            </span>
                          );
                        })()}
                      </div>
                      <p>
                        <strong>Cliente:</strong>{" "}
                        {matchingBooking.titular ||
                          matchingBooking.clientName ||
                          matchingBooking.client ||
                          matchingBooking.nombre ||
                          "Cliente"}
                      </p>
                      <p>
                        <strong>Hora:</strong>{" "}
                        {getBookingTimeRaw(matchingBooking)}
                      </p>
                    </div>
                  )}

                  {!matchingBooking && nextFutureBooking && (
                    <div className="booking-info-box future">
                      <p className="booking-title">🗓️ Próxima Reserva</p>
                      <p>
                        <strong>Fecha:</strong>{" "}
                        {formatDate(getBookingDateRaw(nextFutureBooking))}
                      </p>
                      <p>
                        <strong>Cliente:</strong>{" "}
                        {nextFutureBooking.titular ||
                          nextFutureBooking.clientName ||
                          nextFutureBooking.client ||
                          nextFutureBooking.nombre ||
                          "Cliente"}
                      </p>
                    </div>
                  )}

                  {!matchingBooking && !nextFutureBooking && (
                    <p className="no-booking-text">Sin reservas agendadas</p>
                  )}

                  <div
                    className="actions-grid"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => handleStatusChange(tableId, "OCCUPIED")}
                      disabled={isOccupied || isUpdating}
                      className="btn-action btn-occupy"
                    >
                      {isUpdating ? "..." : "Ocupar"}
                    </button>
                    <button
                      onClick={() => handleStatusChange(tableId, "AVAILABLE")}
                      disabled={isAvailable || isUpdating}
                      className="btn-action btn-release"
                    >
                      {isUpdating ? "..." : "Liberar"}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-state">
              No se encontraron reservas ni mesas con la búsqueda realizada.
            </div>
          )}
        </div>
      )}

      {/* MODAL DETALLADO */}
      {selectedTableDetails && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedTableDetails(null)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedTableDetails(null)}
              className="modal-close-btn"
            >
              ✕
            </button>

            <div className="modal-header">
              <h2 className="modal-title">
                Detalles de Mesa #{selectedTableDetails.number}
              </h2>
              <span className="modal-capacity-badge">
                Capacidad: {selectedTableDetails.capacity} personas
              </span>
            </div>

            <div className="modal-body">
              {selectedTableDetails.matchingBooking ? (
                <div className="modal-booking-card">
                  <div className="booking-box-header">
                    <span className="modal-card-subtitle">
                      RESERVA COINCIDENTE
                    </span>
                    {(() => {
                      const service = getServiceBadgeInfo(
                        selectedTableDetails.matchingBooking.servicio ||
                          selectedTableDetails.matchingBooking.serviceType ||
                          selectedTableDetails.matchingBooking.service
                      );
                      return (
                        <span className={`service-badge ${service.className}`}>
                          {service.label}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="modal-details-list">
                    <p>
                      <strong>👤 Cliente / Titular:</strong>{" "}
                      <span className="highlight-text">
                        {selectedTableDetails.matchingBooking.titular ||
                          selectedTableDetails.matchingBooking.clientName ||
                          selectedTableDetails.matchingBooking.client ||
                          selectedTableDetails.matchingBooking.nombre ||
                          "No especificado"}
                      </span>
                    </p>
                    <p>
                      <strong>📅 Fecha Agendada:</strong>{" "}
                      {formatDate(
                        getBookingDateRaw(selectedTableDetails.matchingBooking)
                      )}
                    </p>
                    <p>
                      <strong>⏰ Hora Programada:</strong>{" "}
                      {getBookingTimeRaw(selectedTableDetails.matchingBooking)}
                    </p>
                    <p>
                      <strong>👥 Comensales:</strong>{" "}
                      {selectedTableDetails.matchingBooking.personas ||
                        selectedTableDetails.matchingBooking.guestsCount ||
                        selectedTableDetails.matchingBooking.diners ||
                        selectedTableDetails.matchingBooking.pax ||
                        1}{" "}
                      personas
                    </p>
                    <p>
                      <strong>📞 Teléfono / Contacto:</strong>{" "}
                      {selectedTableDetails.matchingBooking.phone ||
                        selectedTableDetails.matchingBooking.telefono ||
                        selectedTableDetails.matchingBooking.contact ||
                        "No registrado"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="no-booking-text-modal">
                  No hay reserva activa coincidente bajo el filtro actual.
                </p>
              )}

              <div className="history-section">
                <h3 className="history-title">
                  📋 Historial de Reservas (
                  {selectedTableDetails.allBookings?.length || 0})
                </h3>
                {selectedTableDetails.allBookings &&
                selectedTableDetails.allBookings.length > 0 ? (
                  <div className="history-list">
                    {selectedTableDetails.allBookings.map((b, idx) => {
                      const dateVal = getBookingDateRaw(b);
                      const timeVal = getBookingTimeRaw(b);
                      return (
                        <div key={idx} className="history-item">
                          <div>
                            <p className="history-client-name">
                              {b.titular ||
                                b.clientName ||
                                b.client ||
                                b.nombre ||
                                "Cliente"}
                            </p>
                            <p className="history-date">
                              {formatDate(dateVal)} - {timeVal} ({b.status || "PENDIENTE"})
                            </p>
                          </div>
                          <span className="history-service">
                            {String(
                              b.servicio ||
                                b.serviceType ||
                                b.service ||
                                "Atención"
                            ).replace(/_/g, " ")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="no-history-text">Sin historial de reservas.</p>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                onClick={() =>
                  handleStatusChange(
                    selectedTableDetails._id || selectedTableDetails.id,
                    "OCCUPIED"
                  )
                }
                className="btn-modal-action btn-modal-occupy"
              >
                Ocupar Mesa
              </button>
              <button
                onClick={() =>
                  handleStatusChange(
                    selectedTableDetails._id || selectedTableDetails.id,
                    "AVAILABLE"
                  )
                }
                className="btn-modal-action btn-modal-release"
              >
                Liberar Mesa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}