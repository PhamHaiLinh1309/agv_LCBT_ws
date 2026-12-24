#include <Arduino.h>
#include <Wire.h>

// ================= CAU HINH =================

// false: Hien thi de quan sat
// true : Xuat CSV de phan tich du lieu
const bool CSV = false;

// BNO055
const byte BNO = 0x29;

// Chu ky lay mau 50000 us = 50 ms = 20 Hz
const uint32_t PERIOD = 50000UL;

// Chan Encoder
const byte LA = 2;
const byte LB = 3;
const byte RA = 18;
const byte RB = 19;

// ================= ENCODER =================

volatile long leftTicks = 0;
volatile long rightTicks = 0;

volatile byte oldL;
volatile byte oldR;

// Bang giai ma Encoder Quadrature x4
const int8_t stepAB[16] = {
     0, -1,  1,  0,
     1,  0,  0, -1,
    -1,  0,  0,  1,
     0,  1, -1,  0
};

// Doc trang thai hai kenh A, B
byte ab(byte a, byte b) {

    return (digitalRead(a) << 1) | digitalRead(b);
}

// Ngat Encoder trai
void encoderL() {

    byte v = ab(LA, LB);

    leftTicks -= stepAB[oldL * 4 + v];

    oldL = v;
}

// Ngat Encoder phai
void encoderR() {

    byte v = ab(RA, RB);

    rightTicks += stepAB[oldR * 4 + v];

    oldR = v;
}

// ================= GIAO TIEP I2C =================

// Doc thanh ghi
bool readReg(byte reg, byte *buf, byte n) {

    Wire.clearWireTimeoutFlag();

    Wire.beginTransmission(BNO);
    Wire.write(reg);

    if (Wire.endTransmission(false) != 0) {
        return false;
    }

    if (Wire.requestFrom(BNO, n) != n ||
        Wire.getWireTimeoutFlag()) {
        return false;
    }

    for (byte i = 0; i < n; i++) {
        buf[i] = Wire.read();
    }

    return true;
}

// Ghi thanh ghi
bool writeReg(byte reg, byte value) {

    Wire.clearWireTimeoutFlag();

    Wire.beginTransmission(BNO);
    Wire.write(reg);
    Wire.write(value);

    return Wire.endTransmission() == 0 &&
           !Wire.getWireTimeoutFlag();
}

// ================= KHOI TAO IMU =================

bool initIMU() {

    byte id;
    byte mode;

    // Kiem tra Chip ID
    if (!readReg(0x00, &id, 1) || id != 0xA0) {
        return false;
    }

    // Page 0 va CONFIG MODE
    if (!writeReg(0x07, 0x00) ||
        !writeReg(0x3D, 0x00)) {
        return false;
    }

    delay(30);

    // Normal Power Mode
    if (!writeReg(0x3E, 0x00)) {
        return false;
    }

    delay(20);

    // Don vi: m/s2, deg/s, deg, C
    // IMUPLUS: Accelerometer + Gyroscope
    if (!writeReg(0x3B, 0x00) ||
        !writeReg(0x3D, 0x08)) {
        return false;
    }

    delay(100);

    // Xac nhan che do hoat dong
    return readReg(0x3D, &mode, 1) &&
           mode == 0x08;
}

// ================= GHEP BYTE =================

int16_t wordLE(const byte *p) {

    return int16_t(
        uint16_t(p[0]) |
        (uint16_t(p[1]) << 8)
    );
}

// ================= BIEN DU LIEU =================

// Thoi gian
uint32_t t;
uint32_t lastSample;
uint32_t lastPrint;

// Encoder
long L;
long R;

// IMU
float acc[3];
float gyro[3];
float lin[3];
float quat[4];
float heading;

// Hieu chuan
byte calG;
byte calA;

// Trang thai IMU
byte errors = 0;

bool ready = false;
bool first = true;

// ================= THU THAP DU LIEU =================

bool sampleIMU() {

    byte a[18];
    byte b[28];
    byte s[5];

    // Chup mau Encoder va timestamp

    noInterrupts();

    t = micros();

    L = leftTicks;
    R = rightTicks;

    interrupts();

    // Doc du lieu BNO055

    if (!readReg(0x08, a, 18) ||
        !readReg(0x1A, b, 28) ||
        !readReg(0x39, s, 5)) {

        return false;
    }

    // Kiem tra trang thai cam bien

    if (s[0] != 5 ||
        s[1] != 0 ||
        s[2] != 0 ||
        s[4] != 8) {

        return false;
    }

    // Accelerometer, Gyroscope,
    // Linear Acceleration

    for (byte i = 0; i < 3; i++) {

        acc[i] = wordLE(a + 2 * i)
                 / 100.0f;

        gyro[i] = wordLE(a + 12 + 2 * i)
                  / 16.0f;

        lin[i] = wordLE(b + 14 + 2 * i)
                 / 100.0f;
    }

    // Heading

    heading = wordLE(b) / 16.0f;

    // Quaternion

    for (byte i = 0; i < 4; i++) {

        quat[i] = wordLE(b + 6 + 2 * i)
                  / 16384.0f;
    }

    // Calibration

    calG = (b[27] >> 4) & 3;
    calA = (b[27] >> 2) & 3;

    return true;
}

