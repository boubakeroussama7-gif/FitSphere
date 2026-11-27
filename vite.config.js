import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Local development: the React app runs on :3000 and proxies /api to the
// local API server (scripts/dev-server.js) on :8080. In production on Vercel
// both are served from the same origin, so no proxy and no CORS are needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      "/api": {
        target: process.env.API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
