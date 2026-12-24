# Tìm đúng phần cần sửa

| Việc | Mở trước | Đối chiếu |
| --- | --- | --- |
| Chế độ thủ công | [manual.py](../../lcbt_app/manual.py) → `/manual/events` (SSE), dự phòng `/manual` → [modes.js](../../lcbt_app/web/js/modes.js) | Joydev Bluetooth, báo cáo ghi USB từ gamesir.py, tốc độ từ ROS 2 |
| GameSir Nova 2 Lite | [Bộ đọc và điều khiển thử](../../firmware/mega_v2_control/README.md) | gamesir.py → USB → mega_v2_control.ino |
| Dây, ADC, encoder, chiều động cơ | [Bảng chân](../PhanCung.md) | [Sketch Mega](../../firmware/mega_v2/mega_v2.ino) và [quy ước đo áp A1](DATA_POLICY.md) |
| Khảo sát PWM–RPM | `setup()`, `loop()`, `docDienAp()` trong sketch | USB 115200, lệnh thử có thể làm quay động cơ |
| Ứng dụng LCBT, cài biểu tượng | [Cách chạy và từng màn hình](../../lcbt_app/README.md) | [desktop](../../lcbt_app/desktop/), install.py → open_app.py → run_server.sh |
| Giao diện | [index.html](../../lcbt_app/web/index.html), [JS theo màn hình](../../lcbt_app/web/js/) | [CSS](../../lcbt_app/web/css/), app.js điều phối, tên *-demo.js chứa số mẫu |
| Trạng thái máy và cảm biến | [Máy chủ](../../lcbt_app/server.py), [Linux](../../lcbt_app/system_info.py), [ROS](../../lcbt_app/ros_monitor.py) | [monitor.js](../../lcbt_app/web/js/monitor.js) đọc `/state`, `/grid?`. [Lệnh cũ](../../scripts/agv_monitor.py) gọi server.main |
| Vận tốc Bản đồ, Xe 3D và Thủ công | `speedReadings()`, `updateSpeeds()` trong vehicle-3d.js | `/joint_states` và `/odom`. app.js giữ kết nối tay cầm khi đổi tab, monitor.js tải bản đồ nền qua `refreshGrid()` |
| Trạng thái bánh | `wheels()` trong ros_monitor.py, `sensorDetails()` trong hardware.js | `/joint_states`, tên khớp theo URDF, chưa có xung thô |
| Bản đồ và LiDAR | `scan()`, `grid()`, `scan_transform()` trong ros_monitor.py | `/scan`, `/map`, TF tại thời điểm quét và [RViz](../lcbt.rviz) |
| Mô hình xe 3D | [STEP](../../file_3D/Xe.step), [URDF](../../file_3D/vacuum_robot_gazebo/urdf/vacuum_robot.urdf) và [STL](../../file_3D/vacuum_robot_gazebo/models/vacuum_robot/meshes/) | Bản sao nguyên gốc từ `agv_nav2_research_ws_bao`. [vehicle-3d.js](../../lcbt_app/web/js/vehicle-3d.js) dùng lưới rút gọn riêng. |
| Quy trình agent | [Quy tắc](../../AGENTS.md) và [chỉ mục](README.md) | [Hook Codex](../../.codex/hooks.json), [xử lý hook](../../scripts/agent_context.py), [kiểm tra](../../scripts/check_repository_docs.py) |

## Thiết kế ROS 2

Các thư mục trong [src](../../src/) mới có `.gitkeep`. Xem trách nhiệm từng
package trong [README](../../README.md) khi bắt đầu triển khai.

- Lệnh vận tốc đi qua `agv_safety` rồi `agv_base`. Chỉ `agv_base` mở Serial
  của Mega. Nó phân phối dữ liệu thô cho `agv_imu` và `agv_power`.
- `agv_description` mô tả hình học. Trong `agv_localization`, EKF phụ trách
  `odom → base_link`. SLAM hoặc AMCL phụ trách `map → odom`.
- `agv_navigation` chứa cấu hình Nav2. `agv_bringup` điều phối khởi chạy.
  [udev](../../udev/) dành cho quy tắc đặt tên thiết bị sau khi xác minh.
