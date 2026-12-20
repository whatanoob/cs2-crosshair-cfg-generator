(function () {
  "use strict";

  const Core = window.CrosshairCore;
  const $ = (id) => document.getElementById(id);

  const els = {
    shareCode: $("share-code"),
    clearCodeBtn: $("clear-code-btn"),
    codeStatus: $("code-status"),
    fieldsList: $("fields-list"),
    addCustomBtn: $("add-custom-btn"),
    clearFieldsBtn: $("clear-fields-btn"),
    omittedSection: $("omitted-section"),
    omittedList: $("omitted-list"),
    presetsToggle: $("presets-toggle"),
    presetsPanel: $("presets-panel"),
    presetName: $("preset-name"),
    presetSaveBtn: $("preset-save-btn"),
    presetList: $("preset-list"),
    presetExportBtn: $("preset-export-btn"),
    presetImportBtn: $("preset-import-btn"),
    presetFile: $("preset-file"),
    presetStatus: $("preset-status"),
    chooser: $("preset-chooser"),
    chooserTitle: $("chooser-title"),
    chooserList: $("chooser-list"),
    chooserSummary: $("chooser-summary"),
    chooserConfirm: $("chooser-confirm"),
    chooserCancel: $("chooser-cancel"),
    chooserAll: $("chooser-all"),
    chooserNone: $("chooser-none"),
    preview: $("cfg-preview"),
    editedBadge: $("edited-badge"),
    resetPreviewBtn: $("reset-preview-btn"),
    copyCfgBtn: $("copy-cfg-btn"),
    sanitizeName: $("sanitize-name"),
    filenamePreview: $("filename-preview"),
    downloadBtn: $("download-btn"),
    saveStatus: $("save-status"),
  };

  const MODE_OPTIONS = [
    ["echo", "Echo"],
    ["comment", "Comment"],
    ["raw", "As typed"],
  ];

  // Used when the browser can only download (no save window) and there is no name.
  const FALLBACK_CFG_NAME = "crosshair.cfg";

  const ICONS = {
    locked:
      '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 1a3 3 0 0 0-3 3v2H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1V4a3 3 0 0 0-3-3zM6.5 4a1.5 1.5 0 0 1 3 0v2h-3V4z"/></svg>',
    unlocked:
      '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 1a3 3 0 0 0-3 3v2H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1H6.5V4a1.5 1.5 0 0 1 3 0v.5H11V4a3 3 0 0 0-3-3z"/></svg>',
    edit:
      '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M11.5 1.5l3 3L5.2 13.8 1.5 14.5l.7-3.7L11.5 1.5zm0 2.1L3.6 11.5l-.3 1.2 1.2-.3 7.9-7.9-.9-.9z"/></svg>',
  };

  // --- Saved preferences (per browser, via localStorage) ---
  const PREFS_KEY = "cs2-crosshair-extractor:prefs:v4";
  const V3_KEY = "cs2-crosshair-extractor:prefs:v3";
  const V2_KEY = "cs2-crosshair-extractor:prefs:v2";

  function readStored(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function loadPrefs() {
    let stored = readStored(PREFS_KEY);
    let fields;

    if (stored || (stored = readStored(V3_KEY))) {
      // Fields saved before variables existed are converted by sanitizeFields.
      fields = Array.isArray(stored.fields)
        ? Core.sanitizeFields(stored.fields)
        : Core.defaultFields();
    } else if ((stored = readStored(V2_KEY))) {
      fields = Core.fieldsFromPreviousVersion(stored);
    } else {
      stored = {};
      fields = Core.defaultFields();
    }

    return {
      fields,
      sanitizeName: stored.sanitizeName !== false,
      presets: Core.sanitizePresets(stored.presets),
    };
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          sanitizeName: prefs.sanitizeName,
          presets: prefs.presets,
          // Only locked fields keep their text between visits.
          fields: prefs.fields.map((f) => ({ ...f, value: f.locked ? f.value : "" })),
        })
      );
    } catch {
      // Storage unavailable (private mode, blocked): preferences just won't persist.
    }
  }

  const prefs = loadPrefs();

  const state = {
    decoded: null,
    conVars: [],
    isPreviewDirty: false,
    editing: new Set(), // ids of fields whose editor is open
    varsOpen: new Set(), // ids of fields whose variables box is open
    noteTimers: new Map(),
    chooser: null, // { mode: "export" | "import", items: [{ preset, checked }], dropped }
  };

  function setStatus(el, text, tone) {
    el.textContent = text;
    el.classList.remove("status-ok", "status-error", "status-warn");
    if (tone) {
      el.classList.add(`status-${tone}`);
    }
  }

  // --- Field helpers ---
  function fieldById(id) {
    return prefs.fields.find((f) => f.id === id) || null;
  }

  function shareCodeText() {
    return state.decoded ? els.shareCode.value.trim() : "";
  }

  function variables() {
    return Core.variableValues(state.decoded, shareCodeText(), new Date());
  }

  /** A field's text with its variables filled in: { text, segments, hasVariables, pending, waiting }. */
  function renderOf(f) {
    return Core.renderField(f, variables());
  }

  /**
   * The name that names the file: the Name field's text, if that field is shown
   * and every variable in it has a value.
   */
  function fileNameSource() {
    const f = fieldById("name");
    if (!f || f.omitted) return "";
    const r = renderOf(f);
    return r.pending ? "" : r.text;
  }

  /** Short description of a field, taken from its own prefix or explanation. */
  function describe(f) {
    const fromPrefix = f.prefix.trim().replace(/[:\s]+$/, "");
    return fromPrefix || f.hint.trim() || "field";
  }

  function omittedLabel(f) {
    const text = [f.prefix.trim(), f.value.trim()].filter(Boolean).join(" ");
    return text || f.hint.trim() || "Empty field";
  }

  function rowOf(id) {
    return els.fieldsList.querySelector(`[data-id="${id}"]`);
  }

  function valueElement(id) {
    const row = rowOf(id);
    return row ? row.querySelector(".value-input, .value-display") : null;
  }

  // The edit button is there while a field looks empty (its explanation is what
  // you see), while its editor is open, and for fields that use variables (they
  // can only be changed through the editor).
  function canEdit(f) {
    const r = renderOf(f);
    return state.editing.has(f.id) || r.hasVariables || !r.text.trim();
  }

  // --- Preview ---
  function updateEditedUI() {
    els.editedBadge.classList.toggle("hidden", !state.isPreviewDirty);
    els.resetPreviewBtn.disabled = !state.isPreviewDirty || !state.decoded;
    els.copyCfgBtn.disabled = !els.preview.value.trim();
  }

  function updatePreviewFromFields(force = false) {
    if (!force && state.isPreviewDirty) {
      updateEditedUI();
      return;
    }

    if (!state.decoded) {
      els.preview.value = "";
      state.isPreviewDirty = false;
      updateEditedUI();
      return;
    }

    els.preview.value = Core.generateCfgText({
      fields: prefs.fields,
      conVars: state.conVars,
      variables: variables(),
    });

    if (force) {
      state.isPreviewDirty = false;
    }
    updateEditedUI();
  }

  // --- File name ---
  function updateFilenamePreview() {
    const result = Core.cfgFileName(fileNameSource(), prefs.sanitizeName);
    if (result.fileName) {
      setStatus(els.filenamePreview, `Saves as ${result.fileName}`, null);
    } else if (result.notice) {
      setStatus(els.filenamePreview, result.notice, "warn");
    } else {
      setStatus(els.filenamePreview, "You'll choose the file name when saving.", null);
    }
  }

  // --- Field rows ---
  function makeIconButton(className, iconHtml, label, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `icon-btn ${className}`;
    btn.innerHTML = iconHtml;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** Shows or hides the controls that depend on what the field holds. */
  function refreshRowControls(f) {
    const row = rowOf(f.id);
    if (!row) return;
    const edit = row.querySelector(".edit-btn");
    if (edit) edit.classList.toggle("is-hidden", !canEdit(f));
    const check = row.querySelector(".edit-check");
    if (check) check.hidden = !Core.hasVariables(f.value);
  }

  function setLockUi(btn, locked) {
    btn.innerHTML = locked ? ICONS.locked : ICONS.unlocked;
    btn.setAttribute("aria-pressed", String(locked));
    const label = locked
      ? "Locked: kept when you clear fields and when you reload the page. Click to unlock."
      : "Unlocked: emptied when you clear fields and not kept when you reload the page. Click to lock.";
    btn.title = label;
    btn.setAttribute("aria-label", label);
  }

  function makeHandle(f) {
    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.textContent = "⠿";
    handle.draggable = true;
    handle.tabIndex = 0;
    handle.setAttribute("role", "button");
    handle.setAttribute("aria-label", "Move this field. Drag, or press the up or down arrow key.");
    handle.title = "Drag to reorder";

    handle.addEventListener("dragstart", (event) => {
      dragId = f.id;
      const li = rowOf(f.id);
      if (li) li.classList.add("dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", f.id);
        if (li && event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(li, 12, 12);
      }
    });
    handle.addEventListener("dragend", clearDragState);

    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const delta = event.key === "ArrowUp" ? -1 : 1;
      const next = Core.moveAmongVisible(prefs.fields, f.id, delta);
      if (next.map((x) => x.id).join() === prefs.fields.map((x) => x.id).join()) return;
      prefs.fields = next;
      savePrefs();
      renderFields();
      updatePreviewFromFields();
      const moved = rowOf(f.id);
      if (moved) moved.querySelector(".drag-handle").focus();
    });
    return handle;
  }

  // --- Fields that use variables can't be typed into: point at the pencil ---
  function nudgeEdit(f) {
    const row = rowOf(f.id);
    if (!row) return;
    const r = renderOf(f);
    const note = row.querySelector(".row-note");
    const edit = row.querySelector(".edit-btn");

    note.textContent = r.waiting
      ? "This field has hidden text that is waiting for its variables to be filled in, so it can't be edited here. Press the pencil to edit it."
      : "This field uses variables, so it can't be edited here. Press the pencil to edit it.";
    note.hidden = false;

    edit.classList.remove("is-hidden");
    edit.classList.remove("nudge");
    void edit.offsetWidth; // restart the animation if it is already running
    edit.classList.add("nudge");
    setTimeout(() => edit.classList.remove("nudge"), 1800);

    clearTimeout(state.noteTimers.get(f.id));
    state.noteTimers.set(
      f.id,
      setTimeout(() => {
        note.hidden = true;
      }, 7000)
    );
  }

  function makeValueDisplay(f, r) {
    const box = document.createElement("div");
    box.className = "value-display";
    box.tabIndex = 0;
    box.setAttribute("role", "textbox");
    box.setAttribute("aria-readonly", "true");
    box.setAttribute("aria-label", `${describe(f)} (uses variables, press the edit button to change it)`);

    if (r.waiting) {
      // Hidden until every variable has a value: look empty, so the explanation shows.
      box.classList.add("is-waiting");
      box.textContent = f.hint;
    } else {
      for (const segment of r.segments) {
        const span = document.createElement("span");
        span.textContent = segment.text;
        if (segment.type === "variable") {
          span.className = segment.resolved ? "var-part" : "var-pending";
        }
        box.appendChild(span);
      }
      box.title = r.text;
    }

    box.addEventListener("click", () => nudgeEdit(f));
    box.addEventListener("keydown", (event) => {
      const ignored = ["Tab", "Shift", "Control", "Alt", "Meta", "Escape", "CapsLock"];
      if (ignored.includes(event.key) || event.key.startsWith("Arrow") || event.ctrlKey || event.metaKey || event.altKey) return;
      nudgeEdit(f);
    });
    return box;
  }

  function makeValueInput(f) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "value-input";
    input.placeholder = f.hint;
    input.maxLength = Core.MAX_VALUE;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-label", describe(f));
    input.value = f.value;

    input.addEventListener("input", () => {
      f.value = input.value;
      if (f.id === "name") updateFilenamePreview();
      refreshRowControls(f);
      if (f.locked) savePrefs();
      updatePreviewFromFields();
    });

    // Typed a variable outside the editor: once the user leaves the box, show it
    // filled in (and read-only) like every other field that uses variables.
    input.addEventListener("blur", () => {
      if (!state.editing.has(f.id) && Core.hasVariables(f.value) && input.isConnected) {
        refreshValueElement(f);
      }
    });
    return input;
  }

  function makeValueElement(f) {
    const r = renderOf(f);
    return r.hasVariables && !state.editing.has(f.id) ? makeValueDisplay(f, r) : makeValueInput(f);
  }

  /** Swaps just this row's value box for the right kind (input or filled-in display). */
  function refreshValueElement(f) {
    const row = rowOf(f.id);
    const old = row && row.querySelector(".value-input, .value-display");
    if (!old) return;
    row.replaceChild(makeValueElement(f), old);
    refreshRowControls(f);
  }

  // --- Variables box ---
  function insertVariable(f, name) {
    const input = rowOf(f.id) && rowOf(f.id).querySelector(".value-input");
    if (!input) return;
    const token = `$${name}$`;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.value = (input.value.slice(0, start) + token + input.value.slice(end)).slice(0, Core.MAX_VALUE);
    const caret = Math.min(start + token.length, input.value.length);
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  function makeVarBox(f) {
    const box = document.createElement("div");
    box.className = "var-box";

    const head = document.createElement("div");
    head.className = "var-box-head";
    const title = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = "Variables";
    title.append(strong, " \u2014 click one to put it where the cursor is. It is filled in from the share code.");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "var-close";
    close.textContent = "✕";
    close.setAttribute("aria-label", "Hide the variables");
    close.title = "Hide the variables";
    close.addEventListener("click", () => {
      state.varsOpen.delete(f.id);
      box.remove();
      const btn = rowOf(f.id) && rowOf(f.id).querySelector(".var-btn");
      if (btn) {
        btn.setAttribute("aria-expanded", "false");
        btn.focus();
      }
    });
    head.append(title, close);

    const list = document.createElement("dl");
    list.className = "var-list";
    for (const variable of Core.VARIABLES) {
      const dt = document.createElement("dt");
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "var-chip";
      chip.textContent = `$${variable.name}$`;
      chip.addEventListener("click", () => insertVariable(f, variable.name));
      dt.appendChild(chip);
      const dd = document.createElement("dd");
      dd.textContent = variable.description;
      list.append(dt, dd);
    }

    box.append(head, list);
    return box;
  }

  function toggleVarBox(f) {
    const row = rowOf(f.id);
    if (!row) return;
    const btn = row.querySelector(".var-btn");
    const existing = row.querySelector(".var-box");
    if (existing) {
      existing.remove();
      state.varsOpen.delete(f.id);
      btn.setAttribute("aria-expanded", "false");
    } else {
      row.insertBefore(makeVarBox(f), row.querySelector(".row-note"));
      state.varsOpen.add(f.id);
      btn.setAttribute("aria-expanded", "true");
    }
  }

  // --- Editor (prefix, explanation, wait checkbox) ---
  function renderEditor(f, prefixLabel) {
    const box = document.createElement("div");
    box.className = "field-edit";

    const prefixWrap = document.createElement("label");
    prefixWrap.className = "edit-label prefix-edit";
    prefixWrap.append("Prefix");
    const prefix = document.createElement("input");
    prefix.type = "text";
    prefix.className = "mono-input";
    prefix.value = f.prefix;
    prefix.maxLength = Core.MAX_PREFIX;
    prefix.placeholder = "none";
    prefix.spellcheck = false;
    prefix.addEventListener("input", () => {
      f.prefix = prefix.value;
      prefixLabel.textContent = f.prefix;
      prefixLabel.hidden = !f.prefix;
      savePrefs();
      updatePreviewFromFields();
    });
    prefixWrap.appendChild(prefix);

    const hintWrap = document.createElement("label");
    hintWrap.className = "edit-label hint-edit";
    hintWrap.append("Explanation (shown while the field looks empty)");
    const hint = document.createElement("input");
    hint.type = "text";
    hint.value = f.hint;
    hint.maxLength = Core.MAX_HINT;
    hint.spellcheck = false;
    hint.addEventListener("input", () => {
      f.hint = hint.value;
      const input = valueElement(f.id);
      if (input && input.classList.contains("value-input")) input.placeholder = f.hint;
      savePrefs();
    });
    hintWrap.appendChild(hint);

    const done = document.createElement("button");
    done.type = "button";
    done.className = "edit-done";
    done.textContent = "Done";
    done.addEventListener("click", () => closeEditor(f.id));

    const check = document.createElement("label");
    check.className = "edit-check";
    check.hidden = !Core.hasVariables(f.value);
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = f.waitForVars;
    checkbox.addEventListener("change", () => {
      f.waitForVars = checkbox.checked;
      savePrefs();
      updateFilenamePreview();
      updatePreviewFromFields();
    });
    check.append(
      checkbox,
      "Only show this line once all of its variables have a value (until then the field looks empty and its explanation is shown)"
    );

    for (const input of [prefix, hint]) {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === "Escape") {
          event.preventDefault();
          closeEditor(f.id);
        }
      });
    }

    box.append(prefixWrap, hintWrap, done, check);
    return box;
  }

  function openEditor(id) {
    state.editing.add(id);
    renderFields();
    const input = rowOf(id) && rowOf(id).querySelector(".value-input");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  function closeEditor(id) {
    state.editing.delete(id);
    state.varsOpen.delete(id);
    renderFields();
    updateFilenamePreview();
    const btn = rowOf(id) && rowOf(id).querySelector(".edit-btn");
    if (btn && !btn.classList.contains("is-hidden")) btn.focus();
  }

  function renderFieldRow(f) {
    const editing = state.editing.has(f.id);
    const li = document.createElement("li");
    li.className = "field-row";
    li.dataset.id = f.id;

    const prefixLabel = document.createElement("span");
    prefixLabel.className = "prefix-label";
    prefixLabel.textContent = f.prefix;
    prefixLabel.hidden = !f.prefix;

    const mode = document.createElement("select");
    mode.className = "mode-select";
    mode.setAttribute("aria-label", "How this line is written");
    mode.title =
      "Echo prints the line in the console when the cfg runs. Comment keeps it in the file as a // line. As typed writes it exactly as typed.";
    for (const [optionValue, text] of MODE_OPTIONS) {
      const option = document.createElement("option");
      option.value = optionValue;
      option.textContent = text;
      mode.appendChild(option);
    }
    mode.value = f.mode;
    mode.addEventListener("change", () => {
      f.mode = mode.value;
      savePrefs();
      updatePreviewFromFields();
    });

    const lock = makeIconButton("lock-btn", "", "", () => {
      f.locked = !f.locked;
      setLockUi(lock, f.locked);
      savePrefs();
    });
    setLockUi(lock, f.locked);

    const edit = makeIconButton("edit-btn", ICONS.edit, "Edit this field", () => {
      if (state.editing.has(f.id)) closeEditor(f.id);
      else openEditor(f.id);
    });
    edit.setAttribute("aria-expanded", String(editing));
    edit.classList.toggle("is-hidden", !canEdit(f));
    edit.addEventListener("animationend", () => edit.classList.remove("nudge"));

    const omit = makeIconButton("omit-btn", "✕", "Omit this field", () => omitField(f.id));

    li.append(makeHandle(f), prefixLabel, makeValueElement(f));

    if (editing) {
      const varBtn = document.createElement("button");
      varBtn.type = "button";
      varBtn.className = "var-btn";
      varBtn.textContent = "Variables";
      varBtn.setAttribute("aria-expanded", String(state.varsOpen.has(f.id)));
      varBtn.title = "Show the variables you can use in this field";
      varBtn.addEventListener("click", () => toggleVarBox(f));
      li.appendChild(varBtn);
    }

    li.append(mode, lock, edit, omit);

    if (editing) {
      li.appendChild(renderEditor(f, prefixLabel));
      if (state.varsOpen.has(f.id)) li.appendChild(makeVarBox(f));
    }

    const note = document.createElement("p");
    note.className = "hint row-note";
    note.setAttribute("role", "status");
    note.hidden = true;
    li.appendChild(note);
    return li;
  }

  function renderFields() {
    els.fieldsList.textContent = "";
    for (const f of prefs.fields) {
      if (!f.omitted) els.fieldsList.appendChild(renderFieldRow(f));
    }
    els.addCustomBtn.disabled = prefs.fields.length >= Core.MAX_FIELDS;
  }

  function renderOmitted() {
    els.omittedList.textContent = "";
    const omitted = prefs.fields.filter((f) => f.omitted);
    for (const f of omitted) {
      const li = document.createElement("li");
      li.className = "omitted-item";
      li.dataset.id = f.id;

      const label = document.createElement("span");
      label.className = "omitted-label";
      label.textContent = omittedLabel(f);
      label.title = label.textContent;
      li.appendChild(label);

      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "restore-btn";
      restore.textContent = "Restore";
      restore.setAttribute("aria-label", `Restore ${describe(f)}`);
      restore.addEventListener("click", () => restoreField(f.id));
      li.appendChild(restore);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "Delete";
      del.setAttribute("aria-label", `Delete ${describe(f)} for good`);
      del.addEventListener("click", () => deleteField(f.id));
      li.appendChild(del);

      els.omittedList.appendChild(li);
    }
    els.omittedSection.hidden = omitted.length === 0;
  }

  function renderAll() {
    renderFields();
    renderOmitted();
  }

  function omitField(id) {
    const f = fieldById(id);
    if (!f || f.omitted) return;
    f.omitted = true;
    state.editing.delete(id);
    state.varsOpen.delete(id);
    savePrefs();
    renderAll();
    updateFilenamePreview();
    updatePreviewFromFields();
    const restore = els.omittedList.querySelector(`[data-id="${id}"] .restore-btn`);
    if (restore) restore.focus();
  }

  function restoreField(id) {
    const f = fieldById(id);
    if (!f) return;
    f.omitted = false;
    savePrefs();
    renderAll();
    updateFilenamePreview();
    updatePreviewFromFields();
    const input = rowOf(id) && rowOf(id).querySelector(".value-input");
    if (input) input.focus();
  }

  function deleteField(id) {
    prefs.fields = prefs.fields.filter((f) => f.id !== id);
    state.editing.delete(id);
    state.varsOpen.delete(id);
    savePrefs();
    renderAll();
    updateFilenamePreview();
    updatePreviewFromFields();
    els.addCustomBtn.focus();
  }

  function newFieldId() {
    return "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function addField() {
    if (prefs.fields.length >= Core.MAX_FIELDS) return;
    const f = Core.newField(newFieldId());
    prefs.fields.push(f);
    savePrefs();
    renderAll();
    const input = rowOf(f.id) && rowOf(f.id).querySelector(".value-input");
    if (input) input.focus();
  }

  function clearFields() {
    prefs.fields = Core.clearUnlocked(prefs.fields);
    savePrefs();
    renderFields();
    updateFilenamePreview();
    updatePreviewFromFields();
    const el = valueElement("name");
    if (el) el.focus();
  }

  // --- Drag and drop (the handle is draggable, rows are drop targets) ---
  let dragId = null;

  function clearDragState() {
    dragId = null;
    els.fieldsList.querySelectorAll(".dragging, .drop-before, .drop-after").forEach((node) => {
      node.classList.remove("dragging", "drop-before", "drop-after");
    });
  }

  function dropPosition(event, row) {
    const rect = row.getBoundingClientRect();
    return event.clientY > rect.top + rect.height / 2 ? "after" : "before";
  }

  els.fieldsList.addEventListener("dragover", (event) => {
    if (!dragId) return;
    const row = event.target.closest("li");
    if (!row || row.dataset.id === dragId) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    els.fieldsList.querySelectorAll(".drop-before, .drop-after").forEach((node) => {
      node.classList.remove("drop-before", "drop-after");
    });
    row.classList.add(dropPosition(event, row) === "after" ? "drop-after" : "drop-before");
  });

  els.fieldsList.addEventListener("drop", (event) => {
    if (!dragId) return;
    const row = event.target.closest("li");
    if (!row || row.dataset.id === dragId) {
      clearDragState();
      return;
    }
    event.preventDefault();
    const movedId = dragId;
    let beforeId = row.dataset.id;
    if (dropPosition(event, row) === "after") {
      const next = row.nextElementSibling;
      beforeId = next ? next.dataset.id : null;
    }
    clearDragState();
    prefs.fields = Core.moveField(prefs.fields, movedId, beforeId);
    savePrefs();
    renderFields();
    updatePreviewFromFields();
  });

  // --- Saving files ---
  function downloadWithLink(content, fileName, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Saves text through the browser's save window when it has one (opened with
   * the name filled in only if there is one). Browsers without one (Firefox,
   * Safari) can only download: that uses fallbackFileName when there is no name,
   * because an empty name would give a random name with the wrong extension.
   * Resolves to { result: "saved" | "downloaded" | "cancelled", name }.
   */
  async function saveTextFile({ content, fileName, fallbackFileName, description, mime, extension }) {
    if (typeof window.showSaveFilePicker === "function") {
      try {
        const options = { types: [{ description, accept: { [mime]: [extension] } }] };
        if (fileName) options.suggestedName = fileName;
        const handle = await window.showSaveFilePicker(options);
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return { result: "saved", name: handle.name };
      } catch (err) {
        if (err && err.name === "AbortError") return { result: "cancelled", name: "" };
        // Any other failure: fall back to a normal download below.
      }
    }
    const name = fileName || fallbackFileName || "";
    downloadWithLink(content, name, `${mime};charset=utf-8`);
    return { result: "downloaded", name };
  }

  async function handleDownload() {
    const content = els.preview.value;
    if (!content.trim()) {
      setStatus(
        els.saveStatus,
        "Nothing to download yet — paste a valid share code or type CFG lines in the preview.",
        "error"
      );
      els.shareCode.focus();
      return;
    }

    // A name that can't be a file name never blocks saving: the save window just
    // opens without a name.
    const { fileName } = Core.cfgFileName(fileNameSource(), prefs.sanitizeName);
    const saved = await saveTextFile({
      content,
      fileName,
      fallbackFileName: FALLBACK_CFG_NAME,
      description: "CS2 config",
      mime: "text/plain",
      extension: ".cfg",
    });

    if (saved.result === "cancelled") {
      setStatus(els.saveStatus, "", null);
    } else if (saved.result === "saved") {
      setStatus(els.saveStatus, `Saved "${saved.name}".`, "ok");
    } else {
      setStatus(els.saveStatus, `Downloaded "${saved.name}".`, "ok");
    }
  }

  async function copyText(text, btn, originalLabel) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = originalLabel;
      }, 1400);
    } catch {
      setStatus(els.saveStatus, "Clipboard copy blocked by browser.", "error");
    }
  }

  // --- Presets ---
  function setPresetsOpen(open) {
    if (!open) closeChooser();
    els.presetsPanel.hidden = !open;
    els.presetsToggle.setAttribute("aria-expanded", String(open));
    els.presetsToggle.textContent = open ? "Presets ▴" : "Presets ▾";
  }

  function snapshotPreset() {
    return { fields: JSON.parse(JSON.stringify(prefs.fields)) };
  }

  function applyPreset(data) {
    prefs.fields = Core.sanitizeFields(JSON.parse(JSON.stringify(data.fields)));
    state.editing.clear();
    state.varsOpen.clear();
    savePrefs();
    renderAll();
    updateFilenamePreview();
    updatePreviewFromFields();
  }

  function presetItem(preset, builtIn) {
    const li = document.createElement("li");
    li.className = "preset-item";
    li.dataset.name = preset.name;

    const load = document.createElement("button");
    load.type = "button";
    load.className = "preset-load";
    load.textContent = preset.name;
    load.title = `Load preset "${preset.name}"`;
    load.addEventListener("click", () => loadPreset(preset.name));
    li.appendChild(load);

    if (builtIn) {
      const tag = document.createElement("span");
      tag.className = "preset-tag";
      tag.textContent = "built in";
      li.appendChild(tag);
    } else {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "preset-delete";
      del.textContent = "Delete";
      del.setAttribute("aria-label", `Delete preset ${preset.name}`);
      del.addEventListener("click", () => deletePreset(preset.name));
      li.appendChild(del);
    }
    return li;
  }

  function renderPresets() {
    els.presetList.textContent = "";
    els.presetList.appendChild(presetItem(Core.defaultPreset(), true));
    const sorted = [...prefs.presets].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
    for (const preset of sorted) els.presetList.appendChild(presetItem(preset, false));
    els.presetExportBtn.disabled = prefs.presets.length === 0;
    els.presetExportBtn.title =
      prefs.presets.length === 0 ? "Save a preset first" : "Save all your presets to a file";
  }

  function savePreset() {
    const name = els.presetName.value.trim();
    if (!name) {
      setStatus(els.presetStatus, "Give the preset a name first.", "error");
      els.presetName.focus();
      return;
    }
    if (Core.isReservedPresetName(name)) {
      setStatus(
        els.presetStatus,
        `"${Core.DEFAULT_PRESET_NAME}" is built in and can't be replaced. Choose another name.`,
        "error"
      );
      els.presetName.focus();
      return;
    }
    const exists = Boolean(Core.findPreset(prefs.presets, name));
    if (!exists && prefs.presets.length >= Core.MAX_PRESETS) {
      setStatus(
        els.presetStatus,
        `You can keep up to ${Core.MAX_PRESETS} presets. Delete one to save another.`,
        "error"
      );
      return;
    }
    prefs.presets = Core.upsertPreset(prefs.presets, name, snapshotPreset());
    savePrefs();
    renderPresets();
    els.presetName.value = "";
    setPresetsOpen(false);
    setStatus(
      els.presetStatus,
      exists ? `Updated preset "${name}".` : `Saved preset "${name}".`,
      "ok"
    );
    els.presetsToggle.focus();
  }

  function loadPreset(name) {
    const preset = Core.findPreset(prefs.presets, name);
    if (!preset) return;
    applyPreset(preset.data);
    setPresetsOpen(false);
    setStatus(els.presetStatus, `Loaded preset "${preset.name}".`, "ok");
    els.presetsToggle.focus();
  }

  function deletePreset(name) {
    prefs.presets = Core.removePreset(prefs.presets, name);
    savePrefs();
    renderPresets();
    setStatus(els.presetStatus, `Deleted preset "${name}".`, null);
    els.presetName.focus();
  }

  function plural(n, word) {
    return `${n} ${word}${n === 1 ? "" : "s"}`;
  }

  // --- Choosing which presets to export or import ---
  function sortedByName(list) {
    return [...list].sort((x, y) => x.name.localeCompare(y.name, undefined, { sensitivity: "base" }));
  }

  function chosenPresets() {
    return state.chooser ? state.chooser.items.filter((i) => i.checked).map((i) => i.preset) : [];
  }

  function openChooser(mode, presets, dropped = 0) {
    state.chooser = {
      mode,
      dropped,
      items: sortedByName(presets).map((preset) => ({ preset, checked: true })),
    };
    els.chooserTitle.textContent =
      mode === "export" ? "Choose the presets to export" : "Choose the presets to import";
    renderChooser();
    els.chooser.hidden = false;
    const first = els.chooserList.querySelector("input");
    if (first) first.focus();
  }

  function closeChooser() {
    state.chooser = null;
    els.chooser.hidden = true;
    els.chooserList.textContent = "";
  }

  function renderChooser() {
    const chooser = state.chooser;
    if (!chooser) return;
    els.chooserList.textContent = "";
    chooser.items.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = "chooser-item";
      li.dataset.name = item.preset.name;

      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = item.checked;
      box.addEventListener("change", () => {
        chooser.items[index].checked = box.checked;
        updateChooserSummary();
      });
      const name = document.createElement("span");
      name.className = "chooser-name";
      name.textContent = item.preset.name;
      name.title = item.preset.name;
      label.append(box, name);
      li.appendChild(label);

      if (chooser.mode === "import") {
        const replaces = Boolean(Core.findPreset(prefs.presets, item.preset.name));
        const tag = document.createElement("span");
        tag.className = "chooser-tag" + (replaces ? " is-replace" : "");
        tag.textContent = replaces ? "replaces yours" : "new";
        li.appendChild(tag);
      }
      els.chooserList.appendChild(li);
    });
    updateChooserSummary();
  }

  function updateChooserSummary() {
    const chooser = state.chooser;
    if (!chooser) return;
    const chosen = chosenPresets();
    const total = chooser.items.length;
    const verb = chooser.mode === "export" ? "Export" : "Import";

    let summary = `${chosen.length} of ${total} selected.`;
    if (chooser.mode === "import" && chosen.length > 0) {
      const merged = Core.mergePresets(prefs.presets, chosen);
      const parts = [];
      if (merged.added) parts.push(`${merged.added} new`);
      if (merged.replaced) parts.push(`${merged.replaced} will replace one of yours`);
      summary += ` ${parts.join(", ")}.`;
      if (merged.skipped) {
        summary += ` ${merged.skipped} won't fit: you can keep up to ${Core.MAX_PRESETS} presets.`;
      }
    }
    if (chooser.mode === "import" && chooser.dropped) {
      summary += ` ${chooser.dropped} in the file couldn't be used (unusable, duplicate or named ${Core.DEFAULT_PRESET_NAME}).`;
    }
    els.chooserSummary.textContent = summary;
    els.chooserConfirm.textContent = `${verb} ${chosen.length ? chosen.length : ""} selected`.replace("  ", " ");
    els.chooserConfirm.disabled = chosen.length === 0;
  }

  function setAllChosen(checked) {
    if (!state.chooser) return;
    state.chooser.items.forEach((item) => {
      item.checked = checked;
    });
    renderChooser();
  }

  async function confirmChooser() {
    const chooser = state.chooser;
    const chosen = chosenPresets();
    if (!chooser || chosen.length === 0) return;

    if (chooser.mode === "export") {
      const saved = await saveTextFile({
        content: Core.presetsToJson(chosen),
        fileName: "cs2-crosshair-presets.json",
        description: "Crosshair presets",
        mime: "application/json",
        extension: ".json",
      });
      if (saved.result === "cancelled") {
        setStatus(els.presetStatus, "", null); // the choice stays open to try again
        return;
      }
      closeChooser();
      setStatus(els.presetStatus, `Exported ${plural(chosen.length, "preset")}.`, "ok");
      els.presetExportBtn.focus();
      return;
    }

    const merged = Core.mergePresets(prefs.presets, chosen);
    prefs.presets = merged.presets;
    savePrefs();
    renderPresets();
    const dropped = chooser.dropped;
    closeChooser();

    let message =
      `Imported ${plural(merged.added + merged.replaced, "preset")}` +
      (merged.replaced ? ` (${merged.replaced} replaced)` : "") +
      ".";
    if (merged.skipped) message += ` ${merged.skipped} skipped because the list is full.`;
    if (dropped) message += ` ${dropped} in the file couldn't be used.`;
    setStatus(els.presetStatus, message, "ok");
    els.presetImportBtn.focus();
  }

  function cancelChooser() {
    if (!state.chooser) return;
    const mode = state.chooser.mode;
    closeChooser();
    setStatus(els.presetStatus, "", null);
    (mode === "export" ? els.presetExportBtn : els.presetImportBtn).focus();
  }

  function exportPresets() {
    if (prefs.presets.length === 0) return;
    setStatus(els.presetStatus, "", null);
    openChooser("export", prefs.presets);
  }

  function readFileText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  async function importPresets(file) {
    const MAX_BYTES = 2 * 1024 * 1024;
    closeChooser();
    setStatus(els.presetStatus, "", null);
    if (file.size > MAX_BYTES) {
      setStatus(els.presetStatus, "That file is too large to be a presets file.", "error");
      return;
    }
    let text;
    try {
      text = await readFileText(file);
    } catch {
      setStatus(els.presetStatus, "That file couldn't be read.", "error");
      return;
    }

    const parsed = Core.parsePresetsFile(text);
    if (parsed.error) {
      setStatus(els.presetStatus, parsed.error, "error");
      return;
    }
    // Nothing changes until the user picks which of these to import.
    openChooser("import", parsed.presets, parsed.dropped);
  }

  // --- Share code ---
  function handleCodeInput() {
    const raw = els.shareCode.value.trim();

    if (!raw) {
      state.decoded = null;
      state.conVars = [];
      els.shareCode.classList.remove("input-invalid");
      setStatus(
        els.codeStatus,
        "Paste a CS2 crosshair share code (starts with CS, 46 characters).",
        null
      );
    } else {
      const decoded = Core.decodeCrosshairCode(raw);
      if (!decoded) {
        state.decoded = null;
        state.conVars = [];
        els.shareCode.classList.add("input-invalid");
        setStatus(
          els.codeStatus,
          "Invalid share code or checksum. Expected CS followed by 44 characters.",
          "error"
        );
      } else {
        state.decoded = decoded;
        state.conVars = Core.crosshairToConVars(decoded);
        els.shareCode.classList.remove("input-invalid");
        setStatus(
          els.codeStatus,
          `Valid code — stored screen height: ${decoded.screenHeight} px.`,
          "ok"
        );
      }
    }

    // Fields that use variables show different text now.
    renderFields();
    updateFilenamePreview();
    updatePreviewFromFields();
  }

  // --- Wiring ---
  els.shareCode.addEventListener("input", handleCodeInput);
  els.addCustomBtn.addEventListener("click", addField);
  els.clearFieldsBtn.addEventListener("click", clearFields);

  els.presetsToggle.addEventListener("click", () => {
    const open = els.presetsPanel.hidden;
    setPresetsOpen(open);
    if (open) {
      setStatus(els.presetStatus, "", null);
      els.presetName.focus();
    }
  });
  els.presetSaveBtn.addEventListener("click", savePreset);
  els.presetName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      savePreset();
    } else if (event.key === "Escape") {
      setPresetsOpen(false);
      els.presetsToggle.focus();
    }
  });
  els.presetExportBtn.addEventListener("click", exportPresets);
  els.chooserConfirm.addEventListener("click", confirmChooser);
  els.chooserCancel.addEventListener("click", cancelChooser);
  els.chooserAll.addEventListener("click", () => setAllChosen(true));
  els.chooserNone.addEventListener("click", () => setAllChosen(false));
  els.chooser.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancelChooser();
    }
  });
  els.presetImportBtn.addEventListener("click", () => els.presetFile.click());
  els.presetFile.addEventListener("change", async () => {
    const file = els.presetFile.files && els.presetFile.files[0];
    if (file) await importPresets(file);
    els.presetFile.value = "";
  });

  els.sanitizeName.checked = prefs.sanitizeName;
  els.sanitizeName.addEventListener("change", () => {
    prefs.sanitizeName = els.sanitizeName.checked;
    savePrefs();
    updateFilenamePreview();
  });

  els.preview.addEventListener("input", () => {
    state.isPreviewDirty = true;
    updateEditedUI();
  });

  els.resetPreviewBtn.addEventListener("click", () => {
    updatePreviewFromFields(true);
  });

  els.copyCfgBtn.addEventListener("click", () => {
    copyText(els.preview.value, els.copyCfgBtn, "Copy CFG");
  });

  els.clearCodeBtn.addEventListener("click", () => {
    els.shareCode.value = "";
    handleCodeInput();
  });

  els.downloadBtn.addEventListener("click", handleDownload);

  renderAll();
  renderPresets();
  updateFilenamePreview();
  updateEditedUI();
})();
