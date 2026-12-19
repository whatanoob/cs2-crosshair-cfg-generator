const test = require("node:test");
const assert = require("node:assert/strict");

const Core = require("./crosshair.js");

const EXAMPLE_1080 = "CS2YzM7EJwGv3sYsU4qmobJcPLZhFjKhr5q4Wb99W5xkPG";
const EXAMPLE_2880 = "CSpaXv3qwO6AH2YteNLU7sPU4StvHNSjdBVG5e2SVzHKKb";

test("decodes a share code into its settings and console commands (1080 px example)", () => {
  assert.deepEqual(Core.decodeCrosshairCode(EXAMPLE_1080), {
    screenHeight: 1080,
    style: 4,
    followRecoil: false,
    dot: false,
    tStyle: false,
    outlineMode: 1,
    gap: 3,
    thickness: 1,
    length: 6,
    spreadLimit: 128,
    color: [0, 255, 255, 255],
    outlineColor: [0, 0, 0, 220],
    splitDistance: 7,
    innerSplitAlpha: 0,
    outerSplitAlpha: 1,
    splitRatio: 0.5,
    scopeUsesColor: true,
    scopeDotScale: 1,
  });

  assert.deepEqual(Core.crosshairToConVars(Core.decodeCrosshairCode(EXAMPLE_1080)), [
    "cl_crosshair_drawoutline 1",
    "cl_crosshair_dynamic_maxdist_splitratio 0.5",
    "cl_crosshair_dynamic_splitalpha_innermod 0",
    "cl_crosshair_dynamic_splitalpha_outermod 1",
    "cl_crosshair_dynamic_splitdist 7",
    "cl_crosshair_dynamic_spread_limit 128",
    "cl_crosshair_gap 3",
    "cl_crosshair_length 6",
    "cl_crosshair_recoil 0",
    "cl_crosshair_t 0",
    "cl_crosshair_thickness 1",
    "cl_crosshaircolor_a 255",
    "cl_crosshaircolor_b 255",
    "cl_crosshaircolor_g 255",
    "cl_crosshaircolor_r 0",
    "cl_crosshairdot 0",
    "cl_crosshairoutline_a 220",
    "cl_crosshairoutline_b 0",
    "cl_crosshairoutline_g 0",
    "cl_crosshairoutline_r 0",
    "cl_crosshairstyle 4",
    "cl_ironsight_usecrosshaircolor 1",
    "cl_ironsight_dot_scale 1",
  ]);
});

test("decodes a share code stored for a tall screen (2880 px example)", () => {
  const decoded = Core.decodeCrosshairCode(EXAMPLE_2880);
  assert.equal(decoded.screenHeight, 2880);
  assert.equal(decoded.style, 8);
  assert.equal(decoded.gap, 534);
  assert.equal(decoded.thickness, 20);
  assert.equal(decoded.length, 12);
  assert.deepEqual(decoded.color, [0, 0, 0, 136]);
  assert.deepEqual(decoded.outlineColor, [0, 0, 0, 255]);
  assert.equal(decoded.outlineMode, 0);
  assert.equal(decoded.outerSplitAlpha, 0.3);

  assert.deepEqual(Core.crosshairToConVars(decoded), [
    "cl_crosshair_drawoutline 0",
    "cl_crosshair_dynamic_maxdist_splitratio 0",
    "cl_crosshair_dynamic_splitalpha_innermod 1",
    "cl_crosshair_dynamic_splitalpha_outermod 0.3",
    "cl_crosshair_dynamic_splitdist 10",
    "cl_crosshair_dynamic_spread_limit 255",
    "cl_crosshair_gap 534",
    "cl_crosshair_length 12",
    "cl_crosshair_recoil 0",
    "cl_crosshair_t 0",
    "cl_crosshair_thickness 20",
    "cl_crosshaircolor_a 136",
    "cl_crosshaircolor_b 0",
    "cl_crosshaircolor_g 0",
    "cl_crosshaircolor_r 0",
    "cl_crosshairdot 0",
    "cl_crosshairoutline_a 255",
    "cl_crosshairoutline_b 0",
    "cl_crosshairoutline_g 0",
    "cl_crosshairoutline_r 0",
    "cl_crosshairstyle 8",
    "cl_ironsight_usecrosshaircolor 1",
    "cl_ironsight_dot_scale 1",
  ]);
});

// Independent check of the byte layout: build codes from known values, decode them back.
function buildCode(s) {
  const b = new Array(32).fill(0);
  b[1] = 1; // version
  b[2] = s.height & 255;
  b[3] = s.height >> 8;
  b[4] = s.style | (s.recoil ? 32 : 0) | (s.dot ? 64 : 0) | (s.t ? 128 : 0);
  b.splice(5, 4, ...s.color);
  b.splice(9, 4, ...s.outlineColor);
  b[13] = (s.outlineMode << 6) | s.thickness;
  const gap = s.gap & 0xffff;
  b[14] = gap & 255;
  b[15] = gap >> 8;
  b[16] = s.length;
  b[17] = s.spreadLimit;
  const packed =
    s.splitDistance |
    (s.inner << 7) |
    (s.outer << 14) |
    (s.ratio << 21) |
    ((s.scopeUsesColor ? 1 : 0) << 28);
  b[18] = packed & 255;
  b[19] = (packed >>> 8) & 255;
  b[20] = (packed >>> 16) & 255;
  b[21] = (packed >>> 24) & 255;
  b[22] = s.scopeDot;
  b[0] = b.slice(1).reduce((sum, x) => sum + x, 0) % 256;

  let n = 0n;
  for (const byte of b) n = (n << 8n) | BigInt(byte);
  let out = "";
  for (let i = 0; i < 44; i++) {
    out += Core.ALPHABET[Number(n % 57n)];
    n /= 57n;
  }
  return "CS" + out;
}

