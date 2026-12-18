<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {onMount,untrack} from 'svelte';
 import {t,renderText} from '../i18n';
 import type {DeviceState} from '../api';
 import {previewStatus,clockText,parseClock,secondsLeft,minutesLeft,clampMinute} from '../preview';
 import ActionButton from './ActionButton.svelte';
 import StateBadge from './StateBadge.svelte';
 // The time is a local draft until the user starts the preview. While a preview runs, a new
 // time is sent once the user stops moving (latest wins, one request at a time).
 let {snapshot,readAt,stale,busy,ended,command,refresh}:{snapshot:DeviceState;readAt:number;stale:boolean;busy:boolean;ended:boolean;command:(value:{timewarp?:number;timewarp_at?:number})=>Promise<void>;refresh:()=>void}=$props();
 const status=$derived(previewStatus(snapshot));
 const fromDevice=()=>{const m=/T(\d\d):(\d\d)/.exec(snapshot.localtime??'');return m?Number(m[1])*60+Number(m[2]):720;};
 let minute=$state(untrack(()=>status.kind==='preview'?status.minute!:fromDevice())),text=$state(clockText(untrack(()=>minute))),touched=$state(false),now=$state(performance.now());
 let timer:ReturnType<typeof setTimeout>|undefined,wanted=$state<number>();
 const valid=$derived(parseClock(text)!==undefined);
 // Follow the controller until the user chooses a time; a preview started elsewhere sets it too.
 $effect(()=>{if(status.kind==='preview'&&!touched&&!timer&&wanted===undefined){const m=status.minute!;untrack(()=>{minute=m;text=clockText(m);});}});
 $effect(()=>{if(status.kind==='none'&&!touched){const m=fromDevice();untrack(()=>{minute=m;text=clockText(m);});}});
 const left=$derived(status.kind==='preview'?secondsLeft(status.left!,now-readAt):0);
 onMount(()=>{const tick=setInterval(()=>now=performance.now(),5000);return()=>{clearInterval(tick);clearTimeout(timer);};});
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
</script>
<section class="preview" aria-labelledby="preview-title" aria-label={$t('preview.title')}>
 <div class="head"><div><h2 id="preview-title">{$t('preview.title')}</h2><p>{$t('preview.intro')}</p></div>
  <StateBadge tone={status.kind==='preview'?'active':status.kind==='unknown'?'error':'neutral'}>{#if status.kind==='preview'}{$t('preview.running',{v0:clockText(status.minute!)})} · {$t('preview.endsIn',{v0:minutesLeft(left)})}{:else if status.kind==='unknown'}{$t('preview.unknown')}{:else}{$t('preview.none')}{/if}</StateBadge></div>
 <div class="picker">
  <div class="slide"><input type="range" min="0" max="1439" step="1" value={minute} aria-label={$t('preview.timeSlider')} aria-valuetext={clockText(minute)} oninput={e=>choose(e.currentTarget.valueAsNumber)} />
   <div class="axis" aria-hidden="true"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div></div>
  <div class="exact">
   <ActionButton secondary label={$t('preview.earlier15')} onclick={()=>choose(minute-15,true)}>−15</ActionButton>
   <ActionButton secondary label={$t('preview.earlier1')} onclick={()=>choose(minute-1,true)}>−1</ActionButton>
   <input type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label={$t('preview.timeText')} aria-invalid={!valid} bind:value={text} onblur={commitText} onkeydown={keyText} />
   <ActionButton secondary label={$t('preview.later1')} onclick={()=>choose(minute+1,true)}>+1</ActionButton>
   <ActionButton secondary label={$t('preview.later15')} onclick={()=>choose(minute+15,true)}>+15</ActionButton>
  </div>
  {#if !valid}<p class="error" role="alert">{$t('preview.timeInvalid')}</p>{/if}
 </div>
 <div class="actions">
  {#if status.kind==='preview'}
   <ActionButton disabled={busy||stale} onclick={()=>command({timewarp_at:status.minute!})}>{$t('preview.extend')}</ActionButton>
   <ActionButton secondary disabled={busy} onclick={()=>command({timewarp:0})}>{$t('preview.end')}</ActionButton>
  {:else}
   <ActionButton disabled={busy||!valid||stale} onclick={start}>{$t('preview.start')}</ActionButton>
  {/if}
  <ActionButton secondary disabled={busy} onclick={refresh}>{$t('preview.refresh')}</ActionButton>
 </div>
 <p class="note">{status.kind==='preview'?$t('preview.liveNote'):$t('preview.localOnly')}</p>
 {#if ended&&status.kind==='none'}<p class="notice" role="status">{$t('preview.ended')}</p>{/if}
 {#if status.kind==='timelapse'}<p class="notice">{$t('preview.timelapseRunning')}</p>{/if}
 {#if snapshot.service_mode>0}<p class="notice">{$t('preview.serviceActive')}</p>{/if}
 {#if stale&&status.kind==='preview'}<p class="notice">{$t('preview.stale')}</p>{/if}
</section>
<style>
 .preview{border-left:2px solid var(--sr-accent);background:var(--sr-surface);padding:16px 20px;margin:16px 0}
 .head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}.head h2{font-size:20px;margin:0 0 8px}.head p{margin:0;max-width:70ch}
 p{font-size:13px;line-height:1.6;color:var(--sr-muted);margin:8px 0}
 .picker{margin:16px 0 8px;display:grid;gap:12px}
 input[type=range]{width:100%;min-height:44px;accent-color:var(--sr-accent);margin:0}
 .axis{display:flex;justify-content:space-between;font:12px/1.4 var(--sr-mono);color:var(--sr-muted)}
 .exact{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.exact :global(button){min-width:52px;padding:8px 10px}
 input[type=text]{width:96px;min-height:44px;text-align:center;font:600 20px var(--sr-mono);color:var(--sr-ink);background:var(--sr-input);border:1px solid var(--sr-control-line);border-radius:var(--sr-radius)}
 input[aria-invalid=true]{border-color:var(--sr-error)}
 .actions{display:flex;gap:12px;flex-wrap:wrap;margin:8px 0}
 .notice{border-left:2px solid var(--sr-accent);padding:6px 12px;color:var(--sr-ink)}.error{color:var(--sr-error)}
 @media(max-width:800px){.preview{padding:16px}.actions :global(button){flex:1 1 140px}}
</style>
