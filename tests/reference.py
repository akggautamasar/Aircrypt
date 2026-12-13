"""Generate disposable wire-format fixtures only. Never use fixed salts for real vaults."""
import hashlib
import json
from pathlib import Path

from argon2.low_level import Type, hash_secret_raw
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def u32(n):
    return n.to_bytes(4, "big")


def fixture(version):
    magic = f"AIRCRYPT{version}".encode()
    password = "fixture only ☃".encode()
    secret = u32(len(password)) + password + u32(0)
    salt = hashlib.sha256(magic).digest()[:16]
    if version < 3:
        key = hashlib.pbkdf2_hmac("sha256", secret, salt, 600000, 32)
    else:
        key = hash_secret_raw(secret, salt, 3, 65536, 4, 32, Type.ID, version=19)
    aes = AESGCM(key)
    entries = [{"path": "sample", "dir": False, "size": 3}]
    fixed = version % 2 == 0
    obj = {"capacity": 1048576, "entries": entries} if fixed else entries
    manifest = json.dumps(obj, separators=(",", ":")).encode()
    header = magic + salt + u32(len(manifest) + 16)

    def record(n, data):
        iv = n.to_bytes(12, "big")
        return aes.encrypt(iv, data, header + iv)

    prefix = header + record(0, manifest) + record(1, b"abc")
    padding = record(2, bytes(1048576 - len(prefix) - 16)) if fixed else b""
    return dict(version=version, prefix=prefix.hex(), key=key.hex(),
                sha256=hashlib.sha256(prefix + padding).hexdigest())


if __name__ == "__main__":
    vectors = [fixture(i) for i in range(1, 5)]
    Path(__file__).with_name("fixtures.json").write_text(json.dumps(vectors, indent=2) + "\n")
