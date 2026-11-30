import { useState, useEffect } from "react";
import { getTablesRequest, updateTableStatusRequest } from "../../api/tables.api";
import * as bookingsApi from "../../api/bookings.api";
import { getMenuRequest } from "../../api/menu.api";
import "./Billing.scss";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3977/api/v1";

// =========================================================================
// DATOS DEL RESTAURANTE PARA EL VOUCHER Y CIERRE (Edita aquí tus datos reales)
// =========================================================================
const RESTAURANT_INFO = {
  name: "RESTAURANTE DIVINO MAR",
  ruc: "20601234567",
  address: "Av. Principal #123 - Lima",
  phone: "(01) 456-7890",
  footerLine1: "¡Gracias por su preferencia!",
  footerLine2: "Vuelva pronto"
};

const ACTIVE_BOOKING_STATUSES = [
  "EN_SALON",
  "INGRESADO",
  "CONFIRMADA",
  "CONFIRMED",
  "PENDIENTE",
  "PENDING",
  "AUTO"
];

// Obtiene fecha YYYY-MM-DD en hora exacta de Perú (evita desfases UTC después de las 7pm)
const toPeruDateStr = (rawDate = new Date()) => {
  try {
    if (typeof rawDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
      return rawDate.trim();
    }
    const d = rawDate instanceof Date ? rawDate : new Date(rawDate);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Lima",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d);
  } catch {
    return "";
  }
};

const formatDisplayDate = (isoDateStr) => {
  if (!isoDateStr) return "";
  const [year, month, day] = isoDateStr.split("-");
  if (!year || !month || !day) return isoDateStr;
  return `${day}/${month}/${year}`;
};

// Detecta automáticamente el token JWT guardado en localStorage
const getAuthToken = () => {
  const directKeys = ["token", "accessToken", "authToken", "jwt"];
  for (const key of directKeys) {
    const val = localStorage.getItem(key);
    if (val && val !== "null" && val !== "undefined") {
      return val.replace(/^"|"$/g, "");
    }
  }

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    if (raw.startsWith("eyJ")) return raw;
    if (raw.startsWith("{")) {
      try {
        const parsed = JSON.parse(raw);
        const candidate = parsed?.token || parsed?.accessToken || parsed?.data?.token;
        if (typeof candidate === "string" && candidate.length > 10) {
          return candidate;
        }
      } catch {
        // Ignorar entradas JSON no relacionadas
      }
    }
  }
  return null;
};

// Impresión segura (funciona incluso si el navegador bloquea ventanas emergentes)
const printTicketDocument = (htmlContent, title = "Comprobante") => {
  const printWindow = window.open("", "_blank", "width=400,height=650");
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.title = title;
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(htmlContent);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }
  }, 300);
};

const createSaleRequest = async (data) => {
  const token = getAuthToken();
  const res = await fetch(`${API_URL}/sales`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(data)
  });

  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al registrar venta`);
  }

  return res.json();
};

const normalizeSaleRecord = (s, index = 0) => {
  const rawDate = s.createdAt || s.saleDate || s.date || s.fecha || s.updatedAt;
  const dateStr = s.dateStr || toPeruDateStr(rawDate);
  const amount = Number(
    s.totalPrice ?? s.total ?? s.totalAmount ?? s.amount ?? s.grandTotal ?? 0
  );

  return {
    id: s._id || s.id || `sale-${index}-${dateStr}`,
    tableNumber: s.tableNumber || s.numeroMesa || s.mesa || "-",
    paymentMethod: String(s.paymentMethod || s.metodoPago || "EFECTIVO").toUpperCase(),
    invoiceType: s.invoiceType || s.comprobante || "Sin Comprobante",
    totalPrice: amount,
    discountAmount: Number(s.discountAmount || 0),
    dateStr,
    rawDate
  };
};

const fetchBackendSales = async () => {
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_URL}/sales`, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });

    if (!res.ok) return [];
    const json = await res.json();
    const list =
      json?.sales ||
      json?.data ||
      json?.docs ||
      (Array.isArray(json) ? json : []);

    return list.map((item, idx) => normalizeSaleRecord(item, idx));
  } catch (err) {
    console.warn("⚠️ Error consultando /sales:", err);
    return [];
  }
};

const fetchCompletedBookingsAsSales = async () => {
  try {
    const bookingsRes = await bookingsApi.getBookingsRequest();
    const rawBookings =
      bookingsRes.data?.bookings ||
      bookingsRes.data?.data ||
      (Array.isArray(bookingsRes.data) ? bookingsRes.data : []);

    return rawBookings
      .filter((b) => {
        const st = String(b.status || "").toUpperCase();
        return (st === "COMPLETADA" || st === "COMPLETED") && Number(b.totalPrice || 0) > 0;
      })
      .map((b, idx) =>
        normalizeSaleRecord(
          {
            _id: b._id || b.id,
            tableNumber: b.tableNumber || b.numeroMesa || b.mesa || "-",
            paymentMethod: b.paymentMethod || "EFECTIVO",
            invoiceType: b.invoiceType || "Sin Comprobante",
            totalPrice: Number(b.totalPrice || 0),
            createdAt: b.updatedAt || b.bookingDate || b.date || b.createdAt
          },
          idx
        )
      );
  } catch {
    return [];
  }
};

const readLocalSalesBackup = () => {
  try {
    const raw = localStorage.getItem("divino_mar_daily_sales");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => normalizeSaleRecord(item, idx));
  } catch {
    return [];
  }
};

// Carga todo el historial de ventas desde MongoDB y respaldos locales
const getAllSalesHistoryRequest = async () => {
  const serverSales = await fetchBackendSales();
  const baseSales =
    serverSales.length > 0 ? serverSales : await fetchCompletedBookingsAsSales();
  const localSales = readLocalSalesBackup();

  const combined = [...baseSales];
  localSales.forEach((loc) => {
    const alreadyExists = combined.some(
      (srv) =>
        srv.dateStr === loc.dateStr &&
        String(srv.tableNumber) === String(loc.tableNumber) &&
        Math.abs(srv.totalPrice - loc.totalPrice) < 0.01
    );
    if (!alreadyExists) {
      combined.push(loc);
    }
  });

  return combined.sort((a, b) => (b.dateStr || "").localeCompare(a.dateStr || ""));
};

