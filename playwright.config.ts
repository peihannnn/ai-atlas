import { defineConfig } from '@playwright/test'

// Its own port, so a preview you have open is never tested by mistake or stopped.
const PORT = 4190
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  // Always the built site, in a folder of its own. The lock only guards against a second server on the same files.
  webServer: { command: `npx vite build --outDir node_modules/.e2e --logLevel error && npx vite preview --bypass-lock --outDir node_modules/.e2e --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true } },
  ],
})
