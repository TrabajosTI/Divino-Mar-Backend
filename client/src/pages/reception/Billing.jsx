import { useState, useEffect } from "react";
import { getTablesRequest, updateTableStatusRequest } from "../../api/tables.api";
import * as bookingsApi from "../../api/bookings.api";
import { getMenuRequest } from "../../api/menu.api";
import "./Billing.scss";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3977/api/v1";

const ACTIVE_BOOKING_STATUSES = [
  "EN_SALON",
  "INGRESADO",
  "CONFIRMADA",
  "CONFIRMED",
  "PENDIENTE",
  "PENDING",
  "AUTO"
];

const createSaleRequest = async (data) => {
  const token = localStorage.getItem("token");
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

  const token = localStorage.getItem("token");
  await fetch(`${API_URL}/bookings/${bookingId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ status: "COMPLETADA" })
  });
};

// IMPRESIÓN DEL VOUCHER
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

  const printWindow = window.open("", "_blank", "width=400,height=600");
  if (!printWindow) {
    alert("Por favor permite las ventanas emergentes para imprimir el voucher.");
    return;
  }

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
        <div class="font-bold" style="font-size: 14px;">RESTAURANTE DIVINO MAR</div>
        <div>RUC: 20601234567</div>
        <div>Av. Principal #123 - Lima</div>
        <div>Teléf: (01) 456-7890</div>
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
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=20601234567|${invoiceType}|${docSerie}|${igvAmount.toFixed(2)}|${totalPrice.toFixed(2)}|${currentDate}|" alt="QR SUNAT" />
              <div style="font-size: 8px; margin-top: 2px;">Representación Impresa de Comprobante Electrónico</div>
            </div>`
          : `<div class="text-center font-bold">*** TICKET PARA CONTROL INTERNO ***</div>`
      }
      <div class="divider"></div>
      <div class="text-center">
        <div>¡Gracias por su preferencia!</div>
        <div>Vuelva pronto</div>
      </div>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 500);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(voucherHTML);
  printWindow.document.close();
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

        const todayStr = new Date().toLocaleDateString("en-CA");

        // Solo considerar reservas activas (no completadas ni canceladas)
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

            // Priorizar la reserva activa de hoy y luego cualquier otra activa de esa mesa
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
        console.warn("⚠️ Error al registrar venta:", saleErr);
      }

      // Cerrar la reserva asociada para que no siga bloqueando disponibilidad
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

  return (
    <div className="billing-wrapper">
      <div>
        <h1 className="billing-title">Cobro y Generación de Tickets</h1>
        <p className="billing-subtitle">
          Procesa cierres de cuenta e imprime comprobantes por mesa.
        </p>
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
    </div>
  );
}