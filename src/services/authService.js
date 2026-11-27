import { api } from "./api.js";

export const authService = {
  login: (email, password) => api.post("/auth/login", { email, password }),
  me: (opts) => api.get("/auth/me", opts),
  logout: () => api.post("/auth/logout"),
};
