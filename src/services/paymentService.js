import { api, qs } from "./api.js";

// Payments are created inside member creation and subscription renewal;
// this service only reads the audit log.
export const paymentService = {
  list: (filters) => api.get(`/payments${qs(filters)}`),
  get: (id) => api.get(`/payments/${id}`),
  bySubscription: (subscriptionId) => api.get(`/payments/subscription/${subscriptionId}`),
};
