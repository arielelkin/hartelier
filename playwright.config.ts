import { defineConfig, devices } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

function installedPlaywrightBrowser() {
  if(process.env.CHROMIUM_EXECUTABLE)return process.env.CHROMIUM_EXECUTABLE
  const root=join(homedir(),'Library','Caches','ms-playwright')
  if(!existsSync(root))return undefined
  for(const revision of readdirSync(root).filter(name=>name.startsWith('chromium_headless_shell-')).sort().reverse()){
    const directory=join(root,revision)
    for(const bundle of readdirSync(directory).filter(name=>name.startsWith('chrome-headless-shell-'))){const executable=join(directory,bundle,'chrome-headless-shell');if(existsSync(executable))return executable}
  }
  return undefined
}

export default defineConfig({
  testDir: './tests/e2e',
  // CI uses the pinned browser; local runs reuse Playwright's own installed cache.
  use: { baseURL: 'http://127.0.0.1:4173', ...devices['Desktop Chrome'], launchOptions: installedPlaywrightBrowser() ? { executablePath: installedPlaywrightBrowser() } : undefined },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: true }
})
