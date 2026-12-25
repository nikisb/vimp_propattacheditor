# Balkan Vice Roleplay — Prop Attachment Editor (`dev_propattacheditor`)

A standalone visual VI:MP tool for attaching props to ped bones — no more guessing offsets, rotations and bone tags by hand. Built for **Balkan Vice Roleplay**, but it runs on any VI:MP server with no required dependencies (it is not tied to other Balkan Vice resources and can be shared as a standalone resource).

Repository: https://github.com/nikisb/vimp_propattacheditor
<img width="1920" height="1080" alt="R2dkU2YrOBs1" src="https://github.com/user-attachments/assets/87fe6b00-554b-4ad0-853c-a7aaa3c3f8b3" />
**Language:** **English (`en`)** by default, with **Serbian (`sr`)** as an option. All UI strings, dropdowns, descriptions and Lua toasts/notifications follow the selected language.

## Features



- **All props catalog:** **26,531 models** from `ragetools/vi-data` (`objects.json`, build `xboxsx-930`) in `data/props.tsv`, split into **204 groups**. Search by model name or group (e.g. `weed wacker`, `lawnmower`, `chair`, `garden`) with a group filter. Clicking a result fills the model field; then press **ADD**.
- **Animation catalog:** **478,045 clips** in 18 categories (`anim_catalog.lua` + `data/anim_*.tsv`). Search by animation dictionary or clip name, play with `TaskPlayAnim`, and get an error instead of a T-pose if the dict or clip fails to load. Speed is recorded as metadata for export only (VI:MP does not use rate).
- **Scenarios:** **752 scenarios** from the vimp-trainer list (`scenarios_data.lua`) with search and group filter, started via `TaskStartScenarioInPlaceHash`. Default: `Stand Weed Wacker Ground (Male)` (`0x44A13EDA`).
- **Props:** up to **10 props** in the scene; add by model name or 64-bit key (`0x...`); add, clone, remove and select individually.
- **Bones:** **32 skeleton bones** with joaat32 tags (hands, arms, legs, head, spine/abdomen, chest, pelvis, feet, toes, `PH_*` prop helper bones) plus manual tag entry. Bone labels are localized (EN/SR).
- **Transform:** X/Y/Z position and RX/RY/RZ rotation via number inputs, sliders, `−`/`+` buttons, selectable step sizes and an SVG gizmo you can drag.
- **Camera:** orbit camera around the player (yaw, pitch, distance, FOV), can be disabled.
- **History:** undo/redo up to **60 steps**.
- **Scene:** save/load/reset in resource KVP under key `scene_v1`.
- **Export:** Lua table, JSON, native `AttachEntityToEntity` code, values only, and emote data. Copy to clipboard and print to the resource console.
- **In-game test mode:** **HIDE UI / TEST** hides the panel while keeping props, camera and animation active; run the command again to bring the panel back, or press `Esc` to close the session and delete preview props.
- **Custom NUI dropdowns:** all dropdowns are custom NUI components (native `<select>` popups are unreliable inside NUI).
- **No dependencies**, and **fonts/assets are included** — the folder is self-contained.

## Language and branding

In `config.lua`:

```lua
Config.Language = 'en'   -- 'en' = English (default), 'sr' = Serbian
```

- `'en'` / `'english'` selects English (also the fallback for unknown values).
- `'sr'` / `'serbian'` / `'srpski'` / `'rs'` selects Serbian (Latin script with diacritics).
- The language applies to the whole resource: NUI (tabs, buttons, descriptions, placeholders, dropdown labels, bone names, animation categories) and Lua messages (editor toasts, server messages, console).
- Restart the resource/server after changing `Config.Language` or branding.

```lua
Config.Brand = 'Balkan Vice Roleplay'
Config.Eyebrow = '' -- empty = automatic per language
Config.ResourceTag = 'Balkan Vice Roleplay — Prop Editor'
```

- `Config.Brand` is sent to NUI and used in the window title (`Balkan Vice Roleplay — Prop Attachment Editor`) and in notifications/chat fallback.
- `Config.Eyebrow` is the small caption above the panel title. When empty, it is chosen automatically:
  - `en` → `DEV TOOL · BALKAN VICE`
  - `sr` → `DEV ALAT · BALKAN VICE`
- `Config.ResourceTag` is the notification title when `vimp-notify` is active.

## Installation

1. Copy the whole `dev_propattacheditor` folder into your server's `resources` directory (or unpack the release archive).
2. Add it to `server.cfg`:

   ```cfg
   ensure dev_propattacheditor
   ```

3. Grant the command to admins (any ACE from `Config.AdminAces` is enough):

   ```cfg
   add_ace group.admin command allow
   # or specifically for this resource:
   add_ace group.admin propattacheditor.admin allow
   ```

