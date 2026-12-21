<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts" module>
 import type {PlannedDay} from '../timeline';
 export interface TimelineRow {n:number;label:string;color:string;day?:PlannedDay;state?:'loading'|'error'}
 let instances=0;
</script>
<script lang="ts">
 import type {Snippet} from 'svelte';
 import {t} from '../i18n';
 import {clockText} from '../preview';
 // One lane per planned channel over a shared 24 hour axis, with one playhead. Drawing and local
 // inspection only: it never sends anything; the page decides what a chosen time means.
 // `detail` adds what the Overview shows: planned percentages and a curve that opens below a lane.
 let {rows,minute,nowMinute,label,onchoose,onnow,solid=false,ledMinute,detail,open=$bindable()}:{rows:TimelineRow[];minute:number;nowMinute?:number;label:string;onchoose:(minute:number)=>void;onnow?:()=>void;solid?:boolean;ledMinute?:number;detail?:Snippet<[TimelineRow]>;open?:number}=$props();
 const STEPS=144,uid=`timeline-${instances++}`;
 let width=$state(0);
 const pct=(m:number)=>`${m/1440*100}%`;
 // The Now caption steps aside when the playhead's time is close, and gives way only when both would overlap.
 const away=(m:number|undefined)=>m===undefined||nowMinute===undefined?Infinity:(m-nowMinute)*(width||700)/1440;
 const beside=$derived(Math.abs(away(minute))<46?(away(minute)>0?'left':'right'):undefined);
 const quiet=$derived(Math.abs(away(minute))<27||Math.abs(away(ledMinute))<46);
 const repeated=$derived(new Set(rows.map(r=>r.label).filter((name,i,all)=>all.indexOf(name)!==i)));
 const stops=(day:PlannedDay)=>Array.from({length:STEPS},(_,i)=>0.07+day.level((i+.5)*10)/100*0.93);
 const dark=(day:PlannedDay)=>Array.from({length:STEPS+1},(_,i)=>day.level(Math.min(1439,i*10))).every(v=>!v);
 // Said in the lane itself when there is nothing to draw.
 const note=(row:TimelineRow)=>row.state==='loading'?' ':row.state==='error'||!row.day?$t('overviewlighting.savedPlanningUnavailable_ae2a8'):!detail||!dark(row.day)?'':row.day.unassigned?$t('overviewlighting.noProgramAssignedForToday_0e5f2'):row.day.mode==='daily'&&!row.day.points.length?$t('daycycle.noDailyPoints_68a8d'):'';
