// Kiểm thử IMU độc lập trên Mega 2560. Thư viện Adafruit BNO055 1.6.4.
#include "imu.h"

constexpr bool CSV = false;           // false: bảng dễ đọc, true: mỗi mẫu một dòng
constexpr uint32_t BAUD = 115200UL;
constexpr uint32_t SAMPLE_US = 50000UL;   // mục tiêu 20 Hz
constexpr uint32_t DISPLAY_US = 500000UL; // mục tiêu 2 Hz ở chế độ bảng

constexpr uint8_t MAX_ERRORS = 3;
constexpr uint8_t ENABLE_PINS[] = {22, 23, 24, 25};
ImuSample sample;

void header() {
    if (!CSV) {
        Serial.println(F("# BNO055 IMUPLUS | 115200 baud"));
        return;
    }
    Serial.println(F("timestamp_us,ax,ay,az,gx,gy,gz,heading,roll,pitch,qw,qx,qy,qz,lax,lay,laz,gravX,gravY,gravZ,sysCal,gyroCal,accCal,magCal,temp"));
}

void group(const __FlashStringHelper *label,const float *p,uint8_t n,uint8_t decimals) {
    if (!CSV) Serial.print(label);
    for (uint8_t i=0;i<n;i++) {
        Serial.print(CSV ? ',' : ' ');
        Serial.print(p[i],decimals);
    }
    if (!CSV) Serial.println();
}

void printSample(uint32_t t,const ImuSample &s) {
    if (!CSV) Serial.print(F("----- t_us="));
    Serial.print(t);

    if (!CSV) Serial.println();
    group(F("ACC  xyz (m/s2)  "),s.acc,3,2);
    group(F("GYR  xyz (deg/s) "),s.gyro,3,4);

    group(F("H/R/P (deg)      "),s.euler,3,4);
    group(F("QUAT wxyz        "),s.quat,4,6);
    group(F("LIN  xyz (m/s2)  "),s.linear,3,2);
    group(F("GRAV xyz (m/s2)  "),s.gravity,3,2);
    if (!CSV) Serial.print(F("CAL "));

    if (CSV) Serial.print(','); else Serial.print(F("SYS="));
    Serial.print(s.sysCal);
    if (CSV) Serial.print(','); else Serial.print(F(" GYR="));
    Serial.print(s.gyroCal);
    if (CSV) Serial.print(','); else Serial.print(F(" ACC="));
    Serial.print(s.accCal);

    if (CSV) Serial.print(','); else Serial.print(F(" MAG="));
    Serial.print(s.magCal);
    if (CSV) Serial.print(','); else Serial.print(F("  TEMP(C)="));
    Serial.print(int(s.tempC));
    Serial.println();
}


void error(const __FlashStringHelper *reason) {
    Serial.print(F("# t_us="));
    Serial.print(micros());
    Serial.print(F(" ERROR="));
    Serial.println(reason);
}

bool ready=false, firstSample=true;
uint8_t consecutiveErrors=0;
uint32_t lastRead=0, lastDisplay=0;

void setup() {
    // Giữ BTS7960 ở trạng thái vô hiệu hóa theo sơ đồ chân của xe.
    for (uint8_t pin:ENABLE_PINS) {
        digitalWrite(pin,LOW);
        pinMode(pin,OUTPUT);
    }
    Serial.begin(BAUD);
    delay(1000);
    header();
}

void loop() {
    if (!ready) {
        const auto init=bno::begin();
        if (init != nullptr) {
            error(init);
            delay(1000);
            return;
        }
        ready=true;
        consecutiveErrors=0;
        firstSample=true;
        lastRead=micros()-SAMPLE_US;
    }

    if (uint32_t(micros()-lastRead)<SAMPLE_US) return;
    lastRead=micros();

    const auto result=bno::read(sample);
    if (result != nullptr) {
        error(result);
        if (++consecutiveErrors>=MAX_ERRORS) {
            ready=false;
            delay(1000);
        }
        return;
    }
    consecutiveErrors=0;
    if (CSV || firstSample || uint32_t(lastRead-lastDisplay)>=DISPLAY_US) {
        printSample(lastRead,sample);
        lastDisplay=lastRead;
        firstSample=false;
    }
}
