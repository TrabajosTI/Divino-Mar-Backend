import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";

export default function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        const res = await axiosInstance.get("/users");
        const responseData = res.data;
        let usersList = [];

        if (Array.isArray(responseData)) {
          usersList = responseData;
        } else if (Array.isArray(responseData?.users)) {
          usersList = responseData.users;
        } else if (Array.isArray(responseData?.data)) {
          usersList = responseData.data;
        }

        setUsers(usersList);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem("token");
          navigate("/login");
        } else {
          setErrorMessage("Error al conectar con la base de datos de usuarios.");
        }
        setUsers([]);
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, [navigate]);

  // EVALÚA SI EL USUARIO TIENE SESIÓN INICIADA (isLogged)
  const checkIsActive = (user) => {
    if (typeof user.isLogged === "boolean") return user.isLogged;
    if (typeof user.isOnline === "boolean") return user.isOnline;
    if (typeof user.isActive === "boolean") return user.isActive;
    return false;
  };

  return (
    <div className="w-full space-y-4 sm:space-y-6 font-sans">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-[#064E3B] tracking-tight">
          Gestión de Usuarios
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 font-bold mt-1">
          Control de personal y permisos asignados.
        </p>
      </div>

      <div className="bg-white border-2 border-slate-300 rounded-3xl overflow-hidden shadow-md w-full">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs sm:text-sm min-w-[600px]">
            <thead className="bg-[#064E3B] text-[11px] uppercase text-white font-black tracking-wider">
              <tr>
                <th className="p-4 sm:p-5">Usuario</th>
                <th className="p-4 sm:p-5">Correo</th>
                <th className="p-4 sm:p-5 text-center">Rol</th>
                <th className="p-4 sm:p-5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-slate-700 font-black text-xs animate-pulse">
                    Cargando usuarios...
                  </td>
                </tr>
              ) : errorMessage ? (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-rose-600 font-black text-xs">
                    {errorMessage}
                  </td>
                </tr>
              ) : users.length > 0 ? (
                users.map((u) => {
                  const roleName = (u.role || "CLIENT").toUpperCase();
                  const isUserActive = checkIsActive(u);

                  return (
                    <tr key={u._id || u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-4 sm:p-5 font-black text-slate-900 whitespace-nowrap">
                        {`${u.firstname || ''} ${u.lastname || ''}`.trim() || u.name || "Sin nombre"}
                      </td>
                      <td className="p-4 sm:p-5 text-slate-600 font-bold text-xs whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="p-4 sm:p-5 whitespace-nowrap text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-black border ${
                          roleName === "ADMIN"
                            ? "bg-sky-50 text-[#00B4D8] border-[#00B4D8]/40"
                            : "bg-amber-50 text-amber-700 border-amber-300"
                        }`}>
                          {roleName}
                        </span>
                      </td>
                      <td className="p-4 sm:p-5 whitespace-nowrap">
                        <span className={`text-xs font-black flex items-center gap-1.5 ${
                          isUserActive ? "text-emerald-600" : "text-slate-400"
                        }`}>
                          <span className={`w-2 h-2 rounded-full ${isUserActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                          {isUserActive ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-slate-700 font-black text-xs">
                    No se encontraron usuarios registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}