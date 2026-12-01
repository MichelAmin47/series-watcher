import { defineConfig, devices } from '@playwright/test'

/**
 * Browser tests against the production build in `dist/` (run `npm run build`
 * first), served by `vite preview`. Supabase is fully mocked, see
 * e2e/mock-backend.ts: nothing reaches the hosted project.
 */
const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/series-watcher/`,
    // The service worker would cache the app shell between tests.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 420, height: 900 },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/series-watcher/`,
    reuseExistingServer: !process.env.CI,
  },
})
