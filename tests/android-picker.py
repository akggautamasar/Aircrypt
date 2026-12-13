"""Select the Documents folder in the disposable CI emulator only."""
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET

if os.getenv("GITHUB_ACTIONS") != "true" or os.getenv("ANDROID_SERIAL") != "emulator-5554":
    raise SystemExit("Requires a dedicated Android CI emulator")


def shell(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True, timeout=12)


def tap(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    shell("input", "tap", str((x1+x2)//2), str((y1+y2)//2))


phase = "choose"
end = time.monotonic() + 48
while time.monotonic() < end:
    time.sleep(1)
    try:
        shell("uiautomator", "dump", "/sdcard/fixture.xml")
        nodes = list(ET.fromstring(shell("cat", "/sdcard/fixture.xml")).iter("node"))
    except (subprocess.SubprocessError, ET.ParseError):
        continue
    docs = [n for n in nodes if n.get("package", "").endswith(".documentsui")]
    labels = [n.get("text", "").lower() for n in docs]
    if not docs:
        continue
    print("Picker", phase, labels[:24], flush=True)
    for node in docs:
        label = node.get("text", "").lower()
        if node.get("enabled") != "true":
            continue
        if phase == "choose" and label == "use this folder" and "documents" in labels:
            tap(node)
            phase = "confirm"
            break
        if phase == "confirm" and label == "allow":
            tap(node)
            raise SystemExit(0)
logs = subprocess.check_output(["adb", "logcat", "-d"], text=True, errors="replace")
print([line[:250] for line in logs.splitlines() if "AC_EMULATOR_" in line][-4:])
raise SystemExit("Could not confirm the expected test folder")