4. Restart the server. The log should show (with the default English language):

   ```
   [dev_propattacheditor] ready (/pattach — Balkan Vice Roleplay).
   ```

5. In game, type `/pattach`.

There are no required dependencies. If `vimp-notify` is running, notifications go through it; otherwise they fall back to the resource console/chat. Notifications can be disabled with `Config.NotifyResource = ''`.

## ACE permissions and the command

- `/pattach` opens the editor, brings the panel back from test mode, or closes the session if the panel is already open.
- The command name is configurable through `Config.Command` (without the slash, e.g. `'pattach'` or `'propeditor'`).
- The command is run in game by an admin. Running it from the server console only prints a usage hint.
- Admin check: `Config.AdminOnly = true` plus `Config.AdminAces = { 'command', 'balkan.admin', 'propattacheditor.admin' }`. Any single matching ACE grants access. For a local dev server you can set `Config.AdminOnly = false` (anyone can open it).

## Configuration (`config.lua`)

| Option | Description |
| --- | --- |
| `Config.Language` | `'en'` (English, default) or `'sr'` (Serbian); also accepts `'english'` / `'serbian'` / `'srpski'` / `'rs'`. |
| `Config.Brand` | Brand shown in the window title and notifications (default `'Balkan Vice Roleplay'`). |
| `Config.Eyebrow` | Small caption above the title; empty = automatic per language. |
| `Config.ResourceTag` | Notification title used with `vimp-notify`. |
| `Config.Command` | Command that opens/closes the editor (default `pattach`). |
| `Config.AdminOnly` | `true` = only players with an ACE from `Config.AdminAces` may open it. `false` = anyone can open it (local dev only). |
| `Config.AdminAces` | List of ACEs; any one is sufficient (`command`, `balkan.admin`, `propattacheditor.admin`). |
| `Config.NotifyResource` | Optional notification resource (e.g. `vimp-notify`); empty = console/chat. |
| `Config.MaxProps` | Maximum number of props in a scene (default `10`). |
| `Config.DefaultModel` | Model pre-filled for a new prop (default `'prop_am_weedwacker_01a'`). |
| `Config.DefaultBone` | Bone pre-selected for a new prop (default `'SKEL_R_Hand'`). |
| `Config.Bones` | List of bones: `name`, `tag`, `label` (EN), `labelSr` (SR). |
| `Config.Camera` | Orbit camera: `enabled`, `yaw`, `pitch`, `dist`, `fov`, `height`, `minDist`, `maxDist`, `minPitch`, `maxPitch`. |
| `Config.Steps` | Step sizes for position (`pos`) and rotation (`rot`) controls. |
| `Config.HistoryLimit` | Maximum undo history length (default `60`). |
| `Config.HistoryCoalesceMs` | Time window for merging rapid edits into one undo step (default `420` ms). |
| `Config.DefaultScenario` | Default scenario hash and name (`hash = 0x44A13EDA`, `name = 'Stand Weed Wacker Ground (Male)'`). |

## Usage

- **PROPS:** pick a model from the catalog (search/group filter) or type a model name/`0x...` key, then press **ADD**. For the selected prop choose a bone (dropdown or manual tag), clone it, or remove it.
- **TRANSFORM:** move/rotate using number fields, sliders, `−`/`+` buttons or the gizmo axes; pick a step size.
- **CAMERA / ANIM:** tune the orbit camera; in **ANIMATION** mode search the catalog and click a clip; in **SCENARIO** mode pick a scenario/group or enter a hash and start it.
- **EXPORT:** choose a format (Lua / JSON / native / values / emote), then copy it and paste it into your resource. Save/load the scene with the KVP buttons.
- **HIDE UI / TEST:** check the props and animation in the world; run the command again to return to the panel, or press `Esc` to close the session.

## Export formats

| Format | What you get |
| --- | --- |
| `lua` | `ATTACHMENTS` table with `model`, `boneName`, `boneTag`, `boneIndex`, `pos` and `rot` per prop, plus an `anim` table (mode, dict, name, speed, scenario hash/name). |
| `json` | Versioned JSON object (`version: 1`) with the `props` array and `anim` object. |
| `native` | Ready-to-paste `CreateObject` / `GetEntityBoneIndexByName` / `AttachEntityToEntity` snippet per prop. |
| `values` | Plain-text summary lines: model, bone name/tag/index, position and rotation. |
| `emote` | Lua table (`return { ... }`) with animation/scenario data and the props used. |

Copying places the text on the clipboard and prints it to the resource console (F8 / server log).

## Files

