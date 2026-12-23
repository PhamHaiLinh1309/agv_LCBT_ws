# Làm việc trong agv_LCBT_ws

## Bắt đầu hoặc tiếp tục

- Đọc [bàn giao](docs/agent/PROGRESS.md) nếu chưa có trong ngữ cảnh. Chạy
  `git status --short --branch` và xem diff liên quan, kể cả phần staged.
  Giữ nguyên việc người dùng đang sửa. Yêu cầu mới nhất quyết định phạm vi.
- Chỉ mở tài liệu cần cho việc đang làm. Tra [bản đồ](docs/agent/REPO_MAP.md)
  để tìm mã, [lệnh](docs/agent/COMMANDS.md) để kiểm tra, [quy ước dữ liệu](docs/agent/DATA_POLICY.md)
  để xử lý đo đạc, chân nối hoặc dữ liệu mẫu.
- Kiểm tra mã đích, nơi gọi, cấu hình và test liên quan. Nếu đổi giao diện,
  lần theo cả bên gửi và bên nhận. Mở rộng khi có mâu thuẫn. Tránh nạp cả
  repo, HTML, log, build hoặc lịch sử vào cuộc trò chuyện.
- Phân biệt thiết kế ROS 2 với phần đã chạy được. Không tự nạp firmware,
  gửi lệnh tới robot hay suy đoán chân ADC khi chưa xác nhận.

## Tự cập nhật khi làm việc

1. Sau mỗi mốc có kết quả, đổi hướng, gặp vướng mắc hoặc sắp chuyển phiên,
   tự sửa `docs/agent/PROGRESS.md` ngay. Với việc dài, ghi cả phần đang dở.
   Trước khi kết thúc lượt có thay đổi, đối chiếu lần cuối với diff và test.
2. Viết lại trạng thái hiện tại bằng tiếng Việt, giữ việc còn mở từ phiên trước.
   Ghi file/hàm, quyết định, kiểm tra thực tế, phần chưa kiểm chứng và bước
   có thể làm ngay. Giữ các đề mục và tối đa 2.000 ký tự. Không nối nhật ký,
   lưu hội thoại hoặc đổi ngày cho lượt chỉ đọc không có kết quả mới.
3. Đồng bộ hướng dẫn bị ảnh hưởng trong cùng lần sửa. Cập nhật README khi
   đổi cách dùng, bản đồ khi đổi cấu trúc, lệnh khi đổi cách chạy và tài liệu
   phần cứng khi đã xác nhận thay đổi. Chỉ sửa quy tắc này khi quy trình đổi.
4. Chạy test đúng phạm vi, `python3 scripts/check_repository_docs.py` và
   `git diff --check`. Báo kết quả và giới hạn. Nếu không được phép ghi,
   bàn giao ngắn trong câu trả lời. Không tự commit hoặc push.
