# AGV LCBT

Workspace phát triển AGV dùng Raspberry Pi và Arduino Mega 2560.

## Trạng thái hiện tại

- [Firmware Mega](firmware/mega_v2/mega_v2.ino) dùng lệnh ký tự qua USB để
  thử phần cứng, có lệnh làm quay động cơ. Serial Protocol V2 vẫn là kế hoạch.
- [Ứng dụng LCBT AGV](lcbt_app/README.md) có bản xem thử và máy chủ
  localhost chỉ đọc. Có sẵn [cấu hình RViz](docs/lcbt.rviz).
- Tám thư mục trong `src/` và thư mục `udev/` đang giữ chỗ. Các trách nhiệm
  bên dưới mô tả thiết kế dự kiến. Chưa có package ROS 2 để build.
- Sketch khảo sát PWM–RPM đọc điện áp nguồn qua A1 trên Mega. Xem
  [sơ đồ cầu chia áp 30 kΩ / 10 kΩ và tụ 104](docs/PhanCung.md).

### Biểu tượng LCBT AGV trên Pi

Sau khi lấy repo về Pi, chạy một lần từ thư mục gốc bằng tài khoản Ubuntu Desktop.

```bash
python3 lcbt_app/desktop/install.py
```

Bấm **LCBT AGV** trên Desktop hoặc trong menu ứng dụng để mở
tab **Hệ thống** tại <http://127.0.0.1:8765/#system>. Sau khi push từ laptop, trên Pi chạy
`git pull --ff-only` rồi mở lại biểu tượng. Xem [hướng dẫn và vị trí từng file](lcbt_app/README.md).
Có thể chạy thủ công bằng `python3 scripts/agv_monitor.py`.

### Xem thử màn hình 800 × 600

Mở [lcbt_app/web/index.html](lcbt_app/web/index.html) bằng trình duyệt. Chạm vào biểu tượng pin để
nhập ADC A1. Mức pin 18650 4S4P được minh họa tuyến tính giữa 12,0 và 16,8 V.
Thanh trên hiển thị địa chỉ trang đang mở. Chạm địa chỉ để xem IP của Pi.
ADC A1 vẫn cần nhập tay.

- **Hệ thống** trong bản HTML mẫu cho chọn ba mức tải, xem tài nguyên Pi,
  mạng, ROS 2 và các nhánh nguồn. Dòng đầu vào 5 V minh họa phép đo bên ngoài.
  Monitor hiển thị CPU, RAM, quạt, lưu trữ, Wi-Fi, Ethernet, Bluetooth, ROS 2 và USB.
- **Phần cứng** mô phỏng lỗi chân và dữ liệu thô của LiDAR, IMU, hai encoder.
  Qua localhost, hai ô encoder hiển thị trạng thái khớp bánh từ `/joint_states`.
  Tab Chân Mega dùng để đánh dấu dây đã kiểm tra trong phiên.
- **Chế độ → Thủ công** xem tay cầm, PWM và phản hồi ROS 2. Localhost
  tiếp tục theo dõi khi đổi tab. Bản đồ, Xe 3D và Thủ công dùng chung vận
  tốc từ `/odom`. Ứng dụng chỉ đọc. **Tự động** chưa khả dụng.
- **Mô-đun** lưu lựa chọn planner và phương pháp xử lý đường trong trình
  duyệt. Giao diện chưa gửi cấu hình tới Nav2.
- **Xe 3D** hiển thị hai mô hình rút gọn từ `lcbt_app/web/assets/`. Bản sao
  [Xe.step](file_3D/Xe.step), [vacuum_robot.urdf](file_3D/vacuum_robot_gazebo/urdf/vacuum_robot.urdf)
  và [ba tệp STL](file_3D/vacuum_robot_gazebo/models/vacuum_robot/meshes/)
  nằm trong `file_3D/`. URDF giữ nguyên URI `package://vacuum_robot_gazebo`
  của repo nghiên cứu. Để xem URDF trong RViz2, cần nạp package tương ứng
  hoặc cấu hình lại đường dẫn mesh khi tích hợp vào `agv_description`.

## Tiếp tục công việc với agent

Đọc [bàn giao mới nhất](docs/agent/PROGRESS.md) để biết việc đã làm, kết quả
kiểm tra và bước tiếp theo. [AGENTS.md](AGENTS.md) hướng dẫn agent tự cập nhật
sau mỗi mốc. Xem [cách bật hook Codex và tra cứu theo việc](docs/agent/README.md).

## Cấu trúc thư mục

