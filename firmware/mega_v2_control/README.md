# GameSir Nova 2 Lite trên Raspberry Pi 5

## Xem dữ liệu

Chạy từ thư mục gốc trên Pi, có thể dùng SSH. Chế độ này chỉ đọc tay cầm,
không mở USB Serial, không cần nạp sketch hoặc cài thêm thư viện.

```bash
cd firmware/mega_v2_control
python3 gamesir.py --once
python3 gamesir.py
```

Gạt lần lượt hai cần và bấm từng nút. Chương trình in trạng thái khi
thay đổi. Dừng bằng Ctrl+C. Nếu số thiết bị đổi, truyền `--device /dev/input/js1`
sau khi đối chiếu tên bằng `cat /sys/class/input/js*/device/name`.

Pi nhận tay cầm ở chế độ Bluetooth Wireless Controller với 8 trục và 13 nút.
Tên in theo bố trí Linux. Kiểm tra vị trí vật lý trước khi điều khiển.

| Dữ liệu | Ý nghĩa |
| --- | --- |
| LX, LY / RX, RY | Hai cần trái/phải, khoảng −32767 đến 32767 |
| LT, RT / DX, DY | Hai cò / phím hướng |
| nút | Các nút đang giữ. East là nút mặt bên phải |
| PWM | Mức dự kiến bánh trái, phải. Không phải tốc độ đo |

## Điều khiển thử riêng

Đây là bộ điều khiển PWM hở vòng độc lập. Sketch thay thế chương trình
trên Mega, không đọc IMU, encoder hoặc chạy Nav2. Không mở đồng thời
với Serial Monitor, agv_base hay tiến trình khác dùng cùng cổng.
Kiểm tra dây [BTS7960](../../docs/PhanCung.md), kê để bánh không chạm đất,
chuẩn bị ngắt nguồn động cơ và thử chế độ xem trước. Xác nhận L1, East,
LY và RX đúng nút/trục. Chỉ dùng lệnh dưới khi đã chủ động nạp
`mega_v2_control.ino` cho Mega 2560 và xác nhận đúng cổng USB.

Từ thư mục này trên Pi với Python 3 và pySerial (Ubuntu `python3-serial`),
kiểm tra đường dẫn rồi chạy khi sẵn sàng cho bánh quay.

```bash
ls -l /dev/serial/by-id/
python3 gamesir.py --drive /dev/serial/by-id/usb-1a86_USB_Serial-if00-port0
```

1. Thả L1 và đưa cần về giữa để thấy READY. Giữ L1 ở giữa đến khi thấy DRIVE.
2. Gạt LY lên để tiến, xuống để lùi. Gạt RX sang phải để rẽ phải.
   Vùng chết 14%, PWM tối đa 60/255. Thử riêng từng chiều khi kê bánh.
3. Nhả L1 hoặc nhấn East để ngắt điều khiển. Ctrl+C kết thúc.
   Mất kết nối hoặc vòng đọc trễ làm ngừng gửi lệnh chạy. Sau khi khóa,
   thả L1, đưa cần về giữa và giữ L1 lại. Kết nối lại thì chạy lại script.

Linux joydev chỉ báo thay đổi. Sau 750 ms không có sự kiện khi giữ L1,
script khóa kể cả khi giữ nguyên cần. Đây là giới hạn của bản thử.
Mega hạ EN khi không nhận khung hợp lệ trong 200 ms. Ngắt EN không
phanh cơ khí. Chưa đo thời gian dừng thực tế hoặc xác minh chiều quay.

## Xem lệnh trong LCBT AGV

Mở **Chế độ → Thủ công** trên [monitor](../../lcbt_app/README.md).
Bản `gamesir.py --drive` này báo trạng thái và PWM sau mỗi lần ghi đủ
khung qua USB trong vòng lặp. Thông báo đi một chiều qua socket Unix
datagram của tài khoản trên Pi. Không cần mở giao diện để chạy script.
Lệnh ghi USB không xác nhận chuyển động của xe.

## Giao thức riêng

USB 115200 8N1. Khi chưa kích hoạt, Mega phát `LCBT-PAD-1` và LF mỗi giây.
Pi đợi nhận đúng chuỗi rồi gửi mỗi 50 ms. Khung `!MLLRRCC` kết thúc bằng LF.
M là A (kích hoạt tại 0), D (điều khiển) hoặc S (ngắt). LL và RR là PWM
có dấu cộng 128, mỗi số viết bằng hai chữ số hex hoa. CC là XOR của mã
ASCII của M với hai byte LL, RR. Khung lỗi, vượt giới hạn hoặc D chưa được
kích hoạt đều ngắt EN. Ví dụ khung dừng là `!S808053` và LF.
