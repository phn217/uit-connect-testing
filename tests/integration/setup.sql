-- Chỉ chạy trong database tạm của integration test, KHÔNG chạy trên Supabase thật.

-- Tạo tài khoản như Supabase Auth làm: thêm một dòng vào auth.users, trigger của web tự tạo hồ sơ "Profile".
create function public.test_create_account(p_email text, p_meta jsonb) returns uuid
language sql security definer as $$
  insert into auth.users (email, raw_user_meta_data) values (p_email, p_meta) returning id
$$;
revoke all on function public.test_create_account(text, jsonb) from public, anon, authenticated;
grant execute on function public.test_create_account(text, jsonb) to service_role;

-- PostgREST đăng nhập bằng role này rồi đổi sang anon / authenticated / service_role theo JWT, giống Supabase.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit password 'authenticator';
  end if;
end $$;
grant anon, authenticated, service_role to authenticator;
