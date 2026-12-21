<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts" module>
  let instances=0;
</script>
<script lang="ts">
 import {type UiText} from '../messages.js';

 import {source,t,renderText,language,numberText} from '../i18n';
  import {parseTime,validateCurve,type Point} from '../schedules';
  // One channel's saved (or draft) day as a tone lane, in the same visual language as the time
  // preview: the dashed playhead is a local inspection only and never changes the controller.
  let {points,baseline=[],draft=false,label=source("schedules.savedDailyRhythm_48511"),inspectable=true,compact=false,initialMinute=1080,nowMinute,color='var(--lv-accent)'}:{points:Point[];baseline?:Point[];draft?:boolean;label?: UiText;inspectable?:boolean;compact?:boolean;initialMinute?:number;nowMinute?:number;color?:string}=$props();
  let inspection=$state(1080);
  let initialised=false;
  $effect(()=>{if(!initialised){inspection=initialMinute;initialised=true;}});
  const clock=(m:number)=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
  const valid=$derived(!validateCurve(points).length), available=$derived(valid&&points.length>0);
  function level(ps:Point[],t:number){
    if(!ps.length||validateCurve(ps).length)return 0;
    const sorted=ps.map(p=>[parseTime(p.time)!,p.percent!] as const).sort((a,b)=>a[0]-b[0]);
    if(sorted.length===1)return sorted[0][1];
    const next=sorted.findIndex(p=>p[0]>t),i=next<0?sorted.length:next;
    const left=i===0?[sorted.at(-1)![0]-1440,sorted.at(-1)![1]]:sorted[i-1];
    const right=i===sorted.length?[sorted[0][0]+1440,sorted[0][1]]:sorted[i];
    return left[1]+(right[1]-left[1])*(t-left[0])/(right[0]-left[0]);
  }
  const coordinate=$derived(available?Math.round(level(points,inspection)*10)/10:null);
  let exact=$derived(clock(inspection));
  const STEPS=240;
  // One gradient per band (no seams between steps); ids are unique per instance.
  const uid=`day-cycle-${instances++}`;
  const toneStops=$derived(Array.from({length:STEPS},(_,i)=>available?0.07+level(points,(i+.5)*6)/100*0.93:0));
  const savedStops=$derived(draft&&baseline.length?Array.from({length:STEPS},(_,i)=>0.15+level(baseline,(i+.5)*6)/100*0.85):[]);
  const pct=(m:number)=>`${m/1440*100}%`;
