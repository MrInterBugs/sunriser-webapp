import {MessageError, source} from './messages.js';
/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
import { decode, encode } from "@msgpack/msgpack";
import { locationKey } from "./location.js";
import {configurationSaved} from './configuration-state.js';
import {withRetry} from './read-retry.js';
import {answered, controllerFree, FRAMING_HEADER, HttpStatus, linkShared, needsFraming, NotSentError, once, readAfterWrite, rememberFraming, requestsReady, shapeOf, transient, unanswered} from './link.js';

export interface Firmware {
  sunriser: string;
  version: string;
  /** Optional contract versions from the running application, never from a saved config. */
  capabilities?: unknown;
  pwm_count: 8 | 10;
  wifi: boolean;
  timestamp?: number;
  /** v1.008, SR10 only, once the WiFi module has reported it. */
  wifi_mac?: number[];
}
export interface DeviceState {
  localtime?: string;
  utc_offset?: number;
  wifi_ip?: string;
  sensors?: unknown;
  thunder?: boolean;
  timewarp?: number;
  /** v1.008: minute of the day shown by a running time preview, and the seconds until the controller ends it. */
  timewarp_at?: number;
  timewarp_at_left?: number;
  /** v1.008: the controller's own update check found a newer published firmware. */
  firmware_new?: boolean;
  time: number;
  uptime: number;
  lan_ip: string;
  service_mode: number;
  blackout?: boolean;
  pwms: Record<string, number>;
}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

async function exchange(path: string, how: RequestInit, accept: (response: Response) => Promise<unknown>) {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(path, {...how, signal: controller.signal, cache: "no-store", redirect: "error"});
    if (!response.ok) throw new HttpStatus(response.status);
    const result = await accept(response);
    answered();
    return result;
  } finally {
    clearTimeout(deadline);
  }
}
const messagePack = {"Content-Type": "application/x-msgpack"};
const encoded = (value: unknown) => new Uint8Array(encode(value));
/** How the framing defect shows: 413, or no answer within the deadline. Never as a refused connection. */
const unread = (error: unknown) => error instanceof HttpStatus ? error.status === 413 : unanswered(error) && !(error instanceof TypeError);
// The only requests that are ever repeated: on the controller they change nothing. GET alone does not say so
// (/backup rewrites a file on the card; /reboot and /sdformat act). POST / only looks up the listed settings.
type Read = "GET /state" | "GET /firmware.mp" | "GET /bootload.mp" | "GET /weather" | "GET /log" | "GET /errors" | "GET /ok" | "POST /";
/** A read is repeated after a transient failure (read-retry.ts). Same-origin, with an 8 s deadline per attempt. */
async function read(what: Read, body: Uint8Array<ArrayBuffer> | undefined, accept: (response: Response) => Promise<unknown>) {
  const [method, path] = what.split(" "), shape = shapeOf(method, path, body), usual = needsFraming(shape);
  let padded = usual, rejected: boolean | undefined, retries = 0;
  return withRetry(async () => {
    await requestsReady();
    const result = await exchange(path, {
      method, body, credentials: "same-origin",
      headers: {...(body && messagePack), ...(padded ? {[FRAMING_HEADER]: "x"} : {})},
    }, accept);
    if (retries) rememberFraming(shape, padded);
    return result;
  }, error => {
    // Avoid a framing that met the defect. Otherwise the first retry tries the other one, and later ones return
    // to the framing this request normally succeeds with, so that the last attempt does not meet the defect itself.
    if (unread(error)) rejected = padded;
    padded = rejected === undefined ? usual || !retries : !rejected;
    retries++;
    return transient(error);
  });
}
/** A write: waits until the controller answers, then goes out once (link.ts). The value is built at that moment.
 * After NotSentError nothing has happened; after any other error it may have been carried out. */
