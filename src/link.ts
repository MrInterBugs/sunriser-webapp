/* SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
// Requests that act on the controller go out exactly once (docs/WIFI_CONTENTION.md). A write the SR10 Wi-Fi module
// refused cannot be told from one whose answer was lost, so the waiting happens before it, with reads of /ok.
import {writable} from 'svelte/store';
import {MessageError, source} from './messages.js';

/** The request was not carried out: it never left, or the controller turned it away unread. */
export class NotSentError extends MessageError {
  constructor(reason = source('common.notSent')) { super(reason); }
}
export class HttpStatus extends MessageError {
  constructor(readonly status: number) { super(source("common.httpStatus", {v0: status})); }
}
/** No answer, or none that arrived whole: the request may or may not have been carried out. */
export const unanswered = (error: unknown) =>
  error instanceof TypeError || (error instanceof Error && /^(AbortError|TimeoutError)$/.test(error.name));
// Transient read failures: another client holding the controller's only Wi-Fi
// link, a busy SR8 slot (503), or the header-framing defect (413 or no reply).
const retryStatuses = new Set([408, 413, 429, 502, 503, 504]);
export const transient = (error: unknown) => error instanceof HttpStatus ? retryStatuses.has(error.status) : unanswered(error);
/** Set while a command or save has been waiting long enough for the user to wonder. */
export const waitingForController = writable(false);

/** Header the firmware ignores; it moves the end of the request headers by 17 bytes.
 * Firmware 1.008 (as 1.006 and 1.007) drops or rejects (HTTP 413) a request whose header block ends
 * 1-3 bytes past a 536-byte TCP segment boundary. That length depends on headers the
 * browser adds, so one request shape can fail every time in one browser. */
export const FRAMING_HEADER = "X-SR-Framing";

// SR10 Wi-Fi admits one connection, so a photograph still downloading resets any
// request beside it. App supplies the wait; every attempt starts after it.
let linkReady: () => Promise<unknown> = () => Promise.resolve();
export function waitBeforeRequests(wait: () => Promise<unknown>) { linkReady = wait; }
export const requestsReady = () => linkReady();

let shared = true, lastAnswer = -Infinity;
/** Only a controller with Wi-Fi can be busy with another client; an SR8 serves several at once. */
export function linkShared(wifi: boolean) { shared = wifi; }
/** The controller has just answered in full, so its connection is free at this moment. */
export function answered() { lastAnswer = performance.now(); }

// Left to itself a browser repeats a request whose answer got lost: Chromium and Firefox any request on a
// connection that served another one before, Firefox (ten times) and Safari (four times) every GET. So a request
// that acts gets a connection of its own: `credentials: "omit"` keeps it apart from the page's other connections
// and the firmware, which compares only the start of the header name, closes it after the answer. For the same
// reason it reads GET-ONCE as GET, while no browser repeats a method it does not know.
let checked = false, plain = false;
const closing = "close-after-answer";
/** A request that acts. `headers` are those the page adds; the size of the body decides one more header. */
export interface Act {method: "GET" | "PUT" | "DELETE"; path: string; headers?: Record<string, string>; body?: Uint8Array<ArrayBuffer>}
/** The options that send it exactly once, with the framing that `controllerFree` found. */
export const once = ({method, headers, body}: Act, padded: boolean) => ({
  method: method === "GET" && !plain ? "GET-ONCE" : method,
  credentials: plain ? "same-origin" as const : "omit" as const,
  headers: {"Connection-After": closing, ...headers, ...(padded ? {[FRAMING_HEADER]: "x"} : {})} as Record<string, string>,
  body,
});

