# Bàn giao AGV LCBT

## Hiện tại

Đã cài và mở LCBT AGV trên Desktop Pi 5, Ubuntu 24.04, 800 × 600.
[Ứng dụng](../../lcbt_app/README.md) chỉ đọc localhost. ROS 2 Jazzy đang
nghe, chưa nhận scan, IMU, joint_states hoặc map. Tám thư mục ROS 2 trống. Protocol V2
và Nav2 trên xe vẫn là kế hoạch.

## Đã làm

- desktop/install.py tạo biểu tượng. open_app.py khởi động lại dịch vụ
  systemd user qua run_server.sh, mở /#system bằng Chromium, WebKit trên
  Pi này hoặc trình duyệt mặc định. scripts/agv_monitor.py vẫn chạy được.
- system_info.py → /state → system.js hiển thị máy, IPv4, CPU, RAM, quạt,
  ROM (/), Wi-Fi, Ethernet, Bluetooth, ROS và USB. USB theo mã chip, chưa xác minh phản hồi thiết bị.
- Thanh trên dùng location.origin và tên GVHD. Đã bỏ HC-05 khỏi app và
  bảng chân, bỏ Adaptive Hybrid. wheels() đọc /joint_states theo URDF,
  sensorDetails() hiện hai bánh, chưa có nguồn đếm xung thô.
- web/index.html mở trực tiếp để mô phỏng. Mức tải, dòng 5 V, encoder và
  kiểm tra chân là mẫu. Monitor nhập tay ADC. Pin 18650 4S4P đã xác nhận,
  mốc 12,0–16,8 V minh họa. Sketch PWM–RPM đang sửa đọc A1,
  cầu 30 kΩ / 10 kΩ có tụ 104, nhân 4. A2–A5 chỉ đi dây.
- STEP, URDF và STL gốc trong file_3D/. Chưa gửi lựa chọn Nav2.

## Kiểm chứng

Đã rebase hai commit firmware lên d927fe8, range-diff khớp. Chưa push.
Nhánh dự phòng backup/main-638c266 giữ lịch sử cũ.

19 unittest đạt. Trên Pi đã kiểm tra desktop-file-validate, gio launch,
mở lại, AT-SPI qua 5 tab WebKit, đối chiếu IP và hai cổng USB với Linux.
WebKit 800 × 600 thử 4 thẻ cảm biến, 5 phương pháp và thanh trên.
Đã đối chiếu Wi-Fi, Bluetooth và lưu trữ trên Pi. Chưa nạp firmware.

## Còn mở và bước tiếp

- Thử chạm trực tiếp trên Pi. Kiểm tra topic và TF khi driver hoạt động.
- Cần ADC từ agv_base, kiểm tra PMIC và nguồn đo dòng ngoài.
  Hiệu chuẩn ADC_REF_V, encoder và đường cong pin theo [quy ước](DATA_POLICY.md).
- Ba hook Codex [chờ duyệt](README.md) tại lần kiểm tra gần nhất.
