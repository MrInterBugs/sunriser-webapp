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
 import {temperatureConfig,rangeState,monthOf,degrees,type TemperatureSensor,type RangeState} from '../temperatures';
 import RangeGauge from './RangeGauge.svelte';
 // Header temperatures. Reported values from the last state reading (never invented) against each
 // sensor's stored limits. The readout fills the header's spare width: all sensors (up to three)
 // with names where there is room, otherwise the one that needs attention first, otherwise the icon.
 // The button opens a panel with every sensor, its range and a link to Sensors.
 let {snapshot,stale,old=false,id}:{snapshot:DeviceState;stale:boolean;old?:boolean;id:string}=$props();
 const readings=$derived(parseSensorState(snapshot.sensors).readings);
 const month=$derived(monthOf(snapshot.localtime));
 const shown=$derived($temperatureConfig.sensors.filter(s=>s.active&&readings[s.rom]).map(s=>{const value=readings[s.rom].value;return {sensor:s,value,range:rangeState(s,value,month)};}));
 const alert=(r:RangeState)=>r==='low'||r==='high';
 // Sensors outside their range lead, so the narrowest readout still shows them.
 const ordered=$derived([...shown.filter(s=>alert(s.range)),...shown.filter(s=>!alert(s.range))]);
 const outside=$derived(shown.filter(s=>alert(s.range)).length);
 const dated=$derived(stale||old);
 let open=$state(false),button=$state<HTMLButtonElement>(),root=$state<HTMLDivElement>();
 const short=(v:number)=>degrees(v,$language).replace(' °C','°');
 const rangeWord=(r:RangeState)=>r==='low'?$t('temps.low'):r==='high'?$t('temps.high'):r==='ok'?$t('temps.ok'):$t('temps.none');
 const summary=$derived(`${$t('temps.label')}${dated?` (${$t('temps.stale')})`:''}: ${shown.map(s=>`${s.sensor.name} ${degrees(s.value,$language)}, ${rangeWord(s.range)}`).join('; ')}`);
 function limitText(s:TemperatureSensor,r:RangeState){
  if(r==='high')return $t('temps.above',{v0:degrees(s.max!,$language)});
  if(r==='low')return $t('temps.below',{v0:degrees(s.min!,$language)});
  if(r==='ok')return s.min!==undefined&&s.max!==undefined?$t('temps.within',{v0:degrees(s.min,$language).replace(' °C',''),v1:degrees(s.max,$language)}):s.max!==undefined?$t('temps.atMost',{v0:degrees(s.max,$language)}):$t('temps.atLeast',{v0:degrees(s.min!,$language)});
  return s.min===undefined&&s.max===undefined?$t('temps.noLimits'):$t('temps.offSeason');
 }
 function close(focus=false){open=false;if(focus)button?.focus();}