- `fxmanifest.lua` — resource manifest
- `config.lua` — all settings (language, branding, command, ACE, models, bones, camera, steps, history, scenario)
- `locales.lua` — EN/SR translations for Lua messages and the eyebrow
- `server.lua` — command registration and ACE check
- `client.lua` — session, props, attachment, camera, animations/scenarios, KVP, export, prop search
- `prop_catalog.lua` — prop catalog metadata (build, total, groups and counts)
- `data/props.tsv` — all 26,531 prop models (`name`, `group`, `kind`)
- `anim_catalog.lua` + `data/anim_*.tsv` — animation catalog (18 categories; `label` EN, `labelSr` SR)
- `scenarios_data.lua` — 752 scenarios
- `html/index.html`, `html/style.css`, `html/app.js`, `html/fonts/*` — NUI panel (EN/SR strings in `app.js`)
- `html/fonts/OFL-Barlow.txt`, `html/fonts/OFL-BarlowCondensed.txt` — font license texts

## Troubleshooting and notes

- The prop catalog is the full object list from the GTA VI build. If a model cannot be spawned as a prop in your build, the editor reports an error on add instead of creating an invisible object.
- Offsets and rotation are in the selected bone's space. If rotation looks inverted in your build, use negative values.
- Changing `Config.Language`, branding, command or ACE settings requires a resource/server restart to take effect.
- The command is meant to be used in game. Running it from the server console only prints a usage line.
- Animations are validated after loading; a missing dict/clip produces an error message rather than a T-pose. Speed is stored for export only.
- Custom NUI dropdowns are used on purpose; native `<select>` popups do not open reliably inside NUI.
- To share the resource, send the whole folder (or a zip). Everything needed is inside, including fonts and catalog data.
- Scene saves are stored in resource KVP under the key `scene_v1`.

## Credits / Third-Party Sources

Straight up: this resource stands on other people's data, fonts and ideas. Here is what came from where.

### ragetools/vi-data — object and animation data

- https://github.com/ragetools/vi-data (GTA VI data dumps, build `xboxsx-930`).
- `data/props.tsv`, `prop_catalog.lua`, `anim_catalog.lua` and `data/anim_*.tsv` are generated and reformatted from its `objects.json` and animation clip data (`animations.json` + `clips/`).
- No upstream code was copied — only the data was converted into Lua/TSV lookup tables. Thanks to ragetools and the vi-data contributors for dumping and sharing it.

### Kerosene via vimp-trainer — scenarios

- `scenarios_data.lua` was copied and adapted from `vimp-trainer/data/scenarios.lua` (from the `vimp-trainer` resource), which is generated from Kerosene's `src/animations_data.inc` (scenario labels and hashes only).
- Kerosene: https://github.com/ACDevkit/Kerosene — MIT License, Copyright (c) 2026 ACDevkit and the Kerosene contributors.
- So the scenario list is from **Kerosene, via vimp-trainer**. No Kerosene or vimp-trainer runtime code is included; only the scenario names, hashes and groups were reformatted as a Lua table.

### vimp-notify (Atomik0) — notifications, layout and fonts

- The optional notification integration calls `exports['vimp-notify']:Notify(...)` and falls back to console/chat when it is not running. `vimp-notify` is not required at runtime.
- The panel layout/palette conventions and the Barlow / Barlow Condensed font files came from the `vimp-notify` resource by Atomik0 (MIT License, Copyright (c) 2026 Atomik0).

### Barlow and Barlow Condensed fonts

- Font files in `html/fonts/`: Barlow and Barlow Condensed — Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow).
- Licensed under the SIL Open Font License 1.1; the license texts are distributed alongside the fonts as `html/fonts/OFL-Barlow.txt` and `html/fonts/OFL-BarlowCondensed.txt`.

### tgiann-prop-attach-editor — concept and inspiration

- The idea of a visual in-game prop attachment editor was inspired by `tgiann-prop-attach-editor` (concept/UX). No code from it was copied; the Lua/NUI implementation here is our own.

### VI:MP and community references

- https://github.com/VI-MP/VI-MP — platform docs, native wrappers and NUI conventions (`SendNUIMessage`, `RegisterNUICallback`, `SetNuiFocus`, KVP, commands/ACE, etc.).
- GTA VI and the VI:MP community for native names/hashes and reference material.

### Balkan Vice Roleplay

- Original resource code and adaptation for `dev_propattacheditor`.

## License and third-party notes

- There is currently no top-level `LICENSE` file for this resource's own code, so no license is asserted for it here. If you plan to redistribute or reuse the Lua/NUI code, ask first.
- Third-party data, code and fonts keep their own licenses and credits: `ragetools/vi-data` data, Kerosene scenarios (MIT, via vimp-trainer), `vimp-notify` (MIT, Atomik0) and the Barlow fonts (SIL OFL 1.1).
- If you redistribute the folder, keep the font license files (`html/fonts/OFL-Barlow.txt`, `html/fonts/OFL-BarlowCondensed.txt`) with the fonts and leave this Credits section intact.
