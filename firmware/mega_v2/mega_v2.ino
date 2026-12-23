#include <Arduino.h>

// ================= KHAI BAO CHAN =================

// Encoder
const byte EN_TRAI_A = 2;
const byte EN_TRAI_B = 3;
const byte EN_PHAI_A = 18;
const byte EN_PHAI_B = 19;

// BTS7960 trai
const byte TRAI_RPWM = 5;
const byte TRAI_LPWM = 6;
const byte TRAI_REN = 22;
const byte TRAI_LEN = 23;

// BTS7960 phai
const byte PHAI_RPWM = 7;
const byte PHAI_LPWM = 8;
const byte PHAI_REN = 24;
const byte PHAI_LEN = 25;

// Do dien ap
const byte VOLTAGE_ADC = A1;

// ================= CAU HINH =================

const float CPR_TRAI = 2062.0;
const float CPR_PHAI = 2062.0;

const int ENCODER_TRAI_SIGN = -1;
const int ENCODER_PHAI_SIGN = 1;

const bool DAO_CHIEU_TRAI = true;
const bool DAO_CHIEU_PHAI = false;

// Thong so thi nghiem
const int PWM_MAX = 255;
const int PWM_STEP = 10;

const unsigned long CHU_KY_MAU = 100;
const unsigned long THOI_GIAN_ON_DINH = 5000;
const unsigned long THOI_GIAN_MOI_MUC = 20000;

// ================= ENCODER =================

volatile long xungTrai = 0;
volatile long xungPhai = 0;

volatile byte trangThaiTrai = 0;
volatile byte trangThaiPhai = 0;

const int8_t bangDem[16] = {
     0, -1,  1,  0,
     1,  0,  0, -1,
    -1,  0,  0,  1,
     0,  1, -1,  0
};

void capNhatTrai() {
    byte moi = (digitalRead(EN_TRAI_A) << 1) |
                digitalRead(EN_TRAI_B);

    xungTrai += bangDem[(trangThaiTrai << 2) | moi];
    trangThaiTrai = moi;
}

void capNhatPhai() {
    byte moi = (digitalRead(EN_PHAI_A) << 1) |
                digitalRead(EN_PHAI_B);

    xungPhai += bangDem[(trangThaiPhai << 2) | moi];
    trangThaiPhai = moi;
}

void docEncoder(long &trai, long &phai) {
    noInterrupts();

    trai = xungTrai;
    phai = xungPhai;

    interrupts();

    trai *= ENCODER_TRAI_SIGN;
    phai *= ENCODER_PHAI_SIGN;
}

// ================= DIEU KHIEN DONG CO =================

void dungDongCo() {
    analogWrite(TRAI_RPWM, 0);
    analogWrite(TRAI_LPWM, 0);

    analogWrite(PHAI_RPWM, 0);
    analogWrite(PHAI_LPWM, 0);

    digitalWrite(TRAI_REN, LOW);
    digitalWrite(TRAI_LEN, LOW);

    digitalWrite(PHAI_REN, LOW);
    digitalWrite(PHAI_LEN, LOW);
}

void dongCoTrai(int pwm) {
    pwm = constrain(pwm, -255, 255);

    if (DAO_CHIEU_TRAI) {
        pwm = -pwm;
    }

    digitalWrite(TRAI_REN, HIGH);
    digitalWrite(TRAI_LEN, HIGH);

    if (pwm >= 0) {
        analogWrite(TRAI_LPWM, 0);
        analogWrite(TRAI_RPWM, pwm);
    } else {
        analogWrite(TRAI_RPWM, 0);
        analogWrite(TRAI_LPWM, -pwm);
    }
}

