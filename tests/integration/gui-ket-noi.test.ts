// Chức năng 3: Gửi yêu cầu kết nối. Service của web + trigger, RLS trong PostgreSQL thật.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { getConnectionTtlOptions } from '@/lib/queries/catalog'
import { createConnectionRequest } from '@/lib/services/connections'
import { createConnectionSchema } from '@/lib/validation/schemas'
import { addMember, as, connect, disconnect, newOpenProblem, newStudent, newTeam, rows } from './db'

before(connect)
after(disconnect)

async function send(student: string, input: Record<string, unknown>) {
  const { options } = await getConnectionTtlOptions(as(student))
  return createConnectionRequest(as(student), { id: student, role: 'student' },
    createConnectionSchema.parse({ ttlDays: 7, ...input }), options)
}

test('TC-14 Gửi yêu cầu: thêm đúng 1 yêu cầu đang chờ; gửi lại thì báo trùng, không thêm dòng', async () => {
  const [student, problemId] = [await newStudent(), await newOpenProblem()]

  const sent = await send(student, { problemId, applicantType: 'individual' })
  assert.equal(sent?.ok, true, sent?.error)
  const first = await rows('ConnectionRequest', { problem_id: problemId })
  assert.equal(first.length, 1)
  assert.equal(first[0].status, 'pending')
  assert.equal(first[0].applicant_id, student)

  const again = await send(student, { problemId, applicantType: 'individual' })
  assert.match(again?.error ?? '', /đang chờ phản hồi/)
  assert.equal((await rows('ConnectionRequest', { problem_id: problemId })).length, 1)
})

test('TC-15 Thành viên thường không được gửi thay nhóm', async () => {
  const [leader, problemId] = [await newStudent(), await newOpenProblem()]
  const teamId = await newTeam(leader)
  const member = await addMember(leader, teamId)

  assert.match((await send(member, { problemId, applicantType: 'team', teamId }))?.error ?? '', /trưởng nhóm/i)
  assert.equal((await rows('ConnectionRequest', { problem_id: problemId })).length, 0)
})

test('TC-16 Thời hạn phản hồi: 3 và 30 ngày được nhận, 2 và 31 ngày bị từ chối (giá trị biên)', async () => {
  for (const [ttlDays, accepted] of [[2, false], [3, true], [30, true], [31, false]] as const) {
    const [student, problemId] = [await newStudent(), await newOpenProblem()]
    const result = await send(student, { problemId, applicantType: 'individual', ttlDays })
    assert.equal(result?.ok ?? false, accepted, `${ttlDays} ngày: ${result?.error ?? 'được nhận'}`)
    if (!accepted) assert.equal(result?.error, 'Thời hạn phản hồi không hợp lệ')
    assert.equal((await rows('ConnectionRequest', { problem_id: problemId })).length, accepted ? 1 : 0)
  }
})
