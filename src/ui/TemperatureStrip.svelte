<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,language} from '../i18n';
 import type {DeviceState} from '../api';
 import {parseSensorState} from '../sensors';
 import {temperatureConfig,rangeState,monthOf,degrees} from '../temperatures';
 // Reported values from the last state reading (never invented), with each sensor's stored limits.
 let {snapshot,stale,old}:{snapshot:DeviceState;stale:boolean;old:boolean}=$props();
 const readings=$derived(parseSensorState(snapshot.sensors).readings);
 const month=$derived(monthOf(snapshot.localtime));
 const shown=$derived($temperatureConfig.sensors.filter(s=>s.active&&readings[s.rom]).map(s=>{const value=readings[s.rom].value,range=rangeState(s,value,month);return {sensor:s,value,range};}));
 const outside=$derived(shown.filter(s=>s.range==='low'||s.range==='high').length);
</script>
{#if shown.length}
 <aside class="strip" class:stale={stale||old} aria-label={$t('temps.label')}>
  <span class="caption">{$t('temps.label')}{#if stale||old} · {$t('temps.stale')}{/if}</span>
  <ul>{#each shown as item (item.sensor.rom)}
   <li><a href="#sensors" class="chip" class:low={item.range==='low'} class:high={item.range==='high'} aria-label={`${item.sensor.name}: ${degrees(item.value,$language)}. ${item.range==='low'?$t('temps.low'):item.range==='high'?$t('temps.high'):item.range==='ok'?$t('temps.ok'):$t('temps.none')}`}>
    <span class="name">{item.sensor.name}</span><strong>{#if item.range==='low'}<span aria-hidden="true">↓ </span>{:else if item.range==='high'}<span aria-hidden="true">↑ </span>{/if}{degrees(item.value,$language)}</strong>
    {#if item.range==='low'||item.range==='high'}<small>{item.range==='low'?$t('temps.low'):$t('temps.high')}</small>{/if}</a></li>{/each}</ul>
  <span class="visually-hidden" aria-live="polite">{outside?$t('temps.outside',{v0:outside}):''}</span>
 </aside>
{/if}
<style>
 .strip{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;padding:4px clamp(20px,3vw,48px);background:var(--sr-surface);border-bottom:1px solid var(--sr-line);color:var(--sr-ink)}
 .caption{font-size:11px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--sr-muted)}
 ul{display:flex;gap:8px;flex-wrap:wrap;margin:0;padding:0;list-style:none}
 .chip{display:inline-flex;align-items:baseline;gap:8px;min-height:44px;padding:6px 12px;border:1px solid var(--sr-line);border-radius:var(--sr-radius);color:var(--sr-ink);text-decoration:none;font-size:13px;align-items:center}
 .chip:hover{background:var(--sr-soft)}.name{color:var(--sr-muted)}strong{font:600 15px var(--sr-mono);font-variant-numeric:tabular-nums}
 .chip.low,.chip.high{border-color:var(--sr-error);background:var(--sr-error-bg);color:var(--sr-error)}.chip.low .name,.chip.high .name{color:inherit}.chip small{font-size:11px;font-weight:650}
 .stale .chip{opacity:.7}
 .chip:focus-visible{outline:3px solid var(--sr-focus);outline-offset:2px}
 @media(max-width:800px){.strip{padding:2px 16px;flex-wrap:nowrap;overflow-x:auto}.caption{display:none}ul{flex-wrap:nowrap}.chip{white-space:nowrap}}
</style>
