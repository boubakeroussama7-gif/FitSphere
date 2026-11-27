import { api, qs } from "./api.js";

export const bookingService = {
  book: (classId) => api.post("/bookings", { classId }),
  mine: () => api.get("/bookings/my"),
  cancel: (id) => api.put(`/bookings/${id}/cancel`),
  list: (filters) => api.get(`/bookings${qs(filters)}`),
};
