#!/usr/bin/env bash
# Fabrique dist/ferraille-royale.apk sans Gradle.
#   ANDROID_HOME : SDK avec platforms/android-35 et build-tools/35.0.1
#   CLE          : clé de signature .p12 (jamais dans le dépôt). Une mise à jour doit porter la même clé.
#   CLE_MDP      : son mot de passe
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?}" "${CLE:?}" "${CLE_MDP:?}"
BT=$ANDROID_HOME/build-tools/35.0.1; JAR=$ANDROID_HOME/platforms/android-35/android.jar; O=android/out
V=$(node -p "require('./package.json').version"); N=$(node -p "'$V'.split('.').reduce((a,b)=>a*100+ +b,0)")
rm -rf "$O"; mkdir -p "$O/assets" "$O/classes" "$O/dex"
node tools/build.js; cp dist/ferraille-royale.html "$O/assets/index.html"
"$BT/aapt2" compile --dir android/res -o "$O/res.zip"
"$BT/aapt2" link -o "$O/base.apk" -I "$JAR" --manifest android/AndroidManifest.xml -A "$O/assets" --min-sdk-version 26 --target-sdk-version 35 --version-code "$N" --version-name "$V" "$O/res.zip"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$O/classes" $(find android/src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$O/dex" $(find "$O/classes" -name '*.class')
(cd "$O/dex" && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 "$O/base.apk" "$O/aligne.apk"
"$BT/apksigner" sign --ks "$CLE" --ks-type PKCS12 --ks-pass env:CLE_MDP --out dist/ferraille-royale.apk "$O/aligne.apk"
rm -f dist/ferraille-royale.apk.idsig
"$BT/apksigner" verify --min-sdk-version 26 dist/ferraille-royale.apk && echo "dist/ferraille-royale.apk version $V ($N), $(du -h dist/ferraille-royale.apk | cut -f1)"
