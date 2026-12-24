// Sand pet on an ESP32-S3: the screen, the four buttons, the MPU6050 and the saved life. The pet itself is in the
// other files and knows nothing of the board. Build: see ../README.md.
#include <Preferences.h>
#include <Wire.h>

#include "config.h"
#include "driver/spi_master.h"
#include "esp_heap_caps.h"
#include "esp_lcd_panel_io.h"
#include "esp_lcd_panel_ops.h"
#include "esp_lcd_panel_vendor.h"
#include "render.h"

static Pet *pet;
static Grain *grains;
static uint16_t *fb;
static Preferences nvs;
static esp_lcd_panel_handle_t panel;
static SemaphoreHandle_t sent;
static bool haveImu = false;
static float simShake = 0;

static bool onSent(esp_lcd_panel_io_handle_t, esp_lcd_panel_io_event_data_t *, void *) {
  BaseType_t woke = pdFALSE;
  xSemaphoreGiveFromISR(sent, &woke);
  return woke == pdTRUE;
}

static void lcdBegin() {
  sent = xSemaphoreCreateBinary();
  xSemaphoreGive(sent);
  spi_bus_config_t bus = {};
  bus.sclk_io_num = PIN_LCD_SCK;
  bus.mosi_io_num = PIN_LCD_MOSI;
  bus.miso_io_num = -1;
  bus.quadwp_io_num = -1;
  bus.quadhd_io_num = -1;
  bus.max_transfer_sz = SCR_W * SCR_H * 2 + 8;
  ESP_ERROR_CHECK(spi_bus_initialize(SPI2_HOST, &bus, SPI_DMA_CH_AUTO));
  esp_lcd_panel_io_handle_t io;
  esp_lcd_panel_io_spi_config_t ioc = {};
  ioc.cs_gpio_num = (gpio_num_t)PIN_LCD_CS;
  ioc.dc_gpio_num = (gpio_num_t)PIN_LCD_DC;
  ioc.spi_mode = 0;
  ioc.pclk_hz = LCD_HZ;
  ioc.trans_queue_depth = 4;
  ioc.lcd_cmd_bits = 8;
  ioc.lcd_param_bits = 8;
  ioc.on_color_trans_done = onSent;
  ESP_ERROR_CHECK(esp_lcd_new_panel_io_spi((esp_lcd_spi_bus_handle_t)SPI2_HOST, &ioc, &io));
  esp_lcd_panel_dev_config_t pc = {};
  pc.reset_gpio_num = (gpio_num_t)PIN_LCD_RST;
  pc.rgb_ele_order = LCD_RGB_ELEMENT_ORDER_RGB;
  pc.bits_per_pixel = 16;
  ESP_ERROR_CHECK(esp_lcd_new_panel_st7789(io, &pc, &panel));
  esp_lcd_panel_reset(panel);
  esp_lcd_panel_init(panel);
  esp_lcd_panel_invert_color(panel, true);
  esp_lcd_panel_set_gap(panel, LCD_X_GAP, LCD_Y_GAP);
  esp_lcd_panel_disp_on_off(panel, true);
#if BACKLIGHT_DRIVE
  pinMode(PIN_LCD_BLK, OUTPUT);
  digitalWrite(PIN_LCD_BLK, HIGH);
#else
  pinMode(PIN_LCD_BLK, INPUT);
#endif
}

// ---- MPU6050: wake it, then read the accelerometer (+-2 g, 16384 a g)
static void imuBegin() {
  Wire.begin(PIN_SDA, PIN_SCL, 400000);
  Wire.beginTransmission(0x68);
  Wire.write(0x6B);
  Wire.write(0);
  haveImu = Wire.endTransmission() == 0;
}
static bool imuRead(float a[3]) {
  Wire.beginTransmission(0x68);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0 || Wire.requestFrom(0x68, 6) != 6) return false;
  for (int i = 0; i < 3; i++) {
    int16_t v = (int16_t)(Wire.read() << 8);
    v |= Wire.read();
    a[i] = v / 16384.0f;
  }
  return true;
}
static PetIn sense() {
  static float gx = 0, gy = 1, shake = 0;
  float a[3];
  if (haveImu && imuRead(a)) {
    // the accelerometer reads the push that holds it up, so "down" is its opposite
    float rx = -IMU_RIGHT_SIGN * a[IMU_RIGHT_AXIS], dy = -IMU_DOWN_SIGN * a[IMU_DOWN_AXIS];
    gx += (rx - gx) * 0.25f;
    gy += (dy - gy) * 0.25f;
    float m = sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    float s = clampf(fabsf(m - 1) - 0.15f, 0, 1);
    shake = fmaxf(s, shake * 0.9f);
  }
  PetIn in;
  in.gx = gx;
  in.gy = gy;
  in.shake = fmaxf(shake, simShake);
  simShake *= 0.95f;
  return in;
}

