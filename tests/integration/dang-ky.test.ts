// Chức năng 1: Đăng ký. Đi qua trigger tạo hồ sơ và phân quyền trong PostgreSQL thật.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { as, connect, disconnect, newAccount, newStudent, rows, unique } from './db'

before(connect)
after(disconnect)

test('TC-09 Đăng ký bằng email trường: tạo đúng 1 hồ sơ sinh viên, tự lấy MSSV từ email', async () => {
  const mssv = `29${String(parseInt(unique(), 16) % 1_000_000).padStart(6, '0')}`
  const id = await newAccount(`${mssv}@gm.uit.edu.vn`, { full_name: 'Trần Thử', role: 'student' })

  const profiles = await rows('Profile', { id })
  assert.equal(profiles.length, 1)
  assert.equal(profiles[0].role, 'student')
  assert.equal(profiles[0].student_code, mssv)
})

test('TC-10 Không tự nâng quyền được: lúc đăng ký và lúc sửa hồ sơ', async () => {
  const cheater = await newAccount(`x-${unique()}@test.local`, { full_name: 'Tự xưng', role: 'admin' })
  assert.equal((await rows('Profile', { id: cheater }))[0].role, 'student', 'khai role admin lúc đăng ký vẫn là sinh viên')

  const student = await newStudent()
  const { error } = await as(student).from('Profile').update({ role: 'lecturer' }).eq('id', student)
  assert.ok(error, 'database phải từ chối')
  assert.equal((await rows('Profile', { id: student }))[0].role, 'student')
})
