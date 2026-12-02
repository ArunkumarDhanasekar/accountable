import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

const testDbPath = path.join(os.tmpdir(), `accountable-e2e-${process.pid}.db`);

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    channel: 'chrome',
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'uv run uvicorn backend.main:app --host 127.0.0.1 --port 8001',
      cwd: '..',
      env: {
        ...process.env,
        ACCOUNTABLE_DB_PATH: testDbPath,
      },
      url: 'http://127.0.0.1:8001/api/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'npm --workspace=frontend run dev -- --host 127.0.0.1 --port 5174',
      cwd: '..',
      env: {
        ...process.env,
        VITE_API_TARGET: 'http://127.0.0.1:8001',
      },
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
