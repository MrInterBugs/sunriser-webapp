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

 import {source,t,renderText} from '../i18n';
  import {levelAt,validateCurve,type Point} from '../schedules';
  // One curve's saved (or draft) day as a tone lane in the Schedules editor, in the same visual
  // language as the shared timeline.
  let {points,baseline=[],draft=false,label=source("schedules.savedDailyRhythm_48511"),compact=false,color='var(--lv-accent)'}:{points:Point[];baseline?:Point[];draft?:boolean;label?: UiText;compact?:boolean;color?:string}=$props();
  const valid=$derived(!validateCurve(points).length), available=$derived(valid&&points.length>0);
  const STEPS=240;
  // One gradient per band (no seams between steps); ids are unique per instance.
  const uid=`day-cycle-${instances++}`;
  const toneStops=$derived(Array.from({length:STEPS},(_,i)=>available?0.07+levelAt(points,(i+.5)*6)/100*0.93:0));
  const savedStops=$derived(draft&&baseline.length&&!validateCurve(baseline).length?Array.from({length:STEPS},(_,i)=>0.15+levelAt(baseline,(i+.5)*6)/100*0.85):[]);
</script>
<section class="day-cycle" class:compact aria-label={$renderText(label)}>
  <div class="ribbon-heading"><strong>{draft?$t("daycycle.draftRhythm_6e200"):$renderText(label)}</strong>{#if draft}<span>{$t("daycycle.thinUpperLineSavedBaseline_4f279")}</span>{/if}</div>
  <div class="strip" style:--tone={color}>
    <svg aria-hidden="true" viewBox="0 0 {STEPS} 10" preserveAspectRatio="none">
      <defs>
        <linearGradient id="{uid}-tone">{#each toneStops as a,i}<stop class="tone" offset={(i+.5)/STEPS} stop-opacity={a}/>{/each}</linearGradient>
        {#if savedStops.length}<linearGradient id="{uid}-saved">{#each savedStops as a,i}<stop class="saved-band" offset={(i+.5)/STEPS} stop-opacity={a}/>{/each}</linearGradient>{/if}
      </defs>
      {#if savedStops.length}<rect x="0" y="0" width={STEPS} height="1.4" fill="url(#{uid}-saved)"/>{/if}
      <rect x="0" y={savedStops.length?2:0} width={STEPS} height={savedStops.length?8:10} fill="url(#{uid}-tone)"/>
    </svg>
    {#if !available}<div class="empty"><strong>{valid?$t("daycycle.noDailyPoints_68a8d"):$t("daycycle.draftPreviewPaused_2b27e")}</strong><span>{valid?$t("daycycle.noSchedulePercentageIsIllustrated_c1583"):$t("daycycle.correctThePointFieldsToRestoreThisView_aad97")}</span></div>{/if}
  </div>
  <div class="axis" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
  <details class="about"><summary>{$t("daycycle.about")}</summary><p>{$t("daycycle.toneEncodesProgrammed_cf87a")} · {$t("daycycle.programmedPercentageCoordinatesRepeatingDeviceLocalDayToneIs_369e2")}</p></details>
</section>
<style>
.day-cycle{padding:20px 24px 4px;background:var(--lv-surface);border:1px solid var(--lv-frame);color:var(--lv-ink)}
.ribbon-heading{display:flex;justify-content:space-between;gap:15px;font-size:12px;color:var(--lv-muted);margin-bottom:30px}.ribbon-heading strong{font-weight:600;color:var(--lv-ink)}
.strip{position:relative;height:44px;border-radius:var(--sr-radius);background:var(--lv-input)}
.strip svg{display:block;width:100%;height:100%;border-radius:var(--sr-radius)}
.strip .tone{stop-color:var(--tone)}.strip .saved-band{stop-color:var(--lv-active)}
.axis{display:flex;justify-content:space-between;margin-top:10px;font:11px var(--sr-mono);color:var(--lv-muted)}
.about{margin-top:6px}.about summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:12px;color:var(--lv-muted)}.about p{margin:0 0 12px;max-width:90ch;font-size:12px;line-height:1.6;color:var(--lv-muted)}
.empty{position:absolute;inset:0;display:flex;justify-content:center;align-items:center;flex-direction:column;font-size:12px;border-radius:var(--sr-radius);background:var(--lv-input)}.empty span{font-size:11px;color:var(--lv-muted)}
.day-cycle.compact{border:0;border-bottom:1px solid var(--lv-line);padding:12px 16px 0;margin-bottom:12px}.day-cycle.compact .strip{height:28px}.day-cycle.compact .ribbon-heading{margin-bottom:10px}
@media(max-width:800px){.day-cycle{padding:17px 15px 4px}.ribbon-heading{font-size:11px;gap:10px}.ribbon-heading span{font-size:10px;text-align:right}.axis{font-size:10px}.day-cycle.compact{padding:12px 12px 0}}
</style>
