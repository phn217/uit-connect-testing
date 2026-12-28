// Chức năng 3: Gửi yêu cầu kết nối. Unit test: kiểm tra dữ liệu của biểu mẫu.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConnectionSchema } from '@/lib/validation/schemas'

const ID = '11111111-1111-4111-8111-111111111111'
const errors = (input: object) => {
  const result = createConnectionSchema.safeParse({ ttlDays: 7, ...input })
  return result.success ? [] : result.error.issues.map((i) => i.message)
}

test('TC-07 Biểu mẫu gửi kết nối thiếu thông tin (bảng quyết định)', () => {
  assert.deepEqual(errors({ applicantType: 'individual' }).includes('Hãy chọn bài toán hoặc sản phẩm'), true)
  assert.deepEqual(errors({ problemId: ID, applicantType: 'team' }), ['Hãy chọn nhóm'])
  assert.deepEqual(errors({ problemId: ID, applicantType: 'team', teamId: ID }), [])
  assert.deepEqual(errors({ problemId: ID, applicantType: 'individual' }), [])
})

test('TC-08 Thư ngỏ gửi nhóm 9, 10, 3000, 3001 ký tự (giá trị biên)', () => {
  const letter = (length: number) => errors({ itemId: ID, message: 'a'.repeat(length) })
  assert.deepEqual(letter(9), ['Thư ngỏ gửi nhóm cần tối thiểu 10 ký tự'])
  assert.deepEqual(letter(10), [])
  assert.deepEqual(letter(3000), [])
  assert.deepEqual(letter(3001), ['Thư ngỏ tối đa 3000 ký tự'])
})
