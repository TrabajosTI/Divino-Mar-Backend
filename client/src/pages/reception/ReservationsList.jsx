import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { getBookingsRequest, updateBookingStatusRequest } from "../../api/bookings.api";
import { updateTableStatusRequest } from "../../api/tables.api";
import "./ReservationsList.scss";

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3977";

// FORMATEAR FECHA PROGRAMADA (YYYY-MM-DD -> DD/MM/YYYY)
const formatDisplayDate = (dateInput) => {
  if (!dateInput || dateInput === "N/D") return "N/D";
  const clean = String(dateInput).split("T")[0];
  const parts = clean.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
};

// FORMATEAR FECHA Y HORA EN QUE SE REALIZÓ LA RESERVA
const formatCreatedAt = (dateInput) => {
  if (!dateInput) return "No registrada";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "No registrada";

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");

  return `${day}/${month}/${year} - ${hours}:${minutes} hrs`;
};

// 1. EXTRAER TIPO DE SERVICIO REAL
const getServiceType = (booking) => {
  if (!booking) return "A la Carta";

  const rawService =
    booking.servicio ||
    booking.serviceType ||
    booking.tipoServicio ||
    booking.tipoReserva ||
    booking.reservaTipo ||
    booking.service ||
    booking.modalidad ||
    booking.details?.serviceType ||
    booking.details?.tipoServicio ||
    booking.details?.servicio ||
    booking.tipo;

  if (rawService && typeof rawService === "string" && rawService.trim() !== "") {
    const clean = rawService.trim().toLowerCase();
    if (clean.includes("buffet")) return "Buffet Libre";
    if (clean.includes("carta")) return "A la Carta";
    return rawService;
  }

  return "A la Carta";
};

// 2. EXTRAER MONTO TOTAL REAL
const getTotalPrice = (booking) => {
  if (!booking) return 0;

  const directKeys = [
    "totalEst",
    "montoTotal",
    "totalPrice",
    "precioTotal",
    "totalCalculado",
    "monto",
    "total",
    "estimatedAmount",
    "price",
    "costoTotal",
    "costo",
    "amount",
    "precio"
  ];

  for (const key of directKeys) {
    if (booking[key] !== undefined && booking[key] !== null && booking[key] !== "") {
      const val = Number(booking[key]);
      if (!isNaN(val) && val > 0) return val;
    }
  }

  const nestedObjects = [
    booking.details,
    booking.detalle,
    booking.payment,
    booking.pago,
    booking.billing
  ];
  for (const obj of nestedObjects) {
    if (obj && typeof obj === "object") {
      for (const key of directKeys) {
        if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") {
          const val = Number(obj[key]);
          if (!isNaN(val) && val > 0) return val;
        }
      }
    }
  }

  return 0;
};

// EXTRAER MESA Y ZONA REAL
const getTableInfo = (booking) => {
  let number = "Sin asignar";
  let zone = "";

  if (booking.table) {
    if (typeof booking.table === "object") {
      number =
        booking.table.number ||
        booking.table.tableNumber ||
        booking.table.numero ||
        booking.table.name ||
        number;
      zone = booking.table.zone || booking.table.tableZone || booking.table.zona || zone;
    } else if (typeof booking.table === "string" || typeof booking.table === "number") {
      number = booking.table;
    }
  }

  number = booking.tableNumber || booking.numeroMesa || booking.mesa || number;
  zone = booking.zone || booking.tableZone || booking.zona || zone;

  return {
    tableNum: isNaN(number) ? number : `Mesa ${number}`,
    tableZone: zone ? zone : ""
  };
};

// EXTRAER HORARIO REAL
const getBookingTime = (booking) => {
  if (booking.horario) return booking.horario;
  if (booking.Horario) return booking.Horario;
  if (booking.startTime && booking.endTime) return `${booking.startTime} - ${booking.endTime} hrs`;
  if (booking.horaInicio && booking.horaFin) return `${booking.horaInicio} - ${booking.horaFin} hrs`;
  return booking.startTime || booking.horaInicio || booking.time || booking.hora || "N/D";
};

// EXTRAER NOMBRE DEL CLIENTE REAL
const getClientName = (booking) => {
  if (booking.clientName) return booking.clientName;
  if (booking.titular) return booking.titular;
  if (booking.cliente && typeof booking.cliente === "string") return booking.cliente;
  if (booking.walkInDetails?.name) return booking.walkInDetails.name;

  const clientObj = booking.client || booking.cliente || booking.user;
  if (clientObj && typeof clientObj === "object") {
    const fullName = `${clientObj.firstname || clientObj.name || clientObj.nombre || ""} ${
      clientObj.lastname || clientObj.apellido || ""
    }`.trim();
    if (fullName) return fullName;
    if (clientObj.username) return clientObj.username;
    if (clientObj.email) return clientObj.email;
  }
  return "Cliente Presencial";
};

