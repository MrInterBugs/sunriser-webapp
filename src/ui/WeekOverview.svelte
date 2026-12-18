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
 import {weekCurve,WEEK_DAYS,WEEK,DAY} from '../weekcurve';
 // The planned week for one channel, drawn exactly as the controller plays it, and the editor of
 // its assignments: each day's programme select sits under that day's part of the chart. It
 // follows the draft being edited, so it previews unsaved assignments without writing anything.
 // `week` is the draft (Sunday..Saturday, then the default slot); selects bind straight into it.
 let {week,programs,dayNames,channelLabel,today,nowMinute,help,modeHelp}:{week:number[];programs:{id:number;name:string;points:Point[]}[];dayNames:Message[];channelLabel:string;today?:number;nowMinute?:number;help:string;modeHelp:string}=$props();
 const curve=$derived(weekCurve(week,programs));
 const W=1400,H=180,x=(m:number)=>m/WEEK*W,y=(p:number)=>H-6-p/100*(H-22);
 const line=$derived(curve.vertices.map(([m,p])=>`${x(m).toFixed(1)},${y(p).toFixed(1)}`).join(' '));
 const area=$derived(`0,${H} ${line} ${W},${H}`);
 // Programme colours: the theme accent first, then fixed hues that stay distinct from each other and
 // from every theme's accent on its dark canvas (a theme's own second colour can match one of them).
 const hues=['var(--sr-accent)','#8fc3dc','#b9aef0','#9fd8b5','#dba3c4','#ee9f7c'];
 const hue=(id:number)=>{const i=programs.findIndex(p=>p.id===id);return i<0?'transparent':hues[i%hues.length];};
 const known=(id:number)=>programs.some(p=>p.id===id);
 const name=(id:number)=>programs.find(p=>p.id===id)?.name??'';
 const programText=(id:number)=>known(id)?`#${id} ${name(id)}`:`${$t('schedules.unknownProgram_4e9d0')}${id}`;
 // A day's own choice that the controller cannot use (an unknown programme) is shown as chosen.
 const face=(weekday:number,effective:number,viaDefault:boolean)=>week[weekday]!==0&&!known(week[weekday])?programText(week[weekday]):effective?programText(effective):$t('weekoverview.noProgram');
 const spark=(slot:number)=>{const s=slot*DAY,e=s+DAY,v=curve.vertices;const at=(m:number)=>{for(let i=1;i<v.length;i++)if(m<=v[i][0]){const [a,b]=v[i-1],[c,d]=v[i];return c===a?d:b+(d-b)*(m-a)/(c-a);}return v[v.length-1][1];};
  return [[s,at(s)] as [number,number],...v.filter(([m])=>m>s&&m<e),[e,at(e)] as [number,number]].map(([m,p])=>`${((m-s)/DAY*100).toFixed(1)},${(30-p/100*26).toFixed(1)}`).join(' ');};
 const selects:HTMLSelectElement[]=[];
 function pick(weekday:number){const select=selects[weekday];if(!select)return;select.focus();try{select.showPicker?.();}catch{/* Not every browser opens a select from script; focus is enough. */}}
 const nowSlot=$derived(today===undefined?-1:WEEK_DAYS.indexOf(today as typeof WEEK_DAYS[number]));
