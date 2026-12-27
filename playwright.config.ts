import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, expect: { timeout: 20_000 }, // les tests passent par le vrai serveur PeerJS
  fullyParallel: true, workers: 2,
  use: { ...devices['Pixel 7'], channel: 'chrome', baseURL: 'http://localhost:4173', actionTimeout: 10_000 },
  webServer: { command: 'npx vite build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
});
