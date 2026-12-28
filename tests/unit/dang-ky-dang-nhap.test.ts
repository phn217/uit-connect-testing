// Chức năng 1: Đăng ký và đăng nhập. Unit test: logic thuần, không cần database hay mạng.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loginSchema, registerSchema } from '@/lib/validation/schemas'
import { safeInternalPath } from '@/lib/utils'

const form = {
  role: 'student',
  full_name: 'Nguyễn Văn Thử',
  email: '24520001@gm.uit.edu.vn',
  password: '12345678',
  major: 'Khoa học Máy tính',
  accepted_terms: true,
}
/** Câu lỗi của một ô; null = ô đó hợp lệ */
function errorOf(field: string, value: unknown) {
  const result = registerSchema.safeParse({ ...form, [field]: value })
  return result.success ? null : (result.error.issues.find((i) => i.path[0] === field)?.message ?? 'lỗi ở ô khác')
}

test('TC-01 Mật khẩu 7, 8, 72, 73 ký tự (giá trị biên)', () => {
  assert.equal(errorOf('password', 'a'.repeat(7)), 'Mật khẩu tối thiểu 8 ký tự')
  assert.equal(errorOf('password', 'a'.repeat(8)), null)
  assert.equal(errorOf('password', 'a'.repeat(72)), null)
  assert.equal(errorOf('password', 'a'.repeat(73)), 'Mật khẩu tối đa 72 ký tự')
})

test('TC-02 Email sai định dạng bị từ chối, email trường và email ngoài đều nhận (phân vùng tương đương)', () => {
  for (const bad of ['abc', 'a@b', 'a b@x.com', '']) assert.equal(errorOf('email', bad), 'Email không hợp lệ', bad)
  for (const good of ['24521975@gm.uit.edu.vn', 'Ten.Ho@gmail.com']) assert.equal(errorOf('email', good), null, good)
  assert.equal(loginSchema.safeParse({ email: 'sv.gm.uit.edu.vn', password: '12345678' }).success, false)
})

test('TC-03 Số điện thoại 7, 8, 20, 21 chữ số, bỏ trống (giá trị biên)', () => {
  const wrong = 'Số điện thoại 8-20 ký tự số'
  assert.equal(errorOf('phone', '1'.repeat(7)), wrong)
  assert.equal(errorOf('phone', '1'.repeat(8)), null)
  assert.equal(errorOf('phone', '1'.repeat(20)), null)
  assert.equal(errorOf('phone', '1'.repeat(21)), wrong)
  assert.equal(errorOf('phone', 'abc12345'), wrong)
  assert.equal(errorOf('phone', ''), null, 'không bắt buộc nhập')
})

test('TC-04 Sau khi đăng nhập không bị chuyển ra trang ngoài (bảng quyết định)', () => {
  assert.equal(safeInternalPath('/connections?open=1', '/problems'), '/connections?open=1')
  for (const next of [null, 'connections', 'https://evil.com', '//evil.com', '/\\evil.com'])
    assert.equal(safeInternalPath(next, '/problems'), '/problems', String(next))
})
