import { defineConfig } from "vite";

// In dev, Meebit models are fetched through /meebits-cdn so the browser never
// depends on the MeebCo CDN sending CORS headers. For a production build, set
// VITE_MEEBITS_CDN to a URL that serves the same files with CORS allowed.
export default defineConfig({
  server: {
    proxy: {
      "/meebits-cdn": {
        target: "https://cdn.meebco.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/meebits-cdn/, "/meebco-site/glb"),
      },
    },
  },
});