test("decoding matches the byte layout for a range of settings", () => {
  const cases = [
    {
      height: 1080, style: 2, recoil: true, dot: true, t: true,
      color: [255, 10, 20, 200], outlineColor: [1, 2, 3, 4], outlineMode: 2, thickness: 32,
      gap: -5, length: 255, spreadLimit: 0, splitDistance: 127, inner: 100, outer: 70, ratio: 100,
      scopeUsesColor: false, scopeDot: 190,
    },
    {
      height: 1440, style: 9, recoil: false, dot: false, t: false,
      color: [0, 0, 0, 0], outlineColor: [255, 255, 255, 255], outlineMode: 0, thickness: 0,
      gap: 3840, length: 0, spreadLimit: 255, splitDistance: 0, inner: 0, outer: 0, ratio: 0,
      scopeUsesColor: true, scopeDot: 0,
    },
    {
      height: 4320, style: 5, recoil: true, dot: false, t: true,
      color: [12, 34, 56, 78], outlineColor: [90, 12, 34, 56], outlineMode: 1, thickness: 7,
      gap: -3840, length: 100, spreadLimit: 64, splitDistance: 33, inner: 42, outer: 17, ratio: 85,
      scopeUsesColor: true, scopeDot: 99,
    },
  ];

  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

  for (const c of cases) {
    const d = Core.decodeCrosshairCode(buildCode(c));
    assert.ok(d, "code decodes");
    assert.equal(d.screenHeight, c.height);
    assert.equal(d.style, c.style);
    assert.equal(d.followRecoil, c.recoil);
    assert.equal(d.dot, c.dot);
    assert.equal(d.tStyle, c.t);
    assert.deepEqual(d.color, c.color);
    assert.deepEqual(d.outlineColor, c.outlineColor);
    assert.equal(d.outlineMode, c.outlineMode);
    assert.equal(d.thickness, c.thickness);
    assert.equal(d.gap, c.gap);
    assert.equal(d.length, c.length);
    assert.equal(d.spreadLimit, c.spreadLimit);
    assert.equal(d.splitDistance, c.splitDistance);
    close(d.innerSplitAlpha, c.inner / 100);
    close(d.outerSplitAlpha, c.outer / 100 + 0.3);
    close(d.splitRatio, c.ratio / 100);
    assert.equal(d.scopeUsesColor, c.scopeUsesColor);
    close(d.scopeDotScale, c.scopeDot / 100 + 0.1);
  }
});

test("a code with a flipped character fails its checksum", () => {
  const code = buildCode({
    height: 1080, style: 4, recoil: false, dot: false, t: false,
    color: [1, 2, 3, 4], outlineColor: [5, 6, 7, 8], outlineMode: 1, thickness: 3,
    gap: 2, length: 5, spreadLimit: 9, splitDistance: 7, inner: 10, outer: 20, ratio: 30,
    scopeUsesColor: true, scopeDot: 50,
  });
  assert.ok(Core.decodeCrosshairCode(code));
  const i = 10;
  const swapped = Core.ALPHABET[(Core.ALPHABET.indexOf(code[i]) + 1) % 57];
  assert.equal(Core.decodeCrosshairCode(code.slice(0, i) + swapped + code.slice(i + 1)), null);
});

test("rejects invalid crosshair codes", () => {
  assert.equal(Core.decodeCrosshairCode(""), null);
  assert.equal(Core.decodeCrosshairCode(undefined), null);
  assert.equal(Core.decodeCrosshairCode("CStooShort"), null);
  // wrong checksum (last character changed)
  assert.equal(
    Core.decodeCrosshairCode("CSpaXv3qwO6AH2YteNLU7sPU4StvHNSjdBVG5e2SVzHKKc"),
    null
  );
  // right length, wrong prefix
  assert.equal(
    Core.decodeCrosshairCode("XXpaXv3qwO6AH2YteNLU7sPU4StvHNSjdBVG5e2SVzHKKb"),
    null
  );
});

// ---------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------

