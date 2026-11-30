import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { domToPng } from "modern-screenshot";
import { io } from "socket.io-client";
import { getTablesRequest } from "../../api/tables.api";
import { createBookingRequest, getBookingsRequest } from "../../api/bookings.api";
import { useAuth } from "../../hooks/useAuth";

const BUFFET_PRICE_PER_PERSON = 79.0;
const WHATSAPP_NUMBER = "51934050234";
const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3977";

// Opciones de zona alineadas con la base de datos
const ZONE_OPTIONS = [
  { value: "ALL", label: "Todas las Zonas" },
  { value: "SALON_PRINCIPAL", label: "Salón Principal" },
  { value: "TERRAZA_MAR", label: "Terraza Mar" },
  { value: "ZONA_FAMILIAR", label: "Zona Familiar" },
];

// Normalizar clave de zona para filtrar sin importar mayúsculas, tildes o guiones bajos
const normalizeZoneKey = (zoneRaw) => {
  const clean = String(zoneRaw || "SALON_PRINCIPAL")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_");

  if (clean.includes("TERRAZA") || clean.includes("MAR")) return "TERRAZA_MAR";
  if (clean.includes("FAMILIAR")) return "ZONA_FAMILIAR";
  if (clean.includes("SALON") || clean.includes("PRINCIPAL")) return "SALON_PRINCIPAL";
  return clean;
};

// Formatear nombre legible de la zona para mostrar en cada tarjeta de mesa
const formatZoneLabel = (zoneRaw) => {
  const key = normalizeZoneKey(zoneRaw);
  const found = ZONE_OPTIONS.find((z) => z.value === key);
  if (found) return found.label;
  return String(zoneRaw || "Salón Principal").replace(/_/g, " ");
};

// Estados que ya finalizaron y NO deben marcar la mesa como ocupada
const CLOSED_BOOKING_STATUSES = [
  "CANCELADA",
  "CANCELLED",
  "CANCELADO",
  "COMPLETADA",
  "COMPLETED",
  "COMPLETADO",
  "FINALIZADA",
  "FINALIZADO",
  "PAGADA",
  "PAGADO",
  "CERRADA",
];

