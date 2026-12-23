# Bàn giao AGV LCBT

## Hiện tại

[HTML](../agv-selector.html) 800 × 600 có trang Hệ thống mở rộng khi mở
trực tiếp. Monitor giữ giao diện số đo cũ. Tám thư mục ROS 2 còn trống.
Protocol V2 và Nav2 trên xe vẫn là kế hoạch.

## Đã làm

- piPage có Tổng quan, Nguồn điện, Mạng & ROS 2. piPreview chứa ba mức tải
  mẫu. Dòng 5 V minh họa đồng hồ ngoài, PMIC không thấy mọi tải USB và 5 V.
- headerData và powerPage dùng IP mẫu và ADC nhập tay. Pin 18650 4S4P
  đã xác nhận, mốc 12,0–16,8 V chỉ minh họa. Lệnh v đọc A1, mạch 30 kΩ /
  10 kΩ có tụ 104, nhân 4. A2–A5 chỉ đi dây. pinList để đối chiếu thủ công.
- modulePage lưu lựa chọn cục bộ. modelPage dùng lưới rút gọn nhúng sẵn.
  file_3D/ lưu Xe.step, URDF và ba STL gốc. Giữ URI package://vacuum_robot_gazebo.
  Logo UTC 46 px tại 800 × 600.

## Kiểm chứng

- Chromium 800 × 600 đã thử ba mức tải, chuyển tab, chạm IP, kiểm tra trang
  monitor với phản hồi giả lập. Không có số đo dòng thực từ Pi.
- Trước đó đã thử bản đồ, hai mô hình, ADC và monitor với Jazzy, so khớp
  năm tệp gốc, biên dịch Mega. Chưa nạp firmware hoặc đo trên xe.

## Còn mở và bước tiếp

- Thử cảm ứng trên Pi. Khi nối dữ liệu thật, cần IP, ADC từ agv_base,
  kiểm tra khả năng đọc PMIC và nguồn đo dòng ngoài. Đối chiếu đồng hồ,
  hiệu chuẩn ADC_REF_V và đường cong pin theo [quy ước đo](DATA_POLICY.md).
  Chưa gửi lựa chọn Nav2.
- Ba hook Codex [chờ duyệt](README.md) tại lần kiểm tra gần nhất.
