import { defineConfig } from 'vitest/config';

// The tests exercise the headless simulation only (src/sim + src/config).
// Nothing under test imports three, so the default node environment is right.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
