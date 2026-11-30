import { useEffect } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

export default function QRScannerModal({ isOpen, onClose, onScanSuccess }) {
  useEffect(() => {
    if (!isOpen) return;

    // Configuración del escáner QR
    const scanner = new Html5QrcodeScanner(
      "reader",
      { 
        fps: 10, 
        qrbox: { width: 220, height: 220 },
        aspectRatio: 1.0
      },
      /* verbose= */ false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear();
        onScanSuccess(decodedText);
      },
      () => {
        // Ignorar lecturas fallidas por fotograma
      }
    );

    return () => {
      scanner.clear().catch(() => {
        // Limpieza de cámara al cerrar modal
      });
    };
  }, [isOpen, onScanSuccess]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100">
        
        {/* Encabezado */}
        <div className="bg-[#064E3B] text-white p-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-lg">📷</span>
            <h3 className="font-black text-sm uppercase tracking-wider">
              Escanear Pase / Reserva
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-emerald-200 hover:text-white font-bold text-lg leading-none cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Visor de Cámara */}
        <div className="p-4 space-y-4">
          <div 
            id="reader" 
            className="w-full overflow-hidden rounded-xl border-2 border-dashed border-slate-300"
          ></div>

          <p className="text-center text-xs text-slate-500 font-medium">
            Apunta la cámara al código QR impreso o en el móvil del cliente.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
          >
            Cancelar
          </button>
        </div>

      </div>
    </div>
  );
}