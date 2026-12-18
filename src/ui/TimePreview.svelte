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
 import {onMount,untrack} from 'svelte';
 import {t,language} from '../i18n';
 import type {DeviceState} from '../api';
 import {previewStatus,clockText,parseClock,secondsLeft,minutesLeft,clampMinute,PREVIEW_SECONDS} from '../preview';
 import {levelAt,type ScheduleBook} from '../schedules';
 import {savedChannels,channelLabel,channelColor} from '../channels';
 import {weekCurve,weekLevel,WEEK_DAYS,DAY} from '../weekcurve';
 import ActionButton from './ActionButton.svelte';
 // The time is a local draft until the user starts the preview. While a preview runs, a new
 // time is sent once the user stops moving (latest wins, one request at a time).
 // The timeline draws the saved plan of every daily or weekly channel (weekly: today's programme)
 // as a lane in the channel colour; the playhead is the chosen time. A dashed playhead is only
 // this page's choice; a solid one is what the controller reports the LEDs show.
 let {snapshot,readAt,stale,busy,ended,command,refresh,book,bookPhase='idle',nowMinute}:{snapshot:DeviceState;readAt:number;stale:boolean;busy:boolean;ended:boolean;command:(value:{timewarp?:number;timewarp_at?:number})=>Promise<void>;refresh:()=>void;book?:ScheduleBook;bookPhase?:'idle'|'loading'|'ready'|'error';nowMinute?:number}=$props();
 const status=$derived(previewStatus(snapshot));
 const live=$derived(status.kind==='preview');
 const fromDevice=()=>{const m=/T(\d\d):(\d\d)/.exec(snapshot.localtime??'');return m?Number(m[1])*60+Number(m[2]):720;};
 let minute=$state(untrack(()=>status.kind==='preview'?status.minute!:fromDevice())),text=$state(clockText(untrack(()=>minute))),touched=$state(false),now=$state(performance.now());
 let timer:ReturnType<typeof setTimeout>|undefined,wanted=$state<number>();
 const valid=$derived(parseClock(text)!==undefined);
 // Follow the controller until the user chooses a time; a preview started elsewhere sets it too.
 $effect(()=>{if(status.kind==='preview'&&!touched&&!timer&&wanted===undefined){const m=status.minute!;untrack(()=>{minute=m;text=clockText(m);});}});
 $effect(()=>{if(status.kind==='none'&&!touched){const m=fromDevice();untrack(()=>{minute=m;text=clockText(m);});}});
 const left=$derived(live?secondsLeft(status.left!,now-readAt):0);
 onMount(()=>{const tick=setInterval(()=>now=performance.now(),1000);return()=>{clearInterval(tick);clearTimeout(timer);};});
 $effect(()=>{snapshot;readAt;untrack(()=>now=performance.now());});
 function choose(next:number,immediate=false){
  touched=true;minute=clampMinute(next);text=clockText(minute);queue(immediate);
 }
 function commitText(){const m=parseClock(text);if(m===undefined)return;minute=m;text=clockText(m);touched=true;queue(true);}
 function queue(immediate:boolean){
  clearTimeout(timer);timer=undefined;
  if(status.kind!=='preview')return;
  timer=setTimeout(()=>{timer=undefined;wanted=minute;},immediate?0:400);
 }
 $effect(()=>{
  if(wanted===undefined)return;
  if(status.kind!=='preview'){wanted=undefined;return;}
  if(busy)return;
  const m=wanted;wanted=undefined;void command({timewarp_at:m});
 });
 const start=()=>{if(valid){commitText();void command({timewarp_at:parseClock(text)!});}};
 const keyText=(e:KeyboardEvent)=>{if(e.key==='Enter'){e.preventDefault();commitText();}};
 // Today's weekday slot (Monday first) from the controller's own date.
 const slot=$derived.by(()=>{const local=snapshot.time+(snapshot.utc_offset??0)*60;return WEEK_DAYS.indexOf(new Date(local*1000).getUTCDay() as typeof WEEK_DAYS[number]);});
 const lanes=$derived.by(()=>{
  if(!book)return [];
  return book.channels.map((ch,i)=>({n:i+1,ch})).filter(({ch})=>ch.manager===1||ch.manager===2).map(({n,ch})=>{
   const label=channelLabel($savedChannels[n-1],$language)||$t('preview.channel',{v0:n}),color=channelColor($savedChannels[n-1])??'var(--sr-accent)';
   const curve=ch.manager===2?weekCurve(ch.week,book!.programs):undefined;
   const level=curve?(m:number)=>weekLevel(curve,slot*DAY+m):(m:number)=>levelAt(ch.points,m);
   return {n,label,color,level,weekly:ch.manager===2,empty:!!curve&&!curve.days[slot]?.program};
  });
 });
 const STEPS=144;
 // One gradient per lane (no seams between steps); ids are unique per instance.
 const uid=`preview-${instances++}`;
 const pct=(m:number)=>`${m/1440*100}%`;
 const mmss=(s:number)=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
 const RING=2*Math.PI*20;
 const sending=$derived(live&&minute!==status.minute);
 const laneNote=$derived(bookPhase==='error'?$t('preview.lanesUnavailable'):book&&!lanes.length?$t('preview.noLanes'):!book?$t('preview.lanesLoading'):'');