const saveLocalSaleBackup = (salePayload) => {
  try {
    const todayStr = toPeruDateStr();
    const raw = localStorage.getItem("divino_mar_daily_sales");
    const existing = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(existing) ? existing : [];
    const updated = [
      ...safeList,
      {
        ...salePayload,
        dateStr: todayStr,
        createdAt: new Date().toISOString()
      }
    ];
    localStorage.setItem("divino_mar_daily_sales", JSON.stringify(updated));
  } catch (err) {
    console.warn("No se pudo guardar respaldo local de venta:", err);
  }
};

const completeBookingRequest = async (bookingId) => {
  if (!bookingId) return;

  const updateFn =
    bookingsApi.updateBookingStatusRequest ||
    bookingsApi.updateBookingRequest ||
    bookingsApi.completeBookingRequest;

  if (updateFn) {
    try {
      await updateFn(bookingId, { status: "COMPLETADA" });
      return;
    } catch {
      await updateFn(bookingId, "COMPLETADA");
      return;
    }
  }

  const token = getAuthToken();
  await fetch(`${API_URL}/bookings/${bookingId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ status: "COMPLETADA" })
  });
};

// IMPRESIÓN DEL VOUCHER DE CONSUMO POR MESA
const triggerVoucherPrint = (saleData) => {
  const {
    invoiceType,
    paymentMethod,
    tableNumber,
    items,
    rawTotalPrice,
    activeDiscountRate,
    discountAmount,
    advancePayment,
    subtotalAmount,
    igvAmount,
    totalPrice,
    customerData
  } = saleData;

  const currentDate = new Date().toLocaleDateString("es-PE");
  const currentTime = new Date().toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit"
  });

  let docTitle = "TICKET INTERNO DE VENTA";
  let docSerie = "T001-" + Math.floor(100000 + Math.random() * 900000);

  if (invoiceType === "Boleta") {
    docTitle = "BOLETA DE VENTA ELECTRÓNICA";
    docSerie = "B001-" + Math.floor(100000 + Math.random() * 900000);
  } else if (invoiceType === "Factura") {
    docTitle = "FACTURA ELECTRÓNICA";
    docSerie = "F001-" + Math.floor(100000 + Math.random() * 900000);
  }

  const hasInvoice = invoiceType === "Boleta" || invoiceType === "Factura";

  const itemsRows = items
    .map(
      (item) => `
      <tr>
        <td style="vertical-align: top;">${item.quantity}</td>
        <td>${item.name || item.title}</td>
        <td style="text-align: right;">S/ ${(item.price * item.quantity).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  const voucherHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Voucher - ${docSerie}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 270px; margin: 0 auto; padding: 10px; font-size: 11px; color: #000; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; }
        th, td { text-align: left; padding: 2px 0; font-size: 10px; }
        .qr-box { margin-top: 8px; text-align: center; }
        .qr-box img { width: 90px; height: 90px; }
      </style>
    </head>
    <body>
      <div class="text-center">
        <div class="font-bold" style="font-size: 14px;">${RESTAURANT_INFO.name}</div>
        <div>RUC: ${RESTAURANT_INFO.ruc}</div>
        <div>${RESTAURANT_INFO.address}</div>
        <div>Teléf: ${RESTAURANT_INFO.phone}</div>
      </div>
      <div class="divider"></div>
      <div class="text-center font-bold" style="font-size: 12px;">${docTitle}</div>
      <div class="text-center font-bold">${docSerie}</div>
      <div class="divider"></div>
      <div><strong>Fecha:</strong> ${currentDate} ${currentTime}</div>
      <div><strong>Mesa:</strong> #${tableNumber}</div>
      <div><strong>Atención:</strong> Recepción</div>
      <div><strong>Método Pago:</strong> ${paymentMethod}</div>
      <div class="divider"></div>
      ${
        invoiceType === "Factura"
          ? `<div><strong>RUC:</strong> ${customerData?.ruc || ""}</div><div><strong>Razón Social:</strong> ${customerData?.businessName || ""}</div>`
          : invoiceType === "Boleta" && customerData?.dni
          ? `<div><strong>DNI/CE:</strong> ${customerData.dni}</div><div><strong>Cliente:</strong> ${customerData.name || "Cliente"}</div>`
          : `<div><strong>Cliente:</strong> ${customerData?.name || "Cliente Varios"}</div>`
      }
      <div class="divider"></div>
      <table>
        <thead>
          <tr>
            <th>CANT.</th>
            <th>DESCRIPCIÓN</th>
            <th style="text-align: right;">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>
      <div class="divider"></div>
      <table>
        <tr>
          <td>Subtotal Consumo:</td>
          <td class="text-right">S/ ${rawTotalPrice.toFixed(2)}</td>
        </tr>
        ${
          activeDiscountRate > 0
            ? `<tr><td>Descuento (${activeDiscountRate}%):</td><td class="text-right">- S/ ${discountAmount.toFixed(2)}</td></tr>`
            : ""
        }
        ${
          Number(advancePayment) > 0
            ? `<tr><td>Adelanto / Garantía:</td><td class="text-right">- S/ ${Number(advancePayment).toFixed(2)}</td></tr>`
            : ""
        }
        ${
          hasInvoice
            ? `<tr><td>Op. Gravada:</td><td class="text-right">S/ ${subtotalAmount.toFixed(2)}</td></tr>
               <tr><td>IGV (18%):</td><td class="text-right">S/ ${igvAmount.toFixed(2)}</td></tr>`
            : ""
        }
        <tr class="font-bold" style="font-size: 13px;">
          <td>TOTAL A PAGAR:</td>
          <td class="text-right">S/ ${totalPrice.toFixed(2)}</td>
        </tr>
      </table>
      <div class="divider"></div>
      ${
        hasInvoice
          ? `<div class="qr-box">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${RESTAURANT_INFO.ruc}|${invoiceType}|${docSerie}|${igvAmount.toFixed(2)}|${totalPrice.toFixed(2)}|${currentDate}|" alt="QR SUNAT" />
              <div style="font-size: 8px; margin-top: 2px;">Representación Impresa de Comprobante Electrónico</div>
            </div>`
          : `<div class="text-center font-bold">*** TICKET PARA CONTROL INTERNO ***</div>`
      }
      <div class="divider"></div>
      <div class="text-center">
        <div>${RESTAURANT_INFO.footerLine1}</div>
        <div>${RESTAURANT_INFO.footerLine2}</div>
      </div>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { try { window.close(); } catch(e) {} }, 500);
        };
      </script>
    </body>
    </html>
  `;

  printTicketDocument(voucherHTML, `Voucher - ${docSerie}`);
};

// IMPRESIÓN DEL REPORTE DE CIERRE DE CAJA
const triggerDailyClosePrint = (summary, periodLabel) => {
  const currentTime = new Date().toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit"
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Cierre de Caja - ${periodLabel}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', Courier, monospace; width: 270px; margin: 0 auto; padding: 10px; font-size: 11px; color: #000; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 2px 0; font-size: 11px; }
      </style>
    </head>
    <body>
      <div class="text-center">
        <div class="font-bold" style="font-size: 14px;">${RESTAURANT_INFO.name}</div>
        <div>RUC: ${RESTAURANT_INFO.ruc}</div>
        <div>${RESTAURANT_INFO.address}</div>
        <div>Teléf: ${RESTAURANT_INFO.phone}</div>
      </div>
      <div class="divider"></div>
      <div class="text-center font-bold" style="font-size: 12px;">REPORTE DE CIERRE DE CAJA</div>
      <div class="divider"></div>
      <div><strong>Periodo:</strong> ${periodLabel}</div>
      <div><strong>Hora Emisión:</strong> ${currentTime}</div>
      <div><strong>Responsable:</strong> Recepción</div>
      <div><strong>Mesas Cobradas:</strong> ${summary.count}</div>
      <div class="divider"></div>
      <div class="font-bold">DESGLOSE POR MÉTODO DE PAGO</div>
      <table>
        <tr>
          <td>Efectivo:</td>
          <td class="text-right">S/ ${summary.efectivo.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Yape / Plin:</td>
          <td class="text-right">S/ ${summary.yape.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Tarjeta:</td>
          <td class="text-right">S/ ${summary.tarjeta.toFixed(2)}</td>
        </tr>
      </table>
      <div class="divider"></div>
      <div class="font-bold">RESUMEN DE COMPROBANTES</div>
      <table>
        <tr>
          <td>Boletas (${summary.boletasCount}):</td>
          <td class="text-right">S/ ${summary.boletasTotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Facturas (${summary.facturasCount}):</td>
          <td class="text-right">S/ ${summary.facturasTotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Tickets Int. (${summary.ticketsCount}):</td>
          <td class="text-right">S/ ${summary.ticketsTotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Descuentos Aplicados:</td>
          <td class="text-right">- S/ ${summary.discountsTotal.toFixed(2)}</td>
        </tr>
      </table>
      <div class="divider"></div>
      <table>
        <tr class="font-bold" style="font-size: 14px;">
          <td>TOTAL RECAUDADO:</td>
          <td class="text-right">S/ ${summary.grandTotal.toFixed(2)}</td>
        </tr>
      </table>
      <div class="divider"></div>
      <div class="text-center" style="margin-top: 24px;">
        <div>__________________________</div>
        <div>Firma Recepción / Caja</div>
      </div>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { try { window.close(); } catch(e) {} }, 500);
        };
      </script>
    </body>
    </html>
  `;

  printTicketDocument(html, `Cierre de Caja - ${periodLabel}`);
};

