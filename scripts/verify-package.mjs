/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
// Independent CDB reader: verify hash-table lookups as well as record payloads.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decode } from "@msgpack/msgpack";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const vendor = JSON.parse(readFileSync(join(root, "scripts/vendor.json")));

function hash(key) {
  let value = 5381;
  for (const byte of key) value = (((value * 33) >>> 0) ^ byte) >>> 0;
  return value;
}

export function readCdb(bytes) {
  assert(bytes.length >= 2048, "Truncated CDB");
  let end = bytes.length;
  for (let i = 0; i < 256; i++) {
    const start = bytes.readUInt32LE(i * 8), count = bytes.readUInt32LE(i * 8 + 4);
    assert(start >= 2048 && start + count * 8 <= bytes.length, "Invalid CDB table");
    end = Math.min(end, start);
  }
  const result = [];
  const names = new Set();
  const slots = new Map();
  let offset = 2048;
  while (offset < end) {
    assert(offset + 8 <= end, "Truncated CDB record");
    const keyLength = bytes.readUInt32LE(offset), valueLength = bytes.readUInt32LE(offset + 4);
    const next = offset + 8 + keyLength + valueLength;
    assert(next <= end, "Truncated CDB value");
    const key = bytes.subarray(offset + 8, offset + 8 + keyLength);
    const name = key.toString("utf8");
    assert(!names.has(name), `Duplicate record: ${name}`);
    names.add(name);
    const h = hash(key), bucket = (h & 255) * 8;
    const start = bytes.readUInt32LE(bucket), count = bytes.readUInt32LE(bucket + 4);
    assert(count > 0, `Missing hash table: ${name}`);
    let found = false;
    for (let probe = 0; probe < count; probe++) {
      const slot = start + (((h >>> 8) % count + probe) % count) * 8;
      const position = bytes.readUInt32LE(slot + 4);
      if (!position) break;
      if (bytes.readUInt32LE(slot) === h && position === offset) { found = true; break; }
    }
    slots.set(offset, h);
    assert(found, `Record unreachable through CDB lookup: ${name}`);
    result.push({ key: name, value: bytes.subarray(offset + 8 + keyLength, next) });
    offset = next;
  }
  assert.equal(offset, end);
  // Every slot must refer to the correct record exactly once. Check unused
  // entries and the entire table layout as well as successful key lookups.
  for (let bucket = 0; bucket < 256; bucket++) {
    const start = bytes.readUInt32LE(bucket * 8), count = bytes.readUInt32LE(bucket * 8 + 4);
    assert.equal(start, offset, "CDB table gap or overlap");
    for (let n = 0; n < count; n++, offset += 8) {
      const h = bytes.readUInt32LE(offset), pos = bytes.readUInt32LE(offset + 4);
      if (!pos) { assert.equal(h, 0); continue; }
      assert.equal(h & 255, bucket);
      assert.equal(slots.get(pos), h, "Bad or duplicate CDB slot");
      slots.delete(pos);
    }
  }
  assert.equal(offset, bytes.length, "Trailing CDB bytes");
  assert.equal(slots.size, 0);
  return result;
}

function walk(directory) {
  assert(lstatSync(directory).isDirectory(), "Unsafe distribution directory");
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) return walk(file);
    assert(entry.isFile(), "Unsafe distribution entry " + entry.name);
    return [file];
  });
}

