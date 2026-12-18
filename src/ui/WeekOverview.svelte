<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,renderText} from '../i18n';
 import type {Message} from '../messages.js';
 import type {Point} from '../schedules';
 import {weekCurve,WEEK,DAY} from '../weekcurve';
 // The planned week for one channel, drawn exactly as the controller plays it. It follows the
 // draft being edited, so it previews unsaved assignments without writing anything.
 let {week,programs,dayNames,channelLabel}:{week:number[];programs:{id:number;name:string;points:Point[]}[];dayNames:Message[];channelLabel:string}=$props();
 const curve=$derived(weekCurve(week,programs));
 const W=700,H=160,x=(m:number)=>m/WEEK*W,y=(p:number)=>H-p/100*H;
 const line=$derived(curve.vertices.map(([m,p])=>`${x(m).toFixed(1)},${y(p).toFixed(1)}`).join(' '));
 const area=$derived(`0,${H} ${line} ${W},${H}`);
 const name=(id:number)=>programs.find(p=>p.id===id)?.name??'';
</script>
<section class="week-overview" aria-label={$t('weekoverview.label',{v0:channelLabel})}>
 <h3>{$t('weekoverview.title')}</h3>
 <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={curve.empty?$t('weekoverview.emptyChart'):$t('weekoverview.chart',{v0:channelLabel})} preserveAspectRatio="none">
  {#each curve.days as d}
   <rect class="day" class:none={!d.program} x={x(d.slot*DAY)} y="0" width={x(DAY)} height={H}/>
   <line class="midnight" x1={x(d.slot*DAY)} x2={x(d.slot*DAY)} y1="0" y2={H}/>
  {/each}
  {#each [25,50,75] as p}<line class="grid" x1="0" x2={W} y1={y(p)} y2={y(p)}/>{/each}
  <polygon class="fill" points={area}/>
  <polyline class="curve" points={line} fill="none"/>
 </svg>
 <ol class="days">{#each curve.days as d}
  <li class:none={!d.program}><strong>{$renderText(dayNames[d.weekday])}</strong>
   <span>{#if d.program}#{d.program} {name(d.program)}{d.viaDefault?' · '+$t('weekoverview.viaDefault'):''}{:else}{$t('weekoverview.noProgram')}{/if}</span></li>
 {/each}</ol>
 <p>{curve.empty?$t('weekoverview.emptyNote'):$t('weekoverview.acrossMidnightNote')}</p>
</section>
<style>
 .week-overview{margin:0 0 20px}h3{margin:0 0 8px;font-size:16px}
 svg{display:block;width:100%;height:160px;border:1px solid var(--sr-control-line);background:var(--sr-input);color:var(--sr-teal)}
 .day.none{fill:var(--sr-line);fill-opacity:.35}.day{fill:none}
 .midnight{stroke:var(--sr-control-line);stroke-width:1.5;vector-effect:non-scaling-stroke}.grid{stroke:var(--sr-line);stroke-dasharray:3 4;vector-effect:non-scaling-stroke}
 .fill{fill:var(--sr-accent);fill-opacity:.14}.curve{stroke:var(--sr-teal);stroke-width:2.5;vector-effect:non-scaling-stroke}
 .days{list-style:none;margin:8px 0 0;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;font-size:12px}
 .days li{display:flex;flex-direction:column;gap:2px;padding:4px 6px;border-left:2px solid var(--sr-teal);min-width:0;overflow-wrap:anywhere}.days li.none{border-left-color:var(--sr-control-line);color:var(--sr-muted)}
 p{margin:6px 0 0;font-size:12px;color:var(--sr-muted)}
 @media(max-width:700px){.days{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