</script>
<svelte:window onkeydown={e=>{if(open&&e.key==='Escape'){e.preventDefault();close(true);}}} onclick={e=>{if(open&&root&&!root.contains(e.target as Node))close();}}/>
{#if shown.length}
<div class="temps n{Math.min(ordered.length,3)}" class:more={ordered.length>3} class:alerting={outside>0} class:dated bind:this={root}>
 <button type="button" class="readout" bind:this={button} aria-expanded={open} aria-controls={id} aria-label={summary} onclick={()=>open=!open}>
  <svg class="thermo" width="14" height="22" viewBox="0 0 14 22" aria-hidden="true"><path d="M5 3.5a2 2 0 0 1 4 0v9.3a4.2 4.2 0 1 1-4 0z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="16.4" r="2.2" fill="currentColor"/><path d="M7 15V8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
  {#each ordered.slice(0,3) as item,i (item.sensor.rom)}
   <span class="item i{i}" class:bad={alert(item.range)} aria-hidden="true">
    <small>{item.sensor.name}</small>
    <span class="value">{#if item.range==='high'}<span class="arrow">↑</span>{:else if item.range==='low'}<span class="arrow">↓</span>{/if}{short(item.value)}</span>
    {#if item.range!=='none'}<RangeGauge value={item.value} min={item.sensor.min} max={item.sensor.max} width={42} height={4}/>{/if}
   </span>
  {/each}
  {#if ordered.length>1}<span class="extra one" aria-hidden="true">+{ordered.length-1}</span>{/if}
  {#if ordered.length>3}<span class="extra three" aria-hidden="true">+{ordered.length-3}</span>{/if}
 </button>
 <span class="visually-hidden" aria-live="polite">{outside?$t('temps.outside',{v0:outside}):''}</span>
 <div class="panel" {id} role="group" aria-label={$t('temps.label')} hidden={!open}>
  <p class="panel-title"><span>{$t('temps.label')}</span><span class="live">{dated?$t('temps.stale'):$t('temps.live')}</span></p>
  <ul>{#each ordered as item (item.sensor.rom)}
   <li class:bad={alert(item.range)}>
    <div class="row"><span class="name">{item.sensor.name}</span><strong>{#if item.range==='high'}<span class="arrow" aria-hidden="true">↑</span>{:else if item.range==='low'}<span class="arrow" aria-hidden="true">↓</span>{/if}{degrees(item.value,$language)}</strong></div>
    {#if item.range!=='none'}<RangeGauge value={item.value} min={item.sensor.min} max={item.sensor.max} wide height={6}/>{/if}
    <span class="limit">{limitText(item.sensor,item.range)}{#if item.sensor.months.length&&item.range!=='none'} · {$t('temps.selectedMonths')}{/if}</span>
   </li>{/each}</ul>
  <a href="#sensors" onclick={()=>close()}>{$t('temps.settings')} <span aria-hidden="true">→</span></a>
 </div>
</div>
{/if}
<style>
 .temps{position:relative;display:flex;justify-content:flex-end;align-items:center;min-width:0}
 .readout{display:flex;align-items:center;gap:12px;min-height:44px;min-width:44px;padding:4px 10px;border:1px solid transparent;border-radius:var(--sr-radius);background:transparent;color:var(--sr-ink);font:inherit;cursor:pointer;transition:none;white-space:nowrap}
 .readout:hover:not(:disabled){background:var(--sr-soft);color:var(--sr-ink)}
 .readout[aria-expanded=true]{background:var(--sr-soft);border-color:var(--sr-line)}
 .thermo{flex:none;color:var(--sr-muted)}
 .alerting .thermo{color:var(--sr-error)}.dated .thermo{color:var(--sr-amber)}
 .item{display:none;grid-template-columns:auto;justify-items:start;gap:2px;line-height:1.15;min-width:0}
 .item small{display:none;max-width:100px;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;font-weight:600;letter-spacing:.01em;color:color-mix(in srgb,var(--sr-ink) 30%,var(--sr-muted))}
 .value{font:600 16px var(--sr-mono);font-variant-numeric:tabular-nums;letter-spacing:-.4px}
 .item :global(.gauge){display:none;margin-top:3px}
 .item.bad .value,.item.bad small{color:var(--sr-error)}
 .arrow{font-family:var(--sr-font);font-size:12px;margin-right:2px}
 .dated .value{opacity:.65}
 .extra{display:none;font-size:12px;font-weight:650;color:var(--sr-muted)}
 /* Widths of the header space the readout may use (the parent is the size container). */
 @container readouts (min-width:96px){.item.i0{display:grid}}
 @container readouts (min-width:150px){.item :global(.gauge){display:inline-block}.extra.one{display:inline}}
 /* Thresholds leave room for the widest names (ellipsis beyond 100 px, 84 px for three). */
 @container readouts (min-width:260px){.n2 .item.i1{display:grid}.n2 .extra.one{display:none}.n2 .item small{display:block}}
 @container readouts (min-width:330px){.n3 .item.i1,.n3 .item.i2{display:grid}.n3 .extra.one{display:none}.n3 .item small{display:block;max-width:84px}}
 @container readouts (min-width:370px){.more .extra.three{display:inline}}
 @container readouts (min-width:150px){.n1 .item small{display:block}}
 .panel{position:absolute;z-index:25;top:calc(100% + 8px);right:0;width:min(320px,calc(100vw - 24px));padding:12px 16px 4px;background:var(--sr-surface);border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);box-shadow:0 16px 32px #0005;text-align:left;white-space:normal}
 .panel[hidden]{display:none}
 .panel-title{display:grid;gap:4px;margin:0 0 4px;font-size:11px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--sr-muted)}
 .live{text-transform:none;letter-spacing:0;font-weight:500}.live::before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--sr-active);margin-right:6px;vertical-align:1px}.dated .live::before{background:var(--sr-amber)}
 ul{list-style:none;margin:0;padding:0}
 li{display:grid;gap:8px;padding:10px 0 12px;border-bottom:1px solid var(--sr-line)}
 .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.name{min-width:0;overflow-wrap:anywhere;font-size:13px;font-weight:650}
 .row strong{flex:none;font:600 19px var(--sr-mono);letter-spacing:-.4px}
 li.bad .row strong,li.bad .limit{color:var(--sr-error)}
 .limit{font-size:12px;color:var(--sr-muted)}
 .panel a{display:flex;align-items:center;gap:6px;min-height:44px;font-size:13px;font-weight:600}
</style>
