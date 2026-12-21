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
 import {clockText} from '../preview';
 import {rawMeterPercent} from '../pwm';
 import {savedChannels,channelColor} from '../channels';
 import ChannelIdentity from './ChannelIdentity.svelte';
 import RawMeter from './RawMeter.svelte';
 import UnusedChannels from './UnusedChannels.svelte';
 // What the controller reports it is driving now, kept apart from the schedule above it: one line
 // that opens to every channel's exact value. Display only.
 let {snapshot,stale,channels,count,minute,open=$bindable(false)}:{snapshot:DeviceState;stale:boolean;channels:number[];count:number;minute?:number;open?:boolean}=$props();
 const value=(n:number)=>snapshot.pwms[String(n)];
 const lit=$derived(channels.filter(n=>Number(value(n))>0).length);
 const time=$derived(minute===undefined?'':clockText(minute));
</script>
<details class="live-output porcelain" bind:open>
 <summary><svg class="chevron" viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1l3.5 3L2 7"/></svg><h2 id="channels-title">{$t('liveoutput.title')}</h2>
  <span class="bars" aria-hidden="true">{#each channels as n (n)}<i><b style:height={`${Math.max(4,rawMeterPercent(Number(value(n))||0))}%`} style:background={channelColor($savedChannels[n-1])??'var(--sr-accent)'}></b></i>{/each}</span>
  <span class="count">{$t('liveoutput.on',{v0:lit,v1:channels.length})}</span><span class="when" class:stale>{stale?$t('liveoutput.stale',{v0:time}):$t('liveoutput.now',{v0:time})}</span></summary>
 <ol style:--rows={Math.ceil(channels.length/2)} aria-labelledby="channels-title">
  {#each channels as n (n)}<li data-testid="channel"><span class="output-name"><ChannelIdentity number={n}/></span><RawMeter value={value(n)} {stale}/><strong class:zero={!Number(value(n))}>{value(n)}</strong></li>{/each}
 </ol>
 <div class="foot"><p class="meter-key">{$t('app.reportedRawCountsNotBrightnessPercentagesMeterReference0_26f24')}</p><UnusedChannels listed={channels} {count}/><a href="#channels">{$t('app.openChannelControls_7799e')} <span aria-hidden="true">→</span></a></div>
</details>
<style>
 .live-output{margin:16px 0 0;border:1px solid var(--sr-line)}
 .live-output.porcelain>summary{display:flex;align-items:center;gap:8px 14px;min-height:52px;padding:8px 24px;list-style:none;cursor:pointer;font-size:13px}.live-output summary::-webkit-details-marker{display:none}.live-output.porcelain>summary:hover{background:var(--sr-soft)}.live-output.porcelain>summary:focus-visible{outline-offset:-3px}
 .chevron{flex:none;width:9px;height:9px;fill:none;stroke:var(--sr-muted);stroke-width:1.4}[open] .chevron{transform:rotate(90deg)}
 .live-output.live-output.porcelain h2{margin:0;font-size:16px;font-weight:650;letter-spacing:-.2px}
 .bars{display:flex;gap:3px;height:22px}.bars i{display:flex;align-items:flex-end;width:7px;border-radius:1px;background:var(--sr-meter-track);overflow:hidden}.bars b{width:100%;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sr-ink) 40%,transparent)}
 .count,.when{color:var(--sr-muted)}.when{margin-left:auto;font-size:12px}.when.stale{color:var(--sr-amber);font-weight:600}
 ol{list-style:none;margin:0;padding:12px 24px 6px;border-top:1px solid var(--sr-line);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(var(--rows),auto);grid-auto-flow:column;column-gap:48px}
 li{display:grid;grid-template-columns:minmax(120px,210px) minmax(40px,1fr) 44px;align-items:center;gap:12px;min-height:30px;font-size:13px}
 .output-name{min-width:0}.output-name :global(.channel-name){display:flex;align-items:baseline;gap:0 8px}.output-name :global(.channel-name > span.physical-channel),.output-name :global(.channel-name > span.unused-tag){flex:none;margin:0}
 li :global(.raw-meter){height:6px;margin:0}
 li strong{font:600 13px var(--sr-mono);font-variant-numeric:tabular-nums;text-align:right}.zero{color:var(--sr-muted)}li strong.zero{font-weight:400}
 .foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 24px;padding:0 24px 8px;font-size:12px;color:var(--sr-muted)}.live-output .foot.foot p{margin:0;font-size:12px}.foot a{display:inline-flex;align-items:center;gap:6px;min-height:44px;color:var(--sr-teal)}
 @media(max-width:800px){.live-output.porcelain>summary{flex-wrap:wrap;gap:4px 10px;padding:10px 15px}.bars{height:18px;gap:2px}.bars i{width:6px}.count{order:1;flex:1 0 100%}ol{grid-template-columns:minmax(0,1fr);grid-template-rows:none;grid-auto-flow:row;padding:10px 15px 6px}li{grid-template-columns:minmax(0,1fr) minmax(56px,.45fr) 40px;gap:10px;padding:3px 0}.output-name :global(.channel-name){flex-wrap:wrap}.foot{padding:0 15px 8px}}
</style>
