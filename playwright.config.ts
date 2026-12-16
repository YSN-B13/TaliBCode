import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const defaultBaseURL = `http://127.0.0.1:${port}`;
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;

// The production server used by the browser tests refuses credential writes
// unless TALIB_CREDENTIAL_KEY is configured. This deterministic fixture key is
// test-only and never used outside the local Playwright server.
const testServerEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
);
testServerEnv.TALIB_CREDENTIAL_KEY = Buffer.alloc(32, 5).toString("base64");

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: externalBaseURL ?? defaultBaseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${port}`,
        url: defaultBaseURL,
        reuseExistingServer: false,
        timeout: 180_000,
        env: testServerEnv,
        stdout: "ignore",
        stderr: "pipe",
      },
});
