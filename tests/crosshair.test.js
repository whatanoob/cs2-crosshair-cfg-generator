const test = require("node:test");
const assert = require("node:assert/strict");

const Core = require("../crosshair.js");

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
    SourceCode: EXAMPLE_2880,
    Height: "2880",
    SourceHeight: "2880",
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
  // code and resolution are fields whose text uses variables
  assert.deepEqual(
    { prefix: by("code").prefix, value: by("code").value, mode: by("code").mode, locked: by("code").locked, wait: by("code").waitForVars },
    { prefix: "Code: ", value: "$Code$", mode: "echo", locked: true, wait: true }
  );
  assert.deepEqual(
    { prefix: by("resolution").prefix, value: by("resolution").value, mode: by("resolution").mode, locked: by("resolution").locked, wait: by("resolution").waitForVars },
    { prefix: "Resolution: ", value: "$Height$p", mode: "echo", locked: true, wait: true }
  );
  assert.equal(by("resolution").hint, "Fills in from the share code");
  // say_team is an as-typed field with "say_team " as its prefix
  assert.deepEqual({ prefix: by("say_team").prefix, mode: by("say_team").mode, locked: by("say_team").locked }, { prefix: "say_team ", mode: "raw", locked: false });
  assert.equal(by("lineup").mode, "echo");
  // the blank lines are locked as-typed fields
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

test("newField is a locked, as-typed field", () => {
  const f = Core.newField("c1");
  assert.deepEqual({ ...f, hint: "" }, { id: "c1", prefix: "", hint: "", mode: "raw", locked: true, waitForVars: false, omitted: false, value: "" });
  assert.ok(f.hint.length > 0);
});

