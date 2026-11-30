// README scenes only: on top of the fake backend of the interface tests
// (tests/ui/tauri-mock.js), edits change the fixture save so each animation
// shows its result (amounts, added and transformed items, stats, bosses).
(() => {
  const internals = window.__TAURI_INTERNALS__;
  const base = internals.invoke;
  const data = window.__MOCK_DATA__;
  const save = () => data.make_save;
  const clone = () => structuredClone(save());
  const container = (isStorage) => (isStorage ? save().storage : save().inventory);
  const catalogs = [
    ["Consumable", data.return_items.consumable],
    ["Material", data.return_items.material],
    ["Key", data.return_items.key],
    ["Chalice", data.return_items.chalice],
    ["RightHand", data.return_weapons.rightHand],
    ["LeftHand", data.return_weapons.leftHand],
    ["Armor", data.return_armors],
  ];
  const findCatalog = (id) => {
    for (const [type, list] of catalogs) if (list?.[id]) return [type, list[id]];
    return [null, null];
  };
  const articles = (isStorage) => Object.values(container(isStorage).articles).flat();

  internals.invoke = async (cmd, args = {}) => {
    if (cmd === "edit_quantity") {
      const article = articles(args.isStorage).find(
        (entry) => entry.number === args.number && entry.id === args.id,
      );
      if (article) article.amount = args.value;
      window.__MOCK_CALLS__.push([cmd, args]);
      return clone();
    }
    if (cmd === "add_item") {
      const [type, info] = findCatalog(args.id);
      if (type) {
        const list = (container(args.isStorage).articles[type] ??= []);
        const all = articles(args.isStorage);
        list.unshift({
          number: Math.max(...all.map((entry) => entry.number)) + 1,
          id: args.id,
          first_part: 0,
          second_part: 0,
          amount: args.quantity ?? 1,
          info: { ...info, extra_info: null },
          article_type: type,
          type_family: "Item",
          slots: null,
          index: Math.max(...all.map((entry) => entry.index)) + 1,
        });
      }
      window.__MOCK_CALLS__.push([cmd, args]);
      return clone();
    }
    if (cmd === "transform_item") {
      const article = articles(args.isStorage).find((entry) => entry.index === args.index);
      const [, info] = findCatalog(args.newId);
      if (article && info) {
        article.id = args.newId;
        article.info = { ...article.info, ...info };
      }
      window.__MOCK_CALLS__.push([cmd, args]);
      return clone();
    }
    if (cmd === "edit_stat") {
      const stat = save().stats.find((entry) => entry.rel_offset === args.relOffset);
      if (stat) stat.value = args.value;
      window.__MOCK_CALLS__.push([cmd, args]);
      return clone();
    }
    if (cmd === "set_flag") {
      for (const boss of save().bosses)
        for (const flag of boss.flags)
          if (flag.rel_offset === args.offset) flag.current_value = args.newValue;
      window.__MOCK_CALLS__.push([cmd, args]);
      return clone();
    }
    return base(cmd, args);
  };
})();