async function write(path: "/" | "/state", value: () => unknown) {
  const act = () => ({method: "PUT" as const, path, headers: messagePack, body: encoded(value())});
  const padded = await controllerFree(act()), now = act();
  try {
    await exchange(path, once(now, padded), async response => {
      if ((await response.text()).trim() !== "OK")
        throw new MessageError(source("api.unexpectedSaveAcknowledgement_eec64"));
    });
  } catch (error) {
    // The next deliberate attempt uses the other framing.
    if (unread(error)) rememberFraming(shapeOf("PUT", path, now.body), !padded);
    // The controller sends both before it has read the request.
    if (error instanceof HttpStatus && (error.status === 413 || error.status === 503)) throw new NotSentError();
    throw error;
  }
}
/** Settings. Every caller reads them back, which also settles a save whose answer got lost. */
async function writeSettings(values: Record<string, unknown>) {
  try { await write("/", () => values); }
  catch (error) { if (!unanswered(error)) throw error; }
}
async function request(what: Read, value?: unknown, raw = false) {
  return read(what, value === undefined ? undefined : encoded(value), async response => {
    if (
      response.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/x-msgpack"
    )
      throw new MessageError(source("api.unexpectedResponseType_3a3f3"));
    const bytes = new Uint8Array(await response.arrayBuffer());
    return raw ? bytes : decode(bytes);
  });
}
export async function getFirmware(): Promise<Firmware> {
  const v = await request("GET /firmware.mp");
  if (
    !record(v) ||
    (v.pwm_count !== 8 && v.pwm_count !== 10) ||
    v.sunriser !== `SunRiser${v.pwm_count}` ||
    typeof v.version !== "string" ||
    !v.version ||
    typeof v.wifi !== "boolean" ||
    (v.wifi_mac !== undefined &&
      !(Array.isArray(v.wifi_mac) && v.wifi_mac.length === 6 && v.wifi_mac.every(b => Number.isInteger(b) && b >= 0 && b <= 255)))
  )
    throw new MessageError(source("api.invalidFirmwareMetadata_ca53a"));
  linkShared(v.wifi);
  return v as unknown as Firmware;
}
export function supports(firmware: Firmware, feature: string, version = 1): boolean {
  const caps = firmware.capabilities;
  return record(caps) && Object.hasOwn(caps, feature) && caps[feature] === version;
}

// A retained editor may outlive a reboot or firmware change. Only controllers that
// advertised the feature take this extra read on the existing metadata endpoint.
export async function confirmLocation(firmware: Firmware) {
  if (!supports(firmware, locationKey)) throw new MessageError(source("location.unsupported"));
  const current = await getFirmware();
  if (current.sunriser !== firmware.sunriser || !supports(current, locationKey))
    throw new MessageError(source("location.unsupported"));
}

export async function getBootloader(): Promise<Record<string,unknown>> {
  const value=await request('GET /bootload.mp');
  if(!record(value))throw new MessageError(source("api.invalidBootloaderMetadata_39e0b"));
  return value;
}
/** The controller answers; used to check on it after a recovery operation. */
export async function checkReachable(){
  await read('GET /ok',undefined,async response=>{
    if((await response.text()).trim()!=='OK')throw new MessageError(source("recovery.unexpectedAcknowledgementDetail",{v0:'/ok'}));
  });
}
export const getWeatherRuntime=()=>request('GET /weather');
/** Explicit local file download. Preserve bytes; do not normalize log newlines. */
export async function getLog(path:'/errors'|'/log'):Promise<Uint8Array>{
  return await read(`GET ${path}`,undefined,async response=>{
    if(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='text/plain')throw new MessageError(source("api.unexpectedLogResponseType_53729"));
    return new Uint8Array(await response.arrayBuffer());
  }) as Uint8Array;
}
export async function getState(channels: number): Promise<DeviceState> {
  const v = await request("GET /state");
  if (
    !record(v) ||
    !integer(v.time) ||
    v.time > 8.64e12 ||
    !integer(v.uptime) ||
    typeof v.lan_ip !== "string" ||
    !integer(v.service_mode) ||
    !record(v.pwms) ||
    (v.firmware_new !== undefined && typeof v.firmware_new !== "boolean") ||
    (v.timewarp_at !== undefined && !(integer(v.timewarp_at) && v.timewarp_at <= 1439)) ||
    (v.timewarp_at_left !== undefined && !(integer(v.timewarp_at_left) && v.timewarp_at_left <= 600))
  )
    throw new MessageError(source("api.invalidDeviceState_aef23"));
  for (let i = 1; i <= channels; i++)
    if (!integer(v.pwms[String(i)])) throw new MessageError(source("api.invalidChannelState_d1c24"));
  return v as unknown as DeviceState;
}
export async function getHostname(): Promise<string> {
  const v = await request("POST /", ["hostname"]);
  if (!record(v) || typeof v.hostname !== "string")
    throw new MessageError(source("api.invalidHostnameResponse_a3c11"));
  return v.hostname;
}
export async function putHostname(hostname: string, firmware: Firmware) {
  await writeSettings({
    hostname,
    save_version: firmware.version,
    save_sunriser: firmware.sunriser,
  });
}
export const validHostname = (name: string) =>
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(name);
export const utc = (seconds: number) =>
  new Date(seconds * 1000).toISOString().replace(".000Z", "Z");

