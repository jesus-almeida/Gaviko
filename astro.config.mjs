// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { AstroPWAIntegration as AstroPWA } from "@vite-pwa/astro";

// https://astro.build/config
export default defineConfig({
  site: "https://gaviko.pages.dev",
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
