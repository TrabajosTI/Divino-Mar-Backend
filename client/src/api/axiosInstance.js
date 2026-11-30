import axios from "axios";

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3977/api/v1",
});

// Interceptor de Solicitud (Agrega Token JWT si existe de forma segura)
axiosInstance.interceptors.request.use(
  (config) => {
    const rawToken = sessionStorage.getItem("token") || localStorage.getItem("token");
    
    if (rawToken) {
      const cleanToken = rawToken.replace(/^"(.*)"$/, "$1");
      config.headers.set("Authorization", `Bearer ${cleanToken}`);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de Respuesta (Maneja tokens expirados sin interrumpir la app)
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginEndpoint = error.config?.url?.includes("/login");

    if (error.response && error.response.status === 401 && !isLoginEndpoint) {
      sessionStorage.removeItem("token");
      localStorage.removeItem("token");
      window.dispatchEvent(new Event("unauthorized"));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;