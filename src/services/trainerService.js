import { api, qs } from "./api.js";

export const trainerService = {
  list: ({ all } = {}) => api.get(`/trainers${qs({ all: all ? "true" : "" })}`),
  get: (id) => api.get(`/trainers/${id}`),
  create: (data) => api.post("/trainers", data),
  update: (id, data) => api.put(`/trainers/${id}`, data),
  setActive: (id, isActive) => api.put(`/trainers/${id}/status`, { isActive }),
  deactivate: (id) => api.delete(`/trainers/${id}`),
};