// EXTRAER PERSONAS / COMENSALES
const getGuestsCount = (booking) => {
  return Number(
    booking.personas ??
      booking.guestsCount ??
      booking.guests ??
      booking.numPersonas ??
      booking.pax ??
      1
  );
};

// MODAL DETALLE COMPLETO (ORDENADO Y SIN DATOS REPETIDOS)
const BookingDetailModal = ({ booking, onClose }) => {
  if (!booking) return null;

  const clientName = getClientName(booking);
  const serviceType = getServiceType(booking);
  const specialRequests =
    booking.peticiones ||
    booking.notas ||
    booking.specialRequests ||
    booking.notes ||
    booking.observaciones ||
    "Ninguna";

  const bookingTime = getBookingTime(booking);
  const guestsCount = getGuestsCount(booking);
  const rawBookingDate = booking.fecha || booking.bookingDate || booking.date || "N/D";
  const formattedBookingDate = formatDisplayDate(rawBookingDate);
  const createdAtFormatted = formatCreatedAt(
    booking.createdAt || booking.created_at || booking.fechaCreacion
  );

  const { tableNum, tableZone } = getTableInfo(booking);
  const totalPrice = getTotalPrice(booking);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Detalle Completo de Reserva</h2>
          <button onClick={onClose} className="close-btn">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {/* 1. TITULAR */}
          <div>
            <p className="field-label">Cliente / Titular</p>
            <p className="field-value">{clientName}</p>
          </div>

          {/* 2. MESA Y ESTADO */}
          <div className="grid-2">
            <div>
              <p className="field-label">Ubicación / Mesa</p>
              <p className="field-value">
                {tableNum} {tableZone ? `(${tableZone})` : ""}
              </p>
            </div>
            <div>
              <p className="field-label">Estado</p>
              <p className="field-value uppercase">{booking.status || "PENDIENTE"}</p>
            </div>
          </div>

          {/* 3. REGISTRO Y COMENSALES */}
          <div className="grid-2">
            <div>
              <p className="field-label">Registrada el</p>
              <p className="field-value">📝 {createdAtFormatted}</p>
            </div>
            <div>
              <p className="field-label">Comensales</p>
              <p className="field-value">
                👥 {guestsCount} {guestsCount === 1 ? "persona" : "personas"}
              </p>
            </div>
          </div>

          {/* 4. FECHA Y HORARIO PROGRAMADO (ÚNICA VEZ) */}
          <div>
            <p className="field-label">Para cuándo es la reserva</p>
            <div className="info-chips-grid">
              <p>📅 {formattedBookingDate}</p>
              <p>🕒 {bookingTime}</p>
            </div>
          </div>

          {/* 5. SERVICIO */}
          <div>
            <p className="field-label">Modalidad de Servicio</p>
            <p className="service-value">{serviceType}</p>
          </div>

          {/* 6. COBRO */}
          <div className="payment-summary">
            <div>
              <p className="payment-label">Tipo de Cobro</p>
              <p className="payment-description">
                {totalPrice > 0 ? "Reserva prepagada / Estimada" : "Consumo directo en mesa"}
              </p>
            </div>
            <div className="text-right">
              <p className="payment-label">Total Est.</p>
              <p className="payment-amount">S/ {totalPrice.toFixed(2)}</p>
            </div>
          </div>

          {/* 7. NOTAS */}
          <div>
            <p className="field-label">Notas / Peticiones Especiales</p>
            <p className="notes-value">{specialRequests}</p>
          </div>
        </div>

        <button onClick={onClose} className="close-action-btn">
          Cerrar
        </button>
      </div>
    </div>
  );
};

