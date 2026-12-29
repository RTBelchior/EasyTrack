
#include <NimBLEDevice.h>

#define SERVICE_UUID "12345678-1234-1234-1234-123456789000"
#define CHARACTERISTIC_UUID "12345678-1234-1234-1234-123456789001"

static NimBLEAdvertisedDevice* dispositivoEncontrado = nullptr;
static NimBLEClient* cliente = nullptr;

bool ligado = false;

class EasyTrackCallbacks : public NimBLEScanCallbacks {

  void onResult(const NimBLEAdvertisedDevice* device) override {

    if (device->isAdvertisingService(NimBLEUUID(SERVICE_UUID))) {

      Serial.println("Pulseira encontrada!");

      dispositivoEncontrado =
        new NimBLEAdvertisedDevice(*device);

      NimBLEDevice::getScan()->stop();
    }
  }
};

class EasyTrackClientCallbacks : public NimBLEClientCallbacks {

  void onDisconnect(NimBLEClient* client, int reason) override {
    ligado = false;
    Serial.println("Pulseira desligada!");
  }
};

void receberDados(
  NimBLERemoteCharacteristic* characteristic,
  uint8_t* data,
  size_t length,
  bool isNotify
) {
  String mensagem = "";

  for (size_t i = 0; i < length; i++) {
    mensagem += (char)data[i];
  }

  Serial.println();
  Serial.println("====== MEDICAO RECEBIDA ======");
  Serial.println(mensagem);
  Serial.println("==============================");
}

void ligarPulseira() {

  if (dispositivoEncontrado == nullptr) return;

  cliente = NimBLEDevice::createClient();
  cliente->setClientCallbacks(new EasyTrackClientCallbacks(), true);

  Serial.println("A ligar a pulseira...");

  if (!cliente->connect(dispositivoEncontrado)) {
    Serial.println("Erro ao ligar!");
    NimBLEDevice::deleteClient(cliente);
    cliente = nullptr;
    dispositivoEncontrado = nullptr;
    return;
  }

  Serial.println("Ligacao estabelecida!");

  NimBLERemoteService* servico =
    cliente->getService(SERVICE_UUID);

  if (servico == nullptr) {
    Serial.println("Servico nao encontrado!");
    cliente->disconnect();
    return;
  }

  NimBLERemoteCharacteristic* caracteristica =
    servico->getCharacteristic(CHARACTERISTIC_UUID);

  if (caracteristica == nullptr) {
    Serial.println("Caracteristica nao encontrada!");
    cliente->disconnect();
    return;
  }

  if (caracteristica->canNotify()) {

    if (caracteristica->subscribe(true, receberDados)) {
      Serial.println("Rececao de notificacoes ativa!");
      ligado = true;
    } else {
      Serial.println("Erro ao subscrever notificacoes!");
      cliente->disconnect();
    }
  }
}

void setup() {

  Serial.begin(115200);
  delay(1000);

  Serial.println("EASYTRACK - CONSOLA");

  NimBLEDevice::init("");

  NimBLEScan* scan = NimBLEDevice::getScan();

  scan->setScanCallbacks(new EasyTrackCallbacks(), false);
  scan->setActiveScan(true);
  scan->setInterval(100);
  scan->setWindow(100);

  scan->start(0, false, true);

  Serial.println("A procurar pulseiras...");
}

void loop() {

  if (dispositivoEncontrado != nullptr && !ligado) {
    ligarPulseira();
  }

  delay(500);
}
