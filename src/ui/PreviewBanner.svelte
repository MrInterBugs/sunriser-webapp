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
 import {previewStatus,clockText,secondsLeft,minutesLeft} from '../preview';
 import ActionButton from './ActionButton.svelte';
 // Shown on every page while the controller reports a time preview: the LEDs are not
 // following the normal schedule, which is a controller-side effect, not a page preview.
 let {snapshot,readAt,busy,route,onend}:{snapshot:DeviceState;readAt:number;busy:boolean;route:string;onend:()=>void}=$props();
 const status=$derived(previewStatus(snapshot));
 let now=$state(performance.now());
 onMount(()=>{const tick=setInterval(()=>now=performance.now(),5000);return()=>clearInterval(tick);});
 $effect(()=>{snapshot;readAt;untrack(()=>now=performance.now());});
</script>
{#if status.kind==='preview'}
 <div class="banner" role="status" aria-label={$t('preview.bannerLabel')}>
  <p>{$t('preview.banner',{v0:clockText(status.minute!),v1:minutesLeft(secondsLeft(status.left!,now-readAt))})}</p>
  <div>{#if route!=='lighting-tools'}<a href="#lighting-tools">{$t('preview.bannerOpen')}</a>{/if}<ActionButton secondary disabled={busy} onclick={onend}>{$t('preview.end')}</ActionButton></div>
 </div>
{/if}
<style>
 .banner{display:flex;gap:8px 16px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 12px;padding:8px 14px;border:1px solid var(--sr-control-line);border-left:3px solid var(--sr-accent);border-radius:var(--sr-radius);background:var(--sr-surface);color:var(--sr-ink)}
 p{margin:0;font-size:13px;font-weight:600}.banner div{display:flex;gap:12px;align-items:center}a{min-height:44px;display:inline-flex;align-items:center;font-size:14px}
 .banner :global(button){min-height:44px}
 @media(max-width:760px){.banner{padding:4px 12px;margin-bottom:8px}}
</style>
