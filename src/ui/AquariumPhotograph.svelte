<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,renderText,source as message} from '../i18n';
  import {flushSync,onMount,tick,untrack} from 'svelte';
  import {theme,type Theme} from '../theme';
  // ready: no controller request is running and the Overview's own reads are done.
  // stale: the controller stopped answering; automatic attempts wait until it returns.
  let {ready,stale=false}:{ready:boolean;stale?:boolean}=$props();
  const hidden=typeof location!=='undefined'&&new URLSearchParams(location.search).get('imagery')==='off';
  // Automatic retries after a failed attempt; afterwards only the button asks again.
  const delays=[1000,3000,8000],nothing='data:,';
  let mounted=$state(false),due=$state(!hidden),source=$state(false),decoded=$state(false),failures=$state(0),manual=$state(false),webp=$state(false),variant=$state<'mobile'|'desktop'|'retina'>('desktop');
  let image=$state<HTMLImageElement>(),frame=$state<HTMLElement>(),button=$state<HTMLButtonElement>();
  let shown=$state<Theme>($theme),ticket=0,undecodable=false,timer:ReturnType<typeof setTimeout>|undefined;
  const failed=$derived(failures>delays.length),idle=$derived(ready&&(manual||!stale));
  // One photograph per colour theme; only the selected theme's variant is requested.
  const photographs:Record<Theme,Record<'mobile'|'desktop'|'retina',readonly [string,string,number,number]>>={aquascape:{desktop:['p/aquascape-c-1600-f4d1fb0c.avif','p/aquascape-c-1600-871dc1eb.webp',1600,236],retina:['p/aquascape-c-3040-2da30d41.avif','p/aquascape-c-3040-b140f4b1.webp',3040,448],mobile:['p/aquascape-c-800-f7c9cf14.avif','p/aquascape-c-800-833afa56.webp',800,302]},reef:{desktop:['p/reef-1600-2db76c21.avif','p/reef-1600-29d9970e.webp',1600,236],retina:['p/reef-3040-73174618.avif','p/reef-3040-2d41614f.webp',3040,448],mobile:['p/reef-800-656a70a5.avif','p/reef-800-6c500e00.webp',800,302]},planted:{desktop:['p/planted-1600-bd305472.avif','p/planted-1600-d4548467.webp',1600,236],retina:['p/planted-3040-a6d116ee.avif','p/planted-3040-85bd60f9.webp',3040,448],mobile:['p/planted-800-3bc60c0f.avif','p/planted-800-c5a7128e.webp',800,302]},sun:{desktop:['p/sun-1600-d2db4173.avif','p/sun-1600-2abd411a.webp',1600,236],retina:['p/sun-3040-7d214e33.avif','p/sun-3040-b9f0875a.webp',3040,448],mobile:['p/sun-800-acaee076.avif','p/sun-800-10c5fa5f.webp',800,302]}};
  const captions={aquascape:message("aquariumphotograph.referenceAquascapeIndependentOfYourController_d65a3"),planted:message("aquariumphotograph.referenceAquascapeIndependentOfYourController_d65a3"),reef:message("aquariumphotograph.referenceReefAquarium"),sun:message("aquariumphotograph.referenceCichlidAquarium")};
  const credits={aquascape:message("aquariumphotograph.photoCreditCCBYSA30_e6493"),planted:message("aquariumphotograph.photoCreditCCBYSA30_e6493"),reef:message("aquariumphotograph.photoCredit4"),sun:message("aquariumphotograph.photoCreditCCBYSA30_e6493")};
  onMount(()=>{mounted=true;return()=>{mounted=false;cancel();}});
  function cancel(){ticket++;clearTimeout(timer);due=false;}
  // Settles when an image finishes or fails; capped like the controller hold so a stall cannot block.
  const settled=(img?:HTMLImageElement)=>!img||img.complete?Promise.resolve():new Promise<void>(resolve=>{img.addEventListener('load',()=>resolve(),{once:true});img.addEventListener('error',()=>resolve(),{once:true});setTimeout(resolve,15000);});
  // SR10 Wi-Fi admits one connection: a theme change waits for a photograph still downloading, then
  // replaces it through the same deferred, idle-only start. Only the latest choice is requested.
  $effect(()=>{if($theme!==shown)untrack(()=>void swap());});
  async function swap(){
    cancel();const mine=ticket;
    await settled(image);
    if(mine!==ticket||!mounted||$theme===shown&&source)return;
    shown=$theme;failures=0;manual=source=decoded=undecodable=false;due=true;
  }
  $effect(()=>{if(mounted&&due&&idle)void start();});
  async function start(){
    const mine=++ticket;
    if(document.readyState!=='complete')await new Promise<void>(resolve=>window.addEventListener('load',()=>resolve(),{once:true}));
    await document.fonts.ready;
    // The end of one controller read can start the next (header temperatures, saved labels). Let those
    // claim the connection, then check again and add the image in the same step: later requests
    // wait for an image that is already in the page (waitBeforeRequests in App).
    await tick();
    if(mine!==ticket||!mounted||!due||!idle)return;
    variant=innerWidth<=700?'mobile':devicePixelRatio>1?'retina':'desktop';
    // The browser reports a refused connection and unreadable data alike, so later attempts also change the format.
    webp=undecodable||failures>1;
    flushSync(()=>{due=false;source=true;});
  }
  // Results of a replaced image are ignored.
  function fail(img:HTMLImageElement){
    if(!mounted||img!==image)return;
    // Firefox can ask again some seconds later for a discarded image, outside the shared gate. Point it
    // at an empty local address, the AVIF source first so that no step selects the WebP file.
    img.previousElementSibling?.setAttribute('srcset',nothing);img.src=nothing;
    source=false;failures++;
    if(!failed&&$theme===shown)timer=setTimeout(()=>{due=true;},delays[failures-1]);
  }
  // Chromium and WebKit can report success for an unreadable frame and then paint nothing or solid
  // black. No photograph is black at all of these sixteen points.
  function blank(img:HTMLImageElement){
    const canvas=document.createElement('canvas');canvas.width=8;canvas.height=2;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context)return false;
    context.drawImage(img,0,0,8,2);return context.getImageData(0,0,8,2).data.every((value,i)=>i%4===3||!value);
  }
  async function loaded(event:Event){
    const img=event.currentTarget as HTMLImageElement;
    const readable=await img.decode().then(()=>!blank(img),()=>false);
    if(!readable){if(img===image)undecodable=true;fail(img);return;}
    if(!mounted||img!==image)return;
    // Keep keyboard focus here when the button that asked for the photograph goes away.
    if(document.activeElement===button)frame?.focus({preventScroll:true});
    decoded=true;failures=0;manual=false;
  }
  // One more attempt per press, through the same idle-only start.
  function again(){if(failed&&!due&&!source){manual=true;due=true;}}
