<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {t,renderText,language,source} from '../i18n';
 import {catalogueLoaded,type Locale} from '../messages';
 import {theme,themes,setTheme} from '../theme';
  import {tick, type Snippet} from 'svelte';
  let {children,readouts,mobileReadouts,override,note,deviceAlert=false,route,busy=false,onlanguage}:{children:Snippet; readouts?:Snippet; mobileReadouts?:Snippet; override?:Snippet; note?:Snippet; deviceAlert?:boolean; route:string; busy?:boolean; onlanguage:(value:Locale)=>unknown}=$props();
  // Heights of the override bar, the activity note and the phone dock: sticky page bars sit below
  // the override bar on wide screens, and on phones the page reserves room for everything fixed at
  // the bottom, so neither ever covers a control.
  let overrideHeight=$state(0),noteHeight=$state(0),dockHeight=$state(0);
  $effect(()=>{document.documentElement.style.setProperty('--sr-chrome-bottom',`${dockHeight+(dockHeight?overrideHeight:0)+noteHeight}px`);});
  // Phones show the device pages as one scrolling row of tabs; keep the current one in view.
  let tabs=$state<HTMLElement>();
  // Fades with a chevron mark the edges that hide more tabs, so the row reads as scrollable.
  let moreLeft=$state(false),moreRight=$state(false);
  function edges(){if(!tabs)return;moreLeft=tabs.scrollLeft>2;moreRight=tabs.scrollLeft+tabs.clientWidth<tabs.scrollWidth-2;}
  // Re-measure when the row or any tab changes size (first layout, fonts, language).
  $effect(()=>{if(!tabs)return;const row=tabs,observer=new ResizeObserver(()=>{reveal();edges();});observer.observe(row);for(const tab of row.children)observer.observe(tab);return()=>observer.disconnect();});
  function reveal(){const current=tabs?.querySelector<HTMLElement>('[aria-current]');if(tabs&&current){const left=current.offsetLeft-tabs.offsetLeft,right=left+current.offsetWidth;if(left<tabs.scrollLeft||right>tabs.scrollLeft+tabs.clientWidth)tabs.scrollLeft=Math.max(0,left-40);}}
  $effect(()=>{route;reveal();edges();});
  let menuOpen=$state(false), deviceOpen=$state(false), themeOpen=$state(false);
  const themeLabels={aquascape:source('appshell.themeAquascape'),reef:source('appshell.themeReef'),planted:source('appshell.themePlanted'),sun:source('appshell.themeSun')};
  let opener:HTMLButtonElement|undefined;
  const lighting=[['index',source("app.overview_0efc2")],['channels',source("lightingdashboard.channels_18e03")],['service',source("lightingdashboard.service_329cb")],['schedules',source("schedules.schedules_26d9d")],['weather',source("weather.weather_284af")],['sensors',source("sensors.sensors_711bf")]];
  const device=[['settings',source("app.settings_c7f73")],['clock',source("help-content.clock_04f6b")],['network',source("help.network_53ebc")],['lighting-tools',source("lightingtools.lightingTools_601b5")],['diagnostics',source("diagnostics.diagnostics_3af22")],['recovery',source("help.recovery_ea924")],['help',source("appshell.help_c47ae")]];
  const administration=$derived(device.some(([id])=>id===route));
  function close(){ menuOpen=false; deviceOpen=false; themeOpen=false; }
  async function toggle(event:MouseEvent){
    opener=event.currentTarget as HTMLButtonElement;menuOpen=!menuOpen;
    if(menuOpen){
      await tick();
      if(!menuOpen)return;
      const links=Array.from(document.querySelectorAll<HTMLAnchorElement>('#main-navigation a')).filter(link=>link.getClientRects().length);
      (links.find(link=>link.getAttribute('aria-current')==='page')??links[0])?.focus();
    }
  }
  function escape(event:KeyboardEvent) { if(event.key==='Escape') {if(menuOpen){menuOpen=false;opener?.focus();} if(deviceOpen){deviceOpen=false;document.getElementById('device-menu-label')?.focus();} if(themeOpen){themeOpen=false;document.getElementById('theme-menu-label')?.focus();}} }
