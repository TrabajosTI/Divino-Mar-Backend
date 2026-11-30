const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Table = require("../models/Table");
const { sendBookingEmail } = require("../services/email.service");

// Helper para obtener el modelo User sin riesgo de error de ruta
const getUserModel = () => {
  try {
    return mongoose.models.User || require("../models/User");
  } catch {
    return null;
  }
};

// Helper para unir nombre y apellido sin duplicados
const buildFullName = (userObj) => {
  if (!userObj) return "";
  const first = String(
    userObj.firstname || userObj.firstName || userObj.name || userObj.nombre || ""
  ).trim();
  const last = String(
    userObj.lastname || userObj.lastName || userObj.apellidos || userObj.apellido || ""
  ).trim();

  if (first && last && !first.toLowerCase().includes(last.toLowerCase())) {
    return `${first} ${last}`;
  }
  return first || last || userObj.username || "";
};

const getFormattedBooking = async (bookingId) => {
  const booking = await Booking.findById(bookingId)
    .populate("client", "firstname lastname apellidos email phone name username")
    .populate("table");

  if (!booking) return null;

  const doc = booking.toObject();

  // Construir nombre completo desde el usuario registrado en MongoDB
  const dbClientFullName = buildFullName(doc.client);
  const walkInName = String(doc.walkInDetails?.name || "").trim();

  // Si walkInName solo tiene el primer nombre y en MongoDB existe nombre + apellido, usar el completo
  const isPartialName =
    dbClientFullName &&
    walkInName &&
    dbClientFullName.toLowerCase().startsWith(walkInName.toLowerCase()) &&
    dbClientFullName.length > walkInName.length;

  const clientName = isPartialName
    ? dbClientFullName
    : walkInName && walkInName !== "Cliente Presencial"
    ? walkInName
    : dbClientFullName || "Cliente Presencial";

  const clientEmail =
    doc.walkInDetails?.email ||
    doc.client?.email ||
    "";

  const clientPhone =
    doc.walkInDetails?.phone ||
    doc.client?.phone ||
    "";

  const clientDocType = doc.walkInDetails?.docType || "DNI";
  const clientDocNumber = doc.walkInDetails?.docNumber || "";

  const rawPrice = doc.totalPrice ?? doc.totalEst ?? doc.montoTotal ?? 0;
  const realPrice = typeof rawPrice === "number" && !isNaN(rawPrice) ? rawPrice : Number(rawPrice) || 0;

  const advance = Number(doc.advancePayment || 0);
  const pending = Math.max(0, realPrice - advance);

  const realService = doc.serviceType && String(doc.serviceType).trim() !== ""
    ? doc.serviceType
    : "A la Carta";

  // Extraer y formatear hora y fecha para el Frontend
  const rawStartTime = doc.startTime || "20:00";
  const rawEndTime = doc.endTime ? ` - ${doc.endTime} hrs` : "";
  const fullHorario = `${rawStartTime}${rawEndTime}`;

  return {
    ...doc,
    _id: doc._id.toString(),
    id: doc._id.toString(),

    // Propiedades de tiempo y fecha mapeadas explícitamente
    time: rawStartTime,
    hora: rawStartTime,
    horario: fullHorario,
    Horario: fullHorario,
    bookingTime: rawStartTime,

    date: doc.bookingDate,
    fecha: doc.bookingDate,
    Fecha: doc.bookingDate,

    // Nombres unificados de cliente (Nombre + Apellido)
    clientName,
    titular: clientName,
    cliente: clientName,

    // Datos de contacto mapeados explícitamente para el Frontend
    clientEmail,
    email: clientEmail,
    clientPhone,
    phone: clientPhone,
    clientDocType,
    docType: clientDocType,
    clientDocNumber,
    docNumber: clientDocNumber,

    monto: realPrice,
    totalPrice: realPrice,
    advancePayment: advance,
    pendingBalance: pending,
    paymentMethod: doc.paymentMethod || "Efectivo",
    invoiceType: doc.invoiceType || "Sin Comprobante",
    serviceType: realService,
    servicio: realService,
    peticiones: doc.specialRequests || doc.peticiones || "Ninguna",
    tableNumber: doc.isFullVenue
      ? "LOCAL COMPLETO"
      : (doc.table?.number ? `Mesa ${doc.table.number}` : "Sin Mesa Asignada")
  };
};

