// cache-bust: build-202612040834
import { defineConfig, splitVendorChunkPlugin } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react(), splitVendorChunkPlugin()],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:8000" } },
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes("plotly")) return "plotly";
          if (id.includes("react-router")) return "router";
          if (id.includes("node_modules")) return "vendor";
        },
      },
    },
  },
});

