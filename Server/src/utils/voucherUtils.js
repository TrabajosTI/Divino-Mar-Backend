export const generateVoucherHTML = (saleData) => {
  const {
    invoiceType,
    paymentMethod,
    tableNumber,
    items,
    rawTotalPrice,
    activeDiscountRate,
    discountAmount,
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
  let docSerie = `T001-${Math.floor(100000 + Math.random() * 900000)}`;

  if (invoiceType === "Boleta") {
    docTitle = "BOLETA DE VENTA ELECTRÓNICA";
    docSerie = `B001-${Math.floor(100000 + Math.random() * 900000)}`;
  } else if (invoiceType === "Factura") {
    docTitle = "FACTURA ELECTRÓNICA";
    docSerie = `F001-${Math.floor(100000 + Math.random() * 900000)}`;
  }

  const hasInvoice = invoiceType === "Boleta" || invoiceType === "Factura";

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Voucher - ${docSerie}</title>
      <style>
        @page { margin: 0; }
        body {
          font-family: 'Courier New', Courier, monospace;
          width: 270px;
          margin: 0 auto;
          padding: 10px;
          font-size: 11px;
          color: #000;
        }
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
        <div class="font-bold" style="font-size: 14px;">RESTAURANTE BUFFET DIVINO MAR - LA PUNTA</div>
        <div>RUC: 20601234567</div>
        <div>Av. Principal #123 - Lima</div>
        <div>Teléf: 958 415 329 / 993 727 967</div>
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
          ? `
          <div><strong>RUC:</strong> ${customerData?.ruc || ""}</div>
          <div><strong>Razón Social:</strong> ${customerData?.businessName || ""}</div>
        `
          : invoiceType === "Boleta" && customerData?.dni
          ? `
          <div><strong>DNI/CE:</strong> ${customerData.dni}</div>
          <div><strong>Cliente:</strong> ${customerData.name || "Cliente"}</div>
        `
          : `<div><strong>Cliente:</strong> ${customerData?.name || "Cliente Varios"}</div>`
      }

      <div class="divider"></div>

      <table>
        <thead>
          <tr>
            <th>CANT.</th>
            <th>DESCRIPCIÓN</th>
            <th class="text-right">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
            <tr>
              <td style="vertical-align: top;">${item.quantity}</td>
              <td>${item.name || item.title}</td>
              <td class="text-right">S/ ${(item.price * item.quantity).toFixed(2)}</td>
            </tr>
          `
            )
            .join("")}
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
            ? `
          <tr>
            <td>Descuento (${activeDiscountRate}%):</td>
            <td class="text-right">- S/ ${discountAmount.toFixed(2)}</td>
          </tr>
        `
            : ""
        }
        ${
          hasInvoice
            ? `
          <tr>
            <td>Op. Gravada:</td>
            <td class="text-right">S/ ${subtotalAmount.toFixed(2)}</td>
          </tr>
          <tr>
            <td>IGV (18%):</td>
            <td class="text-right">S/ ${igvAmount.toFixed(2)}</td>
          </tr>
        `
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
          ? `
        <div class="qr-box">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=20601234567|${invoiceType}|${docSerie}|${igvAmount.toFixed(2)}|${totalPrice.toFixed(2)}|${currentDate}|" alt="QR SUNAT" />
          <div style="font-size: 8px; margin-top: 2px;">Representación Impresa de Comprobante Electrónico</div>
        </div>
      `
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
};

export const printVoucher = (saleData) => {
  const printWindow = window.open("", "_blank", "width=400,height=600");
  if (!printWindow) {
    alert("Por favor permite las ventanas emergentes para imprimir el voucher.");
    return;
  }

  const htmlContent = generateVoucherHTML(saleData);
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
};