const framingStorage = "sunriser.framing";
// Request shapes (method, path, Content-Length digits) that needed the framing header.
const framed = new Set<string>(((): string[] => {
  try { const v = JSON.parse(localStorage.getItem(framingStorage) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; }
  catch { return []; }
})());
export const shapeOf = (method: string, path: string, body?: Uint8Array) => `${method} ${path} ${body ? String(body.length).length : 0}`;
export const needsFraming = (shape: string) => framed.has(shape);
export function rememberFraming(shape: string, padded: boolean) {
  if (framed.has(shape) === padded) return;
  if (padded) framed.add(shape); else framed.delete(shape);
  try { localStorage.setItem(framingStorage, JSON.stringify([...framed])); } catch { /* Session memory still applies. */ }
}

/** How long a request waits for the controller, and the pauses between two looks (varied by 30 %). */
const patience = 10000, pauses = [500, 1000, 1500], probeLimit = 4000, noticeAfter = 1000;
/** An answer this old (ms) still means a free controller. Longer ago, another client's poll can already have begun;
 * the longer value is for the answer to our own look, so that a slow phone gets past it. */
const fresh = 15, freshLook = 100;
/** Nothing is sent later than this after the click, for example by a phone that was asleep meanwhile. */
const tooLate = 30000;
/** Requests whose header block has been seen to arrive. */
const arrives = new Set<string>();
/** Whether the controller answers a look at /ok that is exactly as long as the request to follow; undefined if the
 * look went unanswered. The framing defect depends on that length alone, so it silences the look and not the request.
 * What the two differ in is made up in the value of Connection-After; a PUT always has a Content-Length, so its look
 * gets a body of one byte. */
async function free({method, path, headers = {}, body}: Act, padded: boolean, limit: number) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), limit);
  const sized = method === "PUT" && !plain, own = method === "GET" ? "GET-ONCE" : method;
  const longer = own.length - "GET-ONCE".length + path.length - "/ok".length + (sized ? String(body?.length ?? 0).length - 1 : 0)
    + Object.entries(headers).reduce((n, [name, value]) => n + `${name}: ${value}\r\n`.length, 0);
  try {
    const response = await fetch("/ok", {
      ...once({method: "GET", path: "/ok", body: sized ? new Uint8Array(1) : undefined, headers: {"Connection-After": "close".padEnd(closing.length + longer, "-")}}, padded),
      signal: controller.signal, cache: "no-store", redirect: "manual",
    });
    const text = await response.text();
    if (response.status === 503) return false;
    if (response.status === 413) return undefined;
    // Something between the page and the controller, such as a login or a development server, does not know this
    // kind of request.
    if (text.trim() !== "OK") plain = true;
    checked = true;
    answered();
    return true;
  } catch {
    return controller.signal.aborted ? undefined : false;
  } finally {
    clearTimeout(timer);
  }
}
/** Returns when the controller can take this request, which must not be repeated, with the framing to use; throws
 * NotSentError after about ten seconds. Nothing is asked when a request like it has arrived before and the controller
 * has just answered or, having no Wi-Fi, serves several clients at once. */
export async function controllerFree(act: Act) {
  const elapsed = () => { const p = performance.now(), d = Date.now(); return () => Math.max(performance.now() - p, Date.now() - d); };
  const sinceClick = elapsed(), notice = setTimeout(() => waitingForController.set(true), noticeAfter);
  const shape = shapeOf(act.method, act.path, act.body);
  let padded = needsFraming(shape), age = fresh;
  try {
    await linkReady();
    const waited = elapsed();
    for (let n = 0; ;) {
      await linkReady();
      if (sinceClick() > tooLate) throw new NotSentError();
      if (checked && arrives.has(`${shape} ${padded}`) && (!shared || performance.now() - lastAnswer < age)) return padded;
      const left = patience - waited();
      if (left <= 0) throw new NotSentError();
      const answer = await free(act, padded, Math.max(1000, Math.min(probeLimit, left)));
      if (answer) {
        arrives.add(`${shape} ${padded}`);
        rememberFraming(shape, padded);
        age = freshLook;
        continue;
      }
      if (answer === undefined) padded = !padded;
      const pause = pauses[Math.min(n++, pauses.length - 1)] * (0.7 + 0.6 * Math.random());
      if (waited() + pause > patience) throw new NotSentError();
      await new Promise(resolve => setTimeout(resolve, pause));
    }
  } finally {
    clearTimeout(notice);
    waitingForController.set(false);
  }
}
/** The read that follows a write decides what the user is told, so it waits for the controller like the write did. */
export async function readAfterWrite<T>(read: () => Promise<T>): Promise<T> {
  try { return await read(); }
  catch (error) {
    if (!shared || !transient(error)) throw error;
    // "Not sent" would be wrong here: the write itself did go out.
    await controllerFree({method: "GET", path: "/ok"}).catch(() => { throw error; });
    return read();
  }
}