test("variable values come from the decoded code, plus the date", () => {
  const settings = Core.decodeCrosshairCode(EXAMPLE_2880);
  const v = Core.variableValues(settings, EXAMPLE_2880, new Date(2026, 11, 9));
  assert.deepEqual(v, {
    Date: "2026-12-09",
    Code: EXAMPLE_2880,
    Height: "2880",
    Style: "8",
    Gap: "534",
    Length: "12",
    Thickness: "20",
    Outline: "0",
    Dot: "0",
    TStyle: "0",
    Recoil: "0",
    Color: "0 0 0",
    Alpha: "136",
  });
  assert.deepEqual(Core.VARIABLES.map((x) => x.name).sort(), Object.keys(v).sort(), "every variable has a value (and a description)");
  assert.ok(Core.VARIABLES.every((x) => x.description.length > 0));
  // without a code only the date is known
  assert.deepEqual(Object.keys(Core.variableValues(null, "", new Date())), ["Date"]);
  assert.match(Core.variableValues(null, "").Date, /^\d{4}-\d{2}-\d{2}$/);

  const one = Core.decodeCrosshairCode(EXAMPLE_1080);
  assert.equal(Core.variableValues(one, EXAMPLE_1080).Height, "1080");
  assert.equal(Core.variableValues(one, EXAMPLE_1080).Color, "0 255 255");
});

test("variables in text: parsing, case, unknown names, several in a row", () => {
  assert.deepEqual(Core.parseTemplate("x$Height$"), [
    { type: "text", text: "x" },
    { type: "variable", name: "Height", raw: "$Height$" },
  ]);
  assert.deepEqual(Core.parseTemplate("$height$x$GAP$"), [
    { type: "variable", name: "Height", raw: "$height$" },
    { type: "text", text: "x" },
    { type: "variable", name: "Gap", raw: "$GAP$" },
  ]);
  assert.deepEqual(Core.parseTemplate("costs $5$ or $Nope$"), [{ type: "text", text: "costs $5$ or $Nope$" }], "unknown names stay ordinary text");
  assert.deepEqual(Core.parseTemplate("$$Height$"), [
    { type: "text", text: "$" },
    { type: "variable", name: "Height", raw: "$Height$" },
  ]);
  assert.deepEqual(Core.parseTemplate(""), []);
  assert.equal(Core.hasVariables("1920x$Height$"), true);
  assert.equal(Core.hasVariables("1920x1080"), false);
  assert.equal(Core.hasVariables("$Nope$"), false);
});

test("rendering a template fills variables in and reports the ones still missing", () => {
  const full = Core.renderTemplate("x$Height$ ($Style$)", { Height: "1440", Style: "4" });
  assert.equal(full.text, "x1440 (4)");
  assert.deepEqual([full.hasVariables, full.pending], [true, false]);
  assert.deepEqual(full.segments.map((s) => [s.type, s.text, s.resolved]), [
    ["text", "x", undefined], ["variable", "1440", true], ["text", " (", undefined], ["variable", "4", true], ["text", ")", undefined],
  ]);

  const none = Core.renderTemplate("x$Height$", {});
  assert.equal(none.text, "x$Height$", "unresolved variables are left as written");
  assert.deepEqual([none.hasVariables, none.pending, none.segments[1].resolved], [true, true, false]);

  const plain = Core.renderTemplate("1920x1080", {});
  assert.deepEqual([plain.text, plain.hasVariables, plain.pending], ["1920x1080", false, false]);
  assert.equal(Core.renderTemplate("$Height$", undefined).pending, true);
});

test("a field that waits for its variables counts as empty until they all have a value", () => {
  const waits = field("r", { value: "x$Height$", waitForVars: true });
  const shows = field("r", { value: "x$Height$", waitForVars: false });
  const noCode = Core.variableValues(null, "");
  const withCode = Core.variableValues(Core.decodeCrosshairCode(EXAMPLE_1080), EXAMPLE_1080);

  assert.deepEqual([Core.renderField(waits, noCode).waiting, Core.renderField(waits, noCode).text], [true, ""]);
  assert.deepEqual([Core.renderField(shows, noCode).waiting, Core.renderField(shows, noCode).text], [false, "x$Height$"]);
  assert.deepEqual([Core.renderField(waits, withCode).waiting, Core.renderField(waits, withCode).text], [false, "x1080"]);
  // a date-only field is never waiting, since the date is always known
  assert.equal(Core.renderField(field("d", { value: "$Date$", waitForVars: true }), noCode).waiting, false);
  // fields without variables are never waiting
  assert.equal(Core.renderField(field("p", { value: "plain", waitForVars: true }), noCode).waiting, false);

  // and a waiting field writes nothing
  assert.equal(Core.generateCfgText({ fields: [waits], variables: noCode }), "");
  assert.equal(Core.generateCfgText({ fields: [waits], variables: withCode }), 'echoln "x1080"');
});

// ---------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------

const field = (id, props = {}) => ({
  id, prefix: "", hint: "", mode: "echo", locked: false, waitForVars: false, omitted: false, value: "", ...props,
});

