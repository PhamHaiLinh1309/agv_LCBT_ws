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

## Theo dõi xe khi chuyển tab

Trên localhost, ứng dụng theo dõi tay cầm và ROS 2 ngay từ khi mở trang.
Chuyển tab chỉ đổi nội dung đang xem. Nút **Chế độ** luôn hiện trạng thái
tay cầm, kèm hướng lệnh dự kiến hoặc lệnh ghi USB khi có. Quay lại tab này
sẽ mở lại **Thủ công** nếu bạn đang xem tay cầm. Nhấn mũi tên trở về để
xem danh sách chế độ.

**Bản đồ** dùng cùng vận tốc từ `/odom` với **Xe 3D** và **Thủ công**.
Chọn khung LiDAR để xem `/scan`. Khung Bản đồ dùng `/map` và cần TF nếu
khung quét khác khung bản đồ. Khi chọn khung này, ứng dụng tải các phiên
bản bản đồ mới ở nền, kể cả khi chuyển tab. Việc tải không chặn cập nhật
vận tốc. Cần chạy riêng driver LiDAR và nguồn bản đồ như SLAM.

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
Mỗi bánh trong mô hình quay theo góc `position` của khớp tương ứng và
giữ nguyên góc cuối khi mất dữ liệu.

## Chế độ → Thủ công

Mở trên localhost để xem tay cầm Bluetooth gắn với Pi, kể cả khi xem qua
đường hầm SSH từ laptop. Ứng dụng tự tìm lại tay cầm tương thích khi kết
nối lại. Linux cần tạo thiết bị `/dev/input/js*` với quyền đọc. Ghép đôi
trong Bluetooth chưa đủ. Bản mở trực tiếp bằng file chỉ dùng để xem mẫu.

- Pi gửi thay đổi qua `/manual/events` (SSE), tối đa 60 lần/giây. Khi
  có nhiều mẫu liên tiếp, Pi gửi mẫu mới nhất. Nếu luồng bị gián đoạn,
  màn hình tự chuyển sang đọc `/manual`. Sau 2 giây liên tục không có
  phản hồi, màn hình báo **Mất kết nối Pi**. Khi Pi báo tay cầm đã ngắt,
  màn hình xóa dữ liệu ngay.
- Khi mất cập nhật, màn hình ẩn lệnh đã ghi USB sau 200 ms hoặc lệnh dự
  kiến đang hoạt động sau 750 ms và báo **Dữ liệu chậm**.
- Hai chấm biểu diễn vị trí cần. LY dương trên màn hình khi đẩy lên, RX
  dương khi gạt phải. Trạng thái khóa và PWM dự kiến theo cùng quy tắc
  với [gamesir.py](../firmware/mega_v2_control/README.md).
- Khi bộ điều khiển riêng chạy `--drive` cùng tài khoản và báo ghi thành
  công, app hiện **Lệnh đã ghi USB**. Sau 200 ms không có báo cáo, app
  trở về **Lệnh dự kiến**. Mega chưa xác nhận đã thực thi.
- Hàng dưới là dữ liệu ROS 2 như trong **Xe 3D**. Không suy ra tốc độ từ PWM.
  Thoát màn hình không dừng tiến trình điều khiển độc lập. Ứng dụng không
  mở serial hoặc khởi chạy chế độ lái. **Tự động** chưa khả dụng.

## Sửa ở đâu?

Các đường dẫn dưới đây tính từ `lcbt_app/`.

| Công việc | File |
| --- | --- |
| Khung trang và thứ tự nạp file | [web/index.html](web/index.html) |
| Tab, biểu tượng, đồng hồ, điều phối hiển thị | [common.js](web/js/common.js), [app.js](web/js/app.js) |
| Bản đồ, LiDAR, cấu hình RViz | [map.js](web/js/map.js) |
| Chế độ và tay cầm | [modes.js](web/js/modes.js), [modes.css](web/css/modes.css), [manual.py](manual.py) |
| Chọn mô-đun | [modules.js](web/js/modules.js) |
| Xe, góc nhìn, bánh và vận tốc | [vehicle-3d.js](web/js/vehicle-3d.js) |
| USB, chân Mega, cảm biến và pin | [hardware.js](web/js/hardware.js) |
| Thông số máy thật | [system.js](web/js/system.js) |
| Dữ liệu minh họa | [map-demo.js](web/js/map-demo.js), [sensor-demo.js](web/js/sensor-demo.js), [system-demo.js](web/js/system-demo.js) |
| Màu, bố cục và kích thước | [web/css/](web/css/) — base, layout, map, panels, system, preview |
| Logo và hai lưới nén rút gọn | [web/assets/](web/assets/) — bản gốc CAD trong [file_3D/](../file_3D/) |
| Nhận dữ liệu trong trình duyệt | [monitor.js](web/js/monitor.js) |
| HTTP, `/manual/events`, `/manual`, `/state`, `/grid`, `/health` | [server.py](server.py) |
| Linux và ROS 2 | [system_info.py](system_info.py), [ros_monitor.py](ros_monitor.py) |
| Biểu tượng và khởi chạy | [desktop/](desktop/) — install.py, lcbt-agv.desktop.in, open_app.py, run_server.sh |

Các script dùng chung biến và chạy theo thứ tự `defer` để bản mẫu mở được
qua `file://`. Khi thêm file JS hoặc CSS, khai báo trong `index.html`, giữ
`app.js` ở cuối. Khi thêm số đo, nối cả nơi đọc ở Python, phản hồi `/state`
và trang hiển thị. Xem [quy ước dữ liệu](../docs/agent/DATA_POLICY.md).
