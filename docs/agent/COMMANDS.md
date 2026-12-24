# Lệnh từ thư mục gốc

## Tiếp tục và kiểm tra tài liệu

```bash
git status --short --branch
git diff --stat
git diff --cached --stat
python3 scripts/check_repository_docs.py
git diff --check
git diff --cached --check
```

Dùng `git diff -- đường_dẫn` để xem đúng vùng thay đổi. Xem riêng file mới
vì Git chưa đưa file untracked vào diff.

Khi thay đổi hook, chạy `python3 -m unittest discover -s tests -p 'test_agent_context.py' -v`.
[Bộ thử](../../tests/test_agent_context.py) gọi lệnh trong cấu hình bằng
sự kiện giả lập và repo Git tạm, không cần kết nối với robot.

## Ứng dụng LCBT AGV

Mở [web/index.html](../../lcbt_app/web/index.html) để xem mẫu. Trên Pi,
chạy `python3 lcbt_app/desktop/install.py` một lần rồi mở **LCBT AGV**.
Sau khi cập nhật repo, mở lại biểu tượng. Xem [hướng dẫn](../../lcbt_app/README.md).

```bash
python3 -m unittest discover -s tests -p 'test_lcbt_app.py' -v
bash -n lcbt_app/desktop/run_server.sh
```

## Monitor thủ công

```bash
python3 -m py_compile scripts/agv_monitor.py lcbt_app/*.py lcbt_app/desktop/*.py
python3 scripts/agv_monitor.py
```

Mở <http://127.0.0.1:8765/> và kiểm tra `/state`. Dừng bằng Ctrl+C.
Để nghe ROS 2, nạp môi trường trước khi chạy monitor. Trên máy có Jazzy,
dùng `source /opt/ros/jazzy/setup.bash`. Khi cần xem RViz, dùng
`rviz2 -d docs/lcbt.rviz` trong môi trường ROS có giao diện.

## ROS 2 và firmware

- Dùng `colcon list --base-paths src` để tìm package. Chỉ khi package đã
  xuất hiện mới dùng `colcon build --packages-select TÊN_PACKAGE` và
  `colcon test --packages-select TÊN_PACKAGE`, rồi `colcon test-result --verbose`.
- Nếu đã cài Arduino CLI và core AVR, có thể biên dịch ngoại tuyến bằng
  `arduino-cli compile --fqbn arduino:avr:mega firmware/mega_v2`.
  Lệnh này không nạp chương trình vào Mega.

## GameSir trên Pi

Chỉ xem dữ liệu và kiểm tra ngoại tuyến, không nạp hoặc điều khiển xe.

```bash
python3 -m unittest discover -s tests -p 'test_manual.py' -v
python3 firmware/mega_v2_control/gamesir.py --once
python3 -m unittest discover -s firmware/mega_v2_control -v
arduino-cli compile --fqbn arduino:avr:mega firmware/mega_v2_control
```