test("default fields: ordinary fields, with variables where the code supplies the text", () => {
  const fields = Core.defaultFields();
  assert.deepEqual(
    fields.map((f) => f.id),
    ["say_team", "blank_top", "name", "code", "resolution", "setpos", "lineup", "howto", "blank_bottom"]
  );
  const by = (id) => fields.find((f) => f.id === id);
  assert.equal(by("name").prefix, "Crosshair: ");
  assert.equal(by("name").hint, "Crosshair name (also names the file)");
  assert.equal(by("setpos").prefix, "");
  // code and resolution are not special: just fields whose text uses variables
  assert.deepEqual(
    { prefix: by("code").prefix, value: by("code").value, mode: by("code").mode, locked: by("code").locked, wait: by("code").waitForVars },
    { prefix: "Code: ", value: "$Code$", mode: "echo", locked: true, wait: true }
  );
  assert.deepEqual(
    { prefix: by("resolution").prefix, value: by("resolution").value, mode: by("resolution").mode, locked: by("resolution").locked, wait: by("resolution").waitForVars },
    { prefix: "Resolution: ", value: "x$Height$", mode: "echo", locked: true, wait: true }
  );
  assert.equal(by("resolution").hint, "Fills in from the share code", "the explanation no longer suggests typing a resolution");
  // say_team is an ordinary as-typed field: it just has "say_team " as its prefix
  assert.deepEqual({ prefix: by("say_team").prefix, mode: by("say_team").mode, locked: by("say_team").locked }, { prefix: "say_team ", mode: "raw", locked: false });
  assert.equal(by("lineup").mode, "echo");
  // the blank lines are plain locked "as typed" fields, nothing more
  for (const id of ["blank_top", "blank_bottom"]) {
    assert.deepEqual(
      { prefix: by(id).prefix, mode: by(id).mode, locked: by(id).locked, value: by(id).value },
      { prefix: "", mode: "raw", locked: true, value: 'echoln "       "' }
    );
  }
  assert.deepEqual(fields.filter((f) => f.locked).map((f) => f.id), ["blank_top", "code", "resolution", "blank_bottom"]);
  assert.ok(fields.every((f) => f.omitted === false));
  assert.equal(fields.filter((f) => f.waitForVars).length, 2, "only code and resolution wait for variables");
  assert.notEqual(Core.defaultFields()[0], Core.defaultFields()[0], "each call returns fresh objects");
});

test("sanitizeFields drops bad entries and fills gaps from the defaults", () => {
  const out = Core.sanitizeFields([
    { id: "name", prefix: "Nombre: ", value: "x".repeat(999), mode: "weird", omitted: true, waitForVars: false },
    { id: "name", prefix: "duplicate" },
    { id: "bad id!", prefix: "x" },
    null,
    { id: "mine", value: "// hi", waitForVars: "yes" },
    { id: "lineup", prefix: 5, hint: null, locked: "yes", waitForVars: false },
  ]);
  const by = (id) => out.find((f) => f.id === id);
  assert.deepEqual(out.map((f) => f.id), ["name", "mine", "lineup"], "nothing is added back: no field is required");
  assert.equal(by("name").prefix, "Nombre: ");
  assert.equal(by("name").mode, "echo", "invalid mode -> the field's default");
  assert.equal(by("name").value.length, Core.MAX_VALUE);
  assert.equal(by("name").omitted, true);
  assert.deepEqual(
    { mode: by("mine").mode, locked: by("mine").locked, prefix: by("mine").prefix, wait: by("mine").waitForVars },
    { mode: "raw", locked: true, prefix: "", wait: false },
    "unknown ids get the user-added defaults"
  );
  assert.equal(by("lineup").prefix, "Lineup: ", "invalid prefix -> default");
  assert.equal(by("lineup").locked, false);
  assert.deepEqual(Core.sanitizeFields("nope"), []);
  assert.deepEqual(Core.sanitizeFields([]), [], "an emptied list stays empty");

  const many = Array.from({ length: 80 }, (_, i) => ({ id: "f" + i }));
  assert.equal(Core.sanitizeFields(many).length, Core.MAX_FIELDS);
  assert.equal(Core.sanitizeFields([{ id: "a", prefix: "p".repeat(99) }])[0].prefix.length, Core.MAX_PREFIX);
  assert.equal(Core.sanitizeFields([{ id: "a", hint: "h".repeat(999) }])[0].hint.length, Core.MAX_HINT);
});

test("the code and resolution lines can be deleted, and nothing brings them back by itself", () => {
  const fields = Core.defaultFields().filter((f) => f.id !== "code" && f.id !== "resolution");
  const back = Core.sanitizeFields(JSON.parse(JSON.stringify(fields)));
  assert.equal(back.some((f) => f.id === "code" || f.id === "resolution"), false);
  // and anyone can add their own line with the same variables
  const mine = { ...Core.newField("mine"), prefix: "Code: ", value: "$Code$", waitForVars: true };
  const text = Core.generateCfgText({ fields: [mine], variables: Core.variableValues(Core.decodeCrosshairCode(EXAMPLE_1080), EXAMPLE_1080) });
  assert.equal(text, `Code: ${EXAMPLE_1080}`, "a new field is written as typed, with the variable filled in");
});