</script>
<section class="day-cycle" class:compact aria-label={$renderText(label)}>
  <div class="ribbon-heading"><strong>{draft?$t("daycycle.draftRhythm_6e200"):$renderText(label)}</strong>{#if draft}<span>{$t("daycycle.thinUpperLineSavedBaseline_4f279")}</span>{/if}</div>
  <div class="strip" class:inspecting={available&&inspectable} style:--tone={color}>
    <svg aria-hidden="true" viewBox="0 0 {STEPS} 10" preserveAspectRatio="none">
      <defs>
        <linearGradient id="{uid}-tone">{#each toneStops as a,i}<stop class="tone" offset={(i+.5)/STEPS} stop-opacity={a}/>{/each}</linearGradient>
        {#if savedStops.length}<linearGradient id="{uid}-saved">{#each savedStops as a,i}<stop class="saved-band" offset={(i+.5)/STEPS} stop-opacity={a}/>{/each}</linearGradient>{/if}
      </defs>
      {#if savedStops.length}<rect x="0" y="0" width={STEPS} height="1.4" fill="url(#{uid}-saved)"/>{/if}
      <rect x="0" y={savedStops.length?2:0} width={STEPS} height={savedStops.length?8:10} fill="url(#{uid}-tone)"/>
    </svg>
    {#if available&&inspectable}
      {#if nowMinute!==undefined}<span class="now" class:quiet={Math.abs(nowMinute-inspection)<45} style:left={pct(nowMinute)} aria-hidden="true"><small>{$t('preview.now')}</small></span>{/if}
      <span class="lens" style:left={pct(inspection)} aria-hidden="true"><small>{clock(inspection)}</small></span>
      <input class="scrub" aria-label={$t("daycycle.inspectDailyScheduleTime_90e05")} aria-valuetext={clock(inspection)} type="range" min="0" max="1439" step="1" bind:value={inspection}/>
    {/if}
    {#if !available}<div class="empty"><strong>{valid?$t("daycycle.noDailyPoints_68a8d"):$t("daycycle.draftPreviewPaused_2b27e")}</strong><span>{valid?$t("daycycle.noSchedulePercentageIsIllustrated_c1583"):$t("daycycle.correctThePointFieldsToRestoreThisView_aad97")}</span></div>{/if}
  </div>
  <div class="axis" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
  {#if inspectable&&available}<div class="inspection"><div><span>{$t("daycycle.inspectingDeviceLocal_22d15")}</span><strong>{clock(inspection)}</strong></div><div class="coordinate"><span>{draft?$t('daycycle.draftCoordinate'):$t('daycycle.savedCoordinate')}</span><strong data-testid="cycle-coordinate">{coordinate===null?'':numberText(coordinate,$language,Number.isInteger(coordinate)?0:1)}<small>%</small></strong></div><label class="exact"><span>{$t("daycycle.exactInspectionTime_c0b82")}</span><input aria-label={$t("daycycle.exactInspectionTime_c0b82")} type="time" value={exact} oninput={e=>{const n=parseTime(e.currentTarget.value);if(n!==undefined)inspection=n;}}/></label></div>{/if}
  <details class="about"><summary>{$t("daycycle.about")}</summary><p>{$t("daycycle.toneEncodesProgrammed_cf87a")} · {$t("daycycle.programmedPercentageCoordinatesRepeatingDeviceLocalDayToneIs_369e2")}</p></details>
</section>
<style>
.day-cycle{padding:20px 24px 4px;background:var(--lv-surface);border:1px solid var(--lv-frame);color:var(--lv-ink)}
.ribbon-heading{display:flex;justify-content:space-between;gap:15px;font-size:12px;color:var(--lv-muted);margin-bottom:30px}.ribbon-heading strong{font-weight:600;color:var(--lv-ink)}
.strip{position:relative;height:44px;border-radius:var(--sr-radius);background:var(--lv-input)}
.strip svg{display:block;width:100%;height:100%;border-radius:var(--sr-radius)}
.strip .tone{stop-color:var(--tone)}.strip .saved-band{stop-color:var(--lv-active)}
.axis{display:flex;justify-content:space-between;margin-top:10px;font:11px var(--sr-mono);color:var(--lv-muted)}
.now,.lens{position:absolute;top:-6px;bottom:-6px;width:0;pointer-events:none}
.now{border-left:1px dotted var(--lv-muted)}.now small{position:absolute;top:-16px;left:0;transform:translateX(-50%);font:600 9px var(--sr-font);letter-spacing:.08em;text-transform:uppercase;color:var(--lv-muted)}.now.quiet small{display:none}
.lens{z-index:2;border-left:2px dashed var(--lv-ink)}
.lens small{position:absolute;top:-24px;left:0;transform:translateX(-50%);padding:1px 6px;border:1px dashed var(--lv-ink);border-radius:var(--sr-radius);background:var(--lv-surface);font:600 11px var(--sr-mono);white-space:nowrap}
.lens::after{content:'';position:absolute;bottom:-7px;left:-7px;width:12px;height:12px;border:2px solid var(--lv-ink);border-radius:50%;background:var(--lv-surface)}
.scrub{position:absolute;inset:-8px 0;width:100%;height:calc(100% + 16px);margin:0;opacity:0;cursor:ew-resize;z-index:3}
.strip:has(.scrub:focus-visible){outline:3px solid var(--sr-focus);outline-offset:10px}
.inspection{display:grid;grid-template-columns:170px 1fr minmax(160px,220px);gap:24px;align-items:end;padding-top:16px;margin-top:16px;border-top:1px solid var(--lv-cycle-line)}
.inspection>div>span,.exact>span{display:block;margin-bottom:2px;font-size:11px;color:var(--lv-muted)}
.inspection strong{font:600 30px/1.2 var(--sr-mono);font-variant-numeric:tabular-nums;letter-spacing:-1px}
.inspection .coordinate{padding-left:24px;border-left:1px solid var(--lv-coordinate-line)}.coordinate strong{color:var(--lv-accent)}.coordinate small{font:16px var(--sr-font);margin-left:6px}
.exact{margin:0;min-width:0}.exact input{width:100%;min-height:44px;padding:8px;font:13px var(--sr-mono);color:var(--lv-ink);background:var(--lv-input);border:1px solid var(--lv-control-line);border-radius:var(--sr-radius)}
.about{margin-top:6px}.about summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:12px;color:var(--lv-muted)}.about p{margin:0 0 12px;max-width:90ch;font-size:12px;line-height:1.6;color:var(--lv-muted)}
.empty{position:absolute;inset:0;display:flex;justify-content:center;align-items:center;flex-direction:column;font-size:12px;border-radius:var(--sr-radius);background:var(--lv-input)}.empty span{font-size:11px;color:var(--lv-muted)}
.day-cycle.compact{border:0;border-bottom:1px solid var(--lv-line);padding:12px 16px 0;margin-bottom:12px}.day-cycle.compact .strip{height:28px}.day-cycle.compact .ribbon-heading{margin-bottom:10px}
@media(max-width:800px){.day-cycle{padding:17px 15px 4px}.ribbon-heading{font-size:11px;gap:10px}.ribbon-heading span{font-size:10px;text-align:right}.inspection{grid-template-columns:1fr 1fr;gap:16px}.inspection strong{font-size:26px}.inspection .coordinate{padding-left:16px}.exact{grid-column:1/-1}.axis{font-size:10px}.day-cycle.compact{padding:12px 12px 0}}
</style>
