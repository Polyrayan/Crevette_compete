import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // chemins relatifs : le site marche quel que soit le nom du dépôt GitHub
  plugins: [preact()],
  build: { target: 'es2022' },
  test: {
    include: ['tests/*.test.ts'],
    coverage: { include: ['src/engine/**', 'src/bots/**', 'src/content/**', 'src/net/room.ts'], thresholds: { lines: 85, functions: 85, branches: 75 } },
  },
});
