<div align="center"><img alt="Bloodborne Save Editor Enhanced logo" src="./assets/icon.webp" width="300px"></div>
<h1 align="center">Bloodborne Save Editor Enhanced</h1>
<p align="center">
  <a href="https://github.com/Rival99900/Bloodborne-save-editor-enhanced/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/Rival99900/Bloodborne-save-editor-enhanced/total"></a>
  <a href="https://github.com/Rival99900/Bloodborne-save-editor-enhanced/releases/latest"><img alt="Downloads of the latest release" src="https://img.shields.io/github/downloads-pre/Rival99900/Bloodborne-save-editor-enhanced/latest/total"></a>
  <a href="https://github.com/Rival99900/Bloodborne-save-editor-enhanced/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/Rival99900/Bloodborne-save-editor-enhanced?display_name=tag&sort=semver&color=37B700"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-2f6f9f">
  <img alt="Ubuntu/Linux x64" src="https://img.shields.io/badge/platform-Ubuntu%2FLinux%20x64-f28c28">
  <a href="LICENSE"><img alt="License: GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-c8b364"></a>
</p>

<p align="center">
  <a href="https://ko-fi.com/rival960" target="_blank"><img height="36" src="https://storage.ko-fi.com/cdn/kofi5.png?v=6" alt="Support Rival960 on Ko-fi"></a>
</p>

<p align="center"><em>A passion-driven modernisation of the original Bloodborne save editor: clearer, safer and more comfortable advanced save editing.</em></p>

> [!IMPORTANT]
> **To use this save editor on PlayStation you first need to decrypt your Bloodborne save.** If you don't know how, see the [wiki of the original project](https://github.com/Noxde/Bloodborne-save-editor/wiki/How-to-decrypt-a-save).

> [!NOTE]
> If you use this with **shadPS4**, saves are located in `shadPS4/user/savedata/1/GAMEID/SPRJ0005/`.
> Depending on your copy of Bloodborne, `GAMEID` is one of `CUSA00900`, `CUSA03173`, `CUSA00207` or `CUSA01363`.

