<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
import {type UiText, MessageError, catalogueLoaded, type Locale} from './messages.js';
 import {loadCatalogue} from './catalogues.js';
 import {t,renderText,language,source,setLanguage,timestampDisplay,utcOffsetText,durationText} from './i18n';
  import {PWM_RAW_MAX} from "./pwm";
  import {preferredReportedAddress} from './network-address';
  import OverviewLighting from "./ui/OverviewLighting.svelte";
  import {savedDailyPlans,loadDailyPlan,resetSavedDailyPlans,getSchedules,type ScheduleBook} from "./schedules";
  import {configurationSaves,configurationState,configurationRevision,configurationCurrent,configurationChanged,configurationVerified,configurationReconnected,configurationConnection,rawCommandSent} from './configuration-state';
  import OperatingState from './ui/OperatingState.svelte';
  import {guardUnload} from './unsaved';
  import TemperatureReadout from './ui/TemperatureReadout.svelte';
  import OverrideBar from './ui/OverrideBar.svelte';
  import {temperatureConfig,loadTemperatureConfig,resetTemperatureConfig} from './temperatures';
  import {parseSensorState} from './sensors';
  import {previewStatus} from './preview';
  // Shared by on-demand pages (chrome: Schedules and Sensors; weekcurve: Schedules and Lighting tools);
  // kept in the main file so no page needs two files at once.
  import './ui/chrome';
  import './weekcurve';
  let overviewChannel=$state(1),scheduleUnsaved=$state(false);
  let labelsPhase=$state<'idle'|'loading'|'ready'|'error'>('idle');
  let hostnameStale=$state(false);
  let readingState=$state(false),visible=$state(document.visibilityState==='visible');
  import {readChannels,savedChannels,channelLabel,listedChannels,showUnusedChannels} from './channels';
  import UnusedChannels from './ui/UnusedChannels.svelte';
  import ChannelConfiguration from './ChannelConfiguration.svelte';
  import DevicePreferences from './DevicePreferences.svelte';
  // Each route is downloaded once and stays mounted afterwards to retain drafts.
  // Overview data (daily plan, labels, state) stays in the main module; these pages are editors.
  const pageLoaders={help:()=>import('./Help.svelte'),diagnostics:()=>import('./Diagnostics.svelte'),recovery:()=>import('./Recovery.svelte'),'lighting-tools':()=>import('./LightingTools.svelte'),schedules:()=>import('./Schedules.svelte'),weather:()=>import('./Weather.svelte'),sensors:()=>import('./Sensors.svelte'),clock:()=>import('./SystemSettings.svelte'),network:()=>import('./SystemSettings.svelte')};
  type DeferredRoute=keyof typeof pageLoaders;
  const deferredRoute=(value:string):value is DeferredRoute=>Object.hasOwn(pageLoaders,value);
  type DeferredPages={[K in DeferredRoute]?:Awaited<ReturnType<(typeof pageLoaders)[K]>>['default']};
  let pages=$state<DeferredPages>({});
  let pageErrors=$state<Partial<Record<DeferredRoute,boolean>>>({});
  let pendingPhotographs:Promise<unknown>=Promise.resolve();
  const pageTitle=(value:DeferredRoute)=>({help:source('help.helpAndGettingStarted_f0eb5'),diagnostics:source('diagnostics.diagnostics_3af22'),recovery:source('help.recovery_ea924'),'lighting-tools':source('lightingtools.lightingTools_601b5'),schedules:source('schedules.schedules_26d9d'),weather:source('weather.weather_284af'),sensors:source('sensors.sensors_711bf'),clock:source('systemsettings.clockAndTimezone_798fe'),network:source('help.network_53ebc')})[value];
  import ChannelIdentity from './ui/ChannelIdentity.svelte';
  import RawMeter from './ui/RawMeter.svelte';
  import EditorPage from './ui/EditorPage.svelte';
  import DraftBar from './ui/DraftBar.svelte';
  import StateBadge from './ui/StateBadge.svelte';
  import AppShell from "./ui/AppShell.svelte";
  import LightingDashboard from "./LightingDashboard.svelte";
  import ActionButton from "./ui/ActionButton.svelte";
  import { onMount,onDestroy,untrack,tick } from "svelte";
  import {
    invalidateSavedConfiguration,
    getFirmware,
    getState,
    putState,
    waitBeforeRequests,
    getService,
    saveService,
    inRange,
    getHostname,
    putHostname,
    validHostname,
    utc,
    type Firmware,
    type DeviceState,
    type ServiceSettings,
  } from "./api";
  let channelConfiguration = $state<{show:()=>Promise<void>}>();
  let firmware = $state<Firmware>();
  let snapshot = $state<DeviceState>();
  const reportedAddress=$derived(snapshot&&firmware?preferredReportedAddress(snapshot,firmware.wifi):undefined);
  let hostname = $state("");
  let persisted = $state("");
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state<UiText>("");
  let status = $state<UiText>("");
  let stale = $state(false);
  let route = $state(location.hash.slice(1) || "index");
  let raw = $state<Record<string, number | undefined>>({});
  let allRaw = $state<number | undefined>(0);
  let serviceSettings = $state<ServiceSettings>();
  let serviceBaseline = $state("");
  let serviceRevision=$state(configurationRevision()),hostnameRevision=$state(configurationRevision());
  const serviceReconciled=$derived(!$configurationState.recovery&&serviceRevision===$configurationState.revision);
  let serviceAttempted = $state(false);
  let refreshFailures = 0;
  // Last successful state read (monotonic clock); a returning tab refreshes if older than one poll.
  let lastStateRead = 0;
  let readAt=$state(0),previewEnded=$state(false),expectPreviewChange=false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let mounted = false;
  let revision = 0;
  const statePage = () => ["index", "channels", "service", "sensors", "weather", "clock", "network", "lighting-tools", "schedules"].includes(route);
  const stopTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  function schedule() {
    stopTimer();
    if (
      mounted &&
      loaded &&
      !busy &&
      statePage() &&
      document.visibilityState === "visible"
    )
      timer = setTimeout(
        () => void refresh(true),
        // A running time preview ends by itself; follow it more closely than the usual 30 s.
        snapshot&&previewStatus(snapshot).kind==='preview'&&refreshFailures===0?10000:Math.min(120000, 30000 * 2 ** Math.min(2, refreshFailures)),
      );
  }
  // One gate serializes timer reads, user reads and writes. No queued write replay.
  function begin() {
    if (busy) return false;
    stopTimer();
    busy = true;
    return true;
  }
  function end() {
    busy = false;
    schedule();
  }
  // An aborted/obsolete read must never replace a newer snapshot.
  async function readState() {
    const ticket = ++revision;
    readingState=true;
    try {
      const next = await getState(firmware!.pwm_count);
      if (mounted && ticket === revision) {
        const reconnecting=stale;
        const wasPreview=!!snapshot&&previewStatus(snapshot).kind==='preview',isPreview=previewStatus(next).kind==='preview';
        if(isPreview)previewEnded=false;
        else if(wasPreview&&!expectPreviewChange)previewEnded=true;
        expectPreviewChange=false;
        snapshot = next;
        lastStateRead = performance.now();readAt=lastStateRead;
        stale = false;
        refreshFailures = 0;
        if(reconnecting){
          configurationReconnected();invalidateConfiguration();hostnameStale=true;
          if(!$configurationState.recovery){
            try{const name=await getHostname();if(hostname===persisted){hostname=name;hostnameRevision=configurationRevision();}persisted=name;hostnameStale=false;}
            catch{/* State is valid; saved identity stays explicitly last-loaded. */}
          }
        }
      }
    } finally { readingState=false; }
  }
  function uncertain() {
    stale = true;
    refreshFailures = Math.min(2, refreshFailures + 1);
  }
  // Photographs still downloading, including those navigation has removed. Bounded so a
  // stalled image cannot hold controller requests indefinitely.
  function photographsSettled(){
    const loading=Array.from(document.images).filter(image=>!image.complete).map(image=>image.decode().catch(()=>undefined));
    if(loading.length)pendingPhotographs=Promise.all([pendingPhotographs,...loading]);
    return Promise.race([pendingPhotographs,new Promise(resolve=>setTimeout(resolve,15000))]);
  }
  waitBeforeRequests(photographsSettled);
  function navigate() {
    // Capture image completion before navigation removes the Overview's DOM.
    // A new page module must not race its still-downloading photograph on Wi-Fi.
    photographsSettled();
    const next = location.hash.slice(1) || "index";
    // The last-operation message describes the page it happened on.
    if (next !== route) status = "";
    route = next;
    schedule();
    void tick().then(()=>{
      const main=document.getElementById('main-content');
      const heading=Array.from(main?.querySelectorAll('h1')??[]).find(h=>h.getClientRects().length);
      if(heading){heading.setAttribute('tabindex','-1');heading.focus();}else main?.focus();
    });
  }
  async function loadPage(selected:DeferredRoute){
    if(pages[selected]||pageErrors[selected]||!begin())return;
    try{
      await photographsSettled();
      if(!mounted||route!==selected)return;
      const module=await pageLoaders[selected]();
      const loadingFocus=document.activeElement?.closest('.page-loading');
      if(mounted)pages={...pages,[selected]:module.default};
      await tick();
      // Replace loading focus only; never interrupt typing or a different route.
      if(route===selected&&loadingFocus&&document.activeElement===document.body){
        const heading=Array.from(document.querySelectorAll<HTMLElement>('main h1')).find(h=>h.getClientRects().length);
        heading?.setAttribute('tabindex','-1');heading?.focus();
      }
    }catch{if(mounted)pageErrors[selected]=true;}finally{end();}
  }
  $effect(()=>{if(loaded&&deferredRoute(route)&&!pages[route]&&!pageErrors[route]&&!busy)void loadPage(route);});
  const serviceValid = $derived(
    !!serviceSettings &&
      inRange(serviceSettings.timeout, 10080) &&
      serviceSettings.channels.every((ch) => inRange(ch.percent, 100) && (!ch.binary || ch.percent === 0 || ch.percent === 100)),
  );
  const serviceDirty = $derived(
    JSON.stringify(serviceSettings) !== serviceBaseline,
  );
  $effect(() => {
    if (loaded && route === "service" && !serviceAttempted && !busy && !$configurationState.recovery)
      void loadService();
  });
  const identityPage=()=>['index',"channels",'service','schedules',"weather",'sensors','lighting-tools'].includes(route);
  // A successful editor Retry/Reload can also provide the shared identities.
  // Only a new saved-map publication clears a previous label-load error.
  $effect(()=>{const channels=$savedChannels;if(channels.length===firmware?.pwm_count&&!$configurationState.recovery)untrack(()=>{if(labelsPhase!=='loading')labelsPhase='ready';});});
  function invalidateConfiguration(){
    invalidateSavedConfiguration();resetSavedDailyPlans();resetTemperatureConfig();savedChannels.set([]);labelsPhase='idle';previewPhase='idle';previewBook=undefined;
  }
  // Bounded lazy reads share the existing gate. Failures stay local and require
  // explicit retry; neither labels nor planning add a recurring poll.
  $effect(()=>{
    if(!loaded||!firmware||busy||stale||!visible||$configurationState.recovery)return;
    if(identityPage()&&labelsPhase==='idle')void loadLabels();
    else if(route==='index'&&!$savedDailyPlans[overviewChannel])void readDaily();
  });
  function recoveryChanged(outcome:'acknowledged'|'uncertain'){configurationChanged(outcome);invalidateConfiguration();}
  async function loadLabels(refresh=false){
    if(!firmware||$configurationState.recovery||!begin())return;
    labelsPhase='loading';
    try{savedChannels.set(await readChannels(firmware.pwm_count,refresh));labelsPhase='ready';}
    catch{labelsPhase='error';}finally{end();}
  }
  async function readDaily(refresh=false){
    if(!firmware||$configurationState.recovery||!begin())return;
    const selected=overviewChannel;
    try{await loadDailyPlan(selected,refresh);}catch{/* Per-channel saved-plan error is displayed locally. */}finally{end();}
  }
  // Header temperatures: the limits of the sensors the controller reports, read once through the
  // shared configuration cache (no extra polling; values come from the regular state reading).
  const sensorCount=$derived(snapshot?Object.keys(parseSensorState(snapshot.sensors).readings).length:0);
  $effect(()=>{
    if(!loaded||!firmware||busy||stale||!visible||$configurationState.recovery||!sensorCount)return;
    if($temperatureConfig.phase==='idle')void loadTemps();
  });
  $effect(()=>{$configurationSaves;untrack(()=>{if($temperatureConfig.phase==='ready')resetTemperatureConfig();});});
  // The saved plans drawn by the time preview: read once through the shared configuration cache when
  // Lighting tools opens (same gate, no polling) and again after a configuration save.
  let previewBook=$state<ScheduleBook>(),previewPhase=$state<'idle'|'loading'|'ready'|'error'>('idle');
  $effect(()=>{
    if(!loaded||!firmware||busy||stale||!visible||$configurationState.recovery||route!=='lighting-tools')return;
    if(previewPhase==='idle')void loadPreviewBook();
  });
  $effect(()=>{$configurationSaves;$configurationState.revision;untrack(()=>{if(previewPhase==='ready'||previewPhase==='error'){previewPhase='idle';previewBook=undefined;}});});
  async function loadPreviewBook(){
    if(!firmware||!begin())return;
    previewPhase='loading';
    try{previewBook=await getSchedules(firmware.pwm_count,false);previewPhase='ready';}
    catch{previewBook=undefined;previewPhase='error';}finally{end();}
  }
  // The controller's own date and time (a time preview warps localtime, never time and utc_offset).
  const deviceClock=$derived.by(()=>{if(!snapshot||typeof snapshot.time!=='number')return undefined;const local=snapshot.time+(snapshot.utc_offset??0)*60;const day=((local%86400)+86400)%86400;return {weekday:new Date(local*1000).getUTCDay(),minute:Math.floor(day/60)};});
  async function loadTemps(refresh=false){
    if(!snapshot||!begin())return;
    temperatureConfig.set({phase:'loading',sensors:[]});
    try{const sensors=await loadTemperatureConfig(snapshot.sensors,refresh);temperatureConfig.set({phase:'ready',sensors});}
    catch{temperatureConfig.set({phase:'error',sensors:[]});}finally{end();}
  }
  // Unused channels leave the Overview unless they are currently lit.
  const overviewListed=$derived(firmware?listedChannels($savedChannels,firmware.pwm_count,$showUnusedChannels,n=>Number(snapshot?.pwms[String(n)])>0):[]);
  $effect(()=>{const listed=overviewListed;if(listed.length&&!listed.includes(overviewChannel))untrack(()=>overviewChannel=listed[0]);});
  // Routine reads and progress stay in the status region for screen readers but are not shown on
  // screen; the outcome of something the user did is shown briefly in the activity note.
  const ROUTINE=new Set(["app.deviceLoaded_eb386","app.stateRefreshed_0e050","app.serviceSettingsLoaded_aa5d1","help.configuredStateReadFromController_988c9","weather.weatherLoaded_9a15a","schedules.schedulesLoaded_bb031","lightingtools.lightingSettingsLoaded_d631a","systemsettings.v0SettingsLoaded_41a17","sensors.sensorConfigurationLoaded_de09a","channelconfiguration.channelConfigurationLoaded_3cfd3","weatherruntime.weatherRuntimeReadFromController_6b4fc","devicepreferences.devicePreferencesLoaded_fa205","diagnostics.diagnosticsReadFromController_0e7c9"]);
  // Progress messages are announced but never shown as an outcome. A background read that starts
  // at the same moment (the gate is busy again) must not hide the outcome, so this is by message.
  const PROGRESS=new Set(["app.loadingDevice_f8d0a","app.refreshingState_66f03","app.sendingCommand_49557","app.loadingServiceSettings_04eec","app.saving_56a22"]);
  let pendingStatus:UiText="";
  let noteText=$state<UiText>(""),noteTimer:ReturnType<typeof setTimeout>|undefined;
  $effect(()=>{const value=status;untrack(()=>{
    clearTimeout(noteTimer);
    if(!value||value===pendingStatus||(typeof value!=='string'&&(ROUTINE.has(value.key)||PROGRESS.has(value.key)))){noteText="";return;}
    noteText=value;noteTimer=setTimeout(()=>noteText="",6000);
  });});
  onDestroy(()=>clearTimeout(noteTimer));
  const dirty = $derived(hostname !== persisted);
  const valid = $derived(validHostname(hostname));

  async function perform(
    task: () => Promise<void>,
    success: UiText,
    failure: UiText,
    pending: UiText,
  ) {
    if (!begin()) return false;
    error = "";
    pendingStatus = pending;
    status = pending;
    try {
      await task();
      status = success;
      return true;
    } catch {
      error = failure;
      status = "";
      return false;
    } finally {
      end();
    }
  }
  // Downloading the other language's text uses the same gate as controller requests.
  // Its failure has its own message, so it never hides a controller error.
  let languageFailure=$state<Locale|''>('');
  async function chooseLanguage(value:Locale){
    if(catalogueLoaded(value)){setLanguage(value);languageFailure='';return;}
    if(!begin())return;
    try{await photographsSettled();await loadCatalogue(value);setLanguage(value);languageFailure='';}
    catch{languageFailure=value;}
    finally{end();}
  }
  function clearFeedback() {
    error = "";
    status = "";
  }
  async function reloadHostname(){
    await perform(async()=>{const name=await getHostname();hostname=persisted=name;hostnameStale=false;hostnameRevision=configurationRevision();},source("app.hostnameLoadedDraftReplaced_b7d3e"),source("app.couldNotReloadHostnameDraftKept_db9b1"),source("app.readingSavedHostname_bb39a"));
  }
  async function load() {
    if (!begin()) return;
    const startupStatus=document.getElementById('startup-status');
    if(startupStatus)startupStatus.textContent=$t('startup.readingController');
    error = "";
    status = source("app.loadingDevice_f8d0a");
    loaded = false;
    invalidateConfiguration();
    try {
      const info = await getFirmware();
      const initialState = await getState(info.pwm_count);
      const name = await getHostname();
      firmware = info;
      snapshot = initialState;
      lastStateRead = performance.now();
      hostname = persisted = name;
      hostnameStale=false;
      raw = Object.fromEntries(
        Array.from({ length: info.pwm_count }, (_, i) => [i + 1, 0]),
      );
      loaded = true;
      stale = false;
      hostnameRevision=configurationRevision();
      status = source("app.deviceLoaded_eb386");
    } catch {
      error = source("app.couldNotLoadDeviceCheckTheConnectionThenRetry_a39ae");
      status = "";
    } finally {
      // Hand over once: show the ready app or its explicit connection retry.
      document.getElementById('startup')?.remove();
      end();
    }
  }
  async function refresh(background = false) {
    if (!firmware || !begin()) return;
    if (!background) {
      error = "";
      status = source("app.refreshingState_66f03");
    }
    try {
      await readState();
      if (!background) status = source("app.stateRefreshed_0e050");
      if (typeof error!=="string" && error.key==="app.stateRefreshFailedTheLastSnapshotIsStaleReconnecting_d1a6a") error = "";
    } catch {
      uncertain();
      error =
        source("app.stateRefreshFailedTheLastSnapshotIsStaleReconnecting_d1a6a");
      if (!background) status = "";
    } finally {
      end();
    }
  }
  async function command(value: {
    pwms?: Record<string, number>;
    service_mode?: number;
    blackout?: number;
    thunder?: number;
    timewarp?: number;
    timewarp_at?: number;
    time?: number;
  }) {
    if (!begin()) return;
    error = "";
    status = source("app.sendingCommand_49557");
    if (value.timewarp !== undefined || value.timewarp_at !== undefined) { expectPreviewChange = true; previewEnded = false; }
    try {
      // Even an unconfirmed raw command may have changed a fixed channel's stored value.
      try { await putState(value); } finally { if (value.pwms) rawCommandSent(Object.keys(value.pwms).map(Number)); }
      await readState();
      status = value.timewarp_at !== undefined
        ? source("preview.commandAcknowledged")
        : value.timewarp !== undefined
        ? source("app.timeLapseCommandAcknowledgedDisplayingIndependentControllerReadbackPhysical_87775")
        : value.time !== undefined
        ? source("app.commandAcknowledgedDisplayingDeviceReadback_263df")
        : value.thunder !== undefined
        ? source("app.commandAcknowledgedDisplayingDeviceReadbackWeatherEffectsAreNot_02d8e")
        : source("app.commandAcknowledgedDisplayingDeviceReadbackOutputsMayStillBe_b94e1");
    } catch {
      uncertain();
      status = "";
      error =
        source("app.couldNotConfirmCommandTheDeviceMayHaveApplied_8fe0f");
    } finally {
      end();
    }
  }
  async function applyRaw(channel: number | "all") {
    const value = channel === "all" ? allRaw : raw[channel];
    if (!inRange(value, PWM_RAW_MAX) || !firmware) return;
    const pwms =
      channel === "all"
        ? Object.fromEntries(
            Array.from({ length: firmware.pwm_count }, (_, i) => [i + 1, value]),
          )
        : { [channel]: value };
    await command({ pwms });
  }
  async function loadService() {
    if (!firmware || !begin()) return;
    serviceAttempted = true;
    error = "";
    status = source("app.loadingServiceSettings_04eec");
    try {
      serviceSettings = await getService(firmware.pwm_count);
      serviceBaseline = JSON.stringify(serviceSettings);
      serviceRevision=configurationRevision();
      status = source("app.serviceSettingsLoaded_aa5d1");
    } catch {
      error = source("app.couldNotLoadServiceSettingsRetryReloadServiceSettings_62d50");
      status = "";
    } finally {
      end();
    }
  }
  async function saveServiceForm(event: SubmitEvent) {
    event.preventDefault();
    if (
      !firmware ||
      !serviceSettings ||
      !serviceValid ||
      !serviceDirty ||
      !configurationCurrent(serviceRevision) ||
      !begin()
    )
      return;
    error = "";
    status = source("app.saving_56a22");
    try {
      await saveService(serviceSettings, firmware);
      serviceBaseline = JSON.stringify(serviceSettings);
      status = source("app.saved_c0ae8");
    } catch {
      error =
        source("app.couldNotConfirmSaveDraftKeptReloadSettingsTo_9484c");
      status = "";
    } finally {
      end();
    }
  }
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!firmware || !valid || !dirty || !configurationCurrent(hostnameRevision) || !begin()) return;
    error = "";
    status = source("app.saving_56a22");
    const draft = hostname;
    try {
      await putHostname(draft, firmware);
      const actual = await getHostname();
      if (actual !== draft) throw new MessageError(source("app.readbackMismatch_2cf0d"));
      persisted = actual;
      status = source("app.saved_c0ae8");
    } catch {
      status = "";
      error =
        source("app.couldNotConfirmSaveYourDraftIsKeptReload_bbbe1");
    } finally {
      end();
    }
  }
  onMount(() => {
    mounted = true;
    // Direct links load their page before starting the sequential API chain.
    void (async()=>{
      if(deferredRoute(route))await loadPage(route);
      // Local Help must stay available even while controller reads are pending.
      if(route==='help')document.getElementById('startup')?.remove();
      if(mounted)await load();
    })();
    // A tab returning after a poll interval shows old values as current; read once now.
    const visibility=()=>{visible=document.visibilityState==='visible';if(visible&&mounted&&loaded&&!busy&&statePage()&&performance.now()-lastStateRead>=30000)void refresh(true);else schedule();};
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("beforeunload", guardUnload);
    return () => {
      window.removeEventListener("beforeunload", guardUnload);
      mounted = false;
      revision++;
      stopTimer();
      document.removeEventListener("visibilitychange", visibility);
    };
  });