export const inRange = (value: unknown, max: number): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= max;
export async function putState(value: {
  pwms?: Record<string, number>;
  service_mode?: number;
  blackout?: number;
  thunder?: number;
  timewarp?: number;
  /** v1.008 time preview: minute of the day, 0..1439. */
  timewarp_at?: number;
  time?: number;
}) {
  // A clock command that had to wait still sets the present time.
  const from = Date.now();
  await write("/state", () => value.time === undefined ? value : {...value, time: value.time + Math.round((Date.now() - from) / 1000)});
}
export interface ServiceSettings {
  timeout: number;
  channels: { percent: number; ignore: boolean; binary: boolean }[];
}
/** Fresh read of exactly these keys. Values already in the session cache are
 * refreshed too, so an explicit editor reload never leaves another page an older copy. */
export async function readConfig(keys: string[]) {
  const result: Record<string, unknown> = {}, epoch = configurationEpoch;
  for (let i = 0; i < keys.length; i += 15) {
    const v = await request("POST /", keys.slice(i, i + 15));
    if (!record(v)) throw new MessageError(source("api.invalidConfiguration_0444e"));
    for (const key of keys.slice(i, i + 15)) {
      if (!(key in v)) throw new MessageError(source("api.missingConfigurationKeyV0_188ae",{v0:key}));
      result[key] = v[key];
    }
  }
  if (epoch === configurationEpoch)
    for (const key of keys) if (savedConfiguration.has(key)) savedConfiguration.set(key, structuredClone(result[key]));
  return result;
}
// Session-local saved configuration only. Raw readConfig and write verification never
// read from this cache (they refresh entries already in it). Callers still use App's existing operation gate.
const savedConfiguration = new Map<string, unknown>();
const pendingSavedReads = new Map<string, Promise<Record<string, unknown>>>();
let savedReadTail: Promise<unknown> = Promise.resolve(), configurationEpoch = 0;
export function invalidateSavedConfiguration() {
  configurationEpoch++;
  savedConfiguration.clear();
  pendingSavedReads.clear();
}
export function acceptSavedConfiguration(values: Record<string, unknown>) {
  for (const [key,value] of Object.entries(values)) savedConfiguration.set(key, structuredClone(value));
}
/** Settings the controller may have changed itself: the next saved read asks for them again. */
export function forgetSavedConfiguration(keys: string[]) {
  for (const key of keys) savedConfiguration.delete(key);
}
export function readSavedConfiguration(keys: string[], refresh = false): Promise<Record<string, unknown>> {
  const requested=[...new Set(keys)], epoch=configurationEpoch;
  const signature=JSON.stringify([epoch,refresh,[...requested].sort()]);
  const pending=pendingSavedReads.get(signature);
  if(pending) return pending.then(value=>structuredClone(value));
  const task=savedReadTail.then(async()=>{
    if(epoch!==configurationEpoch) throw new MessageError(source("api.obsoleteConfigurationRead_01b70"));
    const missing=requested.filter(key=>refresh||!savedConfiguration.has(key));
    if(missing.length){
      const values=await readConfig(missing);
      if(epoch!==configurationEpoch) throw new MessageError(source("api.obsoleteConfigurationRead_01b70"));
      acceptSavedConfiguration(values);
    }
    return Object.fromEntries(requested.map(key=>[key,structuredClone(savedConfiguration.get(key))]));
  }).finally(()=>pendingSavedReads.delete(signature));
  pendingSavedReads.set(signature,task);
  savedReadTail=task.catch(()=>{});
  return task.then(value=>structuredClone(value));
}

