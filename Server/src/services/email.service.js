const nodemailer = require("nodemailer");
const QRCode = require("qrcode");

// 1. Configuración del servicio de correo con Gmail
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

const sendBookingEmail = async ({
  email,
  clientName,
  tableNumber,
  guestsCount,
  bookingDate,
  startTime,
  bookingId,
}) => {
  const targetEmail = email?.trim();
  if (!targetEmail) {
    throw new Error("No se proporcionó una dirección de correo válida.");
  }

  try {
    // 2. Generar el buffer del código QR
    const qrBuffer = await QRCode.toBuffer(bookingId || "WALKIN-PASS");

    // 3. Opciones del mensaje
    const mailOptions = {
      from: `"Divino Mar" <${process.env.GMAIL_USER}>`,
      to: targetEmail,
      subject: `🌊 Tu Pase de Ingreso - Restaurante Divino Mar (${tableNumber || "S/N"})`,
      attachments: [
        {
          filename: "qrcode.png",
          content: qrBuffer,
          cid: "qrcode_img",
        },
      ],
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
          <div style="background-color: #064E3B; color: #ffffff; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 1px;">DIVINO MAR</h1>
            <p style="margin: 4px 0 0; font-size: 14px; opacity: 0.9;">Pase Digital de Ingreso / Reserva</p>
          </div>

          <div style="padding: 24px; color: #1e293b;">
            <p style="font-size: 16px; font-weight: bold; margin-top: 0;">¡Hola, ${clientName || "Estimado(a) Cliente"}!</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.5;">
              Gracias por visitarnos. Aquí tienes tu pase de ingreso digital. Muestra este correo o el código QR al personal al ingresar.
            </p>

            <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: bold;">Ubicación:</td>
                  <td style="padding: 6px 0; font-weight: bold; text-align: right; color: #064E3B;">${tableNumber || "S/N"}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: bold;">Comensales:</td>
                  <td style="padding: 6px 0; font-weight: bold; text-align: right;">${guestsCount || 1} Persona(s)</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: bold;">Fecha:</td>
                  <td style="padding: 6px 0; font-weight: bold; text-align: right;">${bookingDate}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: bold;">Hora de Ingreso:</td>
                  <td style="padding: 6px 0; font-weight: bold; text-align: right;">${startTime}</td>
                </tr>
              </table>
            </div>

            <div style="text-align: center; margin-top: 24px;">
              <p style="font-size: 12px; font-weight: bold; color: #64748b; margin-bottom: 8px;">CÓDIGO QR DE INGRESO</p>
              <img src="cid:qrcode_img" alt="Código QR de Acceso" style="width: 180px; height: 180px; border: 1px solid #e2e8f0; padding: 8px; border-radius: 8px;" />
            </div>
          </div>

          <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0;">Divino Mar Restaurant & Buffet — Te esperamos.</p>
          </div>
        </div>
      `,
    };

    // 4. Enviar mediante Nodemailer
    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️ Correo enviado con éxito a: ${targetEmail} (ID: ${info.messageId})`);
    return true;
  } catch (error) {
    console.error(`🔥 Error crítico en Nodemailer (${targetEmail}):`, error);
    throw error;
  }
};

module.exports = { sendBookingEmail };