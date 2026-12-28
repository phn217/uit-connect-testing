// Hàm dùng chung của integration test. Mỗi test TỰ TẠO tài khoản, nhóm, bài toán của mình,
// nên chạy riêng lẻ hay đổi thứ tự đều được.
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import type { DB } from '@/lib/db'
import { createTeam, respondTeamInvitation, teamMemberOp } from '@/lib/services/accounts'
import { createProblem, reviewPost } from '@/lib/services/posts'
import { problemSchema, reviewSchema, teamSchema } from '@/lib/validation/schemas'
import { FIELDS } from '@/constants/options'
import { addDaysISO, todayVN } from '@/lib/time'
import { IDS, signJwt, startProxy, stopProxy } from '../backend/harness'

let url = ''
export const connect = async () => void (url = await startProxy())
export const disconnect = stopProxy

const client = (claims: Record<string, unknown>) =>
  createClient(url, signJwt({ role: 'anon' }), { accessToken: async () => signJwt(claims) })

/** Kết nối database với quyền của một người dùng (RLS vẫn chặn như thật) */
export const as = (userId: string) => client({ sub: userId, role: 'authenticated', aud: 'authenticated' }) as unknown as DB

/** Đọc thẳng database, bỏ qua RLS: chỉ để chuẩn bị và kiểm tra dữ liệu */
const system = () => client({ role: 'service_role' })

export async function rows(table: string, where: Record<string, string>) {
  const { data, error } = await system().from(table).select('*').match(where)
  assert.equal(error, null, error?.message)
  return data as Record<string, unknown>[]
}

export const unique = () => crypto.randomUUID().slice(0, 8)

export async function newAccount(email: string, meta: Record<string, unknown>): Promise<string> {
  const { data, error } = await system().rpc('test_create_account', { p_email: email, p_meta: meta })
  assert.equal(error, null, error?.message)
  return data as string
}
export const newStudent = () =>
  newAccount(`sv-${unique()}@test.local`, { full_name: 'Sinh viên thử', role: 'student' })
export const newCompany = () =>
  newAccount(`dn-${unique()}@test.local`, { full_name: 'Đại diện thử', role: 'company', company_name: `Công ty ${unique()}` })

export async function newTeam(leader: string): Promise<string> {
  const team = await createTeam(as(leader), leader, teamSchema.parse({ name: `Nhóm ${unique()}` }))
  assert.ok(team?.ok, team?.error)
  return team!.id!
}

export const invite = (by: string, team: string, student: string) => teamMemberOp(as(by), by, 'invite', team, student)

export async function addMember(leader: string, team: string): Promise<string> {
  const student = await newStudent()
  const invited = await invite(leader, team, student)
  assert.ok(invited?.ok, invited?.error)
  const accepted = await respondTeamInvitation(as(student), student, team, true)
  assert.ok(accepted?.ok, accepted?.error)
  return student
}

/** Bài toán của một doanh nghiệp mới, đã được giảng viên duyệt nên đang mở nhận kết nối */
export async function newOpenProblem(): Promise<string> {
  const company = await newCompany()
  const problem = await createProblem(as(company), problemSchema.parse({
    title: `Bài toán thử ${unique()}`,
    summary: 'Bài toán dùng cho integration test.',
    description: 'Doanh nghiệp cần mô hình dự báo nhu cầu theo tuần để giảm tồn kho ở các cửa hàng.',
    collaboration_type: 'research_unfunded',
    deadline_on: addDaysISO(todayVN(), 30),
    deliverables: 'Mô hình dự báo',
    benefits: 'Giấy chứng nhận',
    tag_names: { fields: [FIELDS[0]], techs: ['Python'] },
  }))
  assert.ok(problem?.ok, problem?.error)
  const review = await reviewPost(as(IDS.L), reviewSchema.parse({ postId: problem!.id, decision: 'approve' }))
  assert.ok(review?.ok, review?.error)
  return problem!.id!
}
