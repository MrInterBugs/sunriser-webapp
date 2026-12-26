/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, cpSync, writeFileSync, existsSync, symlinkSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { readCdb, root, verifyBuild, verifyPackage } from "../scripts/verify-package.mjs";

const bytes = readFileSync(join(root, "build/NEW.BEE"));

for (const invalid of ["missing", "wrong hash", "same size wrong hash"]) {
  test(`packager refuses ${invalid} vendor input before writing output`, () => {
    const temporary = mkdtempSync(join(tmpdir(), "sunriser-vendor-check-"));
    try {
      cpSync(join(root, "scripts"), join(temporary, "scripts"), { recursive: true });
      if (invalid === "wrong hash") writeFileSync(join(temporary, "NEW.BEE"), "unapproved firmware");
      if (invalid === "same size wrong hash") writeFileSync(join(temporary, "NEW.BEE"),
        Buffer.alloc(JSON.parse(readFileSync(join(root, "scripts/vendor.json"))).bytes));
      const run = spawnSync("python3", [join(temporary, "scripts/package.py")], { encoding: "utf8" });
      assert.equal(run.status, 1);
      assert.match(run.stderr, invalid === "missing" ? /Missing root NEW.BEE/ : /SHA-256 mismatch/);
      assert.equal(existsSync(join(temporary, "build/NEW.BEE")), false);
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  });
}

test("package retains the original firmware and exact built website", () => {
  assert.equal(verifyPackage(bytes).firmwareVersion, "1.008");
});

test("modified firmware is rejected even with a structurally valid CDB", () => {
  const corrupted = Buffer.from(bytes);
  const firmware = readCdb(corrupted).find(r => r.key === "___firmware10");
  firmware.value[128] ^= 1;
  assert.throws(() => verifyPackage(corrupted), /firmware\/configuration records changed/);
});

test("a missing hash-table entry is rejected", () => {
  const corrupted = Buffer.from(bytes);
  let changed = false;
  for (let bucket = 0; bucket < 256 && !changed; bucket++) {
    const start = corrupted.readUInt32LE(bucket * 8), count = corrupted.readUInt32LE(bucket * 8 + 4);
    for (let slot = start; slot < start + count * 8; slot += 8) {
      if (corrupted.readUInt32LE(slot + 4)) {
        corrupted.writeUInt32LE(0, slot + 4);
        changed = true;
        break;
      }
    }
  }
  assert(changed);
  assert.throws(() => verifyPackage(corrupted), /unreachable/);
});

test("changed image content is rejected", () => {
  const corrupted = Buffer.from(bytes);
  const image = readCdb(corrupted).find(r => r.key.endsWith(".avif#content"));
  image.value[image.value.length - 1] ^= 1;
  assert.throws(() => verifyPackage(corrupted), /Wrong asset bytes/);
});

test("both loader records and both applications stay immutable", () => {
  for (const key of ["___bootloader", "___bootloader10", "___firmware", "___firmware10"]) {
    const changed = Buffer.from(bytes);
    readCdb(changed).find(r => r.key === key).value[64] ^= 1;
    assert.throws(() => verifyPackage(changed), /records changed/);
  }
});

test("modified packaged legal page fails verification", () => {
  const changed = Buffer.from(bytes);
  const value = readCdb(changed).find(r => r.key === "web#notices.html#content").value;
  value[value.length - 7] ^= 1;
  assert.throws(() => verifyPackage(changed));
});

test("truncated or extended CDB fails verification", () => {
  assert.throws(() => verifyPackage(bytes.subarray(0, -1)));
  assert.throws(() => verifyPackage(Buffer.concat([bytes, Buffer.alloc(1)])), /Trailing CDB/);
});

test("inconsistent build report and stale checksum are rejected", () => {
  const temp = mkdtempSync(join(tmpdir(), "sunriser-report-"));
  try {
    for (const name of ["NEW.BEE","SHA256SUMS","package.json"])
      cpSync(join(root,"build",name),join(temp,name));
    const verify = () => spawnSync(process.execPath,[join(root,"scripts/verify-package.mjs"),temp]);
    assert.equal(verify().status, 0);
    const report = JSON.parse(readFileSync(join(temp,"package.json")));
    writeFileSync(join(temp,"package.json"),JSON.stringify({...report,non_web_records:51}));
    assert.equal(verify().status, 1);
    writeFileSync(join(temp,"package.json"),JSON.stringify(report));
    writeFileSync(join(temp,"SHA256SUMS"), "stale");
    assert.equal(verify().status, 1);
  } finally { rmSync(temp,{recursive:true,force:true}); }
});

for (const unsafe of ["input", "distribution", "output"]) {
  test("both checks refuse a linked " + unsafe, () => {
    const tmp = mkdtempSync(join(tmpdir(), "sunriser-links-"));
    try {
      cpSync(join(root, "scripts"), join(tmp, "scripts"), { recursive: true });
      const link = (name, dir = false) => symlinkSync(join(root, name), join(tmp, name), dir ? "dir" : "file");
      if (unsafe === "input") link("NEW.BEE");
      else cpSync(join(root, "NEW.BEE"), join(tmp, "NEW.BEE"));
      if (unsafe === "distribution") link("dist", true);
      else cpSync(join(root, "dist"), join(tmp, "dist"), { recursive: true });
      if (unsafe === "output") {
        mkdirSync(join(tmp, "build"));
        const guard = join(tmp, "guard");
        writeFileSync(guard, "unchanged");
        symlinkSync(guard, join(tmp, "build/NEW.BEE"));
        assert.throws(() => verifyBuild(join(tmp, "build")), /Unsafe build output/);
      } else {
        assert.throws(() => verifyPackage(bytes, tmp), /Unsafe (vendor input|distribution directory)/);
      }
      const result = spawnSync("python3", [join(tmp, "scripts/package.py")], { encoding: "utf8" });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /unsafe input|Unsafe dist symlink|Refusing linked output/);
      if (unsafe === "output") assert.equal(readFileSync(join(tmp, "guard"), "utf8"), "unchanged");
      assert(!existsSync(join(tmp, "build/SHA256SUMS")));
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
}

test("a stale website in an otherwise valid package fails verification", () => {
  const tmp = mkdtempSync(join(tmpdir(), "sunriser-dist-"));
  try {
    cpSync(join(root, "NEW.BEE"), join(tmp, "NEW.BEE"));
    cpSync(join(root, "dist"), join(tmp, "dist"), { recursive: true });
    writeFileSync(join(tmp, "dist/index.html"), "stale");
    assert.throws(() => verifyPackage(bytes, tmp), /Wrong asset bytes/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
