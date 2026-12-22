import { defineConfig } from '@playwright/test'

// Browser tests for the built site. Run with: npm run test:e2e (see e2e/room.e2e.ts for what they check).
const url = 'http://localhost:4173/avroomie/'

export default defineConfig({
  testDir: './e2e',
  // Not .test.ts or .spec.ts: Vitest would pick those up in `npm test`.
  testMatch: '**/*.e2e.ts',
  timeout: 90_000, // drawing 3D without a graphics card is slow
  reporter: 'list',
  use: {
    baseURL: url,
    browserName: 'chromium',
    viewport: { width: 1280, height: 900 },
    contextOptions: { reducedMotion: 'reduce' }, // skips the intro animation
    // Draw WebGL on the CPU (SwiftShader), so it works on machines without a graphics card.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: false, // never test an old build by accident
    timeout: 120_000,
  },
})