test("fields saved before variables existed have their code and resolution lines converted", () => {
  const out = Core.sanitizeFields([
    { id: "code", prefix: "Share code: ", hint: "Paste a share code above", mode: "comment", locked: false, value: "", omitted: true },
    { id: "resolution", prefix: "Res: ", hint: "e.g. 1920x1080", mode: "echo", locked: false, value: "5120x2880" },
    { id: "plain", prefix: "", hint: "", mode: "raw", locked: false, value: "x" },
  ]);
  const by = (id) => out.find((f) => f.id === id);
  assert.deepEqual(
    { prefix: by("code").prefix, value: by("code").value, mode: by("code").mode, locked: by("code").locked, wait: by("code").waitForVars, omitted: by("code").omitted },
    { prefix: "Share code: ", value: "$Code$", mode: "comment", locked: true, wait: true, omitted: true },
    "code line: own prefix, mode and omitted state kept, text becomes $Code$"
  );
  assert.deepEqual(
    { value: by("resolution").value, wait: by("resolution").waitForVars, locked: by("resolution").locked, hint: by("resolution").hint, prefix: by("resolution").prefix },
    { value: "5120x$Height$", wait: true, locked: true, hint: "Fills in from the share code", prefix: "Res: " },
    "resolution: the width is kept, the height now comes from the code"
  );
  assert.equal(by("plain").waitForVars, false, "other fields just get the default");

  const empty = Core.sanitizeFields([{ id: "resolution", value: "" }, { id: "code" }]);
  assert.equal(empty[0].value, "x$Height$");
  assert.equal(empty[1].value, "$Code$");
  assert.equal(Core.sanitizeFields([{ id: "resolution", value: "x1080" }])[0].value, "x$Height$");
  const free = Core.sanitizeFields([{ id: "resolution", value: "4:3 stretched" }])[0];
  assert.deepEqual([free.value, free.waitForVars], ["4:3 stretched", false], "free text is kept as it was");

  // data that already has waitForVars is taken as it is
  const current = Core.sanitizeFields([{ id: "code", prefix: "Code: ", hint: "h", mode: "echo", locked: false, waitForVars: false, value: "my own text" }])[0];
  assert.deepEqual([current.value, current.locked, current.waitForVars], ["my own text", false, false]);
});

test("newField is a locked, as-typed field", () => {
  const f = Core.newField("c1");
  assert.deepEqual({ ...f, hint: "" }, { id: "c1", prefix: "", hint: "", mode: "raw", locked: true, waitForVars: false, omitted: false, value: "" });
  assert.ok(f.hint.length > 0);
});

test("the removed send mode in saved data becomes a say_team prefix with the text as typed", () => {
  const out = Core.sanitizeFields([
    { id: "say_team", prefix: "", mode: "send", value: "hello" },
    { id: "custom", prefix: "[T] ", mode: "send", value: "hi" },
    { id: "already", prefix: "say_team ", mode: "send", value: "x" },
    { id: "kept", prefix: "Lineup: ", mode: "echo", value: "y" },
  ]);
  const by = (id) => out.find((f) => f.id === id);
  assert.deepEqual({ prefix: by("say_team").prefix, mode: by("say_team").mode }, { prefix: "say_team ", mode: "raw" });
  assert.deepEqual({ prefix: by("custom").prefix, mode: by("custom").mode }, { prefix: "say_team [T] ", mode: "raw" });
  assert.deepEqual({ prefix: by("already").prefix, mode: by("already").mode }, { prefix: "say_team ", mode: "raw" }, "no double prefix");
  assert.deepEqual({ prefix: by("kept").prefix, mode: by("kept").mode }, { prefix: "Lineup: ", mode: "echo" }, "other fields untouched");
  assert.deepEqual(Core.MODES, ["echo", "comment", "raw"]);
  assert.equal(Core.generateCfgText({ fields: [by("say_team")] }), "say_team hello");
});

test("moveField and moveAmongVisible reorder without mutating", () => {
  const f = (id, omitted = false) => field(id, { omitted });
  const list = [f("a"), f("b"), f("c"), f("d")];
  const ids = (l) => l.map((x) => x.id);
  assert.deepEqual(ids(Core.moveField(list, "d", "b")), ["a", "d", "b", "c"]);
  assert.deepEqual(ids(Core.moveField(list, "a", null)), ["b", "c", "d", "a"]);
  assert.deepEqual(ids(Core.moveField(list, "b", "b")), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(Core.moveField(list, "zzz", "a")), ["a", "b", "c", "d"]);

  assert.deepEqual(ids(Core.moveAmongVisible(list, "b", -1)), ["b", "a", "c", "d"]);
  assert.deepEqual(ids(Core.moveAmongVisible(list, "b", 1)), ["a", "c", "b", "d"]);
  assert.deepEqual(ids(Core.moveAmongVisible(list, "a", -1)), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(Core.moveAmongVisible(list, "d", 1)), ["a", "b", "c", "d"]);
  const withHidden = [f("a"), f("b", true), f("c"), f("d")];
  assert.deepEqual(ids(Core.moveAmongVisible(withHidden, "a", 1)), ["b", "c", "a", "d"], "hidden fields are skipped over");
  assert.deepEqual(ids(list), ["a", "b", "c", "d"], "input not mutated");
  assert.strictEqual(Core.moveField(list, "d", "b")[1], list[3], "same field objects are kept");
});

