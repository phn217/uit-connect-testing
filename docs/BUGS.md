# Danh sách lỗi

## BUG-01: Máy chủ vẫn cho mời người thứ 11 vào nhóm

| | |
|---|---|
| Mức độ | Trung bình |
| Phát hiện bởi | TC-13, `tests/integration/moi-thanh-vien.test.ts` |
| Trạng thái | Mở |

**Bước tái hiện**

1. Tạo một nhóm và thêm đủ 10 thành viên.
2. Trưởng nhóm gọi thẳng chức năng mời trên máy chủ (`teamMemberOp('invite')`), không đi qua giao diện, để mời người thứ 11.

Cách nhanh nhất: chạy `npm run test:integration` và xem TC-13.

**Kết quả mong đợi:** bị từ chối, không lưu lời mời, vì nhóm tối đa 10 thành viên (quy tắc U-50).

**Kết quả thực tế:** máy chủ trả về thành công và lưu thêm 1 lời mời.

**Nguyên nhân:** giới hạn 10 người chỉ được kiểm tra ở giao diện (`group-detail-modal.tsx`) và `src/api/groups.ts`. Database chưa có ràng buộc, ghi chú ở `src/lib/constants.ts` cũng nói vậy.

**Ảnh hưởng:** người dùng thường bấm trên web thì vẫn bị chặn. Người gửi thẳng yêu cầu, hoặc mở web từ trước khi nhóm đủ người, thì vượt được giới hạn.

**Hướng sửa:** thêm trigger trên bảng `TeamMember` để đếm thành viên và từ chối khi đã đủ 10. Sửa xong thì TC-13 phải xanh.

## Đã thử thêm những gì mà không thấy lỗi

- **Đăng ký, đăng nhập:** giá trị biên của mật khẩu và số điện thoại, email sai định dạng, chuyển hướng ra trang ngoài, tự khai hoặc tự sửa quyền thành quản trị viên, giảng viên.
- **Mời thành viên:** mời trùng, thành viên thường đi mời, giá trị biên của tên nhóm và mã tham gia.
- **Gửi kết nối:** gửi trùng, gửi thay nhóm khi không phải trưởng nhóm, thời hạn phản hồi ngoài khoảng cho phép, thiếu proposal.