// ================= HAM HIEN THI VECTOR =================

void group(
    const __FlashStringHelper *label,
    float *v,
    byte n,
    byte digits
) {

    if (!CSV) {
        Serial.print(label);
    }

    for (byte i = 0; i < n; i++) {

        Serial.print(CSV ? ',' : ' ');
        Serial.print(v[i], digits);
    }

    if (!CSV) {
        Serial.println();
    }
}

// ================= HIEN THI DU LIEU =================

void printSample() {

    // Timestamp

    if (!CSV) {
        Serial.print(F("---- t_us="));
    }

    Serial.print(t);

    // Encoder trai

    if (CSV) {
        Serial.print(',');
    } else {
        Serial.print(F("  L="));
    }

    Serial.print(L);

    // Encoder phai

    if (CSV) {
        Serial.print(',');
    } else {
        Serial.print(F("  R="));
    }

    Serial.print(R);

    if (!CSV) {
        Serial.println();
    }

    // Accelerometer
    group(F("ACC  XYZ (m/s2) :"), acc, 3, 2);

    // Gyroscope
    group(F("GYR  XYZ (deg/s):"), gyro, 3, 4);

    // Linear Acceleration
    group(F("LIN  XYZ (m/s2) :"), lin, 3, 2);

    // Quaternion
    group(F("QUAT WXYZ       :"), quat, 4, 6);

    // Heading
    group(F("Heading (deg)   :"), &heading, 1, 4);

    // Calibration Gyroscope

    if (CSV) {
        Serial.print(',');
    } else {
        Serial.print(F("CAL  GYR="));
    }

    Serial.print(calG);

    // Calibration Accelerometer

    if (CSV) {
        Serial.print(',');
    } else {
        Serial.print(F("/3  ACC="));
    }

    Serial.print(calA);

    if (!CSV) {
        Serial.print(F("/3"));
    }

    Serial.println();
}

// ================= SETUP =================

void setup() {

    // Vo hieu hoa driver dong co

    for (byte pin = 22; pin <= 25; pin++) {

        digitalWrite(pin, LOW);
        pinMode(pin, OUTPUT);
    }

    // Serial

    Serial.begin(115200);

    // Cau hinh Encoder

    pinMode(LA, INPUT_PULLUP);
    pinMode(LB, INPUT_PULLUP);

    pinMode(RA, INPUT_PULLUP);
    pinMode(RB, INPUT_PULLUP);

    // Doc trang thai ban dau

    oldL = ab(LA, LB);
    oldR = ab(RA, RB);

    // Ngat Encoder trai

    attachInterrupt(
        digitalPinToInterrupt(LA),
        encoderL,
        CHANGE
    );

    attachInterrupt(
        digitalPinToInterrupt(LB),
        encoderL,
        CHANGE
    );

    // Ngat Encoder phai

    attachInterrupt(
        digitalPinToInterrupt(RA),
        encoderR,
        CHANGE
    );

    attachInterrupt(
        digitalPinToInterrupt(RB),
        encoderR,
        CHANGE
    );

    // Cau hinh I2C

    Wire.begin();

    Wire.setClock(100000UL);

    Wire.setWireTimeout(25000UL, true);

    delay(1000);

    // Tieu de CSV

    if (CSV) {

        Serial.println(F(
            "timestamp_us,"
            "tick_L,tick_R,"
            "ax,ay,az,"
            "gx,gy,gz,"
            "lax,lay,laz,"
            "qw,qx,qy,qz,"
            "heading,"
            "gyroCal,accCal"
        ));
    }
}

// ================= LOOP =================

void loop() {

    // Tu khoi tao hoac ket noi lai IMU

    if (!ready) {

        ready = initIMU();

        if (!ready) {

            Serial.println(
                F("# BNO055 init failed, retry")
            );

            delay(1000);

            return;
        }

        errors = 0;

        first = true;

        lastSample = micros() - PERIOD;
    }

    // Quan ly chu ky lay mau

    uint32_t now = micros();

    if (now - lastSample < PERIOD) {
        return;
    }

    lastSample = now;

    // Thu thap du lieu

    if (!sampleIMU()) {

        Serial.println(
            F("# IMU sample failed")
        );

        if (++errors >= 3) {
            ready = false;
        }

        return;
    }

    errors = 0;

    // CSV: xuat tat ca mau
    // Monitor: hien thi moi 500 ms

    if (CSV || first || t - lastPrint >= 500000UL) {

        printSample();

        lastPrint = t;

        first = false;
    }
}