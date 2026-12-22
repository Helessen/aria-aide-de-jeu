import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Build en un seul fichier dist/index.html (JS + CSS intégrés) :
// il s'ouvre aussi par double-clic, sans serveur, comme avant.
// Les images (carte, plans) restent à côté, dans dist/.
export default defineConfig({
  base: "./",
  plugins: [viteSingleFile()],
  build: { outDir: "dist", chunkSizeWarningLimit: 2000 },
  server: { proxy: { "/ws": { target: "ws://localhost:3000", ws: true }, "/api": "http://localhost:3000" } },
});