test("there are three modes, and say_team is an ordinary as-typed field", () => {
  assert.deepEqual(Core.MODES, ["echo", "comment", "raw"]);
  const sayTeam = Core.defaultFields().find((f) => f.id === "say_team");
  assert.equal(Core.generateCfgText({ fields: [{ ...sayTeam, value: "hello" }] }), "say_team hello");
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
  ];
  assert.deepEqual(Core.generateCfgText({ fields, conVars: ["cl_a 1", "cl_b 2"] }).split("\n"), [
    "say_team hi",
    'echoln "Name: my x"',
    '// Lineup: say "hi"',
    'echoln "       "',
    "// credit",
    'echoln "Crosshair: mirage"',
    'echoln "unknown mode falls back to echo"',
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
    'echoln "Resolution: 1080p"',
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

test("presets file: export, import, merge", () => {
  let list = [];
  list = Core.upsertPreset(list, "Smokes", presetData("a"));
  list = Core.upsertPreset(list, "Flashes", presetData("b"));

  const text = Core.presetsToJson(list);
  const file = JSON.parse(text);
  assert.deepEqual(Object.keys(file), ["type", "presets"], "just a type and the presets, no version");
  assert.equal(file.type, "cs2-crosshair-cfg-generator-presets");
  assert.equal(file.presets.length, 2);
  assert.equal(text.includes("CSpaXv3q"), false, "no share code in the file");

  const back = Core.parsePresetsFile(text);
  assert.deepEqual(back.presets, list);
  assert.equal(back.dropped, 0);

  // entries that can't be used are left out and counted
  const wrap = (presets) => JSON.stringify({ type: "cs2-crosshair-cfg-generator-presets", presets });
  const mixed = Core.parsePresetsFile(wrap([list[0], { name: "Default", data: presetData() }, { name: "bad", data: 5 }]));
  assert.deepEqual(mixed.presets.map((p) => p.name), ["Smokes"]);
  assert.equal(mixed.dropped, 2);

  // more than the 30 a list can hold: every valid one is returned, merge applies the limit
  const lots = Array.from({ length: 45 }, (_, i) => ({ name: "p" + i, data: presetData() }));
  assert.equal(Core.parsePresetsFile(wrap(lots)).presets.length, 45);
  assert.equal(Core.parsePresetsFile(wrap(lots)).dropped, 0);
  assert.equal(Core.sanitizePresets(lots).length, Core.MAX_PRESETS, "but a saved list is limited");

  // only the format Export writes is accepted
  assert.match(Core.parsePresetsFile(JSON.stringify(list)).error, /isn't a presets file from this tool/, "a bare list");
  assert.match(Core.parsePresetsFile(JSON.stringify(list[0])).error, /isn't a presets file from this tool/, "a single preset");
  assert.match(Core.parsePresetsFile(JSON.stringify({ presets: list })).error, /isn't a presets file from this tool/, "no type");
  assert.match(Core.parsePresetsFile(JSON.stringify({ type: "something-else", presets: list })).error, /isn't a presets file from this tool/, "another tool's type");
  assert.match(Core.parsePresetsFile('{"name": "package", "version": "1.0.0"}').error, /isn't a presets file from this tool/, "unrelated JSON");
  assert.match(Core.parsePresetsFile('"text"').error, /isn't a presets file from this tool/);
  assert.match(Core.parsePresetsFile("null").error, /isn't a presets file from this tool/);
  assert.match(Core.parsePresetsFile("{not json").error, /isn't valid JSON/);
  assert.match(Core.parsePresetsFile('{"type": "cs2-crosshair-cfg-generator-presets"}').error, /doesn't contain any presets/);
  assert.match(Core.parsePresetsFile(wrap([])).error, /usable presets/);
  assert.match(Core.parsePresetsFile(wrap([{ name: "Default", data: presetData() }])).error, /usable presets/);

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

// ---------------------------------------------------------------------
// Converting to another screen height
// IN_GAME holds values CS2 produced when these codes were imported at a screen
// height of 1440 (`find cl_crosshair`, 2026-12-22). Together they pin down the
// formula, which commands scale, the rounding and the limits.
// ---------------------------------------------------------------------

const IN_GAME = [
  // stored for 720 (x2): whole numbers; split distance and spread limit scale too
  { code: "CSvAixoZFEdHaBYdViQ3vKpYVNuuxdZAmwfJzySEXyJfAd", target: 1440, gap: -6, length: 14, thickness: 4, splitDistance: 14, spreadLimit: 200 },
  // stored for 960 (x1.5): -4.5, 4.5, 1.5, 4.5 and 13.5 round away from zero
  { code: "CSA96MPTGOmEszuPfSFWVy23bQHv5jKRQAy3WAHPnV2ioM", target: 1440, gap: -5, length: 5, thickness: 2, splitDistance: 5, spreadLimit: 14 },
  // stored for 1080 (x4/3): -2.67, 2.67, 1.33, 5.33 and 170.67 round to the nearest
  { code: "CSQPkEV7AMcqE2ZpFfYTUOas3dwjyrqwenOhJD8WpTDAfK", target: 1440, gap: -3, length: 3, thickness: 1, splitDistance: 5, spreadLimit: 171 },
  // stored for 4320 (x1/3): -0.33 and 0.33 don't drop to 0
  { code: "CS7AP5HLCnyuBpRb7wGxkh5n73pAnCrhBPA6khhdMz3FQk", target: 1440, gap: -1, length: 1, thickness: 1, splitDistance: 2, spreadLimit: 40 },
  // stored for 360 (x4): -4000, 280 and 36 are clamped to the commands' limits
  { code: "CSeXYC9xXM67o2eYjJwoRhyCmzFby8MxCu8kjdmQzdikBZ", target: 1440, gap: -3840, length: 255, thickness: 32, splitDistance: 120, spreadLimit: 240 },
];

test("converting reproduces the values CS2 produced when it imported the same codes", () => {
  for (const sample of IN_GAME) {
    const c = Core.convertToHeight(Core.decodeCrosshairCode(sample.code), sample.target);
    assert.deepEqual(
      [c.gap, c.length, c.thickness, c.splitDistance, c.spreadLimit],
      [sample.gap, sample.length, sample.thickness, sample.splitDistance, sample.spreadLimit],
      sample.code
    );
    assert.equal(c.screenHeight, sample.target);
  }
});

const SIZES = {
  height: 1080, style: 4, recoil: false, dot: true, t: false,
  color: [10, 20, 30, 200], outlineColor: [1, 2, 3, 255], outlineMode: 1, thickness: 2,
  gap: -4, length: 6, spreadLimit: 100, splitDistance: 7, inner: 50, outer: 20, ratio: 30,
  scopeUsesColor: true, scopeDot: 90,
};

test("cappedSizes lists the sizes a conversion pushes past CS2's limits", () => {
  // Sample E: CS2 itself capped gap, length and thickness when it imported this code at 1440.
  const e = Core.decodeCrosshairCode(IN_GAME[4].code);
  assert.deepEqual(Core.cappedSizes(e, 1440), [
    { key: "gap", from: -1000, wanted: -4000, value: -3840, drawn: true },
    { key: "length", from: 70, wanted: 280, value: 255, drawn: true },
    { key: "thickness", from: 9, wanted: 36, value: 32, drawn: true },
  ]);
  const converted = Core.convertToHeight(e, 1440);
  for (const { key, value } of Core.cappedSizes(e, 1440)) assert.equal(converted[key], value, key);

  // Nothing is capped without a conversion, or when everything fits.
  assert.deepEqual(Core.cappedSizes(e, null), []);
  assert.deepEqual(Core.cappedSizes(e, 360), []);
  assert.deepEqual(Core.cappedSizes(e, 720), []);

  // Split distance and spread limit only show on the styles that use them.
  const wide = { ...SIZES, splitDistance: 100, spreadLimit: 200 };
  const drawn = (style) =>
    Core.cappedSizes(Core.decodeCrosshairCode(buildCode({ ...wide, style })), 2160).map(({ key, drawn }) => [key, drawn]);
  assert.deepEqual(drawn(2), [["splitDistance", true], ["spreadLimit", true]], "Dynamic Cross (Legacy) uses both");
  assert.deepEqual(drawn(0), [["splitDistance", false], ["spreadLimit", true]], "other dynamic styles use the spread limit");
  assert.deepEqual(drawn(7), [["splitDistance", false], ["spreadLimit", true]]);
  assert.deepEqual(drawn(4), [["splitDistance", false], ["spreadLimit", false]], "static styles use neither");
  assert.deepEqual(drawn(8), [["splitDistance", false], ["spreadLimit", false]]);
});

test("readTargetHeight accepts whole pixel heights in range; empty means no conversion", () => {
  for (const empty of ["", "   ", undefined, null]) {
    assert.deepEqual(Core.readTargetHeight(empty), { height: null, invalid: false });
  }
  assert.deepEqual(Core.readTargetHeight("1440"), { height: 1440, invalid: false });
  assert.deepEqual(Core.readTargetHeight(" 1440p "), { height: 1440, invalid: false });
  assert.deepEqual(Core.readTargetHeight("2160 px"), { height: 2160, invalid: false });
  assert.deepEqual(Core.readTargetHeight(String(Core.MIN_HEIGHT)), { height: Core.MIN_HEIGHT, invalid: false });
  assert.deepEqual(Core.readTargetHeight(String(Core.MAX_HEIGHT)), { height: Core.MAX_HEIGHT, invalid: false });
  for (const bad of ["14", "239", String(Core.MAX_HEIGHT + 1), "1440.5", "-1080", "1e3", "abc", "1440x", "1 440"]) {
    assert.deepEqual(Core.readTargetHeight(bad), { height: null, invalid: true }, bad);
  }
});

test("converting doubles or halves the sizes and leaves everything else alone", () => {
  const settings = Core.decodeCrosshairCode(buildCode(SIZES));
  const before = JSON.parse(JSON.stringify(settings));

  const up = Core.convertToHeight(settings, 2160);
  assert.deepEqual(settings, before, "the input is not modified");
  assert.notEqual(up.color, settings.color, "arrays are copies");
  assert.deepEqual([up.gap, up.length, up.thickness, up.splitDistance, up.spreadLimit], [-8, 12, 4, 14, 200]);
  assert.equal(up.screenHeight, 2160);
  assert.equal(up.sourceHeight, 1080);
  const sizes = ["gap", "length", "thickness", "splitDistance", "spreadLimit", "screenHeight", "sourceHeight"];
  const without = (s) => Object.fromEntries(Object.entries(s).filter(([key]) => !sizes.includes(key)));
  assert.deepEqual(without(up), without(settings), "colors, alphas, flags, style and outline mode are untouched");

  const down = Core.convertToHeight(settings, 540);
  assert.deepEqual(
    [down.gap, down.length, down.thickness, down.splitDistance, down.spreadLimit, down.screenHeight],
    [-2, 3, 1, 4, 50, 540],
    "split distance 3.5 rounds away from zero"
  );

  // and back again, where the math is exact
  const { sourceHeight: kept, ...back } = Core.convertToHeight(up, 1080);
  assert.equal(kept, 1080, "sourceHeight stays the height stored in the code");
  assert.deepEqual(back, settings);
});

test("no target, an invalid target or the stored height changes nothing", () => {
  const settings = Core.decodeCrosshairCode(buildCode(SIZES));
  for (const target of [null, undefined, NaN, 1080, 100, 99999, 1440.5, "1440"]) {
    const { sourceHeight, ...values } = Core.convertToHeight(settings, target);
    assert.deepEqual(values, settings, String(target));
    assert.equal(sourceHeight, 1080);
  }
});

test("converted sizes stay within the commands' limits, and a size that isn't 0 never becomes 0", () => {
  const big = Core.decodeCrosshairCode(buildCode({ ...SIZES, height: 240, gap: 3000, length: 200, thickness: 30, splitDistance: 100, spreadLimit: 100 }));
  const up = Core.convertToHeight(big, 4320);
  assert.deepEqual([up.gap, up.length, up.thickness, up.splitDistance, up.spreadLimit], [3840, 255, 32, 127, 255]);
  const negative = Core.decodeCrosshairCode(buildCode({ ...SIZES, height: 240, gap: -3000 }));
  assert.equal(Core.convertToHeight(negative, 4320).gap, -3840);

  const thin = Core.decodeCrosshairCode(buildCode({ ...SIZES, height: 4320, thickness: 1, gap: -1, length: 1, splitDistance: 1, spreadLimit: 0 }));
  const down = Core.convertToHeight(thin, 240);
  assert.deepEqual([down.gap, down.length, down.thickness, down.splitDistance, down.spreadLimit], [-1, 1, 1, 1, 0]);

  const zero = Core.decodeCrosshairCode(buildCode({ ...SIZES, gap: 0, length: 0, thickness: 0 }));
  const zeroUp = Core.convertToHeight(zero, 2160);
  assert.ok(Object.is(zeroUp.gap, 0), "0 stays 0 (not -0)");
  assert.deepEqual([zeroUp.length, zeroUp.thickness], [0, 0]);
});

test("variables follow the converted settings; $SourceHeight$ and $SourceCode$ are what was pasted", () => {
  const code = buildCode(SIZES);
  const settings = Core.decodeCrosshairCode(code);
  const v = Core.variableValues(Core.convertToHeight(settings, 2160), code);
  assert.deepEqual([v.Height, v.SourceHeight, v.Gap, v.Length, v.Thickness], ["2160", "1080", "-8", "12", "4"]);
  assert.equal(v.Code, Core.convertCode(code, 2160), "$Code$ is the code for the converted crosshair");
  assert.equal(v.SourceCode, code);
  const plain = Core.variableValues(settings, code);
  assert.deepEqual([plain.Height, plain.SourceHeight, plain.Code, plain.SourceCode], ["1080", "1080", code, code]);
  // Text that isn't a valid code is passed through.
  assert.equal(Core.variableValues(Core.convertToHeight(settings, 2160), "CODE").Code, "CODE");
});

// The 32 bytes of a code, and a code from 32 bytes, written separately from crosshair.js.
function bytesOf(code) {
  let n = 0n;
  for (let i = code.length - 1; i >= 2; i--) n = n * 57n + BigInt(Core.ALPHABET.indexOf(code[i]));
  const bytes = [];
  for (let i = 0; i < 32; i++) {
    bytes.unshift(Number(n & 255n));
    n >>= 8n;
  }
  return bytes;
}

function codeFromBytes(bytes) {
  const b = bytes.slice();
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

test("convertCode gives the code for the converted crosshair", () => {
  for (const sample of IN_GAME) {
    const converted = Core.convertCode(sample.code, sample.target);
    assert.match(converted, /^CS[A-Za-z0-9]{44}$/);
    const { sourceHeight, ...expected } = Core.convertToHeight(Core.decodeCrosshairCode(sample.code), sample.target);
    assert.deepEqual(Core.decodeCrosshairCode(converted), expected, sample.code);
  }
  // Nothing to convert: the code itself, trimmed. Not a code: null.
  const code = buildCode(SIZES);
  for (const target of [null, undefined, 1080, 100, 99999, 1440.5]) assert.equal(Core.convertCode(` ${code} `, target), code, String(target));
  assert.equal(Core.convertCode("CSnope", 1440), null);
  assert.equal(Core.convertCode(EXAMPLE_1080.slice(0, -1) + "Q", 1440), null, "a checksum that doesn't match");
});

test("convertCode changes only the height, the five sizes and the checksum", () => {
  // Every byte the decoder doesn't read, and the bits that share a byte with a size, are set.
  const bytes = bytesOf(buildCode({ ...SIZES, outlineMode: 2, inner: 51, gap: -300 }));
  for (let i = 23; i < 32; i++) bytes[i] = 200 + i;
  const code = codeFromBytes(bytes);
  assert.ok(Core.decodeCrosshairCode(code), "the test code is valid");

  const converted = Core.convertCode(code, 2160);
  const after = bytesOf(converted);
  const changed = [0, 2, 3, 13, 14, 15, 16, 17, 18];
  for (let i = 0; i < 32; i++) {
    if (!changed.includes(i)) assert.equal(after[i], bytes[i], `byte ${i}`);
  }
  assert.equal(after[2] | (after[3] << 8), 2160, "the stored height");
  assert.equal(after[13] >> 6, 2, "the outline mode shares a byte with the thickness");
  assert.equal(after[13] & 63, 4, "thickness 2 -> 4");
  assert.equal(((after[14] | (after[15] << 8)) << 16) >> 16, -600, "gap -300 -> -600");
  assert.equal(after[18] >> 7, 1, "the inner split alpha's lowest bit shares a byte with the split distance");
  assert.equal(after[18] & 127, 14, "split distance 7 -> 14");
  assert.deepEqual([after[16], after[17]], [12, 200], "length and spread limit");

  // Going back where the maths is exact gives the same code.
  assert.equal(Core.convertCode(converted, 1080), code);
});

test("rewriteForHeight changes the share code, and the height in text but not in commands", () => {
  const code = EXAMPLE_1080;
  const newCode = Core.convertCode(code, 1440);
  const cases = [
    [`echoln "Code: ${code}"`, `echoln "Code: ${newCode}"`],
    [`say_team "${code}" // ${code}`, `say_team "${newCode}" // ${newCode}`],
    [`alias x "${code}"`, `alias x "${newCode}"`, "the code changes anywhere"],
    ['echoln "Resolution: 1920x1080"', 'echoln "Resolution: 1920x1440"'],
    ['echoln "Resolution: x1080"', 'echoln "Resolution: x1440"'],
    ['echoln "Resolution: 1080p"', 'echoln "Resolution: 1440p"'],
    ['echoln "Resolution: 1080p (any width)"', 'echoln "Resolution: 1440p (any width)"'],
    ['echoln "Res Height: 1080"', 'echoln "Res Height: 1440"'],
    ["// made for 1080p, 1080px or 1080 px.", "// made for 1440p, 1440px or 1440 px."],
    ["// 1920 x 1080, 1920×1080 and 1920X1080", "// 1920 x 1440, 1920×1440 and 1920X1440"],
    ["// setpos 1080.000000 -1080.5 0.1080 11080 10800", null, "decimals, negatives and longer numbers"],
    ['echoln "Crosshair: Spawn1080 Spawn_1080 box1080"', null, "part of a word"],
    ['echoln "1080x810 and 1080 x 810"', null, "a width, not a height"],
    ["fps_max 1080", null, "a command's value"],
    ["fps_max 1080 // at 1080", "fps_max 1080 // at 1440", "only the comment"],
    ['say_team "at 1080"; fps_max 1080', 'say_team "at 1440"; fps_max 1080', "only the text command"],
    ['echoln "see http://x/1080"', 'echoln "see http://x/1440"', "// inside quotes isn't a comment"],
    ['bind f "say 1080"', null, "the text of a bound command isn't echo or say"],
    ['"echoln" "1080"', '"echoln" "1440"'],
    ["", null],
  ];
  const lines = cases.map(([before]) => before);
  const { lines: out, changes } = Core.rewriteForHeight(lines, { code, newCode, from: 1080, to: 1440 });
  cases.forEach(([before, after, why], i) => assert.equal(out[i], after ?? before, why || before));
  assert.equal(changes.length, cases.filter(([, after]) => after !== null).length);
  assert.deepEqual(changes[0], { before: lines[0], after: out[0], code: true, heights: 0 });
  assert.deepEqual(changes[3], { before: lines[3], after: out[3], code: false, heights: 1 });
  assert.deepEqual(changes.find((c) => c.before.startsWith("// made")).heights, 3);

  // Without a conversion, nothing changes.
  for (const options of [{ code, newCode: code, from: 1080, to: 1080 }, { code, newCode: code, from: 1080, to: null }]) {
    assert.deepEqual(Core.rewriteForHeight(lines, options), { lines, changes: [] });
  }
});

test("a converted file, opened again, matches its share code", () => {
  // A file made at 1440, converted to 1080 the way the crosshair files window saves it.
  const code = Core.convertCode(EXAMPLE_1080, 1440);
  const header = ["// setpos 502.939392 -64.048767 -96.549866", `echoln "Code: ${code}"`, 'echoln "Resolution: 1920x1440"'];
  const original = [...header, ...Core.crosshairToConVars(Core.decodeCrosshairCode(code)), "cl_crosshair_sniper_width 1"].join("\n");
  const parsed = Core.parseCfgFile(original);
  const options = { code: parsed.code, newCode: Core.convertCode(parsed.code, 1080), from: 1440, to: 1080 };
  const saved = Core.buildCfgFile({
    header: Core.rewriteForHeight(parsed.header.split("\n"), options).lines.join("\n"),
    conVars: Core.crosshairToConVars(Core.convertToHeight(parsed.decoded, 1080)),
    rest: Core.rewriteForHeight(parsed.rest, options).lines,
  });

  const again = Core.parseCfgFile(saved);
  assert.equal(again.code, options.newCode);
  assert.equal(again.decoded.screenHeight, 1080);
  assert.deepEqual(again.differing, [], "the values in the file are the code's");
  assert.equal(again.header.split("\n")[2], 'echoln "Resolution: 1920x1080"');
  assert.equal(again.header.split("\n")[0], header[0], "coordinates are left alone");
});

// ---------------------------------------------------------------------
// Crosshair cfg files
// ---------------------------------------------------------------------

test("COMMAND_NAMES lists the 23 commands in the order they are written", () => {
  const lines = Core.crosshairToConVars(Core.decodeCrosshairCode(EXAMPLE_1080));
  assert.deepEqual(Core.COMMAND_NAMES, lines.map((line) => line.split(" ")[0]));
  assert.equal(Core.COMMAND_NAMES.length, 23);
});

test("findShareCodes finds valid codes anywhere in a text, once each", () => {
  const text = `// made by someone\necholn " Code:  ${EXAMPLE_1080}"\nalias x "${EXAMPLE_2880}"\n${EXAMPLE_1080}`;
  assert.deepEqual(Core.findShareCodes(text), [EXAMPLE_1080, EXAMPLE_2880]);
  // a checksum that doesn't match, codes glued to other letters, a cut-off code
  const broken = "CSpaXv3qwO6AH2YteNLU7sPU4StvHNSjdBVG5e2SVzHKKc";
  assert.deepEqual(Core.findShareCodes(`${broken} x${EXAMPLE_1080} ${EXAMPLE_1080}9 ${EXAMPLE_1080.slice(0, 40)}`), []);
  assert.deepEqual(Core.findShareCodes(""), []);
  assert.deepEqual(Core.findShareCodes(null), []);
});

test("parseCfgFile splits a file into header, commands and kept lines, and buildCfgFile writes it back", () => {
  const conVars = Core.crosshairToConVars(Core.decodeCrosshairCode(EXAMPLE_1080));
  const file = [
    'echoln "       "',
    `echoln " Code:  ${EXAMPLE_1080}"`,
    "",
    conVars[0],
    "  cl_crosshair_gap 3 // tight",
    ...conVars.slice(1).filter((line) => !line.startsWith("cl_crosshair_gap ")),
    "cl_crosshair_sniper_width 1",
    'bind "f" "+lookatweapon"',
    "",
  ].join("\r\n");

  const parsed = Core.parseCfgFile("\uFEFF" + file);
  assert.equal(parsed.code, EXAMPLE_1080);
  assert.equal(parsed.decoded.screenHeight, 1080);
  assert.deepEqual(parsed.otherCodes, []);
  assert.equal(parsed.header, `echoln "       "\necholn " Code:  ${EXAMPLE_1080}"\n`);
  assert.deepEqual(parsed.rest, ["cl_crosshair_sniper_width 1", 'bind "f" "+lookatweapon"', ""]);
  assert.deepEqual(parsed.differing, []);
  assert.deepEqual(parsed.otherCrosshairLines, [
    { text: "cl_crosshair_sniper_width 1", names: ["cl_crosshair_sniper_width"], sets: [] },
  ]);

  assert.equal(
    Core.buildCfgFile({ header: parsed.header, conVars, rest: parsed.rest }),
    ['echoln "       "', `echoln " Code:  ${EXAMPLE_1080}"`, "", ...conVars, "cl_crosshair_sniper_width 1", 'bind "f" "+lookatweapon"', ""].join("\n")
  );
  assert.equal(Core.buildCfgFile({ header: "", conVars: ["cl_a 1"], rest: ["x"] }), "cl_a 1\nx");
  assert.equal(Core.buildCfgFile({ header: "a\r\nb", conVars: ["cl_a 1"] }), "a\nb\ncl_a 1");
});

test("parseCfgFile: files from elsewhere, differing values, several codes, no commands, no code", () => {
  const file = [
    "// my crosshair " + EXAMPLE_2880,
    "// old one " + EXAMPLE_1080,
    '"cl_crosshair_gap" "5";',
    "cl_crosshair_length 12",
    "cl_crosshaircolor_r 0; cl_crosshaircolor_g 0",
  ].join("\n");
  const parsed = Core.parseCfgFile(file);
  assert.equal(parsed.code, EXAMPLE_2880, "the first valid code is used");
  assert.deepEqual(parsed.otherCodes, [EXAMPLE_1080]);
  assert.equal(parsed.header, `// my crosshair ${EXAMPLE_2880}\n// old one ${EXAMPLE_1080}`);
  assert.deepEqual(
    parsed.differing,
    [{ name: "cl_crosshair_gap", file: "5", code: "534" }],
    "the code's gap is 534; its length 12 matches"
  );
  assert.deepEqual(parsed.rest, ["cl_crosshaircolor_r 0; cl_crosshaircolor_g 0"]);
  assert.deepEqual(
    parsed.otherCrosshairLines,
    [{ text: "cl_crosshaircolor_r 0; cl_crosshaircolor_g 0", names: ["cl_crosshaircolor_r", "cl_crosshaircolor_g"], sets: ["cl_crosshaircolor_r", "cl_crosshaircolor_g"] }],
    "a line with several commands is kept, and the commands this tool writes are named"
  );

  const onlyCode = Core.parseCfgFile(`echo "${EXAMPLE_1080}"\n\n`);
  assert.equal(onlyCode.header, `echo "${EXAMPLE_1080}"`);
  assert.deepEqual(onlyCode.rest, []);
  assert.equal(
    Core.buildCfgFile({ header: onlyCode.header, conVars: ["cl_a 1"], rest: onlyCode.rest }),
    `echo "${EXAMPLE_1080}"\ncl_a 1`
  );

  assert.deepEqual(Core.parseCfgFile("cl_crosshair_gap 1\nno code here"), { error: "no share code found" });
  assert.deepEqual(Core.parseCfgFile(""), { error: "no share code found" });
});

test("parseCfgFile: true and false match 1 and 0, as the game lists on/off commands", () => {
  const ON_OFF = ["cl_crosshair_recoil", "cl_crosshair_t", "cl_crosshairdot", "cl_ironsight_usecrosshaircolor"];
  const conVars = Core.crosshairToConVars(Core.decodeCrosshairCode(EXAMPLE_1080));
  // Written the way `find cl_crosshair` prints them: true/false, with two commands codes don't store.
  const asListed = conVars.map((line) => {
    const [name, value] = line.split(" ");
    return ON_OFF.includes(name) ? `${name} ${value === "1" ? "true" : "false"}` : line;
  });
  const file = [`echoln "Code: ${EXAMPLE_1080}"`, ...asListed, "cl_crosshair_friendly_warning 0", "cl_crosshair_sniper_width 1"].join("\n");
  const parsed = Core.parseCfgFile(file);
  assert.deepEqual(parsed.differing, [], "true/false are the same values as 1/0");
  assert.deepEqual(
    parsed.otherCrosshairLines.map((line) => [line.names, line.sets]),
    [[["cl_crosshair_friendly_warning"], []], [["cl_crosshair_sniper_width"], []]]
  );

  // A value that really is different is still reported, as written in the file.
  const dotOff = asListed.find((line) => line.startsWith("cl_crosshairdot "));
  const flipped = dotOff.endsWith("true") ? "cl_crosshairdot False" : "cl_crosshairdot TRUE";
  const changed = Core.parseCfgFile(file.replace(dotOff, flipped));
  assert.deepEqual(changed.differing, [
    { name: "cl_crosshairdot", file: flipped.split(" ")[1], code: dotOff.endsWith("true") ? "1" : "0" },
  ]);
  // A command with no value doesn't set anything, so it doesn't count as 0.
  const noValue = Core.parseCfgFile(file.replace(/cl_crosshair_gap \S+/, "cl_crosshair_gap"));
  assert.deepEqual(noValue.differing.map((d) => [d.name, d.file]), [["cl_crosshair_gap", ""]]);
});

// ---------------------------------------------------------------------
// Folders
// ---------------------------------------------------------------------

test("files the system makes, and hidden ones, are ignored", () => {
  for (const path of ["1920x1440/desktop.ini", "a/Thumbs.db", "a/b/.DS_Store", "x/._Default.cfg", ".git/config", "a/.hidden/x.cfg", "__MACOSX/a/x.cfg"]) {
    assert.ok(Core.isIgnoredPath(path), path);
  }
  for (const path of ["Default.cfg", "1920x1440/mirage_t/colourful versions/Mirage_T_–_A&B.cfg", "a/notes.txt", "a/desktop.ini.bak"]) {
    assert.ok(!Core.isIgnoredPath(path), path);
  }
});

test("comparePaths lists a folder the way a file manager does", () => {
  const paths = [
    "1920x1440/Default.cfg",
    "1920x1440/mirage_t/Mirage_T_–_Top_Mid.cfg",
    "loose.cfg",
    "1920x1440/dust2_t/Spawn12.cfg",
    "1920x1440/dust2_t/spawn9.cfg",
    "1920x1440/mirage_t/colourful versions/mirage_t/Mirage_T_–_Top_Mid.cfg",
    "1920x1440/cache_t/Cache.cfg",
    "Another.cfg",
  ];
  assert.deepEqual(paths.slice().sort(Core.comparePaths), [
    "1920x1440/cache_t/Cache.cfg",
    "1920x1440/dust2_t/spawn9.cfg",
    "1920x1440/dust2_t/Spawn12.cfg",
    "1920x1440/mirage_t/colourful versions/mirage_t/Mirage_T_–_Top_Mid.cfg",
    "1920x1440/mirage_t/Mirage_T_–_Top_Mid.cfg",
    "1920x1440/Default.cfg",
    "Another.cfg",
    "loose.cfg",
  ]);
});

test("zipLayout puts files in their folders, inside the folder they were opened from", () => {
  assert.deepEqual(Core.zipLayout(["1920x1440/dust2_t/a.cfg", "1920x1440/Default.cfg", "1920x1440/notes.txt"]), {
    root: "1920x1440",
    names: ["dust2_t/a.cfg", "Default.cfg", "notes.txt"],
  });
  // Files from two folders, or with files on their own, keep their whole paths.
  assert.deepEqual(Core.zipLayout(["dust2_t/a.cfg", "mirage_t/b.cfg"]), { root: "", names: ["dust2_t/a.cfg", "mirage_t/b.cfg"] });
  assert.deepEqual(Core.zipLayout(["1920x1440/a.cfg", "b.cfg"]), { root: "", names: ["1920x1440/a.cfg", "b.cfg"] });
  assert.deepEqual(Core.zipLayout(["a.cfg", "b.cfg"]), { root: "", names: ["a.cfg", "b.cfg"] });
  assert.deepEqual(Core.zipLayout([]), { root: "", names: [] });
});

test("zipFileName: the folder's name, with its height changed when converting", () => {
  assert.equal(Core.zipFileName({ root: "1920x1440", sourceHeight: 1440, target: 1080 }), "1920x1080.zip");
  assert.equal(Core.zipFileName({ root: "crosshairs 1440p", sourceHeight: 1440, target: 2160 }), "crosshairs 2160p.zip");
  assert.equal(Core.zipFileName({ root: "my lineups", sourceHeight: 1440, target: 1080 }), "my lineups-1080p.zip");
  assert.equal(Core.zipFileName({ root: "1920x1440", sourceHeight: null, target: 1080 }), "1920x1440-1080p.zip", "files for several heights");
  assert.equal(Core.zipFileName({ root: "1920x1440", sourceHeight: 1440, target: null }), "1920x1440.zip", "no conversion");
  assert.equal(Core.zipFileName({ root: "1920x1440", sourceHeight: 1440, target: 1440 }), "1920x1440.zip");
  assert.equal(Core.zipFileName({ root: "", sourceHeight: 1440, target: 1080 }), "crosshairs-1080p.zip");
  assert.equal(Core.zipFileName({ root: "", sourceHeight: 1440, target: null }), "crosshairs.zip");
});

test("makeZip stores files that a ZIP reader can list and read back", () => {
  const zip = Core.makeZip(
    [
      { name: "check.cfg", content: "123456789" },
      { name: "ñame é.cfg", content: "line 1\nline 2" },
    ],
    new Date(2026, 11, 22, 13, 45, 30)
  );
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50);
  assert.equal(view.getUint16(end + 10, true), 2);
  let at = view.getUint32(end + 16, true);
  assert.equal(at + view.getUint32(end + 12, true), end);

  const decoder = new TextDecoder();
  const entries = [];
  for (let i = 0; i < 2; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50);
    const nameLength = view.getUint16(at + 28, true);
    const size = view.getUint32(at + 24, true);
    const local = view.getUint32(at + 42, true);
    assert.equal(view.getUint32(local, true), 0x04034b50);
    const dataStart = local + 30 + view.getUint16(local + 26, true);
    entries.push({
      name: decoder.decode(zip.subarray(at + 46, at + 46 + nameLength)),
      crc: view.getUint32(at + 16, true),
      text: decoder.decode(zip.subarray(dataStart, dataStart + size)),
      time: view.getUint16(at + 12, true),
      date: view.getUint16(at + 14, true),
    });
    at += 46 + nameLength;
  }
  assert.deepEqual(entries.map((e) => e.name), ["check.cfg", "ñame é.cfg"]);
  assert.deepEqual(entries.map((e) => e.text), ["123456789", "line 1\nline 2"]);
  assert.equal(entries[0].crc, 0xcbf43926, "the standard CRC-32 check value");
  assert.equal(entries[0].time, (13 << 11) | (45 << 5) | 15);
  assert.equal(entries[0].date, ((2026 - 1980) << 9) | (12 << 5) | 22);
});