</script>
{#if !hidden}<figure bind:this={frame} tabindex="-1" class="aquarium-window" class:photo-ready={decoded} aria-label={$t("aquariumphotograph.decorativeReferenceAquariumPhotograph_1c538")}>
 {#if source}<picture>{#if !webp}<source srcset={photographs[shown][variant][0]} type="image/avif"/>{/if}<img bind:this={image} src={photographs[shown][variant][1]} width={photographs[shown][variant][2]} height={photographs[shown][variant][3]} alt="" decoding="async" fetchpriority="low" onload={loaded} onerror={event=>fail(event.currentTarget as HTMLImageElement)}/></picture>{/if}
 {#if failed}<button bind:this={button} type="button" class="secondary" aria-disabled={due||source} onclick={again}>{$t(due||source?"aquariumphotograph.loading":"aquariumphotograph.loadAgain")}</button>{/if}
</figure>{/if}
<div class="photo-boundary"><span>{$renderText(captions[shown])} <span aria-live="polite">{failed&&!due&&!source?$t("aquariumphotograph.imageUnavailable_d7596"):''}</span></span><a href={shown==='aquascape'?'notices.html#photography':`notices.html#photography-${shown}`}>{$renderText(credits[shown])}</a></div>
<style>
.aquarium-window{position:relative;margin:0;height:200px;background:var(--lv-surface);overflow:hidden}.aquarium-window button{position:absolute;inset:0;margin:auto;width:max-content;height:max-content}.aquarium-window button[aria-disabled=true]{cursor:default;color:var(--lv-muted)}.aquarium-window img{display:block;width:100%;height:100%;object-fit:cover;object-position:center bottom}.aquarium-window picture{display:block;width:100%;height:100%}.photo-boundary{display:flex;justify-content:space-between;align-items:center;gap:14px;background:var(--lv-caption-bg);color:var(--lv-caption-ink);border:1px solid var(--lv-frame);border-top:0;padding:6px 24px;font-size:11px}.photo-boundary a{color:var(--lv-caption-ink);min-height:28px;display:flex;align-items:center;font-size:11px}.photo-boundary a:focus-visible{outline:3px solid var(--lv-accent);outline-offset:2px}@media(max-width:700px){.aquarium-window{height:132px}.photo-boundary{display:block;padding:7px 15px;font-size:11px}.photo-boundary a{font-size:11px;margin-top:3px}}@media(max-width:360px){.aquarium-window{height:120px}}
</style>
