<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 // Where a reading sits against its stored limits (all in tenths of a degree). Decorative only:
 // the reading and its range state are always given as text next to it.
 let {value,min,max,width=36,height=4,wide=false}:{value:number;min?:number;max?:number;width?:number;height?:number;wide?:boolean}=$props();
 const lo=$derived(Math.min(value,min??value,max??value)-20),hi=$derived(Math.max(value,min??value,max??value)+20);
 const pos=(v:number)=>((v-lo)/(hi-lo))*100;
 const out=$derived((min!==undefined&&value<min)||(max!==undefined&&value>max));
</script>
<span class="gauge" class:wide class:out style:width={wide?'100%':`${width}px`} style:height={`${height}px`} aria-hidden="true">
 {#if min!==undefined||max!==undefined}<i class="band" style:left={`${pos(min??lo)}%`} style:right={`${100-pos(max??hi)}%`}></i>{/if}
 <b style:left={`${pos(value)}%`}></b>
</span>
<style>
 .gauge{position:relative;display:inline-block;flex:none;border-radius:2px;background:color-mix(in srgb,var(--sr-muted) 24%,transparent);vertical-align:middle}
 .band{position:absolute;top:0;bottom:0;border-radius:2px;background:color-mix(in srgb,var(--sr-active) 72%,transparent)}
 b{position:absolute;top:50%;width:3px;height:calc(100% + 6px);transform:translate(-50%,-50%);border-radius:1px;background:var(--sr-ink);box-shadow:0 0 0 1.5px var(--sr-surface)}
 .out b{background:var(--sr-error)}
 .wide b{width:4px;height:calc(100% + 8px)}
</style>
