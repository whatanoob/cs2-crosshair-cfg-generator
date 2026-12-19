(function (root) {
  "use strict";

  const ALPHABET = "ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789";
  const BASE = BigInt(ALPHABET.length);
  const CODE_RE = /^CS\S{44}$/;
  const PAYLOAD_BYTES = 32;

  function sumBytes(bytes) {
    let total = 0;
    for (let i = 0; i < bytes.length; i++) {
      total += bytes[i];
    }
    return total;
  }

  function formatFloat(value) {
    return String(Number(value.toFixed(2)));
  }

  /**
   * Decodes a CS2 crosshair share code (CS + 44 base-57 chars).
   */
  function decodeCrosshairCode(rawCode) {
    if (typeof rawCode !== "string") return null;
    const code = rawCode.trim();
    if (!CODE_RE.test(code)) return null;

    let acc = 0n;
    for (let i = code.length - 1; i >= 2; i--) {
      const idx = ALPHABET.indexOf(code[i]);
      if (idx < 0) return null;
      acc = acc * BASE + BigInt(idx);
    }

    if (acc >> BigInt(PAYLOAD_BYTES * 8)) return null;

    const bytes = new Array(PAYLOAD_BYTES).fill(0);
    for (let i = PAYLOAD_BYTES - 1; i >= 0; i--) {
      bytes[i] = Number(acc & 0xffn);
      acc >>= 8n;
    }

    const rawHeight = bytes[2] | (bytes[3] << 8);
    if (
      bytes[1] !== 1 ||
      rawHeight === 0 ||
      bytes[0] !== sumBytes(bytes.slice(1)) % 256
    ) {
      return null;
    }

    const packed =
      (bytes[18] | (bytes[19] << 8) | (bytes[20] << 16) | (bytes[21] << 24)) >>>
      0;
    const signedGap = ((bytes[14] | (bytes[15] << 8)) << 16) >> 16;

    return {
      screenHeight: Math.max(240, rawHeight),
      style: Math.min(9, bytes[4] & 31),
      followRecoil: (bytes[4] & 32) !== 0,
      dot: (bytes[4] & 64) !== 0,
      tStyle: (bytes[4] & 128) !== 0,
      outlineMode: Math.min(2, bytes[13] >> 6),
      gap: Math.min(3840, Math.max(-3840, signedGap)),
      thickness: Math.min(32, bytes[13] & 63),
      length: bytes[16],
      spreadLimit: bytes[17],
      color: [bytes[5], bytes[6], bytes[7], bytes[8]],
      outlineColor: [bytes[9], bytes[10], bytes[11], bytes[12]],
      splitDistance: packed & 127,
      innerSplitAlpha: Math.min(100, (packed >>> 7) & 127) / 100,
      outerSplitAlpha: Math.min(70, (packed >>> 14) & 127) / 100 + 0.3,
      splitRatio: Math.min(100, (packed >>> 21) & 127) / 100,
      scopeUsesColor: ((packed >>> 28) & 1) !== 0,
      scopeDotScale: Math.min(190, bytes[22]) / 100 + 0.1,
    };
  }

  /**
   * Formats decoded settings into sorted CS2 console commands.
   */
  function crosshairToConVars(settings) {
    return [
      `cl_crosshair_drawoutline ${settings.outlineMode}`,
      `cl_crosshair_dynamic_maxdist_splitratio ${formatFloat(settings.splitRatio)}`,
      `cl_crosshair_dynamic_splitalpha_innermod ${formatFloat(settings.innerSplitAlpha)}`,
      `cl_crosshair_dynamic_splitalpha_outermod ${formatFloat(settings.outerSplitAlpha)}`,
      `cl_crosshair_dynamic_splitdist ${settings.splitDistance}`,
      `cl_crosshair_dynamic_spread_limit ${settings.spreadLimit}`,
      `cl_crosshair_gap ${settings.gap}`,
      `cl_crosshair_length ${settings.length}`,
      `cl_crosshair_recoil ${Number(settings.followRecoil)}`,
      `cl_crosshair_t ${Number(settings.tStyle)}`,
      `cl_crosshair_thickness ${settings.thickness}`,
      `cl_crosshaircolor_a ${settings.color[3]}`,
      `cl_crosshaircolor_b ${settings.color[2]}`,
      `cl_crosshaircolor_g ${settings.color[1]}`,
      `cl_crosshaircolor_r ${settings.color[0]}`,
      `cl_crosshairdot ${Number(settings.dot)}`,
      `cl_crosshairoutline_a ${settings.outlineColor[3]}`,
      `cl_crosshairoutline_b ${settings.outlineColor[2]}`,
      `cl_crosshairoutline_g ${settings.outlineColor[1]}`,
      `cl_crosshairoutline_r ${settings.outlineColor[0]}`,
      `cl_crosshairstyle ${settings.style}`,
      `cl_ironsight_usecrosshaircolor ${Number(settings.scopeUsesColor)}`,
      `cl_ironsight_dot_scale ${formatFloat(settings.scopeDotScale)}`,
    ];
  }

  // ---------------------------------------------------------------------
  // Variables: values stored in the crosshair code, usable in the text of a field
  // as $Name$ (for example "x$Height$"). Names are not case-sensitive. Text that
  // looks like a variable but isn't one of these stays as ordinary text.
  // ---------------------------------------------------------------------

  const VARIABLES = [
    { name: "Code", description: "The crosshair share code" },
    { name: "Height", description: "Screen height the code was made for, in pixels" },
    { name: "Style", description: "Crosshair style (cl_crosshairstyle)" },
    { name: "Gap", description: "Gap (cl_crosshair_gap)" },
    { name: "Length", description: "Length (cl_crosshair_length)" },
    { name: "Thickness", description: "Thickness (cl_crosshair_thickness)" },
    { name: "Outline", description: "Outline (cl_crosshair_drawoutline: 0, 1 or 2)" },
    { name: "Dot", description: "Center dot (1 = on, 0 = off)" },
    { name: "TStyle", description: "T style (1 = on, 0 = off)" },
    { name: "Recoil", description: "Follows recoil (1 = on, 0 = off)" },
    { name: "Color", description: "Color as R G B" },
    { name: "Alpha", description: "Color alpha, 0 to 255" },
    { name: "Date", description: "Today's date, when the file is made (YYYY-MM-DD)" },
  ];

  const VARIABLE_NAMES = new Map(VARIABLES.map((v) => [v.name.toLowerCase(), v.name]));
  const VARIABLE_RE = /\$([A-Za-z]+)\$/g;

  function formatDate(now) {
    const two = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  }

  /**
   * The values the variables have: everything from the decoded code (null if
   * there is none yet), plus the date, which is always known.
   */
  function variableValues(settings, code, now = new Date()) {
    const values = { Date: formatDate(now) };
    if (!settings) return values;
    return Object.assign(values, {
      Code: String(code ?? ""),
      Height: String(settings.screenHeight),
      Style: String(settings.style),
      Gap: String(settings.gap),
      Length: String(settings.length),
      Thickness: String(settings.thickness),
      Outline: String(settings.outlineMode),
      Dot: settings.dot ? "1" : "0",
      TStyle: settings.tStyle ? "1" : "0",
      Recoil: settings.followRecoil ? "1" : "0",
      Color: settings.color.slice(0, 3).join(" "),
      Alpha: String(settings.color[3]),
    });
  }

  /** Splits text into ordinary text and variables: [{ type, text } | { type, name, raw }]. */
  function parseTemplate(template) {
    const text = String(template ?? "");
    const parts = [];
    let last = 0;
    for (const match of text.matchAll(VARIABLE_RE)) {
      const name = VARIABLE_NAMES.get(match[1].toLowerCase());
      if (!name) continue;
      if (match.index > last) parts.push({ type: "text", text: text.slice(last, match.index) });
      parts.push({ type: "variable", name, raw: match[0] });
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
    return parts;
  }

  function hasVariables(template) {
    return parseTemplate(template).some((part) => part.type === "variable");
  }

  /**
   * Fills a template in. A variable that has no value yet is left as written
   * ($Height$) and marked unresolved.
   * Returns { text, segments, hasVariables, pending }.
   */
  function renderTemplate(template, values) {
    const segments = parseTemplate(template).map((part) => {
      if (part.type === "text") return part;
      const known = values && Object.prototype.hasOwnProperty.call(values, part.name);
      return known
        ? { type: "variable", name: part.name, text: values[part.name], resolved: true }
        : { type: "variable", name: part.name, text: part.raw, resolved: false };
    });
    return {
      text: segments.map((s) => s.text).join(""),
      segments,
      hasVariables: segments.some((s) => s.type === "variable"),
      pending: segments.some((s) => s.type === "variable" && !s.resolved),
    };
  }

  /**
   * A field's text with its variables filled in. A field set to wait for its
   * variables counts as empty (waiting: true) until all of them have a value.
   */
  function renderField(field, values) {
    const rendered = renderTemplate(field.value, values);
    const waiting = rendered.pending && field.waitForVars === true;
    return { ...rendered, waiting, text: waiting ? "" : rendered.text };
  }

  // ---------------------------------------------------------------------
  // Fields: one ordered list of lines written above the cl_ commands.
  // Every field has the same properties:
  //   prefix  text written before the value, e.g. "Lineup: " (may be empty)
  //   hint    the explanation shown while the field is empty
  //   mode    how the line is written (see MODES)
  //   locked  kept when fields are cleared and when the page is reloaded
  //   omitted left out of the file (shown in the "Omitted" list)
  //   value   the text itself; may contain variables such as $Code$ or $Height$
  //   waitForVars  with variables in the value: show/write the line only once
  //           every variable has a value
  // No field is special: the code and resolution lines are simply fields whose
  // value is $Code$ and x$Height$.
  // ---------------------------------------------------------------------

  // echo    echoln "prefix value"
  // comment // prefix value
  // raw     prefix value, exactly as typed
  const MODES = ["echo", "comment", "raw"];
  const SAY_TEAM_PREFIX = "say_team ";
  const MAX_FIELDS = 40;
  const MAX_PREFIX = 40;
  const MAX_HINT = 80;
  const MAX_VALUE = 200;
  const BLANK_LINE = 'echoln "       "';
  const NEW_FIELD_HINT = '// a comment, echoln "text", or any console line';

  const DEFAULT_FIELD_SPECS = [
    { id: "say_team", prefix: SAY_TEAM_PREFIX, hint: "Message sent to team chat", mode: "raw", locked: false, waitForVars: false, value: "" },
    { id: "blank_top", prefix: "", hint: "", mode: "raw", locked: true, waitForVars: false, value: BLANK_LINE },
    { id: "name", prefix: "Crosshair: ", hint: "Crosshair name (also names the file)", mode: "echo", locked: false, waitForVars: false, value: "" },
    { id: "code", prefix: "Code: ", hint: "Paste a share code above", mode: "echo", locked: true, waitForVars: true, value: "$Code$" },
    { id: "resolution", prefix: "Resolution: ", hint: "Fills in from the share code", mode: "echo", locked: true, waitForVars: true, value: "x$Height$" },
    { id: "setpos", prefix: "", hint: "setpos \u2026 ; setang \u2026", mode: "echo", locked: false, waitForVars: false, value: "" },
    { id: "lineup", prefix: "Lineup: ", hint: "How to line up", mode: "echo", locked: false, waitForVars: false, value: "" },
    { id: "howto", prefix: "How: ", hint: "e.g. Jump-Throw", mode: "echo", locked: false, waitForVars: false, value: "" },
    { id: "blank_bottom", prefix: "", hint: "", mode: "raw", locked: true, waitForVars: false, value: BLANK_LINE },
  ];

  function defaultFields() {
    return DEFAULT_FIELD_SPECS.map((spec) => ({ ...spec, omitted: false }));
  }

  /** A fresh user-added field. Locked, so its text is kept like a credit line would be. */
  function newField(id) {
    return { id, prefix: "", hint: NEW_FIELD_HINT, mode: "raw", locked: true, waitForVars: false, omitted: false, value: "" };
  }

  /**
   * Validates a saved list of fields. Invalid entries are dropped and missing
   * properties fall back to the default for that field (or to sensible values
   * for user-added ones).
   *
   * Fields saved by earlier versions have no waitForVars property. In those, the
   * separate code and resolution fields become ordinary fields using variables:
   * the code line is "$Code$", and a resolution like "5120x2880" becomes
   * "5120x$Height$" (the width is kept, the height now comes from the code).
   */
  function sanitizeFields(list) {
    const defaults = new Map(DEFAULT_FIELD_SPECS.map((spec) => [spec.id, spec]));
    const seen = new Set();
    const out = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (!item || typeof item.id !== "string" || !/^[\w-]{1,40}$/.test(item.id)) continue;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const d = defaults.get(item.id);

      let prefix = typeof item.prefix === "string" ? item.prefix.slice(0, MAX_PREFIX) : d ? d.prefix : "";
      let hint = typeof item.hint === "string" ? item.hint.slice(0, MAX_HINT) : d ? d.hint : NEW_FIELD_HINT;
      let mode = MODES.includes(item.mode) ? item.mode : d ? d.mode : "raw";
      let locked = typeof item.locked === "boolean" ? item.locked : d ? d.locked : true;
      let waitForVars = typeof item.waitForVars === "boolean" ? item.waitForVars : d ? d.waitForVars : false;
      let value = typeof item.value === "string" ? item.value.slice(0, MAX_VALUE) : d ? d.value : "";

      if (item.mode === "send") {
        // An earlier version had a "send" mode that wrapped the text in say_team "...".
        // It is now just a prefix with the text written as typed.
        mode = "raw";
        if (!/^say_team\s/.test(prefix)) prefix = (SAY_TEAM_PREFIX + prefix).slice(0, MAX_PREFIX);
      }

      if (typeof item.waitForVars !== "boolean" && (item.id === "code" || item.id === "resolution")) {
        if (item.id === "code") {
          value = "$Code$";
          waitForVars = true;
          locked = true;
        } else {
          const typed = typeof item.value === "string" ? item.value.trim() : "";
          const width = typed.match(/^(\d*)x\d*$/i);
          if (!typed || width) {
            value = `${width ? width[1] : ""}x$Height$`;
            waitForVars = true;
            locked = true;
          } else {
            waitForVars = false; // free text such as "4:3 stretched": no variables, nothing to wait for
          }
        }
        if (hint === "e.g. 1920x1080") hint = d.hint;
      }

      out.push({ id: item.id, prefix, hint, mode, locked, waitForVars, omitted: item.omitted === true, value });
      if (out.length >= MAX_FIELDS) break;
    }
    return out;
  }

  /** Moves the field so it sits directly before beforeId (or at the very end if null). */
  function moveField(fields, id, beforeId) {
    const moving = fields.find((f) => f.id === id);
    if (!moving || id === beforeId) return fields.slice();
    const rest = fields.filter((f) => f.id !== id);
    const at = beforeId === null ? rest.length : rest.findIndex((f) => f.id === beforeId);
    rest.splice(at < 0 ? rest.length : at, 0, moving);
    return rest;
  }

  /**
   * Moves the field one place up (delta -1) or down (delta +1) among the fields
   * that are not omitted, leaving the omitted ones where they are.
   */
  function moveAmongVisible(fields, id, delta) {
    const visible = fields.filter((f) => !f.omitted);
    const from = visible.findIndex((f) => f.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= visible.length) return fields.slice();
    const beforeId = delta < 0 ? visible[to].id : visible[to + 1] ? visible[to + 1].id : null;
    return moveField(fields, id, beforeId);
  }

  /** Copy of the fields with every unlocked field's value emptied. */
  function clearUnlocked(fields) {
    return fields.map((f) => (f.locked ? { ...f } : { ...f, value: "" }));
  }

  function stripCfgExtension(name) {
    return String(name ?? "").trim().replace(/\.cfg$/i, "");
  }

  function oneLine(text) {
    return String(text ?? "").replace(/[\r\n]+/g, " ");
  }

  /** The line a field writes for a value, or null when there is nothing to write. */
  function fieldLine(field, rawValue) {
    const value = oneLine(rawValue).trim();
    if (!value) return null;
    const text = oneLine(field.prefix) + value;
    // Quotes would end the quoted string early, so they are dropped for echo.
    const quoted = text.replaceAll('"', "");
    switch (field.mode) {
      case "comment":
        return `// ${text}`;
      case "raw":
        return text;
      default:
        return `echoln "${quoted}"`;
    }
  }

  /**
   * Generates the full CFG text: the lines of every field that is not omitted, in
   * order, followed by the cl_ commands. Variables in a field's text are filled in
   * from `variables` (see variableValues); a field that waits for its variables
   * writes nothing until they all have a value.
   */
  function generateCfgText({ fields = [], conVars = [], variables = {} }) {
    const lines = [];
    for (const field of fields) {
      if (field.omitted) continue;
      let value = renderField(field, variables).text;
      if (field.id === "name") value = stripCfgExtension(value);
      const line = fieldLine(field, value);
      if (line !== null) lines.push(line);
    }
    for (let i = 0; i < conVars.length; i++) lines.push(conVars[i]);
    return lines.join("\n");
  }

  // ---------------------------------------------------------------------
  // File name from the crosshair name
  // ---------------------------------------------------------------------

  const RESERVED_NAME_RE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
  const NOT_PREFILLED = "so the file name won't be pre-filled";

  /**
   * "potato banana/123" -> "potato_banana123": accents dropped, whitespace
   * becomes "_", anything other than letters, digits, "_" and "-" is removed.
   */
  function sanitizeFileBase(name) {
    return stripCfgExtension(name)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "_")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .replace(/_+/g, "_")
      .replace(/^[_-]+|[_-]+$/g, "");
  }

  /**
   * The file name to suggest for a crosshair name: { fileName, notice? }.
   * This never blocks saving. When there is no usable name, fileName is "" (the
   * save window then opens without a name) and notice, if there is one, says why.
   * With sanitize on, the name is cleaned up first; with it off, it is used as
   * typed, and a name the operating system would reject is simply not suggested.
   */
  function cfgFileName(name, sanitize) {
    const typed = stripCfgExtension(name);
    if (!typed) return { fileName: "" };

    let base;
    if (sanitize) {
      base = sanitizeFileBase(typed);
      if (!base) {
        return {
          fileName: "",
          notice: `The name has no letters or numbers to build a file name from, ${NOT_PREFILLED}.`,
        };
      }
    } else {
      base = typed;
      if (/[<>:"/\\|?*\u0000-\u001f]/.test(base)) {
        return {
          fileName: "",
          notice: `The name contains characters not allowed in file names (< > : " / \\ | ? *), ${NOT_PREFILLED}.`,
        };
      }
      if (/[. ]$/.test(base)) {
        return {
          fileName: "",
          notice: `The name can't end with a space or a dot, ${NOT_PREFILLED}.`,
        };
      }
    }
    if (RESERVED_NAME_RE.test(base)) {
      return {
        fileName: "",
        notice: `"${base}" is a name Windows reserves, ${NOT_PREFILLED}.`,
      };
    }
    return { fileName: `${base}.cfg` };
  }

  // ---------------------------------------------------------------------
  // Presets: a saved copy of the fields (layout, prefixes, modes, locks and values)
  // ---------------------------------------------------------------------

  const DEFAULT_PRESET_NAME = "Default";
  const MAX_PRESETS = 30;
  const MAX_PRESET_NAME = 40;
  const PRESET_FILE_TYPE = "cs2-crosshair-extractor-presets";
  const MAX_IMPORT_ENTRIES = 500;

  /**
   * Converts the saved layout of the previous version of this tool (separate
   * built-in and custom lines) into the unified list of fields.
   */
  function fieldsFromPreviousVersion(data) {
    const builtIn = ["say_team", "name", "code", "resolution", "setpos", "lineup", "howto"];
    const d = data && typeof data === "object" ? data : {};

    const custom = new Map();
    for (const c of Array.isArray(d.custom) ? d.custom : []) {
      if (c && typeof c.id === "string" && /^[\w-]{1,40}$/.test(c.id) && !builtIn.includes(c.id) && !custom.has(c.id)) {
        custom.set(c.id, typeof c.text === "string" ? c.text : "");
      }
    }

    const valid = new Set([...builtIn, ...custom.keys()]);
    const order = [];
    const seen = new Set();
    for (const id of Array.isArray(d.order) ? d.order : []) {
      if (typeof id === "string" && valid.has(id) && !seen.has(id)) {
        seen.add(id);
        order.push(id);
      }
    }
    for (const id of valid) if (!seen.has(id)) order.push(id);

    const omitted = new Set(Array.isArray(d.omitted) ? d.omitted : []);
    const specs = new Map(DEFAULT_FIELD_SPECS.map((spec) => [spec.id, spec]));

    const fields = order.map((id) => {
      const spec = specs.get(id);
      if (custom.has(id)) {
        return {
          id,
          prefix: "",
          hint: spec ? spec.hint : NEW_FIELD_HINT,
          mode: "raw",
          locked: true,
          omitted: omitted.has(id),
          value: custom.get(id),
        };
      }
      let prefix = d.prefixes && typeof d.prefixes[id] === "string" ? d.prefixes[id] : spec.prefix;
      let mode = d.modes && d.modes[id] === "comment" ? "comment" : spec.mode;
      if (id === "say_team") {
        // It used to be sent with say_team "..." (or commented out as that command).
        if (!/^say_team\s/.test(prefix)) prefix = SAY_TEAM_PREFIX + prefix;
      }
      const value = d.values && typeof d.values[id] === "string" ? d.values[id] : "";
      return { id, prefix, hint: spec.hint, mode, locked: false, omitted: omitted.has(id), value };
    });
    return sanitizeFields(fields);
  }

  /** Validates the data of a preset ({ fields }). Older saved shapes are converted. */
  function normalizePresetData(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return {
      fields: Array.isArray(data.fields) ? sanitizeFields(data.fields) : fieldsFromPreviousVersion(data),
    };
  }

  function presetKey(name) {
    return String(name).trim().toLowerCase();
  }

  /** The Default preset is built in: it can't be saved over or deleted. */
  function isReservedPresetName(name) {
    return presetKey(name ?? "") === presetKey(DEFAULT_PRESET_NAME);
  }

  /** The built-in preset that restores the default fields. */
  function defaultPreset() {
    return { name: DEFAULT_PRESET_NAME, data: { fields: defaultFields() } };
  }

  /** Validates a list of presets: [{ name, data }], unique names, limited size. */
  function sanitizePresets(list, limit = MAX_PRESETS) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (!item || typeof item.name !== "string") continue;
      const name = item.name.trim().slice(0, MAX_PRESET_NAME);
      const data = normalizePresetData(item.data);
      if (!name || !data || isReservedPresetName(name) || seen.has(presetKey(name))) continue;
      seen.add(presetKey(name));
      out.push({ name, data });
      if (out.length >= limit) break;
    }
    return out;
  }

  /**
   * Saves data under name: replaces a preset with the same name (ignoring case),
   * otherwise adds one. Returns a new list; unchanged if the name is empty or
   * reserved, the data is invalid, or the list is full.
   */
  function upsertPreset(list, name, data) {
    const clean = String(name ?? "").trim().slice(0, MAX_PRESET_NAME);
    const normalized = normalizePresetData(data);
    const next = list.slice();
    if (!clean || !normalized || isReservedPresetName(clean)) return next;
    const entry = { name: clean, data: normalized };
    const at = next.findIndex((p) => presetKey(p.name) === presetKey(clean));
    if (at >= 0) next[at] = entry;
    else if (next.length < MAX_PRESETS) next.push(entry);
    return next;
  }

  function findPreset(list, name) {
    if (isReservedPresetName(name)) return defaultPreset();
    return list.find((p) => presetKey(p.name) === presetKey(name)) || null;
  }

  function removePreset(list, name) {
    return list.filter((p) => presetKey(p.name) !== presetKey(name));
  }

  /**
   * Adds imported presets to the saved ones. Same-named presets are replaced;
   * once the list is full the rest are skipped.
   */
  function mergePresets(existing, incoming) {
    let presets = existing.slice();
    let added = 0;
    let replaced = 0;
    let skipped = 0;
    for (const item of incoming) {
      const exists = presets.some((p) => presetKey(p.name) === presetKey(item.name));
      if (!exists && presets.length >= MAX_PRESETS) {
        skipped++;
        continue;
      }
      presets = upsertPreset(presets, item.name, item.data);
      if (exists) replaced++;
      else added++;
    }
    return { presets, added, replaced, skipped };
  }

  /** The text of a presets file, for saving. */
  function presetsToJson(presets) {
    return JSON.stringify(
      { type: PRESET_FILE_TYPE, version: 2, presets: sanitizePresets(presets) },
      null,
      2
    );
  }

  /**
   * Reads the text of a presets file: { presets, dropped } or { error }.
   * Accepts the format written by presetsToJson, a plain list of presets, or a
   * single preset. dropped counts entries that were unusable.
   */
  function parsePresetsFile(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { error: "That file isn't valid JSON, so it can't be a presets file." };
    }
    let list = null;
    if (Array.isArray(parsed)) list = parsed;
    else if (parsed && Array.isArray(parsed.presets)) list = parsed.presets;
    else if (parsed && typeof parsed.name === "string" && parsed.data) list = [parsed];
    if (!list) return { error: "That file doesn't contain any presets." };

    // No cap of 30 here: mergePresets applies it, and reports what it skipped.
    list = list.slice(0, MAX_IMPORT_ENTRIES);
    const presets = sanitizePresets(list, MAX_IMPORT_ENTRIES);
    if (presets.length === 0) return { error: "That file doesn't contain any usable presets." };
    return { presets, dropped: list.length - presets.length };
  }

  const api = {
    ALPHABET,
    MODES,
    MAX_FIELDS,
    MAX_PREFIX,
    MAX_HINT,
    MAX_VALUE,
    MAX_PRESETS,
    MAX_PRESET_NAME,
    DEFAULT_PRESET_NAME,
    decodeCrosshairCode,
    crosshairToConVars,
    VARIABLES,
    variableValues,
    parseTemplate,
    hasVariables,
    renderTemplate,
    renderField,
    defaultFields,
    newField,
    sanitizeFields,
    moveField,
    moveAmongVisible,
    clearUnlocked,
    generateCfgText,
    sanitizeFileBase,
    cfgFileName,
    fieldsFromPreviousVersion,
    normalizePresetData,
    isReservedPresetName,
    defaultPreset,
    sanitizePresets,
    upsertPreset,
    findPreset,
    removePreset,
    mergePresets,
    presetsToJson,
    parsePresetsFile,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CrosshairCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