</script>
<svelte:window onkeydown={escape} onresize={()=>{if(window.innerWidth>800)menuOpen=false;edges();}}/>
{#snippet themeChoice()}<div class="theme-choice" role="group" aria-label={$t('appshell.colourTheme')}>{#each themes as id}<button type="button" aria-pressed={$theme===id} onclick={()=>setTheme(id)}><span class="swatch swatch-{id}" aria-hidden="true"></span>{$renderText(themeLabels[id])}</button>{/each}</div>{/snippet}
<div class="app-shell" style:--override-h={`${overrideHeight}px`} style:--note-h={`${noteHeight}px`} style:--dock-h={`${dockHeight}px`}>
  <a class="skip" href="#main-content" onclick={(e)=>{e.preventDefault();close();document.getElementById('main-content')?.focus();}}>{$t("appshell.skipToContent_0a447")}</a>
  <header class="app-header">
    <a class="wordmark" href="#index" aria-labelledby="brand-name brand-destination" onclick={close}>
      <svg width="40" height="40" viewBox="0 0 48 40" fill="none" aria-hidden="true"><path d="M8 23a16 16 0 0 1 32 0M3 25h42M10 31h28M18 37h12" stroke="var(--sr-accent)" stroke-width="1.7"/></svg>
      <span id="brand-name">SunRiser<small>{$t("appshell.aquariumLighting_fff93")}</small></span><span id="brand-destination" class="visually-hidden">{$t("appshell.sunriserOverview_ee5db")}</span>
    </a>
    <!-- Phones: the bottom bar's Menu opens navigation; the header shows the temperatures instead. -->
    <div class="header-readouts">{@render mobileReadouts?.()}</div>
    <nav id="main-navigation" aria-label={$t("appshell.mainNavigation_efd19")} class:open={menuOpen}><div class="readouts">{@render readouts?.()}</div><div class="language-choice" role="group" aria-label="Language / Sprache"><button type="button" lang="en" aria-label={$t('appshell.english')} aria-pressed={$language==='en'} disabled={busy&&!catalogueLoaded('en')} onclick={()=>onlanguage('en')}>EN</button><button type="button" lang="de" aria-label={$t('appshell.german')} aria-pressed={$language==='de'} disabled={busy&&!catalogueLoaded('de')} onclick={()=>onlanguage('de')}>DE</button></div><details class="theme-menu" bind:open={themeOpen}><summary id="theme-menu-label" aria-label={$t('appshell.colourThemeCurrent',{v0:$renderText(themeLabels[$theme])})}><span class="swatch swatch-{$theme}" aria-hidden="true"></span></summary>{@render themeChoice()}</details><div class="mobile-theme"><p class="group-label">{$t('appshell.colourTheme')}</p>{@render themeChoice()}</div>
      <div class="lighting-links"><p class="group-label">{$t("appshell.lighting_6153d")}</p>{#each lighting as [id,label]}<a href={`#${id}`} aria-current={route===id?'page':undefined} onclick={close}>{$renderText(label)}</a>{/each}</div>
      <details class="device-menu" bind:open={deviceOpen}>
        <summary id="device-menu-label" class:selected={administration}>{$t("appshell.device_a5a74")}{#if deviceAlert}<span class="alert-dot" aria-hidden="true"></span><span class="visually-hidden">({$t('firmwarenotice.label')})</span>{/if}</summary>
        <div class="device-links">{#each device as [id,label]}<a href={`#${id}`} aria-current={route===id?'page':undefined} onclick={close}>{$renderText(label)}{#if deviceAlert&&id==='recovery'}<span class="update-tag">{$t('firmwarenotice.tag')}</span>{/if}</a>{/each}<div class="device-theme"><p class="group-label">{$t('appshell.colourTheme')}</p>{@render themeChoice()}</div></div>
      </details>
      <div class="mobile-device"><p class="group-label">{$t("appshell.device_a5a74")}</p>{#each device as [id,label]}<a href={`#${id}`} aria-current={route===id?'page':undefined} onclick={close}>{$renderText(label)}{#if deviceAlert&&id==='recovery'}<span class="update-tag">{$t('firmwarenotice.tag')}</span>{/if}</a>{/each}</div>
    </nav>
  </header>
  <div class="override-slot" bind:clientHeight={overrideHeight}>{@render override?.()}</div>
  {#if administration}<div class="tabs-frame" class:more-left={moreLeft} class:more-right={moreRight}><span class="tab-edge left" aria-hidden="true"></span><nav class="device-tabs" aria-label={$t("appshell.deviceNavigation_87a9f")} inert={menuOpen} bind:this={tabs} onscroll={edges}>{#each device as [id,label]}<a href={`#${id}`} aria-current={route===id?'page':undefined}>{$renderText(label)}{#if deviceAlert&&id==='recovery'}<span class="alert-dot" aria-hidden="true"></span><span class="visually-hidden"> ({$t('firmwarenotice.label')})</span>{/if}</a>{/each}</nav><span class="tab-edge right" aria-hidden="true"></span></div>{/if}
  <div class="workspace" inert={menuOpen}>{@render children()}<footer>SunRiser <span>·</span> {$t("appshell.aquariumLightingController_0ee46")} <span>·</span> <a href="#help">{$t("appshell.help_c47ae")}</a> <span>·</span> <a href="notices.html#photography">{$t("appshell.imageCredits_ed24c")}</a></footer></div>
  <div class="note-slot" bind:clientHeight={noteHeight}>{@render note?.()}</div>
  <nav class="mobile-dock" aria-label={$t("appshell.everydayLighting_e88e7")} bind:clientHeight={dockHeight}>
    {#each [['index',source("app.overview_0efc2")],['channels',source("lightingdashboard.channels_18e03")],['schedules',source("schedules.schedules_26d9d")]] as [id,label]}<a href={`#${id}`} aria-current={route===id?'page':undefined} onclick={close}>{$renderText(label)}</a>{/each}
    <button aria-expanded={menuOpen} aria-controls="main-navigation" onclick={toggle}>{$t("appshell.menu_57f5f")}{#if deviceAlert}<span class="alert-dot" aria-hidden="true"></span><span class="visually-hidden">({$t('firmwarenotice.label')})</span>{/if}</button>
  </nav>
</div>
<style>
  .app-shell{min-height:100dvh;background:var(--sr-canvas);color:var(--sr-ink)}
  .app-header{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:36px;min-height:78px;padding:0 clamp(20px,3vw,48px);background:var(--sr-surface);border-bottom:1px solid var(--sr-line)}
  .wordmark{display:flex;gap:10px;align-items:center;color:var(--sr-ink);text-decoration:none;font-size:24px;font-weight:750;letter-spacing:-.8px;flex-shrink:0}
  .wordmark small{display:block;font-size:8px;letter-spacing:1.6px;text-transform:uppercase;font-weight:450;color:var(--sr-muted);margin-top:5px}
  nav{border:0;gap:0}#main-navigation,.lighting-links{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
  nav a{display:flex;min-width:0;overflow-wrap:anywhere;hyphens:auto;align-items:center;min-height:48px;padding:12px 16px;color:var(--sr-muted);text-decoration:none;font-size:14px;font-weight:600;border:0;border-radius:4px}
  nav a:hover{background:var(--sr-soft);color:var(--sr-ink)}
  .lighting-links a{min-height:78px;border-bottom:3px solid transparent;border-radius:0}
  nav a[aria-current]{color:var(--sr-accent);background:var(--sr-soft)}
  .lighting-links a[aria-current]{border-color:var(--sr-accent);background:transparent}
  .device-menu{position:relative;margin-left:16px}summary{cursor:pointer;min-height:44px;padding:10px 16px;border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);font-size:14px;list-style:none}summary::after{content:'⌄';margin-left:12px}summary.selected{color:var(--sr-accent)}
  .device-links{position:absolute;z-index:10;top:52px;right:0;min-width:190px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);box-shadow:0 12px 24px #0003}
  .device-tabs{flex-wrap:wrap;padding:8px clamp(20px,3vw,48px);gap:8px;background:var(--sr-surface);border-bottom:1px solid var(--sr-line)}
  .workspace{padding:14px clamp(20px,3vw,48px) 0;max-width:1600px;margin:auto;min-width:0}
  .language-choice{display:flex;align-items:center;gap:0;margin-left:8px;order:3;align-self:center}
  .language-choice button{position:relative;min-width:44px;min-height:44px;padding:10px 8px;border:0;border-radius:0;background:transparent;color:var(--sr-muted);font:600 12px/1.4 var(--sr-font);letter-spacing:.06em;transition:none}
  .language-choice button+button{margin-left:1px}
  .language-choice button+button::before{content:'';position:absolute;left:-1px;top:14px;height:16px;border-left:1px solid var(--sr-line)}
  .language-choice button[aria-pressed=true]{color:var(--sr-accent);box-shadow:inset 0 -2px var(--sr-accent)}
  .language-choice button:hover:not(:disabled){background:var(--sr-soft);color:var(--sr-ink)}
  .language-choice button[aria-pressed=true]:hover{color:var(--sr-accent)}
  /* Colour theme picker: a menu beside the language choice; inline in the phone menu. Swatches show each theme's canvas and accent. */
  .theme-menu{position:relative;order:4;margin-left:4px;align-self:center}.theme-menu summary{display:flex;align-items:center;gap:0;padding:10px 12px}.theme-menu summary::after{margin-left:8px}
  .theme-menu .theme-choice{position:absolute;z-index:10;top:52px;right:0;min-width:210px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);box-shadow:0 12px 24px #0003}
  .theme-choice{display:grid;gap:2px}
  .theme-choice button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:8px 10px;border:0;border-radius:4px;background:transparent;color:var(--sr-ink);font:600 14px/1.3 var(--sr-font);text-align:left;transition:none}
  .theme-choice button:hover:not(:disabled){background:var(--sr-soft);color:var(--sr-ink)}
  .theme-choice button[aria-pressed=true]{color:var(--sr-accent);box-shadow:inset 3px 0 var(--sr-accent)}.theme-choice button[aria-pressed=true]:hover{color:var(--sr-accent)}
  /* A one-pixel blend keeps the diagonal anti-aliased; hard gradient stops render as steps. */
  .swatch{display:block;flex:0 0 auto;width:22px;height:22px;border-radius:50%;border:1px solid #ffffff66;background:linear-gradient(135deg,var(--swatch-canvas) calc(50% - .5px),var(--swatch-accent) calc(50% + .5px))}
  .swatch-aquascape{--swatch-canvas:#142f29;--swatch-accent:#e4c497}.swatch-reef{--swatch-canvas:#0e2536;--swatch-accent:#f4bfa0}.swatch-planted{--swatch-canvas:#0c2316;--swatch-accent:#c6de8f}.swatch-sun{--swatch-canvas:#12100c;--swatch-accent:#f3b23f}
  footer{font-size:12px;color:var(--sr-muted);padding:20px 0;margin-top:16px;border:0}footer span{margin:0 8px}footer a{white-space:nowrap}
  .header-readouts,.mobile-dock,.mobile-device,.mobile-theme,.device-theme,.group-label,.tab-edge{display:none}
  /* Header temperatures take the spare width between the Device menu and EN/DE; the readout
     chooses how much it shows from that width (a size container), so it never wraps the header. */
  .readouts{order:2;flex:1 1 0;min-width:0;display:flex;justify-content:flex-end;align-self:center;padding-left:4px;container:readouts/inline-size}
  .readouts:has(:global(.temps)){min-width:48px}
  .override-slot{position:sticky;top:0;z-index:12}
  .note-slot{position:fixed;z-index:14;left:clamp(20px,3vw,48px);bottom:16px;max-width:min(460px,calc(100vw - 40px));pointer-events:none}
  .workspace{padding-bottom:var(--note-h,0px)}
  /* Sticky page bars stay below the override bar on wide screens. */
  .app-shell{--sr-sticky-offset:var(--override-h,0px)}
  /* The firmware dot sits on the Device button's corner so it never changes the header's width. */
  .device-menu summary{position:relative}.device-menu summary .alert-dot{position:absolute;top:6px;right:6px;margin:0}
  .alert-dot{display:inline-block;width:8px;height:8px;margin-left:8px;border-radius:50%;background:var(--sr-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--sr-accent) 28%,transparent);vertical-align:1px}
  .update-tag{margin-left:auto;padding:1px 7px;border:1px solid var(--sr-control-line);border-radius:var(--sr-radius);font-size:11px;font-weight:650;line-height:1.5;color:var(--sr-accent);white-space:nowrap}
  .device-links a,.mobile-device a{gap:12px}.device-links a{white-space:nowrap}
  /* The header picker only uses spare width (measured in English and German); elsewhere the choice
     sits in the Device menu so the header layout never changes. */
  @media(min-width:801px) and (max-width:1060px),(min-width:1101px) and (max-width:1139px){.theme-menu{display:none}.device-theme{display:block;margin-top:8px;padding-top:8px;border-top:1px solid var(--sr-line)}.device-theme .group-label{display:block;margin:0 10px 6px;color:var(--sr-muted);font-size:13px}}
  .skip{position:fixed;z-index:30;top:8px;left:8px;padding:12px 20px;background:var(--sr-surface);transform:translateY(-160%)}.skip:focus{transform:none}
  a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--sr-focus);outline-offset:3px}
  /* Desktop: navigation fills the header and the language and theme choices sit at its right edge.
     Padding keeps the previous 8 px minimum gap, so the header wraps at the same widths. */
  @media(min-width:801px){.app-header{position:relative;z-index:13}#main-navigation{flex-grow:1}.language-choice{padding-left:4px}}
  @media(min-width:1101px) and (max-width:1240px){.app-header{gap:24px}nav a{padding:12px 12px}}
  @media(max-width:1100px){.app-header{gap:14px;padding:0 20px}nav a{padding:12px 9px}.device-menu{margin-left:8px}.wordmark{font-size:21px;gap:6px}}
  @media(min-width:801px) and (max-width:1000px){.app-header{gap:10px}nav a{padding:12px 7px}}
  @media(max-width:800px){
    .app-header{justify-content:space-between;min-height:72px;padding:12px 16px}.wordmark{font-size:23px}
    .header-readouts{display:flex;flex:1 1 0;min-width:0;justify-content:flex-end;margin:0 0 0 8px;container:readouts/inline-size}.readouts{display:none}
    .override-slot{position:fixed;z-index:13;left:0;right:0;top:auto;bottom:var(--dock-h,0px)}
    .note-slot{left:8px;right:8px;max-width:none;bottom:calc(var(--dock-h,0px) + var(--override-h,0px))}
    .app-shell{--sr-sticky-offset:0px}
    .mobile-dock button{position:relative}.mobile-dock .alert-dot{position:absolute;top:10px;right:calc(50% - 32px);margin:0}
    .mobile-dock button:hover:not(:disabled){background:var(--sr-soft);color:var(--sr-ink)}
    #main-navigation{display:none}#main-navigation.open{position:fixed;z-index:15;inset:72px 0 calc(55px + max(6px,env(safe-area-inset-bottom)));display:grid;grid-template-columns:1fr 1fr;align-items:start;gap:16px;padding:20px 16px;overflow:auto;scroll-padding-block:8px;background:var(--sr-canvas)}
    .language-choice{order:-1;grid-column:1/-1;justify-self:start;margin:0}.lighting-links,.mobile-device{display:block;min-width:0}.group-label{display:block;margin:0 10px 12px;color:var(--sr-muted);font-size:13px}.lighting-links a,nav a{min-height:48px;border:0;border-radius:4px;padding:12px 10px}.lighting-links a[aria-current]{background:var(--sr-soft)}
    .theme-menu{display:none}.mobile-theme{display:block;order:-1;grid-column:1/-1;min-width:0}.mobile-theme .theme-choice{grid-template-columns:1fr 1fr;gap:4px}
    .device-menu{display:none}.device-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:0 8px;gap:0}.device-tabs::-webkit-scrollbar{display:none}.device-tabs a{flex:none;white-space:nowrap;font-size:13px;padding:10px 12px}
    .tabs-frame{position:relative}.tab-edge{position:absolute;z-index:1;top:0;bottom:1px;display:flex;align-items:center;width:40px;pointer-events:none;opacity:0;transition:opacity .15s}
    .tab-edge.left{left:0;justify-content:flex-start;padding-left:8px;background:linear-gradient(90deg,var(--sr-surface) 40%,transparent)}.tab-edge.right{right:0;justify-content:flex-end;padding-right:8px;background:linear-gradient(270deg,var(--sr-surface) 40%,transparent)}
    .tab-edge::before{content:'';width:7px;height:7px;border:solid var(--sr-ink);border-width:0 2px 2px 0}.tab-edge.left::before{transform:rotate(135deg)}.tab-edge.right::before{transform:rotate(-45deg)}
    .more-left .tab-edge.left,.more-right .tab-edge.right{opacity:1}
    .workspace{padding:12px 16px calc(var(--dock-h,0px) + var(--override-h,0px) + var(--note-h,0px) + 16px)}.mobile-dock{display:grid;position:fixed;z-index:20;bottom:0;left:0;right:0;grid-template-columns:repeat(4,minmax(0,1fr));padding:6px 8px max(6px,env(safe-area-inset-bottom));background:var(--sr-surface);border-top:1px solid var(--sr-line)}
    .mobile-dock a,.mobile-dock button{justify-content:center;font:600 12px var(--sr-font);min-height:48px;padding:10px 4px;border:0;border-radius:4px;background:transparent;color:var(--sr-muted)}.mobile-dock a[aria-current],.mobile-dock button[aria-expanded=true]{color:var(--sr-accent);background:var(--sr-soft)}
  }
</style>
