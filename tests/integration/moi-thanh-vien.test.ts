// Chức năng 2: Mời thành viên vào nhóm. Service của web + trigger, RLS trong PostgreSQL thật.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { addMember, connect, disconnect, invite, newStudent, newTeam, rows } from './db'

before(connect)
after(disconnect)

test('TC-11 Trưởng nhóm mời: thêm đúng 1 lời mời; mời lại thì báo trùng, không thêm dòng', async () => {
  const leader = await newStudent()
  const student = await newStudent()
  const team = await newTeam(leader)

  assert.equal((await invite(leader, team, student))?.ok, true)
  const first = await rows('TeamMember', { team_id: team, profile_id: student })
  assert.deepEqual(first.map((m) => m.membership_status), ['invited'])

  assert.equal((await invite(leader, team, student))?.error, 'Đã gửi lời mời, đang chờ sinh viên phản hồi')
  assert.equal((await rows('TeamMember', { team_id: team, profile_id: student })).length, 1)
})

test('TC-12 Thành viên thường mời thì bị từ chối, không có lời mời nào', async () => {
  const leader = await newStudent()
  const team = await newTeam(leader)
  const member = await addMember(leader, team)
  const student = await newStudent()

  assert.match((await invite(member, team, student))?.error ?? '', /trưởng nhóm/i)
  assert.equal((await rows('TeamMember', { team_id: team, profile_id: student })).length, 0)
})

// Test này ĐỎ vì lỗi của code (docs/BUGS.md, BUG-01), không phải lỗi của test. Không sửa test cho xanh.
test('TC-13 Nhóm đã đủ 10 người thì không mời thêm được người thứ 11', async () => {
  const leader = await newStudent()
  const team = await newTeam(leader)
  for (let i = 2; i <= 10; i++) await addMember(leader, team)
  assert.equal((await rows('TeamMember', { team_id: team, membership_status: 'active' })).length, 10)

  const eleventh = await newStudent()
  const result = await invite(leader, team, eleventh)
  const saved = await rows('TeamMember', { team_id: team, profile_id: eleventh })
  assert.ok(result?.error, `BUG-01: máy chủ vẫn nhận lời mời thứ 11 (số lời mời đã lưu: ${saved.length})`)
  assert.equal(saved.length, 0)
})
