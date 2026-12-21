<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,language,source,timestampDisplay} from '../i18n';
  import {type UiText} from '../messages.js';
  import {untrack} from 'svelte';
  import {savedChannels,channelLabel,channelColor} from '../channels';
  import type {Firmware,DeviceState} from '../api';
  import {utc} from '../api';
  import {preferredReportedAddress} from '../network-address';
  import type {DailyPlanState} from '../schedules';
  import {plannedDay} from '../timeline';
  import AquariumPhotograph from './AquariumPhotograph.svelte';
  import ScheduleTimeline,{type TimelineRow} from './ScheduleTimeline.svelte';
  import ChannelCurve from './ChannelCurve.svelte';
  // Read-only: the chosen time stays on this page. Nothing here sends a command or a time preview.
  let {firmware,snapshot,hostname,hostnameStale=false,stale,busy,plans,clock,onretry,unverified=false,open=$bindable(),listed,unsaved=false}:{firmware:Firmware;snapshot:DeviceState;hostname:string;hostnameStale?:boolean;stale:boolean;busy:boolean;plans:Record<number,DailyPlanState>;clock?:{weekday:number;minute:number};unverified?:boolean;onretry:()=>unknown;open?:number;listed:number[];unsaved?:boolean}=$props();
  const address=$derived(preferredReportedAddress(snapshot,firmware.wifi));
  const dayKeys=[source("schedules.sunday_bc5dd"),source("schedules.monday_932ee"),source("schedules.tuesday_42e43"),source("schedules.wednesday_5656b"),source("schedules.thursday_76031"),source("schedules.friday_d166e"),source("schedules.saturday_17063")];
  // The playhead follows the controller's clock until the user chooses a time.
  let chosen=$state<number>();
  const minute=$derived(chosen??clock?.minute??720);
  const name=(n:number)=>channelLabel($savedChannels[n-1],$language)||$t('preview.channel',{v0:n});
  // Channels still being read or not readable keep their lane; planned channels are drawn even when
  // the channel itself is marked as unused.
  const rows=$derived<TimelineRow[]>(Array.from({length:firmware.pwm_count},(_,i)=>i+1).flatMap((n):TimelineRow[]=>{
    const plan=plans[n],row={n,label:name(n),color:channelColor($savedChannels[n-1])??'var(--sr-accent)'};
    const known=plan?.phase!=='error'&&plan?.channel&&!(plan.channel.manager===3&&plan.fixed===undefined);
    if(!known)return plan?.phase==='error'||listed.includes(n)?[{...row,state:plan?.phase==='error'?'error' as const:'loading' as const}]:[];
    const day=clock&&plannedDay(plan.channel!,plan.programs??[],clock.weekday,plan.fixed);
    return day?[{...row,day}]:[];
  }));
  const reading=$derived(Array.from({length:firmware.pwm_count},(_,i)=>plans[i+1]).some(p=>!p||p.phase==='loading'));
  const failed=$derived(rows.filter(r=>r.state==='error').length);
  const without=(mode:number)=>listed.filter(n=>plans[n]?.phase!=='error'&&plans[n]?.channel?.manager===mode).map(name).join(', ');
  const idle=$derived(without(0)),other=$derived(without(4));
  const describe=(row:TimelineRow):UiText=>{
    const day=row.day!;
    if(day.mode==='fixed')return source('timeline.fixedAllDay');
    if(day.mode==='daily')return source('overviewlighting.everyDay');
    return day.program?source('overviewlighting.todayV0ProgramV1V2_6b2c1',{v0:dayKeys[clock!.weekday],v1:day.program.id,v2:day.program.name}):source('timeline.betweenDays');
  };
  // An open channel that stops being planned closes, so the choice cannot come back later.
  $effect(()=>{if(open!==undefined&&!reading&&!rows.some(r=>r.n===open&&r.day))untrack(()=>open=undefined);});