test("clearUnlocked empties unlocked values only, and returns copies", () => {
  const list = [field("a", { value: "x" }), field("b", { value: "keep", locked: true }), field("c", { value: "y", prefix: "P: ", hint: "h", mode: "comment" })];
  const out = Core.clearUnlocked(list);
  assert.deepEqual(out.map((f) => f.value), ["", "keep", ""]);
  assert.deepEqual({ p: out[2].prefix, h: out[2].hint, m: out[2].mode }, { p: "P: ", h: "h", m: "comment" }, "prefix, explanation and mode are untouched");
  assert.equal(list[0].value, "x", "input not mutated");
});

test("generateCfgText: every mode, prefixes, omitted fields, cl_ commands last", () => {
  const fields = [
    field("a", { mode: "raw", prefix: "say_team ", value: "hi" }),
    field("b", { prefix: "Name: ", value: 'my "x"' }),
    field("c", { mode: "comment", prefix: "Lineup: ", value: 'say "hi"' }),
    field("d", { mode: "raw", value: 'echoln "       "' }),
    field("e", { mode: "raw", prefix: "// ", value: "credit" }),
    field("f", { value: "   " }),
    field("g", { prefix: "Only a prefix: " }),
    field("h", { value: "hidden", omitted: true }),
    field("name", { prefix: "Crosshair: ", value: "mirage.cfg" }),
    field("i", { mode: "weird", value: "unknown mode falls back to echo" }),
    field("j", { mode: "send", value: "the old send mode is not a mode any more" }),
  ];
  assert.deepEqual(Core.generateCfgText({ fields, conVars: ["cl_a 1", "cl_b 2"] }).split("\n"), [
    "say_team hi",
    'echoln "Name: my x"',
    '// Lineup: say "hi"',
    'echoln "       "',
    "// credit",
    'echoln "Crosshair: mirage"',
    'echoln "unknown mode falls back to echo"',
    'echoln "the old send mode is not a mode any more"',
    "cl_a 1",
    "cl_b 2",
  ]);
  assert.equal(Core.generateCfgText({ fields: [], conVars: [] }), "");
});

test("generateCfgText fills variables in, in any mode and any field", () => {
  const variables = Core.variableValues(Core.decodeCrosshairCode(EXAMPLE_2880), EXAMPLE_2880, new Date(2026, 0, 5));
  const fields = [
    field("a", { prefix: "Code: ", value: "$Code$" }),
    field("b", { mode: "comment", prefix: "Made ", value: "$Date$ at $height$ px" }),
    field("c", { mode: "raw", value: "cl_crosshairgap_demo $Gap$ $Thickness$ $Color$" }),
    field("d", { value: "no variables here, just $5$ and $Nope$" }),
    field("name", { prefix: "N: ", value: "$Style$_$Height$.cfg" }),
  ];
  assert.deepEqual(Core.generateCfgText({ fields, variables }).split("\n"), [
    `echoln "Code: ${EXAMPLE_2880}"`,
    "// Made 2026-01-05 at 2880 px",
    "cl_crosshairgap_demo 534 20 0 0 0",
    'echoln "no variables here, just $5$ and $Nope$"',
    'echoln "N: 8_2880"',
  ]);
});

test("generateCfgText with the default fields", () => {
  const fields = Core.defaultFields().map((f) =>
    ({ name: { ...f, value: "window" }, say_team: { ...f, value: "smoke" } }[f.id] || f));
  const variables = Core.variableValues(Core.decodeCrosshairCode(EXAMPLE_1080), EXAMPLE_1080);
  assert.deepEqual(Core.generateCfgText({ fields, conVars: ["cl_x 1"], variables }).split("\n"), [
    "say_team smoke",
    'echoln "       "',
    'echoln "Crosshair: window"',
    `echoln "Code: ${EXAMPLE_1080}"`,
    'echoln "Resolution: x1080"',
    'echoln "       "',
    "cl_x 1",
  ]);
  // before there is a code, the lines that wait for it write nothing
  const noCode = Core.generateCfgText({ fields, variables: Core.variableValues(null, "") }).split("\n");
  assert.deepEqual(noCode, ["say_team smoke", 'echoln "       "', 'echoln "Crosshair: window"', 'echoln "       "']);
});

// ---------------------------------------------------------------------
// File name
// ---------------------------------------------------------------------

test("cfgFileName cleans names when asked and never blocks saving", () => {
  assert.deepEqual(Core.cfgFileName("potato banana/123", true), { fileName: "potato_banana123.cfg" });
  assert.deepEqual(Core.cfgFileName("  My Xhair!!.cfg ", true), { fileName: "My_Xhair.cfg" });
  assert.deepEqual(Core.cfgFileName("Café Ñandú", true), { fileName: "Cafe_Nandu.cfg" });
  assert.deepEqual(Core.cfgFileName("a - b__c", true), { fileName: "a_-_b_c.cfg" });
  assert.deepEqual(Core.cfgFileName("my crosshair", false), { fileName: "my crosshair.cfg" });
  assert.deepEqual(Core.cfgFileName("keep.cfg", false), { fileName: "keep.cfg" });

  for (const sanitize of [true, false]) {
    assert.deepEqual(Core.cfgFileName("", sanitize), { fileName: "" });
    assert.deepEqual(Core.cfgFileName("   ", sanitize), { fileName: "" });
    assert.deepEqual(Core.cfgFileName(".cfg", sanitize), { fileName: "" });
  }
});

