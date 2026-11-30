import axiosInstance from "./axiosInstance";

export const loginRequest = async (credentials) => {
  return await axiosInstance.post("/auth/login", credentials);
};

export const registerRequest = async (userData) => {
  return await axiosInstance.post("/auth/register", userData);
};

export const getMeRequest = async () => {
  return await axiosInstance.get("/auth/me");
};

export const logoutRequest = async () => {
  return await axiosInstance.post("/auth/logout");
};

export const getUsersRequest = async () => {
  return await axiosInstance.get("/users");
};