export function verifyPackage(bytes, directory = root) {
  assert(lstatSync(join(directory, "NEW.BEE")).isFile(), "Unsafe vendor input");
  const input = readFileSync(join(directory, "NEW.BEE"));
  assert.equal(sha(input), vendor.sha256, "Root NEW.BEE SHA-256 mismatch");
  const original = readCdb(input);
  assert.equal(original.length, 167);
  const index = original.find(r => r.key === "web#index.html#content");
  const source = gunzipSync(decode(index.value, { rawStrings: true })).toString("utf8");
  const headings = [...source.matchAll(/<h2>Microcontroller \|[\s\S]*?<\/pre>/g)];
  assert.equal(headings.length, 12);
  const block = source.slice(headings[0].index, headings.at(-1).index + headings.at(-1)[0].length);
  assert.equal(sha(Buffer.from(block)), vendor.mcu_notice_sha256);
  const reference = original.filter(r => !r.key.startsWith("web#"));
  assert.equal(reference.length, 52);
  const records = readCdb(bytes);
  assert.deepEqual(records.filter(r => !r.key.startsWith("web#")), reference,
    "Original firmware/configuration records changed");

  const assets = new Map();
  for (const { key, value } of records.filter(r => r.key.startsWith("web#"))) {
    const split = key.lastIndexOf("#"), name = key.slice(4, split), field = key.slice(split + 1);
    assert(name.isWellFormed() && /^[\x20-\x7e]+$/.test(name) && !name.includes("#")
      && !name.split("/").some(part => part === ".." || part === "") && name.length <= 47,
    `Invalid asset path: ${name}`);
    assert(["bytes", "content", "deleted", "gzip"].includes(field));
    if (field === "content") {
      const tag = value[0];
      assert((tag >= 0xa0 && tag <= 0xbf) || [0xd9,0xda,0xdb].includes(tag), "Expected MessagePack STR");
    }
    if (!assets.has(name)) assets.set(name, {});
    // Firmware web content uses MessagePack STR for arbitrary compressed bytes.
    assets.get(name)[field] = decode(value, { rawStrings: true });
  }
  const dist = join(directory, "dist");
  assert.deepEqual([...assets.keys()].sort(),
    walk(dist).map(path => relative(dist, path).split("\\").join("/")).sort(),
    "Packaged asset inventory differs from dist");
  assert(assets.has("index.html") && assets.has("notices.html"), "Missing entry or notices");
  for (const [name, fields] of assets) {
    assert.deepEqual(Object.keys(fields).sort(), ["bytes", "content", "deleted", "gzip"]);
    assert.equal(fields.deleted, false);
    assert.equal(typeof fields.gzip, "boolean");
    const stored = Buffer.from(fields.content);
    const decoded = fields.gzip ? gunzipSync(stored) : stored;
    assert.equal(decoded.length, fields.bytes, `Wrong length: ${name}`);
    assert.equal(fields.gzip, !/\.(avif|webp)$/.test(name), "Asset storage mismatch");
    let expected = readFileSync(join(dist, name));
    if (name === "notices.html") {
      const parts = expected.toString("utf8").split("<!--controller-notices-->");
      assert.equal(parts.length, 2);
      expected = Buffer.from(parts.join('<section id="mcu-notices" lang="de">' + block + '</section>'));
    }
    assert.deepEqual(decoded, expected, `Wrong asset bytes: ${name}`);
  }
  return { firmwareVersion: vendor.version, preservedRecords: reference.length, assets: assets.size };
}

export function verifyBuild(build = join(root, "build")) {
  assert(lstatSync(build).isDirectory(), "Unsafe build directory");
  for (const name of ["NEW.BEE", "package.json", "SHA256SUMS"]) {
    const stat = lstatSync(join(build, name));
    assert(stat.isFile() && stat.nlink === 1, "Unsafe build output " + name);
  }
  const bytes = readFileSync(join(build, "NEW.BEE"));
  const result = verifyPackage(bytes);
  const report = JSON.parse(readFileSync(join(build, "package.json")));
  assert.equal(report.vendor_package_sha256, vendor.sha256);
  assert.equal(report.mcu_notice_sha256, vendor.mcu_notice_sha256);
  assert.equal(report.non_web_records, 52);
  assert.equal(report.firmware_version, vendor.version);
  assert.equal(report.assets.length, result.assets);
  const stored = new Map(readCdb(bytes).map(r => [r.key, r.value]));
  const names = new Set();
  for (const asset of report.assets) {
    assert(!names.has(asset.path));
    names.add(asset.path);
    const get = field => decode(stored.get('web#' + asset.path + '#' + field), { rawStrings: true });
    const data = Buffer.from(get('content'));
    assert.equal(asset.bytes, get('bytes'));
    assert.equal(asset.encoding, asset.gzip ? 'gzip' : 'identity');
    assert.equal(asset.gzip_sha256, sha(data));
    assert.equal(asset.stored_bytes, data.length);
    assert.equal(asset.gzip, get('gzip'));
    assert.equal(asset.sha256, sha(asset.gzip ? gunzipSync(data) : data));
  }
  assert.equal(sha(bytes), report.package_sha256);
  assert.equal(report.raw_total, report.assets.reduce((n,a)=>n+a.bytes,0));
  assert.equal(report.gzip_total, report.assets.reduce((n,a)=>n+a.stored_bytes,0));
  assert.equal(readFileSync(join(build, "SHA256SUMS"), "utf8"), `${sha(bytes)}  NEW.BEE\n`);
  console.log(`Verified v${result.firmwareVersion}: ${result.preservedRecords} unchanged vendor records; ${result.assets} exact web assets.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  verifyBuild(process.argv[2]);
