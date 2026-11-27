import { api, qs } from "./api.js";

export const planService = {
  list: ({ all } = {}) => api.get(`/plans${qs({ all: all ? "true" : "" })}`),
  get: (id) => api.get(`/plans/${id}`),
  create: (data) => api.post("/plans", data),
  update: (id, data) => api.put(`/plans/${id}`, data),
  setActive: (id, isActive) => api.put(`/plans/${id}/status`, { isActive }),
  deactivate: (id) => api.delete(`/plans/${id}`),
};
