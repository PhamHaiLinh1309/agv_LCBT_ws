| Thiết bị        | Cổng serial | Chip USB-UART |
| ----------------- | ------------ | ------------- |
| Arduino Mega 2560 | /dev/ttyUSB0 | CH340         |
| LiDAR             | /dev/ttyUSB1 | CP2102        |

| Động cơ | RPWM | LPWM | Chiều tiến |
| ---------- | ---- | ---- | ------------ |
| Trái      | D5   | D6   | LPWM (D6)    |
| Phải      | D7   | D8   | RPWM (D7)    |

| Chân Mega | Kết nối                | Loại tín hiệu |
| ---------- | ------------------------ | ---------------- |
| D2         | Encoder trái – kênh A | Ngắt ngoài     |
| D3         | Encoder trái – kênh B | Ngắt ngoài     |
| D18        | Encoder phải – kênh A | Ngắt ngoài     |
| D19        | Encoder phải – kênh B | Ngắt ngoài     |
| D20 / SDA  | BNO055 SDA               | I²C             |
| D21 / SCL  | BNO055 SCL               | I²C             |
| D5         | Cầu H trái RPWM        | PWM              |
| D6         | Cầu H trái LPWM        | PWM              |
| D22        | Cầu H trái R_EN        | Digital OUT      |
| D23        | Cầu H trái L_EN        | Digital OUT      |
| D7         | Cầu H phải RPWM        | PWM              |
| D8         | Cầu H phải LPWM        | PWM              |
| D24        | Cầu H phải R_EN        | Digital OUT      |
| D25        | Cầu H phải L_EN        | Digital OUT      |
| D16 / TX2  | HC-05 RXD                | UART Serial2 TX  |
| D17 / RX2  | HC-05 TXD                | UART Serial2 RX  |
| A1         | OUT cầu phân áp       | ADC              |
| A2         | Cầu H trái R_IS        | ADC              |
| A3         | Cầu H trái L_IS        | ADC              |
| A4         | Cầu H phải R_IS        | ADC              |
| A5         | Cầu H phải L_IS        | ADC              |
| USB-B      | Raspberry Pi             | USB Serial       |

ga25 trái

| GA25 trái   | Nối tới             | Ghi chú              |
| ------------ | --------------------- | --------------------- |
| Motor dây 1 | M+ của cầu H trái  | Công suất           |
| Motor dây 2 | M− của cầu H trái | Công suất           |
| Encoder VCC  | 5 V logic             | Nguồn encoder        |
| Encoder GND  | GND chung             | Bắt buộc chung mass |
| Encoder A    | Mega D2               | Ngắt ngoài          |
| Encoder B    | Mega D3               | Ngắt ngoài          |

bts7960 trái

| Chân cầu H trái | Nối tới                 | Chức năng                                 |
| ------------------ | ------------------------- | ------------------------------------------- |
| B+                 | +12 V nguồn động cơ   | Nguồn công suất                          |
| B−                | GND/âm nguồn động cơ | GND công suất, phải chung mass           |
| M+                 | Motor trái dây 1        | Đảo M+/M− nếu chiều thực tế ngược  |
| M−                | Motor trái dây 2        | Đảo M+/M− nếu chiều thực tế ngược  |
| VCC                | 5 V logic                 | Chỉ cấp nguồn logic                      |
| GND                | GND chung                 | Chung với Mega                             |
| RPWM               | Mega D5                   | PWM                                         |
| LPWM               | Mega D6                   | PWM                                         |
| R_EN               | Mega D22                  | Digital Enable                              |
| L_EN               | Mega D23                  | Digital Enable                              |
| R_IS               | Mega A2                   | Chân chẩn đoán, hiện không đọc |
| L_IS               | Mega A3                   | Chân chẩn đoán, hiện không đọc |

ga25 phải

| GA25 phải   | Nối tới             | Ghi chú              |
| ------------ | --------------------- | --------------------- |
| Motor dây 1 | M+ của cầu H phải  | Công suất           |
| Motor dây 2 | M− của cầu H phải | Công suất           |
| Encoder VCC  | 5 V logic             | Nguồn encoder        |
| Encoder GND  | GND chung             | Bắt buộc chung mass |
| Encoder A    | Mega D18              | Ngắt ngoài          |
| Encoder B    | Mega D19              | Ngắt ngoài          |

bts7960 phải

| Chân cầu H phải | Nối tới                 | Chức năng                                 |
| ------------------ | ------------------------- | ------------------------------------------- |
| B+                 | +12 V nguồn động cơ   | Nguồn công suất                          |
| B−                | GND/âm nguồn động cơ | GND công suất, phải chung mass           |
| M+                 | Motor phải dây 1        | Đảo M+/M− nếu chiều thực tế ngược  |
| M−                | Motor phải dây 2        | Đảo M+/M− nếu chiều thực tế ngược  |
| VCC                | 5 V logic                 | Chỉ cấp nguồn logic                      |
| GND                | GND chung                 | Chung với Mega                             |
| RPWM               | Mega D7                   | PWM                                         |
| LPWM               | Mega D8                   | PWM                                         |
| R_EN               | Mega D24                  | Digital Enable                              |
| L_EN               | Mega D25                  | Digital Enable                              |
| R_IS               | Mega A4                   | Chân chẩn đoán, hiện không đọc |
| L_IS               | Mega A5                   | Chân chẩn đoán, hiện không đọc |

