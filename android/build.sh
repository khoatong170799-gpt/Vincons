#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sdk=${SDK_DIR:-/tmp/vsdk}
tools=$sdk/android-15
platform=$sdk/android-35/android.jar
out=$(mktemp -d)
mkdir "$out/classes"
"$tools/aapt2" compile --dir res -o "$out/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -A ../www -o "$out/base.apk" "$out/resources.zip"
java -jar "$sdk/ecj.jar" -1.8 -proc:none -nowarn -classpath "$platform" -d "$out/classes" MainActivity.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$out" "$out"/classes/vn/vincons/socong/*.class
(cd "$out"; zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
private=/workspace/.vincons-signing
mkdir -p -m 700 "$private"
if [ ! -f "$private/release.p12" ]; then
 umask 077
 openssl rand -hex 32 > "$private/password"
 keytool -genkeypair -keystore "$private/release.p12" -storetype PKCS12 -storepass:file "$private/password" -alias vincons -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=VINCONS"
fi
"$tools/apksigner" sign --ks "$private/release.p12" --ks-pass "file:$private/password" --out ../VINCONS.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose ../VINCONS.apk
"$tools/aapt" dump badging ../VINCONS.apk | sed -n "1,20p"
