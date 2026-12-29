# Test plan rút gọn

Nhóm thực hiện (cùng làm, mỗi bạn tự nộp):

- Phan Thị Thùy Trang, 24521820
- Nguyễn Phi Nhung, 24521282
- Võ Kiều Oanh, 24521286

## 1. Phạm vi

| Chức năng | Vì sao chọn |
|---|---|
| Đăng ký và đăng nhập | Ai cũng phải đi qua; sai thì lộ quyền hoặc không ai vào được |
| Gửi yêu cầu kết nối | Luồng giá trị nhất của web, có nhiều quy tắc chống trùng và phân quyền |
| Mời thành viên vào nhóm | Rủi ro thấp hơn, nhưng quy tắc "tối đa 10 người" mới chỉ kiểm tra ở giao diện |

## 2. Rủi ro

Rủi ro = tần suất (1 đến 3) × thiệt hại (1 đến 3), lấy theo mục A.3 của [TESTCASES.md](TESTCASES.md).

| Chức năng | Tần suất | Thiệt hại | Rủi ro |
|---|:-:|:-:|:-:|
| Đăng nhập | 3 | 3 | **9** |
| Gửi yêu cầu kết nối | 3 | 3 | **9** |
| Đăng ký | 2 | 3 | **6** |
| Mời thành viên vào nhóm | 2 | 2 | **4** |

## 3. Chiến lược

| Chức năng | Unit | Integration | E2E | Vì sao |
|---|:-:|:-:|:-:|---|
| Đăng ký và đăng nhập | 4 | 2 | 1 | Quy tắc nhập liệu là logic thuần. Tạo hồ sơ và phân quyền nằm trong trigger của database |
| Gửi yêu cầu kết nối | 2 | 3 | 1 | Chống trùng và quyền trưởng nhóm do database quyết định. Luồng quan trọng nhất nên có E2E |
| Mời thành viên vào nhóm | 2 | 3 | 0 | Rủi ro thấp nhất nên không viết E2E |

Số unit bằng số integration, không nhiều hơn như tháp kiểm thử thường thấy, vì phần lớn quy tắc của web nằm trong database.

## 4. Ngoài phạm vi

- Gửi mã đăng nhập, email xác nhận, đăng nhập Google: do dịch vụ Supabase Auth xử lý, database tạm không có dịch vụ này.
- E2E nối với database thật: E2E chạy bằng dữ liệu mẫu, phần database đã có integration test.
- Duyệt bài, tìm kiếm, hiệu năng, giao diện trên điện thoại: chưa đủ thời gian.

## 5. Môi trường test

- **Công cụ:** `node:test` chạy qua `tsx` (unit, integration), Playwright (E2E).
- **Database test:** PostgreSQL 17 và PostgREST trong Docker, tạo mới mỗi lần chạy rồi xóa, không đụng database của dự án.
- **Lệnh chạy:** `npm test`.
