<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
  // A page-title refresh action. On phones it becomes a 44 px icon button beside the
  // title; its text stays its accessible name.
  let { label, onclick, disabled = false }: { label: string; onclick: () => void; disabled?: boolean } = $props();
</script>
<button type="button" class="secondary refresh-button" {onclick} {disabled}><svg class="icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M15 9a6 6 0 1 1-1.8-4.3M15 2.5v3.6h-3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="label">{label}</span></button>
<style>
  /* The same look as a secondary ActionButton on every page, whatever the page's own button rules. */
  .refresh-button.refresh-button { flex:none; min-height:44px; padding:10px 16px; border:1px solid var(--sr-control-line); border-radius:var(--sr-radius); background:var(--sr-surface); color:var(--sr-teal); font:600 14px/1.4 var(--sr-font); white-space:nowrap; cursor:pointer; transition:none; }
  .refresh-button.refresh-button:hover:not(:disabled) { background:var(--sr-soft); color:var(--sr-teal-hover); }
  .refresh-button.refresh-button:disabled { opacity:1; color:var(--sr-disabled); background:var(--sr-disabled-bg); border-color:var(--sr-line); cursor:default; }
  .refresh-button.refresh-button:focus-visible { outline:3px solid var(--sr-focus); outline-offset:3px; }
  .icon { display:none; }
  @media(max-width:800px) {
    .refresh-button.refresh-button { display:grid; place-items:center; width:44px; min-width:44px; height:44px; min-height:44px; padding:0; }
    .icon { display:block; }
    .label { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  }
</style>
