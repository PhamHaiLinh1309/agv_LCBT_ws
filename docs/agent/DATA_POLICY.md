# Dữ liệu và phần cứng

## Trước khi dùng số đo

- Đọc [bảng chân](../PhanCung.md) và [firmware](../../firmware/mega_v2/mega_v2.ino)
  cùng nhau. Ghi rõ phiên bản đã nạp và cách đo nếu có bằng chứng thực nghiệm.
  Tên `ttyUSB*` trong bảng chỉ phản ánh một lần gán cổng.
- A1 là kênh ADC duy nhất đang đọc. Cầu chia áp 30 kΩ / 10 kΩ có tụ 104
  song song với điện trở 10 kΩ. Hệ số quy đổi từ điện áp A1 sang nguồn là 4.
- Phân biệt ADC thô, điện áp chân và điện áp nguồn. Giá trị tham chiếu 5 V
  còn cần hiệu chuẩn. ADC đạt 1023 là chạm trần. A2–A5 chỉ có trong sơ đồ dây.

## Khi báo cáo kết quả

- [HTML](../../lcbt_app/web/index.html) mở trực tiếp dùng dữ liệu mẫu. Khi chạy qua
  [monitor](../../lcbt_app/server.py), kiểm tra trạng thái ROS, tuổi mẫu,
  frame và TF. Thiếu dữ liệu không có nghĩa giá trị đo bằng 0.
- Phân biệt kiểm tra cú pháp, mô phỏng và thử trên robot. Lưu điều kiện,
  lệnh, đơn vị, phiên bản và đường dẫn kết quả. Giữ nguyên dữ liệu gốc.
- Bàn giao chỉ cần kết luận và đường dẫn. Tránh chép log dài, thông tin riêng,
  token, khóa, nội dung cuộc trò chuyện hoặc tệp sinh bởi colcon vào Git.
