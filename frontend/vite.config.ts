/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => ({
  // `npm run dev:phone` serves HTTPS on your network: phone cameras require it
  plugins: [
    react(),
    tailwindcss(),
    mode === "phone" && basicSsl(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "BridgeAI",
        short_name: "BridgeAI",
        description: "Understand complex documents in plain language.",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#0F2942",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Only the app itself is stored, never anything from /api
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallbackDenylist: [/^\/api/],
      },
    }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    // The browser calls /api on the same origin; Vite forwards it to the backend
    proxy: { "/api": "http://localhost:8000" },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
}));