```text
agv_LCBT_ws/
├── .codex/
├── AGENTS.md
├── docs/
│   └── agent/
├── file_3D/
│   ├── Xe.step
│   └── vacuum_robot_gazebo/
├── firmware/
│   ├── mega_v2_control/
│   └── mega_v2/
├── lcbt_app/
│   ├── desktop/
│   ├── web/
│   ├── server.py
│   ├── system_info.py
│   └── ros_monitor.py
├── scripts/
├── tests/
├── src/
│   ├── agv_base/
│   ├── agv_bringup/
│   ├── agv_description/
│   ├── agv_imu/
│   ├── agv_localization/
│   ├── agv_navigation/
│   ├── agv_power/
│   └── agv_safety/
└── udev/
```

Sau khi chạy `colcon build`, ROS 2 sẽ sinh thêm các thư mục `build/`,
`install/` và `log/`. Đây là sản phẩm build cục bộ và không được đưa vào Git.

## Nội dung từng thư mục

### `src/`

Chứa toàn bộ ROS 2 package của robot. Mỗi package có một trách nhiệm riêng,
không truy cập chéo phần cứng nếu không thuộc phạm vi của package đó.

#### `src/agv_base/`

Package giao tiếp cơ sở giữa Raspberry Pi và Arduino Mega.

Trách nhiệm dự kiến:

- Là package duy nhất được phép mở cổng USB Serial của Arduino Mega.
- Nhận lệnh vận tốc đã qua lớp an toàn và gửi xuống Mega.
- Nhận, kiểm tra và giải mã telemetry theo Serial Protocol V2.
- Phân phối encoder, IMU thô, ADC và trạng thái phần cứng qua ROS 2 topics.
- Tính wheel odometry từ encoder khi phần cứng đã được hiệu chuẩn.
- Giám sát kết nối, sequence number, timeout và lỗi giao thức.

`agv_imu` và `agv_power` không được tự mở cổng Serial của Mega.

#### `src/agv_imu/`

Package xử lý dữ liệu BNO055 được `agv_base` nhận từ Arduino Mega.

Trách nhiệm dự kiến:

- Kiểm tra tính hợp lệ của dữ liệu IMU.
- Quy đổi đơn vị và chuẩn hóa quaternion.
- Gán đúng `frame_id` và covariance.
- Xuất `sensor_msgs/msg/Imu` khi dữ liệu hợp lệ.

Package này không đọc I2C trực tiếp trên Raspberry Pi vì BNO055 được nối với
Arduino Mega.

#### `src/agv_power/`

Package giám sát điện áp nguồn.

Trách nhiệm dự kiến:

- Quy đổi ADC thô từ A1 theo cầu chia áp 30 kΩ / 10 kΩ và điện áp tham
  chiếu đã hiệu chuẩn. Nếu nhận điện áp nguồn đã quy đổi thì dùng trực tiếp.
- Phát cảnh báo điện áp theo ngưỡng cấu hình.

#### `src/agv_safety/`

Package quản lý lớp an toàn phần mềm trước khi lệnh vận tốc đến `agv_base`.

Trách nhiệm dự kiến:

- Giới hạn vận tốc và gia tốc.
- Kiểm tra tuổi của lệnh điều khiển và trạng thái kết nối.
- Quản lý trạng thái arm/disarm và software E-stop.
- Ngăn robot chuyển động khi điều kiện an toàn chưa thỏa mãn.
- Phát lệnh dừng khi ROS, telemetry hoặc kết nối Mega gặp lỗi.

Software safety không thay thế E-stop, cầu chì và các biện pháp bảo vệ điện
phần cứng.

#### `src/agv_description/`

Package mô tả hình học và các hệ tọa độ của robot.

Nội dung dự kiến:

- URDF/Xacro của robot dẫn động vi sai.
- Liên kết và frame của thân robot, bánh xe, LiDAR và IMU.
- Thông số hình học có thể cấu hình.
- Launch file cho `robot_state_publisher`.

Bán kính bánh, khoảng cách hai bánh và vị trí cảm biến phải được đo trên robot
thật; không mặc định giá trị CAD hoặc mô phỏng là giá trị đã hiệu chuẩn.

#### `src/agv_localization/`

Package cấu hình định vị và sensor fusion.

Nội dung dự kiến:

- Cấu hình `robot_localization` và EKF.
- Kết hợp wheel odometry với IMU.
- Cấu hình localization bằng bản đồ khi được triển khai.
- Các launch file và tham số liên quan tới định vị.

