# Bàn giao AGV LCBT

## Hiện tại

LCBT AGV trên Pi 5, Ubuntu 24.04, 800 × 600.
[Ứng dụng](../../lcbt_app/README.md) chỉ đọc localhost. Jazzy đang nghe, chưa nhận
scan, IMU, joint_states, odom hoặc map. 8 thư mục ROS trống. Protocol V2 và Nav2 chưa chạy.

## Đã làm

- app.js gọi pollManual() một lần cho mọi tab, giữ màn hình Thủ công.
  manual.py → /manual/events → modes.js, dự phòng /manual. Báo mất Pi
  sau 2 s. Phân biệt PWM dự kiến, ghi USB và tốc độ ROS. Chưa có Tự động.

- [GameSir](../../firmware/mega_v2_control/README.md) đọc joydev bằng
  gamesir.py, mặc định chỉ xem. Sketch riêng nhận USB, giữ L1, LY/RX.
  Im lặng 750 ms khóa Pi, watchdog Mega 200 ms.

- open_app.py mở localhost /#system bằng WebKit trên Pi.
- system_info.py → /state → system.js hiển thị tài nguyên, mạng và USB.
- wheels() đọc /joint_states theo URDF, chưa có xung thô.
- web/index.html mở trực tiếp để mô phỏng. Mức tải, dòng 5 V, encoder và
  kiểm tra chân là mẫu. Monitor nhập tay ADC. Pin 18650 4S4P đã xác nhận,
  mốc 12,0–16,8 V minh họa. A1 dùng cầu 30 kΩ / 10 kΩ có tụ 104, nhân 4. A2–A5 chỉ đi dây.
- STEP, URDF và STL gốc trong file_3D/. Chưa gửi lựa chọn Nav2.

## Kiểm chứng

33 test repo đạt. WebKit 800 × 600 đổi 6 tab giữ 1 SSE thật. Giả lập xác nhận refreshGrid()
nền, /scan, tốc độ chung /odom và góc bánh /joint_states. Bản mẫu 0 SSE.

js0 có 8 trục, 13 nút. 5 test, biên dịch Mega và serial ảo đạt.
Joydev giả mỗi 5 ms, trễ trung vị 21 ms, p95 40 ms ở lần đo trước.
Đã đọc tay cầm thật, thử trễ, mất Pi và ngắt tay cầm giả lập.
Đo tại /tmp/lcbt-manual.p7pn1r3u/tabs.py.

Chưa đo SSH, Bluetooth hay động cơ. Chưa nạp hoặc gửi lệnh lên xe.

## Còn mở và bước tiếp

- Đối chiếu nút trước khi thử có kê bánh.
- Thử chạm trực tiếp trên Pi. Kiểm tra topic và TF khi driver hoạt động.
- Cần ADC từ agv_base, kiểm tra PMIC và nguồn đo dòng ngoài.
  Hiệu chuẩn ADC_REF_V, encoder và đường cong pin theo [quy ước](DATA_POLICY.md).
- Ba hook Codex [chờ duyệt](README.md) tại lần kiểm tra gần nhất.
