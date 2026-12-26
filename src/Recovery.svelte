<!--
SPDX-License-Identifier: GPL-3.0-or-later
Copyright (C) 2026 Aedan Lawrence (original contributions).
Part of the modern frontend adapted from the SunRiser project and its workflows.
Upstream: https://github.com/LEDaquaristik/sunriser
Frontend adaptation (2026); see LICENSING.md and LICENSE.
Third-party material retains its own terms.
-->
<script lang="ts">
import {errorText, type Message, type UiText, MessageError, sourceCount} from './messages.js';
 import FilePicker from "./ui/FilePicker.svelte";
 import {t,renderText,language,source} from './i18n';
  import EditorPage from './ui/EditorPage.svelte';
  import StateBadge from './ui/StateBadge.svelte';
  import { type Firmware, type DeviceState, supports, confirmLocation } from "./api";
  import { locationKey } from "./location";
  import {
    validateBackup,
    validateBee,
    recoveryRequest,
    acknowledged,
    FirmwareUpload,
    seeksFirmwareChunks,
    readRecovery,
    uploadTimeout,
    REQUEST_BODY_LIMIT,
    download,
    RecoveryError,
    BACKUP_LIMIT,
    BEE_LIMIT,
    type BeeInfo,
  } from "./recovery";
  import {NotSentError} from './link';
  import demos from "./recovery-demos.json";
  let {
    active,
    busy,
    firmware,
    perform,
    onread,
    onconfigurationchange,
    firmwareNew = false,
  }: {
    firmwareNew?: boolean;
    active: boolean;
    busy: boolean;
    firmware: Firmware;
    perform: (
      task: () => Promise<void>,
      success: UiText,
      failure: UiText,
      pending: UiText,
    ) => Promise<boolean>;
    onconfigurationchange: (outcome:'acknowledged'|'uncertain') => void;
    onread: (state: DeviceState, info: Firmware, name: string) => void;
  } = $props();
  type Operation = "restore" | "firmware" | "factory" | "reset" | "reboot";
  let backup = $state<Uint8Array>(),
    values = $state<Record<string, unknown>>(),
    backupName = $state(""),
    backupMessage = $state(source("recovery.selectOneMessagePackBackup_41830")),
    image = $state<Uint8Array>(),
    imageInfo = $state<BeeInfo>(),
    imageName = $state(""),
    imageMessage = $state(source("recovery.selectOneLocalBEEFile_37a4d"));
  let confirm = $state<Operation>(),
    result = $state<UiText>(source("recovery.noRecoveryOperationRequested_b80e1")),
    progress = $state<UiText>(""),
    selecting = $state(false),
    demo = $state<keyof typeof demos>("river");
  let expected: Uint8Array | undefined;
  let readbackFailed=$state(false);
  // A firmware upload that stopped where the user may let it go on; nothing continues by itself.
  let stopped=$state.raw<FirmwareUpload>();
  // After the device rejected a restore upload with HTTP 413 (see FRAMING_HEADER in link.ts), the next deliberate,
  // separately confirmed restore goes out with the other framing, and a second rejection gets another message.
  let restoreFraming = $state(false);
  let confirmationOpener:HTMLElement|null=null;
  function review(operation:Operation,event:MouseEvent){
    // Safari does not necessarily focus a button on a pointer click.
    confirmationOpener=event.currentTarget as HTMLElement;
    confirm=operation;
  }
  function modal(node: HTMLDialogElement) {
    const opener=confirmationOpener;
    node.showModal();
    node.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
    return {destroy(){if(opener?.isConnected)opener.focus({preventScroll:true});}};
  }
  function dialogKeys(event:KeyboardEvent){
    if(event.key!=='Tab')return;
    const buttons=Array.from((event.currentTarget as HTMLDialogElement).querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const first=buttons[0],last=buttons.at(-1);
    if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  }
  const labels: Record<Operation, Message> = {
    restore: source("recovery.restoreConfiguration"),
    firmware: source("recovery.installFirmware"),
    factory: source("recovery.replaceFactory"),
    reset: source("recovery.clearConfiguration"),
    reboot: source("recovery.rebootDevice"),
  };
  async function selectFile(event: Event, kind: "backup" | "firmware") {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    selecting = true;
    if (kind === "backup") {
      backup = undefined;
      values = undefined;
      backupName = file.name;
    } else {
      image = undefined;
      imageInfo = undefined;
      stopped = undefined;
      imageName = file.name;
    }
    try {
      if (file.size > (kind === "backup" ? BACKUP_LIMIT : BEE_LIMIT))
        throw new MessageError(source("recovery.fileExceedsLocalSizeLimit_9aa65"));
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (kind === "backup") {
        const checked = validateBackup(bytes, firmware.pwm_count);
        if (locationKey in checked && !supports(firmware, locationKey))
          throw new MessageError(source("location.unsupported"));
        values = checked;
        backup = bytes;
        backupMessage = source("recovery.v0V1KeysV2BytesFormatValidSettingSemantics_6cdba",{v0:file.name,v1:sourceCount(Object.keys(values).length,'key'),v2:sourceCount(bytes.length,'byte')});
      } else {
        imageInfo = await validateBee(bytes, firmware.pwm_count);
        image = bytes;
        imageMessage = source("recovery.v0V1BytesV2V3_7cb37",{v0:file.name,v1:bytes.length,v2:imageInfo.filename,v3:imageInfo.description});
      }
    } catch (e) {
      if (kind === "backup") backupMessage = source("recovery.invalidBackupV0_5f6e4",{v0:errorText(e, true)});
      else imageMessage = source("recovery.invalidFirmwareV0_acb6c",{v0:errorText(e, true)});
    } finally {
      selecting = false;
    }
  }
  function previewDemo() {
    const bytes = Uint8Array.from(atob(demos[demo]), (c) => c.charCodeAt(0));
    try {
      values = validateBackup(bytes, firmware.pwm_count);
      backup = bytes;
      backupName = demo + ".mp";
      backupMessage = source("recovery.v0V1KeysV2BytesExampleWillMergeIts_0164b",{v0:backupName,v1:sourceCount(Object.keys(values).length,'key'),v2:sourceCount(bytes.length,'byte')});
    } catch (e) {
      backup = undefined;
      values = undefined;
      backupMessage = source("recovery.invalidExampleDetail",{v0:errorText(e, true)});
    }
  }
  async function exportBackup(factory = false) {
    const ok = await perform(
      async () => {
        const bytes = await recoveryRequest(
          "GET",
          factory ? "/factorybackup" : "/backup",
        );
        validateBackup(bytes);
        download(
          bytes,
          factory ? "factory-reset-backup.mp" : "sunriser-backup.mp",
        );
      },
      source("recovery.backupDownloaded_2e9e2"),
      source("recovery.backupDownloadFailed_5313c"),
      source("recovery.downloadingBackup_42e9c"),
    );
    result = ok
      ? source("recovery.backupDownloadedStoredOverridesOnlyProtectAnyCredentialsIn_b4b92")
      : source("recovery.downloadFailedTheBackupMayBeMissingOrEmpty_3d2f7");
  }
  const execute = () => start(confirm);
  /** `resumed`: the stopped upload that the user lets go on; its operation was confirmed when it began. */
  async function start(op: Operation | undefined, resumed?: FirmwareUpload) {
    if (!op || busy) return;
    confirm = undefined;
    const upload = op === "firmware" ? resumed ?? new FirmwareUpload(image!, firmware.version) : undefined;
    stopped = undefined;
    expected = op === "restore" ? backup : undefined;
    readbackFailed=false;
    result = source("recovery.operationInProgress_c80f6");
    progress =
      op === "restore"
        ? source("recovery.sendingV0BackupBytes_1fce9",{v0:sourceCount(backup!.length,'byte')})
        : op === "factory"
          ? source("recovery.sendingV0FactoryImageBytes_2dc9d",{v0:image!.length})
          : op === "reset"
            ? source("recovery.requestingDeletionOfStoredConfiguration_4514b")
            : op === "reboot"
              ? source("recovery.requestingRebootTheConnectionMayClose_65b90")
              : source("recovery.preparingFirmwareUpload_c5ea7");
    let failure: unknown;
    const framing = op === "restore" && restoreFraming;
    const ok = await perform(
      async () => {
        try {
          if (op === "restore" && values && locationKey in values) {
            try { await confirmLocation(firmware); }
            catch (error) {
              throw new NotSentError(error instanceof MessageError ? error.uiMessage : undefined);
            }
          }
          await run(op, upload);
          if(['restore','reset','factory'].includes(op))onconfigurationchange('acknowledged');
        } catch (e) {
          if(['restore','reset','factory'].includes(op)&&!(e instanceof NotSentError))onconfigurationchange('uncertain');
          failure = e;
          throw e;
        }
      },
      source("recovery.recoveryRequestAcknowledgedCheckDeviceReadback_4286b"),
      source("recovery.recoveryRequestFailedOrOutcomeUncertainNoAutomaticRetry_70175"),
      source("recovery.sendingRecoveryRequest_3cd5b"),
    );
    progress = "";
    if (ok && op === "restore") restoreFraming = false;
    if (!ok && upload?.resumable(failure)) stopped = upload;
    result = ok
      ? {
          restore:
            source("recovery.restoreAccepted"),
          firmware:
            source("recovery.installRequested"),
          factory:
            source("recovery.factoryRequested"),
          reset:
            source("recovery.resetAccepted"),
          reboot:
            source("recovery.rebootRequested"),
        }[op]
      : failureText(op, failure, framing);
  }
  function failureText(op: Operation, e: unknown, framing: boolean): Message {
    const what = labels[op];
    if (e instanceof NotSentError) return e.uiMessage;
    if (e instanceof RecoveryError && e.chunkOffset !== undefined) return e.uiMessage;
    if (e instanceof RecoveryError && e.stage === "upload") {
      if (op === "restore" && e.status === 413 && !framing) {
        restoreFraming = true;
        return source("recovery.v0UploadRejectedByTheDeviceWithHTTP413_cd6ac",{v0:what});
      }
      return source("recovery.v0TheDeviceAnsweredHTTPV1InsteadOfAn_29214",{v0:what,v1:e.status});
    }
    if (e instanceof RecoveryError && e.stage === "acknowledgement")
      return source("recovery.v0TheDeviceAnsweredWithoutTheExpectedAcknowledgementThe_86c49",{v0:what});
    if (e instanceof RecoveryError && e.stage === "connection")
      return source("recovery.v0NoCompleteResponseFromTheDeviceV1The_6fd86",{v0:what,v1:e.uiMessage.values.v2 ?? e.uiMessage});
    return source("recovery.operationFailedOrOutcomeUncertainDoNotAssumeIt_7a4d6");
  }
  async function run(op: Operation, upload?: FirmwareUpload) {
    if (op === "restore")
      await acknowledged("PUT", "/restore", "OK", backup!, undefined, uploadTimeout(backup!.length));
    if (op === "firmware") await upload!.send((s) => (progress = s));
    if (op === "factory")
      await acknowledged("PUT", "/factory", "FACTORY.BEE", image!, undefined, uploadTimeout(image!.length));
    if (op === "reset") await acknowledged("DELETE", "/", "OK");
    if (op === "reboot") await acknowledged("GET", "/reboot", "REBOOT");
  }
  async function verify() {
    let text: UiText = "";
    const ok = await perform(
      async () => {
        const read = await readRecovery(firmware, expected);
        onread(read.state, read.firmware, read.hostname);
        text = source("recovery.v0DeviceReachableV1FirmwareV2TimestampV3Uptime_b254d",{v0:expected ? source("recovery.restoredValuesVerified_3f019") : "",v1:read.firmware.sunriser,v2:read.firmware.version,v3:read.firmware.timestamp ?? source("operatingstate.unavailable_2c9c1"),v4:read.state.uptime,v5:read.hostname});
      },
      source("recovery.recoveryReadbackComplete_f8e8b"),
      source("recovery.recoveryReadbackNotVerified_d63fe"),
      source("recovery.checkingDeviceReadback_762a2"),
    );
    readbackFailed=!!expected&&!ok;
    result = ok
      ? text
      : source("recovery.deviceOrValuesNotVerifiedItMayStillBe_676ab");
  }
  async function inspectCurrent() {
    const ok=await perform(async()=>{
      const read=await readRecovery(firmware);
      onread(read.state,read.firmware,read.hostname);
    },source("recovery.currentDeviceReadbackCheckedRestoreRemainsUnverified_b87ac"),source("recovery.currentDeviceReadbackUnavailableNoWriteWasRetried_f07ae"),source("recovery.readingCurrentDeviceState_d43e5"));
    result=ok?source("recovery.currentDeviceReadbackCheckedTheRestoreOutcomeIsStill_2bf8c"):source("recovery.currentDeviceReadbackUnavailableCheckTheKnownDeviceAddress_eb1c8");
  }

</script>

{#if active}
<EditorPage>
  <div class="heading"><div><h1 id="recovery-title">{$t("help.recovery_ea924")}</h1><p>{$t("recovery.backUpRestoreAndVerifyYourDevice_e0ecc")}</p></div>    <button class="secondary" onclick={verify} disabled={busy || selecting}
      >{$t("recovery.checkDeviceReadback_bdde8")}</button
    ></div>
  {#if firmwareNew}<p class="firmware-available" role="note" aria-label={$t('firmwarenotice.label')}><strong>{$t('firmwarenotice.label')}</strong> {$t('firmwarenotice.text')}</p>{/if}
  <section class="panel readback recovery-status" aria-labelledby="recovery-title">
    <StateBadge tone={busy||selecting?'draft':'neutral'}>{selecting?$t("recovery.checkingLocalFile_7ff31"):busy?$t("app.operationPending_c929e"):$t("recovery.recoveryStatus_8cbaf")}</StateBadge>
    <p>
      {$t("recovery.localFilesAndSameOriginDeviceOperationsOnlyBack_fb3a5")}
    </p>
    <p>
      {$t("recovery.unsavedEditsOnOtherPagesRemainInThisTab_4bfe3")}
    </p>
    <p data-testid="recovery-result" aria-live="polite">{$renderText(result)}</p>
    {#if progress}<p aria-live="polite">{$renderText(progress)}</p>{/if}
    {#if stopped}<div class="resume"><p>{$t("recovery.uploadCanContinue")}</p><button onclick={() => start("firmware", stopped)} disabled={busy||selecting}>{$t("recovery.continueUpload")}</button></div>{/if}
    {#if readbackFailed}<p>{$t("recovery.theRestoredValuesCouldNotBeConfirmedYouCan_0ce81")}</p><button class="secondary" onclick={inspectCurrent} disabled={busy||selecting}>{$t("recovery.inspectCurrentDeviceState_ac453")}</button>{/if}


  </section>
  <div class="recovery-layout"><section class="panel backups">
    <h2>{$t("recovery.backupsAndRestore_3b5bb")}</h2>
    <p>
      {$t("recovery.backupsContainStoredOverridesNotEveryFactoryDefaultFactory_32402")}
    </p>
    <div class="form-actions">
      <button onclick={() => exportBackup()} disabled={busy || selecting}
        >{$t("recovery.downloadBackup_feddb")}</button
      ><button onclick={() => exportBackup(true)} disabled={busy || selecting}
        >{$t("recovery.downloadFactoryResetBackup_dad09")}</button
      >
    </div>
    <label for="backup-file">{$t("recovery.backupFile_67b33")}</label><FilePicker id="backup-file" label={$t("recovery.backupFile_67b33")}

      accept=".mp,application/octet-stream"
      onchange={(e) => selectFile(e, "backup")}
      disabled={busy || selecting}
    />
    <p data-testid="recovery-validation">{$renderText(backupMessage)}</p>
    {#if values}<details>
        <summary>{$t("recovery.keysToMerge_ffba5")}{Object.keys(values).length})</summary>
        <p class="recovery-keys">{Object.keys(values).join(", ")}</p>
      </details>{/if}
    <p>
      {$t("recovery.restoreMergesSuppliedKeysAndRetainsOtherSettingsIt_390fa")}
    </p>
    <button
      onclick={event => review('restore',event)}
      disabled={busy || selecting || !backup}>{$t("recovery.reviewRestore_fcf3c")}</button
    >
    <div class="panel"><h3>{$t("recovery.bundledExamples_c484b")}</h3><p>{$t("recovery.previewPreparesALocalRestoreDraftOnlyAConfirmed_227fd")}</p>
    <label for="example">{$t("recovery.exampleConfiguration_7c784")}</label><select
      id="example"
      bind:value={demo}
      disabled={busy || selecting}
      >
        <option value="river">{$t("recovery.profileriver")}</option>
        <option value="rocks">{$t("recovery.profilerocks")}</option>
        <option value="canopy">{$t("recovery.profilecanopy")}</option>
        <option value="lagoon">{$t("recovery.profilelagoon")}</option>
        <option value="dusk">{$t("recovery.profiledusk")}</option>
      </select>
    <button onclick={previewDemo} disabled={busy || selecting}
      >{$t("recovery.previewExample_69356")}</button
    >
    <button
      class="secondary"
      onclick={() =>
        download(
          Uint8Array.from(atob(demos[demo]), (c) => c.charCodeAt(0)),
          demo + ".mp",
        )}
      disabled={busy || selecting}>{$t("recovery.downloadExample_ae8b8")}</button
    ></div>
  </section>
  <section class="panel">
    <h2>{$t("recovery.localFirmware_69ac6")}</h2>    <p>
      {$t("recovery.checkDeviceReadbackSendsReadsOnlyWithNoAutomatic_66671")} <a href="#network">{$t("recovery.networkRecovery_1b0e2")}</a>{$t("recovery.doNotPowerOffDuringInstallationTheUploadedBundle_68137")}
    </p>
    <p>
      {$t("recovery.trustedFirmwareNotice",{v0:firmware.sunriser})}
    </p>
    <label for="firmware-file">{$t("recovery.firmwareBEEFile_8e65b")}</label><FilePicker id="firmware-file" label={$t("recovery.firmwareBEEFile_8e65b")}

      accept=".bee,.BEE"
      onchange={(e) => selectFile(e, "firmware")}
      disabled={busy || selecting}
    />
    <p data-testid="firmware-validation">{$renderText(imageMessage)}</p>
    {#if imageInfo}<p>
        {$t("recovery.timestamp_a9c75")} {imageInfo.timestamp}{$t("recovery.sha256_df745")}
        <code class="recovery-keys">{imageInfo.sha256}</code>
      </p>{/if}
    <button
      onclick={event => review('firmware',event)}
      disabled={busy || selecting || !image}>{$t("recovery.reviewFirmwareUpdate_52509")}</button
    >
  </section>
  <section class="panel danger-zone">
    <h2>{$t("recovery.resetAndRestart_b406a")}</h2><p>{$t("recovery.theseOperationsCanRemoveSettingsOrInterruptTheDevice_98962")}</p>
    <p>
      {$t("recovery.configurationResetDeletesAllStoredOverridesIncludingNetworkSettings_30a2c")}
    </p>
    <button class="danger" onclick={event => review('reset',event)} disabled={busy || selecting}
      >{$t("recovery.reviewConfigurationReset_c5c18")}</button
    >
    <button onclick={event => review('reboot',event)} disabled={busy || selecting}
      >{$t("recovery.reviewReboot_88341")}</button
    >
    <div class="panel"><h3>{$t("recovery.replaceTheFactoryRecoveryImage_ddcd2")}</h3>    <p>
      {$t("recovery.factoryReplacementAlsoClearsConfigurationAndReplacesTheRecovery_0351a")}
    </p>
    {#if image && image.length > REQUEST_BODY_LIMIT}<p role="note">{$t("recovery.factoryTooLarge",{v0: image.length})}</p>{/if}
    <button class="danger"
      onclick={event => review('factory',event)}
      disabled={busy ||
        selecting ||
        !image ||
        image.length > REQUEST_BODY_LIMIT ||
        imageInfo?.timestamp !== firmware.timestamp}
      >{$t("recovery.reviewFactoryReplacement_7948d")}</button
    >
</div>
  </section>
  </div>
  {#if confirm}
    <dialog
      class="recovery-confirm"
      use:modal
      onkeydown={dialogKeys}
      oncancel={() => (confirm = undefined)}
      aria-labelledby="confirm-title"
    >
      <h2 id="confirm-title">{$renderText(labels[confirm])}</h2>
      <p>{$t("recovery.target_652ac")} {firmware.sunriser} {$t("recovery.atThisBrowserOrigin_701b8")}</p>
      {#if confirm === "restore"}<p>
          {$t("recovery.merge_ea8f0")} {backupName} ({Object.keys(values ?? {}).length} {$t("recovery.keysExistingSuppliedKeysWillBeOverwrittenOtherKeys_5f16f")}
        </p>
      {:else if confirm === "firmware" || confirm === "factory"}<p>
          {$t("recovery.send_9bc25")} {imageName}: {imageInfo?.filename}. {confirm === "factory"
            ? $t("recovery.thisReplacesTheFactoryRecoveryImageAndClearsConfiguration_bf4cb")
            : $t("recovery.thisInstallsFirmwareAndMayReplaceTheWebsite_153d1")} {$t("recovery.installationCanDisconnectThisBrowserDoNotPowerOff_29292")}
        </p>
      {:else if confirm === "reset"}<p>
          {$t("recovery.deleteEveryStoredConfigurationOverrideThisCannotBeUndone_14b25")}
        </p>
      {:else}<p>
          {$t("recovery.interruptOperationAndRequestADeviceRebootNetworkSettings_6a51d")}
        </p>{/if}
      <p>
        {#if confirm === "firmware" && seeksFirmwareChunks(firmware.version)}
          {$t("recovery.chunkRetryNotice")}
        {:else}
          {$t("recovery.noAutomaticRetryALostResponseIsAnUncertain_12d02")}
        {/if}
      </p>
      <div class="form-actions">
        <button class="danger" onclick={execute} disabled={busy}>{$t("recovery.confirmOperation_84d7c")}</button
        ><button
          class="secondary"
          data-cancel
          onclick={() => (confirm = undefined)}>{$t("recovery.cancel_77dfd")}</button
        >
      </div>
    </dialog>
  {/if}
</EditorPage>
{/if}

<style>
  .recovery-layout { display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,1fr); gap:0 32px; align-items:start; }
  .recovery-layout .danger-zone { grid-column:1/-1; border:1px solid var(--sr-error); padding:24px; margin-top:24px; }
  .recovery-layout>section.panel { border:1px solid var(--sr-line); border-radius:var(--sr-radius); padding:24px; background:var(--sr-surface); }
  .recovery-status { display:grid; grid-template-columns:1fr 1fr; gap:0 32px; }
  .recovery-status :global(.badge),.recovery-status [data-testid=recovery-result] { grid-column:1/-1; }
  .recovery-status :global(.badge) { justify-self:start; }
  .resume { grid-column:1/-1; }
  .recovery-layout .danger-zone>div { max-width:800px; }
  .recovery-layout>section.panel { min-width:0; }
  @media(max-width:900px) { .recovery-layout { grid-template-columns:1fr; } .recovery-status { display:block; } .recovery-layout>section.panel { padding:20px 16px; } }
  .panel > label {
    display: block;
    margin-top: 1rem;
  }
  .panel > button {
    margin: 0.3rem 0.4rem 0.3rem 0;
  }
  .recovery-keys {
    overflow-wrap: anywhere;
  }
  .recovery-confirm {
    max-width: 42rem;
    width: calc(100% - 2rem);
    max-height: 80vh;
    z-index: 20;
    overflow: auto;
    background: var(--sr-surface);
    color: var(--sr-ink);
    border: 1px solid var(--sr-control-line);
    padding: 1.5rem;
    border-radius: var(--sr-radius);
  }
  .recovery-confirm::backdrop {
    background: #0009;
  }
  .firmware-available { margin:0 0 16px; padding:10px 14px; border-left:2px solid var(--sr-accent); background:var(--sr-surface); border-radius:var(--sr-radius); font-size:13px; line-height:1.6; color:var(--sr-ink); }
</style>
