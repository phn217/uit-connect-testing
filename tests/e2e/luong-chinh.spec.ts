// E2E: hai luồng người dùng quan trọng nhất, chạy qua trình duyệt thật.
import { expect, test } from '@playwright/test'

// Dữ liệu mẫu có hạn nộp cố định, nên giữ đồng hồ ở một ngày để hôm nào chạy cũng ra cùng kết quả.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T09:00:00+07:00'))
})

test('TC-17 Đăng nhập: sai mật khẩu thì báo lỗi, đúng thì quay lại đúng trang đang mở dở', async ({ page }) => {
  await page.goto('/connections')
  await expect(page).toHaveURL(/\/login\?next=%2Fconnections$/)

  await page.getByLabel('Email').fill('24521981@gm.uit.edu.vn')
  await page.getByLabel(/^Mật khẩu/).fill('sai-mat-khau')
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)

  await page.getByLabel(/^Mật khẩu/).fill('12345678')
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(/\/connections$/)
  await expect(page.getByRole('heading', { name: 'Tiến trình kết nối', level: 1 })).toBeVisible()
})

test('TC-18 Sinh viên mới đăng ký rồi gửi yêu cầu kết nối tới một bài toán', async ({ page }) => {
  // Đăng ký: xong thì tự đăng nhập và vào trang Bài toán
  await page.goto('/register/student')
  await page.getByLabel(/^Họ và tên/).fill('Trần Thử Nghiệm')
  await page.getByLabel(/^Email/).fill('24529999@gm.uit.edu.vn')
  await page.getByLabel(/^Ngành/).click()
  await page.getByRole('option', { name: 'Khoa học Máy tính', exact: true }).click()
  await page.getByLabel(/^Mật khẩu/).fill('12345678')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click()
  await expect(page).toHaveURL(/\/problems$/)

  // Gửi kết nối cá nhân
  await page.goto('/problems/p-siem')
  await page.getByRole('button', { name: 'Tạo kết nối bài toán' }).click()
  const form = page.getByRole('dialog', { name: 'Tạo kết nối bài toán' })
  const send = form.getByRole('button', { name: 'Tạo yêu cầu kết nối' })

  // Thiếu proposal và mô tả thì bị chặn
  await send.click()
  await expect(form.getByText('Hãy đính kèm hồ sơ proposal.')).toBeVisible()

  await form.locator('input[type=file]').setInputFiles({
    name: 'proposal.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 proposal thu'),
  })
  await form.locator('#connect-idea').fill('Đề xuất hệ thống giám sát nhật ký mạng và cảnh báo bất thường.')
  await send.click()
  await expect(page.getByText('Tạo kết nối thành công.')).toBeVisible()

  // Nút gửi đổi thành nút theo dõi, và yêu cầu nằm trong Tiến trình kết nối
  await expect(page.getByRole('link', { name: 'Xem tiến trình kết nối' })).toBeVisible()
  await page.goto('/connections')
  await expect(page.getByText('Xây dựng hệ thống giám sát an toàn mạng thời gian thực').first()).toBeVisible()
})
