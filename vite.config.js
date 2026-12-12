import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        /**
         * Split the heavy vendor libs into cacheable chunks:
         *  - firebase     (~largest, rarely changes)
         *  - react vendor (react/react-dom/router)
         *  - animation    (framer-motion)
         */
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@firebase/firestore") || id.includes("firestore")) return "firebase-firestore";
            if (id.includes("@firebase/auth") || id.includes("firebase/auth")) return "firebase-auth";
            if (id.includes("firebase") || id.includes("@firebase")) return "firebase-core";
            if (id.includes("framer-motion")) return "animation";
            if (id.includes("/react") || id.includes("react-dom") || id.includes("react-router")
              || id.includes("scheduler") || id.includes("prop-types")) return "react-vendor";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
});