export default function Billing() {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("EFECTIVO");
  const [invoiceType, setInvoiceType] = useState("Sin Comprobante");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [reload, setReload] = useState(false);

  const [clientDni, setClientDni] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientRuc, setClientRuc] = useState("");
  const [clientBusinessName, setClientBusinessName] = useState("");

  const [discountPercent, setDiscountPercent] = useState(0);
  const [customDiscount, setCustomDiscount] = useState("");

  const [menuDishes, setMenuDishes] = useState([]);
  const [selectedDishId, setSelectedDishId] = useState("");

  const [cartItems, setCartItems] = useState([]);
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemQty, setNewItemQty] = useState(1);

  // Estados para Cierre de Caja (por día y acumulado total)
  const [showDailyCloseModal, setShowDailyCloseModal] = useState(false);
  const [loadingDailyClose, setLoadingDailyClose] = useState(false);
  const [closeDate, setCloseDate] = useState(toPeruDateStr());
  const [closeFilterMode, setCloseFilterMode] = useState("DATE");
  const [allSales, setAllSales] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [tablesRes, bookingsRes, menuRes] = await Promise.all([
          getTablesRequest().catch(() => ({ data: [] })),
          bookingsApi.getBookingsRequest().catch(() => ({ data: [] })),
          getMenuRequest().catch(() => ({ data: { items: [] } }))
        ]);

        const rawDishes =
          menuRes.data?.items ||
          menuRes.data?.data ||
          (Array.isArray(menuRes.data) ? menuRes.data : []);

        const availableDishes = rawDishes.filter((dish) => dish.available !== false);
        setMenuDishes(availableDishes);

        const rawTables =
          tablesRes.data?.tables ||
          tablesRes.data?.data ||
          (Array.isArray(tablesRes.data) ? tablesRes.data : []);
        const rawBookings =
          bookingsRes.data?.bookings ||
          bookingsRes.data?.data ||
          (Array.isArray(bookingsRes.data) ? bookingsRes.data : []);

        const todayStr = toPeruDateStr();

        const activeBookings = rawBookings.filter((b) =>
          ACTIVE_BOOKING_STATUSES.includes(String(b.status || "").toUpperCase())
        );

        const occupied = rawTables
          .filter((t) => {
            const st = String(t.status || "").trim().toUpperCase();
            return st !== "AVAILABLE" && st !== "DISPONIBLE" && st !== "LIBRE" && st !== "FREE";
          })
          .map((t) => {
            const tableId = String(t._id || t.id);
            const tableNum = String(t.number || t.numero);

            const matchesTable = (b) => {
              const bTableIds = Array.isArray(b.tableIds)
                ? b.tableIds.map((id) => String(id))
                : [];
              const bTableId =
                typeof b.table === "object"
                  ? String(b.table?._id || b.table?.id)
                  : String(b.tableId || b.table || "");
              const bTableNum = String(b.tableNumber || b.numeroMesa || b.mesa || "");

              return (
                bTableIds.includes(tableId) ||
                bTableId === tableId ||
                bTableNum === tableNum ||
                Boolean(b.isFullVenue)
              );
            };

            const relatedBooking =
              activeBookings.find(
                (b) =>
                  String(b.bookingDate || b.date || "").split("T")[0] === todayStr &&
                  matchesTable(b)
              ) || activeBookings.find(matchesTable);

            return { ...t, associatedBooking: relatedBooking };
          });

        setTables(occupied);
      } catch (e) {
        console.error("❌ Error al cargar datos:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [reload]);

  const handleOpenDailyClose = async () => {
    const today = toPeruDateStr();
    setCloseDate(today);
    setCloseFilterMode("DATE");
    setShowDailyCloseModal(true);
    setLoadingDailyClose(true);
    try {
      const history = await getAllSalesHistoryRequest();
      setAllSales(history);
    } finally {
      setLoadingDailyClose(false);
    }
  };

  const availableSaleDates = Array.from(
    new Set(allSales.map((s) => s.dateStr).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));

  const allTimeTotal = allSales.reduce((acc, s) => acc + Number(s.totalPrice || 0), 0);

  const filteredSalesForClose =
    closeFilterMode === "ALL"
      ? allSales
      : allSales.filter((s) => s.dateStr === closeDate);

  const dailySummary = filteredSalesForClose.reduce(
    (acc, sale) => {
      const amount = Number(sale.totalPrice || 0);
      const discount = Number(sale.discountAmount || 0);
      const method = String(sale.paymentMethod || "").toUpperCase();
      const invType = String(sale.invoiceType || "Sin Comprobante");

      acc.count += 1;
      acc.grandTotal += amount;
      acc.discountsTotal += discount;

      if (method.includes("YAPE") || method.includes("PLIN")) {
        acc.yape += amount;
      } else if (method.includes("TARJETA")) {
        acc.tarjeta += amount;
      } else {
        acc.efectivo += amount;
      }

      if (invType === "Boleta") {
        acc.boletasCount += 1;
        acc.boletasTotal += amount;
      } else if (invType === "Factura") {
        acc.facturasCount += 1;
        acc.facturasTotal += amount;
      } else {
        acc.ticketsCount += 1;
        acc.ticketsTotal += amount;
      }

      return acc;
    },
    {
      count: 0,
      grandTotal: 0,
      discountsTotal: 0,
      efectivo: 0,
      yape: 0,
      tarjeta: 0,
      boletasCount: 0,
      boletasTotal: 0,
      facturasCount: 0,
      facturasTotal: 0,
      ticketsCount: 0,
      ticketsTotal: 0
    }
  );

  const handleSelectTable = (table) => {
    setSelectedTable(table);
    setDiscountPercent(0);
    setCustomDiscount("");

    if (!table) {
      setClientDni("");
      setClientName("");
      setClientRuc("");
      setClientBusinessName("");
      setInvoiceType("Sin Comprobante");
      setPaymentMethod("EFECTIVO");
      setCartItems([]);
      return;
    }

    const booking = table.associatedBooking;
    const holderName =
      booking?.titular || booking?.clientName || booking?.guestName || "";
    const docType = String(booking?.clientDocType || booking?.docType || "").toUpperCase();
    const docNumber = booking?.clientDocNumber || booking?.docNumber || "";

    setInvoiceType(booking?.invoiceType || "Sin Comprobante");

    const rawPayMethod = String(booking?.paymentMethod || "").toUpperCase();
    if (rawPayMethod.includes("YAPE") || rawPayMethod.includes("PLIN")) {
      setPaymentMethod("YAPE");
    } else if (rawPayMethod.includes("TARJETA")) {
      setPaymentMethod("TARJETA");
    } else {
      setPaymentMethod("EFECTIVO");
    }

    if (docType === "RUC") {
      setClientRuc(docNumber);
      setClientBusinessName(holderName);
      setClientDni("");
      setClientName("");
    } else {
      setClientDni(docNumber);
      setClientName(holderName);
      setClientRuc("");
      setClientBusinessName("");
    }

    const capacity = Number(booking?.personas || booking?.guestsCount || table.capacity || 1);
    const bookingTotal = Number(booking?.totalPrice || 0);
    const serviceRaw = String(booking?.servicio || booking?.serviceType || "").toUpperCase();
    const existingItems = booking?.items || booking?.consumos || booking?.dishes || [];

    if (existingItems.length > 0) {
      setCartItems(existingItems);
    } else if (bookingTotal > 0) {
      const unitPrice = bookingTotal / capacity;
      const isExactDivision = Math.abs(Math.round(unitPrice * 100) - unitPrice * 100) < 0.001;
      const conceptLabel =
        booking?.eventType && booking.eventType !== "Casual"
          ? `Reserva / Evento (${booking.eventType})`
          : "Servicio / Reserva de Mesa";

      setCartItems([
        {
          name: conceptLabel,
          price: isExactDivision ? unitPrice : bookingTotal,
          quantity: isExactDivision ? capacity : 1
        }
      ]);
    } else if (serviceRaw.includes("BUFFET")) {
      setCartItems([{ name: "Servicio Buffet Libre", price: 79, quantity: capacity }]);
    } else {
      setCartItems([]);
    }
  };

  const handleDishSelectChange = (e) => {
    const dishId = e.target.value;
    setSelectedDishId(dishId);
    const dish = menuDishes.find((d) => String(d._id || d.id) === String(dishId));
    setNewItemPrice(dish ? dish.price || 0 : "");
  };

  const handleAddItem = (e) => {
    e.preventDefault();
    const dish = menuDishes.find((d) => String(d._id || d.id) === String(selectedDishId));
    if (!dish || !newItemPrice || Number(newItemPrice) <= 0) return;

    setCartItems((prev) => [
      ...prev,
      {
        dishId: dish._id || dish.id,
        name: dish.title || dish.name || "Plato",
        price: parseFloat(newItemPrice),
        quantity: parseInt(newItemQty, 10) || 1
      }
    ]);

    setSelectedDishId("");
    setNewItemPrice("");
    setNewItemQty(1);
  };

  const handleRemoveItem = (index) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  const bookingData = selectedTable?.associatedBooking;
  const serviceType = String(
    bookingData?.eventType || bookingData?.servicio || bookingData?.serviceType || "A LA CARTA"
  ).toUpperCase();

  const rawTotalPrice = cartItems.reduce(
    (acc, item) => acc + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  const activeDiscountRate =
    discountPercent === "CUSTOM"
      ? Math.min(Math.max(Number(customDiscount) || 0, 0), 100)
      : Number(discountPercent) || 0;

  const discountAmount = (rawTotalPrice * activeDiscountRate) / 100;
  const advancePaid = Number(bookingData?.advancePayment || 0);
  const totalPrice = Math.max(rawTotalPrice - discountAmount - advancePaid, 0);

  const hasInvoice = invoiceType === "Boleta" || invoiceType === "Factura";
  const subtotalAmount = hasInvoice ? totalPrice / 1.18 : totalPrice;
  const igvAmount = hasInvoice ? totalPrice - subtotalAmount : 0;

  const handleCloseAccount = async () => {
    if (!selectedTable) return;

    if (invoiceType === "Factura") {
      if (!clientRuc.trim() || clientRuc.trim().length !== 11) {
        alert("⚠️ Para emitir Factura, ingresa un RUC válido de 11 dígitos.");
        return;
      }
      if (!clientBusinessName.trim()) {
        alert("⚠️ Ingresa la Razón Social de la empresa.");
        return;
      }
    }

    if (invoiceType === "Boleta" && totalPrice >= 700) {
      if (!clientDni.trim() || clientDni.trim().length < 8) {
        alert("⚠️ Por norma SUNAT, consumos desde S/ 700.00 requieren DNI/CE del cliente.");
        return;
      }
    }

    try {
      setProcessing(true);
      const tableId = selectedTable._id || selectedTable.id;
      const bookingId = bookingData?._id || bookingData?.id;

      const salePayload = {
        tableId,
        bookingId,
        tableNumber: selectedTable.number,
        rawTotalPrice,
        activeDiscountRate,
        discountAmount,
        advancePayment: advancePaid,
        totalPrice,
        subtotalAmount,
        igvAmount,
        paymentMethod,
        invoiceType,
        customerData: {
          dni: clientDni,
          name: clientName,
          ruc: clientRuc,
          businessName: clientBusinessName
        },
        items: cartItems
      };

      try {
        await createSaleRequest(salePayload);
      } catch (saleErr) {
        console.warn("⚠️ Error al registrar venta en /sales:", saleErr);
      }

      saveLocalSaleBackup(salePayload);

      if (bookingId) {
        try {
          await completeBookingRequest(bookingId);
        } catch (bookErr) {
          console.warn("⚠️ No se pudo marcar la reserva como COMPLETADA:", bookErr);
        }
      }

      await updateTableStatusRequest(tableId, "AVAILABLE");
      triggerVoucherPrint(salePayload);

      alert(`✅ Mesa #${selectedTable.number} cobrada y liberada correctamente.`);
      setSelectedTable(null);
      setCartItems([]);
      setDiscountPercent(0);
      setCustomDiscount("");
      setClientDni("");
      setClientName("");
      setClientRuc("");
      setClientBusinessName("");
      setReload((prev) => !prev);
    } catch (e) {
      console.error("❌ Error al procesar pago:", e);
      alert("⚠️ Ocurrió un error al procesar el pago.");
    } finally {
      setProcessing(false);
    }
  };

  const closePeriodLabel =
    closeFilterMode === "ALL"
      ? "Acumulado General (Todos los días)"
      : formatDisplayDate(closeDate);

  return (
    <div className="billing-wrapper">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "16px"
        }}
      >
        <div>
          <h1 className="billing-title">Cobro y Generación de Tickets</h1>
          <p className="billing-subtitle">
            Procesa cierres de cuenta e imprime comprobantes por mesa.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenDailyClose}
          style={{
            backgroundColor: "#064E3B",
            color: "#ffffff",
            fontWeight: "800",
            padding: "12px 20px",
            borderRadius: "12px",
            fontSize: "14px",
            border: "none",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: "0 4px 10px rgba(0,0,0,0.12)"
          }}
        >
          <span>📊</span>
          <span>Cierre del Día</span>
        </button>
      </div>

      {loading ? (
        <p className="billing-loading">Cargando mesas y platillos...</p>
      ) : (
        <div className="billing-grid">
          <div className="tables-column">
            <h2 className="tables-column-title">MESAS POR COBRAR</h2>
            {tables.length > 0 ? (
              tables.map((t) => {
                const isSelected = (selectedTable?._id || selectedTable?.id) === (t._id || t.id);
                return (
                  <button
                    key={t._id || t.id}
                    onClick={() => handleSelectTable(t)}
                    className={`table-select-btn ${isSelected ? "selected" : "unselected"}`}
                  >
                    <span className="font-bold">Mesa #{t.number}</span>
                    <span className="badge-occupied">{t.status || "OCCUPIED"}</span>
                  </button>
                );
              })
            ) : (
              <div className="empty-tables-box">
                No hay mesas ocupadas pendientes de cobro.
              </div>
            )}
          </div>

          <div className="receipt-box">
            {selectedTable ? (
              <div className="space-y-4">
                <div className="receipt-header">
                  <h3 className="receipt-title">
                    Detalle de Comprobante - Mesa #{selectedTable.number}
                  </h3>
                  <span className="receipt-tag">{serviceType}</span>
                </div>

                <div className="receipt-body">
                  <div className="receipt-info-group">
                    <p>
                      <strong>Aforo / Personas:</strong>{" "}
                      {bookingData?.personas ||
                        bookingData?.guestsCount ||
                        selectedTable.capacity ||
                        1}{" "}
                      comensales
                    </p>
                    <p>
                      <strong>Cliente Original:</strong>{" "}
                      {bookingData?.titular ||
                        bookingData?.clientName ||
                        bookingData?.guestName ||
                        "Cliente Presencial"}
                    </p>
                  </div>

                  <div className="items-section">
                    <h4 className="font-bold my-2">Consumo de la Mesa:</h4>
                    {cartItems.length > 0 ? (
                      <ul className="items-list mb-3">
                        {cartItems.map((item, index) => (
                          <li
                            key={index}
                            className="flex justify-between items-center py-2 border-b"
                          >
                            <span>
                              {item.quantity}x {item.name || item.title}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">
                                S/ {(item.price * item.quantity).toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(index)}
                                className="text-red-500 hover:text-red-700 font-bold px-1"
                                title="Eliminar ítem"
                              >
                                ✕
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-gray-500 italic my-2">
                        Sin consumos cargados aún. Añade los platos abajo:
                      </p>
                    )}

                    <form onSubmit={handleAddItem} className="add-item-form my-3 flex gap-2">
                      <select
                        value={selectedDishId}
                        onChange={handleDishSelectChange}
                        className="border p-2 rounded text-sm flex-1 bg-white"
                        required
                      >
                        <option value="">-- Seleccionar Platillo --</option>
                        {menuDishes.map((dish) => (
                          <option key={dish._id || dish.id} value={dish._id || dish.id}>
                            {dish.title || dish.name} - S/ {Number(dish.price).toFixed(2)}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        placeholder="Precio"
                        value={newItemPrice}
                        readOnly
                        className="border p-2 rounded text-sm w-24 bg-gray-100 text-center font-semibold"
                      />

                      <input
                        type="number"
                        placeholder="Cant."
                        value={newItemQty}
                        onChange={(e) => setNewItemQty(e.target.value)}
                        className="border p-2 rounded text-sm w-16 text-center"
                        min="1"
                      />

                      <button
                        type="submit"
                        disabled={!selectedDishId}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-4 py-2 rounded text-sm font-bold"
                      >
                        + Agregar
                      </button>
                    </form>
                  </div>

                  <div className="receipt-row-main mt-4">
                    <span>Subtotal Consumo</span>
                    <span className="font-bold">S/ {rawTotalPrice.toFixed(2)}</span>
                  </div>

                  {activeDiscountRate > 0 && (
                    <div className="receipt-row-sub text-red-600 font-semibold">
                      <span>Descuento ({activeDiscountRate}%)</span>
                      <span>- S/ {discountAmount.toFixed(2)}</span>
                    </div>
                  )}

                  {advancePaid > 0 && (
                    <div className="receipt-row-sub text-emerald-700 font-semibold">
                      <span>Adelanto / Garantía Pagado</span>
                      <span>- S/ {advancePaid.toFixed(2)}</span>
                    </div>
                  )}

                  {hasInvoice ? (
                    <>
                      <div className="receipt-row-sub">
                        <span>Op. Gravada (Base Imponible)</span>
                        <span>S/ {subtotalAmount.toFixed(2)}</span>
                      </div>
                      <div className="receipt-row-sub">
                        <span>IGV (18% Incluido)</span>
                        <span>S/ {igvAmount.toFixed(2)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="receipt-row-sub">
                      <span>Venta No Facturada</span>
                      <span>Sin Comprobante</span>
                    </div>
                  )}

                  <div className="receipt-controls mt-4">
                    <div className="control-group">
                      <label>Método de Pago:</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="EFECTIVO">💵 Efectivo</option>
                        <option value="YAPE">📱 Yape / Plin</option>
                        <option value="TARJETA">💳 Tarjeta Débito/Crédito</option>
                      </select>
                    </div>

                    <div className="control-group">
                      <label>Comprobante:</label>
                      <select
                        value={invoiceType}
                        onChange={(e) => setInvoiceType(e.target.value)}
                      >
                        <option value="Sin Comprobante">Sin Comprobante</option>
                        <option value="Boleta">Boleta</option>
                        <option value="Factura">Factura</option>
                      </select>
                    </div>

                    <div className="control-group">
                      <label>Descuento:</label>
                      <div className="flex gap-1">
                        <select
                          value={discountPercent}
                          onChange={(e) => setDiscountPercent(e.target.value)}
                          className="flex-1"
                        >
                          <option value={0}>Sin Descuento</option>
                          <option value={5}>5% Off</option>
                          <option value={10}>10% Off</option>
                          <option value={15}>15% Off</option>
                          <option value={20}>20% Off</option>
                          <option value={30}>30% Off</option>
                          <option value={50}>50% Off</option>
                          <option value="CUSTOM">Personalizado %</option>
                        </select>

                        {discountPercent === "CUSTOM" && (
                          <input
                            type="number"
                            placeholder="%"
                            min="0"
                            max="100"
                            value={customDiscount}
                            onChange={(e) => setCustomDiscount(e.target.value)}
                            className="border p-2 rounded text-sm w-16 text-center font-bold"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {invoiceType === "Boleta" && (
                    <div className="p-3 bg-gray-50 border rounded-lg mt-3 space-y-2">
                      <p className="text-xs text-gray-500 font-semibold">
                        DATOS BOLETA {totalPrice >= 700 ? "(Obligatorio ≥ S/700)" : "(Opcional)"}:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="DNI / CE (8 dígitos)"
                          maxLength={12}
                          value={clientDni}
                          onChange={(e) => setClientDni(e.target.value)}
                          className="border p-2 rounded text-sm bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Nombre Completo"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          className="border p-2 rounded text-sm bg-white"
                        />
                      </div>
                    </div>
                  )}

                  {invoiceType === "Factura" && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg mt-3 space-y-2">
                      <p className="text-xs text-blue-700 font-bold">
                        DATOS DE LA EMPRESA (OBLIGATORIO PARA FACTURA):
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="RUC (11 dígitos)"
                          maxLength={11}
                          value={clientRuc}
                          onChange={(e) => setClientRuc(e.target.value)}
                          className="border p-2 rounded text-sm bg-white font-semibold"
                        />
                        <input
                          type="text"
                          placeholder="Razón Social"
                          value={clientBusinessName}
                          onChange={(e) => setClientBusinessName(e.target.value)}
                          className="border p-2 rounded text-sm bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="receipt-total-row">
                  <span>Total a Pagar:</span>
                  <span className="text-2xl">S/ {totalPrice.toFixed(2)}</span>
                </div>
              </div>
            ) : (
              <div className="empty-receipt-text">
                Selecciona una mesa ocupada de la izquierda para generar su ticket de pago.
              </div>
            )}

            {selectedTable && (
              <button
                onClick={handleCloseAccount}
                disabled={processing || rawTotalPrice <= 0}
                className="btn-print-ticket"
              >
                {processing ? "Procesando..." : "🖨️ Procesar Pago y Liberar Mesa"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL DE CIERRE DE CAJA (POR DÍA Y ACUMULADO TOTAL) */}
      {showDailyCloseModal && (
        <div
          onClick={() => setShowDailyCloseModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            boxSizing: "border-box"
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "24px",
              border: "2px solid #cbd5e1",
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              boxSizing: "border-box"
            }}
          >
            {/* Cabecera Modal */}
            <div
              style={{
                backgroundColor: "#064E3B",
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                color: "#ffffff"
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", fontWeight: "900" }}>
                  📊 Cierre de Caja & Recaudación
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#d1fae5", fontWeight: "600" }}>
                  Vista: {closePeriodLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDailyCloseModal(false)}
                style={{
                  backgroundColor: "rgba(255,255,255,0.2)",
                  color: "#ffffff",
                  border: "none",
                  width: "32px",
                  height: "32px",
                  borderRadius: "9999px",
                  fontWeight: "900",
                  cursor: "pointer"
                }}
              >
                ✕
              </button>
            </div>

            {/* Cuerpo Modal */}
            <div
              style={{
                padding: "18px 20px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
                boxSizing: "border-box"
              }}
            >
              {/* Selector de Modo (Por Fecha vs Todo el Historial) y Fecha */}
              <div
                style={{
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "14px",
                  padding: "10px 12px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px"
                }}
              >
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setCloseFilterMode("DATE")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontWeight: "800",
                      cursor: "pointer",
                      border: "1px solid #064E3B",
                      backgroundColor: closeFilterMode === "DATE" ? "#064E3B" : "#ffffff",
                      color: closeFilterMode === "DATE" ? "#ffffff" : "#064E3B"
                    }}
                  >
                    Por Fecha
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloseFilterMode("ALL")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontWeight: "800",
                      cursor: "pointer",
                      border: "1px solid #064E3B",
                      backgroundColor: closeFilterMode === "ALL" ? "#064E3B" : "#ffffff",
                      color: closeFilterMode === "ALL" ? "#ffffff" : "#064E3B"
                    }}
                  >
                    Todo lo Recaudado
                  </button>
                </div>

                {closeFilterMode === "DATE" && (
                  <input
                    type="date"
                    value={closeDate}
                    onChange={(e) => setCloseDate(e.target.value)}
                    style={{
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      padding: "5px 10px",
                      fontSize: "12px",
                      fontWeight: "700",
                      color: "#0f172a",
                      backgroundColor: "#ffffff"
                    }}
                  />
                )}
              </div>

              {/* Accesos rápidos a fechas anteriores con movimientos */}
              {availableSaleDates.length > 0 && closeFilterMode === "DATE" && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "800", color: "#64748b", textTransform: "uppercase" }}>
                    Días con cobros:
                  </span>
                  {availableSaleDates.slice(0, 6).map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setCloseDate(dt)}
                      style={{
                        padding: "3px 8px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: "700",
                        cursor: "pointer",
                        border: dt === closeDate ? "1px solid #064E3B" : "1px solid #cbd5e1",
                        backgroundColor: dt === closeDate ? "#E6F4EA" : "#ffffff",
                        color: dt === closeDate ? "#064E3B" : "#334155"
                      }}
                    >
                      {formatDisplayDate(dt)}
                    </button>
                  ))}
                </div>
              )}

              {loadingDailyClose ? (
                <p style={{ textAlign: "center", fontSize: "13px", fontWeight: "700", color: "#475569", padding: "24px 0" }}>
                  Cargando historial de cobros...
                </p>
              ) : (
                <>
                  {/* Tarjetas de Total del Periodo + Total Histórico General */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: "10px"
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: "#E6F4EA",
                        border: "2px solid rgba(6, 78, 59, 0.35)",
                        borderRadius: "16px",
                        padding: "12px 14px"
                      }}
                    >
                      <p style={{ margin: 0, fontSize: "10px", fontWeight: "900", textTransform: "uppercase", color: "#064E3B" }}>
                        {closeFilterMode === "ALL" ? "Total General Recaudado" : `Recaudado (${formatDisplayDate(closeDate)})`}
                      </p>
                      <p style={{ margin: "4px 0 2px", fontSize: "22px", fontWeight: "900", color: "#064E3B" }}>
                        S/ {dailySummary.grandTotal.toFixed(2)}
                      </p>
                      <p style={{ margin: 0, fontSize: "11px", fontWeight: "700", color: "#334155" }}>
                        {dailySummary.count} {dailySummary.count === 1 ? "mesa cobrada" : "mesas cobradas"}
                      </p>
                    </div>

                    <div
                      style={{
                        backgroundColor: "#f8fafc",
                        border: "2px solid #cbd5e1",
                        borderRadius: "16px",
                        padding: "12px 14px"
                      }}
                    >
                      <p style={{ margin: 0, fontSize: "10px", fontWeight: "900", textTransform: "uppercase", color: "#475569" }}>
                        Acumulado Histórico (Todos los días)
                      </p>
                      <p style={{ margin: "4px 0 2px", fontSize: "22px", fontWeight: "900", color: "#0f172a" }}>
                        S/ {allTimeTotal.toFixed(2)}
                      </p>
                      <p style={{ margin: 0, fontSize: "11px", fontWeight: "700", color: "#64748b" }}>
                        {allSales.length} {allSales.length === 1 ? "cobro total" : "cobros totales"}
                      </p>
                    </div>
                  </div>

                  {/* Desglose por Método de Pago */}
                  <div>
                    <h3 style={{ margin: "0 0 6px", fontSize: "11px", fontWeight: "900", textTransform: "uppercase", color: "#64748b" }}>
                      Por Método de Pago
                    </h3>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                        gap: "8px"
                      }}
                    >
                      <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "10px 6px", textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: "11px", fontWeight: "700", color: "#475569" }}>💵 Efectivo</p>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", fontWeight: "900", color: "#0f172a" }}>
                          S/ {dailySummary.efectivo.toFixed(2)}
                        </p>
                      </div>
                      <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "10px 6px", textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: "11px", fontWeight: "700", color: "#475569" }}>📱 Yape / Plin</p>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", fontWeight: "900", color: "#0f172a" }}>
                          S/ {dailySummary.yape.toFixed(2)}
                        </p>
                      </div>
                      <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "10px 6px", textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: "11px", fontWeight: "700", color: "#475569" }}>💳 Tarjeta</p>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", fontWeight: "900", color: "#0f172a" }}>
                          S/ {dailySummary.tarjeta.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Desglose por Comprobante */}
                  <div>
                    <h3 style={{ margin: "0 0 6px", fontSize: "11px", fontWeight: "900", textTransform: "uppercase", color: "#64748b" }}>
                      Por Tipo de Comprobante
                    </h3>
                    <div
                      style={{
                        backgroundColor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "12px",
                        padding: "10px 12px",
                        fontSize: "12px",
                        fontWeight: "700",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#334155" }}>Boletas ({dailySummary.boletasCount}):</span>
                        <span style={{ color: "#0f172a" }}>S/ {dailySummary.boletasTotal.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#334155" }}>Facturas ({dailySummary.facturasCount}):</span>
                        <span style={{ color: "#0f172a" }}>S/ {dailySummary.facturasTotal.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#334155" }}>Tickets Internos ({dailySummary.ticketsCount}):</span>
                        <span style={{ color: "#0f172a" }}>S/ {dailySummary.ticketsTotal.toFixed(2)}</span>
                      </div>
                      {dailySummary.discountsTotal > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", color: "#e11d48", paddingTop: "6px", borderTop: "1px solid #e2e8f0" }}>
                          <span>Descuentos otorgados:</span>
                          <span>- S/ {dailySummary.discountsTotal.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Listado de Cobros */}
                  {filteredSalesForClose.length > 0 && (
                    <div>
                      <h3 style={{ margin: "0 0 6px", fontSize: "11px", fontWeight: "900", textTransform: "uppercase", color: "#64748b" }}>
                        Detalle de Cobros ({filteredSalesForClose.length})
                      </h3>
                      <div
                        style={{
                          maxHeight: "140px",
                          overflowY: "auto",
                          border: "1px solid #e2e8f0",
                          borderRadius: "12px",
                          fontSize: "12px"
                        }}
                      >
                        {filteredSalesForClose.map((s, idx) => (
                          <div
                            key={s.id || idx}
                            style={{
                              padding: "8px 12px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              borderBottom: idx < filteredSalesForClose.length - 1 ? "1px solid #f1f5f9" : "none"
                            }}
                          >
                            <div>
                              <span style={{ fontWeight: "900", color: "#0f172a" }}>
                                Mesa #{s.tableNumber || "-"}
                              </span>
                              <span style={{ color: "#64748b", marginLeft: "6px", fontWeight: "600", fontSize: "11px" }}>
                                {formatDisplayDate(s.dateStr)} • {s.paymentMethod} • {s.invoiceType}
                              </span>
                            </div>
                            <span style={{ fontWeight: "900", color: "#064E3B" }}>
                              S/ {Number(s.totalPrice || 0).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Botones del Modal */}
            <div
              style={{
                padding: "12px 20px",
                backgroundColor: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "10px"
              }}
            >
              <button
                type="button"
                onClick={() => setShowDailyCloseModal(false)}
                style={{
                  padding: "10px 16px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: "#334155",
                  backgroundColor: "#e2e8f0",
                  border: "none",
                  cursor: "pointer"
                }}
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => triggerDailyClosePrint(dailySummary, closePeriodLabel)}
                style={{
                  backgroundColor: "#064E3B",
                  color: "#ffffff",
                  fontWeight: "900",
                  padding: "10px 18px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  border: "none",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: "0 4px 8px rgba(0,0,0,0.12)"
                }}
              >
                <span>🖨️</span>
                <span>Imprimir Cierre</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}