// Menyesuaikan proyek Android hasil `npx cap add android`: mendatar (landscape), layar penuh, layar tetap menyala, ikon.
import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, readdirSync } from 'node:fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
const gradlePath = 'android/app/build.gradle';
for (const p of [manifestPath, gradlePath]) if (!existsSync(p)) { console.error(`::error::${p} tidak ditemukan.`); process.exit(1); }

let m = readFileSync(manifestPath, 'utf8');
const app = m.match(/<application\b[^>]*>/);
if (!app) { console.error('::error::Tag <application> tidak ditemukan'); process.exit(1); }
let tag = app[0];
const setAttr = (t, tagName, name, val) => (new RegExp(`android:${name}="[^"]*"`).test(t) ? t.replace(new RegExp(`android:${name}="[^"]*"`), `android:${name}="${val}"`) : t.replace('<' + tagName, `<${tagName} android:${name}="${val}"`));
tag = setAttr(tag, 'application', 'allowBackup', 'false');
m = m.replace(app[0], tag);
const act = m.match(/<activity\b[^>]*>/);
if (!act) { console.error('::error::Tag <activity> tidak ditemukan'); process.exit(1); }
m = m.replace(act[0], setAttr(act[0], 'activity', 'screenOrientation', 'sensorLandscape'));
writeFileSync(manifestPath, m);

// MainActivity: layar penuh (tanpa bilah sistem) dan layar tidak mati saat bermain
const javaRoot = 'android/app/src/main/java';
let main = null;
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) walk(p); else if (e.name === 'MainActivity.java') main = p;
  }
})(javaRoot);
if (!main) { console.error('::error::MainActivity.java tidak ditemukan'); process.exit(1); }
const pkg = readFileSync(main, 'utf8').match(/package\s+([\w.]+);/)[1];
writeFileSync(main, `package ${pkg};

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
`);

// versi
let g = readFileSync(gradlePath, 'utf8');
const run = process.env.GITHUB_RUN_NUMBER || '1';
g = g.replace(/versionCode\s+\d+/, `versionCode ${run}`).replace(/versionName\s+"[^"]*"/, `versionName "1.0.${run}"`);
writeFileSync(gradlePath, g);

// ikon
const res = 'android/app/src/main/res';
let n = 0;
for (const d of readdirSync('assets/icon').filter((x) => x.startsWith('mipmap-'))) {
  mkdirSync(`${res}/${d}`, { recursive: true });
  for (const f of ['ic_launcher.png', 'ic_launcher_round.png', 'os_fg.png']) { cpSync(`assets/icon/${d}/${f}`, `${res}/${d}/${f}`); n++; }
}
mkdirSync(`${res}/values`, { recursive: true });
writeFileSync(`${res}/values/os_icon.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="os_icon_bg">#1F6F8B</color>\n</resources>\n');
const adaptive = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/os_icon_bg"/>\n    <foreground android:drawable="@mipmap/os_fg"/>\n</adaptive-icon>\n';
mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true });
writeFileSync(`${res}/mipmap-anydpi-v26/ic_launcher.xml`, adaptive);
writeFileSync(`${res}/mipmap-anydpi-v26/ic_launcher_round.xml`, adaptive);
console.log(`Android dikonfigurasi: landscape, layar penuh, versionCode=${run}, ${n} gambar ikon`);
