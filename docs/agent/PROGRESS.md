# Bàn giao AGV LCBT

## Hiện tại

Firmware chỉ đọc điện áp nguồn tại A1. Robot đang ở giai đoạn thử phần cứng
và giám sát. Tám thư mục ROS 2 còn trống. Protocol V2 và Nav2 là kế hoạch.

## Đã làm

- Đồng bộ [sơ đồ](../PhanCung.md), README và `docADC()` theo mạch đã xác nhận.
  Nguồn qua 30 kΩ tới A1, 10 kΩ song song tụ 104 từ A1 xuống GND.
- Lệnh `v` in ADC, điện áp A1 và điện áp nguồn (×4), báo khi ADC chạm trần.
  A2–A5 chỉ giữ trong sơ đồ dây BTS7960.

## Kiểm chứng

Biên dịch thành công với Arduino CLI cho `arduino:avr:mega`. Chưa nạp firmware
hoặc đo thực tế.

## Còn mở và bước tiếp

- Khi thử trên robot, đối chiếu kết quả với đồng hồ và hiệu chuẩn `ADC_REF_V`.
  Xem [quy ước đo](DATA_POLICY.md).
- Ba hook Codex [chờ duyệt](README.md) tại lần kiểm tra gần nhất.
