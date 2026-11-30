import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Limpiamos espacios innecesarios en el correo
      const cleanEmail = email.trim();
      const user = await login({ email: cleanEmail, password });

      // Normalizamos el rol a mayúsculas para evitar fallos por insensibilidad de caja
      const role = user?.role?.toUpperCase() || "";

      if (role === "ADMIN" || role === "ADMIN_ROLE") {
        navigate("/admin/dashboard");
      } else if (role === "RECEPTION" || role === "RECEPTION_ROLE") {
        navigate("/recepcion/mapa");
      } else {
        navigate("/");
      }
    } catch (err) {
      // Captura de mensaje de error adaptado a Axios o Fetch nativo
      const message =
        err.response?.data?.message ||
        err.response?.data?.msg ||
        err.message ||
        "Credenciales incorrectas";
      setError(message);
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
              RESTOBAR & BUFFET
            </div>
            
            <div className="space-y-1.5">
              <h1 className="text-2xl font-black text-white leading-tight">
                ¡Qué bueno verte de nuevo!
              </h1>
              <p className="text-emerald-100/80 text-xs font-medium leading-relaxed">
                Inicia sesión para gestionar tus reservas, explorar nuestra carta y acceder a promociones.
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10 mt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold shrink-0 text-[9px]">✓</span>
              Reserva de mesas en tiempo real
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 font-bold shrink-0 text-[9px]">✓</span>
              Acceso a la carta y buffet actualizado
            </div>
          </div>
        </div>

        {/* Panel Derecho */}
        <div className="lg:col-span-7 p-6 flex flex-col justify-between bg-white">
          
          {/* Switcher Tab */}
          <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl border border-stone-200/80 w-full max-w-xs mx-auto mb-3">
            <button
              type="button"
              className="py-1.5 text-xs font-black rounded-lg bg-[#044d42] text-white shadow-sm cursor-default"
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => navigate("/register")}
              className="py-1.5 text-xs font-black rounded-lg text-stone-500 hover:text-stone-900 transition cursor-pointer"
            >
              Registrarme
            </button>
          </div>

          {error && (
            <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg text-center font-bold mb-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3 w-full max-w-xs mx-auto my-auto">
            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-1">
                CORREO ELECTRÓNICO
              </label>
              <input
                type="email"
                placeholder="admin@divinomar.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-blue-50/40 border border-stone-200 rounded-lg px-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider mb-1">
                CONTRASEÑA
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-blue-50/40 border border-stone-200 rounded-lg px-3 py-2 pr-9 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#044d42] focus:bg-white transition text-xs font-medium"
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
              className="w-full bg-[#00b4d8] hover:bg-[#0096b4] disabled:bg-cyan-200 text-stone-900 font-extrabold py-2.5 rounded-lg transition cursor-pointer text-xs shadow-sm mt-1"
            >
              {loading ? "Ingresando..." : "Iniciar Sesión"}
            </button>
          </form>

          <p className="text-center text-[11px] text-stone-500 font-semibold pt-2">
            ¿No tienes una cuenta?{" "}
            <button
              type="button"
              onClick={() => navigate("/register")}
              className="text-[#044d42] hover:underline font-black cursor-pointer"
            >
              Regístrate aquí
            </button>
          </p>
        </div>

      </div>
    </div>
  );
}