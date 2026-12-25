// Pins and sizes. The wiring is docs/sand-pet/hardware/PLAN.md (board set sandpet-s3-t19).
#pragma once

#define PIN_LCD_SCK 12
#define PIN_LCD_MOSI 11
#define PIN_LCD_CS 10
#define PIN_LCD_DC 9
#define PIN_LCD_RST 8
#define PIN_LCD_BLK 7
// 0 = leave BLK floating. Set 1 only after measuring that BLK is a control input, not the LEDs themselves.
#define BACKLIGHT_DRIVE 0
#define LCD_HZ 40000000
#define LCD_X_GAP 35  // a 170 px panel sits in the middle of the controller's 240 columns
#define LCD_Y_GAP 0

#define PIN_SDA 4
#define PIN_SCL 5
#define PIN_IMU_INT 6  // wired, not used yet
// Which accelerometer axis points right and which down on the screen: 0 = X, 1 = Y, 2 = Z; sign +1 or -1.
// Depends on how the GY-521 is glued in. Check with the serial line "imu".
#define IMU_RIGHT_AXIS 0
#define IMU_RIGHT_SIGN 1
#define IMU_DOWN_AXIS 1
#define IMU_DOWN_SIGN 1

#define PIN_BTN_STROKE 15
#define PIN_BTN_FEED 16
#define PIN_BTN_PLAY 17
#define PIN_BTN_REST 18
