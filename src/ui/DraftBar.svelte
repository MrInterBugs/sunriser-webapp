<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
 import {type UiText} from '../messages.js';

 import {source,t,renderText,language} from '../i18n';
 import {configurationState} from '../configuration-state';
 import ConfigurationNotice from './ConfigurationNotice.svelte';
 import ActionButton from './ActionButton.svelte';
 import StateBadge from './StateBadge.svelte';
 import {markDirty} from '../unsaved';
 let {snapshotRevision, dirty, busy, feedback="", disabled=false, label, scope, detail=source("draftbar.defaultDetail")}: {snapshotRevision?:number;dirty:boolean;busy:boolean;feedback?: UiText;disabled?:boolean;label: UiText;scope: UiText;detail?: UiText}=$props();
 const id=Symbol('draft');
 $effect(()=>{markDirty(id,dirty);return()=>markDirty(id,false);});
 const reconciled=$derived(snapshotRevision===undefined||(!$configurationState.recovery&&snapshotRevision===$configurationState.revision));
</script>
<div class="draft-bar" class:dirty>
 <div><ConfigurationNotice revision={snapshotRevision}/><StateBadge tone={dirty?'draft':'neutral'}>{scope? (dirty?$t("draftbar.unsavedV0Changes_6bbf0",{v0: scope}):$t("draftbar.noUnsavedV0Changes_0d84e",{v0: scope})): $t(dirty?'common.unsavedChanges':'common.noUnsavedChanges')}</StateBadge><p class:error={!!feedback&&!busy}>{busy?$t("draftbar.operationPendingControlsAreTemporarilyUnavailable_c40c3"):$renderText(feedback||detail)}</p></div>
 <ActionButton type="submit" disabled={busy||disabled||!reconciled}>{$renderText(label)}</ActionButton>
</div>
<style>
 /* Framed in both states, so the text keeps its place when a change makes the bar stand out. */
 .draft-bar { position:sticky; top:var(--sr-sticky-offset,0px); z-index:3; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:12px; background:var(--sr-canvas); border:1px solid var(--sr-line); border-radius:var(--sr-radius); padding:12px 16px; margin:0 0 16px; }
 .draft-bar.dirty { background:var(--sr-surface); }
 .draft-bar:has(.error) { position:static; }
 .draft-bar>div>p.error { color:var(--sr-error); }
 .draft-bar>div>p { font-size:13px; color:var(--sr-muted); margin:6px 0 0; }
 @media(max-width:760px) { .draft-bar { padding:12px; } .draft-bar :global(button) { max-width:135px; } .draft-bar>div>p { font-size:12px; } }
 @media(max-width:480px) { .draft-bar { grid-template-columns:minmax(0,1fr); } .draft-bar :global(button) { justify-self:start; max-width:100%; } }
 @media(max-height:500px) { .draft-bar { position:static; } }
</style>
