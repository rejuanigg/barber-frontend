import { defineConfig, devices } from '@playwright/test'

// Requiere el backend en http://localhost:8000 (php artisan serve + reverb) con la base migrada.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173', ...devices['Pixel 5'] },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
})
