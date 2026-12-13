#!/usr/bin/env bash
set -euo pipefail
# Disposable hosted runner and a new emulator only. No connected user devices.
export ANDROID_SERIAL=emulator-5554
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
image='system-images;android-34;google_apis;x86_64'
sdkmanager 'emulator' "$image"
if [[ ! -w /dev/kvm ]]; then
  sudo apt-get update -qq
  sudo apt-get install -y acl
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
avdmanager create avd --force -n ac_fixture -k "$image" --device pixel_5 -p "$ANDROID_AVD_HOME/ac_fixture.avd" <<<no
# Some command-line tools write the descriptor under a different SDK home.
# Point both tools at this job's explicit, fresh data directory.
test -f "$ANDROID_AVD_HOME/ac_fixture.avd/config.ini"
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-34\n' "$ANDROID_AVD_HOME/ac_fixture.avd" > "$ANDROID_AVD_HOME/ac_fixture.ini"
emulator -list-avds | grep -Fx ac_fixture
emulator -avd ac_fixture -port 5554 -no-snapshot -no-window -no-audio -no-boot-anim -gpu swiftshader -cores 2 -memory 3072 > /tmp/aircrypt-boot.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
ready=0
for i in {1..100}; do
  if ! kill -0 "$pid"; then tail -60 /tmp/aircrypt-boot.log; exit 1; fi
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then ready=1; break; fi
  sleep 3
done
test "$ready" = 1
adb shell input keyevent 82
apk=$(find src-tauri/gen/android/app/build/outputs/apk -name '*.apk' -print -quit)
adb install -t "$apk"
adb shell mkdir -p /sdcard/Documents
adb shell 'echo preserved > /sdcard/Documents/previous.aircrypt'
adb logcat -c
adb shell am start -W -n com.aircrypt.editor/.MainActivity
python3 ../tests/android-picker.py
for i in {1..60}; do
  count="$(adb shell 'ls -1 /sdcard/Download/AirCrypt/ 2>/dev/null' | grep -c '^AirCrypt-' || true)"
  if [[ "$count" == 2 ]] && adb logcat -d | grep AC_EMULATOR_COMPLETE >/dev/null; then
    test "$(adb shell cat /sdcard/Documents/previous.aircrypt | tr -d '\r')" = preserved
    folder_file="$(adb shell 'ls -1 /sdcard/Documents/AirCrypt-*' | tr -d '\r')"
    test -n "$folder_file"
    adb pull /sdcard/Download/AirCrypt /tmp/ac-result
    adb pull "$folder_file" /tmp/ac-result/
    node ../tests/android-smoke.cjs verify /tmp/ac-result
    exit 0
  fi
  if adb logcat -d | grep 'AC_EMULATOR_FAILURE' >/dev/null; then break; fi
  sleep 2
done
adb logcat -d | grep -E 'AC_EMULATOR_|AndroidRuntime|tauri|chromium' | tail -80 | cut -c1-350 || true
exit 1