test("cfgFileName: a name that can't be a file name gives a notice and no suggestion, not an error", () => {
  const bad = Core.cfgFileName("potato banana/123", false);
  assert.equal(bad.fileName, "");
  assert.equal(bad.error, undefined);
  assert.equal(
    bad.notice,
    "The name contains characters not allowed in file names (< > : \" / \\ | ? *), so the file name won't be pre-filled."
  );
  for (const [name, sanitize] of [["trailing.", false], ["nul", true], ["nul", false], ["///", true], ["a:b", false], ["CON", true]]) {
    const r = Core.cfgFileName(name, sanitize);
    assert.equal(r.fileName, "", name);
    assert.equal(r.error, undefined, name);
    assert.match(r.notice, /won't be pre-filled/, name);
  }
});

// ---------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------

const presetData = (nameValue = "") => ({
  fields: Core.defaultFields().map((f) => (f.id === "name" ? { ...f, value: nameValue } : f)),
});

test("the Default preset is built in and restores the default fields", () => {
  const d = Core.defaultPreset();
  assert.equal(d.name, "Default");
  assert.deepEqual(d.data.fields, Core.defaultFields());
  assert.equal(Core.isReservedPresetName(" default "), true);
  assert.equal(Core.isReservedPresetName("Defaults"), false);
  assert.deepEqual(Core.findPreset([], "default").data.fields, Core.defaultFields(), "found even though it is not in the saved list");
  assert.equal(Core.findPreset([], "nothing"), null);
  // can't be saved over, and is dropped from saved/imported lists
  assert.equal(Core.upsertPreset([], "Default", presetData()).length, 0);
  assert.equal(Core.upsertPreset([], " DEFAULT ", presetData()).length, 0);
  assert.deepEqual(Core.sanitizePresets([{ name: "Default", data: presetData() }, { name: "Mine", data: presetData() }]).map((p) => p.name), ["Mine"]);
});

test("presets: save, overwrite (ignoring case), find, remove, limits", () => {
  let list = [];
  list = Core.upsertPreset(list, "  Smokes ", presetData("a"));
  list = Core.upsertPreset(list, "Flashes", presetData("b"));
  assert.deepEqual(list.map((p) => p.name), ["Smokes", "Flashes"]);
  assert.equal(Core.findPreset(list, "smokes").data.fields.find((f) => f.id === "name").value, "a");

  const before = list;
  list = Core.upsertPreset(list, "SMOKES", presetData("c"));
  assert.deepEqual(list.map((p) => p.name), ["SMOKES", "Flashes"], "same name replaces in place");
  assert.equal(Core.findPreset(list, "Smokes").data.fields.find((f) => f.id === "name").value, "c");
  assert.equal(before[0].name, "Smokes", "input list is not mutated");

  assert.equal(Core.upsertPreset(list, "   ", presetData()).length, 2, "empty name ignored");
  assert.equal(Core.upsertPreset(list, "ok", null).length, 2, "invalid data ignored");
  assert.equal(Core.upsertPreset(list, "x".repeat(99), presetData())[2].name.length, Core.MAX_PRESET_NAME);
  assert.deepEqual(Core.removePreset(list, "flashes").map((p) => p.name), ["SMOKES"]);

  let full = [];
  for (let i = 0; i < Core.MAX_PRESETS + 5; i++) full = Core.upsertPreset(full, "p" + i, presetData());
  assert.equal(full.length, Core.MAX_PRESETS, "list is capped");
  assert.equal(Core.upsertPreset(full, "p0", presetData("changed")).length, Core.MAX_PRESETS, "existing names can still be overwritten when full");
});

test("sanitizePresets drops broken and duplicate entries and cleans the data", () => {
  const out = Core.sanitizePresets([
    { name: "A", data: presetData() },
    { name: "a", data: presetData() },
    { name: "", data: presetData() },
    { name: "B", data: null },
    { name: "B2", data: [1] },
    { name: 5, data: presetData() },
    null,
    { name: "C", data: { fields: [{ id: "x", value: "v" }] } },
  ]);
  assert.deepEqual(out.map((p) => p.name), ["A", "C"]);
  assert.deepEqual(out[1].data.fields.map((f) => f.id), ["x"]);
  assert.deepEqual(Core.sanitizePresets("nope"), []);
});

test("saved data from the previous version is converted to fields", () => {
  const old = {
    order: ["c1", "code", "name", "blank_top", "say_team", "resolution", "setpos", "lineup", "howto", "bogus"],
    omitted: ["lineup", "c2"],
    prefixes: { code: "Share code: ", name: "" },
    modes: { code: "comment", resolution: "omit" },
    custom: [{ id: "c1", text: "// Config by me" }, { id: "blank_top", text: 'echoln "       "' }, { id: "c2", text: "gone?" }],
    values: { name: "mirage", howto: "jump" },
  };
  const fields = Core.fieldsFromPreviousVersion(old);
  const by = (id) => fields.find((f) => f.id === id);
  assert.deepEqual(fields.map((f) => f.id).slice(0, 4), ["c1", "code", "name", "blank_top"]);
  assert.deepEqual(
    { prefix: by("c1").prefix, mode: by("c1").mode, locked: by("c1").locked, value: by("c1").value },
    { prefix: "", mode: "raw", locked: true, value: "// Config by me" },
    "custom lines become locked as-typed fields"
  );
  assert.equal(by("blank_top").hint, "", "the blank lines keep their (empty) explanation");
  assert.equal(by("code").prefix, "Share code: ");
  assert.equal(by("code").mode, "comment");
  assert.deepEqual([by("code").value, by("code").waitForVars], ["$Code$", true], "the code line now uses the variable");
  assert.deepEqual([by("resolution").value, by("resolution").waitForVars], ["x$Height$", true], "and so does the resolution line");
  assert.equal(by("name").prefix, "", "an emptied prefix stays empty");
  assert.equal(by("resolution").mode, "echo", "the old 'omit' mode is not a mode any more");
  assert.deepEqual(
    { prefix: by("say_team").prefix, mode: by("say_team").mode },
    { prefix: "say_team ", mode: "raw" },
    "say_team, which used to be sent as a command, is now just a prefix"
  );
  assert.equal(by("lineup").omitted, true);
  assert.equal(by("c2").omitted, true);
  assert.equal(by("name").value, "mirage");
  assert.equal(by("howto").value, "jump");
  assert.equal(by("name").locked, false);

  // old presets are converted the same way, whatever they hold
  const presets = Core.sanitizePresets([{ name: "Old", data: old }, { name: "Sparse", data: { values: { name: "n" } } }]);
  assert.deepEqual(presets.map((p) => p.name), ["Old", "Sparse"]);
  assert.equal(presets[1].data.fields.find((f) => f.id === "name").value, "n");
  assert.equal(presets[0].data.fields.find((f) => f.id === "code").prefix, "Share code: ");
});

test("presets file: export, import, merge", () => {
  let list = [];
  list = Core.upsertPreset(list, "Smokes", presetData("a"));
  list = Core.upsertPreset(list, "Flashes", presetData("b"));

  const text = Core.presetsToJson(list);
  const file = JSON.parse(text);
  assert.equal(file.type, "cs2-crosshair-extractor-presets");
  assert.equal(file.version, 2);
  assert.equal(file.presets.length, 2);
  assert.equal(text.includes("CSpaXv3q"), false, "no share code in the file");

  const back = Core.parsePresetsFile(text);
  assert.deepEqual(back.presets, list);
  assert.equal(back.dropped, 0);

  // other shapes
  assert.equal(Core.parsePresetsFile(JSON.stringify(list)).presets.length, 2, "plain list");
  assert.equal(Core.parsePresetsFile(JSON.stringify(list[0])).presets.length, 1, "single preset");
  const mixed = Core.parsePresetsFile(JSON.stringify({ presets: [list[0], { name: "Default", data: presetData() }, { name: "bad", data: 5 }] }));
  assert.deepEqual(mixed.presets.map((p) => p.name), ["Smokes"]);
  assert.equal(mixed.dropped, 2);

  // more than the 30 a list can hold: all valid ones are returned, merge applies the cap
  const lots = Array.from({ length: 45 }, (_, i) => ({ name: "p" + i, data: presetData() }));
  assert.equal(Core.parsePresetsFile(JSON.stringify(lots)).presets.length, 45);
  assert.equal(Core.parsePresetsFile(JSON.stringify(lots)).dropped, 0);

  // bad files
  assert.match(Core.parsePresetsFile("{not json").error, /isn't valid JSON/);
  assert.match(Core.parsePresetsFile('{"hello": 1}').error, /doesn't contain any presets/);
  assert.match(Core.parsePresetsFile('{"presets": []}').error, /usable presets/);
  assert.match(Core.parsePresetsFile('"text"').error, /doesn't contain any presets/);

  // merge: replaces by name, adds new ones, skips when full
  const merged = Core.mergePresets(
    [{ name: "Smokes", data: presetData("old") }],
    [{ name: "smokes", data: presetData("new") }, { name: "Flashes", data: presetData("b") }]
  );
  assert.deepEqual([merged.added, merged.replaced, merged.skipped], [1, 1, 0]);
  assert.deepEqual(merged.presets.map((p) => p.name), ["smokes", "Flashes"]);
  let full = [];
  for (let i = 0; i < Core.MAX_PRESETS; i++) full = Core.upsertPreset(full, "p" + i, presetData());
  const over = Core.mergePresets(full, [{ name: "extra", data: presetData() }, { name: "p3", data: presetData("again") }]);
  assert.deepEqual([over.added, over.replaced, over.skipped, over.presets.length], [0, 1, 1, Core.MAX_PRESETS]);
});

test("exec command, subfolder and old per-line APIs are gone", () => {
  for (const name of ["buildExecCommand", "parseRelativeCfgPath", "normalizeOrder", "normalizeModes", "normalizePrefixes", "sanitizeCustomLines", "FIELD_IDS"]) {
    assert.equal(Core[name], undefined, name);
  }
});
