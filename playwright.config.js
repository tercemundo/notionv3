import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  retries: 1,
  use: {
    baseURL: 'http://127.0.0.1:5181',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'cd backend && ./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8002',
      port: 8002,
      reuseExistingServer: true,
      timeout: 30000,
    },
    {
      command: 'cd frontend && npx vite --port 5181',
      port: 5181,
      reuseExistingServer: true,
      timeout: 30000,
    },
  ],
})
