#pragma once
#include <Arduino.h>

struct ImuSample {
    float acc[3], gyro[3], euler[3];   // m/s², độ/s, heading-roll-pitch (độ)
    float quat[4];                     // w, x, y, z
    float linear[3], gravity[3];       // m/s²
    uint8_t sysCal, gyroCal, accCal, magCal;
    int8_t tempC;
};

// nullptr khi thành công. Chỉ sử dụng mẫu nếu hàm đọc thành công.
namespace bno {
    const __FlashStringHelper *begin();
    const __FlashStringHelper *read(ImuSample &sample);
}
