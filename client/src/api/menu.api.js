import axiosInstance from "./axiosInstance";

export const getMenuRequest = async () => axiosInstance.get("/menu");

// 🟢 Corregido: Detecta automáticamente si el payload incluye un archivo (FormData)
export const createMenuItemRequest = async (payload) => {
  const isFormData = payload instanceof FormData;
  
  return axiosInstance.post("/menu", payload, {
    headers: {
      "Content-Type": isFormData ? "multipart/form-data" : "application/json",
    },
  });
};

export const updateMenuItemRequest = async (id, payload) => {
  const isFormData = payload instanceof FormData;

  return axiosInstance.put(`/menu/${id}`, payload, {
    headers: {
      "Content-Type": isFormData ? "multipart/form-data" : "application/json",
    },
  });
};

export const deleteMenuItemRequest = async (id) => 
  axiosInstance.delete(`/menu/${id}`);