void dongCoPhai(int pwm) {
    pwm = constrain(pwm, -255, 255);

    if (DAO_CHIEU_PHAI) {
        pwm = -pwm;
    }

    digitalWrite(PHAI_REN, HIGH);
    digitalWrite(PHAI_LEN, HIGH);

    if (pwm >= 0) {
        analogWrite(PHAI_LPWM, 0);
        analogWrite(PHAI_RPWM, pwm);
    } else {
        analogWrite(PHAI_RPWM, 0);
        analogWrite(PHAI_LPWM, -pwm);
    }
}

void dieuKhienXe(int pwm) {
    if (pwm == 0) {
        dungDongCo();
        return;
    }

    dongCoTrai(pwm);
    dongCoPhai(pwm);
}

// ================= DO DIEN AP =================

float docDienAp() {
    int adc = analogRead(VOLTAGE_ADC);

    return adc * 5.0 / 1023.0 * 4.0;
}

// ================= BIEN THI NGHIEM =================

bool dangDo = false;

int chieuQuay = 1;
int pwmHienTai = 0;

unsigned long batDauMuc = 0;
unsigned long lanLayMau = 0;

long xungTraiCu = 0;
long xungPhaiCu = 0;

float tongRPMTrai = 0;
float tongRPMPhai = 0;
float tongDienAp = 0;

float tongBinhPhuongTrai = 0;
float tongBinhPhuongPhai = 0;

int soMau = 0;

// ================= BAT DAU MOT MUC PWM =================

void batDauMucPWM() {
    tongRPMTrai = 0;
    tongRPMPhai = 0;
    tongDienAp = 0;

    tongBinhPhuongTrai = 0;
    tongBinhPhuongPhai = 0;

    soMau = 0;

    dieuKhienXe(chieuQuay * pwmHienTai);

    docEncoder(xungTraiCu, xungPhaiCu);

    batDauMuc = millis();
    lanLayMau = batDauMuc;
}

// ================= BAT DAU THI NGHIEM =================

void batDauThiNghiem(int chieu) {
    if (dangDo) return;

    chieuQuay = chieu;
    pwmHienTai = 0;
    dangDo = true;

    Serial.println();
    Serial.println("===== KHAO SAT PWM - RPM =====");

    Serial.println(
        "PWM,RPM_TRAI,RPM_PHAI,CHENH_LECH,"
        "STD_TRAI,STD_PHAI,DIEN_AP,SO_MAU"
    );

    batDauMucPWM();
}

// ================= XUAT KET QUA =================

void xuatKetQua() {
    if (soMau < 2) {
        Serial.println("Khong du mau");
        return;
    }

    float rpmTraiTB = tongRPMTrai / soMau;
    float rpmPhaiTB = tongRPMPhai / soMau;

    float dienApTB = tongDienAp / soMau;

    float chenhLech = rpmTraiTB - rpmPhaiTB;

    float phuongSaiTrai =
        (tongBinhPhuongTrai -
         tongRPMTrai * tongRPMTrai / soMau)
         / (soMau - 1);

    float phuongSaiPhai =
        (tongBinhPhuongPhai -
         tongRPMPhai * tongRPMPhai / soMau)
         / (soMau - 1);

    float stdTrai = sqrt(max(0.0f, phuongSaiTrai));
    float stdPhai = sqrt(max(0.0f, phuongSaiPhai));

    Serial.print(chieuQuay * pwmHienTai);
    Serial.print(",");

    Serial.print(rpmTraiTB, 3);
    Serial.print(",");

    Serial.print(rpmPhaiTB, 3);
    Serial.print(",");

    Serial.print(chenhLech, 3);
    Serial.print(",");

    Serial.print(stdTrai, 3);
    Serial.print(",");

    Serial.print(stdPhai, 3);
    Serial.print(",");

    Serial.print(dienApTB, 3);
    Serial.print(",");

    Serial.println(soMau);
}

// ================= XU LY THI NGHIEM =================

