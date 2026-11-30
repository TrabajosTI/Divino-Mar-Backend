import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { registerRequest } from "../../api/auth.api";

export default function Register() {
  const [formData, setFormData] = useState({
    firstname: "",
    lastname: "",
    email: "",
    password: "",
    phone: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const cleanedData = {
      ...formData,
      firstname: formData.firstname.trim(),
      lastname: formData.lastname.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim(),
    };

    try {
      await registerRequest(cleanedData);
      navigate("/login");
    } catch (err) {
      setError(
        err.response?.data?.msg || 
        err.response?.data?.message || 
        "Error al registrar la cuenta"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-xl overflow-hidden border border-stone-200/80 grid grid-cols-1 lg:grid-cols-12">
        
        {/* Panel Izquierdo */}
        <div className="lg:col-span-5 bg-[#044d42] p-6 text-white flex flex-col justify-between">
          <div className="space-y-3 my-auto">
            <div className="inline-block bg-white/10 backdrop-blur-md px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase text-emerald-200 border border-white/10">
              ÚNETE A DIVINO MAR
            </div>
            
            <div className="space-y-1.5">
              <h1 className="text-2xl font-black text-white leading-tight">
                Crea tu cuenta en segundos
              </h1>
              <p className="text-emerald-100/80 text-xs font-medium leading-relaxed">
                Disfruta de reservas inmediatas, atención preferencial y sorpresas marinas.
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10 mt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold shrink-0 text-[9px]">✓</span>
              Registro 100% gratuito
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold shrink-0 text-[9px]">✓</span>
              Gestión rápida de tus visitas
            </div>
          </div>
        </div>

        {/* Panel Derecho */}
        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between bg-white">
          
          {/* Switcher Tab */}
          <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl border border-stone-200/80 w-full max-w-xs mx-auto mb-2">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="py-1 text-xs font-black rounded-lg text-stone-500 hover:text-stone-900 transition cursor-pointer"
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              className="py-1 text-xs font-black rounded-lg bg-[#044d42] text-white shadow-sm cursor-default"
            >
              Registrarme
            </button>
          </div>

          {error && (
            <div className="p-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg text-center font-bold mb-1">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-2 w-full max-w-xs mx-auto my-auto">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-0.5">
                  NOMBRE
                </label>
                <input
                  type="text"
                  name="firstname"
                  placeholder="Juan"
                  value={formData.firstname}
                  onChange={handleChange}
                  required
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-0.5">
                  APELLIDO
                </label>
                <input
                  type="text"
                  name="lastname"
                  placeholder="Pérez"
                  value={formData.lastname}
                  onChange={handleChange}
                  required
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-0.5">
                CORREO ELECTRÓNICO
              </label>
              <input
                type="email"
                name="email"
                placeholder="maria.fernandez@recepcion.com"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full bg-blue-50/40 border border-stone-200 rounded-lg px-2.5 py-1.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-0.5">
                TELÉFONO
              </label>
              <input
                type="tel"
                name="phone"
                placeholder="987654321"
                value={formData.phone}
                onChange={handleChange}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-0.5">
                CONTRASEÑA
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  className="w-full bg-blue-50/40 border border-stone-200 rounded-lg px-2.5 py-1.5 pr-8 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showPassword ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858-5.908a10.025 10.025 0 012.122-.363c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00b4d8] hover:bg-[#0096b4] disabled:bg-cyan-200 text-stone-900 font-extrabold py-2 rounded-lg transition cursor-pointer text-xs shadow-sm mt-1"
            >
              {loading ? "Registrando..." : "Registrarse"}
            </button>
          </form>

          <p className="text-center text-[11px] text-stone-500 font-semibold pt-1">
            ¿Ya tienes una cuenta?{" "}
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="text-[#044d42] hover:underline font-black cursor-pointer"
            >
              Ingresa aquí
            </button>
          </p>
        </div>

      </div>
    </div>
  );
}