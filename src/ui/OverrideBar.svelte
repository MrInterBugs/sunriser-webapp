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
 import {t} from '../i18n';
 import type {DeviceState} from '../api';
 import {previewStatus,clockText,secondsLeft,minutesLeft,PREVIEW_SECONDS} from '../preview';
 import ActionButton from './ActionButton.svelte';
 // One slim bar while the controller reports something that overrides the normal schedule on the
 // LEDs: a time preview, a time-lapse or service mode. It is a controller-side state, so it shows
 // on every page except the one that already holds its controls. Under the header on wide
 // screens, above the bottom navigation on phones (AppShell reserves its height).
 let {snapshot,readAt,busy,route,onend}:{snapshot:DeviceState;readAt:number;busy:boolean;route:string;onend:()=>void}=$props();
 const status=$derived(previewStatus(snapshot));
 let now=$state(performance.now());
 onMount(()=>{const tick=setInterval(()=>now=performance.now(),1000);return()=>clearInterval(tick);});
 $effect(()=>{snapshot;readAt;untrack(()=>now=performance.now());});
 const left=$derived(status.kind==='preview'?secondsLeft(status.left!,now-readAt):0);
 const mmss=(s:number)=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
 const service=$derived((snapshot.service_mode??0)>0);
 const kind=$derived(status.kind==='preview'&&route!=='lighting-tools'?'preview':status.kind==='timelapse'&&route!=='lighting-tools'?'timelapse':service&&route!=='service'?'service':undefined);
</script>
{#if kind}
 <section class="override" aria-label={kind==='preview'?$t('preview.bannerLabel'):$t('override.label')}>
  <span class="pulse" aria-hidden="true"></span>
  {#if kind==='preview'}
   <p><strong>{$t('preview.title')}</strong><span class="detail">{$t('override.previewShows')} <b>{clockText(status.minute!)}</b></span><span class="left" aria-hidden="true">{$t('override.left',{v0:mmss(left)})}</span><span class="visually-hidden">{$t('preview.endsIn',{v0:minutesLeft(left)})}</span></p>
   <div class="actions"><a href="#lighting-tools">{$t('preview.bannerOpen')}</a><ActionButton secondary disabled={busy} onclick={onend}>{$t('preview.end')}</ActionButton></div>
   <i class="progress" style:width={`${Math.min(100,left/PREVIEW_SECONDS*100)}%`} aria-hidden="true"></i>
  {:else if kind==='timelapse'}
   <p><strong>{$t('override.timelapse')}</strong><span class="detail">{$t('override.timelapseDetail')}</span></p>
   <div class="actions"><a href="#lighting-tools">{$t('lightingtools.lightingTools_601b5')}</a></div>
  {:else}
   <p><strong>{$t('override.service')}</strong><span class="detail">{$t('override.serviceDetail')}</span></p>
   <div class="actions"><a href="#service">{$t('override.serviceOpen')}</a></div>
  {/if}
 </section>
{/if}
<style>
 .override{position:relative;display:flex;align-items:center;gap:12px;min-height:48px;padding:2px clamp(20px,3vw,48px);background:color-mix(in srgb,var(--sr-accent) 13%,var(--sr-surface));border-bottom:1px solid color-mix(in srgb,var(--sr-accent) 40%,var(--sr-line));color:var(--sr-ink);overflow:hidden}
 .pulse{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sr-accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--sr-accent) 25%,transparent)}
 p{display:flex;align-items:baseline;gap:4px 12px;flex-wrap:wrap;min-width:0;flex:1;margin:0;font-size:13px}
 strong{font-weight:700}.detail{color:var(--sr-muted)}b{font:600 14px var(--sr-mono);color:var(--sr-ink)}
 .left{font:500 12px var(--sr-mono);font-variant-numeric:tabular-nums;color:var(--sr-muted)}
 .actions{display:flex;align-items:center;gap:8px;flex:none}
 .actions a{display:inline-flex;align-items:center;min-height:44px;padding:0 8px;font-size:13px;font-weight:600}
 .actions :global(button){min-height:36px;padding:6px 14px;font-size:13px}
 .progress{position:absolute;left:0;bottom:0;height:2px;background:var(--sr-accent)}
 @media(max-width:800px){
  .override{margin:0 8px 6px;padding:4px 6px 4px 12px;border:1px solid color-mix(in srgb,var(--sr-accent) 50%,var(--sr-line));border-radius:var(--sr-radius);background:color-mix(in srgb,var(--sr-accent) 12%,var(--sr-canvas));box-shadow:0 6px 18px #0005}
  p{display:grid;grid-template-columns:auto auto;justify-content:start;gap:0 10px;font-size:12px}p strong{grid-column:1/-1}.detail,.left{font-size:12px}
  .actions a{display:none}.actions :global(button){min-height:44px}
  .override:not(:has(button)) .actions a{display:inline-flex}
 }
</style>