</script>
<div class="living-overview">
 <div class="controller-rail porcelain"><div class="controller-name"><p>{$t("appshell.aquariumLightingController_0ee46")}</p><h2><span data-testid="model">{firmware.sunriser}</span><small>{firmware.version}</small></h2>{#if snapshot.firmware_new===true}<a class="firmware-new" href="#recovery"><i aria-hidden="true"></i>{$t("firmwarenotice.rail")}</a>{/if}</div><div class="controller-readback"><strong>{stale?$t("operatingstate.lastReadbackStale_94dad"):$t("overviewlighting.controllerReadbackAvailable_4eb9c")}</strong><span><span class="controller-hostname">{hostname}{hostnameStale?$t("overviewlighting.lastLoaded_6406e"):''}</span> · <span data-testid="rail-time">{timestampDisplay(snapshot.localtime??utc(snapshot.time),$language)}</span> · <span data-testid="primary-address">{address?`${$t(address.interface==='lan'?'networkAddress.lan':'networkAddress.wifi')} ${address.address}`:$t("networkAddress.unavailable")}</span></span></div><a class="service-access" href="#service"><span>{$t("overviewlighting.operatingControls_8def6")}</span><strong>{$t("lightingdashboard.service_329cb")} <small>{$t("overviewlighting.open_6f478")}</small></strong></a></div>
 <AquariumPhotograph ready={!busy&&(unverified||!reading)} {stale}/>
 <section class="rhythm" aria-labelledby="rhythm-title">
  <div class="rhythm-heading"><div><p class="eyebrow">{$t("overviewlighting.savedPlanningConfiguration_c78aa")}</p><h2 id="rhythm-title">{$t("overviewlighting.dailyRhythm_9eab3")}</h2></div><div class="provenance"><span aria-live="polite">{unverified?$t("overviewlighting.savedPlanningNotVerified_da47a"):reading?$t("overviewlighting.readingSavedPlanning_ae1f1"):!failed?$t("overviewlighting.savedConfigurationLoadedThisSession_c8657"):failed===rows.length?$t("overviewlighting.savedPlanningUnavailable_ae2a8"):$t('timeline.someUnavailable')}</span>{#if !unverified}<button class="plan-refresh" disabled={busy} onclick={onretry}>{failed?$t("overviewlighting.retrySavedPlan_11d20"):$t("overviewlighting.refreshSavedPlan_8b7e0")}</button>{/if}<a href="#schedules">{unsaved?$t("overviewlighting.continueUnsavedScheduleEdits_8bd20"):$t("overviewlighting.openScheduleEditor_895c8")} →</a></div></div>
  {#if unverified}<p class="rhythm-note" aria-live="polite">{$t("overviewlighting.checkDeviceReadbackInRecoveryBeforeLoadingTheChanged_65fcb")}</p>
  {:else if !rows.length}<p class="rhythm-note">{$t('timeline.none')}</p>
  {:else}<ScheduleTimeline {rows} {minute} nowMinute={stale?undefined:clock?.minute} label={$t('timeline.timeSlider')} onchoose={value=>chosen=value} onnow={()=>chosen=undefined} bind:open>{#snippet detail(row)}<ChannelCurve day={row.day!} color={row.color} {minute} plan={describe(row)}/>{/snippet}</ScheduleTimeline>{/if}
  {#if !unverified}<div class="rhythm-foot"><div>{#if idle}<p>{$t('timeline.withoutSchedule',{v0:idle})}</p>{/if}{#if other}<p>{$t('timeline.otherMode',{v0:other})}</p>{/if}</div><p>{$t('timeline.viewOnly')}</p></div>{/if}
 </section>
 {#if unsaved}<p class="draft-note">{$t("overviewlighting.unsavedScheduleDraftsAreKeptInSchedules_f20dc")}{#if !unverified} {$t("overviewlighting.thisOverviewUsesTheLastSavedConfigurationLoadedIn_1042f")}{/if}</p>{/if}
</div>
<style>
.firmware-new{display:inline-flex;align-items:center;gap:6px;min-height:24px;margin-top:4px;font-size:12px;font-weight:600;color:var(--lv-p-link)}.firmware-new i{width:7px;height:7px;border-radius:50%;background:var(--lv-p-accent)}.firmware-new:hover{color:var(--lv-p-link-hover)}.firmware-new:focus-visible{outline:3px solid var(--lv-p-accent);outline-offset:3px}
.rhythm{padding:18px 24px 14px;background:var(--sr-surface);color:var(--sr-ink)}
.rhythm-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:8px 28px}.rhythm-heading h2{font-size:20px;margin:0}.rhythm-heading .eyebrow{font-size:9px;margin:0 0 3px;color:var(--sr-muted)}
.provenance{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:0 20px;font-size:12px;color:var(--sr-muted)}.provenance a{color:var(--sr-ink);display:inline-flex;align-items:center;min-height:44px}
.provenance button.plan-refresh{min-height:44px;padding:0;border:0;background:transparent;color:var(--sr-ink);text-decoration:underline;font-size:12px;font-weight:400;text-underline-offset:3px}.provenance button.plan-refresh:hover:not(:disabled){background:var(--sr-soft)}
.rhythm-note{margin:8px 0 14px;font-size:13px;max-width:75ch;color:var(--sr-muted)}
.rhythm-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 24px;margin-top:14px;padding-top:10px;border-top:1px solid var(--lv-cycle-line)}.rhythm .rhythm-foot.rhythm-foot p{margin:0;font-size:12px;line-height:1.5;max-width:none;color:var(--sr-muted)}
.living-overview{border:1px solid var(--lv-frame)}.controller-rail{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:24px;padding:12px 24px}.living-overview .controller-name p{font-size:9px;letter-spacing:1.5px;text-transform:uppercase;margin:0 0 4px;color:var(--lv-p-muted);hyphens:auto;-webkit-hyphens:auto}.living-overview .controller-name h2{font-size:23px;font-weight:650;letter-spacing:-.8px;margin:0}.controller-name h2 small{font:10px var(--sr-mono);margin-left:10px;color:var(--lv-p-muted)}.controller-readback{display:flex;flex-direction:column;gap:5px;font-size:12px}.controller-readback span{font-size:10px;color:var(--lv-p-muted);overflow-wrap:anywhere}.service-access{border-left:1px solid var(--lv-p-divider);padding-left:20px;color:var(--lv-p-ink);text-decoration:none}.service-access>span{font-size:10px;display:block;color:var(--lv-p-muted)}.service-access strong{display:block;font-size:15px;margin-top:5px}.service-access small{font-size:11px;margin-left:6px;font-weight:400}.draft-note{font-size:12px;margin:0;padding:12px 24px;background:var(--lv-draft-bg);color:var(--lv-accent)}.service-access:focus-visible{outline:3px solid var(--lv-p-accent);outline-offset:4px}@media(max-width:1100px){.controller-rail{grid-template-columns:1fr auto auto;gap:18px}}@media(max-width:700px){.controller-rail{grid-template-columns:minmax(0,1fr) auto;gap:15px;padding:14px 15px}.living-overview .controller-name h2{font-size:21px}.controller-name h2 small{font-size:9px}.controller-readback{grid-column:1/-1;grid-row:2;border-top:1px solid var(--lv-p-divider);padding-top:10px;font-size:11px}.controller-readback span{font-size:10px}.service-access{grid-column:2;grid-row:1;padding-left:12px}.service-access>span{font-size:10px}.service-access strong{font-size:13px}.service-access small{display:block;margin-left:0}.draft-note{padding:12px 15px}.rhythm{padding:18px 15px 12px}.rhythm-heading{display:block}.provenance{justify-content:flex-start;gap:0 18px;margin-top:4px}.provenance>span{flex:1 0 100%}}
</style>