</script>

<svelte:window onhashchange={navigate} />
<AppShell {route} {busy} onlanguage={chooseLanguage} deviceAlert={loaded&&snapshot?.firmware_new===true}>
  {#snippet readouts()}{#if loaded&&snapshot&&!$configurationState.recovery}<TemperatureReadout id="temps-panel" {snapshot} {stale} old={performance.now()-readAt>100000}/>{/if}{/snippet}
  {#snippet mobileReadouts()}{#if loaded&&snapshot&&!$configurationState.recovery}<TemperatureReadout id="temps-panel-phone" {snapshot} {stale} old={performance.now()-readAt>100000}/>{/if}{/snippet}
  {#snippet override()}{#if loaded&&snapshot}<OverrideBar {snapshot} {readAt} {busy} {route} onend={()=>command({timewarp:0})}/>{/if}{/snippet}
  {#snippet note()}{#if noteText}{#key noteText}<p class="activity-note" aria-hidden="true"><span class="tick"></span>{$renderText(noteText)}</p>{/key}{/if}{/snippet}
  <main id="main-content" tabindex="-1" aria-busy={busy}>
    <div class="feedback" class:stale>
      {#if loaded&&stale}<span class="connection-state">{$t("app.readbackStale_e56ed")}</span>{/if}
      <p class="visually-hidden" role="status" aria-label={$t("app.lastOperation_961a2")} aria-live="polite">{$renderText(status)}</p>
      {#if error}<p role="alert">{$renderText(error)}</p>{/if}
      {#if languageFailure}<p role="alert">{$t(languageFailure==='de'?"app.languageDownloadFailedGerman":"app.languageDownloadFailedEnglish")}</p>{/if}
    </div>
    {#if loaded&&$configurationState.recovery}<div class="configuration-recovery" aria-live="polite"><strong>{$configurationState.recovery==='acknowledged'?$t("app.configurationChangeAcknowledgedVerificationRequired_defa1"):$t("app.configurationOutcomeUncertain_d08a6")}</strong><p>{$t("app.savedLabelsAndPlanningAreNotVerifiedRetainedEditor_d87f3")} <a href="#recovery">{$t("app.checkDeviceReadbackInRecovery_3826c")}</a></p></div>{/if}
    {#if loaded&&$configurationConnection>0&&!$configurationState.recovery}<p class="reconnect-notice" role="note">{$t("app.deviceReconnectedEditorsRetainTheirLastLoadedConfigurationSnapshots_9083c")}</p>{/if}
    {#if loaded&&identityPage()&&labelsPhase!=='ready'&&!$configurationState.recovery}<div class="label-status" aria-live="polite"><p>{labelsPhase==='error'?$t("app.savedChannelLabelsUnavailableNumberedChannelsRemainUsable_27ac9"):labelsPhase==='loading'?$t("app.loadingSavedChannelLabels_80d2e"):$t("app.channelLabelsWaitingForTheCurrentOperation_4325c")}</p>{#if labelsPhase==='error'}<button class="secondary" disabled={busy} onclick={()=>loadLabels(true)}>{$t("app.retryChannelLabels_9f856")}</button>{/if}</div>{/if}
    {#if !loaded}
      {#if route === 'help'}
        <section aria-label={$t("app.controllerConnection_dddeb")} class="help-connection"><p>{busy?$t("app.connectingToControllerLocalHelpIsAvailableBelow_38750"):$t("app.controllerUnavailableLocalHelpRemainsAvailableReconnectToRead_b81d3")}</p>{#if !busy}<ActionButton secondary onclick={load}>{$t("app.retryConnection_a3512")}</ActionButton>{/if}</section>
      {:else}
      <section class="connection">
        <div class="connection-mark" aria-hidden="true">◒</div>
        <p class="eyebrow">{$t("app.deviceConnection_d8f7f")}</p>
        <h1>{busy ? $t("app.connectingToSunRiser_aae6d") : $t("app.connectionUnavailable_ff33d")}</h1>
        <p>{busy ? $t("app.readingDeviceInformationAndSavedSettingsYourControlsWill_a5c3f") : $t("app.noDeviceReadingsAreAvailableCheckTheConnectionThen_6b8a4")}</p>
        {#if !busy}<ActionButton onclick={load}>{$t("app.retryConnection_a3512")}</ActionButton>{/if}
      </section>
      {/if}
    {:else if firmware && snapshot}
      {#if route === "channels" || route === 'service'}
        <LightingDashboard onconfigure={()=>channelConfiguration?.show()} {serviceRevision} {serviceReconciled} {route} {firmware} {snapshot} {persisted} {stale} {busy} bind:raw bind:allRaw bind:serviceSettings {serviceDirty} {serviceValid} refresh={() => refresh()} {applyRaw} {command} {loadService} {saveServiceForm} onedit={clearFeedback} />
      {:else if route === 'index'}
        <EditorPage>
        <div class="heading">
          <div><h1>{$t("app.overview_0efc2")}</h1></div>
          <div class="overview-heading-actions"><button class="secondary refresh-state" onclick={() => refresh()} disabled={busy}><svg class="refresh-icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M15 9a6 6 0 1 1-1.8-4.3M15 2.5v3.6h-3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="refresh-label">{$t("app.refreshState_0a7bf")}</span></button></div>
        </div>
        <OverviewLighting {firmware} {snapshot} hostname={persisted} {hostnameStale} {stale} {busy} unverified={!!$configurationState.recovery} plan={$savedDailyPlans[overviewChannel]} onretry={()=>readDaily(true)} bind:selected={overviewChannel} channels={overviewListed} unsaved={scheduleUnsaved}/>
        <div class="monitor-workspace living-monitor"><section class="overview-outputs" aria-labelledby="channels-title">
          <div class="overview-top"><h2 id="channels-title">{$t("app.reportedChannelOutput_656b2")}</h2><span>{$t("app.rawCounts_d9b8b")}</span></div>
          <ol class="channels">
            {#each overviewListed as channel}
              <li data-testid="channel"><button type="button" class="output-select" aria-pressed={overviewChannel===channel} onclick={()=>overviewChannel=channel}><span class="output-name"><ChannelIdentity number={channel}/></span><strong>{snapshot.pwms[String(channel)]} <small>{$t("app.raw_ce158")}</small></strong><span class="visually-hidden">{$t("app.inspectV0ChannelV1SavedSchedule_327d9",{v0: channelLabel($savedChannels[channel-1],$language)?channelLabel($savedChannels[channel-1],$language)+' · ':'',v1: channel})}</span></button><RawMeter value={snapshot.pwms[String(channel)]} {stale}/></li>
            {/each}
          </ol>
          <div class="output-footnotes"><p class="meter-key">{$t("app.reportedRawCountsNotBrightnessPercentagesMeterReference0_26f24")}</p><UnusedChannels listed={overviewListed} count={firmware.pwm_count}/></div>
          <div class="overview-links"><a href="#channels">{$t("app.openChannelControls_7799e")} <span aria-hidden="true">→</span></a><a href="#schedules">{$t("app.editSchedules_8a533")} <span aria-hidden="true">→</span></a><a href="#help">{$t("app.gettingStartedAndHelp_915dc")} <span aria-hidden="true">→</span></a></div>
        </section>
        <OperatingState {snapshot} {stale} loading={readingState}/></div>
        <section class="overview-details" aria-label={$t("app.deviceState_a8de1")}>
          <h2>{$t("app.controller_a36a5")}</h2>
          <dl class="facts">

            <div><dt>{$t("app.firmware_0dc5f")}</dt><dd data-testid="version">{firmware.version}</dd></div>
            <div><dt>{$t(reportedAddress?.interface==='lan'?"networkAddress.lanAddress":reportedAddress?.interface==='wifi'?"networkAddress.wifiAddress":"networkAddress.reportedAddress")}</dt><dd data-testid="lan">{reportedAddress?.address??$t("networkAddress.unavailable")}</dd></div>
            <div><dt>{$t("systemsettings.deviceLocalTime_50001")}</dt><dd><span data-testid="localtime">{snapshot.localtime?timestampDisplay(snapshot.localtime,$language):$t("systemsettings.notReported_98e85")}</span>{#if snapshot.utc_offset!==undefined}<small class="utc-offset" data-testid="utc-offset">{utcOffsetText(snapshot.utc_offset)}</small>{/if}{#if previewStatus(snapshot).kind==='preview'}<small class="utc-offset" data-testid="preview-time">{$t("preview.localtimeNote")}</small>{/if}</dd></div>
            <div><dt>{$t("app.uptime_6aafa")}</dt><dd data-testid="uptime">{durationText(snapshot.uptime,$language)}</dd></div>
            <div><dt>{$t("app.wiFiCapability_28a30")}</dt><dd data-testid="wifi">{firmware.wifi ? $t("app.available_7c62a") : $t("app.notAvailable_d1a17")}</dd></div>
          </dl>
        </section>
        <details class="reading-details"><summary>{$t("app.readingDetails_28520")}{stale?$t("app.readbackStale_e56ed"):''}</summary>
        <p class:stale data-testid="snapshot">{stale ? $t("app.lastSnapshotStale_329af") : $t("app.snapshot_b08ae")} · <span data-testid="utc">{timestampDisplay(utc(snapshot.time),$language)}</span> {$t("app.refreshesEvery30SecondsWhileVisibleFailuresBackOff_809d6")}</p>
        </details>
        </EditorPage>
      {:else if route === 'help' || route === 'lighting-tools' || route === 'diagnostics' || route === 'recovery' || route === 'schedules' || route === 'sensors' || route === "weather" || route === 'clock' || route === 'network'}
        <!-- The retained editor below owns drafts across navigation. -->
      {:else if route === 'settings'}
        <EditorPage>
        <div class="heading"><div><h1>{$t("app.settings_c7f73")}</h1><p>{$t("app.controllerIdentityAndDevicePreferences_603f4")}</p></div></div>
        <div class="hostname-workspace"><form class="panel settings hostname-form" onsubmit={save}>
          <h2>{$t("app.hostname_c983a")}</h2><p class="saved-hostname">{$t("app.savedHostname_e0495")}{hostnameStale?$t("app.lastLoadedRefreshUnavailable_51d3e"):''}<strong>{persisted}</strong></p>
          <label for="device-name">{$t("app.hostname_c983a")}</label>
          <input id="device-name" name="hostname" type="text" bind:value={hostname} oninput={() => { status = ''; error = ''; }} disabled={busy} aria-describedby="name-help" aria-invalid={!valid} autocomplete="off" spellcheck="false" />
          <p id="name-help">{$t("app.use163LettersNumbersOrHyphensStartAnd_b6f89")}</p>
          <DraftBar snapshotRevision={hostnameRevision} feedback={$renderText(error)} {dirty} {busy} disabled={!dirty||!valid} label={$t("app.saveHostname_2dd43")} scope="" />
        {#if hostnameStale||hostnameRevision!==$configurationState.revision}<button type="button" class="secondary" disabled={busy||!!$configurationState.recovery} onclick={reloadHostname}>{$t("app.reloadHostnameReplaceDraft_c5476")}</button>{/if}
        </form><aside class="hostname-guidance"><h2>{$t("app.afterChangingTheHostname_f73cb")}</h2><p>{$t("app.aChangedNetworkHostnameMayTakeEffectAfterDevice_558be")}</p><p>{$t("app.ifAccessChangesNetworkRecoveryProvidesExplicitReadOnly_b185e")}</p><a href="#network">{$t("app.networkAndConnectionGuidance_8a165")}</a></aside></div></EditorPage>
      {:else}
        <EditorPage><section class="empty-state"><h1>{$t("app.pageUnavailable_0687f")}</h1><p>{$t("app.chooseADestinationFromLightingOrDeviceNavigationOr_fe862")}</p><a href="#index">{$t("app.returnToOverview_b401f")}</a></section></EditorPage>
      {/if}
    {/if}
    {#if deferredRoute(route)&&!pages[route]&&(loaded||route==='help')}
      <section class="page-loading" aria-busy={!pageErrors[route]}>
        <h1>{$renderText(pageTitle(route))}</h1>
        {#if pageErrors[route]}<p role="alert">{$t('pages.failed')}</p><p>{$t('pages.reloadWarning')}</p><a href={location.href}>{$t('startup.reload')}</a>
        {:else}<p aria-live="polite">{$t('pages.loading')}</p>{/if}
      </section>
    {/if}
    {#if pages.help}{@const Help=pages.help}<Help active={route === 'help'} {busy} {firmware} {snapshot} hostname={persisted} {stale} {perform}/>{/if}
    {#if loaded && firmware && snapshot}
      {#if pages['lighting-tools']}{@const LightingTools=pages['lighting-tools']}<LightingTools active={route === 'lighting-tools'} {busy} {firmware} {snapshot} {readAt} {previewEnded} {stale} {previewBook} {previewPhase} nowMinute={deviceClock?.minute} feedback={$renderText(error)} {perform} {command} refresh={()=>refresh()} readback={async()=>{try{await readState();}catch(e){uncertain();throw e;}}} onedit={clearFeedback}/>{/if}
      {#if pages.diagnostics}{@const Diagnostics=pages.diagnostics}<Diagnostics active={route === 'diagnostics'} {busy} {firmware} {perform}/>{/if}
      {#if pages.recovery}{@const Recovery=pages.recovery}<Recovery active={route === 'recovery'} {busy} {firmware} {perform} firmwareNew={snapshot?.firmware_new===true} onconfigurationchange={recoveryChanged} onread={(next:DeviceState, info:Firmware, name:string) => { ++revision; snapshot=next; firmware=info; configurationVerified(); if(hostname===persisted){hostname=name;hostnameRevision=configurationRevision();} persisted=name; hostnameStale=false;stale=false; overviewChannel=Math.min(overviewChannel,info.pwm_count); invalidateConfiguration(); }} />{/if}
      {#if pages.clock}{@const Clock=pages.clock}<Clock feedback={$renderText(error)} active={route === 'clock'} kind="clock" {busy} {firmware} {snapshot} {stale} {perform} {command} refresh={() => refresh()} onedit={clearFeedback} />{/if}
      {#if pages.network}{@const Network=pages.network}<Network feedback={$renderText(error)} active={route === 'network'} kind="network" {busy} {firmware} {snapshot} {stale} {perform} {command} refresh={() => refresh()} onedit={clearFeedback} />{/if}
    {/if}
    {#if loaded && firmware && snapshot && pages.weather}{@const Weather=pages.weather}<Weather feedback={$renderText(error)} active={route === 'weather'} {busy} {firmware} {snapshot} {stale} {perform} {command} refresh={() => refresh()} onedit={clearFeedback} />{/if}
    {#if loaded && firmware && snapshot && pages.sensors}{@const Sensors=pages.sensors}<Sensors feedback={$renderText(error)} active={route === 'sensors'} {busy} {firmware} {snapshot} {stale} {perform} refresh={() => refresh()} onedit={clearFeedback} />{/if}
    {#if loaded && firmware}<ChannelConfiguration feedback={$renderText(error)} bind:this={channelConfiguration} active={route === 'channels'} {busy} {firmware} {perform} onedit={clearFeedback} onsaved={(channels)=>{
      if(serviceSettings){
        const accepted=JSON.parse(serviceBaseline) as ServiceSettings;
        serviceSettings.channels.forEach((c,i)=>{
          if(typeof channels[i].binary==='boolean'){
            c.binary=channels[i].binary as boolean;
            accepted.channels[i].binary=c.binary;
            // Metadata is accepted; editable service values remain untouched in
            // both their draft and baseline, including invalid intermediate levels.
          }
        });
        serviceBaseline=JSON.stringify(accepted);
      }
    }}/>{/if}
    {#if loaded && firmware}<DevicePreferences active={route === 'settings'} {busy} {firmware} feedback={$renderText(error)} {perform} onedit={clearFeedback}/>{/if}
    {#if loaded && firmware && pages.schedules}{@const Schedules=pages.schedules}<Schedules today={deviceClock?.weekday} nowMinute={deviceClock?.minute} ondraftview={value=>scheduleUnsaved=value} active={route === 'schedules'} {busy} {firmware} {perform} onedit={clearFeedback} />{/if}
  </main>
</AppShell>

<style>
  /* In-page feedback: a stale readback and errors. Routine success is not shown here any more. */
  .feedback { display:flex; flex-wrap:wrap; align-items:center; gap:4px 16px; color:var(--sr-muted); }
  .feedback:has(.connection-state,[role="alert"]) { padding:0 0 8px; }
  .connection-state { display:inline-flex; align-items:center; gap:8px; min-height:28px; padding:2px 10px; border:1px solid var(--sr-control-line); border-radius:var(--sr-radius); background:var(--sr-amber-bg); color:var(--sr-amber); font-size:12px; font-weight:650; letter-spacing:.2px; }
  .connection-state::before { content:""; width:6px; height:6px; background:currentColor; border-radius:50%; }
  .feedback p { margin:0; }
  .feedback [role="alert"] { flex-basis:100%; padding:14px 16px; border-radius:6px; margin:8px 0 20px; font-size:14px; }
  /* Brief activity note (fixed, in room the shell reserves; never interactive). */
  .activity-note { display:flex; align-items:center; gap:8px; width:max-content; max-width:100%; margin:0; padding:8px 14px; border:1px solid var(--sr-line); border-radius:var(--sr-radius); background:var(--sr-surface); color:var(--sr-ink); box-shadow:0 8px 20px #0004; font-size:13px; line-height:1.45; animation:note-fade 6s forwards; }
  .activity-note .tick { flex:none; width:5px; height:10px; margin:0 3px 3px 1px; border:solid var(--sr-active); border-width:0 2px 2px 0; transform:rotate(45deg); }
  @keyframes note-fade { 0%,80% { opacity:1; } 100% { opacity:0; } }
  @media (prefers-reduced-motion:reduce) { .activity-note { animation:none; } }
  @media(max-width:800px) { .activity-note { width:auto; margin:0 0 6px; box-shadow:0 6px 18px #0005; } }
  .help-connection { padding:12px 0; color:var(--sr-muted); font-size:14px; }
  .connection { padding:48px 0; max-width:520px; }
  .connection h1 { font-size:28px; letter-spacing:-.6px; }
  .connection p { font-size:14px; line-height:1.7; color:var(--sr-muted); margin-bottom:20px; }
  .connection-mark { font-size:48px; color:var(--sr-teal); margin-bottom:24px; }
  main:focus { outline:none; }
  .monitor-workspace { display:grid; grid-template-columns:minmax(0,1fr) 280px; gap:40px; align-items:start; margin-top:28px; }
  .overview-top { display:flex; justify-content:space-between; gap:16px; align-items:baseline; margin-bottom:12px; }
  .overview-top h2 { margin:0; font-size:18px; } .overview-top>span { font-size:13px; color:var(--sr-muted); }
  .overview-outputs :global(.channels) { grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 28px; margin:0; }
  .overview-outputs :global(.channels li) { display:grid; grid-template-columns:minmax(86px,1.3fr) minmax(28px,1fr) 88px; align-items:center; gap:12px; padding:22px 0; }
  .overview-outputs :global(.raw-meter) { margin:0; } .overview-outputs :global(.channels strong) { text-align:right; color:var(--sr-ink); font:500 23px var(--sr-mono); letter-spacing:-1px; }
  .overview-outputs small { font:400 11px var(--sr-font); letter-spacing:0; color:var(--sr-muted); }
  .overview-outputs :global(.meter-key) { font-size:12px; margin:12px 0 0; }
  /* Meter key left, unused-channel note right; they wrap onto two lines when narrow. */
  .output-footnotes { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0 24px; margin-top:12px; }
  .output-footnotes :global(.meter-key), .output-footnotes :global(.unused-channels) { margin:0; }
  .overview-links { display:flex; flex-wrap:wrap; gap:8px 24px; }
  .overview-links a { min-height:44px; display:flex; align-items:center; gap:12px; font-size:14px; font-weight:600; }
  .overview-details { margin-top:18px; padding-top:16px; border-top:1px solid var(--sr-line); }
  .overview-details :global(h2) { font-size:15px; }
  .overview-details :global(.facts) { grid-template-columns:1fr 1fr 1.7fr .7fr 1fr; gap:16px; }
  .overview-details :global(dd) { font-size:13px; font-weight:500; }
  .utc-offset { margin-left:8px; font-size:12px; font-weight:400; color:var(--sr-muted); white-space:nowrap; }
  @media(max-width:1200px) { .monitor-workspace { grid-template-columns:minmax(0,1fr) 250px; gap:24px; } .overview-outputs :global(.channels) { grid-template-columns:1fr; } }
  @media(max-width:800px) { .monitor-workspace { grid-template-columns:1fr; gap:24px; margin-top:20px; } .overview-outputs :global(.channels li) { padding:15px 0; } .overview-details :global(.facts) { grid-template-columns:1fr 1fr; } .overview-details :global(.facts > div:nth-child(3)) { grid-column:1/-1; } }
  .hostname-workspace { display:grid; grid-template-columns:minmax(0,560px) minmax(0,360px); gap:48px; align-items:start; margin-top:28px; }
  .hostname-workspace :global(form.hostname-form) { background:var(--sr-surface); padding:24px; border-radius:var(--sr-radius); margin:0; }
  .saved-hostname strong { display:block; font-size:26px; color:var(--sr-ink); overflow-wrap:anywhere; margin:8px 0 24px; }
  .hostname-workspace :global(.draft-bar) { background:transparent; position:static; border-top:1px solid var(--sr-line); margin:24px 0 0; padding-top:20px; }
  .hostname-guidance { padding:20px 24px; border-left:2px solid var(--sr-line); background:var(--sr-surface); border-radius:var(--sr-radius); }
  .hostname-guidance h2 { font-size:18px; } .hostname-guidance a { display:flex; align-items:center; min-height:44px; font-size:14px; }
  @media(max-width:800px) { .hostname-workspace { grid-template-columns:1fr; gap:24px; margin-top:20px; } .hostname-workspace :global(form.hostname-form) { padding:20px 16px; } }


  .overview-heading-actions{display:flex;align-items:center;gap:20px}
  .refresh-icon{display:none}
  /* Phones: the Overview title and its refresh share one row; refresh becomes an icon button (its text stays its name). */
  @media(max-width:800px){.overview-heading-actions .refresh-state{display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0}.refresh-icon{display:block}.refresh-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}
  .living-monitor{display:block}.living-monitor .overview-outputs{min-width:0}
  .reconnect-notice{font-size:12px;line-height:1.5;color:var(--sr-muted);margin:8px 0 16px;max-width:95ch}
  .configuration-recovery{border-left:2px solid var(--sr-accent);padding:10px 14px;background:var(--sr-surface);font-size:13px;margin-bottom:12px}.configuration-recovery p{font-size:12px;margin:6px 0}.configuration-recovery a{display:inline-flex;align-items:center;min-height:44px}
  .label-status{display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--sr-muted);margin-bottom:8px}.label-status p{margin:0}
</style>
