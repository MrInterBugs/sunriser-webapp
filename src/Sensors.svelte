<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
import {type UiText, MessageError, errorText} from './messages.js';
 import {t,renderText,language,source,numberText,decimalDraft,canonicalDecimal} from './i18n';
 import ConfigurationNotice from './ui/ConfigurationNotice.svelte';
 import {configurationState,configurationRevision,configurationCurrent} from './configuration-state';
 let snapshotRevision=$state(configurationRevision());
 const configurationReconciled=$derived(!$configurationState.recovery&&snapshotRevision===$configurationState.revision);
  import {untrack,onDestroy,tick} from 'svelte';
  import {reviewSensorRemoval,verifySensorRemoval,type SensorRemoval} from './sensor-removal';
  import ChannelIdentity from './ui/ChannelIdentity.svelte';
  import {savedChannels,channelDisplay,listedChannels,showUnusedChannels} from './channels';
  import UnusedChannels from './ui/UnusedChannels.svelte';
  import {openViewport} from './ui/chrome';
  import RangeGauge from './ui/RangeGauge.svelte';
  import {temperatureConfig,rangeState,monthOf} from './temperatures';
  import EditorPage from './ui/EditorPage.svelte';
  import RefreshButton from './ui/RefreshButton.svelte';
  import DraftBar from './ui/DraftBar.svelte';
  import StateBadge from './ui/StateBadge.svelte';
  import { saveConfiguration, type Firmware, type DeviceState } from "./api";
  import { NotSentError } from "./link";
  import {
    parseSensorState,
    tenths,
    formatReading,
    loadSensorIndex,
    loadSensor,
    defaults,
    validDraft,
    sensorPatch,
    registration,
    type Catalogue,
    type Channel,
    type SensorEditor,
  } from "./sensors";
  let {
    active,
    feedback,
    busy,
    firmware,
    snapshot,
    stale,
    perform,
    refresh,
    onedit,
  }: {
    active: boolean;
    feedback: UiText;
    busy: boolean;
    firmware: Firmware;
    snapshot: DeviceState;
    stale: boolean;
    perform: (
      task: () => Promise<void>,
      success: UiText,
      failure: UiText,
      pending: UiText,
    ) => Promise<boolean>;
    refresh: () => Promise<void>;
    onedit: () => void;
  } = $props();
  let loadReason = $state<UiText>('');
  let attempted = $state(false),
    ready = $state(false),
    selected = $state("");
  let removal = $state<SensorRemoval>(), removing=$state(false), removalUncertain=$state(false);
  let catalogue = $state<Catalogue>({}),
    channels = $state<Channel[]>([]),
    editors = $state<Record<string, SensorEditor>>({}),
    names = $state<Record<string, string>>({}),
    attemptedSensors = $state<Record<string, boolean>>({});
  $effect(()=>{const saved=$savedChannels;untrack(()=>{for(let i=0;i<channels.length;i++)if(typeof saved[i]?.binary==='boolean')channels[i].binary=saved[i].binary as boolean;});});
  const sensorState = $derived(parseSensorState(snapshot.sensors));
  const ids = $derived([
    ...new Set([...Object.keys(catalogue), ...Object.keys(sensorState.readings)]),
  ]);
  const editor = $derived(editors[selected]);
  const reading = $derived(sensorState.readings[selected]);
  const valid = $derived(!!editor && validDraft(editor, channels));
  // Unused channels stay listed while this sensor has a saved or drafted response for them.
  const responseSet=(n:number)=>{const p=editor!.draft.channels[n-1];return Object.values(p).some(a=>a.enabled||a.absolute||a.percent!=='0')||Object.entries(editor!.baseline).some(([k,v])=>k.endsWith(`#pwm#${n}#domin`)||k.endsWith(`#pwm#${n}#domax`)||k.endsWith(`#pwm#${n}#percentmin`)||k.endsWith(`#pwm#${n}#percentmax`)||k.endsWith(`#pwm#${n}#absmin`)||k.endsWith(`#pwm#${n}#absmax`)?!!v:false);};
  const listed = $derived(editor ? listedChannels($savedChannels, channels.length, $showUnusedChannels, responseSet) : []);
  const patch = $derived(editor ? sensorPatch(selected, editor, catalogue) : {});
  $effect(() => {
    if (active && !attempted && !busy && !$configurationState.recovery) void reload(false);
  });
  $effect(() => {
    if (ready && (!selected || !ids.includes(selected))) selected = ids[0] ?? "";
  });
  $effect(() => {
    if (
      active &&
      ready &&
      selected &&
      catalogue[selected] &&
      !editors[selected] &&
      configurationReconciled &&
      !attemptedSensors[selected] &&
      !busy
    )
      void selectLoad(selected);
  });
  // The first visit reuses cached channel identity/modes; Reload reads everything again.
  async function reload(refresh: boolean) {
    attempted = true;
    loadReason = '';
    await perform(
      async () => {
        try {
          const index = await loadSensorIndex(firmware.pwm_count, refresh);
          const target =
            selected && index.catalogue[selected]
              ? selected
              : Object.keys(index.catalogue)[0];
          const next = target
            ? await loadSensor(target, index.catalogue[target], index.channels, refresh)
            : undefined;
          catalogue = index.catalogue;
          channels = index.channels;
          editors = next ? { [target]: next } : {};
          attemptedSensors = target ? { [target]: true } : {};
          names = {};
          ready = true;
          snapshotRevision=configurationRevision();
          removalUncertain=false;
        } catch (e) { loadReason = errorText(e); throw e; }
      },
      source("sensors.sensorConfigurationLoaded_de09a"),
      source("sensors.couldNotLoadSensorsRetryReloadSensorConfiguration_88a6c"),
      source("sensors.loadingSensors_9e8a1"),
    );
  }
  async function selectLoad(rom: string) {
    attemptedSensors[rom] = true;
    await perform(
      async () => {
        const value = await loadSensor(rom, catalogue[rom], channels);
        editors[rom] = value;
      },
      source("sensors.sensorConfigurationLoaded_de09a"),
      source("sensors.couldNotLoadSensorsRetryReloadSensorConfiguration_88a6c"),
      source("sensors.loadingSensors_9e8a1"),
    );
  }
  async function register() {
    const rom = selected,
      name = names[rom] ?? $t("sensors.temperature_0a906");
    if (!name.trim() || reading?.device !== 1 || removalUncertain || !configurationCurrent(snapshotRevision)) return;
    const { entry, patch } = registration(rom, name, catalogue);
    await perform(
      async () => {
        await saveConfiguration(patch, firmware);
        // Registration leaves existing assignment keys intact. Read them before
        // offering activation; an absent catalogue is not proof of empty settings.
        const registered = await loadSensor(rom, entry, channels, true);
        catalogue = { ...catalogue, [rom]: entry };
        editors[rom] = registered;
        attemptedSensors[rom] = true;
      },
      source("sensors.sensorRegistered_27c15"),
      source("sensors.couldNotConfirmRegistrationDraftKeptReloadToCheck_dd82c"),
      source("sensors.registeringSensor_c087c"),
    );
  }
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!editor || !valid || !Object.keys(patch).length || removalUncertain || !configurationCurrent(snapshotRevision)) return;
    const rom = selected,
      values = { ...patch },
      current = editor;
    await perform(
      async () => {
        await saveConfiguration(values, firmware);
        current.baseline = { ...current.baseline, ...values };
        if (values["sensors#web"])
          catalogue = JSON.parse(values["sensors#web"] as string);
      },
      source("app.saved_c0ae8"),
      source("sensors.couldNotConfirmSensorSaveDraftKeptReloadTo_8bc0c"),
      source("sensors.savingSensorSettings_722b7"),
    );
  }
  async function prepareRemoval() {
    if (busy || removing || removalUncertain || !catalogue[selected] || !configurationCurrent(snapshotRevision)) return;
    const rom=selected;
    let plan:SensorRemoval|undefined;
    const ok=await perform(async()=>{plan=await reviewSensorRemoval(rom);}, "",
      source('sensors.removalReviewFailed'), source('sensors.removalPreparing'));
    if(ok && plan && selected===rom && configurationCurrent(snapshotRevision)) removal=plan;
  }
  async function restoreRemovalFocus() {
    await tick();
    (document.getElementById('sensor-remove')??document.getElementById('sensor-choice')??document.getElementById('sensor-reload'))?.focus();
  }
  function cancelRemoval() {
    if(removing || busy)return;
    removal=undefined;
    void restoreRemovalFocus();
  }
  function removalDialog(node:HTMLDialogElement){
    node.showModal();
    node.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
  }
  async function removeSensor() {
    const plan=removal;
    if(!plan || busy || removing || removalUncertain || !configurationCurrent(snapshotRevision))return;
    removing=true;
    let writeAttempted=false;
    const ok=await perform(async()=>{
      await verifySensorRemoval(plan);
      if(!configurationCurrent(snapshotRevision))throw new MessageError(source('sensors.removalChanged'));
      try{await saveConfiguration(plan.patch,firmware);}catch(e){writeAttempted=!(e instanceof NotSentError);throw e;}
      catalogue=plan.catalogue;
      delete editors[plan.rom];
      delete names[plan.rom];
      delete attemptedSensors[plan.rom];
    },source('sensors.removed'),source('sensors.removalFailed'),source('sensors.removalPending'));
    if(!ok && writeAttempted)removalUncertain=true;
    removing=false;
    removal=undefined;
    void restoreRemovalFocus();
  }
  function reset() {
    if (!editor) return;
    const next = defaults(
      channels.length,
      editor.draft.name,
      editor.min,
      editor.max,
    );
    next.channels.forEach((p, i) => {
      if (channels[i].binary) {
        p.min.absolute = editor!.draft.channels[i].min.absolute;
        p.max.absolute = editor!.draft.channels[i].max.absolute;
      }
    });
    editor.draft = next;
    onedit();
  }
  function month(n: number, checked: boolean) {
    if (editor)
      editor.draft.months = checked
        ? [...editor.draft.months, n].sort((a, b) => a - b)
        : editor.draft.months.filter((m) => m !== n);
  }
  let responseJump=$state(''),revealFrame=0;
  function jumpChannel(value:string){
    const number=Number(value);
    if(Number.isInteger(number)&&number>=1&&number<=channels.length){
      const target=document.getElementById(`sensor-channel-${number}`);
      target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});
    }
    responseJump='';
  }
  // Keep focused inputs clear of the app chrome (dock, override bar, note) and below the sticky draft bar.
  // This is the same visible-viewport boundary used by the schedule editor.
  function revealControl(target:EventTarget|null){
    if(!(target instanceof HTMLElement)||!target.matches('input,select,button'))return;
    cancelAnimationFrame(revealFrame);revealFrame=requestAnimationFrame(()=>{
      if(!active||document.activeElement!==target)return;
      let {top,bottom}=openViewport();
      const bar=target.closest('form')?.querySelector<HTMLElement>('.draft-bar');
      if(bar&&getComputedStyle(bar).position==='sticky'&&bar.getBoundingClientRect().top<=top)top=Math.max(top,bar.getBoundingClientRect().bottom+8);
      const rect=target.getBoundingClientRect();
      if(rect.top<top)window.scrollBy(0,rect.top-top);else if(rect.bottom>bottom)window.scrollBy(0,rect.bottom-bottom);
    });
  }
  onDestroy(()=>cancelAnimationFrame(revealFrame));
  // The selected sensor's reading against its saved limits (the same range rule as the header).
  const limits=$derived($temperatureConfig.sensors.find(x=>x.rom===selected));
  const rangeNow=$derived(limits&&reading?.device===1?rangeState(limits,reading.value,monthOf(snapshot.localtime)):'none');
  const celsius=(tenths:number)=>`${numberText(tenths/10,$language,1)} °C`;
  const monthName=(n:number,style:'short'|'long')=>new Date(Date.UTC(2026,n-1,1)).toLocaleString($language,{month:style,timeZone:'UTC'});
