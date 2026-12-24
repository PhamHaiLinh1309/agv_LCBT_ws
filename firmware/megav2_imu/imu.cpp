#include "imu.h"
#include <Wire.h>
#include <Adafruit_BNO055.h>

namespace bno {

// ================= CẤU HÌNH =================

constexpr uint8_t ADDRESS = 0x29;

static Adafruit_BNO055 sensor(55, ADDRESS, &Wire);


// ================= ĐỌC THANH GHI =================

static bool registers(uint8_t reg, uint8_t *out, uint8_t count) {
    Wire.beginTransmission(ADDRESS);
    Wire.write(reg);

    if (Wire.endTransmission(false) != 0)
        return false;

    if (Wire.requestFrom(ADDRESS, count) != count)
        return false;

    for (uint8_t i = 0; i < count; ++i) {
        out[i] = Wire.read();
    }

    return true;
}


// ================= KIỂM TRA TRẠNG THÁI =================

static const __FlashStringHelper *checkStatus() {

    // 0x39: SYS_STATUS
    // 0x3A: SYS_ERR
    // 0x3B: UNIT_SEL
    // 0x3C: Reserved
    // 0x3D: OPR_MODE

    uint8_t state[5];

    bool ok = registers(0x39, state, sizeof(state));

    if (Wire.getWireTimeoutFlag())
        return F("I2C_TIMEOUT");

    if (!ok)
        return F("I2C");

    if (state[1] != 0)
        return F("SYS_ERR");

    if (state[2] != 0x00)
        return F("UNIT_SEL");

    if (state[4] != OPERATION_MODE_IMUPLUS)
        return F("MODE");

    if (state[0] != 5)
        return F("FUSION_STATUS");

    return nullptr;
}


// ================= KHỞI TẠO IMU =================

const __FlashStringHelper *begin() {

    // Khởi tạo giao tiếp I2C
    Wire.begin();
    Wire.setClock(100000UL);
    Wire.setWireTimeout(25000UL, true);
    Wire.clearWireTimeoutFlag();

    // Kiểm tra kết nối và mã chip
    uint8_t id;

    if (!registers(0x00, &id, 1))
        return F("I2C_0x29");

    if (id != 0xA0)
        return F("CHIP_ID");

    // Khởi tạo BNO055 trong chế độ cấu hình
    if (!sensor.begin(OPERATION_MODE_CONFIG))
        return F("INIT");

    Wire.clearWireTimeoutFlag();

    // Cấu hình thanh ghi UNIT_SEL
    // Gia tốc          : m/s²
    // Vận tốc góc      : deg/s
    // Góc Euler        : deg
    // Nhiệt độ         : °C
    // Orientation      : Windows

    Wire.beginTransmission(ADDRESS);
    Wire.write(0x3B);
    Wire.write(0x00);

    if (Wire.endTransmission() != 0)
        return F("UNIT_WRITE");

    // Chuyển sang IMUPLUS
    // Accelerometer + Gyroscope + Sensor Fusion
    sensor.setMode(OPERATION_MODE_IMUPLUS);

    delay(100);

    // Kiểm tra trạng thái sau khi khởi tạo
    return checkStatus();
}


// ================= SAO CHÉP VECTOR XYZ =================

static void copyXYZ(float *out, const imu::Vector<3> &v) {

    out[0] = v.x();
    out[1] = v.y();
    out[2] = v.z();
}


// ================= ĐỌC DỮ LIỆU IMU =================

const __FlashStringHelper *read(ImuSample &s) {

    Wire.clearWireTimeoutFlag();

    // 1. Gia tốc bao gồm trọng lực (m/s²)
    copyXYZ(
        s.acc,
        sensor.getVector(Adafruit_BNO055::VECTOR_ACCELEROMETER)
    );

    // 2. Vận tốc góc (deg/s)
    copyXYZ(
        s.gyro,
        sensor.getVector(Adafruit_BNO055::VECTOR_GYROSCOPE)
    );

    // 3. Góc Euler (deg)
    // X: Heading
    // Y: Roll
    // Z: Pitch
    copyXYZ(
        s.euler,
        sensor.getVector(Adafruit_BNO055::VECTOR_EULER)
    );

    // 4. Quaternion
    const auto q = sensor.getQuat();

    s.quat[0] = q.w();
    s.quat[1] = q.x();
    s.quat[2] = q.y();
    s.quat[3] = q.z();

    // 5. Gia tốc tuyến tính (m/s²)
    copyXYZ(
        s.linear,
        sensor.getVector(Adafruit_BNO055::VECTOR_LINEARACCEL)
    );

    // 6. Vector trọng lực (m/s²)
    copyXYZ(
        s.gravity,
        sensor.getVector(Adafruit_BNO055::VECTOR_GRAVITY)
    );

    // 7. Trạng thái hiệu chuẩn
    sensor.getCalibration(
        &s.sysCal,
        &s.gyroCal,
        &s.accCal,
        &s.magCal
    );

    // 8. Nhiệt độ (°C)
    s.tempC = sensor.getTemp();

    // 9. Kiểm tra trạng thái cảm biến
    if (const auto err = checkStatus())
        return err;

    // 10. Kiểm tra tính hợp lệ của Quaternion
    float norm2 = 0;

    for (float v : s.quat) {
        norm2 += v * v;
    }

    if (!(norm2 >= 0.81f && norm2 <= 1.21f))
        return F("QUAT_NORM");

    return nullptr;
}

} // namespace bno