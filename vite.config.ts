/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { sequentialStartup } from "./src/startup-build.js";
import { shortMessageKeys } from "./src/message-keys-build.js";
import { singleFileEntry, entryModules } from "./src/chunks-build.js";
// Fail when a dependency contributes unreviewed runtime code, even if marked dev-only.
function runtimeCredits(): Plugin {
  return {
    name: "check-runtime-credits",
    apply: "build",
    generateBundle(_, bundle) {
      const seen = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const [file, mod] of Object.entries(chunk.modules)) {
          if (!mod.renderedLength) continue;
          const id = file.replaceAll("\\", "/");
          if (id === "\0vite/preload-helper.js") { seen.add("vite"); continue; }
          const split = id.lastIndexOf("/node_modules/");
          if (split === -1) {
            if (!id.includes("/src/") && !id.endsWith("/index.html")) this.error("Review helper " + id);
            continue;
          }
          const path = id.slice(split + "/node_modules/".length);
          const pkg = ["svelte", "@msgpack/msgpack"].find(p => path.startsWith(p + "/"));
          if (!pkg || id.indexOf("/node_modules/") !== split) this.error("Review new runtime dependency " + id);
          else seen.add(pkg);
        }
      }
      if (seen.size !== 3) this.error("Review changed runtime inventory and local notices");
    },
  };
}

export default defineConfig({
  plugins: [svelte(), shortMessageKeys(), singleFileEntry(), sequentialStartup(), runtimeCredits()],
  base: "./",
  build: {
    target: "es2022",
    modulePreload: false,
    cssCodeSplit: false,
    assetsDir: "a",
    sourcemap: false,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: "index", test: (id: string) => entryModules.has(id) }] } },
    },
  },
});
