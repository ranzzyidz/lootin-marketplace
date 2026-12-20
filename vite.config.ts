import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: "firestore",
              test: /@?firebase[\\/]firestore/,
              priority: 30,
            },
            { name: "firebase", test: /@?firebase[\\/]/, priority: 20 },
            {
              name: "react",
              test: /[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 15,
            },
            {
              name: "vendor",
              test: /node_modules|preload-helper/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
