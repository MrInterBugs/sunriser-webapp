<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,renderText,language,numberText} from '../i18n';
 import type {UiText} from '../messages.js';
 import {clockText} from '../preview';
 import {parseTime} from '../schedules';
 import type {PlannedDay} from '../timeline';
 // One channel's planned day as a curve, on the same time axis as the lane above it. Its parts sit in
 // the timeline's own columns, so the shared playhead runs straight through it.
 let {day,color,minute,plan}:{day:PlannedDay;color:string;minute:number;plan:UiText}=$props();
 const level=$derived(Math.round(day.level(minute)*10)/10);
 const line=$derived([...new Set([...Array.from({length:145},(_,i)=>i*10),...day.points.map(p=>parseTime(p.time)??0)])].sort((a,b)=>a-b).map(m=>`${m},${(100-day.level(m)).toFixed(1)}`).join(' '));
 const place=(m:number,v:number)=>`left:${m/14.4}%;top:${100-v}%`;
</script>
<div class="note"><span>{$renderText(plan)}</span>{#if day.points.length}<span>{day.points.length} {day.points.length===1?$t('common.point'):$t('common.points')}</span>{/if}<span class="at">{clockText(minute)} <strong data-testid="cycle-coordinate">{numberText(level,$language,Number.isInteger(level)?0:1)}%</strong></span></div>
<div class="plot" aria-hidden="true">
 <svg viewBox="0 0 1440 100" preserveAspectRatio="none"><line x1="0" x2="1440" y1="50" y2="50"/><polygon points="0,100 {line} 1440,100" fill={color}/><polyline points={line} stroke={color}/></svg>
 {#each day.points as p}<i style={place(parseTime(p.time)??0,p.percent??0)} style:border-color={color}></i>{/each}
 <i class="here" style={place(minute,level)}></i>
</div>
<div class="scale" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
<style>
 .note{align-self:start;display:grid;gap:3px;min-width:0;padding:12px 16px 0 15px;font-size:11px;line-height:1.45;color:var(--sr-muted);overflow-wrap:anywhere}
 .at{color:var(--sr-ink)}.at strong{font:600 12px var(--sr-mono);margin-left:4px}
 .plot{position:relative;height:104px;margin:10px 0 16px;background:var(--sr-input);border-radius:2px}
 svg{display:block;width:100%;height:100%;overflow:visible}line{stroke:var(--sr-line);stroke-dasharray:3 4;vector-effect:non-scaling-stroke}polygon{opacity:.16}polyline{fill:none;stroke-width:2;vector-effect:non-scaling-stroke}
 i{position:absolute;width:7px;height:7px;margin:-3.5px;border:2px solid;border-radius:50%;background:var(--sr-surface)}.here{z-index:3;width:11px;height:11px;margin:-5.5px;border-color:var(--sr-ink)}
 .scale{align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;margin:6px 0 12px 8px;font:10px var(--sr-mono);color:var(--sr-muted)}
 @media(max-width:800px){.note{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:2px 12px;position:relative;z-index:4;padding:8px 0 0;background:var(--sr-surface);pointer-events:none}.at{margin-left:auto}.plot{grid-column:1/-1;margin:12px 0 8px}.scale{display:none}}
</style>
