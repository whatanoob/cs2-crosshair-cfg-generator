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

  // The commands a cfg gets, in the order they are written (alphabetical).
  const COMMANDS = [
    ["cl_crosshair_drawoutline", (s) => s.outlineMode],
    ["cl_crosshair_dynamic_maxdist_splitratio", (s) => formatFloat(s.splitRatio)],
    ["cl_crosshair_dynamic_splitalpha_innermod", (s) => formatFloat(s.innerSplitAlpha)],
    ["cl_crosshair_dynamic_splitalpha_outermod", (s) => formatFloat(s.outerSplitAlpha)],
    ["cl_crosshair_dynamic_splitdist", (s) => s.splitDistance],
    ["cl_crosshair_dynamic_spread_limit", (s) => s.spreadLimit],
    ["cl_crosshair_gap", (s) => s.gap],
    ["cl_crosshair_length", (s) => s.length],
    ["cl_crosshair_recoil", (s) => Number(s.followRecoil)],
    ["cl_crosshair_t", (s) => Number(s.tStyle)],
    ["cl_crosshair_thickness", (s) => s.thickness],
    ["cl_crosshaircolor_a", (s) => s.color[3]],
    ["cl_crosshaircolor_b", (s) => s.color[2]],
    ["cl_crosshaircolor_g", (s) => s.color[1]],
    ["cl_crosshaircolor_r", (s) => s.color[0]],
    ["cl_crosshairdot", (s) => Number(s.dot)],
    ["cl_crosshairoutline_a", (s) => s.outlineColor[3]],
    ["cl_crosshairoutline_b", (s) => s.outlineColor[2]],
    ["cl_crosshairoutline_g", (s) => s.outlineColor[1]],
    ["cl_crosshairoutline_r", (s) => s.outlineColor[0]],
    ["cl_crosshairstyle", (s) => s.style],
    ["cl_ironsight_usecrosshaircolor", (s) => Number(s.scopeUsesColor)],
    ["cl_ironsight_dot_scale", (s) => formatFloat(s.scopeDotScale)],
  ];
  const COMMAND_NAMES = COMMANDS.map(([name]) => name);

  /**
   * Formats decoded settings into sorted CS2 console commands.
   */
  function crosshairToConVars(settings) {
    return COMMANDS.map(([name, value]) => `${name} ${value(settings)}`);
  }

  // ---------------------------------------------------------------------
  // Converting to another screen height
  // The code stores five sizes as pixel counts for the screen height it was
  // made for: gap, length, thickness, split distance and spread limit. CS2
  // rescales them when it imports a code, but a cfg applies its values
  // literally, so they are scaled here the same way: by target height / stored
  // height, as whole numbers (the commands only take whole numbers), within the
  // commands' limits. Width and aspect ratio don't matter. The rounding was
  // worked out from values the game produced (see the tests): to the nearest
  // whole number, halves away from zero (4.5 -> 5, -4.5 -> -5, 1.33 -> 1), and
  // a size that isn't 0 never becomes 0 (0.33 -> 1, -0.33 -> -1).
  // ---------------------------------------------------------------------

  const MIN_HEIGHT = 240;
  const MAX_HEIGHT = 4320;

  // The range CS2 clamps each scaled command to (checked in game).
  const SIZE_LIMITS = {
    gap: [-3840, 3840],
    length: [0, 255],
    thickness: [0, 32],
    splitDistance: [0, 127],
    spreadLimit: [0, 255],
  };

  /**
   * value x target / source the way CS2 rounds it: to the nearest whole number,
   * halves away from zero, and never 0 unless value is 0. It is worked out as
   * floor(x + 0.5) on whole numbers only, so exact halves (3 x 1440 / 960 = 4.5)
   * can't land on the wrong side because of floating-point error.
   */
  function scaleSize(value, target, source) {
    if (value === 0) return 0;
    const twice = 2 * Math.abs(value) * target;
    const scaled = Math.max(1, Math.floor((twice + source) / (2 * source)));
    return value < 0 ? -scaled : scaled;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isHeight(value) {
    return Number.isInteger(value) && value >= MIN_HEIGHT && value <= MAX_HEIGHT;
  }

  /**
   * Reads a typed target height ("1440", "1440p", "1440 px"):
   * { height, invalid }. Empty text gives { height: null, invalid: false },
   * meaning no conversion.
   */
  function readTargetHeight(text) {
    const typed = String(text ?? "").trim().replace(/\s*px?$/i, "");
    if (!typed) return { height: null, invalid: false };
    const height = /^\d{1,6}$/.test(typed) ? Number(typed) : NaN;
    return isHeight(height) ? { height, invalid: false } : { height: null, invalid: true };
  }

  /**
   * A copy of decoded settings with the sizes converted to targetHeight.
   * screenHeight becomes the target; sourceHeight keeps the height stored in the
   * code. Without a valid target, or with the stored height as target, the
   * values are unchanged. The input is never modified.
   */
  function convertToHeight(settings, targetHeight) {
    const source = settings.screenHeight;
    const copy = {
      ...settings,
      color: settings.color.slice(),
      outlineColor: settings.outlineColor.slice(),
      sourceHeight: settings.sourceHeight ?? source,
    };
    if (!isHeight(targetHeight) || targetHeight === source) return copy;

    for (const [key, [min, max]] of Object.entries(SIZE_LIMITS)) {
      copy[key] = clamp(scaleSize(settings[key], targetHeight, source), min, max);
    }
    copy.screenHeight = targetHeight;
    return copy;
  }

  // Which styles draw with the two dynamic sizes, from the game's help text:
  // split distance is for style 2 only; spread limit is for the dynamic styles
  // (0 Dynamic Cross, 1 Dynamic Circle, 2 Dynamic Cross (Legacy), 7 Dynamic Quad).
  const DYNAMIC_STYLES = [0, 1, 2, 7];

  function sizeIsDrawn(key, style) {
    if (key === "splitDistance") return style === 2;
    if (key === "spreadLimit") return DYNAMIC_STYLES.includes(style);
    return true;
  }

  /**
   * The sizes that converting to targetHeight would push past CS2's limits, so
   * they are capped and the crosshair doesn't scale exactly:
   * [{ key, from, wanted, value, drawn }]. wanted is what the conversion gives,
   * value the limit used instead. drawn is false for a size the code's style
   * doesn't use, where the cap makes no visible difference. Empty without a
   * conversion.
   */
  function cappedSizes(settings, targetHeight) {
    const source = settings.screenHeight;
    if (!isHeight(targetHeight) || targetHeight === source) return [];
    const capped = [];
    for (const [key, [min, max]] of Object.entries(SIZE_LIMITS)) {
      const wanted = scaleSize(settings[key], targetHeight, source);
      const value = clamp(wanted, min, max);
      if (value !== wanted) capped.push({ key, from: settings[key], wanted, value, drawn: sizeIsDrawn(key, settings.style) });
    }
    return capped;
  }

  // ---------------------------------------------------------------------
  // Variables: values stored in the crosshair code, usable in the text of a field
  // as $Name$ (for example "x$Height$"). Names are not case-sensitive. Text that
  // looks like a variable but isn't one of these stays as ordinary text.
  // ---------------------------------------------------------------------

  const VARIABLES = [
    { name: "Code", description: "The crosshair share code" },
    { name: "Height", description: "Screen height the cfg is for, in pixels (the converted height when converting)" },
    { name: "SourceHeight", description: "Screen height stored in the code, in pixels" },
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
   * there is none yet), plus the date, which is always known. Pass converted
   * settings (convertToHeight) so the sizes and $Height$ match the cfg.
   */
  function variableValues(settings, code, now = new Date()) {
    const values = { Date: formatDate(now) };
    if (!settings) return values;
    return Object.assign(values, {
      Code: String(code ?? ""),
      Height: String(settings.screenHeight),
      SourceHeight: String(settings.sourceHeight ?? settings.screenHeight),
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

      out.push({
        id: item.id,
        prefix: typeof item.prefix === "string" ? item.prefix.slice(0, MAX_PREFIX) : d ? d.prefix : "",
        hint: typeof item.hint === "string" ? item.hint.slice(0, MAX_HINT) : d ? d.hint : NEW_FIELD_HINT,
        mode: MODES.includes(item.mode) ? item.mode : d ? d.mode : "raw",
        locked: typeof item.locked === "boolean" ? item.locked : d ? d.locked : true,
        waitForVars: typeof item.waitForVars === "boolean" ? item.waitForVars : d ? d.waitForVars : false,
        omitted: item.omitted === true,
        value: typeof item.value === "string" ? item.value.slice(0, MAX_VALUE) : d ? d.value : "",
      });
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
  const PRESET_FILE_TYPE = "cs2-crosshair-cfg-generator-presets";

  /** Validates the data of a preset ({ fields }); null if it has none. */
  function normalizePresetData(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.fields)) return null;
    return { fields: sanitizeFields(data.fields) };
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

  /** Drops unusable presets and repeated names: [{ name, data }]. No size limit. */
  function cleanPresets(list) {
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
    }
    return out;
  }

  /** Validates a saved list of presets: cleaned up and limited to MAX_PRESETS. */
  function sanitizePresets(list) {
    return cleanPresets(list).slice(0, MAX_PRESETS);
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
      { type: PRESET_FILE_TYPE, presets: sanitizePresets(presets) },
      null,
      2
    );
  }

  /**
   * Reads the text of a presets file written by presetsToJson:
   * { presets, dropped } or { error }. dropped counts entries that were unusable.
   */
  function parsePresetsFile(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { error: "That file isn't valid JSON, so it can't be a presets file." };
    }
    if (!parsed || typeof parsed !== "object" || parsed.type !== PRESET_FILE_TYPE) {
      return { error: "That file isn't a presets file from this tool." };
    }
    if (!Array.isArray(parsed.presets)) return { error: "That file doesn't contain any presets." };

    // Not limited to 30 here: mergePresets applies that, and reports what it skipped.
    const presets = cleanPresets(parsed.presets);
    if (presets.length === 0) return { error: "That file doesn't contain any usable presets." };
    return { presets, dropped: parsed.presets.length - presets.length };
  }

  // ---------------------------------------------------------------------
  // Crosshair cfg files, made with this tool or anywhere else
  // A file counts if it contains a valid share code. Its lines split into the
  // header (every line above the first crosshair command), which can be
  // edited, and the rest. When the file is written again, the commands this
  // tool writes are generated from the code and go where the first crosshair
  // command was; every other line is kept, in order.
  // ---------------------------------------------------------------------

  const MAX_CFG_FILES = 200;
  const MAX_CFG_FILE_BYTES = 1024 * 1024;
  const CODE_IN_TEXT_RE = new RegExp(`(?<![A-Za-z0-9])CS[${ALPHABET}]{44}(?![A-Za-z0-9])`, "g");
  const CROSSHAIR_LINE_RE = /^\s*"?(cl_crosshair|cl_ironsight)/i;
  const COMMAND_NAME_SET = new Set(COMMAND_NAMES);

  /** Every valid share code in the text, in order, without repeats. */
  function findShareCodes(text) {
    const found = [];
    for (const match of String(text ?? "").matchAll(CODE_IN_TEXT_RE)) {
      if (!found.includes(match[0]) && decodeCrosshairCode(match[0])) found.push(match[0]);
    }
    return found;
  }

  /** A line that sets one command, split into lower-case name and value: { name, value } or null. */
  function splitCommand(line) {
    const text = String(line).replace(/\/\/.*$/, "").trim().replace(/;$/, "").trim();
    if (!text || text.includes(";")) return null;
    const [name = "", value = ""] = text.split(/\s+/);
    return { name: name.replaceAll('"', "").toLowerCase(), value: value.replaceAll('"', "") };
  }

  // A value as a number. On/off commands take true/false as well as 1/0 (the
  // game lists them as true/false; this tool writes 1/0).
  function valueAsNumber(text) {
    const value = String(text).trim().toLowerCase();
    if (value === "true") return 1;
    if (value === "false") return 0;
    return value === "" ? NaN : Number(value);
  }

  function sameValue(a, b) {
    const x = valueAsNumber(a);
    const y = valueAsNumber(b);
    return Number.isFinite(x) && Number.isFinite(y) ? Math.abs(x - y) < 1e-6 : String(a) === String(b);
  }

  /** The commands a line runs, by lower-case name (several when they are separated by ;). */
  function commandNamesIn(line) {
    return String(line)
      .replace(/\/\/.*$/, "")
      .split(";")
      .map((part) => splitCommand(part))
      .filter((command) => command && command.name)
      .map((command) => command.name);
  }

  /**
   * Reads a cfg file: { error } when it has no valid share code, otherwise
   *   code, decoded      the first valid code in the file, and its settings
   *   otherCodes         the file's other valid codes (not used)
   *   header             the lines above the first crosshair command, as text
   *   rest               the lines kept below the commands (array)
   *   differing          [{ name, file, code }]: commands whose value in the file
   *                      differs from the code's, with both values as written
   *   otherCrosshairLines  [{ text, names, sets }]: kept lines that also start
   *                      with cl_crosshair or cl_ironsight. names are the
   *                      commands the line runs; sets are those this tool writes,
   *                      which only happens on a line with several commands.
   *                      Such a line runs after the written commands, so in game
   *                      it overrides them.
   */
  function parseCfgFile(text) {
    const source = String(text ?? "").replace(/^\uFEFF/, "");
    const codes = findShareCodes(source);
    if (codes.length === 0) return { error: "no share code found" };

    const code = codes[0];
    const decoded = decodeCrosshairCode(code);
    const expected = new Map(COMMANDS.map(([name, value]) => [name, String(value(decoded))]));
    const lines = source.split(/\r\n|\r|\n/);
    let first = lines.findIndex((line) => CROSSHAIR_LINE_RE.test(line));

    let headerLines;
    if (first < 0) {
      // No commands at all: the whole file is header, minus blank lines at the end.
      headerLines = lines.slice();
      while (headerLines.length && !headerLines[headerLines.length - 1].trim()) headerLines.pop();
      first = lines.length;
    } else {
      headerLines = lines.slice(0, first);
    }

    const rest = [];
    const differing = [];
    const otherCrosshairLines = [];
    for (const line of lines.slice(first)) {
      const command = splitCommand(line);
      if (command && COMMAND_NAME_SET.has(command.name)) {
        const codeValue = expected.get(command.name);
        if (!sameValue(command.value, codeValue) && !differing.some((d) => d.name === command.name)) {
          differing.push({ name: command.name, file: command.value, code: codeValue });
        }
        continue;
      }
      if (CROSSHAIR_LINE_RE.test(line)) {
        const names = commandNamesIn(line);
        otherCrosshairLines.push({ text: line.trim(), names, sets: names.filter((name) => COMMAND_NAME_SET.has(name)) });
      }
      rest.push(line);
    }

    return {
      code,
      decoded,
      otherCodes: codes.slice(1),
      header: headerLines.join("\n"),
      rest,
      differing,
      otherCrosshairLines,
    };
  }

  /** The text of a cfg file: the header, the commands, then the kept lines. */
  function buildCfgFile({ header = "", conVars = [], rest = [] }) {
    const top = String(header).replace(/\r\n|\r/g, "\n");
    return [...(top ? top.split("\n") : []), ...conVars, ...rest].join("\n");
  }

  // ---------------------------------------------------------------------
  // ZIP archive (stored, no compression), for saving several files at once
  // ---------------------------------------------------------------------

  let crcTable = null;

  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  /** A ZIP file holding [{ name, content }] (content is text or bytes), as bytes. */
  function makeZip(files, now = new Date()) {
    const encoder = new TextEncoder();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [];
    const central = [];
    let offset = 0;

    for (const file of files) {
      const name = encoder.encode(file.name);
      const data = typeof file.content === "string" ? encoder.encode(file.content) : file.content;
      const crc = crc32(data);

      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); // local file header
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // names are UTF-8
      lv.setUint16(10, time, true);
      lv.setUint16(12, date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      local.set(name, 30);

      const entry = new Uint8Array(46 + name.length);
      const cv = new DataView(entry.buffer);
      cv.setUint32(0, 0x02014b50, true); // central directory entry
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);
      entry.set(name, 46);

      parts.push(local, data);
      central.push(entry);
      offset += local.length + data.length;
    }

    const centralSize = central.reduce((n, entry) => n + entry.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); // end of central directory
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    const out = new Uint8Array(offset + centralSize + end.length);
    let at = 0;
    for (const part of [...parts, ...central, end]) {
      out.set(part, at);
      at += part.length;
    }
    return out;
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
    MIN_HEIGHT,
    MAX_HEIGHT,
    MAX_CFG_FILES,
    MAX_CFG_FILE_BYTES,
    COMMAND_NAMES,
    decodeCrosshairCode,
    crosshairToConVars,
    readTargetHeight,
    convertToHeight,
    cappedSizes,
    findShareCodes,
    parseCfgFile,
    buildCfgFile,
    makeZip,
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
    cfgFileName,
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