</script>
{#if active}
<EditorPage>
 <div class="heading"><div><h1>{$t("sensors.sensors_711bf")}</h1></div><RefreshButton onclick={refresh} disabled={busy} label={$t("sensors.refreshSensorReadings_b57a7")}/></div>

 {#if sensorState.errors.length}<p role="alert" data-testid="sensor-state-error">{sensorState.errors.map(error=>$renderText(error)).join('; ')}</p>{/if}
 {#if removalUncertain}<p class="notice" role="alert" data-testid="sensor-removal-uncertain">{$t("sensors.removalUncertain")}</p>{/if}
 <div class="sensor-workspace"><section class="panel sensor-monitor"> {#if ready}
  {#if !ids.length}<div class="empty-state"><h2>{$t("sensors.noSensorsYet_472a1")}</h2><p>{$t("sensors.noSensorsReportedOrConfigured_3405f")}</p><p>{$t("sensors.discoveredProbesAppearAfterTheDeviceScansItsBus_17340")}</p></div>{:else}
   <div class="sensor-readback readback"><div><label for="sensor-choice">{$t("sensors.sensor_9101f")}</label><select id="sensor-choice" bind:value={selected} disabled={busy}>{#each ids as id}<option value={id}>{catalogue[id]?.name??$t("sensors.unregistered_eca5e")} · {id}</option>{/each}</select>
   <details class="sensor-identity"><summary>{$t("sensors.sensorIdentity_1c22e")}</summary><p>{catalogue[selected]?.name ?? $t("sensors.unregisteredSensor_3adba")} {$t("sensors.rom_1ea25")} <code>{selected}</code></p></details></div><div><p>{$t("lightingdashboard.deviceReadback_207fa")}</p><StateBadge tone={stale?'draft':reading?'active':'error'}>{stale?$t("sensors.readingMayBeStale_ed95d"):reading?$t("sensors.probeConnected_f8cf4"):$t("sensors.probeDisconnected_b8bfe")}</StateBadge><p class="reading-value" class:reading-status={!reading || (editor && !editor.supported) || reading.device !== 1} data-testid="sensor-reading">{reading ? editor&&!editor.supported?$t("sensors.v0RawUnsupportedConfiguration_7d607",{v0: reading.value}):(reading.device===1?numberText(reading.value/10,$language,Number.isInteger(reading.value/10)?0:1)+' °C':$t('sensors.unsupportedReading',{v0:reading.value,v1:reading.device})) : $t("sensors.disconnected_771e0")}</p>
   {#if reading?.device===1&&limits&&(limits.min!==undefined||limits.max!==undefined)}<div class="range-view"><RangeGauge value={reading.value} min={limits.min} max={limits.max} wide height={6}/><div class="range-labels"><span>{limits.min!==undefined?celsius(limits.min):''}</span><span class:out={rangeNow==='high'||rangeNow==='low'}>{rangeNow==='high'?$t('sensors.rangeAbove',{v0:celsius(reading.value-limits.max!)}):rangeNow==='low'?$t('sensors.rangeBelow',{v0:celsius(limits.min!-reading.value)}):rangeNow==='ok'?$t('sensors.rangeWithin'):$t('sensors.rangeOff')}</span><span>{limits.max!==undefined?celsius(limits.max):''}</span></div></div>{/if}
   <p>{reading?stale?$t("sensors.lastReportedReadingStale_97cbe"):$t("sensors.currentlyReportedByDevice_ca2bf"):$t("sensors.missingFromTheLastDeviceScanSavedConfigurationIs_acff1")}</p></div></div>
   {#if catalogue[selected]}
    <div class="sensor-remove-action"><button id="sensor-remove" type="button" class="secondary remove-sensor" onclick={prepareRemoval} disabled={busy||removing||removalUncertain||!configurationReconciled}>{$t("sensors.removeSaved")}</button></div>
   {/if}
   {#if !catalogue[selected]}<ConfigurationNotice revision={snapshotRevision}/>
    {#if reading?.device===1}<label for="sensor-new-name">{$t("sensors.sensorName_d8c93")}</label><input id="sensor-new-name" bind:value={names[selected]} placeholder={$t("sensors.temperature_0a906")} disabled={busy} oninput={onedit} /><p>{$t("sensors.registerWritesTemperatureDefaultsInactiveControlCorrection0Thresholds_f3a77")}</p><button onclick={register} disabled={busy||removalUncertain||!configurationReconciled||!(names[selected]??$t('sensors.temperature_0a906')).trim()}>{$t("sensors.registerSensor_7b392")}</button>
    {:else}<p>{$t("sensors.unsupportedSensorDeviceTypeRawReadingsAreShownRegistration_721fd")}</p>{/if}
   {/if}
  {/if}
 {:else}<div class="empty-state"><h2>{busy?$t("sensors.loadingSensors_9e8a1"):$t("sensors.sensorSettingsUnavailable_dd572")}</h2><p>{busy?$t("sensors.readingTheSensorCatalogueAndSavedConfiguration_5093d"):$t("sensors.useReloadSensorConfigurationToTryAgain_e241c")}</p>{#if !busy && loadReason}<p class="load-reason" data-testid="load-reason">{$renderText(loadReason)}</p>{/if}</div>{/if}<div class="form-actions"><button id="sensor-reload" class="secondary" onclick={() => reload(true)} disabled={busy}>{$t("sensors.reloadSensorConfiguration_360e6")}</button></div><p>{$t("sensors.reloadDiscardsUnsavedSensorDraftsReadingRefreshesDoNot_31fee")}</p>
<details class="reading-details"><summary>{$t("app.readingDetails_28520")}{stale?` · ${$t("app.readbackStale_e56ed")}`:''}</summary> <p class:stale>{stale?$t("app.lastSnapshotStale_329af"):$t("sensors.deviceSnapshot_35538")} {$t("sensors.readingsRefreshEvery30SecondsWhileVisibleFailuresBack_2eda5")}</p></details>
</section>
 {#if editor}
  {#if !editor.supported}<section class="panel"><h2>{$t("sensors.unsupportedSensorSettings_e93c5")}</h2><p>{$t("sensors.thisDeviceOrUnitFormatIsReadOnlyIts_4f855")}</p></section>
  {:else}<form class="panel sensor-configuration" onsubmit={save} oninput={onedit} onfocusin={e=>revealControl(e.target)} novalidate>
   <DraftBar {snapshotRevision} feedback={$renderText(feedback)} dirty={!!Object.keys(patch).length} {busy} disabled={removalUncertain||!valid||!Object.keys(patch).length} label={$t("sensors.saveSensorSettings_19f30")} scope={$t("sensors.sensor_2fc03")} detail={$t("sensors.saveAppliesToThisSensorReadingRefreshesKeepAll_f1f54")} />
   <fieldset disabled={busy}><legend>{$t("sensors.temperatureSettings_71778")}</legend>
   <div class="field-grid"><div><label for="sensor-name">{$t("sensors.sensorName_d8c93")}</label><input id="sensor-name" bind:value={editor.draft.name} aria-invalid={!editor.draft.name.trim()} /></div><div>
   <label class="check"><input type="checkbox" aria-describedby="sensor-active-help" bind:checked={editor.draft.active} />{$t("sensors.enableSensorControl_7cd2d")}</label><p id="sensor-active-help">{$t("sensors.controlUsesTheSavedThresholdsAndAssignmentsBelow_0bb96")}</p>{#if channels.length===10}<label class="check"><input type="checkbox" id="sensor-statusled" aria-describedby="sensor-statusled-help" bind:checked={editor.draft.statusled} />{$t("sensors.statusLed")}</label><p id="sensor-statusled-help">{$t("sensors.statusLedHelp")}</p>{/if}</div></div>
   <div class="field-grid three-columns sensor-thresholds"><div><div class="limit-head"><label for="sensor-correction">{$t("sensors.correctionC_c8478")}</label></div><input id="sensor-correction" inputmode="decimal" bind:value={()=>decimalDraft(editor.draft.offset,$language),v=>editor.draft.offset=canonicalDecimal(v,$language)} aria-invalid={tenths(editor.draft.offset) === undefined || Math.abs(tenths(editor.draft.offset)!) > 50} />
   <p>{$t("sensors.5To5CInTenthsDeviceReadingsAlready_90439")}</p>
   </div><div><div class="limit-head"><label for="sensor-min">{$t("sensors.minimumC_82d4f")}</label><label class="check"><input type="checkbox" id="sensor-limit-min" bind:checked={editor.draft.limitMin} />{$t("sensors.limitMinimum")}</label></div><input id="sensor-min" disabled={!editor.draft.limitMin} inputmode="decimal" bind:value={()=>decimalDraft(editor.draft.desiredmin,$language),v=>editor.draft.desiredmin=canonicalDecimal(v,$language)} aria-invalid={editor.draft.limitMin && (tenths(editor.draft.desiredmin) === undefined || tenths(editor.draft.desiredmin)! < editor.min || (editor.draft.limitMax && tenths(editor.draft.desiredmin)! > tenths(editor.draft.desiredmax)!))} />{#if !editor.draft.limitMin}<p>{$t("sensors.noMinimumLimit")}</p>{/if}
   </div><div><div class="limit-head"><label for="sensor-max">{$t("sensors.maximumC_83e2c")}</label><label class="check"><input type="checkbox" id="sensor-limit-max" bind:checked={editor.draft.limitMax} />{$t("sensors.limitMaximum")}</label></div><input id="sensor-max" disabled={!editor.draft.limitMax} inputmode="decimal" bind:value={()=>decimalDraft(editor.draft.desiredmax,$language),v=>editor.draft.desiredmax=canonicalDecimal(v,$language)} aria-invalid={editor.draft.limitMax && (tenths(editor.draft.desiredmax) === undefined || tenths(editor.draft.desiredmax)! > editor.max || (editor.draft.limitMin && tenths(editor.draft.desiredmax)! < tenths(editor.draft.desiredmin)!))} />{#if !editor.draft.limitMax}<p>{$t("sensors.noMaximumLimit")}</p>{/if}
   </div></div><p>{$t("sensors.storedBounds_31ede")} {numberText(editor.min/10,$language,Number.isInteger(editor.min/10)?0:1)}–{numberText(editor.max/10,$language,Number.isInteger(editor.max/10)?0:1)}{$t("sensors.cMinimumMustNotExceedMaximumThresholdsAreInclusive_bf7b0")}</p>
   <details class="months-editor" open><summary>{$t("sensors.activeMonthsNoneSelectedMeansAll_28793")}</summary><fieldset><legend class="visually-hidden">{$t("sensors.activeMonthsNoneSelectedMeansAll_622b6")}</legend><div class="sensor-months">{#each Array.from({length:12},(_,i)=>i+1) as n}<label class="month"><input type="checkbox" aria-label={monthName(n,'long')} checked={editor.draft.months.includes(n)} onchange={e=>month(n,e.currentTarget.checked)} /><span aria-hidden="true">{monthName(n,'short')}</span></label>{/each}</div></fieldset></details>
   <div class="assignments-heading"><div><h2>{$t("sensors.channelAssignments_433f0")}</h2><p>{$t("sensors.responsesAtTheInclusiveMinimumAndMaximumThresholdsEdits_153dd")}</p></div><div class="channel-jump"><label for="sensor-response-jump">{$t("sensors.jumpToChannelResponse_a9e18")}</label><div class="jump-controls"><select id="sensor-response-jump" bind:value={responseJump} disabled={busy}><option value="">{$t("sensors.chooseChannel_60b53")}</option>{#each listed as n}{@const i=n-1}{@const channel=channels[i]}<option value={String(i+1)}>{channelDisplay(i+1,$savedChannels[i],$configurationState.revision===0?channel.name:'',$language)}</option>{/each}</select><button type="button" class="secondary" aria-label={$t("sensors.goToChannelResponse_797c1")} disabled={busy||!responseJump} onclick={()=>jumpChannel(responseJump)}>{$t("sensors.go_2e0b4")}</button></div></div></div>
   <p class="response-help">{$t("sensors.relative0200Absolute0100BinaryOffOn_becf4")}</p><div class="service-fields sensor-responses">{#each listed as n}{@const i=n-1}{@const channel=channels[i]}<fieldset id={`sensor-channel-${i+1}`} class="sensor-response" tabindex="-1"><legend><ChannelIdentity number={i+1} fallback={channel.name}/></legend>
    {#if channel.manager===0}<p>{$t("sensors.plannerInactiveSensorAssignmentsWillNotControlThisOutput_55dc3")}</p>{/if}
    <div class="threshold-pair">{#each ['min','max'] as side}{@const s=side as 'min'|'max'}{@const a=editor.draft.channels[i][s]}{@const label=$t("sensors.channelV0V1_d0b6e",{v0: i+1,v1: s==='min'?$t("sensors.belowMinimum_f0474"):$t("sensors.aboveMaximum_62554")})}
     <div><label class="check response-enable"><input type="checkbox" aria-label={$renderText(label)} bind:checked={a.enabled} />{s==='min'?$t("sensors.atBelowMinimum_002fc"):$t("sensors.atAboveMaximum_e26e8")}</label>
     {#if channel.binary}{#if !['0','100'].includes(a.percent)}<p role="alert">{$t("sensors.retainedDraft_8887a")} {a.percent}{$t("sensors.chooseOnThenOffIfRequiredBinaryChannelsNeed_f0b78")}</p>{/if}<label class="check"><input type="checkbox" aria-label={$t("sensors.v0On_4be6b",{v0: label})} checked={a.percent==='100'} onchange={e=>a.percent=e.currentTarget.checked?'100':'0'} />{$t("lightingtools.on_e0049")}</label>
     {:else}<div class="response-value-row"><div class="response-value"><label class="visually-hidden" for={`sensor-${i}-${s}`}>{$t("schedules.level_9a874")}</label><div class="sensor-level"><input class="sensor-percent" id={`sensor-${i}-${s}`} inputmode="numeric" aria-label={$t("sensors.v0Percent_ad07f",{v0: label})} aria-invalid={!/^\d+$/.test(a.percent) || Number(a.percent)>(a.absolute?100:200)} bind:value={a.percent} /><span aria-hidden="true">%</span></div></div><label class="check"><input type="checkbox" aria-label={$t("sensors.v0Absolute_85785",{v0: label})} bind:checked={a.absolute} />{$t("sensors.absolute_a6c5f")}</label></div>{/if}
    </div>{/each}</div>
   </fieldset>{/each}</div>
   <UnusedChannels {listed} count={channels.length}/>
   <div class="form-actions"><button type="button" class="secondary" onclick={reset}>{$t("sensors.resetSensorDraft_023e8")}</button><button type="button" class="secondary" onclick={()=>document.getElementById('sensor-name')?.focus()}>{$t("sensors.backToSensorSettings_f138e")}</button></div>
   {#if !valid}<p role="alert">{$t("sensors.checkTheNameCorrectionOrderedThresholdsAndChannelPercentages_034c6")}</p>{/if}
   </fieldset>
  </form>{/if}
 {:else if ready&&catalogue[selected]}<section class="panel"><h2>{busy?$t("sensors.loadingSelectedSensor_ede94"):$t("sensors.selectedSensorSettingsUnavailable_5ebdf")}</h2><ConfigurationNotice revision={snapshotRevision}/>{#if !busy&&configurationReconciled}<button class="secondary" onclick={()=>selectLoad(selected)}>{$t("sensors.retrySelectedSensor_ffa89")}</button><p>{$t("sensors.thisReadKeepsOtherSensorDraftsReloadSensorConfiguration_b8ee4")}</p>{/if}</section>{/if}
</div>
{#if removal}
 <dialog use:removalDialog oncancel={event=>{event.preventDefault();cancelRemoval();}} aria-labelledby="sensor-removal-title" aria-describedby="sensor-removal-identity sensor-removal-description">
  <h2 id="sensor-removal-title">{$t('sensors.removeTitle')}</h2>
  <p id="sensor-removal-identity" class="removal-identity"><strong>{removal.name}</strong><code>{removal.rom}</code></p>
  <StateBadge tone={stale?'draft':sensorState.readings[removal.rom]?'active':'neutral'}>{stale?$t('sensors.readingMayBeStale_ed95d'):sensorState.readings[removal.rom]?$t('sensors.probeConnected_f8cf4'):$t('sensors.probeDisconnected_b8bfe')}</StateBadge>
  <p id="sensor-removal-description">{$t('sensors.removeExplanation')}</p>
  <p class="notice">{$t('sensors.removeControlWarning')}</p>
  <p>{$t('sensors.removeConnected')}</p>
  {#if editors[removal.rom]&&Object.keys(sensorPatch(removal.rom,editors[removal.rom],catalogue)).length}<p class="notice">{$t('sensors.removeDraft')}</p>{/if}
  {#if removing}<p role="status">{$t('sensors.removalPending')}</p>{/if}
  <div class="form-actions"><button type="button" class="secondary" data-cancel onclick={cancelRemoval} disabled={busy||removing}>{$t('recovery.cancel_77dfd')}</button><button type="button" class="danger" onclick={removeSensor} disabled={busy||removing}>{$t('sensors.removeConfirm')}</button></div>
 </dialog>
{/if}
</EditorPage>
{/if}

<style>
 .sensor-remove-action{margin-top:16px}.remove-sensor{color:var(--sr-error)}
 dialog{box-sizing:border-box;max-width:36rem;width:calc(100% - 2rem);max-height:calc(100dvh - 2rem);overflow:auto;background:var(--sr-surface);color:var(--sr-ink);border:1px solid var(--sr-line);border-radius:var(--sr-radius);padding:24px}
 dialog::backdrop{background:#0009}dialog h2{margin-top:0}dialog p{overflow-wrap:anywhere}.removal-identity{display:grid;gap:6px}.removal-identity code{font-size:14px}
 @media(max-width:480px){dialog{padding:18px}dialog .form-actions{display:grid;grid-template-columns:minmax(0,1fr)}}

 .sensor-workspace { display:grid; grid-template-columns:280px minmax(0,1fr); gap:32px; align-items:start; }
 .sensor-workspace>.sensor-monitor { position:sticky; top:calc(20px + var(--sr-sticky-offset,0px)); min-width:0; margin-top:8px; padding-top:0; } /* level with the save bar */ .sensor-readback { display:flex; flex-direction:column-reverse; gap:16px; align-items:stretch; }
 .sensor-readback>div:first-child { border-top:1px solid var(--sr-line); padding-top:12px; }
 .sensor-configuration { min-width:0; }
 .sensor-readback :global(.reading-value) { margin:4px 0; } .sensor-readback p { margin:6px 0; }
 .sensor-thresholds { background:var(--sr-surface); padding:16px 20px; border-radius:var(--sr-radius); margin-top:16px; }
 /* Heading, input and note of the three temperatures share rows, so the inputs line up however the headings wrap. */
 .sensor-configuration .sensor-thresholds { row-gap:0; }
 .sensor-thresholds>div { grid-row:span 3; display:grid; grid-template-rows:subgrid; min-width:0; }
 .limit-head { align-self:end; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0 12px; min-height:44px; } .limit-head>label:not(.check) { margin:0; }
 .limit-head>.check { font-size:13px; }
 .sensor-thresholds input[disabled] { color:var(--sr-disabled); background:var(--sr-disabled-bg); border-color:var(--sr-line); }
 .threshold-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
 .threshold-pair>div { padding:12px; background:var(--sr-surface); border-radius:var(--sr-radius); min-width:0; }
 .threshold-pair label { margin-top:6px; }
 .assignments-heading{display:grid;grid-template-columns:minmax(0,1fr) minmax(200px,300px);gap:20px;align-items:end;margin-top:20px}
 .assignments-heading h2{margin-bottom:4px}.channel-jump{min-width:0}.jump-controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}.response-help{margin-top:8px}
 .sensor-response{scroll-margin-block:180px 90px}.sensor-response:focus-visible{outline:2px solid var(--sr-focus);outline-offset:5px}
 .sensor-response:focus-within{border-top-color:var(--sr-focus)}
 .threshold-pair .response-enable{font-size:13px;font-weight:650;margin:0;border-bottom:1px solid var(--sr-line);padding:0 0 6px}
 .response-value-row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:0 12px;margin-top:8px}.response-value{flex:1 1 76px;min-width:55px}.response-value-row>.check{flex:0 0 auto;margin:0}
 .sensor-level{position:relative}.sensor-level>input.sensor-percent[inputmode=numeric]{padding:10px 23px 10px 8px}.sensor-level>span{position:absolute;right:9px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--sr-muted);pointer-events:none}
 .months-editor { border-block:1px solid var(--sr-line); margin-top:16px; padding:8px 0; }
 @media(max-width:1150px) { .sensor-workspace { grid-template-columns:240px minmax(0,1fr); gap:24px; } .sensor-configuration .service-fields { grid-template-columns:1fr; } }
 @media(max-width:800px) { .sensor-workspace { grid-template-columns:1fr; gap:8px; } .sensor-workspace>.sensor-monitor { position:static; } .sensor-readback { gap:12px; } .sensor-thresholds { padding:12px; } .threshold-pair{grid-template-columns:minmax(0,1fr);gap:8px}.threshold-pair>div { display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,1.4fr);gap:8px;align-items:center;padding:8px; } .threshold-pair .response-enable{border:0;padding:0;gap:8px}.response-value-row{flex-wrap:nowrap;gap:4px;margin-top:0}.response-value{flex-basis:60px;min-width:60px}.response-value-row>.check{gap:6px}.assignments-heading{grid-template-columns:minmax(0,1fr);gap:4px}.channel-jump{max-width:none} }
 .range-view{margin:8px 0 4px}.range-labels{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:11px;color:var(--sr-muted)}.range-labels .out{color:var(--sr-error);font-weight:650}.range-labels span:first-child,.range-labels span:last-child{white-space:nowrap}.range-labels span:nth-child(2){text-align:center}
 /* Month toggles: native checkboxes with the look of the app's secondary buttons. */
 .months-editor .sensor-months{display:flex;flex-wrap:wrap;gap:6px}
 .months-editor .sensor-months .month{position:relative;display:inline-flex;margin:0}.sensor-configuration .months-editor fieldset{margin:4px 0 8px}
 .month input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
 .month span{display:inline-flex;align-items:center;justify-content:center;min-width:56px;min-height:44px;padding:0 10px;border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);background:var(--sr-surface);color:var(--sr-muted);font-size:13px;font-weight:600}
 .month input:checked+span{background:var(--sr-accent);border-color:var(--sr-accent);color:var(--sr-action-ink)}
 .month input:hover+span{border-color:var(--sr-ink)}
 .month input:focus-visible+span{outline:3px solid var(--sr-focus);outline-offset:2px}
</style>
