<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t} from '../i18n';
 import type {DeviceState} from '../api';
 // v1.008: the controller itself reports `firmware_new`. This notice only informs; nothing is
 // downloaded or installed, and no update service is contacted by this page.
 let {snapshot,route}:{snapshot:DeviceState;route:string}=$props();
 // Hidden only for this page session; a reload shows it again while the controller still reports it.
 let hidden=$state(false);
</script>
{#if snapshot.firmware_new===true&&!hidden}
 <div class="notice" role="status" aria-label={$t('firmwarenotice.label')}>
  <p>{$t('firmwarenotice.text')}</p>
  <div>{#if route!=='recovery'}<a href="#recovery">{$t('firmwarenotice.open')}</a>{/if}<button type="button" onclick={()=>hidden=true}>{$t('firmwarenotice.hide')}</button></div>
 </div>
{/if}
<style>
 .notice{display:flex;gap:8px 16px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 12px;padding:8px 14px;border:1px solid var(--sr-control-line);border-left:3px solid var(--sr-accent);border-radius:var(--sr-radius);background:var(--sr-surface);color:var(--sr-ink)}
 p{margin:0;font-size:13px;font-weight:600}.notice div{display:flex;gap:4px 16px;align-items:center;flex-wrap:wrap}a,button{min-height:44px;display:inline-flex;align-items:center;font-size:14px}
 button{border:0;background:none;color:var(--sr-ink);text-decoration:underline;cursor:pointer;font:inherit;font-size:14px;padding:0 4px}
 @media(max-width:760px){.notice{padding:4px 12px;margin-bottom:8px}}
</style>