// ---- buttons: stroke, feed, play, rest. Play held a second turns the sand to water and back.
static const int BTN[4] = {PIN_BTN_STROKE, PIN_BTN_FEED, PIN_BTN_PLAY, PIN_BTN_REST};
static void buttons() {
  static uint32_t since[4];
  static bool down[4], done[4];
  for (int i = 0; i < 4; i++) {
    bool d = digitalRead(BTN[i]) == LOW;
    uint32_t ms = millis();
    if (d && !down[i] && ms - since[i] > 30) {
      down[i] = true;
      done[i] = false;
      since[i] = ms;
    }
    if (down[i] && i == 2 && !done[i] && ms - since[i] > 1000) {
      pet->toggleWater();
      done[i] = true;
    }
    if (!d && down[i] && ms - since[i] > 30) {
      down[i] = false;
      since[i] = ms;
      if (done[i]) continue;
      if (i == 0) pet->care(CARE_STROKE);
      if (i == 1) pet->care(CARE_FEED);
      if (i == 2) pet->care(CARE_PLAY);
      if (i == 3) pet->toggleRest();
    }
  }
}

// the same acts from the serial monitor, for a board with no buttons yet
static void serialActs() {
  static char line[16];
  static size_t n = 0;
  while (Serial.available()) {
    char c = Serial.read();
    if (c != '\n' && c != '\r') {
      if (n < sizeof line - 1) line[n++] = c;
      continue;
    }
    line[n] = 0;
    n = 0;
    if (!strcmp(line, "stroke")) pet->care(CARE_STROKE);
    else if (!strcmp(line, "feed")) pet->care(CARE_FEED);
    else if (!strcmp(line, "play")) pet->care(CARE_PLAY);
    else if (!strcmp(line, "rest")) pet->toggleRest();
    else if (!strcmp(line, "water")) pet->toggleWater();
    else if (!strcmp(line, "shake")) simShake = 1;
    else if (!strcmp(line, "imu")) {
      float a[3];
      if (haveImu && imuRead(a)) Serial.printf("imu x %.2f y %.2f z %.2f\n", a[0], a[1], a[2]);
      else Serial.println("imu not found");
    }
  }
}

static void save() {
  char json[320];
  if (dumpLife(pet->life, pet->now, json, sizeof json)) nvs.putString("life", json);
  pet->wantSave = false;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) pinMode(BTN[i], INPUT_PULLUP);
  grains = (Grain *)heap_caps_malloc(sizeof(Grain) * FIELD_MAX, MALLOC_CAP_INTERNAL);
  fb = (uint16_t *)heap_caps_malloc(SCR_W * SCR_H * 2, MALLOC_CAP_DMA | MALLOC_CAP_INTERNAL);
  pet = new Pet();
  if (!grains || !fb || !pet) {
    Serial.println("sandpet: out of memory");
    for (;;) delay(1000);
  }
  pet->init(grains, FIELD_MAX, esp_random());
  nvs.begin("sandpet", false);
  pet->load(nvs.getString("life", "").c_str());
  lcdBegin();
  imuBegin();
  Serial.printf("sandpet: imu %s, heap left %u\n", haveImu ? "ok" : "not found", (unsigned)ESP.getFreeHeap());
}

void loop() {
  static uint32_t next = 0, lastSave = 0, frames = 0, simUs = 0, drawUs = 0, waitUs = 0;
  const uint32_t FRAME_US = 33333;
  while ((int32_t)(micros() - next) < 0) delayMicroseconds(200);
  uint32_t t0 = micros();
  next = t0 + FRAME_US;
  buttons();
  serialActs();
  pet->step(1.0f / 30, sense());  // the last frame is still going out by DMA while this runs
  uint32_t t1 = micros();
  xSemaphoreTake(sent, portMAX_DELAY);
  uint32_t t2 = micros();
  renderFrame(*pet, fb);
  for (int i = 0; i < SCR_W * SCR_H; i++) fb[i] = __builtin_bswap16(fb[i]);  // the panel wants high byte first
  uint32_t t3 = micros();
  esp_lcd_panel_draw_bitmap(panel, 0, 0, SCR_W, SCR_H, fb);
  simUs += t1 - t0;
  waitUs += t2 - t1;
  drawUs += t3 - t2;
  if (++frames == 90) {
    Serial.printf("ms a frame: sim %.1f, wait %.1f, draw %.1f | level %d %s, out %d, bed %d\n", simUs / 90e3, waitUs / 90e3,
                  drawUs / 90e3, pet->level, FORM_NAME[pet->form], pet->field.out, pet->bed.count);
    frames = simUs = drawUs = waitUs = 0;
  }
  if ((pet->wantSave && millis() - lastSave > 5000) || millis() - lastSave > 60000) {
    save();
    lastSave = millis();
  }
}
