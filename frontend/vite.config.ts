/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** The built app may only load its own files and talk to its own API. */
function contentSecurityPolicy(apiUrl: string): Plugin {
  const connect = ["'self'", apiUrl && new URL(apiUrl).origin].filter(Boolean).join(" ");
  const policy = [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    // The build inlines the smallest font files as data: URLs
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `connect-src ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: policy },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  // `npm run dev:phone` serves HTTPS on your network: phone cameras require it
  plugins: [
    react(),
    tailwindcss(),
    mode === "phone" && basicSsl(),
    contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_API_BASE_URL ?? ""),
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
    include: ["src/**/*.test.{ts,tsx}"], // e2e/ belongs to Playwright
    setupFiles: ["./src/test/setup.ts"],
  },
}));
