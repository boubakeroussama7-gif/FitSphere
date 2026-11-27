import { api, qs } from "./api.js";

export const userService = {
  // Member self-service
  getProfile: () => api.get("/users/me"),
  updateProfile: (data) => api.put("/users/me", data),
  changePassword: (currentPassword, newPassword) =>
    api.put("/users/me/password", { currentPassword, newPassword }),

  // Administration
  list: (filters) => api.get(`/users${qs(filters)}`),
  get: (id) => api.get(`/users/${id}`),
  createMember: (data) => api.post("/users", data),
  update: (id, data) => api.put(`/users/${id}`, data),
  setStatus: (id, accountStatus) => api.put(`/users/${id}/status`, { accountStatus }),
  deactivate: (id) => api.delete(`/users/${id}`),
};