export async function getService(count: number): Promise<ServiceSettings> {
  const keys = ["service_timeout", "service_value"];
  for (let i = 1; i <= count; i++)
    keys.push(`pwm#${i}#service`, `pwm#${i}#onoff`, `pwm#${i}#nomaint`);
  const v = await readConfig(keys);
  const number = (key: string, fallback: number) => {
    const value = v[key];
    if (value == null) return fallback;
    if (!integer(value)) throw new MessageError(source("api.invalidNumericSetting_1efab"));
    return value;
  };
  const boolean = (key: string) => {
    if (v[key] == null) return false;
    if (typeof v[key] !== "boolean") throw new MessageError(source("api.invalidBooleanSetting_0481f"));
    return v[key];
  };
  return {
    timeout: Math.min(10080, number("service_timeout", 1440)),
    channels: Array.from({ length: count }, (_, i) => {
      const n = i + 1,
        binary = boolean(`pwm#${n}#onoff`);
      const percent = Math.min(
        100,
        number(
          `pwm#${n}#service`,
          binary ? 0 : Math.floor(number("service_value", 1000) / 10),
        ),
      );
      return {
        percent: binary ? (percent > 0 ? 100 : 0) : percent,
        ignore: boolean(`pwm#${n}#nomaint`),
        binary,
      };
    }),
  };
}
export async function saveService(
  settings: ServiceSettings,
  firmware: Firmware,
) {
  const values: Record<string, number | boolean | string> = {
    service_timeout: settings.timeout,
    save_version: firmware.version,
    save_sunriser: firmware.sunriser,
  };
  settings.channels.forEach((ch, i) => {
    values[`pwm#${i + 1}#service`] = ch.percent;
    values[`pwm#${i + 1}#nomaint`] = ch.ignore;
  });
  await writeSettings(values);
  const actual = await readAfterWrite(() => readConfig(Object.keys(values)));
  for (const key of Object.keys(values))
    if (actual[key] !== values[key])
      throw new MessageError(source("api.serviceReadbackMismatch_6c09b"));
}

/** Partial configuration write, followed by typed readback of exactly those keys. */
export async function saveConfiguration(
  values: Record<string, unknown>,
  firmware: Firmware,
) {
  if (locationKey in values) await confirmLocation(firmware);
  const payload = {
    ...values,
    save_version: firmware.version,
    save_sunriser: firmware.sunriser,
  };
  await writeSettings(payload);
  const actual = await readAfterWrite(async () => {
    if (locationKey in values) await confirmLocation(firmware);
    return readConfig(Object.keys(payload));
  });
  for (const [key, value] of Object.entries(payload))
    if (JSON.stringify(actual[key]) !== JSON.stringify(value))
      throw new MessageError(source("api.configurationReadbackMismatch_95937"));
  acceptSavedConfiguration(actual);
  configurationSaved();
}

/** Raw configuration values for recovery: C copies stored MessagePack objects verbatim. */
export async function readConfigBytes(keys: string[]): Promise<Uint8Array> {
  if (!keys.length || keys.length > 15) throw new MessageError(source("api.invalidRecoveryReadBatch_0e79f"));
  return await request("POST /", keys, true) as Uint8Array;
}
