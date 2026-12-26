<!-- SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence. See LICENSE and LICENSING.md. -->
<script lang="ts">
  import { onDestroy } from "svelte";
  import { t } from "./i18n";
  import { coordinate } from "./location";
  import type { Values } from "./system";

  let { draft = $bindable(), baseline, busy, onedit }: {
    draft: Values; baseline: Values; busy: boolean; onedit: () => void;
  } = $props();

  const canLocate = window.isSecureContext && !!navigator.geolocation?.getCurrentPosition;
  let pending = $state(false), failed = $state(false);
  let request = 0;
  function cancel() {
    request++;
    pending = failed = false;
  }
  onDestroy(cancel);
  function choose(custom: boolean) {
    cancel();
    draft.custom = custom;
    if (!custom) {
      draft.latitude = baseline.latitude;
      draft.longitude = baseline.longitude;
    }
    onedit();
  }
  function locate() {
    const id = ++request;
    failed = false;
    pending = true;
    function failure() {
      if (id !== request) return;
      pending = false;
      failed = true;
    }
    try {
      navigator.geolocation.getCurrentPosition(({coords}) => {
        if (id !== request) return;
        pending = false;
        if (busy || !draft.custom) return;
        const {latitude,longitude} = coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return failure();
        draft.latitude = String(Number(latitude.toFixed(6)));
        draft.longitude = String(Number(longitude.toFixed(6)));
        onedit();
      }, failure, {timeout: 10000, maximumAge: 0});
    } catch { failure(); }
  }
  $effect(() => { if (busy) cancel(); });
</script>

<div class="moon-location">
  <label for="moon-location">{$t("location.title")}</label>
  <p id="location-help">{$t("location.about")}</p>
  <select id="moon-location" aria-describedby="location-help" value={draft.custom ? "custom" : "default"}
    onchange={event => choose(event.currentTarget.value === "custom")}>
    <option value="default">{$t("location.default")}</option>
    <option value="custom">{$t("location.custom")}</option>
  </select>
  {#if draft.custom}
    <div class="coordinates">
      <div>
        <label for="latitude">{$t("location.latitude")}</label>
        <input id="latitude" type="text" spellcheck="false" autocomplete="off" placeholder="-33.8688"
          aria-invalid={coordinate(draft.latitude,90) === undefined} aria-describedby="latitude-help"
          bind:value={draft.latitude} oninput={cancel} />
        <small id="latitude-help">{$t("location.south")}</small>
      </div>
      <div>
        <label for="longitude">{$t("location.longitude")}</label>
        <input id="longitude" type="text" spellcheck="false" autocomplete="off" placeholder="151.2093"
          aria-invalid={coordinate(draft.longitude,180) === undefined} aria-describedby="longitude-help"
          bind:value={draft.longitude} oninput={cancel} />
        <small id="longitude-help">{$t("location.west")}</small>
      </div>
    </div>
    {#if canLocate}
      <button type="button" class="secondary" onclick={locate} disabled={pending}>
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
          <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 0v5m0 14v5M0 12h5m14 0h5"/>
        </svg>
        {$t("location.locate")}
      </button>
      <div role="status">{#if pending}{$t("location.pending")}{:else if failed}{$t("location.failed")}{/if}</div>
    {/if}
  {/if}
</div>

<style>
  .moon-location { border-top: 1px solid var(--sr-line); margin-top: 24px; padding-top: 20px; max-width: 760px; }
  .moon-location > label[for="moon-location"] { margin: 0; font-size: 19px; font-weight: 700; }
  .moon-location p { margin: 6px 0 14px; }
  .coordinates { display:grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,210px),1fr)); gap: 8px 18px; margin: 12px 0 18px; }
  .coordinates input { width: 100%; font-variant-numeric: tabular-nums; }
  small { display: block; margin-top: 9px; }
  small, [role=status] { color: var(--sr-muted); font-size: 14px; }
  .secondary { display: inline-flex; gap: 8px; align-items: center; }
  svg { flex-shrink: 0; }
</style>
