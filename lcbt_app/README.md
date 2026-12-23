# LCBT AGV trên Ubuntu Desktop

## Cài biểu tượng trên Pi

Dùng tài khoản đăng nhập màn hình cảm ứng, không dùng `sudo`. Từ thư mục
gốc của repo trên Pi, chạy qua SSH hoặc Terminal của Ubuntu.

```bash
git pull --ff-only
python3 lcbt_app/desktop/install.py
```

Mở **LCBT AGV** trên Desktop hoặc tìm trong menu ứng dụng. Nếu Ubuntu hỏi,
nhấn chuột phải vào biểu tượng và chọn **Allow Launching**. Khi Desktop bị
tắt trong cấu hình XDG, dùng menu ứng dụng. Biểu tượng dùng logo UTC của
giao diện và trỏ trực tiếp tới bản mã trong repo.

Ứng dụng chạy máy chủ dưới dạng dịch vụ tạm của người dùng, chờ `/health`
rồi mở **Hệ thống** tại <http://127.0.0.1:8765/#system>. Ứng dụng ưu tiên
Chromium, sau đó đến cửa sổ GTK 3 với WebKit2 4.1 qua PyGObject trên Pi.
Nếu thiếu cả hai, ứng dụng gọi trình duyệt mặc định qua `xdg-open`.
Cần Python 3 và systemd user. Không cần Node.js, pip hay bước build web.

Thanh trên hiển thị địa chỉ gốc của trang đang mở, gồm cả cổng. Chạm vào
địa chỉ để xem Hệ thống. Qua SSH, địa chỉ này có thể là localhost của
laptop còn IPv4 trong Hệ thống luôn lấy từ máy chạy monitor.

ROM là dung lượng phân vùng gốc `/`, gồm số đã dùng, tổng và phần còn
khả dụng cho người dùng. Wi-Fi lấy tên mạng cùng tín hiệu từ bộ nhớ đệm
của `nmcli`, Ethernet đọc `eth0`, Bluetooth đọc trạng thái bật/tắt của
bộ điều hợp mặc định qua `bluetoothctl show`. Dấu — chỉ dữ liệu chưa có.
Thông tin Wi-Fi, Bluetooth và IPv4 cập nhật
khoảng 5 giây một lần. IPv4 lấy từ `ip`, ưu tiên giao diện có tuyến mặc định.
Nhiệt độ, xung CPU và tốc độ quạt chỉ hiện khi Linux cung cấp số đo.
Trong **Phần cứng**, cổng USB được nhận diện theo mã chip. Kiểm tra tab
**Cảm biến** để biết ROS 2 đã nhận mẫu hay chưa.

## Cập nhật hằng ngày

1. Trên laptop sửa mã, kiểm tra, commit và push lên nhánh đang dùng.
2. Trên Pi chạy `git pull --ff-only` trong cùng nhánh rồi mở lại **LCBT AGV**.
   Bấm biểu tượng lần nữa sẽ khởi động lại dịch vụ do app quản lý, nạp cả
   thay đổi Python. Nếu chỉ sửa web, tải lại trang là đủ.
3. Cài lại biểu tượng khi đổi đường dẫn repo hoặc sửa mẫu `.desktop.in`.

Đóng cửa sổ vẫn giữ monitor chạy trong phiên người dùng. Dừng hoặc xem log
bằng các lệnh sau.

```bash
systemctl --user stop lcbt-agv.service
journalctl --user -u lcbt-agv.service -n 40 --no-pager
```

Nếu đã mở monitor bằng Terminal, biểu tượng dùng lại tiến trình đó. Để cập
nhật Python trong trường hợp này, dừng lệnh cũ bằng Ctrl+C rồi mở biểu tượng.

## Chạy thử trên laptop

- **Mô phỏng** — mở [web/index.html](web/index.html) trực tiếp. Có dữ liệu
  mẫu, kiểm tra lỗi chân, encoder và bánh quay. Giữ cả thư mục `web/` khi chép.
