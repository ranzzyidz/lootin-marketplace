import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/@firebase/firestore")) return "firestore";
          if (id.includes("/@firebase/") || id.includes("/firebase/"))
            return "firebase";
          if (id.includes("node_modules")) return "vendor";
        },
      },
    },
  },
});