Theo quy ước TF, EKF sở hữu transform `odom -> base_link`; SLAM hoặc AMCL sở
hữu `map -> odom`. Không để nhiều node đồng thời publish cùng một transform.

#### `src/agv_navigation/`

Package chứa cấu hình và thành phần tích hợp Nav2.

Nội dung dự kiến:

- Planner, controller và smoother.
- Global/local costmap.
- Velocity smoother và collision monitor.
- Behavior tree và các profile chạy thử nghiệm.
- Cấu hình tích hợp thuật toán nghiên cứu.

Các thuật toán nghiên cứu phức tạp như PSTMO/adaptive pivot nên được giữ trong
package hoặc plugin chuyên biệt thay vì nhồi toàn bộ vào package này.

#### `src/agv_bringup/`

Package điều phối việc khởi chạy toàn bộ hệ thống.

Nội dung dự kiến:

- Nạp tham số và hardware profile.
- Khởi chạy driver phần cứng, LiDAR và mô tả robot.
- Khởi chạy các chế độ mapping, localization và navigation khi đã hoàn thiện.
- Cung cấp launch file cấp cao cho robot thật.

Package này chỉ điều phối; logic xử lý chính phải nằm trong package chịu trách
nhiệm tương ứng.

### `firmware/`

Chứa mã nguồn chạy trên các vi điều khiển của robot.

#### [GameSir và Mega 2560](firmware/mega_v2_control/README.md)

Dùng `python3 firmware/mega_v2_control/gamesir.py` trên Pi để đọc tay cầm
Bluetooth. Chế độ mặc định không mở serial. Sketch điều khiển thử riêng
chỉ dùng khi đã kiểm tra nút, xác nhận cổng và kê bánh.

#### `firmware/mega_v2/`

Firmware dành cho Arduino Mega 2560 theo Serial Protocol V2.

Nội dung dự kiến:

- Đọc encoder hai bánh.
- Đọc BNO055 qua I2C.
- Đọc điện áp nguồn qua A1.
- Điều khiển hai BTS7960 và PID tốc độ từng bánh.
- Quản lý arm/disarm, watchdog và trạng thái lỗi.
- Đóng gói telemetry và xử lý lệnh từ Raspberry Pi.

Firmware phải khởi động với động cơ bị vô hiệu hóa, không tự chạy lại sau khi
USB kết nối lại và không dùng `delay()` làm nghẽn vòng điều khiển.

### `docs/`

Chứa tài liệu thiết kế và vận hành, dự kiến gồm:

- Kiến trúc hệ thống.
- Topic, message và TF contract.
- Đặc tả Serial Protocol V2.
- Sơ đồ đấu dây và bảng chân Arduino Mega.
- Hướng dẫn triển khai trên Raspberry Pi.
- Quy trình kiểm thử, hiệu chuẩn và xác nhận an toàn.
- Nhật ký các thay đổi phần cứng quan trọng.

Tài liệu trong thư mục này phải được cập nhật khi interface firmware/ROS hoặc
cấu hình phần cứng thay đổi.

### `scripts/`

Chứa các công cụ hỗ trợ phát triển và kiểm tra, chẳng hạn:

- Kiểm tra tính nhất quán của cấu hình.
- Sinh header chân firmware từ hardware profile khi cơ chế này được thiết kế.
- Kiểm tra dependency và môi trường ROS 2.
- Thu thập log hoặc hỗ trợ benchmark.
- Hỗ trợ nhập thuật toán từ repository nghiên cứu mà không sửa nguồn gốc.

Script phải có hành vi rõ ràng, không tự động ghi đè cấu hình hoặc điều khiển
động cơ.

### `udev/`

Chứa quy tắc udev cho các thiết bị USB như Arduino Mega và RPLIDAR.

Mục tiêu là cung cấp tên thiết bị ổn định thay vì phụ thuộc vào thứ tự
`/dev/ttyUSB*` hoặc `/dev/ttyACM*`. Quy tắc phải dựa trên thuộc tính thiết bị
đã được kiểm tra trên phần cứng thực tế, không dùng serial number giả định.

## Ranh giới Raspberry Pi và Arduino Mega

Arduino Mega phụ trách xử lý phần cứng thời gian thực: encoder, BNO055, ADC,
PWM/enable BTS7960, PID tốc độ bánh và watchdog độc lập.

Raspberry Pi phụ trách ROS 2, wheel odometry, xử lý IMU, LiDAR, EKF, SLAM,
localization, Nav2, thuật toán nghiên cứu và phát lệnh vận tốc xuống Mega.
