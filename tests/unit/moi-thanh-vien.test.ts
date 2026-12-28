// Chức năng 2: Mời thành viên vào nhóm. Unit test: kiểm tra dữ liệu nhập.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joinCodeSchema, teamSchema } from '@/lib/validation/schemas'

test('TC-05 Tên nhóm 1, 2, 100, 101 ký tự (giá trị biên)', () => {
  const valid = (length: number) => teamSchema.safeParse({ name: 'a'.repeat(length) }).success
  assert.deepEqual([1, 2, 100, 101].map(valid), [false, true, true, false])
  assert.equal(teamSchema.safeParse({ name: 'a' }).error?.issues[0].message, 'Tên nhóm từ 2 đến 100 ký tự')
})

test('TC-06 Mã tham gia nhóm: độ dài 5, 6, 40, 41 và ký tự lạ (giá trị biên)', () => {
  const valid = (code: string) => joinCodeSchema.safeParse({ code }).success
  assert.deepEqual([5, 6, 40, 41].map((n) => valid('A'.repeat(n))), [false, true, true, false])
  assert.equal(valid('UIT_3F9A'), false, 'không nhận dấu gạch dưới')
  assert.equal(joinCodeSchema.parse({ code: ' uit-3f9a1b2c ' }).code, 'UIT-3F9A1B2C', 'tự đổi thành chữ hoa')
})