const createBooking = async (req, res) => {
  try {
    const {
      tableId,
      table,
      tableIds,
      isFullVenue,
      bookingDate,
      fecha,
      startTime,
      endTime,
      guestsCount,
      personas,
      eventType,
      serviceType,
      servicio,
      tipoServicio,
      totalPrice,
      monto,
      totalEst,
      montoTotal,
      advancePayment,
      paymentMethod,
      invoiceType,
      specialRequests,
      peticiones,
      status,
      clientName,
      clientEmail,
      clientPhone,
      clientDocType,
      clientDocNumber,
      email,
      phone,
      docType,
      docNumber,
      titular,
      cliente,
      walkInDetails
    } = req.body;

    let targetTableId = tableId || table;
    if (targetTableId && mongoose.Types.ObjectId.isValid(targetTableId)) {
      const tableExists = await Table.findById(targetTableId);
      if (!tableExists) targetTableId = null;
    } else {
      targetTableId = null;
    }

    let validTableIds = [];
    if (Array.isArray(tableIds)) {
      validTableIds = tableIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    }

    const targetEmail = String(
      clientEmail ||
      email ||
      walkInDetails?.email ||
      ""
    ).trim();

    // Buscar al usuario en MongoDB por ID de sesión o por correo para obtener su nombre y apellido reales
    let clientId = req.user?._id || req.user?.id || null;
    let dbUser = null;
    const UserModel = getUserModel();

    if (UserModel) {
      if (clientId && mongoose.Types.ObjectId.isValid(clientId)) {
        dbUser = await UserModel.findById(clientId);
      } else if (targetEmail) {
        dbUser = await UserModel.findOne({ email: targetEmail.toLowerCase() });
        if (dbUser) clientId = dbUser._id;
      }
    }

    const dbFullName = buildFullName(dbUser);
    const incomingName = String(
      clientName ||
      walkInDetails?.name ||
      titular ||
      cliente ||
      ""
    ).trim();

    const isIncomingPartial =
      dbFullName &&
      incomingName &&
      dbFullName.toLowerCase().startsWith(incomingName.toLowerCase()) &&
      dbFullName.length > incomingName.length;

    const finalClientName = isIncomingPartial
      ? dbFullName
      : incomingName && incomingName !== "Cliente Presencial"
      ? incomingName
      : dbFullName || "Cliente Presencial";

    const targetPhone =
      clientPhone ||
      phone ||
      walkInDetails?.phone ||
      dbUser?.phone ||
      "";

    const targetDocType =
      clientDocType ||
      docType ||
      walkInDetails?.docType ||
      "DNI";

    const targetDocNumber =
      clientDocNumber ||
      docNumber ||
      walkInDetails?.docNumber ||
      "";

    const today = new Date().toISOString().split("T")[0];
    const now = new Date().toTimeString().slice(0, 5);

    const rawPrice = totalPrice ?? totalEst ?? montoTotal ?? monto ?? 0;
    const cleanPrice = typeof rawPrice === "string"
      ? Number(rawPrice.replace(/[^0-9.-]+/g, ""))
      : Number(rawPrice);

    const cleanAdvance = typeof advancePayment === "string"
      ? Number(advancePayment.replace(/[^0-9.-]+/g, ""))
      : Number(advancePayment || 0);

    const selectedService = serviceType || servicio || tipoServicio || "A la Carta";
    const initialStatus = status || "PENDIENTE";

    const newBooking = new Booking({
      client: clientId && mongoose.Types.ObjectId.isValid(clientId) ? clientId : null,
      table: targetTableId,
      tableIds: validTableIds,
      isFullVenue: Boolean(isFullVenue),
      bookingDate: bookingDate || fecha || today,
      startTime: startTime || now,
      endTime: endTime || "23:59",
      guestsCount: Number(guestsCount || personas) || 1,
      eventType: eventType || "Casual",
      serviceType: selectedService,
      totalPrice: isNaN(cleanPrice) ? 0 : cleanPrice,
      advancePayment: isNaN(cleanAdvance) ? 0 : cleanAdvance,
      paymentMethod: paymentMethod || "Efectivo",
      invoiceType: invoiceType || "Sin Comprobante",
      specialRequests: specialRequests || peticiones || "",
      status: initialStatus,
      walkInDetails: {
        name: finalClientName,
        email: targetEmail,
        phone: targetPhone,
        docType: targetDocType,
        docNumber: targetDocNumber
      }
    });

    const savedDoc = await newBooking.save();

    if (targetTableId && ["EN_SALON", "INGRESADO"].includes(initialStatus)) {
      const updatedTable = await Table.findByIdAndUpdate(
        targetTableId,
        { status: "OCUPADA" },
        { new: true }
      );
      const io = req.app.get("io");
      if (io) io.emit("table_updated", updatedTable);
    }

    const formattedBooking = await getFormattedBooking(savedDoc._id);

    if (targetEmail) {
      try {
        await sendBookingEmail({
          email: targetEmail,
          clientName: formattedBooking.clientName,
          tableNumber: formattedBooking.tableNumber,
          guestsCount: savedDoc.guestsCount,
          bookingDate: savedDoc.bookingDate,
          startTime: savedDoc.startTime,
          bookingId: savedDoc._id.toString(),
        });
      } catch (mailError) {
        console.error("⚠️ No se pudo enviar el correo de confirmación:", mailError.message);
      }
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("booking_created", formattedBooking);
    }

    return res.status(201).json({
      status: "success",
      booking: formattedBooking
    });
  } catch (error) {
    console.error("🔥 Error en createBooking:", error);
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const getBookings = async (req, res) => {
  try {
    const { date, status } = req.query;
    const filters = {};

    if (date) filters.bookingDate = date;
    if (status) filters.status = status;

    const rawBookings = await Booking.find(filters).sort({ createdAt: -1 });

    const formattedBookings = await Promise.all(
      rawBookings.map((b) => getFormattedBooking(b._id))
    );

    return res.status(200).json({ status: "success", bookings: formattedBookings });
  } catch (error) {
    console.error("🔥 Error en getBookings:", error);
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: "error", msg: "El ID de la reserva no es válido." });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ status: "error", msg: "Reserva no encontrada." });
    }

    const upperStatus = String(status || "").toUpperCase();
    const validStatuses = ["PENDIENTE", "CONFIRMADA", "EN_SALON", "INGRESADO", "COMPLETADA", "CANCELADA"];

    if (!validStatuses.includes(upperStatus)) {
      return res.status(400).json({ status: "error", msg: "Estado de reserva no válido." });
    }

    booking.status = upperStatus;
    await booking.save();

    const tableId = booking.table?._id || booking.table;

    if (["EN_SALON", "INGRESADO"].includes(upperStatus) && tableId && mongoose.Types.ObjectId.isValid(tableId)) {
      const updatedTable = await Table.findByIdAndUpdate(
        tableId,
        { status: "OCUPADA" },
        { new: true }
      );
      const io = req.app.get("io");
      if (io) io.emit("table_updated", updatedTable);
    }

    if (upperStatus === "CANCELADA" && tableId && mongoose.Types.ObjectId.isValid(tableId)) {
      const updatedTable = await Table.findByIdAndUpdate(
        tableId,
        { status: "DISPONIBLE" },
        { new: true }
      );
      const io = req.app.get("io");
      if (io) io.emit("table_updated", updatedTable);
    }

    const formattedBooking = await getFormattedBooking(booking._id);

    const io = req.app.get("io");
    if (io) io.emit("booking_updated", formattedBooking);

    return res.status(200).json({ status: "success", booking: formattedBooking });
  } catch (error) {
    console.error("🔥 Error en updateBookingStatus:", error);
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const verifyBookingAndCheckIn = async (req, res) => {
  try {
    const { bookingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ status: "error", msg: "El ID de la reserva no es válido." });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({ status: "error", msg: "Reserva no encontrada." });
    }

    if (booking.status === "COMPLETADA" || booking.status === "EN_SALON" || booking.status === "INGRESADO") {
      const formatted = await getFormattedBooking(booking._id);
      return res.status(400).json({
        status: "warning",
        msg: "Esta reserva ya fue verificada e ingresada anteriormente.",
        booking: formatted
      });
    }

    if (["CANCELADA", "CANCELLED"].includes(booking.status)) {
      return res.status(400).json({ status: "error", msg: "Esta reserva ha sido CANCELADA." });
    }

    booking.status = "INGRESADO";
    await booking.save();

    const tableId = booking.table?._id || booking.table;
    if (tableId && mongoose.Types.ObjectId.isValid(tableId)) {
      const updatedTable = await Table.findByIdAndUpdate(
        tableId,
        { status: "OCUPADA" },
        { new: true }
      );
      const io = req.app.get("io");
      if (io) io.emit("table_updated", updatedTable);
    }

    const formattedBooking = await getFormattedBooking(booking._id);

    const io = req.app.get("io");
    if (io) io.emit("booking_updated", formattedBooking);

    return res.status(200).json({
      status: "success",
      msg: "¡Reserva verificada con éxito! Cliente ingresado.",
      booking: formattedBooking
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = {
  createBooking,
  getBookings,
  updateBookingStatus,
  verifyBookingAndCheckIn
};