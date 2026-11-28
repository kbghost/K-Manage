/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { "/api": { target: process.env.VITE_API_TARGET ?? "http://localhost:4000", changeOrigin: false } } },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("recharts") || id.includes("d3-")) return "charts-vendor";
          if (id.includes("motion") || id.includes("framer-motion")) return "motion-vendor";
          if (id.includes("react-icons")) return "icons-vendor";
          if (id.includes("@tanstack/react-query")) return "query-vendor";
          if (id.includes("react-dom") || id.includes("react-router") || /[\\/]react[\\/]/.test(id)) return "react-vendor";
        },
      },
    },
  },
  test: { environment: "jsdom", globals: true, testTimeout: 15000, setupFiles: ["./tests/setup.ts"], css: false, include: ["tests/**/*.test.{ts,tsx}"], exclude: ["e2e/**", "node_modules/**"] },
});