**Bloodborne Save Editor Enhanced** builds on the [Bloodborne Save Editor by Noxde](https://github.com/Noxde/Bloodborne-save-editor) with a cleaner interface, safer save workflows, complete Gem and Rune editing and many quality-of-life tools. See [Credits](#credits-and-license).

## Contents

- [What's new in v0.8.0](#whats-new-in-v080)
- [Features](#features)
- [Download](#download)
- [Save safety](#save-safety)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Automatic updates](#automatic-updates)
- [Development](#development)
- [Support the people behind it](#support-the-people-behind-it)
- [Credits and license](#credits-and-license)

## What's new in v0.8.0

- **World** pages:
  - **Chalices**: put any of the 458 catalogued dungeons on the six altars of the Hunter's Dream, check a glyph, and keep the dungeons reported to crash behind a confirmation.
  - **Shortcuts**: open or lock the 65 doors, levers and lifts by area, on a map of each area.
  - **NPCs**: read the quest flags of 24 characters, with research notes; writing stays behind an unlock.
- **Character copy** (Tools): every slot of `userdata0010` with its name and level. Copy the open character to an empty slot, **move**, **delete** or **edit** another one in a second editor window, and see its level, attributes, Inventory and Storage (with pictures) and progression.
- **Hex editor** (Tools): every byte of the save, with known regions, search and checked writes, reachable from an item with **View bytes**.
- **Research catalogue** in **Add an item**: items, gestures and cut content found in the game files, behind a confirmation.
- Items without a picture in the game files (cut content) show **?**.
- See the [CHANGELOG](CHANGELOG.md) for every release.

> [!TIP]
> Edits stay in memory until you select **Save changes** (`Ctrl+S`). The **Change log** in the header lets you review, undo and redo them first.

## Features

<details>
<summary><b>Overview of the editor</b></summary>
<img src="./assets/overview.webp" alt="Overview of the editor"/>
</details>

### Inventory and Storage

- Automatic backup when a save is opened, filters, text and effect search, favorites and live free-slot counters.
- Add compatible items, keys, chalices, weapons, armor, Gems and Runes; weapon and armor replacement keeps their slot data.

<details>
<summary>Change items amount.</summary>
<img src="./assets/itemAmount.webp" alt="Changing an item amount"/>
</details>
<details>
<summary>Add items, weapons and armor.</summary>
<img src="./assets/addItems.webp" alt="Adding items"/>
</details>
<details>
<summary>Transform items, weapons and armor.</summary>
<img src="./assets/transform.webp" alt="Transforming items"/>
</details>
<details>
<summary>Favorites and search.</summary>
<img src="./assets/addFavorites.webp" alt="Adding favorites"/>
</details>
<details>
<summary>Research catalogue: items and cut content from the game files.</summary>
<img src="./assets/research.webp" alt="Research catalogue"/>
</details>
<details>
<summary>Bulk actions: move Gems/Runes, weapons to +10, open Gem slots, refill consumables, export and import.</summary>
<img src="./assets/bulkActions.webp" alt="Bulk actions"/>
</details>

### Gems and Runes

- Edit the shape, the rating and the six effects of any Gem or Rune, with validated combinations.
- **Gem Forge** and **Rune Forge**: built-in presets, a six-effect custom builder and a shared **My presets** library with JSON import/export.

<details>
<summary>Edit Gems and Runes.</summary>
<img src="./assets/editGemsRunes.webp" alt="Editing Gems and Runes"/>
</details>
<details>
<summary>Gem Forge and Rune Forge.</summary>
<img src="./assets/gemRuneForge.webp" alt="Gem Forge and Rune Forge"/>
</details>
<details>
<summary>Edit weapon and armor Gem slots.</summary>
<img src="./assets/gemSlots.webp" alt="Editing Gem slots"/>
</details>

### Character and progression

<details>
<summary>Change character attributes, with presets and a consistency check.</summary>
<img src="./assets/stats.webp" alt="Editing stats"/>
</details>
<details>
<summary>Change Blood Echoes, Insight, gender, origin, voice and position.</summary>
<img src="./assets/character.webp" alt="Editing the character"/>
</details>
<details>
<summary>Teleport to any lamp and turn lamps on or off.</summary>
<img src="./assets/teleport.webp" alt="Teleporting"/>
</details>
<details>
<summary>Kill or revive bosses.</summary>
<img src="./assets/bosses.webp" alt="Boss timeline"/>
</details>
<details>
<summary>Set flags.</summary>
<img src="./assets/flags.webp" alt="Flags"/>
</details>
<details>
<summary>NPC quest flags, with research notes.</summary>
<img src="./assets/npcs.webp" alt="NPC quest flags"/>
</details>

### World

<details>
<summary>Chalice altars: put a known dungeon on any altar.</summary>
<img src="./assets/chalices.webp" alt="Chalice altars"/>
</details>
<details>
<summary>Shortcuts: doors, levers and lifts by area, on the area map.</summary>
<img src="./assets/shortcuts.webp" alt="Shortcuts"/>
</details>

### Tools, patches and interface

<details>
<summary>Tools: trophy assistant, Gem finder and save comparison.</summary>
<img src="./assets/tools.webp" alt="Tools page"/>
</details>
<details>
<summary>Offline Apollo patches for CUSA00207 and CUSA00900, with byte previews.</summary>
<img src="./assets/patch.webp" alt="Patches"/>
</details>
<details>
<summary>Change log with Undo and Redo.</summary>
<img src="./assets/changelog.webp" alt="Change log"/>
</details>
<details>
<summary>14 interface languages.</summary>
<img src="./assets/language.webp" alt="Language selection"/>
</details>
<details>
<summary>Hex editor: regions, search and checked writes.</summary>
<img src="./assets/hexEditor.webp" alt="Hex editor"/>
</details>
<details>
<summary>Character copy: copy, move, edit, delete and inspect the character slots.</summary>
<img src="./assets/characterSlots.webp" alt="Character slots"/>
</details>

| Area | What is included |
| --- | --- |
| **PS4 / PS5 over FTP** | GoldHEN on PS4 (port 2121) or etaHEN on PS5 (port 1337): open, send back (checked by reading the file back), import or delete a save. The console's version is kept locally before any replacement. |
| **File menu** | Recent saves, drag and drop, keyboard shortcuts (`F1`) and a backup history of dated copies in `<file>.backups/`. |
| **Several saves at once** | **Character copy → Edit** opens another character in a second editor window, with its own changes and Undo history. |
| **Apollo compatibility** | Detects the LF-to-CRLF expansion seen in some decrypted transfers, repairs the in-memory copy and keeps the untouched source in `.bak`. |
| **Languages** | English, French, Italian, German, Spanish, Dutch, Polish, Russian, Danish, Norwegian Bokmål, Finnish, Swedish, Turkish and Portuguese (Portugal). |

## Download

Download the latest package from the [Releases page](https://github.com/Rival99900/Bloodborne-save-editor-enhanced/releases): a **Windows x64 installer** (`.exe` and `.msi`), an **Ubuntu/Linux x64 AppImage**, signed updater metadata and a `SHA256SUMS.txt` checksum manifest.

| Step | What to do |
| --- | --- |
| **1. Prepare your save** | Use an already decrypted Bloodborne save and make an independent copy before editing. |
| **2. Install** | Run the Windows installer or the AppImage from the Releases page. |
| **3. Open** | Select **Open save** or press `Ctrl+O`. |
| **4. Edit carefully** | Review every change in the editor before selecting **Confirm**. |
| **5. Save and test** | Press `Ctrl+S`, keep the automatic `.bak` backup, and test the save in game. |

## Save safety

The editor creates a `.bak` backup when a save is opened and dated copies in `<file>.backups/`. Composite operations (bulk actions, imports, additions) are checked on a copy first: if one step is refused, the open save is left unchanged.

> [!WARNING]
> This application edits save data. Keep the `.bak` backup and an independent copy of your decrypted save until you have checked the result in game. Avoid editing saves intended for online play. You remain responsible for every modification made to your save.

## Keyboard shortcuts

| Action | Shortcut or control |
| --- | --- |
| Open a decrypted save | `Ctrl+O` |
| Save changes | `Ctrl+S` |
| Undo / Redo an in-memory change | `Ctrl+Z` / `Ctrl+Y` or `Ctrl+Shift+Z` |
| Show every shortcut | `F1` |
| Move in the Inventory/Storage list | Focus the list, then `↑` `↓` `Page Up` `Page Down` `Home` `End` |
| Close a dialog | `Escape`, the close button, or a click outside the window |
| Zoom the interface | `Ctrl` + `+`, `Ctrl` + `-`, or `Ctrl` + `0` |

## Automatic updates

The desktop application checks the signed `latest.json` manifest of the `main` branch at start-up. When a newer version is available it shows an update dialog, downloads the package, verifies its Tauri signature with the public key packaged in the application, installs it and restarts.

<details>
<summary>How release summaries and signatures are produced</summary>

Update-dialog summaries live in `src/i18n/releaseSummaries.json`: edit `default` for the reusable sentence, or add a complete language map under `versions["x.y.z"]` (without the `v` prefix). The release workflow writes these translations to `localized_notes` in the updater manifest and keeps `notes` as plain English for older clients.

The workflow builds the Windows NSIS and MSI installers and the Ubuntu/Linux AppImage, their `.sig` files and a combined `latest.json` manifest that contains the **signature content** (required by Tauri v2). `SHA256SUMS.txt` is published for manual checks.

</details>

> [!CAUTION]
> Never put `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` or `RELEASE_TOKEN` in the source tree, an issue, a release note or a log. They are read only inside the GitHub Actions runner.

## Development

This project uses **Tauri v2**, **React** and **Vite**.

```bash
npm install
npm run lint       # ESLint
npm test           # Vitest
npm run validate   # project checks (translations, features, release notes)
npm run format     # Prettier: one property per line, nested CSS rules
npm run test:ui    # interface tests (Playwright, fake backend)
npm run readme:record  # README animations in assets/ (needs ffmpeg with libwebp)
npm run tauri -- build
```

```bash
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test --all-targets
```

<details>
<summary>Release procedure</summary>

1. Update the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json` together, add `.github/release-notes/vX.Y.Z.md` and run `npm run changelog`.
2. Validate locally with the commands above.
3. Push to `main` with `[release]` in the commit message: the workflow reads the version from `package.json`, builds, signs and publishes the release. `[refresh]` rebuilds the assets of an existing release. If a push does not start the workflow, run **Publish signed desktop release** by hand with the tag and **New release** checked.

The workflow requires these repository secrets:

| Secret | Purpose |
| --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | The complete, unmodified Tauri private signing key. |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | The password associated with the signing key. |
| `RELEASE_TOKEN` | A fine-grained personal token with Contents read/write access, used to publish releases. |

</details>

## Support the people behind it

This editor exists thanks to the work of several people. If it saved you some time, you can support them directly:

<div align="center">
<table>
  <tr>
    <td align="center" width="33%">
      <p><b>Rival960</b><br><em>Bloodborne Save Editor Enhanced</em></p>
      <p>
      <a href="https://ko-fi.com/rival960" target="_blank"><img height="32" src="https://storage.ko-fi.com/cdn/kofi5.png?v=6" alt="Support Rival960 on Ko-fi"></a>
      </p>
    </td>
    <td align="center" width="33%">
      <p><b>Noxde</b><br><em>original <a href="https://github.com/Noxde/Bloodborne-save-editor">Bloodborne Save Editor</a></em></p>
      <p>
      <a href="https://ko-fi.com/R5R8106WUY" target="_blank"><img height="32" src="https://storage.ko-fi.com/cdn/kofi5.png?v=6" alt="Support Noxde on Ko-fi"></a>
      </p>
    </td>
    <td align="center" width="33%">
      <p><b>bucanero</b><br><em><a href="https://github.com/bucanero/apollo-ps4">Apollo Save Tool</a> and its patch catalogs</em></p>
      <p>
      <a href="https://patreon.com/dparrino" target="_blank"><img height="26" src="https://img.shields.io/badge/Patreon-dparrino-F96854?style=for-the-badge&logo=patreon&logoColor=white" alt="Support bucanero on Patreon"></a>
      <a href="https://www.paypal.me/bucanerodev" target="_blank"><img height="26" src="https://img.shields.io/badge/PayPal-bucanerodev-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="Support bucanero on PayPal"></a>
      </p>
    </td>
  </tr>
</table>
</div>

[valentinoamato](https://github.com/valentinoamato), [Argagaes](https://github.com/Argagaes) and [Yharnam Together](https://bloodborne.seamlesscoop.dev) have no donation page: a star on their projects is the best thanks.

## Credits and license

This project is distributed under the [GPL-3.0](LICENSE). It is derived from the original work by [Noxde](https://github.com/Noxde/Bloodborne-save-editor) and continues under the same open-source license.

> [!NOTE]
> **Thanks** to [Noxde](https://github.com/Noxde) for the original project, to [valentinoamato](https://github.com/valentinoamato) for the upstream [weapon and armor insertion method](https://github.com/Noxde/Bloodborne-save-editor/commit/84adcfaba099d4d54ba98ae9c069fe77228706e9) and its [GA-slot correction](https://github.com/Noxde/Bloodborne-save-editor/commit/f562c2893a4efdf3b281dc21dc89845c080d8d34), and to [Argagaes](https://github.com/Argagaes) for the [lamp table](https://github.com/Noxde/Bloodborne-save-editor/pull/67) used by **Character → Lamp control** and for [bloodborne-save-editor-tool](https://github.com/Argagaes/bloodborne-save-editor-tool) (GPL-3.0): chalice catalogue and altar layout, shortcut table, NPC quest flags and slot table. The chalice catalogue also draws on Noxde's Chalice Editor; the shortcut maps were rendered from the game's area files by Yharnam Together; the Research catalogue item names come from the game files. The Patch catalogs come from [Apollo](src-tauri/resources/patches/NOTICE.md).
