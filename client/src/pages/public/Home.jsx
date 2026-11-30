import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const SLIDES = [
  {
    image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80",
    badge: "Restobar & Buffet en La Punta",
    title: "Una experiencia marina frente al mar",
    subtitle: "Disfruta del mejor buffet marino, coctelería de autor y reserva tu mesa en tiempo real con vista privilegiada a la bahía.",
    price: "Buffet Libre: S/ 79.00 por persona"
  },
  {
    image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
    badge: "Promoción Especial de Cumpleaños",
    title: "¡El Cumpleañero Come Gratis!",
    subtitle: "Ven con un grupo de 4 a más personas durante la semana de tu cumpleaños y tu buffet marino corre por nuestra cuenta.",
    price: "Aplica de Martes a Domingo"
  },
  {
    image: "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1200&q=80",
    badge: "Barra & Coctelería de Autor",
    title: "2x1 en Chilcanos y Piscos",
    subtitle: "Acompaña la brisa marina de La Punta con nuestra selección de tragos preparados por bartenders profesionales.",
    price: "Todos los días de 4:00 PM a 8:00 PM"
  }
];

export default function Home() {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-12 sm:space-y-16 py-2 sm:py-6 max-w-7xl mx-auto">
      
      {/* 1. HERO CON BANNER ROTATIVO */}
      <section className="relative rounded-3xl overflow-hidden bg-[#011e18] border border-emerald-900/60 min-h-[420px] sm:min-h-[480px] flex items-center justify-center text-center p-6 sm:p-12 shadow-xl">
        {SLIDES.map((slide, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              index === currentSlide ? "opacity-100 z-10" : "opacity-0 z-0"
            }`}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#011914] via-[#011914]/75 to-transparent z-10" />
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover transition-opacity duration-500"
            />
          </div>
        ))}

        <div className="relative z-20 space-y-4 max-w-3xl mx-auto">
          <span className="inline-block bg-amber-500/20 border border-amber-400/40 px-3.5 py-1 rounded-full text-amber-200 text-xs font-bold tracking-widest uppercase backdrop-blur-md">
            {SLIDES[currentSlide].badge}
          </span>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight min-h-[70px] sm:min-h-[110px] flex items-center justify-center drop-shadow-md">
            {SLIDES[currentSlide].title}
          </h1>

          <p className="text-amber-50/90 text-sm sm:text-lg leading-relaxed max-w-2xl mx-auto font-normal">
            {SLIDES[currentSlide].subtitle}
          </p>

          <div>
            <span className="inline-block bg-[#001d17]/90 border border-amber-500/30 text-amber-300 font-bold px-4 py-1.5 rounded-xl text-xs sm:text-sm shadow-md">
              {SLIDES[currentSlide].price}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 pt-4">
            <Link
              to="/reservar"
              className="bg-amber-500 hover:bg-amber-400 text-[#023a2e] px-7 py-3 rounded-xl font-extrabold transition shadow-lg text-center"
            >
              Reservar Mesa
            </Link>
            <Link
              to="/menu"
              className="bg-[#023a2e]/80 hover:bg-[#023a2e] text-white px-7 py-3 rounded-xl font-semibold transition border border-emerald-700/60 backdrop-blur-md text-center"
            >
              Ver Carta
            </Link>
          </div>

          <div className="flex justify-center items-center gap-2 pt-4">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentSlide(i)}
                aria-label={`Ir a la imagen ${i + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  i === currentSlide ? "w-8 bg-amber-400" : "w-2.5 bg-emerald-900 hover:bg-emerald-700"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 2. TARJETAS INFORMATIVAS BÁSICAS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#ebd9bd]/50 border border-[#ebd9bd] p-7 rounded-2xl space-y-3 shadow-sm hover:shadow-md transition group">
          <div className="w-12 h-12 rounded-xl bg-[#ebd9bd]/80 flex items-center justify-center text-2xl border border-[#e2cca9] group-hover:scale-110 transition-transform">
            🐟
          </div>
          <h3 className="text-xl font-bold text-slate-900">Buffet Marino</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Cebiches, tiraditos, arroces con mariscos y causas preparados al momento con pesca fresca del día.
          </p>
        </div>

        <div className="bg-[#ebd9bd]/50 border border-[#ebd9bd] p-7 rounded-2xl space-y-3 shadow-sm hover:shadow-md transition group">
          <div className="w-12 h-12 rounded-xl bg-[#ebd9bd]/80 flex items-center justify-center text-2xl border border-[#e2cca9] group-hover:scale-110 transition-transform">
            📍
          </div>
          <h3 className="text-xl font-bold text-slate-900">Reserva Interactiva</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Selecciona tu mesa exacta en nuestro mapa interactivo y asegura la mejor ubicación para tu visita.
          </p>
        </div>

        <div className="bg-[#ebd9bd]/50 border border-[#ebd9bd] p-7 rounded-2xl space-y-3 shadow-sm hover:shadow-md transition group">
          <div className="w-12 h-12 rounded-xl bg-[#ebd9bd]/80 flex items-center justify-center text-2xl border border-[#e2cca9] group-hover:scale-110 transition-transform">
            🍹
          </div>
          <h3 className="text-xl font-bold text-slate-900">Coctelería & Bar</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Tragos de autor, chilcanos, piscos y la mejor atención en un ambiente cálido frente al mar.
          </p>
        </div>
      </section>

      {/* 3. GALERÍA DE PLATOS ESTRELLA (IMÁGENES DESDE LA CARPETA PUBLIC) */}
      <section className="space-y-8">
        <div className="text-center space-y-2">
          <span className="text-amber-800 font-extrabold text-xs tracking-widest uppercase">
            Lo Mejor de la Casa
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Nuestra Especialidad
          </h2>
          <p className="text-slate-600 text-sm sm:text-base font-medium">
            Lo más solicitado de nuestra barra marina
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* CEVICHE */}
          <div className="bg-[#ebd9bd]/50 rounded-2xl overflow-hidden border border-[#ebd9bd] shadow-sm hover:shadow-md transition group">
            <div className="h-48 overflow-hidden bg-stone-200">
              <img
                src="/Ceviche Mixto.png"
                alt="Cebiche Mixto Tradicional"
                className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-5 space-y-1">
              <h4 className="text-slate-900 font-bold text-base">Cebiche Mixto Tradicional</h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                Pesca del día, calamar crujiente y leche de tigre de la casa.
              </p>
            </div>
          </div>

          {/* ARROZ CON MARISCOS */}
          <div className="bg-[#ebd9bd]/50 rounded-2xl overflow-hidden border border-[#ebd9bd] shadow-sm hover:shadow-md transition group">
            <div className="h-48 overflow-hidden bg-stone-200">
              <img
                src="/Arroz con Mariscos.jpg"
                alt="Arroz con Mariscos"
                className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-5 space-y-1">
              <h4 className="text-slate-900 font-bold text-base">Arroz con Mariscos</h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                Aromatizado al vino blanco, afrutado y queso parmesano.
              </p>
            </div>
          </div>

          {/* CHILCANO */}
          <div className="bg-[#ebd9bd]/50 rounded-2xl overflow-hidden border border-[#ebd9bd] shadow-sm hover:shadow-md transition group">
            <div className="h-48 overflow-hidden bg-stone-200">
              <img
                src="/Chilcano.jpg"
                alt="Chilcano Divino Mar"
                className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-5 space-y-1">
              <h4 className="text-slate-900 font-bold text-base">Chilcano Divino Mar</h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                Pisco quebranta, macerado de frutos rojos y ginger ale.
              </p>
            </div>
          </div>

          {/* CAUSA DE PULPA DE CANGREJO */}
          <div className="bg-[#ebd9bd]/50 rounded-2xl overflow-hidden border border-[#ebd9bd] shadow-sm hover:shadow-md transition group">
            <div className="h-48 overflow-hidden bg-stone-200">
              <img
                src="/Causa de Pulpa de Cangrejo.webp"
                alt="Causa de Pulpa de Cangrejo"
                className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
              />
            </div>
            <div className="p-5 space-y-1">
              <h4 className="text-slate-900 font-bold text-base">Causa de Pulpa de Cangrejo</h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                Papa amarilla prensada, palta fuerte y pulpa fresca de cangrejo.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HORARIOS Y UBICACIÓN */}
      <section className="bg-[#ebd9bd]/50 rounded-3xl border border-[#ebd9bd] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center shadow-sm text-slate-800">
        <div className="space-y-4">
          <span className="text-amber-800 font-extrabold text-xs tracking-widest uppercase">
            Visítanos
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            Horarios & Ubicación
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed">
            Nos encontramos en una zona privilegiada de La Punta, Callao. Disfruta del atardecer marino mientras degustas nuestra gastronomía.
          </p>

          <div className="space-y-3 text-sm text-slate-700 pt-2 font-medium">
            <p className="flex items-center gap-3">
              <span className="text-base">📍</span> <span><strong className="text-slate-900">Dirección:</strong> Av. Bolognesi 123, La Punta - Callao</span>
            </p>
            <p className="flex items-center gap-3">
              <span className="text-base">🕒</span> <span><strong className="text-slate-900">Martes a Domingo:</strong> 12:00 PM – 6:00 PM (Buffet)</span>
            </p>
            <p className="flex items-center gap-3">
              <span className="text-base">🍸</span> <span><strong className="text-slate-900">Bar & Coctelería:</strong> Hasta las 11:00 PM</span>
            </p>
            <p className="flex items-center gap-3">
              <span className="text-base">🚗</span> <span><strong className="text-slate-900">Estacionamiento:</strong> Zona vigilada frente al local</span>
            </p>
          </div>
        </div>

        <div className="bg-[#023a2e] p-7 sm:p-8 rounded-2xl border border-emerald-900 text-center space-y-4 shadow-lg text-white">
          <h3 className="font-extrabold text-xl sm:text-2xl text-white">¿Celebras tu cumpleaños?</h3>
          <p className="text-emerald-100 text-xs sm:text-sm leading-relaxed">
            Ven con un grupo de 4 a más personas en la semana de tu cumpleaños y tu buffet es <strong className="text-teal-300 font-bold">totalmente gratis</strong>.
          </p>
          <Link
            to="/reservar"
            className="inline-block bg-teal-400 hover:bg-teal-300 text-[#023a2e] px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition shadow-md"
          >
            Reservar Promoción
          </Link>
        </div>
      </section>

    </div>
  );
}