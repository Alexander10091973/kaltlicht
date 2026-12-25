#!/usr/bin/env bash
# Baut dist/kaltlicht.apk direkt mit den Android-Build-Tools, ohne Gradle.
# Benötigt: JDK 17+, ANDROID_HOME mit platforms;android-35 und build-tools;35.0.0
# Signatur: KEYSTORE und KEYSTORE_PASS setzen. Ohne Angabe entsteht ein Testschlüssel
# (Achtung: Updates lassen sich nur mit demselben Schlüssel über eine alte Version installieren).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?ANDROID_HOME ist nicht gesetzt}"
TOOLS="$ANDROID_HOME/build-tools/35.0.0"
JAR="$ANDROID_HOME/platforms/android-35/android.jar"
VERSION=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' package.json)
IFS=. read -r major minor patch <<< "$VERSION"
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT

mkdir -p "$OUT/assets" "$OUT/classes" dist
cp -r index.html style.css icon.svg src "$OUT/assets/"
"$TOOLS/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$TOOLS/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A "$OUT/assets" -o "$OUT/base.apk" \
  --min-sdk-version 24 --target-sdk-version 35 \
  --version-code $((major * 10000 + minor * 100 + patch)) --version-name "$VERSION" "$OUT/res.zip"
javac -nowarn --release 11 -classpath "$JAR" -d "$OUT/classes" $(find android/java -name '*.java')
"$TOOLS/d8" --release --min-api 24 --lib "$JAR" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q base.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"

if [ -z "${KEYSTORE:-}" ]; then
  KEYSTORE="$PWD/dist/test.keystore" KEYSTORE_PASS=kaltlicht
  [ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" -alias kaltlicht \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Kaltlicht Test"
fi
export KEYSTORE_PASS
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out dist/kaltlicht.apk "$OUT/aligned.apk"
rm -f dist/kaltlicht.apk.idsig
if [ "$KEYSTORE" != "$PWD/dist/test.keystore" ]; then # nur echte Signaturen kommen auf die Webseite
  mkdir -p downloads && cp dist/kaltlicht.apk downloads/bot-control.apk
  cp dist/kaltlicht.apk downloads/kaltlicht.apk # Update-Adresse der Apps 2.4 bis 2.6
fi
echo "Fertig: dist/kaltlicht.apk ($VERSION)"
