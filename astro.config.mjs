import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { AstroPWAIntegration as AstroPWA } from "@vite-pwa/astro";

// https://astro.build/config
const supabase = "https://fnvdkuhmdkwsnukwbshs.supabase.co";
/** Hash de un script en línea, para permitirlo en la CSP. */
// El navegador lee los saltos de Windows como \n: el hash se calcula igual.
const hash = (path) => `sha256-${createHash("sha256").update(readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n")).digest("base64")}`;

export default defineConfig({
  site: "https://gaviko.pages.dev",
  // Política de seguridad: Astro añade los hashes de sus scripts y estilos.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        `connect-src 'self' https://rates.dolarvzla.com ${supabase} ${supabase.replace("https", "wss")}`,
        "manifest-src 'self'",
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: { hashes: [hash("./src/boot.js"), hash("./src/nav.js")] },
    },
  },
  build: { inlineStylesheets: "always" },
  integrations: [
    react(),
    AstroPWA({
      registerType: "autoUpdate",
      includeManifestIcons: false,
      manifest: {
        name: "Gaviko - Siempre Juntos",
        short_name: "Gaviko",
        lang: "es",
        start_url: "/?source=pwa",
        scope: "/",
        display: "standalone",
        theme_color: "#f9a8d4",
        background_color: "#fdf6f9",
        categories: ["lifestyle", "utilities"],
        icons: [
          { src: "/icons/web-app-manifest-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/web-app-manifest-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/web-app-manifest-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,ico,webp,woff2}", "icons/*.png"],
        globIgnores: ["**/inter-{cyrillic,greek,vietnamese}*"],
        navigateFallback: null,
        ignoreURLParametersMatching: [/^source$/, /^utm_/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === "https://rates.dolarvzla.com",
            handler: "NetworkFirst",
            options: {
              cacheName: "tasas",
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { target: "safari16" },
  },
});