</script>
<section class="preview" class:live aria-labelledby="preview-title" aria-label={$t('preview.title')}>
 <div class="top">
  <div><p class="eyebrow">{$t('preview.eyebrow')}</p><h2 id="preview-title">{$t('preview.title')}</h2></div>
  {#if live}
   <div class="state live-state">
    <span class="ring" aria-hidden="true"><svg width="48" height="48" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" class="ring-track"/><circle cx="24" cy="24" r="20" class="arc" stroke-dasharray={RING} stroke-dashoffset={RING*(1-Math.min(1,left/PREVIEW_SECONDS))}/></svg><b>{mmss(left)}</b></span>
    <div><strong>{$t('preview.running',{v0:clockText(status.minute!)})}</strong><span>{$t('preview.endsIn',{v0:minutesLeft(left)})} · {$t('preview.selfEnding')}</span></div>
   </div>
  {:else if status.kind==='unknown'}
   <div class="state error-state"><strong>{$t('preview.unknown')}</strong></div>
  {:else}
   <div class="state local-state"><strong>{$t('preview.none')}</strong><span>{$t('preview.followsSchedule')}</span></div>
  {/if}
 </div>
 <div class="stage">
  <div class="clock">
   <ActionButton secondary label={$t('preview.earlier15')} onclick={()=>choose(minute-15,true)}>−15</ActionButton>
   <ActionButton secondary label={$t('preview.earlier1')} onclick={()=>choose(minute-1,true)}>−1</ActionButton>
   <input type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label={$t('preview.timeText')} aria-invalid={!valid} bind:value={text} onblur={commitText} onkeydown={keyText} />
   <ActionButton secondary label={$t('preview.later1')} onclick={()=>choose(minute+1,true)}>+1</ActionButton>
   <ActionButton secondary label={$t('preview.later15')} onclick={()=>choose(minute+15,true)}>+15</ActionButton>
  </div>
  {#if !valid}<p class="error" role="alert">{$t('preview.timeInvalid')}</p>{/if}
  <p class="caption">{sending?$t('preview.sending',{v0:clockText(minute)}):live?$t('preview.liveNote'):$t('preview.localOnly')}</p>
 </div>
 <div class="timeline" class:single={!lanes.length}>
  {#if lanes.length}<ul class="names" aria-hidden="true">{#each lanes as lane (lane.n)}<li><i style:background={lane.color}></i><span>{lane.label}</span>{#if lane.weekly}<small>{lane.empty?$t('preview.laneNoProgram'):$t('preview.laneToday')}</small>{/if}</li>{/each}</ul>{/if}
  <div class="track">
   {#each lanes as lane (lane.n)}<div class="lane"><span class="lane-name" aria-hidden="true"><i style:background={lane.color}></i>{lane.label}{#if lane.weekly}<span class="when">· {lane.empty?$t('preview.laneNoProgram'):$t('preview.laneToday')}</span>{/if}</span><svg viewBox="0 0 {STEPS} 1" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="{uid}-{lane.n}">{#each Array.from({length:STEPS},(_,i)=>i) as i}<stop offset={(i+.5)/STEPS} stop-color={lane.color} stop-opacity={0.07+lane.level((i+.5)*10)/100*0.93}/>{/each}</linearGradient></defs><rect x="0" y="0" width={STEPS} height="1" fill="url(#{uid}-{lane.n})"/></svg></div>{:else}<div class="lane blank" aria-hidden="true"></div>{/each}
   {#if nowMinute!==undefined}<span class="now" class:quiet={Math.abs(nowMinute-minute)<45||(live&&Math.abs(nowMinute-status.minute!)<45)} style:left={pct(nowMinute)} aria-hidden="true"><small>{$t('preview.now')}</small></span>{/if}
   {#if sending}<span class="led" style:left={pct(status.minute!)} aria-hidden="true"></span>{/if}
   <span class="playhead" class:solid={live&&!sending} style:left={pct(minute)} aria-hidden="true"><small>{clockText(minute)}</small></span>
   <input class="scrub" type="range" min="0" max="1439" step="1" value={minute} aria-label={$t('preview.timeSlider')} aria-valuetext={clockText(minute)} oninput={e=>choose(e.currentTarget.valueAsNumber)} />
  </div>
  <div class="axis" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
 </div>
 {#if laneNote}<p class="lane-note">{laneNote}</p>{/if}
 {#if lanes.length}<div class="levels"><p class="levels-title">{$t('preview.levels',{v0:clockText(minute)})}</p><ul>{#each lanes as lane (lane.n)}{@const v=Math.round(lane.level(minute))}<li><i style:background={lane.color} aria-hidden="true"></i><span>{lane.label}</span><b class="bar" aria-hidden="true"><b style:width={`${v}%`} style:background={lane.color}></b></b><strong>{v}%</strong></li>{/each}</ul></div>{/if}
 <div class="actions">
  {#if live}
   <ActionButton disabled={busy||stale} onclick={()=>command({timewarp_at:status.minute!})}>{$t('preview.extend')}</ActionButton>
   <ActionButton secondary disabled={busy} onclick={()=>command({timewarp:0})}>{$t('preview.end')}</ActionButton>
  {:else}
   <ActionButton disabled={busy||!valid||stale} onclick={start}>{valid?$t('preview.startAt',{v0:clockText(parseClock(text)!)}):$t('preview.start')}</ActionButton>
   <span class="hint">{$t('preview.hint')}</span>
  {/if}
  <button type="button" class="link" disabled={busy} onclick={refresh}>{$t('preview.refresh')}</button>
 </div>
 {#if ended&&status.kind==='none'}<p class="notice" role="status">{$t('preview.ended')}</p>{/if}
 {#if status.kind==='timelapse'}<p class="notice">{$t('preview.timelapseRunning')}</p>{/if}
 {#if snapshot.service_mode>0}<p class="notice">{$t('preview.serviceActive')}</p>{/if}
 {#if stale&&live}<p class="notice">{$t('preview.stale')}</p>{/if}
 <details class="about"><summary>{$t('preview.about')}</summary><p>{$t('preview.intro')}</p></details>
</section>
<style>
 .preview{position:relative;margin:16px 0 24px;padding:20px 24px 8px;background:var(--sr-surface);border:1px solid var(--sr-line);border-radius:var(--sr-radius);color:var(--sr-ink)}
 .preview.live{border-color:color-mix(in srgb,var(--sr-accent) 55%,var(--sr-line))}
 .top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
 .eyebrow{margin:0 0 2px;font-size:10px;font-weight:650;letter-spacing:.14em;text-transform:uppercase;color:var(--sr-muted)}
 h2{margin:0;font-size:20px;letter-spacing:-.3px}
 .state{display:flex;align-items:center;gap:12px}.state div{display:grid;gap:2px}.state strong{font-size:13px}.state span{font-size:12px;color:var(--sr-muted)}
 .local-state{display:grid;gap:2px;padding:6px 12px;border:1px dashed var(--sr-control-line);border-radius:var(--sr-radius);text-align:right}
 .error-state{padding:6px 12px;border:1px solid var(--sr-error);border-radius:var(--sr-radius);color:var(--sr-error)}
 .ring{position:relative;display:grid;place-items:center;width:48px;height:48px;flex:none}.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
 .ring b{font:600 11px var(--sr-mono);font-variant-numeric:tabular-nums}
 .ring-track{fill:none;stroke:var(--sr-line);stroke-width:3}.arc{fill:none;stroke:var(--sr-accent);stroke-width:3;stroke-linecap:round}
 .stage{display:flex;flex-direction:column;align-items:center;gap:6px;margin:12px 0 4px}
 .clock{display:flex;align-items:center;gap:8px}
 .clock :global(button){min-width:52px;padding:8px 10px;font-family:var(--sr-mono);font-size:13px}
 .clock input{width:172px;min-height:64px;padding:0;text-align:center;font:600 48px/1 var(--sr-mono);font-variant-numeric:tabular-nums;letter-spacing:-2px;color:var(--sr-ink);background:var(--sr-input);border:1px solid var(--sr-control-line);border-radius:var(--sr-radius)}
 .clock input:hover{border-color:var(--sr-ink)}
 .live .clock input{color:var(--sr-accent)}
 .clock input[aria-invalid=true]{border-color:var(--sr-error)}
 .caption{margin:0;font-size:12px;color:var(--sr-muted);text-align:center}
 .error{margin:0;font-size:13px;color:var(--sr-error)}
 .timeline{display:grid;grid-template-columns:minmax(120px,190px) minmax(0,1fr);column-gap:16px;margin:26px 0 4px}
 .timeline.single{grid-template-columns:minmax(0,1fr)}
 .names{grid-row:1;list-style:none;margin:0;padding:0;display:grid;gap:4px;align-content:start}
 .names li{display:flex;align-items:center;gap:6px;height:14px;min-width:0;font-size:11px;font-weight:600;color:var(--sr-ink);white-space:nowrap}
 .names span{overflow:hidden;text-overflow:ellipsis}.names small{flex:none;font-size:10px;font-weight:500;color:var(--sr-muted)}
 i{flex:none;display:inline-block;width:7px;height:7px;border-radius:50%}
 .track{position:relative;grid-row:1;display:grid;gap:4px;align-content:start}
 .single .track{grid-column:1}
 .lane{position:relative;height:14px}.lane svg{display:block;width:100%;height:100%;border-radius:2px;background:var(--sr-input)}
 .lane.blank{height:34px;border-radius:2px;background:var(--sr-input)}
 .lane-name{display:none}.lane-name .when{margin-left:.35em;font-weight:500;color:var(--sr-muted)}
 .axis{grid-column:2;display:flex;justify-content:space-between;margin-top:10px;font:11px var(--sr-mono);color:var(--sr-muted)}
 .single .axis{grid-column:1}
 .now,.playhead,.led{position:absolute;top:-6px;bottom:-6px;width:0;pointer-events:none}
 .now{border-left:1px dotted var(--sr-muted)}.now small{position:absolute;top:-16px;left:0;transform:translateX(-50%);font:600 9px var(--sr-font);letter-spacing:.08em;text-transform:uppercase;color:var(--sr-muted)}.now.quiet small{display:none}
 .led{border-left:2px solid var(--sr-accent);opacity:.75}
 .playhead{z-index:2;border-left:2px dashed var(--sr-ink)}
 .playhead small{position:absolute;top:-24px;left:0;transform:translateX(-50%);padding:1px 6px;border:1px dashed var(--sr-ink);border-radius:var(--sr-radius);background:var(--sr-surface);font:600 11px var(--sr-mono);white-space:nowrap}
 .playhead::after{content:'';position:absolute;bottom:-7px;left:-7px;width:12px;height:12px;border:2px solid var(--sr-ink);border-radius:50%;background:var(--sr-surface)}
 .playhead.solid{border-left:2px solid var(--sr-accent);filter:drop-shadow(0 0 5px color-mix(in srgb,var(--sr-accent) 65%,transparent))}
 .playhead.solid small{border:1px solid var(--sr-accent);background:var(--sr-accent);color:var(--sr-action-ink)}
 .playhead.solid::after{border:0;background:var(--sr-accent)}
 .scrub{position:absolute;inset:-8px 0;width:100%;height:calc(100% + 16px);margin:0;opacity:0;cursor:ew-resize;z-index:3}
 .track:has(.scrub:focus-visible){outline:3px solid var(--sr-focus);outline-offset:10px;border-radius:2px}
 .lane-note{margin:8px 0 0;font-size:12px;color:var(--sr-muted)}
 .levels{margin:16px 0 0;padding-top:12px;border-top:1px solid var(--sr-line)}
 .levels-title{margin:0 0 8px;font-size:11px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:var(--sr-muted)}
 .levels ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px 28px}
 .levels li{display:grid;grid-template-columns:8px minmax(0,1fr) 64px 40px;align-items:center;gap:8px;font-size:12px}
 .levels li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--sr-muted)}
 .bar{display:block;height:4px;border-radius:2px;background:var(--sr-line);overflow:hidden}.bar b{display:block;height:100%}
 .levels strong{font:600 12px var(--sr-mono);text-align:right}
 .actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px}
 .hint{font-size:12px;color:var(--sr-muted)}
 .link{min-height:44px;margin-left:auto;padding:0 4px;border:0;background:transparent;color:var(--sr-muted);font:600 13px var(--sr-font);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
 .link:hover:not(:disabled){background:transparent;color:var(--sr-ink)}
 .notice{margin:12px 0 0;padding:6px 12px;border-left:2px solid var(--sr-accent);font-size:13px;line-height:1.6;color:var(--sr-ink)}
 .about{margin-top:8px}.about summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:13px;color:var(--sr-muted)}.about p{margin:0 0 12px;max-width:75ch;font-size:13px;line-height:1.6;color:var(--sr-muted)}
 @media(max-width:800px){
  .preview{padding:16px 16px 4px;margin:12px 0 20px}.top{flex-direction:column;gap:10px}.local-state{text-align:left}
  .clock{gap:4px}.clock :global(button){min-width:44px;padding:8px 4px;font-size:12px}.clock input{width:124px;min-height:56px;font-size:38px;letter-spacing:-1.5px}
  .timeline,.timeline.single{grid-template-columns:minmax(0,1fr);margin-top:28px}
  .names{display:none}.track{grid-column:1;gap:6px}.axis{grid-column:1}
  .lane{height:auto;display:grid;gap:2px}.lane svg{height:10px}
  .lane-name{display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;font-size:11px;font-weight:600;line-height:14px;white-space:nowrap;text-overflow:ellipsis}
  .levels ul{grid-template-columns:1fr 1fr;gap:6px 16px}.levels li{grid-template-columns:8px minmax(0,1fr) 36px}.levels .bar{display:none}
  .actions :global(button:not(.link)){flex:1 1 100%}.hint{width:100%}.link{margin:0 auto}
 }
 /* Very small phones: the time on its own row, the four steps below it, all inside the card. */
 @media(max-width:380px){.clock{flex-wrap:wrap;justify-content:center}.clock input{order:-1;flex:1 0 100%;width:100%}.clock :global(button){flex:1 1 0;min-width:0}}
</style>