- **Máy cục bộ** — chạy `bash lcbt_app/desktop/run_server.sh` rồi mở
  <http://127.0.0.1:8765/> trên chính máy đó. Script nạp ROS 2 Jazzy và
  workspace đã build nếu có. Cũng có thể dùng `python3 scripts/agv_monitor.py`
  trong terminal đã nạp môi trường mong muốn.

Monitor chỉ đọc Linux, USB và các topic có sẵn (`/scan`, `/imu/data`, `/map`,
`/joint_states`, `/odom` và TF). Khi chưa có ROS, vẫn xem được thông tin máy. Không gửi lệnh tới xe,
không tự chạy driver, không giả lập số đo còn thiếu. Tên máy kết nối SSH
không thay thế được địa chỉ localhost. Máy chủ chỉ lắng nghe tại 127.0.0.1.

Trong **Phần cứng → Cảm biến**, hai ô encoder đọc `sensor_msgs/msg/JointState`
từ `/joint_states` theo `left_wheel_joint` và `right_wheel_joint` trong URDF.
Góc tính bằng rad, tốc độ đổi từ rad/s sang vòng/phút. Mỗi bên cập nhật
riêng và báo mất sau 2 giây. Đây là trạng thái khớp do ROS cung cấp.
Cần xác minh nguồn phát trước khi coi là số đo encoder trên xe.
Monitor chưa có nguồn đếm xung thô từ Mega.

Trong **Xe 3D**, tốc độ từng bánh lấy từ `/joint_states`. Vận tốc xe
và vận tốc góc lấy từ `twist.twist.linear.x` và `twist.twist.angular.z`
của `/odom` (nav_msgs/Odometry) theo hệ trục `child_frame_id`. Dấu âm chỉ
chiều ngược trục dương. Ô thiếu số đo hoặc đã quá 2 giây hiện dấu —.

## Sửa ở đâu?

Các đường dẫn dưới đây tính từ `lcbt_app/`.

| Công việc | File |
| --- | --- |
| Khung trang và thứ tự nạp file | [web/index.html](web/index.html) |
| Tab, biểu tượng, đồng hồ, điều phối hiển thị | [common.js](web/js/common.js), [app.js](web/js/app.js) |
| Bản đồ, LiDAR, cấu hình RViz | [map.js](web/js/map.js) |
| Chọn mô-đun | [modules.js](web/js/modules.js) |
| Xe, góc nhìn, bánh và vận tốc | [vehicle-3d.js](web/js/vehicle-3d.js) |
| USB, chân Mega, cảm biến và pin | [hardware.js](web/js/hardware.js) |
| Thông số máy thật | [system.js](web/js/system.js) |
| Dữ liệu minh họa | [map-demo.js](web/js/map-demo.js), [sensor-demo.js](web/js/sensor-demo.js), [system-demo.js](web/js/system-demo.js) |
| Màu, bố cục và kích thước | [web/css/](web/css/) — base, layout, map, panels, system, preview |
| Logo và hai lưới nén rút gọn | [web/assets/](web/assets/) — bản gốc CAD trong [file_3D/](../file_3D/) |
| Nhận dữ liệu trong trình duyệt | [monitor.js](web/js/monitor.js) |
| HTTP, `/state`, `/grid`, `/health` | [server.py](server.py) |
| Linux và ROS 2 | [system_info.py](system_info.py), [ros_monitor.py](ros_monitor.py) |
| Biểu tượng và khởi chạy | [desktop/](desktop/) — install.py, lcbt-agv.desktop.in, open_app.py, run_server.sh |

Các script dùng chung biến và chạy theo thứ tự `defer` để bản mẫu mở được
qua `file://`. Khi thêm file JS hoặc CSS, khai báo trong `index.html`, giữ
`app.js` ở cuối. Khi thêm số đo, nối cả nơi đọc ở Python, phản hồi `/state`
và trang hiển thị. Xem [quy ước dữ liệu](../docs/agent/DATA_POLICY.md).
