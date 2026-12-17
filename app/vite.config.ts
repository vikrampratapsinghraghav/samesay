import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => {
  const apiUrl = loadEnv(mode, process.cwd(), "VITE_").VITE_API_URL;
  return {
    plugins: [react()],
    // Dev only: the browser calls /api same-origin and this forwards it to the backend,
    // which allows no http:// origins (src/api/env.ts). Builds call VITE_API_URL directly.
    server: apiUrl ? { proxy: { "/api": { target: apiUrl, changeOrigin: true } } } : {},
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
    },
  };
});
