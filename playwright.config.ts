import { defineConfig, devices } from '@playwright/test'

const PORT = 3217
const next = 'node node_modules/next/dist/bin/next'

// E2E chạy web ở chế độ dữ liệu mẫu: không cần Supabase, mỗi test mở trình duyệt với dữ liệu mới tinh.
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',
  timeout: 60_000,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `${next} build && ${next} start -H 127.0.0.1 -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: false,
    // để trống: không bao giờ nối nhầm vào Supabase thật dù máy có .env.local
    env: { NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' },
  },
})