</script>
<section class="week-overview" aria-label={$t('weekoverview.label',{v0:channelLabel})}>
 <div class="head">
  <h3>{channelLabel} <span>· {$t('weekoverview.weeklyPlan')}</span></h3>
  <ul class="legend" aria-label={$t('weekoverview.legend')}>{#each programs as p}<li><i style:background={hue(p.id)}></i>#{p.id} {p.name}</li>{/each}<li class="none"><i></i>{$t('weekoverview.noProgram')}</li></ul>
 </div>
 <div class="chart">
  <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={curve.empty?$t('weekoverview.emptyChart'):$t('weekoverview.chart',{v0:channelLabel})} preserveAspectRatio="none">
   <defs>
    <linearGradient id="week-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--sr-accent)" stop-opacity=".38"/><stop offset="1" stop-color="var(--sr-accent)" stop-opacity=".03"/></linearGradient>
    <pattern id="week-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="var(--sr-line)" stroke-width="3"/></pattern>
   </defs>
   {#each curve.days as d}
    {#if d.slot%2===1}<rect class="band" x={x(d.slot*DAY)} y="0" width={x(DAY)} height={H}/>{/if}
    {#if !d.program}<rect x={x(d.slot*DAY)} y="0" width={x(DAY)} height={H} fill="url(#week-hatch)" opacity=".5"/>{/if}
    {#if d.slot===nowSlot}<rect class="today" x={x(d.slot*DAY)} y="0" width={x(DAY)} height={H}/>{/if}
   {/each}
   {#each [50,100] as p}<line class="grid" x1="0" x2={W} y1={y(p)} y2={y(p)}/>{/each}
   <polygon points={area} fill="url(#week-fill)"/>
   <polyline class="curve" points={line} fill="none"/>
   {#if nowSlot>=0&&nowMinute!==undefined}<line class="now" x1={x(nowSlot*DAY+nowMinute)} x2={x(nowSlot*DAY+nowMinute)} y1="0" y2={H}/>{/if}
  </svg>
  <div class="columns" aria-hidden="true">{#each curve.days as d}<button type="button" tabindex="-1" onclick={()=>pick(d.weekday)}>{#if d.slot===nowSlot}<span class="today-tag">{$t('weekoverview.today')}</span>{/if}{#if !d.program}<span class="none-tag">{$t('weekoverview.noProgram')}</span>{/if}</button>{/each}</div>
 </div>
 <ol class="days">{#each curve.days as d}
  <li class:today={d.slot===nowSlot} class:empty={!d.program} style:--hue={d.program?hue(d.program):'transparent'}>
   <span class="dayname"><span class="short" aria-hidden="true">{$renderText(dayNames[d.weekday]).slice(0,3)}</span><span class="full">{$renderText(dayNames[d.weekday])}</span>{#if d.slot===nowSlot}<em>{$t('weekoverview.today')}</em>{/if}</span>
   <svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points={spark(d.slot)} fill="none"/></svg>
   <div class="picker">
    <span class="face" aria-hidden="true"><span class="pname">{face(d.weekday,d.program,d.viaDefault)}</span>{#if d.viaDefault}<small>{$t('weekoverview.viaDefault')}</small>{/if}</span>
    <select aria-label={$renderText(dayNames[d.weekday])} bind:this={selects[d.weekday]} bind:value={week[d.weekday]}><option value={0}>{$t('schedules.useDefault_906d2')}</option>{#each programs as p}<option value={p.id}>#{p.id} {p.name}</option>{/each}{#if week[d.weekday]!==0&&!known(week[d.weekday])}<option value={week[d.weekday]}>{programText(week[d.weekday])}</option>{/if}</select>
   </div>
  </li>{/each}</ol>
 {#if curve.empty}<p class="empty-note">{$t('weekoverview.emptyNote')}</p>{/if}
 <div class="fallback">
  <div class="picker wide" style:--hue={week[7]&&known(week[7])?hue(week[7]):'transparent'}><span class="label" aria-hidden="true">{$renderText(dayNames[7])}</span><span class="hint">{$t('weekoverview.defaultHint')}</span>
   <span class="control"><span class="face" aria-hidden="true"><span class="pname">{week[7]?programText(week[7]):$t('schedules.noDefaultProgram_3401e')}</span></span>
   <select aria-label={$renderText(dayNames[7])} bind:value={week[7]}><option value={0}>{$t('schedules.noDefaultProgram_3401e')}</option>{#each programs as p}<option value={p.id}>#{p.id} {p.name}</option>{/each}{#if week[7]!==0&&!known(week[7])}<option value={week[7]}>{programText(week[7])}</option>{/if}</select></span>
  </div>
  <details class="about"><summary>{$t('weekoverview.about')}</summary><p data-testid="week-help">{help}</p><p>{curve.empty?$t('weekoverview.emptyNote'):$t('weekoverview.acrossMidnightNote')}</p><p class="mode-help">{modeHelp}</p></details>
 </div>
</section>
<style>
 .week-overview{margin:0}
 .head{display:flex;justify-content:space-between;align-items:baseline;gap:8px 20px;flex-wrap:wrap;margin-bottom:14px}
 h3{margin:0;font-size:18px;overflow-wrap:anywhere}h3 span{font-weight:500;color:var(--sr-muted)}
 .legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0;padding:0;list-style:none;font-size:12px;color:var(--sr-muted)}
 .legend li{display:flex;align-items:center;gap:6px;min-width:0;overflow-wrap:anywhere}.legend i{flex:none;width:10px;height:10px;border-radius:2px}
 .legend .none i{border:1px solid var(--sr-line);background:repeating-linear-gradient(45deg,var(--sr-line) 0 2px,transparent 2px 4px)}
 .chart{position:relative}
 svg[role=img]{display:block;width:100%;height:180px;border-radius:var(--sr-radius);background:var(--sr-input)}
 .band{fill:var(--sr-ink);fill-opacity:.03}
 .today{fill:var(--sr-accent);fill-opacity:.08}
 .grid{stroke:var(--sr-ink);stroke-opacity:.09;vector-effect:non-scaling-stroke}
 .curve{stroke:var(--sr-accent);stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}
 .now{stroke:var(--sr-ink);stroke-width:1.5;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
 .columns{position:absolute;inset:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
 .columns button{position:relative;min-height:0;padding:0;border:0;border-radius:0;background:transparent;cursor:pointer;transition:none}
 .columns button:hover:not(:disabled){background:color-mix(in srgb,var(--sr-ink) 5%,transparent)}
 .today-tag{position:absolute;top:8px;left:10px;font:700 10px var(--sr-font);letter-spacing:.08em;text-transform:uppercase;color:var(--sr-accent)}
 .none-tag{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:2px 8px;border-radius:var(--sr-radius);background:var(--sr-input);font-size:11px;color:var(--sr-muted);white-space:nowrap}
 .days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));margin:8px 0 0;padding:0;list-style:none}
 .days li{display:grid;grid-template-rows:auto 1fr;gap:8px;min-width:0;padding:10px 6px 8px;border-top:3px solid var(--hue)}
 .days li.empty{border-top-color:var(--sr-line)}
 .days li.today{background:color-mix(in srgb,var(--sr-accent) 7%,transparent)}
 .dayname{display:flex;align-items:baseline;gap:6px;font-size:13px;font-weight:650}.dayname .full{display:none}
 .dayname em{font:700 10px var(--sr-font);font-style:normal;letter-spacing:.08em;text-transform:uppercase;color:var(--sr-accent)}
 .spark{display:none}
 /* The native select stays the control (keyboard, screen readers, phone pickers); a face shows the
    whole programme name, wrapping instead of being cut off. */
 .picker{position:relative;display:block;min-width:0}
 .days .picker{display:flex}.days .face{flex:1}
 .face{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:44px;padding:6px 26px 6px 10px;border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);background:var(--sr-input);color:var(--sr-ink);font-size:13px;line-height:1.3}
 .face::after{content:'⌄';position:absolute;right:10px;top:50%;transform:translateY(-62%);color:var(--sr-muted)}
 .pname{overflow-wrap:anywhere}
 .face small{font-size:11px;color:var(--sr-muted)}
 .empty .face{color:var(--sr-muted)}
 .picker>select,.control>select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}
 .picker:hover .face{border-color:var(--sr-ink)}
 .picker:has(select:focus-visible) .face{outline:3px solid var(--sr-focus);outline-offset:2px}
 .empty-note{margin:10px 0 0;font-size:13px;color:var(--sr-muted)}
 .fallback{display:flex;justify-content:space-between;align-items:flex-start;gap:12px 32px;flex-wrap:wrap;margin-top:18px;padding-top:14px;border-top:1px solid var(--sr-line)}
 .wide{display:grid;gap:2px;min-width:min(320px,100%)}.wide .label{font-size:14px;font-weight:650}.wide .hint{font-size:12px;color:var(--sr-muted)}
 .control{position:relative;display:block;margin-top:6px}.wide .face{border-left:3px solid var(--hue)}
 .about{max-width:70ch;font-size:13px;color:var(--sr-muted)}.about summary{display:flex;align-items:center;min-height:44px;cursor:pointer}.about p{margin:0 0 8px;line-height:1.6}
 @media(max-width:800px){
  .chart{display:none}
  .days{grid-template-columns:minmax(0,1fr);margin:0}
  .days li{grid-template-columns:minmax(0,1fr) 88px;grid-template-rows:auto;align-items:center;gap:6px 12px;padding:10px 10px 10px 12px;border-top:0;border-left:3px solid var(--hue);border-bottom:1px solid var(--sr-line)}
  .days li.empty{border-left-color:var(--sr-line)}
  .dayname{display:flex;flex-wrap:wrap;gap:2px 8px}.dayname .short{display:none}.dayname .full{display:block}
  .spark{display:block;width:100%;height:30px}.spark polyline{stroke:var(--sr-accent);stroke-width:1.6;vector-effect:non-scaling-stroke}
  .days .picker{grid-column:1/-1}
  .fallback{flex-direction:column;align-items:stretch}.wide{min-width:0}
 }
</style>
