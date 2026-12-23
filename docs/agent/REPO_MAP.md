# Tìm đúng phần cần sửa

| Việc | Mở trước | Đối chiếu |
| --- | --- | --- |
| Dây, ADC, encoder, chiều động cơ | [Bảng chân](../PhanCung.md) | [Sketch Mega](../../firmware/mega_v2/mega_v2.ino) và [quy ước đo áp A1](DATA_POLICY.md) |
| Lệnh USB, HC-05, BNO055 | `setup()`, `loop()`, `huongDan()` trong sketch | USB 115200, Serial2 9600. Đây là chương trình thử từng chức năng |
| Trạng thái máy và cảm biến | [Monitor](../../scripts/agv_monitor.py) tại `ports()`, `listen()`, `snapshot()` | [Giao diện](../agv-selector.html) tìm `data-monitor`, `/state`, `/grid?` |
| Bản đồ và LiDAR | `scan()`, `grid()`, `scan_transform()` trong monitor | `/scan`, `/map`, TF tại thời điểm quét và [RViz](../lcbt.rviz) |
| Mô hình xe 3D | [STEP](../../file_3D/Xe.step), [URDF](../../file_3D/vacuum_robot_gazebo/urdf/vacuum_robot.urdf) và [STL](../../file_3D/vacuum_robot_gazebo/models/vacuum_robot/meshes/) | Bản sao nguyên gốc từ `agv_nav2_research_ws_bao`. `modelPage()` trong HTML dùng lưới rút gọn riêng. |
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
