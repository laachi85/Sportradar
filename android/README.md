# SportiCal Google TV

Vékony Android-héj a SportiCal tévés felülete (`/tv`) köré. A felület a weben frissül, új APK csak a héj változásakor kell.

- `MainActivity`: teljes képernyős WebView, távirányító (OK, Vissza), külső hivatkozások, `sportical://event/<id>` megnyitás.
- „Hol nézhető?”: a `watch(id)` híd az Otthonban nyitja meg a csatornát (`otthon://live/<jel>`, Otthon 0.90-től).
- `CardProvider`: a mai események kártyái az Otthon launchernek (`content://hu.laachi.sportical.cards/today`).

Fordítás: `./gradlew :app:assembleRelease` (Android SDK 35). Aláírás: `keystore.properties` (nincs a repóban); enélkül debug kulcs.
Frissítésként csak az azonos kulccsal aláírt, nagyobb `versionCode`-ú APK települ.
Helyi szerverrel: `-Porigin=http://<gép>:8787` (a debug próbához a sima http-t engedélyezni kell).
