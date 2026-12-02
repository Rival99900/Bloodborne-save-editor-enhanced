// Fake Tauri backend for the interface tests: answers every invoke() from
// fixtures, and records the calls in window.__MOCK_CALLS__.
(() => {
  const data = window.__MOCK_DATA__;
  let cb = 1;
  window.__MOCK_CALLS__ = [];
  const now = Math.floor(Date.now() / 1000);
  window.__TAURI_INTERNALS__ = {
    metadata: {
      currentWindow: { label: "main" },
      currentWebview: { windowLabel: "main", label: "main" },
    },
    transformCallback: (fn) => {
      const id = cb++;
      window[`_${id}`] = fn;
      return id;
    },
    unregisterCallback: () => {},
    convertFileSrc: (p) => p,
    invoke: async (cmd, args) => {
      window.__MOCK_CALLS__.push([cmd, args]);
      if (cmd === "plugin:dialog|open")
        return window.__OPEN_PATH__ ?? "/home/hunter/saves/userdata0000";
      if (cmd === "plugin:dialog|save") return window.__SAVE_PATH__ ?? null;
      if (cmd === "read_text_document") return window.__IMPORT_TEXT__ ?? "";
      if (cmd === "add_direct_equipment")
        return { save: structuredClone(data.make_save), article: null };
      // Save handed to a second editor window (Character copy → Edit).
      if (cmd === "take_startup_save") {
        const path = window.__STARTUP_SAVE__ ?? null;
        window.__STARTUP_SAVE__ = null;
        return path;
      }
      if (cmd === "write_text_document") {
        window.__WRITTEN__ = args;
        return null;
      }
      if (cmd === "inspect_save") {
        await new Promise((r) => setTimeout(r, 700));
      }
      if (cmd === "inspect_save") {
        const s = structuredClone(data.make_save);
        if (String(args.path).includes("after")) {
          s.stats[0].value += 5;
          s.inventory.articles.Consumable[0].amount += 3;
        }
        return s;
      }
      if (cmd === "import_container") {
        window.__IMPORT_ARGS__ = args;
        return new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                save: structuredClone(data.make_save),
                report: {
                  items_added: 1,
                  items_updated: 2,
                  equipment_added: 1,
                  upgrades_added: 3,
                  gems_equipped: 5,
                  unchanged: 4,
                },
              }),
            800,
          ),
        );
      }
      if (cmd === "set_infinite_consumables") {
        const s = structuredClone(data.make_save);
        if (args.enable)
          for (const it of s.inventory.articles.Consumable)
            if (it.id === 1000 || it.id === 900) it.first_part = 0xb0000000;
        return { save: s, changed: 2 };
      }
      if (cmd === "plugin:path|basename")
        return String(args?.path ?? "")
          .split("/")
          .pop();
      if (cmd.startsWith("plugin:")) return null;
      if (cmd === "get_isz") return [0, 0];
      if (cmd === "get_playtime") return 123456;
      if (cmd === "list_backups")
        return [0, 1, 2].map((i) => ({
          path: `/home/hunter/saves/userdata0000.backups/backup-${now - i * 3600}.bak`,
          file_name: `backup-${now - i * 3600}.bak`,
          created: now - i * 3600,
          size: 1310720,
        }));
      if (cmd === "get_lamp_flags") {
        window.__LAMPS__ ??= Array.from({ length: 44 }, (_, i) => i < 12);
        return [...window.__LAMPS__];
      }
      if (cmd === "set_lamp_flags") {
        const cat = window.__LAMP_CAT__ ?? [];
        for (const c of args.changes) {
          const i = cat.findIndex((l) => l.eventFlag === c.eventFlag);
          if (i >= 0) window.__LAMPS__[i] = c.enabled;
        }
        return [...window.__LAMPS__];
      }
      // World pages and byte editor (v0.8.0).
      if (data.world) {
        const world = data.world;
        window.__ALTARS__ ??= structuredClone(world.altars);
        window.__SHORTCUTS__ ??= [...world.shortcutStates];
        window.__BYTES__ ??= Uint8Array.from(world.bytes.match(/../g), (h) => parseInt(h, 16));
        const bytes = window.__BYTES__;
        if (cmd === "return_chalice_dungeons") return world.dungeons;
        if (cmd === "get_altars") return structuredClone(window.__ALTARS__);
        if (cmd === "set_altar") {
          const dungeon = world.dungeons[args.index];
          if (dungeon.category === "research_crash" && !args.allowCrash)
            throw "This dungeon is reported to crash the game.";
          window.__ALTARS__[args.slot - 1] = {
            ...window.__ALTARS__[args.slot - 1],
            empty: false,
            dungeon: args.index,
          };
          return structuredClone(window.__ALTARS__);
        }
        if (cmd === "return_shortcuts") return world.shortcuts;
        if (cmd === "get_shortcut_states") return [...window.__SHORTCUTS__];
        if (cmd === "set_shortcuts") {
          for (const change of args.changes) {
            const i = world.shortcuts.findIndex((s) => s.eventFlag === change.eventFlag);
            window.__SHORTCUTS__[i] = change.open;
          }
          return [...window.__SHORTCUTS__];
        }
        if (cmd === "get_byte_map") return world.byteMap;
        window.__FLAGS__ ??= { ...world.eventFlags };
        if (cmd === "return_npc_quests") return world.npcQuests;
        if (cmd === "get_event_flags") return args.flags.map((id) => window.__FLAGS__[id] ?? null);
        if (cmd === "set_event_flags") {
          for (const change of args.changes) window.__FLAGS__[change.flag] = change.on;
          return null;
        }
        if (cmd === "return_research_catalog") return world.research;
        // Slots: 0 open character, 1 and 3 with their files, 2 without its
        // file, 4 a file without a slot entry.
        window.__SLOTS__ ??= Array.from({ length: 10 }, (_, slot) => ({
          slot,
          occupied: [0, 1, 2, 3].includes(slot),
          name: ["Hunter", "Second", "Away", "Third"][slot] ?? "",
          fileExists: [0, 1, 3, 4].includes(slot),
          level: [30, 120, 70, 9][slot] ?? null,
        }));
        const slotList = window.__SLOTS__;
        if (cmd === "read_save_slots") return { source: 0, slots: structuredClone(slotList) };
        if (cmd === "copy_character_slot") {
          Object.assign(slotList[args.target], { ...slotList[0], slot: args.target });
          return `/saves/userdata000${args.target}`;
        }
        if (cmd === "move_character_slot") {
          Object.assign(slotList[args.to], { ...slotList[args.from], slot: args.to });
          Object.assign(slotList[args.from], { occupied: false, name: "", level: null });
          slotList[args.from].fileExists = false;
          return `/saves/userdata000${args.to}`;
        }
        if (cmd === "delete_character_slot") {
          const kept = slotList[args.slot].fileExists;
          Object.assign(slotList[args.slot], {
            occupied: false,
            name: "",
            level: null,
            fileExists: false,
          });
          return kept ? `/saves/userdata000${args.slot}.deleted-1.bak` : null;
        }
        if (cmd === "open_character_slot") return null;
        if (cmd === "preview_bloodborne_patches") return structuredClone(world.patchPreview.review);
        if (cmd === "inspect_character_slot")
          return { save: structuredClone(data.make_save), world: structuredClone(world.slotWorld) };
        if (cmd === "read_save_bytes")
          return [...bytes.slice(args.offset, Math.min(bytes.length, args.offset + args.length))];
        if (cmd === "find_save_bytes") {
          const p = args.pattern;
          const at = (i) => p.every((b, j) => bytes[i + j] === b);
          const last = bytes.length - p.length;
          if (args.backwards) {
            for (let i = args.from - 1; i >= 0; i--) if (at(i)) return i;
            for (let i = last; i >= args.from; i--) if (at(i)) return i;
          } else {
            for (let i = args.from + 1; i <= last; i++) if (at(i)) return i;
            for (let i = 0; i <= args.from; i++) if (at(i)) return i;
          }
          return null;
        }
        if (cmd === "locate_save_record")
          return world.byteMap.regions.find((r) => r.key === "inventory")?.start ?? null;
        if (cmd === "write_save_bytes") {
          if (args.data.length > 256) throw "hex.errors.length";
          bytes.set(args.data, args.offset);
          return structuredClone(data.make_save);
        }
      }
      if (cmd === "ps4_ftp_find_saves")
        return [
          "/data/apollo/1ce41b0d/CUSA00900",
          "/mnt/usb0/PS4/APOLLO/1ce41b0d_CUSA00900_SPRJ0005",
        ];
      if (cmd === "ps4_ftp_list") {
        const d = args.dir;
        const rows = [
          { name: "sce_sys", path: `${d}/sce_sys`, is_dir: true, size: 0, is_save: false },
        ];
        for (let i = 0; i < 10; i++)
          rows.push({
            name: `userdata000${i}`,
            path: `${d}/userdata000${i}`,
            is_dir: false,
            size: 1310720,
            is_save: true,
          });
        rows.push(
          {
            name: "payload.elf",
            path: `${d}/payload.elf`,
            is_dir: false,
            size: 40960,
            is_save: false,
          },
          {
            name: "exploit.js",
            path: `${d}/exploit.js`,
            is_dir: false,
            size: 2048,
            is_save: false,
          },
          { name: "tool.py", path: `${d}/tool.py`, is_dir: false, size: 900, is_save: false },
        );
        return rows;
      }
      if (cmd === "ps4_ftp_delete")
        return "/home/hunter/.cache/ps4/userdata0003.backups/backup-1.bak";
      if (cmd === "ps4_ftp_import") return `${args.dir}/${args.name ?? "userdata0000"}`;
      if (cmd === "upgrade_all_weapons")
        return { save: structuredClone(data.make_save), upgraded: 3, skipped: 1 };
      if (cmd === "open_all_weapon_slots")
        return { save: structuredClone(data.make_save), weapons: 2, slots: 4 };
      if (cmd === "refill_vials_and_bullets")
        return { save: structuredClone(data.make_save), changed: 2 };
      if (cmd === "compare_npc_flag_regions")
        return [
          { rel_offset: 1678, before_value: 0, after_value: 32 },
          { rel_offset: 4127, before_value: 1, after_value: 3 },
          { rel_offset: 9001, before_value: 128, after_value: 0 },
        ];
      if (cmd === "move_upgrades") {
        const s = structuredClone(data.make_save);
        return { save: s, moved: args.indices.length };
      }
      if (cmd === "change_weapon_level")
        return { save: structuredClone(data.make_save), weapon: null };
      if (cmd in data) return structuredClone(data[cmd]);
      return structuredClone(data.make_save);
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
})();
