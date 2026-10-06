import { defineConfig } from 'vite';

export default defineConfig({
  // WebGL 2 is the launch baseline (plan §3): plain `three`, no WebGPU alias.
  // A future WebGPU path is evaluated behind the renderer adapter, not here.
  resolve: { dedupe: ['three'] },
  // PORT lets a harness (the app's preview, a second checkout) assign a free
  // port; without one it is Vite's own 5173, as before. Read off globalThis
  // because this config is typechecked with the app's DOM lib, not node's.
  server: { host: true, port: Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PORT) || 5173 },
  // Relative, so the one build serves at a domain root (Cloudflare) and under
  // a host's own path (docs/systems/host-wavedash.md).
  base: './',
  build: {
    // Every browser that can run WebGL 2 + ES modules handles ES2022; lower
    // targets only cost bytes on the devices that can actually play.
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});
