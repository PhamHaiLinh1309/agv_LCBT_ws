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
rồi mở <http://127.0.0.1:8765/>. Có Chromium thì mở cửa sổ riêng, nếu không
sẽ dùng trình duyệt mặc định qua `xdg-open`. Cần Python 3, systemd user và
trình duyệt trên Ubuntu Desktop. Không cần Node.js, pip hay bước build web.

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

Monitor chỉ đọc Linux, USB và các topic có sẵn (`/scan`, `/imu/data`, `/map`
và TF). Khi chưa có ROS, vẫn xem được thông tin máy. Không gửi lệnh tới xe,
không tự chạy driver, không giả lập số đo còn thiếu. Tên máy kết nối SSH
không thay thế được địa chỉ localhost. Máy chủ chỉ lắng nghe tại 127.0.0.1.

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
