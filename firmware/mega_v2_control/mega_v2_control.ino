// Mega 2560 + two BTS7960. USB only, 115200 8N1.
#include <Arduino.h>

const byte LIMIT_PWM = 60;
const unsigned long TIMEOUT_MS = 200;
bool armed = false;
unsigned long lastFrame = 0, lastHello = 0;
char packet[8];
byte count = 0;

void stopMotors() {
  armed = false;
  for (byte pin = 22; pin <= 25; ++pin) digitalWrite(pin, LOW);
  for (byte pin = 5; pin <= 8; ++pin) analogWrite(pin, 0);
}

void wheel(byte forward, byte reverse, byte enable, int pwm) {
  if (pwm == 0) {
    digitalWrite(enable, LOW);
    digitalWrite(enable + 1, LOW);
  }
  analogWrite(pwm >= 0 ? reverse : forward, 0);
  analogWrite(pwm >= 0 ? forward : reverse, abs(pwm));
  if (pwm != 0) {
    digitalWrite(enable, HIGH);
    digitalWrite(enable + 1, HIGH);
  }
}

int hexByte(byte offset) {
  int value = 0;
  for (byte i = offset; i < offset + 2; i++) {
    char c = packet[i];
    value *= 16;
    if (c >= '0' && c <= '9') value += c - '0';
    else if (c >= 'A' && c <= 'F') value += c - 'A' + 10;
    else return -1;
  }
  return value;
}

void processFrame() {
  if (count != 8 || packet[0] != '!') return stopMotors();
  const char mode = packet[1];
  const int a = hexByte(2), b = hexByte(4);
  if (a < 0 || b < 0 || hexByte(6) != (mode ^ a ^ b)) return stopMotors();
  const int left = a - 128, right = b - 128;
  if (mode == 'A' && !left && !right) {
    stopMotors();
    armed = true;
  } else if (mode == 'D' && armed && abs(left) <= LIMIT_PWM && abs(right) <= LIMIT_PWM) {
    wheel(6, 5, 22, left);
    wheel(7, 8, 24, right);
  } else {
    return stopMotors();
  }
  lastFrame = millis();
}

void setup() {
  for (byte pin = 22; pin <= 25; ++pin) {
    digitalWrite(pin, LOW);
    pinMode(pin, OUTPUT);
  }
  for (byte pin = 5; pin <= 8; ++pin) pinMode(pin, OUTPUT);
  stopMotors();
  Serial.begin(115200);
}

void loop() {
  unsigned long now = millis();
  if (armed && now - lastFrame >= TIMEOUT_MS) {
    stopMotors();
    count = 0;
  }
  if (!armed && now - lastHello >= 1000) {
    Serial.print(F("LCBT-PAD-1\n"));
    lastHello = now;
  }
  if (Serial.available()) {
    const char c = Serial.read();
    if (c == '\n') {
      processFrame();
      count = 0;
    } else if (count < sizeof(packet)) {
      packet[count++] = c;
    } else {
      stopMotors();
      count = 0;
    }
  }
}
