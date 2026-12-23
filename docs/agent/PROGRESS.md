# Bàn giao AGV LCBT

## Hiện tại

Ứng dụng 800 × 600 ở [lcbt_app](../../lcbt_app/README.md). Sau git pull
mở lại LCBT AGV để nạp mã mới. Monitor localhost chỉ đọc.
Tám thư mục ROS 2 còn trống. Protocol V2 và Nav2 trên xe vẫn là kế hoạch.

## Đã làm

- web/ tách CSS, JS theo màn hình, logo và lưới 3D. HTML cũ chuyển tới
  bản xem thử. scripts/agv_monitor.py gọi server.py. system_info.py đọc Linux.
  ros_monitor.py nghe ROS, để luồng HTTP quản lý tín hiệu dừng.
- desktop/install.py cài biểu tượng. open_app.py khởi động lại dịch vụ
  systemd user tạm và mở localhost. run_server.sh nạp Jazzy nếu có.
- Mở trực tiếp web/index.html để mô phỏng. Tốc độ bánh, hiệu chuẩn, kiểm tra
  chân, encoder và mức tải Pi là mẫu. Dòng vào 5 V cần phép đo ngoài.
- Pin 18650 4S4P đã xác nhận. Mốc 12,0–16,8 V minh họa. Lệnh v đọc A1,
  cầu 30 kΩ / 10 kΩ có tụ 104, nhân 4. A2–A5 chỉ đi dây. Bản gốc STEP,
  URDF và STL trong file_3D/. Chưa gửi lựa chọn Nav2.

## Kiểm chứng

14 unittest, cú pháp JS và shell, desktop-file-validate với HOME tạm,
check_repository_docs.py và git diff --check đạt. Chromium 800 × 600 thử
mẫu và localhost, 5 tab, kéo hai mô hình và bánh quay mẫu. Đã thử bật,
restart, dừng dịch vụ trên laptop với Jazzy cục bộ và chạy lệnh cũ thiếu ROS.
Trước đó đã thử monitor với Jazzy và biên dịch Mega. Chưa nạp firmware.

## Còn mở và bước tiếp

- Sau khi push và pull, chạy python3 lcbt_app/desktop/install.py trên Pi
  bằng tài khoản Desktop. Chưa thử trực tiếp biểu tượng và cảm ứng trên Pi.
- Khi nối xe thật cần IP, ADC từ agv_base, kiểm tra PMIC và nguồn đo dòng.
  Hiệu chuẩn ADC_REF_V, encoder và đường cong pin theo [quy ước](DATA_POLICY.md).
- Ba hook Codex [chờ duyệt](README.md) tại lần kiểm tra gần nhất.
