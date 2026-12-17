# Alerts guide

PulseSense raises alerts when readings cross thresholds that you set per motor.

## Setting up an overheating alert

Open the motor in the app, go to Alerts, and choose Temperature. Set a warning threshold and a critical threshold in degrees Celsius. A common starting point is a warning at 70 °C and critical at 85 °C, but always follow the motor manufacturer's rating. Choose who gets notified by email, SMS or the mobile app.

## Vibration alerts

Vibration alerts use velocity in mm/s RMS. The app suggests thresholds based on the motor's power rating and mounting. You can also turn on Learning mode for 7 days, after which PulseSense sets thresholds from the motor's normal behaviour.

## Alert fatigue

To avoid too many notifications, an alert only fires after two readings in a row cross the threshold. Alerts that are acknowledged are snoozed for 4 hours by default.