</script>
{#snippet name(row:TimelineRow)}<i style:background={row.color}></i><span class="text">{row.label}</span>{#if repeated.has(row.label)}<small>CH {String(row.n).padStart(2,'0')}</small>{/if}{#if row.day?.mode==='weekly'&&!note(row)}<small>{row.day.unassigned?$t('preview.laneNoProgram'):$t('preview.laneToday')}</small>{:else if row.day?.mode==='fixed'}<small>{$t('timeline.fixed')}</small>{/if}{/snippet}
<div class="timeline" class:single={!rows.length} class:detailed={!!detail}>
 {#if detail&&rows.length}<span class="column" aria-hidden="true">{$t('timeline.scheduled')}</span>{/if}
 <div class="rows">
  {#each rows as row (row.n)}{@const text=note(row)}
   <div class="row" class:open={detail&&open===row.n} data-channel={row.n}>
    {#if detail}<button type="button" class="lane-name" aria-expanded={open===row.n} disabled={!row.day} onclick={()=>open=open===row.n?undefined:row.n}><svg class="chevron" viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1l3.5 3L2 7"/></svg>{@render name(row)}</button>
    {:else}<span class="lane-name" aria-hidden="true">{@render name(row)}</span>{/if}
    <div class="lane" class:empty={!!text} class:pending={row.state==='loading'}>{#if text}<em>{text}</em>{:else}<svg viewBox="0 0 {STEPS} 1" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="{uid}-{row.n}">{#each stops(row.day!) as opacity,i}<stop offset={(i+.5)/STEPS} stop-color={row.color} stop-opacity={opacity}/>{/each}</linearGradient></defs><rect x="0" y="0" width={STEPS} height="1" fill="url(#{uid}-{row.n})"/></svg>{/if}</div>
    {#if detail}{@const v=row.day&&!row.state?Math.round(row.day.level(minute)):undefined}<strong class="value" class:zero={!v} data-testid="planned-level"><span class="visually-hidden">{`${$t('timeline.scheduled')} `}</span>{v===undefined?'–':`${v}%`}</strong>
     {#if open===row.n&&row.day}{@render detail(row)}{/if}{/if}
   </div>
  {:else}<div class="lane blank" aria-hidden="true"></div>{/each}
  <div class="track" bind:clientWidth={width}>
   {#if nowMinute!==undefined}<span class="now {beside??''}" class:quiet style:left={pct(nowMinute)}>{#if onnow}<button type="button" tabindex={quiet?-1:0} aria-label={$t('timeline.backToNow')} onclick={onnow}>{$t('preview.now')}</button>{:else}<small aria-hidden="true">{$t('preview.now')}</small>{/if}</span>{/if}
   {#if ledMinute!==undefined}<span class="led" style:left={pct(ledMinute)} aria-hidden="true"></span>{/if}
   <span class="playhead" class:solid style:left={pct(minute)} aria-hidden="true"><small>{clockText(minute)}</small></span>
   <input class="scrub" type="range" min="0" max="1439" step="1" value={minute} aria-label={label} aria-valuetext={clockText(minute)} oninput={e=>onchoose(e.currentTarget.valueAsNumber)} />
  </div>
 </div>
 <div class="axis" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
</div>
<style>
 /* The names column includes the space before the lanes, the values column the space after them. */
 .timeline{--names:206px;--values:0px;position:relative;margin:26px 0 4px}
 .timeline.single{--names:0px}.timeline.detailed{--values:80px;margin-top:38px}
 .rows{position:relative;display:grid;gap:4px}.detailed .rows{gap:0}
 .row{display:grid;grid-template-columns:var(--names) minmax(0,1fr) var(--values);align-items:center;min-width:0}.detailed .row{min-height:28px}
 .lane-name{display:flex;align-items:center;gap:6px;height:14px;min-width:0;margin-right:16px;font-size:11px;font-weight:600;color:var(--sr-ink);white-space:nowrap}
 .text{overflow:hidden;text-overflow:ellipsis}.lane-name small{flex:none;font-size:10px;font-weight:500;color:var(--sr-muted)}
 .timeline button.lane-name{position:relative;z-index:4;height:auto;min-height:28px;padding:0;border:0;border-radius:2px;background:transparent;color:var(--sr-ink);font-size:12px;text-align:left}
 .timeline button.lane-name:hover:not(:disabled){background:transparent;color:var(--sr-accent)}.timeline button.lane-name:disabled{opacity:1}
 .timeline button.lane-name:focus-visible{outline-offset:1px}
 .chevron{flex:none;width:8px;height:8px;fill:none;stroke:var(--sr-muted);stroke-width:1.4}.open .chevron{transform:rotate(90deg)}button:disabled .chevron{visibility:hidden}
 i{flex:none;display:inline-block;width:7px;height:7px;border-radius:50%}
 .lane{height:14px;min-width:0}.detailed .lane{height:18px}
 .lane svg{display:block;width:100%;height:100%;border-radius:2px;background:var(--sr-input)}
 .lane.blank{height:34px;border-radius:2px;background:var(--sr-input)}
 .lane.empty{display:flex;align-items:center;border:1px dashed var(--sr-line);border-radius:2px}.lane.pending{border-style:solid;border-color:transparent;background:var(--sr-input)}
 .lane em{padding:0 10px;overflow:hidden;font:500 11px/1.45 var(--sr-font);white-space:nowrap;text-overflow:ellipsis;color:var(--sr-muted)}
 .value{font:600 14px var(--sr-mono);font-variant-numeric:tabular-nums;text-align:right;color:var(--sr-ink)}.value.zero{font-weight:400;color:var(--sr-muted)}
 .column{position:absolute;top:-24px;right:0;font-size:11px;color:var(--sr-muted)}
 .track{position:absolute;top:0;bottom:0;left:var(--names);right:var(--values);pointer-events:none}
 .axis{display:flex;justify-content:space-between;margin:10px var(--values) 0 var(--names);font:11px var(--sr-mono);color:var(--sr-muted)}.detailed .axis{margin-top:14px}
 .now,.playhead,.led{position:absolute;top:-6px;bottom:-6px;width:0;pointer-events:none}
 .now{border-left:1px dotted var(--sr-muted)}.now small,.timeline .now button{position:absolute;top:-16px;left:0;transform:translateX(-50%);font:600 9px var(--sr-font);letter-spacing:.08em;text-transform:uppercase;color:var(--sr-muted)}
 .timeline .now button{top:-24px;z-index:4;min-width:32px;min-height:24px;padding:4px;border:0;border-radius:2px;background:transparent;pointer-events:auto}.timeline .now button:hover:not(:disabled){background:transparent;color:var(--sr-ink);text-decoration:underline;text-underline-offset:3px}.timeline .now button:focus-visible{outline-offset:0}
 .now.left :is(small,button){transform:translateX(-100%)}.now.right :is(small,button){transform:none}
 .now.quiet :is(small,button){visibility:hidden}
 .led{border-left:2px solid var(--sr-accent);opacity:.75}
 .playhead{z-index:2;border-left:2px dashed var(--sr-ink)}
 .playhead small{position:absolute;top:-24px;left:0;transform:translateX(-50%);padding:1px 6px;border:1px dashed var(--sr-ink);border-radius:var(--sr-radius);background:var(--sr-surface);font:600 11px var(--sr-mono);white-space:nowrap}
 .playhead::after{content:'';position:absolute;bottom:-7px;left:-9px;width:12px;height:12px;border:2px solid var(--sr-ink);border-radius:50%;background:var(--sr-surface)}
 .playhead.solid{border-left:2px solid var(--sr-accent);filter:drop-shadow(0 0 5px color-mix(in srgb,var(--sr-accent) 65%,transparent))}
 .playhead.solid small{border:1px solid var(--sr-accent);background:var(--sr-accent);color:var(--sr-action-ink)}
 .playhead.solid::after{border:0;background:var(--sr-accent)}
 .scrub{position:absolute;inset:-8px 0;width:100%;height:calc(100% + 16px);margin:0;opacity:0;cursor:ew-resize;z-index:3;pointer-events:auto;touch-action:pan-y}
 .track:has(.scrub:focus-visible){outline:3px solid var(--sr-focus);outline-offset:10px;border-radius:2px}
 /* Phones: each name sits above its own lane, which then uses the whole width. */
 @media(max-width:800px){
  .timeline,.timeline.detailed{--names:0px;--values:0px;margin-top:28px}.timeline.detailed{margin-top:36px}
  .rows{gap:6px}.row{grid-template-columns:minmax(0,1fr);gap:2px}
  .lane{height:10px}.lane-name{overflow:hidden;margin-right:0;line-height:14px}
  .detailed .rows{gap:7px}.detailed .row{grid-template-columns:minmax(0,1fr) auto;gap:0;min-height:0}
  .detailed .lane{grid-column:1/-1;height:12px}
  .axis{font-size:10px}
  .timeline button.lane-name{justify-self:start;max-width:100%;padding-right:8px;background:var(--sr-surface)}.timeline button.lane-name:hover:not(:disabled){background:var(--sr-surface)}
  .value{grid-column:2;grid-row:1;position:relative;z-index:4;padding-left:8px;background:var(--sr-surface);pointer-events:none}
  .column{display:none}.lane em{font-size:10px}.detailed .lane.empty{height:18px}
 }
</style>