bno055

| BNO055  | Nối tới                   | Ghi chú                                                                                   |
| ------- | --------------------------- | ------------------------------------------------------------------------------------------ |
| SDA     | Mega D20 / SDA              | I²C data                                                                                  |
| SCL     | Mega D21 / SCL              | I²C clock                                                                                 |
| GND     | GND chung                   | Bắt buộc                                                                                 |
| VIN/VCC | Theo đúng breakout BNO055 | Nếu board có chân VIN 3–5 V thì có thể cấp 5 V; module 3.3 V-only phải cấp 3.3 V |

hc05

| HC-05  | Nối tới                                                 | Ghi chú                                              |
| ------ | --------------------------------------------------------- | ----------------------------------------------------- |
| VCC    | 5 V logic                                                 | Áp dụng cho breakout HC-05 phổ biến có regulator |
| GND    | GND chung                                                 | Bắt buộc                                            |
| TXD    | Mega D17 / RX2                                            | 3.3 V từ HC-05 được Mega đọc trực tiếp        |
| RXD    | Mega D16 / TX2 qua chia áp                               | Không đưa trực tiếp mức 5 V vào RXD của HC-05 |
| KEY/EN | Để trống nếu không vào AT mode                      | Chỉ dùng khi cấu hình module                      |
| STATE  | Để trống hoặc đưa vào một chân digital nếu cần | Không bắt buộc                                     |

### 3.7. Đo điện áp nguồn tại A1

```text
Nguồn (+) ──[30 kΩ]──┬──────── Arduino Mega A1
                     ├──[10 kΩ]──┐
                     └──|| 104───┤
Nguồn (−) ───────────────────────┴── GND Mega
```

Tụ 104 (100 nF) mắc song song với điện trở 10 kΩ, từ A1 xuống GND chung.
Tỉ lệ chia áp là 10 / (30 + 10) = 1/4. Ví dụ, nguồn 12 V cho 3 V tại A1.

Lệnh USB `v` chỉ đọc A1. [Firmware Mega](../firmware/mega_v2/mega_v2.ino)
in số ADC thô, điện áp tại chân và điện áp nguồn ước tính theo công thức
`V_nguồn = ADC × V_ref / 1023 × 4`. Giá trị `ADC_REF_V` mặc định là 5 V
danh định. Đối chiếu với đồng hồ trước khi dùng kết quả để đặt ngưỡng.
Khi ADC đạt 1023, firmware báo chạm trần và bỏ qua phép quy đổi.

A2–A5 vẫn được ghi trong bảng đấu dây cho tín hiệu chẩn đoán R_IS/L_IS
của BTS7960. Firmware hiện không đọc các chân này. Chỉ nối tín hiệu sau
khi xác nhận mức điện áp và mốc GND phù hợp với Mega.

tổng quan

Nguồn +12 V  → B+ cầu H trái

Nguồn +12 V  → B+ cầu H phải

Nguồn 0 V/GND → B− cầu H trái

Nguồn 0 V/GND → B− cầu H phải

Cầu H trái M+/M− → 2 dây motor GA25 trái

Cầu H phải M+/M− → 2 dây motor GA25 phải

Mega D5 → RPWM trái; D6 → LPWM trái; D22 → R_EN trái; D23 → L_EN trái

Mega D7 → RPWM phải; D8 → LPWM phải; D24 → R_EN phải; D25 → L_EN phải

Encoder trái A/B → D2/D3

Encoder phải A/B → D18/D19

BNO055 SDA/SCL → D20/D21

HC-05 TXD → D17/RX2

Mega D16/TX2 → chia áp 1 kΩ/2 kΩ → HC-05 RXD

Điểm giữa 30 kΩ và 10 kΩ → A1, tụ 104 từ A1 xuống GND

R_IS cầu H trái → A2

L_IS cầu H trái → A3

R_IS cầu H phải → A4

L_IS cầu H phải → A5

Raspberry Pi USB-A ↔ Arduino Mega USB-B

Tất cả GND logic, cảm biến, encoder, cầu H và mạch ADC phải có chung mốc GND.

code khai báo

| ENC_L_A      | 2  |
| ------------ | -- |
| ENC_L_B      | 3  |
| ENC_R_A      | 18 |
| ENC_R_B      | 19 |
| MOTOR_L_RPWM | 5  |
| MOTOR_L_LPWM | 6  |
| MOTOR_L_REN  | 22 |
| MOTOR_L_LEN  | 23 |
| MOTOR_R_RPWM | 7  |
| MOTOR_R_LPWM | 8  |
| MOTOR_R_REN  | 24 |
| MOTOR_R_LEN  | 25 |
| HC05_TX      | 16 |
| HC05_RX      | 17 |
| VOLTAGE_ADC  | A1 |
| MOTOR_L_RIS  | A2 |
| MOTOR_L_LIS  | A3 |
| MOTOR_R_RIS  | A4 |
| MOTOR_R_LIS  | A5 |