void xuLyThiNghiem() {
    if (!dangDo) return;

    unsigned long hienTai = millis();

    unsigned long dt = hienTai - lanLayMau;
    unsigned long thoiGianChay = hienTai - batDauMuc;

    if (dt >= CHU_KY_MAU) {
        long trai, phai;

        docEncoder(trai, phai);

        long deltaTrai = trai - xungTraiCu;
        long deltaPhai = phai - xungPhaiCu;

        float rpmTrai =
            deltaTrai * 60000.0 / (CPR_TRAI * dt);

        float rpmPhai =
            deltaPhai * 60000.0 / (CPR_PHAI * dt);

        // Chi lay mau sau giai doan qua do

        if (lanLayMau - batDauMuc >= THOI_GIAN_ON_DINH) {
            tongRPMTrai += rpmTrai;
            tongRPMPhai += rpmPhai;

            tongBinhPhuongTrai += rpmTrai * rpmTrai;
            tongBinhPhuongPhai += rpmPhai * rpmPhai;

            tongDienAp += docDienAp();

            soMau++;
        }

        xungTraiCu = trai;
        xungPhaiCu = phai;

        lanLayMau = hienTai;
    }

    // Chuyen sang muc PWM tiep theo

    if (thoiGianChay >= THOI_GIAN_MOI_MUC) {

        xuatKetQua();

        if (pwmHienTai >= PWM_MAX) {
            dungDongCo();
            dangDo = false;

            Serial.println("===== HOAN THANH =====");
            return;
        }

        pwmHienTai += PWM_STEP;

        if (pwmHienTai > PWM_MAX) {
            pwmHienTai = PWM_MAX;
        }

        batDauMucPWM();
    }
}

// ================= SETUP =================

void setup() {
    Serial.begin(115200);

    // Driver dong co

    pinMode(TRAI_RPWM, OUTPUT);
    pinMode(TRAI_LPWM, OUTPUT);
    pinMode(TRAI_REN, OUTPUT);
    pinMode(TRAI_LEN, OUTPUT);

    pinMode(PHAI_RPWM, OUTPUT);
    pinMode(PHAI_LPWM, OUTPUT);
    pinMode(PHAI_REN, OUTPUT);
    pinMode(PHAI_LEN, OUTPUT);

    dungDongCo();

    // Encoder

    pinMode(EN_TRAI_A, INPUT_PULLUP);
    pinMode(EN_TRAI_B, INPUT_PULLUP);

    pinMode(EN_PHAI_A, INPUT_PULLUP);
    pinMode(EN_PHAI_B, INPUT_PULLUP);

    trangThaiTrai =
        (digitalRead(EN_TRAI_A) << 1) |
         digitalRead(EN_TRAI_B);

    trangThaiPhai =
        (digitalRead(EN_PHAI_A) << 1) |
         digitalRead(EN_PHAI_B);

    attachInterrupt(
        digitalPinToInterrupt(EN_TRAI_A),
        capNhatTrai, CHANGE
    );

    attachInterrupt(
        digitalPinToInterrupt(EN_TRAI_B),
        capNhatTrai, CHANGE
    );

    attachInterrupt(
        digitalPinToInterrupt(EN_PHAI_A),
        capNhatPhai, CHANGE
    );

    attachInterrupt(
        digitalPinToInterrupt(EN_PHAI_B),
        capNhatPhai, CHANGE
    );

    Serial.println("===== THI NGHIEM PWM - RPM =====");
    Serial.println("w : Khao sat chieu tien");
    Serial.println("s : Khao sat chieu lui");
    Serial.println("x : Dung khan cap");
}

// ================= LOOP =================

void loop() {
    while (Serial.available()) {
        char lenh = Serial.read();

        switch (lenh) {

            case 'w':
                batDauThiNghiem(1);
                break;

            case 's':
                batDauThiNghiem(-1);
                break;

            case 'x':
                dungDongCo();
                dangDo = false;
                Serial.println("DA DUNG");
                break;
        }
    }

    xuLyThiNghiem();
}