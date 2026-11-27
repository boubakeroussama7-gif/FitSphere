import { api, qs } from "./api.js";

export const classService = {
  list: (filters) => api.get(`/classes${qs(filters)}`),
  get: (id) => api.get(`/classes/${id}`),
  create: (data) => api.post("/classes", data),
  update: (id, data) => api.put(`/classes/${id}`, data),
  cancel: (id) => api.put(`/classes/${id}/cancel`),
  complete: (id) => api.put(`/classes/${id}/complete`),
};
