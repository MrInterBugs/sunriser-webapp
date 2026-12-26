# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Aedan Lawrence (original contributions).
# Part of the modern frontend adapted from the SunRiser project and its workflows.
# Upstream: https://github.com/LEDaquaristik/sunriser
# Frontend adaptation (2026); see LICENSING.md and LICENSE.
# Third-party material retains its own terms.

"""Package the modern website with unchanged original v1.008 C firmware."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import subprocess
from tempfile import TemporaryDirectory

from bee import records, cdb_make, mp_encode, gzip_bytes

ROOT = Path(__file__).resolve().parents[1]
VENDOR = json.loads((ROOT / "scripts/vendor.json").read_text())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load_vendor():
    path = ROOT / "NEW.BEE"
    if not path.is_file():
        raise ValueError(
            f"Missing root NEW.BEE. Supply your own authorised v1.008 file with SHA-256 "
            f"{VENDOR['sha256']}, and place it in the repository root."
        )
    if path.is_symlink() or path.stat().st_size != VENDOR["bytes"]:
        raise ValueError("Root NEW.BEE SHA-256 mismatch or unsafe input length/path")
    data = path.read_bytes()
    actual = sha(data)
    if actual != VENDOR["sha256"]:
        raise ValueError(
            f"Root NEW.BEE SHA-256 mismatch: expected {VENDOR['sha256']} "
            f"(vendor v{VENDOR['version']}), got {actual}. "
            "No package generated; do not bypass the check for a newer release."
        )
    return data


def controller_notices(rows):
    # Only the exact pinned file has this STR16 and HTML layout.
    blob = dict(rows)[b"web#index.html#content"]
    if blob[0] != 0xda or int.from_bytes(blob[1:3], "big") != len(blob) - 3:
        raise ValueError("Unexpected STR16 website record")
    page = gzip.decompress(blob[3:])
    heading = b"<h2>Microcontroller |"
    start = page.index(heading)
    end = page.index(b"</pre>", page.rindex(heading)) + len(b"</pre>")
    section = page[start:end]
    if sha(section) != VENDOR["mcu_notice_sha256"] or section.count(heading) != 12:
        raise ValueError("Original MCU notice block differs")
    return b'<section id="mcu-notices" lang="de">' + section + b'</section>'


def package():
    rows = [(k, v) for _, k, v in records(load_vendor())]
    retained = [(k, v) for k, v in rows if not k.startswith(b"web#")]
    if len(rows) != 167 or len(retained) != 52:
        raise ValueError("Unexpected v1.008 record counts")
    notices = controller_notices(rows)
    dist = ROOT / "dist"
    if dist.is_symlink():
        raise ValueError("Unsafe dist symlink")
    if not (dist / "index.html").is_file() or not (dist / "notices.html").is_file():
        raise ValueError("Build the website before packaging")

    pairs = retained.copy()
    assets = []
    for path in sorted(dist.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Symlink in distribution: {path}")
        if not path.is_file():
            continue
        name = path.relative_to(dist).as_posix()
        if not name.isascii() or "#" in name or len("/" + name) > 48:
            raise ValueError(f"Asset path exceeds firmware constraints: {name}")
        if path.suffix not in {".html", ".js", ".css", ".avif", ".webp"}:
            raise ValueError(f"Unsupported asset type: {name}")
        data = path.read_bytes()
        if name == "notices.html":
            marker = b"<!--controller-notices-->"
            if data.count(marker) != 1:
                raise ValueError("Missing or repeated MCU notice marker")
            data = data.replace(marker, notices)
        compressed = path.suffix not in {".avif", ".webp"}
        body = gzip_bytes(data, css=path.suffix == ".css") if compressed else data
        for field, value in [
            ("bytes", len(data)), ("gzip", compressed),
            ("content", body), ("deleted", False),
        ]:
            pairs.append((f"web#{name}#{field}".encode(), mp_encode(value)))
        assets.append({
            "path": name, "bytes": len(data), "stored_bytes": len(body),
            "gzip": compressed, "sha256": sha(data), "gzip_sha256": sha(body),
            "encoding": "gzip" if compressed else "identity",
        })
    output = cdb_make(pairs)
    if [(k, v) for _, k, v in records(output) if not k.startswith(b"web#")] != retained:
        raise ValueError("Packaging changed original firmware records")
    build = ROOT / "build"
    if build.is_symlink():
        raise ValueError("Refusing symlinked build directory")
    build.mkdir(exist_ok=True)
    for name in ("NEW.BEE", "package.json", "SHA256SUMS"):
        target = build / name
        if target.is_symlink() or (target.exists() and target.stat().st_nlink > 1):
            raise ValueError("Refusing linked output")
    # Verify a complete staging set before atomically replacing each file.
    # Publish the checksum last. A mixed set after interruption fails verification.
    with TemporaryDirectory(dir=build) as temp:
        stage = Path(temp)
        (stage / "NEW.BEE").write_bytes(output)
        (stage / "SHA256SUMS").write_text(f"{sha(output)}  NEW.BEE\n")
        (stage / "package.json").write_text(json.dumps({
            "firmware_version": VENDOR["version"],
            "firmware": "Original vendor v1.008 firmware images, unchanged",
            "vendor_package_sha256": VENDOR["sha256"],
            "package_sha256": sha(output),
            "mcu_notice_sha256": VENDOR["mcu_notice_sha256"],
            "non_web_records": len(retained), "assets": assets,
            "raw_total": sum(a["bytes"] for a in assets),
            "gzip_total": sum(a["stored_bytes"] for a in assets),
        }, indent=2) + "\n")
        subprocess.run(["node", str(ROOT / "scripts/verify-package.mjs"), str(stage)], check=True)
        for name in ("NEW.BEE", "package.json", "SHA256SUMS"):
            (stage / name).replace(build / name)
    print(f"build/NEW.BEE: {sha(output)} ({len(output)} bytes)")


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["--check-input"]:
            print(f"Verified root NEW.BEE: {sha(load_vendor())} (vendor v{VENDOR['version']})")
        elif not sys.argv[1:]:
            package()
        else:
            raise ValueError("Usage: python3 scripts/package.py [--check-input]")
    except ValueError as error:
        sys.exit(str(error))
