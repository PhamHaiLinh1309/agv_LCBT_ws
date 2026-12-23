#include <Arduino.h>

// ================= KHAI BAO CHAN =================

const byte EN_TRAI_A = 2;
const byte EN_TRAI_B = 3;

const byte EN_PHAI_A = 18;
const byte EN_PHAI_B = 19;

// Chan Enable BTS7960
const byte TRAI_REN = 22;
const byte TRAI_LEN = 23;
const byte PHAI_REN = 24;
const byte PHAI_LEN = 25;

// ================= THONG SO THI NGHIEM =================

const int SO_VONG = 10;
const float TI_SO_TRUYEN = 45.0;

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

// ================= NGAT ENCODER =================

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

// ================= DOC ENCODER =================

void docEncoder(long &trai, long &phai) {
    noInterrupts();

    trai = xungTrai;
    phai = xungPhai;

    interrupts();
}

// ================= RESET ENCODER =================

void resetEncoder() {
    noInterrupts();

    xungTrai = 0;
    xungPhai = 0;

    interrupts();

    Serial.println("Da reset Encoder ve 0");
}

// ================= TINH DO PHAN GIAI =================

void tinhKetQua(const char *ten, long xung) {
    Serial.println();
    Serial.println(ten);

    if (xung == 0) {
        Serial.println("Khong co xung");
        return;
    }

    float CPR = abs(xung) / (float)SO_VONG;

    float PPR = CPR / (4.0 * TI_SO_TRUYEN);

    float doPhanGiai = 360.0 / CPR;

    Serial.print("Tong so dem: ");
    Serial.println(xung);

    Serial.print("So dem/vong banh xe: ");
    Serial.println(CPR, 3);

    Serial.print("PPR uoc tinh truoc hop so: ");
    Serial.println(PPR, 3);

    Serial.print("Do phan giai (do/count): ");
    Serial.println(doPhanGiai, 6);
}

// ================= SETUP =================

void setup() {
    Serial.begin(115200);

    // Vo hieu hoa driver dong co
    pinMode(TRAI_REN, OUTPUT);
    pinMode(TRAI_LEN, OUTPUT);
    pinMode(PHAI_REN, OUTPUT);
    pinMode(PHAI_LEN, OUTPUT);

    digitalWrite(TRAI_REN, LOW);
    digitalWrite(TRAI_LEN, LOW);
    digitalWrite(PHAI_REN, LOW);
    digitalWrite(PHAI_LEN, LOW);

    // Cau hinh Encoder
    pinMode(EN_TRAI_A, INPUT_PULLUP);
    pinMode(EN_TRAI_B, INPUT_PULLUP);

    pinMode(EN_PHAI_A, INPUT_PULLUP);
    pinMode(EN_PHAI_B, INPUT_PULLUP);

    // Doc trang thai ban dau
    trangThaiTrai =
        (digitalRead(EN_TRAI_A) << 1) |
         digitalRead(EN_TRAI_B);

    trangThaiPhai =
        (digitalRead(EN_PHAI_A) << 1) |
         digitalRead(EN_PHAI_B);

    // Ngat x4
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

    Serial.println("===== DO DO PHAN GIAI ENCODER =====");
    Serial.println("r : Reset Encoder");
    Serial.println("k : Tinh ket qua sau 10 vong");
    Serial.println("p : Bat/tat hien thi lien tuc");
}

// ================= LOOP =================

unsigned long thoiGian = 0;
bool hienThi = true;

void loop() {
    long trai, phai;

    if (Serial.available()) {
        char lenh = Serial.read();

        switch (lenh) {

            case 'r':
                resetEncoder();
                hienThi = true;
                break;

            case 'p':
                hienThi = !hienThi;
                break;

            case 'k':
                hienThi = false;

                docEncoder(trai, phai);

                Serial.println();
                Serial.println("===== KET QUA THI NGHIEM =====");

                tinhKetQua("ENCODER TRAI", trai);
                tinhKetQua("ENCODER PHAI", phai);

                Serial.println("=============================");
                break;
        }
    }

    if (hienThi && millis() - thoiGian >= 200) {
        thoiGian = millis();

        docEncoder(trai, phai);

        Serial.print("Trai: ");
        Serial.print(trai);

        Serial.print(" | Phai: ");
        Serial.println(phai);
    }
}