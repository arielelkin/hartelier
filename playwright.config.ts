import { defineConfig, devices } from '@playwright/test'
import { execFileSync } from 'node:child_process'

// Use the host's shared Chrome instead of downloading a browser per project.
const executablePath = process.env.PLAYWRIGHT_MCP_EXECUTABLE_PATH
  || execFileSync('mise', ['which', 'chrome'], { encoding: 'utf8' }).trim()

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173', ...devices['Desktop Chrome'], launchOptions: { executablePath } },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
})
