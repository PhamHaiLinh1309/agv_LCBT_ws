// Test BNO055 tren Arduino Mega 2560. Serial 115200, ket thuc lenh bang Enter.
// P: in mot mau. U: bat in 1 Hz. X: dung in. Chi dung IMUPLUS.
#include <Arduino.h>
#include <Wire.h>
#include <ctype.h>

byte addrIMU = 0, modeIMU = 0;
bool phatIMU = false;
unsigned long mocIMU = 0;
const unsigned int chuKyMs = 1000;
const byte IMUPLUS = 8;

bool docReg(byte reg, byte *buf, byte n) {
    Wire.clearWireTimeoutFlag();
    Wire.beginTransmission(addrIMU);
    Wire.write(reg);
    if (Wire.endTransmission(false) != 0) return false;
    if (Wire.requestFrom(addrIMU, n) != n || Wire.getWireTimeoutFlag()) return false;
    for (byte i=0; i<n; ++i) buf[i] = Wire.read();
    return true;
}

bool ghiReg(byte reg, byte v) {
    Wire.clearWireTimeoutFlag();
    Wire.beginTransmission(addrIMU);
    Wire.write(reg); Wire.write(v);
    return Wire.endTransmission() == 0 && !Wire.getWireTimeoutFlag();
}

bool kiemReg(byte reg, byte v) {
    byte b;
    return docReg(reg, &b, 1) && b == v;
}

void loiIMU() {
    phatIMU = false;
    modeIMU = 0;
    Serial.println(F("# LOI IMU: da tat truyen. Kiem tra I2C, gui lai P hoac U."));
}

bool chuyenMode(byte m) {
    if (!ghiReg(0x3D, m)) return false;
    delay(30); // Chi khi dung, cho BNO055 chuyen trang thai
    return kiemReg(0x3D, m);
}

void inCal(byte c) {
    Serial.print(F(" CAL[SYS,GYR,ACC,MAG]="));
    for (int i=6; i>=0; i-=2) {
        Serial.print((c >> i) & 3);
        if (i) Serial.print(',');
    }
}

void trangThaiIMU() {
    byte s[7]; // 35..3B
    if (!docReg(0x35,s,7) || !kiemReg(0x3D,modeIMU)) { loiIMU(); return; }
    Serial.print(F("# BNO055 0x")); Serial.print(addrIMU, HEX);
    Serial.print(' '); Serial.print(F("IMUPLUS")); inCal(s[0]);
    Serial.print(F(" SELF=0x")); Serial.print(s[1],HEX);
    Serial.print(F(" STATUS=")); Serial.print(s[4]);
    Serial.print(F(" ERR=")); Serial.println(s[5]);
    if (s[5] || s[4]==1 || s[6]!=0) loiIMU();
}

void khoiTaoIMU() {
    phatIMU = false; modeIMU = 0;
    byte found=0;
    for (byte a=0x28; a<=0x29; ++a) {
        addrIMU=a;
        if (kiemReg(0,0xA0)) {
            if (found) {Serial.println(F("# Co hai BNO055. Chi noi mot module.")); return;}
            found=a;
        }
    }
    addrIMU=found;
    // UNIT_SEL=0: m/s2, deg/s, deg, C, Windows orientation.
    if (!found || !ghiReg(7,0) || !chuyenMode(0) || !ghiReg(0x3E,0)) {
        loiIMU(); return;
    }
    delay(15);
    if (!ghiReg(0x3B,0) || !kiemReg(0x3B,0) || !chuyenMode(IMUPLUS)) {
        loiIMU(); return;
    }
    modeIMU=IMUPLUS;
    trangThaiIMU();
}

int16_t so16(const byte *p) {
    return int16_t(uint16_t(p[0]) | (uint16_t(p[1])<<8));
}

void inVector(const byte *p, byte n, float scale, byte digits) {
    for (byte i=0; i<n; ++i) {
        if (i) Serial.print(',');
        Serial.print(so16(p+2*i)/scale, digits);
    }
}

// Cac lan doc lien tiep, khong phai anh chup nguyen tu. t_us la luc bat dau doc.
void inMauIMU() {
    byte a[18], b[28], s[5];
    unsigned long t=micros();
    if (!docReg(0x08,a,18) || !docReg(0x1A,b,28) || !docReg(0x39,s,5) ||
        s[1] || s[2]!=0 || s[4]!=modeIMU || s[0]==1) {loiIMU();return;}
    if (s[0]!=5) {
        Serial.print(F("# IMU chua san sang STATUS=")); Serial.println(s[0]);return;
    }
    float norm2=0;
    for (byte i=6;i<14;i+=2) {float v=so16(b+i)/16384.0f; norm2+=v*v;}
    if (norm2<0.90f || norm2>1.10f) {Serial.println(F("# Bo mau: quaternion bat thuong"));return;}
    Serial.print(F("----- ")); Serial.print(F("IMUPLUS"));
    Serial.print(F(" | t_us=")); Serial.println(t);
    Serial.print(F("ACC  xyz (m/s2)  ")); inVector(a,3,100,2); Serial.println();
    Serial.print(F("GYR  xyz (deg/s) ")); inVector(a+12,3,16,4); Serial.println();
    Serial.print(F("Heading (deg)    ")); Serial.println(so16(b)/16.0f,4);
    Serial.print(F("Roll,Pitch (deg) ")); inVector(b+2,2,16,4); Serial.println();
    Serial.print(F("QUAT wxyz        ")); inVector(b+6,4,16384,5); Serial.println();
    Serial.print(F("LIN  xyz (m/s2)  ")); inVector(b+14,3,100,2); Serial.println();
    Serial.print(F("GRAV xyz (m/s2)  ")); inVector(b+20,3,100,2); Serial.println();
    inCal(b[27]); Serial.println();
    Serial.print(F("Temp (C)         ")); Serial.println(int(int8_t(b[26])));
    Serial.println();
}

// ================= LENH SERIAL =================
void docLenh() {
    while (Serial.available()) {
        int c = toupper(Serial.read());
        if (c == '\r' || c == '\n' || c == ' ') continue;
        if (c == 'X') {
            phatIMU = false;
            Serial.println(F("# Da dung in"));
            continue;
        }
        if (c != 'P' && c != 'U') {
            Serial.println(F("# P: mot mau | U: lien tuc | X: dung"));
            continue;
        }
        if (!modeIMU) khoiTaoIMU();
        if (!modeIMU) continue;
        phatIMU = (c == 'U');
        mocIMU = millis();
        inMauIMU();
    }
}

void setup() {
    // Theo so do xe hien tai: giu 4 chan enable BTS7960 o LOW.
    for (byte pin=22;pin<=25;++pin) {
        digitalWrite(pin,LOW);
        pinMode(pin,OUTPUT);
    }
    Serial.begin(115200);
    Wire.begin();
    Wire.setClock(100000UL);
    Wire.setWireTimeout(3000UL,true);
    delay(800); // Cho BNO055 khoi dong sau khi cap nguon.
    khoiTaoIMU();
    Serial.println(F("# P: mot mau | U: lien tuc 1 Hz | X: dung"));
}

void loop() {
    docLenh();
    if (phatIMU && modeIMU && millis()-mocIMU>=chuKyMs) {
        mocIMU=millis();
        inMauIMU();
    }
}
