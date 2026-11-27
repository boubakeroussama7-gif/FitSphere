import { api, qs } from "./api.js";

export const subscriptionService = {
  mine: () => api.get("/subscriptions/my"),
  list: (filters) => api.get(`/subscriptions${qs(filters)}`),
  get: (id) => api.get(`/subscriptions/${id}`),
  renew: (data) => api.post("/subscriptions", data),
  cancel: (id) => api.put(`/subscriptions/${id}/cancel`),
};