export default function ReservationsList({ onScanQR }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedBookingForModal, setSelectedBookingForModal] = useState(null);
  const [activeTab, setActiveTab] = useState("PENDING");

  const handleRefresh = async () => {
    try {
      setLoading(true);
      const res = await getBookingsRequest();
      const rawData = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.bookings)
        ? res.data.bookings
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : [];

      setBookings(rawData);
    } catch (e) {
      console.error("Error al obtener reservas:", e);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        const res = await getBookingsRequest();
        const rawData = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.bookings)
          ? res.data.bookings
          : Array.isArray(res?.data?.data)
          ? res.data.data
          : [];

        setBookings(rawData);
      } catch (e) {
        console.error("Error al obtener reservas iniciales:", e);
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, []);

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

      setSelectedBookingForModal((prev) => {
        if (!prev) return null;
        const isMatch =
          (prev._id && prev._id === updatedBooking._id) ||
          (prev.id && prev.id === updatedBooking.id);
        return isMatch ? { ...prev, ...updatedBooking } : prev;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleStatus = async (id, status) => {
    try {
      setUpdatingId(id);

      const targetBooking = bookings.find((b) => b._id === id || b.id === id);

      await updateBookingStatusRequest(id, status);

      if (status === "COMPLETADA" && targetBooking) {
        let tableId = null;
        if (targetBooking.table) {
          if (typeof targetBooking.table === "object") {
            tableId = targetBooking.table._id || targetBooking.table.id;
          } else {
            tableId = targetBooking.table;
          }
        }
        tableId = tableId || targetBooking.tableId || targetBooking.mesaId;

        if (tableId) {
          try {
            await updateTableStatusRequest(tableId, "OCCUPIED");
          } catch (tableErr) {
            console.warn("⚠️ No se pudo cambiar el estado de la mesa a OCCUPIED:", tableErr);
          }
        }
      }

      setBookings((prev) =>
        prev.map((b) => (b._id === id || b.id === id ? { ...b, status } : b))
      );

      if (
        selectedBookingForModal &&
        (selectedBookingForModal._id === id || selectedBookingForModal.id === id)
      ) {
        setSelectedBookingForModal((prev) => ({ ...prev, status }));
      }
    } catch (e) {
      console.error("Error al actualizar la reserva:", e);
      alert("No se pudo actualizar el estado de la reserva.");
    } finally {
      setUpdatingId(null);
    }
  };

  const getLocalDateString = (dateInput) => {
    if (!dateInput) return "";
    return String(dateInput).split("T")[0];
  };

  const todayStr = new Date().toLocaleDateString("sv-SE");

  const isPendingStatus = (st) =>
    ["PENDIENTE", "PENDING", ""].includes(String(st || "").toUpperCase());
  const isConfirmedStatus = (st) =>
    ["CONFIRMADA", "CONFIRMED"].includes(String(st || "").toUpperCase());
  const isCancelledStatus = (st) =>
    ["CANCELADA", "CANCELLED"].includes(String(st || "").toUpperCase());
  const isCompletedStatus = (st) =>
    ["COMPLETADA", "COMPLETED"].includes(String(st || "").toUpperCase());

  const pendingCount = bookings.filter((b) => isPendingStatus(b.status)).length;
  const todayCount = bookings.filter(
    (b) => getLocalDateString(b.fecha || b.bookingDate || b.date) === todayStr
  ).length;
  const confirmedCount = bookings.filter((b) => isConfirmedStatus(b.status)).length;
  const cancelledCount = bookings.filter((b) => isCancelledStatus(b.status)).length;
  const completedCount = bookings.filter((b) => isCompletedStatus(b.status)).length;
  const totalCount = bookings.length;

  const filteredBookings = bookings.filter((b) => {
    const bDate = getLocalDateString(b.fecha || b.bookingDate || b.date);

    if (activeTab === "PENDING") return isPendingStatus(b.status);
    if (activeTab === "TODAY") return bDate === todayStr;
    if (activeTab === "CONFIRMED") return isConfirmedStatus(b.status);
    if (activeTab === "CANCELLED") return isCancelledStatus(b.status);
    if (activeTab === "COMPLETED") return isCompletedStatus(b.status);
    return true;
  });

  return (
    <div className="reservations-container">
      {/* HEADER */}
      <div className="reservations-header">
        <div>
          <h1 className="header-title">Listado de Reservas</h1>
          <p className="header-subtitle">
            Acepta solicitudes entrantes o consulta el estado de las mesas.
          </p>
        </div>
        <div className="header-actions">
          {onScanQR && (
            <button onClick={onScanQR} className="btn-qr">
              📷 Escanear QR
            </button>
          )}
          <button onClick={handleRefresh} className="btn-refresh">
            🔄 Actualizar
          </button>
        </div>
      </div>

      {/* PESTAÑAS DE FILTRADO */}
      <div className="tabs-container">
        <button
          onClick={() => setActiveTab("PENDING")}
          className={`tab-btn tab-pending ${activeTab === "PENDING" ? "active" : ""}`}
        >
          ⏳ Por Aceptar
          <span className="tab-badge">{pendingCount}</span>
        </button>

        <button
          onClick={() => setActiveTab("TODAY")}
          className={`tab-btn tab-today ${activeTab === "TODAY" ? "active" : ""}`}
        >
          📅 Reservas del Día
          <span className="tab-badge">{todayCount}</span>
        </button>

        <button
          onClick={() => setActiveTab("CONFIRMED")}
          className={`tab-btn tab-confirmed ${activeTab === "CONFIRMED" ? "active" : ""}`}
        >
          ✅ Confirmadas
          <span className="tab-badge">{confirmedCount}</span>
        </button>

        <button
          onClick={() => setActiveTab("COMPLETED")}
          className={`tab-btn tab-completed ${activeTab === "COMPLETED" ? "active" : ""}`}
        >
          🏁 Completadas
          <span className="tab-badge">{completedCount}</span>
        </button>

        <button
          onClick={() => setActiveTab("CANCELLED")}
          className={`tab-btn tab-cancelled ${activeTab === "CANCELLED" ? "active" : ""}`}
        >
          ❌ Canceladas
          <span className="tab-badge">{cancelledCount}</span>
        </button>

        <button
          onClick={() => setActiveTab("ALL")}
          className={`tab-btn tab-all ${activeTab === "ALL" ? "active" : ""}`}
        >
          📜 Historial Completo
          <span className="tab-badge">{totalCount}</span>
        </button>
      </div>

      {loading && (
        <div className="loading-state">
          <p>Cargando reservas...</p>
        </div>
      )}

      {/* TARJETAS DE RESERVA */}
      {!loading && (
        <div className="cards-list">
          {filteredBookings.length > 0 ? (
            filteredBookings.map((b) => {
              const bookingId = b._id || b.id;
              const isUpdating = updatingId === bookingId;

              const isConfirmed = isConfirmedStatus(b.status);
              const isCancelled = isCancelledStatus(b.status);
              const isCompleted = isCompletedStatus(b.status);

              const clientName = getClientName(b);
              const rawDate = getLocalDateString(b.fecha || b.bookingDate || b.date);
              const bookingDate = rawDate ? formatDisplayDate(rawDate) : "Fecha N/D";
              const createdAtStr = formatCreatedAt(
                b.createdAt || b.created_at || b.fechaCreacion
              );
              const bookingTime = getBookingTime(b);
              const guestsCount = getGuestsCount(b);
              const totalPrice = getTotalPrice(b);
              const serviceType = getServiceType(b);

              const { tableNum, tableZone } = getTableInfo(b);

              const getBadgeClass = () => {
                if (isCompleted) return "status-badge status-completed";
                if (isConfirmed) return "status-badge status-confirmed";
                if (isCancelled) return "status-badge status-cancelled";
                return "status-badge status-pending";
              };

              return (
                <div key={bookingId} className="booking-card">
                  <div className="card-info">
                    <div className="card-header-row">
                      <p className="table-title">
                        {tableNum}{" "}
                        {tableZone ? <span className="zone-text">({tableZone})</span> : ""}
                      </p>
                      <span className={getBadgeClass()}>{b.status || "PENDIENTE"}</span>
                    </div>
                    <p className="client-text">
                      Cliente: <span>{clientName}</span>
                    </p>
                    <div className="booking-details-box">
                      <p>📅 Para el: {bookingDate}</p>
                      <p>🕒 {bookingTime}</p>
                      <p>📝 Realizada: {createdAtStr}</p>
                      <p>👥 {guestsCount} pers.</p>
                      <p className="service-type">
                        Servicio: <span>{serviceType}</span>
                      </p>
                      <p className="total-price">Total Est.: S/ {totalPrice.toFixed(2)}</p>
                    </div>
                  </div>

                  {/* ACCIONES */}
                  <div className="card-actions">
                    <button
                      onClick={() => setSelectedBookingForModal(b)}
                      className="btn-action btn-detail"
                    >
                      🔍 Ver Detalle
                    </button>

                    <button
                      onClick={() => handleStatus(bookingId, "CONFIRMADA")}
                      disabled={isConfirmed || isCompleted || isUpdating}
                      className="btn-action btn-accept"
                    >
                      {isUpdating && updatingId === bookingId ? "Procesando..." : "✓ Aceptar"}
                    </button>

                    {isConfirmed && (
                      <button
                        onClick={() => handleStatus(bookingId, "COMPLETADA")}
                        disabled={isUpdating}
                        className="btn-action btn-complete"
                      >
                        {isUpdating && updatingId === bookingId ? "..." : "🏁 Finalizar"}
                      </button>
                    )}

                    <button
                      onClick={() => handleStatus(bookingId, "CANCELADA")}
                      disabled={isCancelled || isCompleted || isUpdating}
                      className="btn-action btn-cancel"
                    >
                      {isUpdating && updatingId === bookingId ? "..." : "✕ Cancelar"}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-state">
              <p>No hay reservas registradas en este apartado actualmente.</p>
            </div>
          )}
        </div>
      )}

      {/* MODAL */}
      {selectedBookingForModal && (
        <BookingDetailModal
          booking={selectedBookingForModal}
          onClose={() => setSelectedBookingForModal(null)}
        />
      )}
    </div>
  );
}