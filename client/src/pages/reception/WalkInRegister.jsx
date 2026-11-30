import { useState, useEffect, useCallback, useMemo } from "react";
import { io } from "socket.io-client";
import { getTablesRequest } from "../../api/tables.api";
import {
  createBookingRequest,
  getBookingsRequest,
  verifyBookingQRRequest
} from "../../api/bookings.api";
import QRScannerModal from "../../components/QRScannerModal";
import "./WalkInRegister.scss";

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3977";

const EVENT_RATES = {
  "Casual": 0,
  "Cumpleaños": 5,
  "Corporativo": 10,
  "Matrimonio / Aniversario": 12,
  "Evento Privado / Cierre de Local": 15
};

// Solo las reservas activas bloquean disponibilidad (excluye COMPLETADA, FINALIZADA, PAGADA y CANCELADA)
const ACTIVE_BOOKING_STATUSES = [
  "PENDIENTE",
  "PENDING",
  "CONFIRMADA",
  "CONFIRMED",
  "EN_SALON",
  "INGRESADO",
  "AUTO"
];

export default function WalkInRegister() {
  const getTodayDate = () => new Date().toLocaleDateString("en-CA");
  const getCurrentTime = () => new Date().toTimeString().slice(0, 5);

  const getEstimatedEndTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 90);
    return now.toTimeString().slice(0, 5);
  };

  const [client, setClient] = useState({
    docType: "DNI",
    docNumber: "",
    firstName: "",
    lastName: "",
    companyName: "",
    email: "",
    phone: "",
    guests: 2,
    tableId: "",
    bookingDate: getTodayDate(),
    startTime: getCurrentTime(),
    endTime: getEstimatedEndTime(),
    zone: "Salón Principal",
    eventType: "Casual",
    channel: "Reserva Presencial",
    waiter: "Mozo General",
    invoiceType: "Sin Comprobante",
    customTotalPrice: null,
    advancePayment: 0,
    paymentMethod: "Efectivo",
    toleranceMinutes: 15,
    status: "AUTO",
    notes: ""
  });

  const [tables, setTables] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [reloadTrigger, setReloadTrigger] = useState(0);

  // Estados para Filtros y Búsqueda del Historial
  const [activeTab, setActiveTab] = useState("TODAY");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTableFilter, setSelectedTableFilter] = useState("ALL");

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannedBooking, setScannedBooking] = useState(null);
  const [selectedBookingDetails, setSelectedBookingDetails] = useState(null);

  const totalHours = useMemo(() => {
    if (!client.startTime || !client.endTime) return 1;
    const [h1, m1] = client.startTime.split(":").map(Number);
    const [h2, m2] = client.endTime.split(":").map(Number);
    const diffInMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
    const diffInHours = diffInMinutes / 60;
    return diffInHours > 0 ? diffInHours : 1;
  }, [client.startTime, client.endTime]);

  useEffect(() => {
    let isMounted = true;

    const loadSalonData = async () => {
      try {
        const [resTables, resBookings] = await Promise.all([
          getTablesRequest(),
          getBookingsRequest()
        ]);

        if (!isMounted) return;

        const rawTables = Array.isArray(resTables?.data)
          ? resTables.data
          : resTables?.data?.tables || resTables?.data?.data || [];
        setTables(rawTables);

        const rawBookings = Array.isArray(resBookings?.data)
          ? resBookings.data
          : resBookings?.data?.bookings || resBookings?.data?.data || [];
        setAllBookings(rawBookings);
      } catch (err) {
        console.error("Error cargando datos:", err);
      }
    };

    loadSalonData();

    const handleFocus = () => {
      loadSalonData();
    };
    window.addEventListener("focus", handleFocus);

    const socket = io(SOCKET_URL, {
      transports: ["polling", "websocket"],
      reconnectionAttempts: 3,
      timeout: 5000,
      autoConnect: true
    });

    socket.on("booking_created", (newBooking) => {
      if (!newBooking || !isMounted) return;
      setAllBookings((prev) => {
        const idNew = newBooking._id || newBooking.id;
        const exists = prev.some((b) => (b._id || b.id) === idNew);
        return exists ? prev : [newBooking, ...prev];
      });
    });

    socket.on("booking_updated", (updatedBooking) => {
      if (!updatedBooking || !isMounted) return;
      setAllBookings((prev) =>
        prev.map((item) => {
          const isMatch =
            (item._id && item._id === updatedBooking._id) ||
            (item.id && item.id === updatedBooking.id);
          return isMatch ? { ...item, ...updatedBooking } : item;
        })
      );
    });

    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleFocus);
      socket.disconnect();
    };
  }, [reloadTrigger]);

  const refreshData = useCallback(() => {
    setReloadTrigger((prev) => prev + 1);
  }, []);

  const availableTables = useMemo(() => {
    if (!client.bookingDate || !client.startTime || !client.endTime) return [];

    const timeToMinutes = (timeStr) => {
      if (!timeStr) return 0;
      const [h, m] = timeStr.split(":").map(Number);
      return h * 60 + m;
    };

    const reqStart = timeToMinutes(client.startTime);
    const reqEnd = timeToMinutes(client.endTime);

    return tables.filter((table) => {
      const tableId = String(table._id || table.id);

      const hasConflict = allBookings.some((booking) => {
        const bDate = String(booking.bookingDate || booking.date || "").split("T")[0];
        if (bDate !== client.bookingDate) return false;

        const bStatus = String(booking.status || "").toUpperCase();
        if (!ACTIVE_BOOKING_STATUSES.includes(bStatus)) return false;

        const bTableIds = Array.isArray(booking.tableIds)
          ? booking.tableIds.map((id) => String(id))
          : [String(booking.tableId || booking.table?._id || booking.table)];

        const isThisTableOccupied = bTableIds.includes(tableId) || booking.isFullVenue;
        if (!isThisTableOccupied) return false;

        const bStart = timeToMinutes(booking.startTime);
        const bEnd = timeToMinutes(booking.endTime);

        return reqStart < bEnd && reqEnd > bStart;
      });

      return !hasConflict;
    });
  }, [tables, allBookings, client.bookingDate, client.startTime, client.endTime]);

  const totalVenueCapacity = useMemo(() => {
    return tables.reduce((acc, t) => acc + Number(t.capacity || 0), 0);
  }, [tables]);

  const computedTotalPrice = useMemo(() => {
    if (client.customTotalPrice !== null && client.customTotalPrice !== undefined) {
      return client.customTotalPrice;
    }
    const ratePerHour = EVENT_RATES[client.eventType] || 0;
    if (ratePerHour > 0 || client.tableId === "ALL_TABLES") {
      const activeRate = ratePerHour > 0 ? ratePerHour : 15;
      const calculated = Number(client.guests || 0) * totalHours * activeRate;
      return Math.round(calculated * 100) / 100;
    }
    return 0;
  }, [client.customTotalPrice, client.eventType, client.tableId, client.guests, totalHours]);

  const canBookFullVenue = availableTables.length === tables.length && tables.length > 0;
  const isToday = client.bookingDate === getTodayDate();
  const pendingBalance = Math.max(
    0,
    Number(computedTotalPrice || 0) - Number(client.advancePayment || 0)
  );

  const getClientDataFromBooking = (booking) => {
    if (!booking) {
      return {
        name: "N/A",
        email: "Sin correo",
        phone: "Sin teléfono",
        docType: "DOC",
        docNumber: "Sin doc"
      };
    }

    const name =
      booking.clientName ||
      booking.guestName ||
      booking.customerName ||
      booking.name ||
      "Cliente Registrado";
    const email =
      booking.clientEmail ||
      booking.guestEmail ||
      booking.customerEmail ||
      booking.email ||
      "Sin correo";
    const phone =
      booking.clientPhone ||
      booking.guestPhone ||
      booking.customerPhone ||
      booking.phone ||
      "Sin teléfono";
    const docType = booking.clientDocType || booking.docType || "DOC";
    const docNumber = booking.clientDocNumber || booking.docNumber || "Sin doc";

    return { name, email, phone, docType, docNumber };
  };

  const filteredBookings = useMemo(() => {
    const todayStr = getTodayDate();
    const query = searchQuery.toLowerCase().trim();

    return allBookings.filter((b) => {
      const clientData = getClientDataFromBooking(b);
      const bDate = String(b.bookingDate || b.date || "").split("T")[0];

      const matchesSearch =
        clientData.name.toLowerCase().includes(query) ||
        clientData.email.toLowerCase().includes(query) ||
        clientData.docNumber.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      if (activeTab === "TODAY") {
        return bDate === todayStr;
      }
      if (activeTab === "FULL_VENUE") {
        return Boolean(b.isFullVenue);
      }
      if (activeTab === "BY_TABLE") {
        if (b.isFullVenue) return false;
        if (selectedTableFilter === "ALL") return true;
        const bTableId = String(b.tableId || b.table?._id || b.table);
        return bTableId === selectedTableFilter;
      }

      return true;
    });
  }, [allBookings, activeTab, searchQuery, selectedTableFilter]);

  const updateClientField = (field, value) => {
    setClient((prev) => {
      const updated = { ...prev, [field]: value };
      if (["eventType", "guests", "tableId", "startTime", "endTime"].includes(field)) {
        updated.customTotalPrice = null;
      }
      return updated;
    });
  };

  const handleDocTypeChange = (e) => {
    const newDocType = e.target.value;
    setClient((prev) => {
      let updatedInvoice = prev.invoiceType;
      if (newDocType === "RUC") {
        updatedInvoice = "Factura";
      } else if (prev.invoiceType === "Factura") {
        updatedInvoice = "Boleta";
      }

      return {
        ...prev,
        docType: newDocType,
        invoiceType: updatedInvoice
      };
    });
  };

  const handleInvoiceTypeChange = (e) => {
    const newInvoice = e.target.value;
    setClient((prev) => {
      let updatedDocType = prev.docType;
      if (newInvoice === "Factura") {
        updatedDocType = "RUC";
      } else if (prev.docType === "RUC") {
        updatedDocType = "DNI";
      }

      return {
        ...prev,
        invoiceType: newInvoice,
        docType: updatedDocType
      };
    });
  };

  const handleTableSelect = (e) => {
    const value = e.target.value;
    if (value === "ALL_TABLES") {
      const initialGuests =
        Number(client.guests) > 0 ? Number(client.guests) : totalVenueCapacity || 10;
      setClient((prev) => ({
        ...prev,
        tableId: "ALL_TABLES",
        guests: initialGuests,
        eventType: "Evento Privado / Cierre de Local",
        customTotalPrice: null
      }));
    } else {
      setClient((prev) => ({
        ...prev,
        tableId: value,
        eventType:
          prev.eventType === "Evento Privado / Cierre de Local" ? "Casual" : prev.eventType,
        customTotalPrice: null
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!client.tableId) {
      setMessage({ type: "error", text: "Selecciona una mesa o la opción de Local Completo." });
      return;
    }

    if (client.startTime >= client.endTime) {
      setMessage({ type: "error", text: "La hora de fin debe ser posterior a la hora de inicio." });
      return;
    }

    if (client.invoiceType === "Factura" && client.docType !== "RUC") {
      setMessage({ type: "error", text: "Para emitir Factura se requiere seleccionar RUC." });
      return;
    }

    if (client.docType === "RUC" && client.docNumber.trim().length !== 11) {
      setMessage({ type: "error", text: "El RUC debe tener exactamente 11 dígitos." });
      return;
    }

    const fullName =
      client.docType === "RUC" && client.companyName
        ? client.companyName
        : `${client.firstName.trim()} ${client.lastName.trim()}`.trim();

    let finalStatus = client.status;
    if (client.status === "AUTO") {
      finalStatus = isToday ? "EN_SALON" : "CONFIRMADA";
    }

    const isFullVenue = client.tableId === "ALL_TABLES";
    const selectedTablesArray = isFullVenue
      ? tables.map((t) => t._id || t.id)
      : [client.tableId];

    setLoading(true);
    try {
      await createBookingRequest({
        tableId: isFullVenue ? tables[0]?._id : client.tableId,
        tableIds: selectedTablesArray,
        isFullVenue: isFullVenue,
        bookingDate: client.bookingDate,
        startTime: client.startTime,
        endTime: client.endTime,
        clientName: fullName,
        guestName: fullName,
        clientDocType: client.docType,
        clientDocNumber: client.docNumber.trim(),
        clientEmail: client.email.trim(),
        guestEmail: client.email.trim(),
        email: client.email.trim(),
        clientPhone: client.phone.trim(),
        guestPhone: client.phone.trim(),
        phone: client.phone.trim(),
        guestsCount: Number(client.guests),
        totalPrice: Number(computedTotalPrice),
        advancePayment: Number(client.advancePayment),
        paymentMethod: client.paymentMethod,
        toleranceMinutes: Number(client.toleranceMinutes),
        eventType: client.eventType,
        channel: client.channel,
        waiter: client.waiter,
        invoiceType: client.invoiceType,
        zone: isFullVenue ? "Todo el Restaurante" : client.zone,
        specialRequests: client.notes,
        status: finalStatus,
        sendEmail: true
      });

      setMessage({
        type: "success",
        text: `¡${isFullVenue ? "Cierre de Local registrado" : "Reserva registrada"} con éxito! Ticket enviado a ${client.email}.`
      });

      setClient({
        docType: "DNI",
        docNumber: "",
        firstName: "",
        lastName: "",
        companyName: "",
        email: "",
        phone: "",
        guests: 2,
        tableId: "",
        bookingDate: getTodayDate(),
        startTime: getCurrentTime(),
        endTime: getEstimatedEndTime(),
        zone: "Salón Principal",
        eventType: "Casual",
        channel: "Reserva Presencial",
        waiter: "Mozo General",
        invoiceType: "Sin Comprobante",
        customTotalPrice: null,
        advancePayment: 0,
        paymentMethod: "Efectivo",
        toleranceMinutes: 15,
        status: "AUTO",
        notes: ""
      });

      refreshData();
    } catch (err) {
      console.error("Error al registrar:", err);
      setMessage({
        type: "error",
        text: err?.response?.data?.msg || "Error al procesar el registro."
      });
    } finally {
      setLoading(false);
    }
  };

  const handleScanSuccess = async (decodedText) => {
    setIsScannerOpen(false);
    const cleanId = decodedText.trim();

    try {
      setLoading(true);
      const res = await verifyBookingQRRequest(cleanId);
      const bookingData = res?.data?.booking || res?.data;

      if (bookingData) {
        setScannedBooking(bookingData);
        setMessage({ type: "success", text: "¡Ticket escaneado correctamente!" });
        refreshData();
      } else {
        setMessage({ type: "error", text: `Registro no encontrado: ${cleanId}` });
      }
    } catch {
      setMessage({ type: "error", text: "Código inválido o expirado." });
    } finally {
      setLoading(false);
    }
  };

  const handleEditBooking = (b) => {
    setSelectedBookingDetails(null);
    window.scrollTo({ top: 0, behavior: "smooth" });

    const clientNameValue = b.clientName || b.guestName || b.name || "";
    const parts = clientNameValue.split(" ");
    const fName = parts[0] || "";
    const lName = parts.slice(1).join(" ") || "";

    const emailValue = b.clientEmail || b.guestEmail || b.email || "";
    const phoneValue = b.clientPhone || b.guestPhone || b.phone || "";

    setClient({
      docType: b.clientDocType || b.docType || "DNI",
      docNumber: b.clientDocNumber || b.docNumber || "",
      firstName: fName,
      lastName: lName,
      companyName: (b.clientDocType || b.docType) === "RUC" ? clientNameValue : "",
      email: emailValue,
      phone: phoneValue,
      guests: b.guestsCount || b.guests || 2,
      tableId: b.isFullVenue ? "ALL_TABLES" : b.tableId || b.table?._id || b.table || "",
      bookingDate: String(b.bookingDate || getTodayDate()).split("T")[0],
      startTime: b.startTime || getCurrentTime(),
      endTime: b.endTime || getEstimatedEndTime(),
      zone: b.zone || "Salón Principal",
      eventType: b.eventType || "Casual",
      channel: b.channel || "Reserva Presencial",
      waiter: b.waiter || "Mozo General",
      invoiceType: b.invoiceType || "Sin Comprobante",
      customTotalPrice: b.totalPrice || null,
      advancePayment: b.advancePayment || 0,
      paymentMethod: b.paymentMethod || "Efectivo",
      toleranceMinutes: b.toleranceMinutes || 15,
      status: b.status || "CONFIRMADA",
      notes: b.specialRequests || b.notes || ""
    });

    setMessage({
      type: "success",
      text: "Datos cargados en el formulario principal para edición."
    });
  };

  return (
    <div className="walkin-container">
      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      {/* Header */}
      <div className="header-section">
        <div>
          <h1>Recepción y Control de Ingreso</h1>
          <p>Gestión de Walk-Ins, Reservas Individuales y Eventos Especiales.</p>
        </div>

        <div className="actions">
          <button type="button" onClick={() => setIsScannerOpen(true)} className="btn-primary">
            📷 Escanear QR
          </button>
          <button type="button" onClick={refreshData} className="btn-secondary">
            🔄 Actualizar
          </button>
        </div>
      </div>

      {message.text && <div className={`alert ${message.type}`}>{message.text}</div>}

      {/* Banner QR */}
      {scannedBooking &&
        (() => {
          const clientData = getClientDataFromBooking(scannedBooking);
          return (
            <div className="scanned-banner">
              <div>
                <p className="status-label">✓ Ticket QR Verificado</p>
                <p className="client-title">{clientData.name}</p>
                <p className="details">
                  {scannedBooking.isFullVenue
                    ? "🏢 Evento Privado (Local Completo)"
                    : `Mesa #${
                        scannedBooking.tableNumber || scannedBooking.table?.number || "S/N"
                      }`}{" "}
                  • Fecha: {String(scannedBooking.bookingDate || "").split("T")[0]} (
                  {scannedBooking.startTime} - {scannedBooking.endTime})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScannedBooking(null)}
                className="btn-close-banner"
              >
                Cerrar Detalle
              </button>
            </div>
          );
        })()}

      {/* Grid Principal Form / Panel */}
      <div className="main-grid">
        <form onSubmit={handleSubmit} className="register-form">
          <div className="section-divider">
            <span className="title">1. Identificación del Cliente / Empresa</span>
            <span className="required">* Obligatorio</span>
          </div>

          <div className="form-grid cols-4">
            <div>
              <label>TIPO DOC.</label>
              <select value={client.docType} onChange={handleDocTypeChange}>
                <option value="DNI">DNI</option>
                <option value="RUC">RUC</option>
                <option value="C.E.">C.E.</option>
                <option value="Pasaporte">Pasaporte</option>
              </select>
            </div>

            <div>
              <label>Nº DOCUMENTO *</label>
              <input
                type="text"
                required
                value={client.docNumber}
                onChange={(e) => updateClientField("docNumber", e.target.value)}
                placeholder={
                  client.docType === "RUC" ? "RUC de 11 dígitos" : "Nº Identificación"
                }
              />
            </div>

            {client.docType === "RUC" ? (
              <div className="span-2">
                <label>RAZÓN SOCIAL *</label>
                <input
                  type="text"
                  required
                  value={client.companyName}
                  onChange={(e) => updateClientField("companyName", e.target.value)}
                  placeholder="Empresa SAC / EIRL"
                />
              </div>
            ) : (
              <>
                <div>
                  <label>NOMBRES *</label>
                  <input
                    type="text"
                    required
                    value={client.firstName}
                    onChange={(e) => updateClientField("firstName", e.target.value)}
                    placeholder="Nombres"
                  />
                </div>
                <div>
                  <label>APELLIDOS *</label>
                  <input
                    type="text"
                    required
                    value={client.lastName}
                    onChange={(e) => updateClientField("lastName", e.target.value)}
                    placeholder="Apellidos"
                  />
                </div>
              </>
            )}
          </div>

          <div className="form-grid cols-2">
            <div>
              <label>CORREO ELECTRÓNICO *</label>
              <input
                type="email"
                required
                value={client.email}
                onChange={(e) => updateClientField("email", e.target.value)}
                placeholder="cliente@gmail.com"
              />
            </div>

            <div>
              <label>TELÉFONO / CELULAR</label>
              <input
                type="tel"
                value={client.phone}
                onChange={(e) => updateClientField("phone", e.target.value)}
                placeholder="987654321"
              />
            </div>
          </div>

          <div className="section-divider">
            <span className="title">2. Horario y Espacio</span>
          </div>

          <div className="form-grid cols-3">
            <div>
              <label>FECHA *</label>
              <input
                type="date"
                required
                value={client.bookingDate}
                onChange={(e) => updateClientField("bookingDate", e.target.value)}
              />
            </div>

            <div>
              <label>HORA INICIO *</label>
              <input
                type="time"
                required
                value={client.startTime}
                onChange={(e) => updateClientField("startTime", e.target.value)}
              />
            </div>

            <div>
              <label>HORA FIN (ESTIMADA) *</label>
              <input
                type="time"
                required
                value={client.endTime}
                onChange={(e) => updateClientField("endTime", e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid cols-3">
            <div>
              <label>MESA / ESPACIO *</label>
              <select required value={client.tableId} onChange={handleTableSelect}>
                <option value="">Seleccionar...</option>
                <option value="ALL_TABLES" disabled={!canBookFullVenue} className="option-full">
                  {canBookFullVenue
                    ? `🏢 LOCAL COMPLETO (${totalVenueCapacity}p)`
                    : "🏢 LOCAL COMPLETO (Ocupado por reservas)"}
                </option>
                <option disabled>──────────</option>
                {availableTables.map((t) => (
                  <option key={t._id || t.id} value={t._id || t.id}>
                    Mesa #{t.number} ({t.capacity}p)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>PERSONAS *</label>
              <input
                type="number"
                min="1"
                required
                value={client.guests}
                onChange={(e) => updateClientField("guests", e.target.value)}
              />
            </div>

            <div>
              <label>TOLERANCIA (MIN)</label>
              <select
                value={client.toleranceMinutes}
                onChange={(e) => updateClientField("toleranceMinutes", e.target.value)}
              >
                <option value="10">10 Minutos</option>
                <option value="15">15 Minutos</option>
                <option value="20">20 Minutos</option>
                <option value="30">30 Minutos</option>
              </select>
            </div>
          </div>

          <div className="section-divider">
            <span className="title">3. Tipo de Evento y Personal</span>
          </div>

          <div className="form-grid cols-3">
            <div>
              <label>TIPO DE EVENTO *</label>
              <select
                value={client.eventType}
                onChange={(e) => updateClientField("eventType", e.target.value)}
                className="bold"
              >
                <option value="Casual">Casual (Sin costo adicional)</option>
                <option value="Cumpleaños">Cumpleaños (S/ 5 por pers/hora)</option>
                <option value="Corporativo">Corporativo (S/ 10 por pers/hora)</option>
                <option value="Matrimonio / Aniversario">
                  Matrimonio / Aniv. (S/ 12 por pers/hora)
                </option>
                <option value="Evento Privado / Cierre de Local">
                  Cierre de Local (S/ 15 por pers/hora)
                </option>
              </select>
            </div>

            <div>
              <label>MOZO ASIGNADO</label>
              <select
                value={client.waiter}
                onChange={(e) => updateClientField("waiter", e.target.value)}
              >
                <option value="Mozo General">Turno General / Equipo Completo</option>
                <option value="Juan Pérez">Juan Pérez</option>
                <option value="Maria Gomez">Maria Gomez</option>
              </select>
            </div>

            <div>
              <label>COMPROBANTE</label>
              <select value={client.invoiceType} onChange={handleInvoiceTypeChange}>
                <option value="Sin Comprobante">Sin Comprobante</option>
                <option value="Boleta">Boleta de Venta</option>
                <option value="Factura">Factura</option>
              </select>
            </div>
          </div>

          <div className="section-divider">
            <span className="title">4. Datos del Cobro y Garantía</span>
          </div>

          <div className="payment-box">
            <div>
              <label>MONTO TOTAL (S/)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={computedTotalPrice}
                onChange={(e) => updateClientField("customTotalPrice", Number(e.target.value))}
                placeholder="0.00"
              />
              {EVENT_RATES[client.eventType] > 0 && (
                <span className="rate-hint">
                  S/ {EVENT_RATES[client.eventType]} × {client.guests}p × {totalHours}h
                </span>
              )}
            </div>

            <div>
              <label>ADELANTO / GARANTÍA (S/)</label>
              <input
                type="number"
                min="0"
                step="5"
                value={client.advancePayment}
                onChange={(e) => updateClientField("advancePayment", e.target.value)}
                placeholder="0.00"
                className="text-emerald"
              />
            </div>

            <div>
              <label>MÉTODO DE PAGO</label>
              <select
                value={client.paymentMethod}
                onChange={(e) => updateClientField("paymentMethod", e.target.value)}
              >
                <option value="Efectivo">Efectivo</option>
                <option value="Yape / Plin">Yape / Plin</option>
                <option value="Tarjeta de Débito/Crédito">Tarjeta de Débito/Crédito</option>
                <option value="Transferencia Bancaria">Transferencia Bancaria</option>
              </select>
            </div>

            <div>
              <label>SALDO PENDIENTE</label>
              <div className="pending-balance">S/ {pendingBalance.toFixed(2)}</div>
            </div>
          </div>

          <div>
            <label>OBSERVACIONES / CONTRATO DE EVENTO</label>
            <textarea
              rows="2"
              value={client.notes}
              onChange={(e) => updateClientField("notes", e.target.value)}
              placeholder="Ej: Menú corporativo acordado, DJ presencial, montaje especial de mesas..."
            />
          </div>

          <button type="submit" disabled={loading} className="btn-submit">
            {loading
              ? "Procesando..."
              : client.tableId === "ALL_TABLES"
              ? "🏢 Registrar Evento Privado y Bloquear Restaurante"
              : "✉️ Registrar y Enviar Confirmación por Correo"}
          </button>
        </form>

        {/* Panel Lateral */}
        <div className="side-panel">
          <h2>Estado del Salón para el Horario</h2>

          <div className="capacity-card">
            <p className="card-label">AFORO Y DISPONIBILIDAD</p>
            <p className="card-number">
              {availableTables.length} / {tables.length} Mesas
            </p>
            <p className="card-status">
              {canBookFullVenue
                ? "✓ Apto para cierre total de local"
                : "✕ Hay mesas reservadas en este horario"}
            </p>
          </div>

          <div>
            <p className="sub-label">
              Mesas Libres de {client.startTime} a {client.endTime}
            </p>
            <div className="tags-container">
              {availableTables.length > 0 ? (
                availableTables.map((t) => (
                  <span key={t._id || t.id} className="table-tag">
                    Mesa #{t.number} ({t.capacity}p)
                  </span>
                ))
              ) : (
                <p className="no-tables">No hay mesas libres para este rango.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabla de Historial */}
      <div className="history-section">
        <div className="history-header">
          <div>
            <h2>RESERVAS REGISTRADAS / HISTORIAL</h2>
            <p>
              Haz clic en cualquier fila o en "Ver Detalles" para consultar o editar la
              información.
            </p>
          </div>
          <button type="button" onClick={refreshData} className="btn-refresh">
            🔄 Actualizar lista
          </button>
        </div>

        {/* Barra de Filtros y Búsqueda */}
        <div className="history-toolbar">
          <div className="tab-buttons">
            <button
              type="button"
              className={`tab-btn ${activeTab === "TODAY" ? "active" : ""}`}
              onClick={() => setActiveTab("TODAY")}
            >
              📅 Reservas del Día
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "BY_TABLE" ? "active" : ""}`}
              onClick={() => setActiveTab("BY_TABLE")}
            >
              🪑 Por Mesa
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "FULL_VENUE" ? "active" : ""}`}
              onClick={() => setActiveTab("FULL_VENUE")}
            >
              🏢 Local Completo
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "ALL" ? "active" : ""}`}
              onClick={() => setActiveTab("ALL")}
            >
              📋 Historial General
            </button>
          </div>

          <div className="search-and-select">
            {activeTab === "BY_TABLE" && (
              <select
                value={selectedTableFilter}
                onChange={(e) => setSelectedTableFilter(e.target.value)}
                className="select-table-filter"
              >
                <option value="ALL">Todas las mesas</option>
                {tables.map((t) => (
                  <option key={t._id || t.id} value={t._id || t.id}>
                    Mesa #{t.number}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              placeholder="🔍 Buscar por nombre, email o doc..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {filteredBookings.length === 0 ? (
          <p className="empty-text">No se encontraron reservas con los filtros seleccionados.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>CLIENTE</th>
                  <th>MESA / ESPACIO</th>
                  <th>FECHA Y HORA</th>
                  <th>PERSONAS</th>
                  <th>EVENTO</th>
                  <th>TOTAL / PAGO</th>
                  <th>ESTADO</th>
                  <th style={{ textAlign: "center" }}>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((b) => {
                  const tableNumber = b.isFullVenue
                    ? "🏢 Local Completo"
                    : b.tableNumber || b.table?.number || `Mesa ${b.tableId || "S/N"}`;

                  const clientData = getClientDataFromBooking(b);
                  const isActiveStatus = ACTIVE_BOOKING_STATUSES.includes(
                    String(b.status || "").toUpperCase()
                  );

                  return (
                    <tr key={b._id || b.id} onClick={() => setSelectedBookingDetails(b)}>
                      <td>
                        <p className="name">{clientData.name}</p>
                        <p className="sub">{clientData.email}</p>
                      </td>
                      <td className="table-cell">{tableNumber}</td>
                      <td>
                        <p>{String(b.bookingDate || "").split("T")[0]}</p>
                        <p className="sub">
                          {b.startTime} - {b.endTime}
                        </p>
                      </td>
                      <td className="bold">{b.guestsCount || b.guests || 1} p.</td>
                      <td>
                        <span className="badge-event">{b.eventType || "Casual"}</span>
                      </td>
                      <td>
                        <p className="bold">S/ {b.totalPrice || 0}</p>
                        {Number(b.advancePayment) > 0 && (
                          <p className="advance">Adelanto: S/ {b.advancePayment}</p>
                        )}
                      </td>
                      <td>
                        <span className={`badge-status ${isActiveStatus ? "active" : "pending"}`}>
                          {b.status || "CONFIRMADA"}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedBookingDetails(b)}
                          className="btn-view"
                        >
                          👁️ Ver Detalles
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalles */}
      {selectedBookingDetails &&
        (() => {
          const clientData = getClientDataFromBooking(selectedBookingDetails);
          return (
            <div className="modal-backdrop">
              <div className="modal-card">
                <div className="modal-header">
                  <div>
                    <span className="id-badge">
                      Código ID:{" "}
                      {selectedBookingDetails._id || selectedBookingDetails.id || "N/A"}
                    </span>
                    <h3>Historial y Detalles de Reserva</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBookingDetails(null)}
                    className="btn-close"
                  >
                    ✕
                  </button>
                </div>

                <div className="modal-grid cols-3">
                  <div>
                    <p className="label">Cliente / Empresa</p>
                    <p className="val-bold">{clientData.name}</p>
                  </div>
                  <div>
                    <p className="label">Documento</p>
                    <p className="val-bold">
                      {clientData.docType}: {clientData.docNumber}
                    </p>
                  </div>
                  <div>
                    <p className="label">Correo</p>
                    <p className="val-truncate">{clientData.email}</p>
                  </div>
                  <div>
                    <p className="label">Teléfono</p>
                    <p className="val">{clientData.phone}</p>
                  </div>
                  <div>
                    <p className="label">Comprobante Solic.</p>
                    <p className="val-bold">
                      {selectedBookingDetails.invoiceType || "Sin Comprobante"}
                    </p>
                  </div>
                  <div>
                    <p className="label">Canal de Registro</p>
                    <p className="val-bold">{selectedBookingDetails.channel || "Presencial"}</p>
                  </div>
                </div>

                <div className="modal-grid cols-4 border-boxes">
                  <div className="box">
                    <p className="label">Espacio / Mesa</p>
                    <p className="val-green">
                      {selectedBookingDetails.isFullVenue
                        ? "🏢 Local Completo"
                        : `Mesa #${
                            selectedBookingDetails.tableNumber ||
                            selectedBookingDetails.table?.number ||
                            "S/N"
                          }`}
                    </p>
                  </div>
                  <div className="box">
                    <p className="label">📅 Fecha y Hora</p>
                    <p className="val-bold">
                      {String(selectedBookingDetails.bookingDate || "").split("T")[0]}
                    </p>
                    <p className="val-sub">
                      {selectedBookingDetails.startTime} - {selectedBookingDetails.endTime}
                    </p>
                  </div>
                  <div className="box">
                    <p className="label">Nº Personas</p>
                    <p className="val-bold">
                      {selectedBookingDetails.guestsCount ||
                        selectedBookingDetails.guests ||
                        1}{" "}
                      personas
                    </p>
                  </div>
                  <div className="box">
                    <p className="label">Tipo de Evento</p>
                    <p className="val-bold">{selectedBookingDetails.eventType || "Casual"}</p>
                  </div>
                </div>

                <div className="financial-box">
                  <p className="box-title">Resumen Financiero y Pago</p>
                  <div className="financial-grid">
                    <div>
                      <span className="lbl">Monto Total</span>
                      <span className="val-bold">
                        S/ {selectedBookingDetails.totalPrice || 0}
                      </span>
                    </div>
                    <div>
                      <span className="lbl">Adelanto / Garantía</span>
                      <span className="val-green">
                        S/ {selectedBookingDetails.advancePayment || 0}
                      </span>
                    </div>
                    <div>
                      <span className="lbl">Saldo Pendiente</span>
                      <span className="val-red">
                        S/{" "}
                        {Math.max(
                          0,
                          (selectedBookingDetails.totalPrice || 0) -
                            (selectedBookingDetails.advancePayment || 0)
                        ).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="financial-footer">
                    Método de Pago:{" "}
                    <strong>
                      {(selectedBookingDetails.paymentMethod || "Efectivo").toUpperCase()}
                    </strong>{" "}
                    • Mozo Asignado:{" "}
                    <strong>{selectedBookingDetails.waiter || "Mozo General"}</strong>
                  </p>
                </div>

                {selectedBookingDetails.specialRequests && (
                  <div className="notes-box">
                    <p className="label">Observaciones / Notas</p>
                    <p className="val-italic">{selectedBookingDetails.specialRequests}</p>
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    onClick={() => setSelectedBookingDetails(null)}
                    className="btn-cancel"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditBooking(selectedBookingDetails)}
                    className="btn-edit"
                  >
                    ✏️ Cargar Datos para Editar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}