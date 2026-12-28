# Outdoor Sim

Game simulator outdoor untuk Android: **Bersepeda**, **Muncak**, **Lari Jogging**.
HTML5 canvas dibungkus Capacitor; APK dibuild oleh GitHub Actions (workflow "Build Outdoor Sim APK", artifact `OutdoorSim-APK`).

- `www/js/logic.js`: logika murni ketiga game (diuji `npm test`)
- `www/js/draw.js`: penggambaran; `www/js/game.js`: menu, tombol, loop, rekor
- `scripts/make-icons.py`: pembuat ikon; `scripts/configure-android.mjs`: pengaturan proyek Android
