import { defineConfig } from 'vite';

export default defineConfig({
  // WebGL 2 is the launch baseline (plan §3): plain `three`, no WebGPU alias.
  // A future WebGPU path is evaluated behind the renderer adapter, not here.
  resolve: { dedupe: ['three'] },
  server: { host: true },
  build: {
    // Every browser that can run WebGL 2 + ES modules handles ES2022; lower
    // targets only cost bytes on the devices that can actually play.
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});
