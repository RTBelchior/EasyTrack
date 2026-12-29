
#include <Wire.h>
#include <NimBLEDevice.h>
#include "DFRobot_BloodOxygen_S.h"

// ==========================================
// CONFIGURACAO DO EASYTRACK
// ==========================================

#define DEVICE_NAME "EasyTrack-001"

#define SERVICE_UUID "12345678-1234-1234-1234-123456789000"
#define CHARACTERISTIC_UUID "12345678-1234-1234-1234-123456789001"

#define I2C_ADDRESS 0x57

#define LED_R D0
#define LED_G D1
#define LED_B D2

#define FC_NORMAL 100
#define FC_ELEVADA 150

DFRobot_BloodOxygen_S_I2C sensor(&Wire, I2C_ADDRESS);

NimBLECharacteristic* pCharacteristic = nullptr;

// ==========================================
// LED RGB
// ==========================================

void desligarLED() {
  digitalWrite(LED_R, LOW);
  digitalWrite(LED_G, LOW);
  digitalWrite(LED_B, LOW);
}

void atualizarLED(int fc) {

  if (fc <= 0 || fc > 220) {
    desligarLED();
    Serial.println("LED: Apagado");
  }
  else if (fc < FC_NORMAL) {
    digitalWrite(LED_R, LOW);
    digitalWrite(LED_G, HIGH);
    digitalWrite(LED_B, LOW);
    Serial.println("LED: VERDE");
  }
  else if (fc <= FC_ELEVADA) {
    digitalWrite(LED_R, HIGH);
    digitalWrite(LED_G, HIGH);
    digitalWrite(LED_B, LOW);
    Serial.println("LED: AMARELO");
  }
  else {
    digitalWrite(LED_R, HIGH);
    digitalWrite(LED_G, LOW);
    digitalWrite(LED_B, LOW);
    Serial.println("LED: VERMELHO");
  }
}

// ==========================================
// INICIALIZAR BLE
// ==========================================

void iniciarBLE() {

  NimBLEDevice::init(DEVICE_NAME);

  NimBLEServer* pServer = NimBLEDevice::createServer();

  NimBLEService* pService =
    pServer->createService(SERVICE_UUID);

  pCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID,
    NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY
  );

  pCharacteristic->setValue("A aguardar medicao");

  pService->start();

  NimBLEAdvertising* pAdvertising =
    NimBLEDevice::getAdvertising();

  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->start();

  Serial.println("BLE iniciado!");
}

// ==========================================
// ENVIAR MEDICAO
// ==========================================

void enviarMedicaoBLE(int fc, int spo2) {

  String dados = "FC:" + String(fc) +
                 ",SPO2:" + String(spo2);

  pCharacteristic->setValue(dados.c_str());
  pCharacteristic->notify();

  Serial.println("BLE enviado: " + dados);
}

// ==========================================
// SETUP
// ==========================================

void setup() {

  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("================================");
  Serial.println("       EASYTRACK - PULSEIRA");
  Serial.println("================================");

  // Configurar LEDs
  pinMode(LED_R, OUTPUT);
  pinMode(LED_G, OUTPUT);
  pinMode(LED_B, OUTPUT);

  desligarLED();

  // Inicializar I2C
  Wire.begin(D4, D5);

  // Inicializar sensor
  Serial.println("A iniciar sensor DFRobot...");

  while (!sensor.begin()) {
    Serial.println("Erro ao iniciar sensor! A tentar novamente...");
    delay(2000);
  }

  sensor.sensorStartCollect();

  Serial.println("Sensor iniciado com sucesso!");

  // Inicializar BLE
  iniciarBLE();
}

// ==========================================
// LOOP
// ==========================================

void loop() {

  sensor.getHeartbeatSPO2();

  int fc = sensor._sHeartbeatSPO2.Heartbeat;
  int spo2 = sensor._sHeartbeatSPO2.SPO2;

  bool fcValida = (fc > 0 && fc <= 220);
  bool spo2Valido = (spo2 >= 70 && spo2 <= 100);

  Serial.println("--------------------------------");

  if (fcValida) {
    Serial.print("FC: ");
    Serial.print(fc);
    Serial.println(" bpm");

    atualizarLED(fc);
  }
  else {
    Serial.println("FC: Sem leitura valida");
    desligarLED();
  }

  if (spo2Valido) {
    Serial.print("SpO2: ");
    Serial.print(spo2);
    Serial.println("%");
  }
  else {
    Serial.println("SpO2: Sem leitura valida");
  }

  if (fcValida && spo2Valido) {
    enviarMedicaoBLE(fc, spo2);
  }
  else {
    Serial.println("Medicao nao enviada: dados invalidos");
  }

  delay(4000);
}
