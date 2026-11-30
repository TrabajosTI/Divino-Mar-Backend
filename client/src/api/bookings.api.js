import axiosInstance from "./axiosInstance";

export const getBookingsRequest = async (params = {}) => 
  axiosInstance.get("/bookings", { params });

export const createBookingRequest = async (bookingData) => 
  axiosInstance.post("/bookings", bookingData);

export const updateBookingStatusRequest = async (id, status) => 
  axiosInstance.patch(`/bookings/${id}`, { status });

export const verifyBookingQRRequest = async (bookingId) => 
  axiosInstance.patch(`/bookings/verify/${bookingId}`);