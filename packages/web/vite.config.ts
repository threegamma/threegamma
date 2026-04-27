import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";
import mkcert from "vite-plugin-mkcert";

// https://vite.dev/config/
export default defineConfig({
  clearScreen: false,
  worker: {
    format: "es",
  },
  plugins: [
    ...(process.env.USE_HTTPS === "true"
      ? [
          mkcert({
            hosts: process.env.VITE_ALLOWED_HOSTS?.split(",") || ["localhost"],
          }),
        ]
      : []),
    tailwindcss(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Ensure single React instance across all packages (prevents "resolveDispatcher is null")
      react: path.resolve(__dirname, "node_modules/react"),
      "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
    },
  },
  optimizeDeps: {
    // Exclude workspace packages so changes are picked up immediately
    exclude: ["@fifth-door/loom", "@fifth-door/loom-renderer"],
    // But include pixi.js and dnd-kit to prevent extension duplication / React mismatch errors
    include: ["pixi.js", "gsap", "@dnd-kit/core"],
  },
  envDir: "../../", // Load .env from root directory
  define: {
    // Expose SENTRY_DSN to client code (Vite only auto-exposes VITE_-prefixed vars)
    "import.meta.env.SENTRY_DSN": JSON.stringify(process.env.SENTRY_DSN ?? ""),
  },
  server: {
    host: "0.0.0.0",
    port: parseInt(process.env.WEB_PORT || "5173"),
    cors: true,
    allowedHosts: true,
    watch: {
      usePolling: true,
      interval: 250,
    },
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.VITE_API_PORT || "4444"}`,
        changeOrigin: true,
      },
      "/rpc": {
        target: `http://localhost:${process.env.VITE_API_PORT || "4444"}`,
        changeOrigin: true,
      },
    },
  },
});