export default function Reserve() {
  const navigate = useNavigate();
  const { user } = useAuth() || {};

  const [selectedTable, setSelectedTable] = useState(null);
  const [tables, setTables] = useState([]);
  const [existingBookings, setExistingBookings] = useState([]);

  const [bookingDate, setBookingDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [guestsCount, setGuestsCount] = useState(2);

  const [selectedZone, setSelectedZone] = useState("ALL");
  const [serviceType, setServiceType] = useState("BUFFET");
  const [specialRequests, setSpecialRequests] = useState("");

  const [message, setMessage] = useState({ type: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tableFilter, setTableFilter] = useState("ALL");

  const [completedBooking, setCompletedBooking] = useState(null);
  const modalCardRef = useRef(null);

  const todayLocalDate = new Date().toLocaleDateString("en-CA");

  const numGuests = Number(guestsCount) || 0;
  const totalPrice = serviceType === "BUFFET" ? numGuests * BUFFET_PRICE_PER_PERSON : 0;

  // Construcción de nombre completo (Nombre + Apellido)
  const currentUser = user?.user || user || {};
  const firstName = String(
    currentUser?.firstname ||
      currentUser?.firstName ||
      currentUser?.name ||
      currentUser?.nombre ||
      ""
  ).trim();
  const lastName = String(
    currentUser?.lastname ||
      currentUser?.lastName ||
      currentUser?.apellido ||
      currentUser?.apellidos ||
      ""
  ).trim();

  const combinedFullName =
    firstName && lastName && !firstName.toLowerCase().includes(lastName.toLowerCase())
      ? `${firstName} ${lastName}`
      : firstName || lastName;

  const clientName =
    currentUser?.fullName ||
    combinedFullName ||
    currentUser?.username ||
    currentUser?.email?.split("@")[0] ||
    "Cliente Presencial";

  // Formatear fecha programada (YYYY-MM-DD -> DD/MM/YYYY)
  const formatBookingDate = (dateStr) => {
    if (!dateStr) return "Por definir";
    const clean = String(dateStr).split("T")[0];
    const parts = clean.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return clean;
  };

  // Formatear fecha y hora exacta en que se realizó la reserva
  const formatCreatedAt = (dateInput) => {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (isNaN(d.getTime())) return "No disponible";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year} - ${hours}:${minutes} hrs`;
  };

  const handleDateChange = (val) => {
    setBookingDate(val);
    setSelectedTable(null);
  };

  const handleStartTimeChange = (val) => {
    setStartTime(val);
    setSelectedTable(null);
  };

  const handleEndTimeChange = (val) => {
    setEndTime(val);
    setSelectedTable(null);
  };

  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      try {
        const tablesRes = await getTablesRequest();
        const rawTables =
          tablesRes?.data?.tables || tablesRes?.data?.data || tablesRes?.data || [];
        if (isMounted) {
          setTables(Array.isArray(rawTables) ? rawTables : []);
        }
      } catch {
        if (isMounted) {
          setTables([]);
        }
      }

      if (!user) return;

      try {
        const bookingsRes = await getBookingsRequest();
        const rawBookings =
          bookingsRes?.data?.bookings || bookingsRes?.data?.data || bookingsRes?.data || [];
        if (isMounted) {
          setExistingBookings(Array.isArray(rawBookings) ? rawBookings : []);
        }
      } catch {
        // Si el endpoint requiere permisos especiales, se mantiene la lista actual
      }
    };

    loadInitialData();

    const handleFocus = () => {
      loadInitialData();
    };
    window.addEventListener("focus", handleFocus);

    const socket = io(SOCKET_URL, {
      transports: ["polling", "websocket"],
      reconnectionAttempts: 3,
      timeout: 5000,
      autoConnect: true,
    });

    socket.on("booking_created", (newBooking) => {
      if (!newBooking || !isMounted) return;
      setExistingBookings((prev) => {
        const idNew = newBooking._id || newBooking.id;
        const exists = prev.some((b) => (b._id || b.id) === idNew);
        return exists ? prev : [...prev, newBooking];
      });
    });

    socket.on("booking_updated", (updatedBooking) => {
      if (!updatedBooking || !isMounted) return;
      setExistingBookings((prev) =>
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
  }, [user]);

  const activeBookings = useMemo(
    () => (user ? existingBookings : []),
    [user, existingBookings]
  );

  // Verificación de mesa ocupada (solo considera reservas ACTIVAS)
  const isTableOccupiedInSlot = useCallback(
    (tableId) => {
      if (!bookingDate || !startTime || !endTime || !activeBookings.length) return false;

      return activeBookings.some((b) => {
        const status = String(b.status || "").toUpperCase();
        if (CLOSED_BOOKING_STATUSES.includes(status)) return false;

        const bTableId = b.table?._id || b.table || b.tableId?._id || b.tableId;
        if (String(bTableId) !== String(tableId)) return false;

        const bDate = String(b.bookingDate || b.date || "").split("T")[0];
        if (bDate !== bookingDate) return false;

        return startTime < b.endTime && endTime > b.startTime;
      });
    },
    [bookingDate, startTime, endTime, activeBookings]
  );

  const downloadQRCard = async () => {
    if (!modalCardRef.current || !completedBooking) return;
    try {
      const activeName = completedBooking.clientName || clientName;
      const dataUrl = await domToPng(modalCardRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        filter: (node) => !node.classList?.contains("no-print"),
      });

      const downloadLink = document.createElement("a");
      downloadLink.href = dataUrl;
      downloadLink.download = `Comprobante_${activeName.replace(/\s+/g, "_")}_${
        completedBooking._id || completedBooking.id || "reserva"
      }.png`;

      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch {
      // Ignorar error de exportación
    }
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!user) {
      navigate("/login");
      return;
    }

    if (!bookingDate || !startTime || !endTime) {
      setMessage({ type: "error", text: "Por favor selecciona fecha, hora de inicio y hora fin." });
      return;
    }

    if (startTime >= endTime) {
      setMessage({ type: "error", text: "La hora de fin debe ser posterior a la hora de inicio." });
      return;
    }

    if (numGuests <= 0) {
      setMessage({ type: "error", text: "Por favor ingresa un número de personas válido." });
      return;
    }

    if (!selectedTable) {
      setMessage({ type: "error", text: "Por favor selecciona una mesa disponible en el mapa." });
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        tableId: selectedTable._id,
        table: selectedTable._id,
        bookingDate,
        startTime,
        endTime,
        guestsCount: numGuests,
        serviceType,
        totalPrice: Number(totalPrice.toFixed(2)),
        specialRequests,
        clientName,
        clientEmail: currentUser.email || "",
        clientPhone: currentUser.phone || "",
      };

      const res = await createBookingRequest(payload);
      const newBookingData = res?.data?.booking || res?.data;

      if (!newBookingData || (!newBookingData._id && !newBookingData.id)) {
        throw new Error("No se recibió la confirmación del servidor.");
      }

      const resolvedClientName =
        newBookingData.clientName &&
        newBookingData.clientName !== "Cliente Presencial" &&
        newBookingData.clientName.length >= clientName.length
          ? newBookingData.clientName
          : clientName;

      const bookingWithDisplayData = {
        ...newBookingData,
        clientName: resolvedClientName,
        tableNumber:
          newBookingData.tableNumber && newBookingData.tableNumber !== "Sin Mesa Asignada"
            ? newBookingData.tableNumber
            : `Mesa ${selectedTable.number}`,
        createdAt: newBookingData.createdAt || new Date().toISOString(),
      };

      setCompletedBooking(bookingWithDisplayData);
      setExistingBookings((prev) => {
        const idNew = bookingWithDisplayData._id || bookingWithDisplayData.id;
        const exists = prev.some((b) => (b._id || b.id) === idNew);
        return exists ? prev : [...prev, bookingWithDisplayData];
      });

      setMessage({ type: "success", text: "¡Reserva registrada con éxito!" });
      setSelectedTable(null);
      setBookingDate("");
      setStartTime("");
      setEndTime("");
      setGuestsCount(2);
      setServiceType("BUFFET");
      setSpecialRequests("");
    } catch (err) {
      const errorMsg =
        err.response?.data?.msg ||
        err.response?.data?.message ||
        err.message ||
        "Error al procesar la reserva.";
      setMessage({ type: "error", text: errorMsg });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtrado de mesas optimizado por estado y zona real
  const filteredTables = useMemo(() => {
    const list = Array.isArray(tables) ? tables : [];
    return list.filter((t) => {
      const isOccupiedInSlot = isTableOccupiedInSlot(t._id);
      const isAvailable = !isOccupiedInSlot;
      const isSelected = selectedTable?._id === t._id;
      const tableZoneKey = normalizeZoneKey(t.zone);
      const matchesZone = selectedZone === "ALL" || tableZoneKey === selectedZone;

      if (!matchesZone) return false;

      if (tableFilter === "AVAILABLE") return isAvailable;
      if (tableFilter === "SELECTED") return isSelected;
      if (tableFilter === "OCCUPIED") return isOccupiedInSlot;
      return true;
    });
  }, [tables, selectedTable, selectedZone, tableFilter, isTableOccupiedInSlot]);

  return (
    <div className="w-full min-h-[calc(100vh-80px)] bg-transparent px-4 sm:px-6 lg:px-8 py-6 flex flex-col justify-center">
      <div className="max-w-6xl w-full mx-auto space-y-6">
        {/* ENCABEZADO */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 text-center space-y-2 max-w-2xl mx-auto border-2 border-stone-400 shadow-md relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#044d42]" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-[#044d42] text-[11px] font-black uppercase tracking-wider">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
            Reservas en línea
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#044d42] tracking-tight">
            Reserva tu Mesa
          </h1>
          <p className="text-stone-700 font-bold text-xs sm:text-sm max-w-md mx-auto">
            Elige tu modalidad de consumo y asegura tu lugar en el salón.
          </p>
        </div>

        {message.text && (
          <div
            className={`max-w-3xl mx-auto p-3.5 rounded-2xl text-center text-xs font-bold border-2 shadow-md ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-600"
                : "bg-rose-50 text-rose-900 border-rose-600"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* FORMULARIO */}
          <form
            onSubmit={handleBooking}
            className="lg:col-span-5 space-y-4 bg-white p-5 rounded-2xl border-2 border-stone-400 shadow-md"
          >
            <div className="border-b-2 border-stone-300 pb-3 flex items-center gap-2">
              <div className="p-2 bg-[#044d42] text-white rounded-xl shadow-sm">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <h2 className="text-base font-black text-stone-800 tracking-tight">
                Detalle de la Reserva
              </h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-black uppercase text-[#044d42] tracking-wider mb-1">
                  Tipo de Servicio
                </label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full bg-[#f8faf9] border-2 border-[#044d42] rounded-xl px-3.5 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-black"
                >
                  <option value="BUFFET">
                    Buffet Libre (${BUFFET_PRICE_PER_PERSON.toFixed(2)} / pers)
                  </option>
                  <option value="A_LA_CARTA">A la Carta (Consumo en Local)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-stone-600 tracking-wider mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  value={bookingDate}
                  min={todayLocalDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  required
                  className="w-full bg-[#f8faf9] border-2 border-stone-400 rounded-xl px-3.5 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-black uppercase text-stone-600 tracking-wider mb-1">
                    Hora Inicio
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    required
                    className="w-full bg-[#f8faf9] border-2 border-stone-400 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-stone-600 tracking-wider mb-1">
                    Hora Fin
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                    required
                    className="w-full bg-[#f8faf9] border-2 border-stone-400 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-stone-600 tracking-wider mb-1">
                  Número de Personas
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(e.target.value)}
                  required
                  className="w-full bg-[#f8faf9] border-2 border-stone-400 rounded-xl px-3.5 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-stone-600 tracking-wider mb-1">
                  Peticiones Especiales / Notas
                </label>
                <input
                  type="text"
                  placeholder="Ej. Silla de bebé, mesa tranquila..."
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full bg-[#f8faf9] border-2 border-stone-400 rounded-xl px-3.5 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#044d42] transition text-xs font-bold"
                />
              </div>

              <div className="pt-1">
                <div className="bg-[#f8faf9] rounded-xl p-3 flex justify-between items-center border-2 border-stone-400 shadow-sm">
                  <span className="text-[11px] text-stone-600 font-bold uppercase tracking-wider">
                    Mesa seleccionada:
                  </span>
                  <span
                    className={`text-xs font-black px-3 py-1 rounded-lg border-2 ${
                      selectedTable
                        ? "bg-[#044d42] text-white border-[#044d42]"
                        : "bg-stone-200 text-stone-700 border-stone-400"
                    }`}
                  >
                    {selectedTable
                      ? `Mesa ${selectedTable.number} (${formatZoneLabel(selectedTable.zone)})`
                      : "Ninguna"}
                  </span>
                </div>
              </div>

              <div className="bg-emerald-50 border-2 border-emerald-600 rounded-xl p-3.5 shadow-sm space-y-1">
                <div className="flex justify-between items-center text-xs text-stone-700 font-bold">
                  <span>Modalidad:</span>
                  <span className="font-extrabold text-[#044d42]">
                    {serviceType === "BUFFET" ? "Buffet Libre" : "Platos A la Carta"}
                  </span>
                </div>

                {serviceType === "BUFFET" ? (
                  <>
                    <div className="flex justify-between items-center text-xs text-stone-700 font-bold">
                      <span>Precio Buffet (por persona):</span>
                      <span className="font-extrabold text-stone-900">
                        ${BUFFET_PRICE_PER_PERSON.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-stone-700 font-bold">
                      <span>N° Personas:</span>
                      <span className="font-extrabold text-stone-900">{numGuests}</span>
                    </div>
                    <div className="border-t-2 border-emerald-200 pt-2 flex justify-between items-center">
                      <span className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                        PRECIO TOTAL:
                      </span>
                      <span className="text-2xl font-black text-[#044d42]">
                        ${totalPrice.toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="border-t-2 border-emerald-200 pt-2 text-center space-y-1">
                    <p className="text-[11px] font-black text-emerald-900">
                      PAGO DIRECTO EN CAJA
                    </p>
                    <p className="text-[10px] text-stone-600 font-semibold leading-tight">
                      El importe total dependerá de los platos consumidos durante tu visita.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full font-black py-3.5 rounded-xl transition-all cursor-pointer text-xs shadow-md border-2 uppercase tracking-wide ${
                  user
                    ? "bg-[#044d42] hover:bg-[#033a32] text-white border-[#033a32]"
                    : "bg-stone-800 hover:bg-stone-900 text-white border-stone-900"
                } ${isSubmitting ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                {isSubmitting
                  ? "Guardando..."
                  : user
                  ? serviceType === "BUFFET"
                    ? `Confirmar Reserva ($${totalPrice.toFixed(2)})`
                    : "Confirmar Reserva A la Carta"
                  : "Inicia Sesión para Reservar"}
              </button>

              <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-3.5 text-center space-y-1.5 shadow-sm mt-3">
                <p className="text-[11px] font-black text-amber-900 uppercase tracking-wide">
                  ¿Deseas organizar un evento especial o corporativo?
                </p>
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    `Hola, Recepción Divino Mar.\n\n` +
                      `Quisiera cotizar un evento especial en el local:\n\n` +
                      `- Cliente: ${clientName}\n` +
                      `- Fecha: ${bookingDate || "Por definir"}\n` +
                      `- Horario: ${
                        startTime && endTime ? `${startTime} - ${endTime}` : "Por definir"
                      }\n` +
                      `- Personas: ${numGuests > 0 ? numGuests : "Por definir"}\n` +
                      `- Nota: ${specialRequests || "Ninguna"}\n\n` +
                      `¿Podrían enviarme información de paquetes y disponibilidad? Gracias.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[11px] font-black transition tracking-wider uppercase shadow-md"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12.012 2c-5.518 0-9.998 4.48-9.998 9.998 0 1.763.459 3.486 1.332 5.003L2 22l5.143-1.348a9.96 9.96 0 004.869 1.255h.004c5.517 0 9.997-4.48 9.997-9.998 0-2.673-1.041-5.186-2.932-7.077A9.927 9.927 0 0012.012 2zm5.782 14.124c-.242.682-1.411 1.303-1.939 1.353-.497.047-1.144.208-3.704-.848-3.272-1.349-5.368-4.664-5.531-4.882-.162-.218-1.328-1.768-1.328-3.372 0-1.604.836-2.393 1.132-2.715.295-.322.645-.403.86-.403.215 0 .43.003.618.012.199.01.467-.075.73.555.269.645.914 2.23.995 2.393.08.162.134.352.027.563-.108.212-.162.345-.322.533-.162.188-.341.419-.488.563-.162.162-.331.338-.142.663.188.322.838 1.365 1.799 2.221 1.235 1.1 2.277 1.442 2.599 1.604.322.162.51.134.7-.08.188-.215.806-.939 1.021-1.261.215-.322.43-.269.725-.162.295.108 1.88.886 2.203 1.047.322.162.537.242.618.376.08.134.08.778-.162 1.46z" />
                  </svg>
                  Cotizar Evento por WhatsApp
                </a>
              </div>
            </div>
          </form>

          {/* MAPA DE SALÓN */}
          <div className="lg:col-span-7 space-y-4 bg-white p-5 rounded-2xl border-2 border-stone-400 shadow-md">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-2 border-stone-300 pb-3 gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-[#044d42] text-white rounded-xl shadow-sm">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-black text-stone-800 tracking-tight">
                    Mapa de Salón
                  </h2>
                  {(!bookingDate || !startTime || !endTime) && (
                    <p className="text-[10px] text-amber-700 font-bold">
                      Selecciona fecha y horas para ingresar reserva.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-[11px] font-bold border-2 border-stone-400">
                {["ALL", "AVAILABLE", "SELECTED", "OCCUPIED"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTableFilter(st)}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      tableFilter === st
                        ? "bg-white text-stone-900 shadow-sm border-2 border-stone-500 font-extrabold"
                        : "text-stone-700 hover:text-stone-900"
                    }`}
                  >
                    {st === "ALL"
                      ? "Todas"
                      : st === "AVAILABLE"
                      ? "Libres"
                      : st === "SELECTED"
                      ? "Elegida"
                      : "Ocupadas"}
                  </button>
                ))}
              </div>
            </div>

            {/* BOTONES DE ZONA SINCRONIZADOS */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold">
              <span className="text-stone-500 text-[11px] uppercase font-black">Zona:</span>
              {ZONE_OPTIONS.map((zone) => (
                <button
                  key={zone.value}
                  type="button"
                  onClick={() => setSelectedZone(zone.value)}
                  className={`px-3 py-1.5 rounded-xl border-2 transition-all cursor-pointer whitespace-nowrap ${
                    selectedZone === zone.value
                      ? "bg-[#044d42] text-white border-[#044d42] font-black"
                      : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                  }`}
                >
                  {zone.label}
                </button>
              ))}
            </div>

            <div className="bg-[#f8faf9] rounded-xl p-4 min-h-[320px] max-h-[420px] overflow-y-auto border-2 border-stone-400 shadow-inner">
              {filteredTables.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <svg
                    className="w-10 h-10 text-stone-400 mx-auto"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                    />
                  </svg>
                  <p className="text-stone-500 text-xs font-bold">
                    No se encontraron mesas para los filtros aplicados.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 w-full">
                  {filteredTables.map((t) => {
                    const isSelected = selectedTable?._id === t._id;
                    const isOccupied = isTableOccupiedInSlot(t._id);
                    const canSelect = bookingDate && startTime && endTime && !isOccupied;

                    return (
                      <button
                        key={t._id}
                        type="button"
                        disabled={!canSelect}
                        onClick={() => setSelectedTable(isSelected ? null : t)}
                        className={`p-3 rounded-xl font-bold flex flex-col items-center justify-center space-y-1 transition-all cursor-pointer border-2 ${
                          isSelected
                            ? "bg-[#044d42] text-white border-[#044d42] shadow-md scale-[1.02]"
                            : isOccupied
                            ? "bg-rose-50 text-rose-800 border-rose-300 opacity-80 cursor-not-allowed"
                            : canSelect
                            ? "bg-white text-stone-900 border-stone-400 hover:border-[#044d42] hover:bg-emerald-50 hover:shadow-md"
                            : "bg-white text-stone-700 border-stone-300 opacity-90 cursor-not-allowed"
                        }`}
                      >
                        <span className="text-xs font-black">Mesa {t.number}</span>
                        <div className="flex items-center gap-1 text-[10px]">
                          <span
                            className={`font-bold ${
                              isSelected
                                ? "text-emerald-100"
                                : isOccupied
                                ? "text-rose-600"
                                : "text-stone-600"
                            }`}
                          >
                            {isOccupied ? "Ocupada" : `${t.capacity || 4} pers.`}
                          </span>
                        </div>
                        <span
                          className={`text-[9px] font-semibold truncate max-w-full ${
                            isSelected ? "text-emerald-200" : "text-stone-500"
                          }`}
                        >
                          {formatZoneLabel(t.zone)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL COMPROBANTE DE RESERVA */}
      {completedBooking && (
        <div className="fixed inset-0 bg-stone-900/70 backdrop-blur-sm flex items-center justify-center p-3 z-50">
          <div
            ref={modalCardRef}
            className="bg-white rounded-2xl p-4 max-w-xs w-full text-center space-y-2.5 shadow-2xl border-2 border-[#044d42] max-h-[92vh] overflow-y-auto"
          >
            <div className="inline-flex p-2 bg-emerald-100 text-[#044d42] rounded-full">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>

            <div>
              <h3 className="text-lg font-black text-[#044d42]">Reserva Confirmada</h3>
              <p className="text-[11px] font-bold text-stone-600">
                Presenta este QR en la recepción.
              </p>
            </div>

            <div className="flex flex-col items-center p-2.5 bg-[#f8faf9] rounded-xl border border-stone-300">
              <QRCodeSVG
                value={JSON.stringify({
                  bookingId: completedBooking._id || completedBooking.id,
                  clientName: completedBooking.clientName || clientName,
                  serviceType: completedBooking.serviceType || serviceType,
                  date: completedBooking.bookingDate,
                  time: `${completedBooking.startTime} - ${completedBooking.endTime}`,
                  total: Number(completedBooking.totalPrice || totalPrice),
                  createdAt: completedBooking.createdAt,
                })}
                size={120}
                level="H"
                includeMargin={true}
              />
              <p className="mt-1 text-[10px] font-black text-[#044d42] uppercase tracking-wider">
                TITULAR: {completedBooking.clientName || clientName}
              </p>
            </div>

            <button
              type="button"
              onClick={downloadQRCard}
              className="no-print w-full bg-emerald-100 hover:bg-emerald-200 text-[#044d42] border border-emerald-400 py-2 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              Descargar Comprobante QR
            </button>

            <div className="text-left bg-stone-50 p-2.5 rounded-lg border border-stone-300 text-[11px] space-y-1 font-bold text-stone-700">
              <p className="text-[#044d42] font-black uppercase text-[9px] tracking-wider border-b border-stone-200 pb-1">
                COMPROBANTE DE RESERVA
              </p>

              <p>
                <span className="text-stone-500">Cliente:</span>{" "}
                <span className="text-stone-900">{completedBooking.clientName || clientName}</span>
              </p>

              <p>
                <span className="text-stone-500">Emitido el:</span>{" "}
                <span className="text-stone-800">
                  {formatCreatedAt(completedBooking.createdAt)}
                </span>
              </p>

              <div className="border-t border-stone-200 pt-1 mt-1 space-y-1">
                <p>
                  <span className="text-stone-500">Fecha de Reserva:</span>{" "}
                  <strong className="text-[#044d42]">
                    {formatBookingDate(completedBooking.bookingDate)}
                  </strong>
                </p>
                <p>
                  <span className="text-stone-500">Horario de Reserva:</span>{" "}
                  <strong className="text-[#044d42]">
                    {completedBooking.startTime} - {completedBooking.endTime} hrs
                  </strong>
                </p>
              </div>

              <div className="border-t border-stone-200 pt-1 mt-1 space-y-1">
                {completedBooking.tableNumber && (
                  <p>
                    <span className="text-stone-500">Ubicación:</span>{" "}
                    {completedBooking.tableNumber}
                  </p>
                )}
                <p>
                  <span className="text-stone-500">Servicio:</span>{" "}
                  <strong className="text-[#044d42]">
                    {completedBooking.serviceType === "A_LA_CARTA"
                      ? "A la Carta"
                      : "Buffet Libre"}
                  </strong>
                </p>
                <p>
                  <span className="text-stone-500">Personas:</span>{" "}
                  {completedBooking.guestsCount}
                </p>
                <p>
                  <span className="text-stone-500">Monto Estimado:</span>{" "}
                  <strong className="text-[#044d42]">
                    ${Number(completedBooking.totalPrice || totalPrice).toFixed(2)}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCompletedBooking(null)}
              className="no-print w-full bg-[#044d42] hover:bg-[#033a32] text-white py-2 rounded-lg text-xs font-black transition cursor-pointer"
            >
              Guardar / Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}