(function () {
  "use strict";

  const Core = window.CrosshairCore;
  const $ = (id) => document.getElementById(id);

  const els = {
    shareCode: $("share-code"),
    clearCodeBtn: $("clear-code-btn"),
    codeStatus: $("code-status"),
    targetHeight: $("target-height"),
    targetStatus: $("target-status"),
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
    batchOpenBtn: $("batch-open-btn"),
    batchOpenLabel: $("batch-open-label"),
    batchDialog: $("batch-dialog"),
    batchCount: $("batch-count"),
    batchClose: $("batch-close"),
    batchAddBtn: $("batch-add-btn"),
    batchFile: $("batch-file"),
    batchFolderBtn: $("batch-folder-btn"),
    batchFolder: $("batch-folder"),
    batchTarget: $("batch-target"),
    batchTargetStatus: $("batch-target-status"),
    batchViewBtns: document.querySelectorAll("#batch-dialog [data-view]"),
    batchRowBtns: document.querySelectorAll("#batch-dialog [data-rows]"),
    batchGridTools: $("batch-grid-tools"),
    batchExpandAll: $("batch-expand-all"),
    batchCollapseAll: $("batch-collapse-all"),
    batchNotice: $("batch-notice"),
    batchBody: $("batch-body"),
    batchEmpty: $("batch-empty"),
    batchChoose: $("batch-choose"),
    batchChooseFolder: $("batch-choose-folder"),
    batchView: $("batch-view"),
    batchOthers: $("batch-others"),
    batchSaveOthers: $("batch-save-others"),
    batchOthersText: $("batch-others-text"),
    batchOthersSummary: $("batch-others-summary"),
    batchOthersList: $("batch-others-list"),
    batchSelectAll: $("batch-select-all"),
    batchSelectNone: $("batch-select-none"),
    batchSelectedCount: $("batch-selected-count"),
    batchSaveStatus: $("batch-save-status"),
    batchRemoveBtn: $("batch-remove-btn"),
    batchSaveBtn: $("batch-save-btn"),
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
  const PREFS_KEY = "cs2-crosshair-cfg-generator:prefs";

  function readStored(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function loadPrefs() {
    const stored = readStored(PREFS_KEY) || {};
    return {
      fields: Array.isArray(stored.fields) ? Core.sanitizeFields(stored.fields) : Core.defaultFields(),
      sanitizeName: stored.sanitizeName !== false,
      presets: Core.sanitizePresets(stored.presets),
      // The screen height to convert to (null: no conversion). Not part of presets.
      targetHeight: Core.readTargetHeight(String(stored.targetHeight ?? "")).height,
      batchView: stored.batchView === "grid" ? "grid" : "details",
      batchRows: [1, 2, 3].includes(stored.batchRows) ? stored.batchRows : 1,
      // Whether a ZIP also gets the files from opened folders that aren't crosshair files.
      batchSaveOthers: stored.batchSaveOthers === true,
    };
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          sanitizeName: prefs.sanitizeName,
          presets: prefs.presets,
          targetHeight: prefs.targetHeight,
          batchView: prefs.batchView,
          batchRows: prefs.batchRows,
          batchSaveOthers: prefs.batchSaveOthers,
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
    decoded: null, // settings as stored in the share code
    settings: null, // the same, converted to the target height if there is one
    conVars: [],
    isPreviewDirty: false,
    editing: new Set(), // ids of fields whose editor is open
    varsOpen: new Set(), // ids of fields whose variables box is open
    noteTimers: new Map(),
    chooser: null, // { mode: "export" | "import", items: [{ preset, checked }], dropped }
  };

  /**
   * text is a string, or a list of strings and { text, problem } parts: a
   * problem part shows in red, so only what went wrong stands out.
   */
  function setStatus(el, text, tone) {
    const parts = Array.isArray(text) ? text : [text];
    el.replaceChildren(
      ...parts.map((part) => {
        if (typeof part === "string") return part;
        if (!part.problem) return part.text;
        const span = document.createElement("span");
        span.className = "status-problem";
        span.textContent = part.text;
        return span;
      })
    );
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
    return Core.variableValues(state.settings, shareCodeText(), new Date());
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
      ? "Locked: kept when you clear fields and when you reload the page."
      : "Unlocked: emptied when you clear fields and not kept when you reload the page.";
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
      ? "Waiting for its variables. Press the pencil to edit."
      : "This field uses variables. Press the pencil to edit it.";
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
    title.append(strong, " \u2014 click a variable to insert it.");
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
    hintWrap.append("Explanation (shown while empty)");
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
      "Hide field contents until all variables have a value"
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
      "Echo prints the line in the console when the cfg runs.\nComment keeps it in the file as a // line.\nAs typed writes it exactly as typed.";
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
   * Saves text (or bytes) through the browser's save window when it has one
   * (opened with the name filled in only if there is one). Browsers without one
   * (Firefox, Safari) can only download: that uses fallbackFileName when there
   * is no name, because an empty name would give a random name with the wrong
   * extension. content may be a function that makes it (async too): it is
   * called once the save window has been answered, so the window opens right
   * away, while the click still allows it.
   * Resolves to { result: "saved" | "downloaded" | "cancelled", name }.
   */
  async function saveFile({ content, fileName, fallbackFileName, description, mime, extension }) {
    let data = typeof content === "function" ? null : content;
    const make = async () => (data ??= await content());
    if (typeof window.showSaveFilePicker === "function") {
      try {
        const options = { types: [{ description, accept: { [mime]: [extension] } }] };
        if (fileName) options.suggestedName = fileName;
        const handle = await window.showSaveFilePicker(options);
        const writable = await handle.createWritable();
        await writable.write(await make());
        await writable.close();
        return { result: "saved", name: handle.name };
      } catch (err) {
        if (err && err.name === "AbortError") return { result: "cancelled", name: "" };
        // Any other failure: fall back to a normal download below.
      }
    }
    const name = fileName || fallbackFileName || "";
    const bytes = await make();
    downloadWithLink(bytes, name, typeof bytes === "string" ? `${mime};charset=utf-8` : mime);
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
    const saved = await saveFile({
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
      summary += ` ${chooser.dropped} in the file were skipped (unusable, duplicate or named ${Core.DEFAULT_PRESET_NAME}).`;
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
      const saved = await saveFile({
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
    if (dropped) message += ` ${dropped} in the file were skipped (unusable, duplicate or named ${Core.DEFAULT_PRESET_NAME}).`;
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

  // --- Converting to another screen height ---
  function heightRangeText() {
    return `Enter a whole number of pixels from ${Core.MIN_HEIGHT} to ${Core.MAX_HEIGHT}.`;
  }

  /** The target height input's status: no error colour while the user is still typing. */
  function showTargetStatus(input, statusEl, read, message, tone) {
    const typing = document.activeElement === input;
    input.classList.toggle("input-invalid", read.invalid && !typing);
    if (read.invalid) setStatus(statusEl, heightRangeText(), typing ? null : "error");
    else setStatus(statusEl, message, tone);
  }

  const SIZE_LABELS = {
    gap: "gap",
    length: "length",
    thickness: "thickness",
    splitDistance: "split distance",
    spreadLimit: "spread limit",
  };

  /**
   * "gap 3 → 4, ..., thickness 27 → 32 (capped from 36), ...", as parts for
   * setStatus: a capped size the crosshair's style draws is a problem.
   */
  function sizeChanges(from, to, capped = []) {
    return Object.entries(SIZE_LABELS).flatMap(([key, label], i) => {
      const text = `${label} ${from[key]} → ${to[key]}`;
      const cap = capped.find((c) => c.key === key);
      const part = cap ? { text: `${text} (capped from ${cap.wanted})`, problem: cap.drawn } : text;
      return i ? [", ", part] : [part];
    });
  }

  /**
   * The warning for sizes that hit CS2's limits, or "" when none did. A capped
   * size the crosshair's style doesn't draw makes no visible difference, so it
   * only shows in the list of changes.
   */
  function cappedWarning(capped) {
    const drawn = capped.filter((c) => c.drawn);
    if (!drawn.length) return "";
    const names = nameList(drawn.map((c) => SIZE_LABELS[c.key]), 5);
    return `CS2's limits stop ${names} from scaling fully, so the crosshair won't look exactly like the original.`;
  }

  function updateTargetStatus() {
    const read = Core.readTargetHeight(els.targetHeight.value);
    let message = "Leave empty to keep the sizes stored in the code.";
    let tone = null;
    if (read.height !== null && !state.decoded) {
      message = `Sizes will be converted to ${read.height} px once there is a share code.`;
    } else if (read.height !== null && read.height === state.decoded.screenHeight) {
      message = `The code is already for ${read.height} px, so nothing changes.`;
    } else if (read.height !== null) {
      const capped = Core.cappedSizes(state.decoded, read.height);
      const warning = cappedWarning(capped);
      // Green; only the capped sizes and the warning are red.
      message = [`Converted from ${state.decoded.screenHeight} to ${read.height} px: `, ...sizeChanges(state.decoded, state.settings, capped), "."];
      if (warning) message.push(" ", { text: warning, problem: true });
      tone = "ok";
    }
    showTargetStatus(els.targetHeight, els.targetStatus, read, message, tone);
  }

  /** Works out the settings and commands from the decoded code and the target height. */
  function applyConversion() {
    const target = Core.readTargetHeight(els.targetHeight.value).height;
    state.settings = state.decoded ? Core.convertToHeight(state.decoded, target) : null;
    state.conVars = state.settings ? Core.crosshairToConVars(state.settings) : [];
    updateTargetStatus();
  }

  function handleTargetInput() {
    const read = Core.readTargetHeight(els.targetHeight.value);
    // Only a valid height (or none) is saved; half-typed text never replaces it.
    if (!read.invalid) {
      prefs.targetHeight = read.height;
      savePrefs();
    }
    applyConversion();
    renderFields();
    updateFilenamePreview();
    updatePreviewFromFields();
  }

  // --- Share code ---
  function handleCodeInput() {
    const raw = els.shareCode.value.trim();

    if (!raw) {
      state.decoded = null;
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
        els.shareCode.classList.add("input-invalid");
        setStatus(
          els.codeStatus,
          "Invalid share code or checksum. Expected CS followed by 44 characters.",
          "error"
        );
      } else {
        state.decoded = decoded;
        els.shareCode.classList.remove("input-invalid");
        setStatus(
          els.codeStatus,
          `Valid code — stored screen height: ${decoded.screenHeight} px.`,
          "ok"
        );
      }
    }
    applyConversion();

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

  els.targetHeight.value = prefs.targetHeight === null ? "" : String(prefs.targetHeight);
  els.targetHeight.addEventListener("input", handleTargetInput);
  els.targetHeight.addEventListener("blur", updateTargetStatus);

  // ---------------------------------------------------------------------
  // Crosshair files window: several cfg files at once
  // Every opened file becomes an item. Its header (the lines above the
  // commands) can be edited; its commands are generated from the file's share
  // code, converted to the window's target height when there is one. Items stay
  // until the page is reloaded, so closing the window loses nothing.
  // ---------------------------------------------------------------------

  const batch = {
    items: [], // see makeBatchItem; kept in the order of their paths
    // Files from opened folders that aren't crosshair files: [{ path, file }].
    // A ZIP can include them, unchanged.
    others: [],
    nextId: 1,
    targetPrefilled: false, // the window's target starts as the main page's, once
    dropTimer: 0,
    renderedTarget: null, // the height the view was last built for
    targetTimer: 0,
  };

  /** The folder part of a path ("1920x1440/dust2_t"), or "" for a file on its own. */
  function folderOf(path) {
    const at = path.lastIndexOf("/");
    return at < 0 ? "" : path.slice(0, at);
  }

  /**
   * path is where the file is in the folder it was opened from
   * ("1920x1440/dust2_t/x.cfg"), or just its name. It tells files apart, so
   * two files of the same name in different folders are both kept.
   */
  function makeBatchItem(file, parsed, path) {
    return {
      id: `b${batch.nextId++}`,
      fileName: file.name,
      path,
      folder: folderOf(path),
      modified: file.lastModified || 0, // when the file was last saved, as the system reports it
      code: parsed.code,
      decoded: parsed.decoded,
      header: parsed.header,
      originalHeader: parsed.header,
      rest: parsed.rest,
      otherCodes: parsed.otherCodes,
      differing: parsed.differing,
      otherCrosshairLines: parsed.otherCrosshairLines,
      selected: true,
      collapsed: false,
      showCommands: false,
      showDiff: false, // the panel that explains the notes, in either view
    };
  }

  function batchItem(id) {
    return batch.items.find((item) => item.id === id) || null;
  }

  function batchNode(id) {
    return els.batchView.querySelector(`[data-id="${id}"]`);
  }

  /** Every row or card in the view, by item id. */
  function batchNodes() {
    return new Map([...els.batchView.querySelectorAll("[data-id]")].map((node) => [node.dataset.id, node]));
  }

  function batchTargetHeight() {
    return Core.readTargetHeight(els.batchTarget.value).height;
  }

  function isConverted(item) {
    const target = batchTargetHeight();
    return target !== null && target !== item.decoded.screenHeight;
  }

  function itemConVars(item) {
    return Core.crosshairToConVars(Core.convertToHeight(item.decoded, batchTargetHeight()));
  }

  /**
   * The file's own lines as they are saved. When converting, the share code
   * becomes the code for the target height, and the height in the text
   * (Resolution: 1920x1440) the target height: { header, rest, changes }.
   */
  function itemRewrite(item) {
    if (!isConverted(item)) return { header: item.header, rest: item.rest, changes: [] };
    const to = batchTargetHeight();
    const options = { code: item.code, newCode: Core.convertCode(item.code, to), from: item.decoded.screenHeight, to };
    const header = Core.rewriteForHeight(item.header.split(/\r\n|\r|\n/), options);
    const rest = Core.rewriteForHeight(item.rest, options);
    return { header: header.lines.join("\n"), rest: rest.lines, changes: [...header.changes, ...rest.changes] };
  }

  function itemOutput(item) {
    const { header, rest } = itemRewrite(item);
    return Core.buildCfgFile({ header, conVars: itemConVars(item), rest });
  }

  function itemHeightText(item) {
    return isConverted(item)
      ? `${item.decoded.screenHeight} → ${batchTargetHeight()} px`
      : `${item.decoded.screenHeight} px`;
  }

  function isEdited(item) {
    return item.header !== item.originalHeader;
  }

  /** "a", "a and b", "a, b and c", "a, b and 2 more" */
  function nameList(names, max = 3) {
    if (names.length <= 1) return names.join("");
    if (names.length <= max) return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return `${names.slice(0, max - 1).join(", ")} and ${names.length - max + 1} more`;
  }

  function unique(values) {
    return [...new Set(values)];
  }

  // Kept lines that run commands share codes don't store, and kept lines with
  // several commands that include ones this tool writes (they override them).
  function notStoredLines(item) {
    return item.otherCrosshairLines.filter((line) => !line.sets.length);
  }

  function overridingLines(item) {
    return item.otherCrosshairLines.filter((line) => line.sets.length);
  }

  /** The sizes that hit CS2's limits when this file is converted, and that its style draws. */
  function itemCapped(item) {
    return Core.cappedSizes(item.decoded, batchTargetHeight()).filter((c) => c.drawn);
  }

  function makeCappedBadge(item) {
    const capped = itemCapped(item);
    const badge = document.createElement("span");
    badge.className = "badge capped-badge";
    badge.textContent = "capped";
    badge.hidden = capped.length === 0;
    badge.title = `Capped at CS2's limits: ${capped.map((c) => `${SIZE_LABELS[c.key]} ${c.wanted} → ${c.value}`).join(", ")}`;
    return badge;
  }

  /**
   * The notes about a file, as [{ text, level }]. level sets the colour:
   *   problem  the crosshair won't come out as intended (red)
   *   warn     saving or the game changes a value the file had (orange)
   *   info     nothing changes; just so the user knows (grey)
   */
  function itemNotes(item) {
    const notes = [];
    const add = (level, text) => notes.push({ level, text });
    const capped = itemCapped(item);
    if (capped.length) {
      const sizes = nameList(capped.map((c) => `${SIZE_LABELS[c.key]} at ${c.value} (would be ${c.wanted})`), 5);
      add("problem", `Converting to ${batchTargetHeight()} px, CS2's limits cap ${sizes}, so the crosshair won't look exactly like the original.`);
    }
    const rewritten = rewriteNote(item);
    if (rewritten) add("info", rewritten);
    if (item.otherCodes.length) {
      add("info", `The file has ${item.otherCodes.length + 1} share codes; the first one is used.`);
    }
    const n = item.differing.length;
    if (n === 1) {
      add("warn", `${item.differing[0].name} in the file doesn't match the share code; saving writes the code's value.`);
    } else if (n > 1) {
      const names = nameList(item.differing.map((d) => d.name), 2);
      add("warn", `${n} values in the file don't match the share code (${names}); saving writes the code's values.`);
    }
    const notStored = notStoredLines(item);
    if (notStored.length) {
      const names = nameList(unique(notStored.flatMap((line) => line.names)));
      add("info", `Share codes don't store ${names}, so ${notStored.length === 1 ? "that line is" : "those lines are"} kept as in the file.`);
    }
    const overriding = overridingLines(item);
    if (overriding.length) {
      const one = overriding.length === 1;
      const names = nameList(unique(overriding.flatMap((line) => line.sets)));
      add(
        "warn",
        `${one ? "A line" : `${overriding.length} lines`} with several commands ${one ? "is" : "are"} kept as in the file ` +
          `and ${one ? "runs" : "run"} last, so in game ${one ? "its" : "their"} values for ${names} win.`
      );
    }
    return notes;
  }

  /** What converting changes in the file's own lines, as a note, or "" when nothing does. */
  function rewriteNote(item) {
    const { changes } = itemRewrite(item);
    const code = changes.some((c) => c.code);
    const heightLines = changes.filter((c) => c.heights).length;
    if (!code && !heightLines) return "";
    const to = batchTargetHeight();
    const parts = [];
    if (code) parts.push(`writes the share code for ${to} px`);
    if (heightLines) parts.push(`changes ${item.decoded.screenHeight} to ${to} in the text of ${plural(heightLines, "line")}`);
    return `Saving at ${to} px also ${parts.join(", and ")}.`;
  }

  function hasDiff(item) {
    return (
      item.otherCodes.length > 0 ||
      item.differing.length > 0 ||
      item.otherCrosshairLines.length > 0 ||
      itemRewrite(item).changes.length > 0
    );
  }

  function diffLabel(item) {
    if (item.differing.length) return "differences";
    if (itemRewrite(item).changes.length) return "changes";
    if (item.otherCrosshairLines.length) return item.otherCrosshairLines.length === 1 ? "line" : "lines";
    return "codes";
  }

  function makeCode(text) {
    const code = document.createElement("code");
    code.textContent = text;
    return code;
  }

  function makeDiffHeading(text) {
    const heading = document.createElement("h3");
    heading.className = "diff-heading";
    heading.textContent = text;
    return heading;
  }

  /**
   * What the notes are about: the values that differ, the lines that are kept,
   * the codes. compact (for the narrow cards) puts each command's name on its
   * own row above its values, instead of in a first column.
   */
  function renderDiffPanel(item, { compact = false } = {}) {
    const panel = document.createElement("div");
    panel.className = "batch-diff";
    panel.id = `diff-${item.id}`;
    const converted = isConverted(item);
    const target = batchTargetHeight();

    if (item.differing.length) {
      panel.appendChild(makeDiffHeading("Values that don't match the share code"));
      const table = document.createElement("table");
      table.className = compact ? "diff-table is-compact" : "diff-table";
      const headRow = table.createTHead().insertRow();
      const columns = ["In the file", "In the share code"];
      if (converted) columns.push(`Saved, at ${target} px`);
      if (!compact) columns.unshift("Command");
      for (const text of columns) {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = text;
        headRow.appendChild(th);
      }
      const saved = new Map(
        itemConVars(item).map((line) => {
          const space = line.indexOf(" ");
          return [line.slice(0, space), line.slice(space + 1)];
        })
      );
      let body = null;
      for (const d of item.differing) {
        // One body for the whole table, or one per command when compact.
        if (compact || !body) body = table.createTBody();
        if (compact) {
          const nameCell = document.createElement("th");
          nameCell.scope = "rowgroup";
          nameCell.colSpan = columns.length;
          nameCell.appendChild(makeCode(d.name));
          body.insertRow().appendChild(nameCell);
        }
        const row = body.insertRow();
        if (!compact) row.insertCell().appendChild(makeCode(d.name));
        const fileCell = row.insertCell();
        fileCell.className = "diff-old";
        if (d.file === "") {
          fileCell.className = "diff-none";
          fileCell.textContent = "no value";
        } else {
          fileCell.appendChild(makeCode(d.file));
        }
        const codeCell = row.insertCell();
        codeCell.appendChild(makeCode(d.code));
        if (converted) {
          const savedCell = row.insertCell();
          savedCell.className = "diff-new";
          savedCell.appendChild(makeCode(saved.get(d.name)));
        } else {
          codeCell.className = "diff-new";
        }
      }
      panel.appendChild(table);
    }

    const { changes } = itemRewrite(item);
    if (changes.length) {
      panel.appendChild(makeDiffHeading(`Changed for ${target} px`));
      const list = document.createElement("ul");
      list.className = "diff-lines diff-changes";
      for (const change of changes) {
        const li = document.createElement("li");
        const before = document.createElement("span");
        before.className = "diff-old";
        before.appendChild(makeCode(change.before.trim()));
        const after = document.createElement("span");
        after.className = "diff-new";
        after.appendChild(makeCode(change.after.trim()));
        li.append(before, after);
        list.appendChild(li);
      }
      panel.appendChild(list);
    }

    if (item.otherCrosshairLines.length) {
      panel.appendChild(makeDiffHeading("Lines kept as in the file"));
      const list = document.createElement("ul");
      list.className = "diff-lines";
      for (const line of item.otherCrosshairLines) {
        const li = document.createElement("li");
        const why = document.createElement("span");
        why.className = "diff-why";
        if (line.sets.length) {
          why.classList.add("is-warning");
          why.textContent = `Runs last, so in game its values for ${nameList(line.sets)} win`;
        } else {
          why.textContent = "Not stored in share codes";
        }
        li.append(makeCode(line.text), why);
        list.appendChild(li);
      }
      panel.appendChild(list);
    }

    if (item.otherCodes.length) {
      panel.appendChild(makeDiffHeading("Share codes in the file"));
      const list = document.createElement("ul");
      list.className = "diff-lines";
      for (const [code, used] of [[item.code, true], ...item.otherCodes.map((other) => [other, false])]) {
        const li = document.createElement("li");
        const why = document.createElement("span");
        why.className = "diff-why";
        why.textContent = used ? "Used" : "Not used";
        li.append(makeCode(code), why);
        list.appendChild(li);
      }
      panel.appendChild(list);
    }
    return panel;
  }

  function diffToggleText(item) {
    return `${item.showDiff ? "Hide" : "Show"} ${diffLabel(item)}`;
  }

  function makeDiffToggle(item) {
    const btn = makeTextButton("row-btn diff-toggle", diffToggleText(item), "", () => setShowDiff(item, !item.showDiff));
    btn.setAttribute("aria-controls", `diff-${item.id}`);
    btn.setAttribute("aria-expanded", String(item.showDiff));
    return btn;
  }

  function renderDiffRow(item, columns) {
    const tr = document.createElement("tr");
    tr.className = "batch-diff-row";
    tr.dataset.diffFor = item.id;
    const td = tr.insertCell();
    td.colSpan = columns;
    td.appendChild(renderDiffPanel(item));
    return tr;
  }

  /** Shows or hides a file's panel in the Details view; the Grid's card uses its own <details>. */
  function setShowDiff(item, show) {
    item.showDiff = show;
    const row = batchNode(item.id);
    if (!row || row.tagName !== "TR") return;
    const next = row.nextElementSibling;
    if (next && next.classList.contains("batch-diff-row")) next.remove();
    if (show) row.after(renderDiffRow(item, row.cells.length));
    row.classList.toggle("has-diff", show);
    const btn = row.querySelector(".diff-toggle");
    if (btn) {
      btn.textContent = diffToggleText(item);
      btn.setAttribute("aria-expanded", String(show));
    }
  }

  function commandsSummary(item) {
    const kept = item.rest.filter((line) => line.trim()).length;
    let text = `${Core.COMMAND_NAMES.length} crosshair commands`;
    if (isConverted(item)) text += `, converted to ${batchTargetHeight()} px`;
    if (kept) text += `, then ${plural(kept, "other line")} from the file`;
    return text;
  }

  // --- Opening and closing ---
  function updateBatchOpenBtn() {
    const n = batch.items.length;
    els.batchOpenLabel.textContent = n ? `Crosshair files (${n})` : "Open cfg files…";
  }

  function openBatch({ pick = true } = {}) {
    if (!batch.targetPrefilled) {
      const target = Core.readTargetHeight(els.targetHeight.value).height;
      els.batchTarget.value = target === null ? "" : String(target);
      batch.targetPrefilled = true;
    }
    renderBatch();
    if (!els.batchDialog.open) els.batchDialog.showModal();
    // Still part of the click, so the browser lets the file window open.
    if (pick && batch.items.length === 0) els.batchFile.click();
  }

  // --- Adding files ---
  function listNames(names, max = 4) {
    if (names.length <= max) return names.join(", ");
    return `${names.slice(0, max).join(", ")} and ${names.length - max} more`;
  }

  function megabytes(bytes) {
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }

  // Only a .cfg or .txt file of up to 1 MB in a folder is read to see whether
  // it is a crosshair file; any other file there is one of the folder's others.
  function mayBeCrosshairFile(file) {
    return /\.(cfg|txt)$/i.test(file.name) && file.size <= Core.MAX_CFG_FILE_BYTES;
  }

  /** Where an opened file goes: the item with the same path, or for a file on its own the only one of that name. */
  function itemIndexFor(path, name) {
    const at = batch.items.findIndex((item) => item.path.toLowerCase() === path.toLowerCase());
    if (at >= 0 || path.includes("/")) return at;
    const same = batch.items.filter((item) => item.fileName.toLowerCase() === name.toLowerCase());
    return same.length === 1 ? batch.items.indexOf(same[0]) : -1;
  }

  function addOtherFile(file, path) {
    const at = batch.others.findIndex((other) => other.path.toLowerCase() === path.toLowerCase());
    const other = { path, file };
    if (at >= 0) batch.others[at] = other;
    else batch.others.push(other);
  }

  /**
   * Adds files: [{ file, path }], where path is the file's place in the folder
   * it was opened from ("1920x1440/dust2_t/x.cfg") or just its name. A file
   * with the same path replaces the one already here; a file on its own
   * replaces the only one of its name, which keeps its folder. Files in a
   * folder that aren't crosshair files become the folder's other files; on
   * their own they are skipped. unreadFolders and truncated come from reading
   * dropped folders.
   */
  async function addBatchFiles(entries, { unreadFolders = [], truncated = false } = {}) {
    if (!entries.length && !unreadFolders.length) return;
    let list = entries.filter((entry) => !Core.isIgnoredPath(entry.path));
    if (list.length > Core.MAX_FOLDER_FILES) {
      list = list.slice(0, Core.MAX_FOLDER_FILES);
      truncated = true;
    }
    const skipped = [];
    const arrived = []; // ids of the files added or replaced
    const roots = new Set();
    let added = 0;
    let replaced = 0;
    let others = 0;

    for (const { file, path } of list) {
      const inFolder = path.includes("/");
      if (inFolder) roots.add(path.split("/")[0]);
      let parsed = null;
      if (!inFolder && file.size > Core.MAX_CFG_FILE_BYTES) {
        skipped.push(`${file.name} (over ${megabytes(Core.MAX_CFG_FILE_BYTES)})`);
        continue;
      }
      if (!inFolder || mayBeCrosshairFile(file)) {
        let text;
        try {
          text = await readFileText(file);
        } catch {
          skipped.push(`${path} (couldn't be read)`);
          continue;
        }
        parsed = Core.parseCfgFile(text);
        if (parsed.error) parsed = null;
      }
      if (!parsed) {
        if (!inFolder) {
          skipped.push(`${file.name} (no share code)`);
        } else if (file.size > Core.MAX_OTHER_FILE_BYTES) {
          skipped.push(`${path} (over ${megabytes(Core.MAX_OTHER_FILE_BYTES)})`);
        } else {
          addOtherFile(file, path);
          others++;
        }
        continue;
      }
      const at = itemIndexFor(path, file.name);
      if (at < 0 && batch.items.length >= Core.MAX_CFG_FILES) {
        skipped.push(`${path} (the window holds up to ${Core.MAX_CFG_FILES} crosshair files)`);
        continue;
      }
      const item = makeBatchItem(file, parsed, at >= 0 && !inFolder ? batch.items[at].path : path);
      if (at >= 0) {
        batch.items[at] = item;
        replaced++;
      } else {
        batch.items.push(item);
        added++;
      }
      arrived.push(item.id);
    }
    batch.items.sort((a, b) => Core.comparePaths(a.path, b.path));
    batch.others.sort((a, b) => Core.comparePaths(a.path, b.path));

    const parts = [];
    const from = roots.size === 1 && list.every((entry) => entry.path.includes("/")) ? ` from ${[...roots][0]}` : "";
    if (added) parts.push(`Added ${plural(added, "file")}${from}.`);
    if (replaced) parts.push(`Replaced ${plural(replaced, "file")} with the same name.`);
    if (others) {
      parts.push(`${others === 1 ? "1 other file in the folder isn't a crosshair file" : `${others} other files in the folder aren't crosshair files`}.`);
    }
    if (truncated) parts.push(`Only the first ${Core.MAX_FOLDER_FILES} files in the folder were looked at.`);
    if (unreadFolders.length) {
      parts.push(`The browser couldn't read the dropped folder ${nameList(unreadFolders)}; use Open folder… instead.`);
    }
    if (skipped.length) parts.push(`Skipped ${skipped.length}: ${listNames(skipped)}.`);
    if (!parts.length) parts.push("There was nothing to add.");
    const warn = skipped.length || unreadFolders.length || truncated || !(added || replaced || others);
    setStatus(els.batchNotice, parts.join(" "), warn ? "warn" : "ok");
    setStatus(els.batchSaveStatus, "", null);
    renderBatch();
    updateBatchOpenBtn();

    // Point at what just came in: new files go to the end of the list, maybe out of
    // view, and the same notice twice in a row wouldn't look like anything happened.
    flash(els.batchNotice);
    const nodes = arrived.map(batchNode).filter(Boolean);
    nodes.forEach(flash);
    if (nodes.length) nodes[0].scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function flash(el) {
    el.classList.remove("is-flash");
    void el.offsetWidth; // restart the animation if it is already running
    el.classList.add("is-flash");
  }

  // Made once: a new formatter for every file slows big folders down.
  const modifiedFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "medium" });

  function formatModified(time) {
    return time ? modifiedFormat.format(time) : "";
  }

  // --- Rendering ---
  function renderBatch() {
    const n = batch.items.length;
    const grid = prefs.batchView === "grid";
    els.batchCount.textContent = n ? plural(n, "file") : "";
    els.batchViewBtns.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.view === prefs.batchView)));
    els.batchRowBtns.forEach((btn) => btn.setAttribute("aria-pressed", String(Number(btn.dataset.rows) === prefs.batchRows)));
    els.batchGridTools.hidden = !grid || n === 0;
    els.batchEmpty.hidden = n > 0;
    els.batchView.hidden = n === 0;
    renderBatchView();
    updateBatchTargetStatus();
    updateBatchOthers();
    updateBatchSelection();
  }

  /** Rebuilds the current view, keeping the scroll position. */
  function renderBatchView() {
    const { scrollLeft, scrollTop } = els.batchBody;
    batch.renderedTarget = batchTargetHeight();
    els.batchView.textContent = "";
    if (batch.items.length) {
      els.batchView.appendChild(prefs.batchView === "grid" ? renderGrid() : renderDetails());
    }
    els.batchBody.scrollLeft = scrollLeft;
    els.batchBody.scrollTop = scrollTop;
  }

  function makeItemCheckbox(item) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.className = "batch-check";
    box.id = `select-${item.id}`;
    box.checked = item.selected;
    box.setAttribute("aria-label", `Select ${item.path}`);
    box.addEventListener("change", () => {
      item.selected = box.checked;
      const node = batchNode(item.id);
      if (node) node.classList.toggle("is-selected", item.selected);
      updateBatchSelection();
    });
    return box;
  }

  /** The folder a file is in, as a small line above its name. */
  function makeFolderLine(className, item) {
    const line = document.createElement("span");
    line.className = className;
    line.textContent = item.folder;
    line.title = `In ${item.folder}`;
    return line;
  }

  function makeEditedBadge(item) {
    const badge = document.createElement("span");
    badge.className = "badge edited-badge";
    badge.textContent = "edited";
    badge.title = "The lines above the commands were changed here";
    badge.hidden = !isEdited(item);
    return badge;
  }

  function makeTextButton(className, text, label, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.textContent = text;
    if (label) btn.setAttribute("aria-label", label);
    btn.addEventListener("click", onClick);
    return btn;
  }

  function makeRemoveButton(item) {
    return makeIconButton("batch-remove", "✕", `Remove ${item.path} from the list`, () => removeBatchItems([item.id]));
  }

  // Details view: one row per file
  function renderDetails() {
    const wrap = document.createElement("div");
    wrap.className = "batch-details";
    const table = document.createElement("table");
    table.className = "batch-table";
    const headRow = table.createTHead().insertRow();
    const columns = [
      ["col-check", "Selected", true],
      ["col-file", "File"],
      ["col-modified", "Modified"],
      ["col-code", "Share code"],
      ["col-height", "Height"],
      ["col-notes", "Notes"],
      ["col-actions", "Actions", true],
    ];
    for (const [className, text, hiddenText] of columns) {
      const th = document.createElement("th");
      th.scope = "col";
      th.className = className;
      if (hiddenText) {
        const span = document.createElement("span");
        span.className = "sr-only";
        span.textContent = text;
        th.appendChild(span);
      } else {
        th.textContent = text;
      }
      headRow.appendChild(th);
    }
    const body = table.createTBody();
    for (const item of batch.items) {
      body.appendChild(renderDetailsRow(item));
      if (item.showDiff && hasDiff(item)) body.appendChild(renderDiffRow(item, columns.length));
    }
    wrap.appendChild(table);
    return wrap;
  }

  function renderDetailsRow(item) {
    const tr = document.createElement("tr");
    tr.dataset.id = item.id;
    tr.classList.toggle("is-selected", item.selected);

    tr.insertCell().appendChild(makeItemCheckbox(item));

    const fileCell = tr.insertCell();
    fileCell.className = "col-file";
    if (item.folder) fileCell.appendChild(makeFolderLine("batch-folder", item));
    const name = document.createElement("label");
    name.htmlFor = `select-${item.id}`;
    name.className = "batch-file-name";
    name.textContent = item.fileName;
    name.title = item.path;
    fileCell.append(name, makeEditedBadge(item));

    const modifiedCell = tr.insertCell();
    modifiedCell.className = "col-modified";
    modifiedCell.textContent = formatModified(item.modified);

    const codeCell = tr.insertCell();
    codeCell.className = "col-code";
    const code = document.createElement("code");
    code.textContent = item.code;
    code.title = item.code;
    codeCell.appendChild(code);

    const heightCell = tr.insertCell();
    heightCell.className = "col-height";
    heightCell.textContent = itemHeightText(item);
    heightCell.classList.toggle("is-converted", isConverted(item));
    heightCell.append(" ", makeCappedBadge(item));

    const notesCell = tr.insertCell();
    notesCell.className = "col-notes";
    for (const note of itemNotes(item)) {
      const line = document.createElement("span");
      line.className = `note note-${note.level}`;
      line.textContent = note.text;
      notesCell.appendChild(line);
    }
    if (hasDiff(item)) notesCell.appendChild(makeDiffToggle(item));
    tr.classList.toggle("has-diff", item.showDiff && hasDiff(item));

    const actions = tr.insertCell();
    actions.className = "col-actions";
    actions.append(
      makeTextButton("row-btn", "Edit", `Edit ${item.path} in the grid`, () => editInGrid(item.id)),
      makeTextButton("row-btn", "Save", `Save ${item.path}`, () => saveBatchItems([item])),
      makeRemoveButton(item)
    );
    return tr;
  }

  // Grid view: cards in one or more rows that scroll sideways
  function renderGrid() {
    const list = document.createElement("ul");
    list.className = "batch-grid";
    list.style.setProperty("--rows", String(prefs.batchRows));
    for (const item of batch.items) list.appendChild(renderCard(item));
    return list;
  }

  function headerRows(text) {
    return Math.min(12, Math.max(3, text.split("\n").length));
  }

  function renderCard(item) {
    const li = document.createElement("li");
    li.className = "batch-card";
    li.dataset.id = item.id;
    li.classList.toggle("is-selected", item.selected);
    li.classList.toggle("is-collapsed", item.collapsed);

    const head = document.createElement("div");
    head.className = "card-head";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "card-toggle";
    toggle.setAttribute("aria-controls", `card-body-${item.id}`);
    const chevron = document.createElement("span");
    chevron.className = "card-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▾";
    const name = document.createElement("span");
    name.className = "card-name";
    name.textContent = item.fileName;
    name.title = `${item.path}\nModified ${formatModified(item.modified)}`;
    toggle.append(chevron, name);
    toggle.addEventListener("click", () => setCollapsed(item, !item.collapsed));
    head.append(makeItemCheckbox(item), toggle, makeEditedBadge(item), makeRemoveButton(item));
    const folder = item.folder ? makeFolderLine("card-folder", item) : null;

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const height = document.createElement("span");
    height.className = "card-height";
    height.textContent = itemHeightText(item);
    height.classList.toggle("is-converted", isConverted(item));
    const code = document.createElement("code");
    code.textContent = item.code;
    code.title = item.code;
    meta.append(height, makeCappedBadge(item), code);

    const body = document.createElement("div");
    body.className = "card-body";
    body.id = `card-body-${item.id}`;

    const editor = document.createElement("textarea");
    editor.className = "card-editor mono-input";
    editor.setAttribute("wrap", "off");
    editor.spellcheck = false;
    editor.value = item.header;
    editor.rows = headerRows(item.header);
    editor.placeholder = "No lines above the commands";
    editor.setAttribute("aria-label", `Lines above the commands in ${item.path}`);
    editor.addEventListener("input", () => {
      item.header = editor.value;
      refreshEdited(item);
    });

    const notes = document.createElement("ul");
    notes.className = "card-notes";
    for (const note of itemNotes(item)) {
      const noteItem = document.createElement("li");
      noteItem.className = `note note-${note.level}`;
      noteItem.textContent = note.text;
      notes.appendChild(noteItem);
    }
    notes.hidden = notes.childElementCount === 0;

    let diff = null;
    if (hasDiff(item)) {
      diff = document.createElement("details");
      diff.className = "card-diff";
      diff.open = item.showDiff;
      const diffSummary = document.createElement("summary");
      diffSummary.textContent = diffToggleText(item);
      diff.append(diffSummary, renderDiffPanel(item, { compact: true }));
      diff.addEventListener("toggle", () => {
        item.showDiff = diff.open;
        diffSummary.textContent = diffToggleText(item);
      });
    }

    const commands = document.createElement("details");
    commands.className = "card-commands";
    commands.open = item.showCommands;
    const summary = document.createElement("summary");
    summary.textContent = commandsSummary(item);
    const pre = document.createElement("pre");
    pre.textContent = [...itemConVars(item), ...itemRewrite(item).rest].join("\n").trimEnd();
    commands.append(summary, pre);
    commands.addEventListener("toggle", () => {
      item.showCommands = commands.open;
    });

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const revert = makeTextButton("row-btn card-revert", "Undo edits", `Undo the edits to ${item.path}`, () => {
      item.header = item.originalHeader;
      editor.value = item.header;
      refreshEdited(item);
      editor.focus();
    });
    revert.hidden = !isEdited(item);
    actions.append(revert, makeTextButton("row-btn", "Save", `Save ${item.path}`, () => saveBatchItems([item])));

    body.append(editor, notes, ...(diff ? [diff] : []), commands, actions);
    li.append(head, ...(folder ? [folder] : []), meta, body);
    applyCollapsed(li, item);
    return li;
  }

  function applyCollapsed(card, item) {
    card.classList.toggle("is-collapsed", item.collapsed);
    const toggle = card.querySelector(".card-toggle");
    toggle.setAttribute("aria-expanded", String(!item.collapsed));
    toggle.title = item.collapsed ? "Show the lines" : "Hide the lines";
    card.querySelector(".card-body").hidden = item.collapsed;
  }

  function setCollapsed(item, collapsed) {
    item.collapsed = collapsed;
    const card = batchNode(item.id);
    if (card) applyCollapsed(card, item);
  }

  function setAllCollapsed(collapsed) {
    const nodes = batchNodes();
    for (const item of batch.items) {
      item.collapsed = collapsed;
      const card = nodes.get(item.id);
      if (card) applyCollapsed(card, item);
    }
  }

  function refreshEdited(item) {
    const node = batchNode(item.id);
    if (!node) return;
    node.querySelectorAll(".edited-badge, .card-revert").forEach((el) => {
      el.hidden = !isEdited(item);
    });
  }

  /** From the details view: show the file's card in the grid, ready to type in. */
  function editInGrid(id) {
    const item = batchItem(id);
    if (!item) return;
    item.collapsed = false;
    setBatchView("grid");
    const card = batchNode(id);
    if (!card) return;
    card.scrollIntoView({ block: "nearest", inline: "center" });
    flash(card);
    card.querySelector(".card-editor").focus({ preventScroll: true });
  }

  // --- Toolbar and footer ---
  function setBatchView(view) {
    prefs.batchView = view === "grid" ? "grid" : "details";
    savePrefs();
    renderBatch();
    els.batchBody.scrollLeft = 0;
    els.batchBody.scrollTop = 0;
  }

  function setBatchRows(rows) {
    prefs.batchRows = rows;
    savePrefs();
    renderBatch();
  }

  function updateBatchTargetStatus() {
    const read = Core.readTargetHeight(els.batchTarget.value);
    const n = batch.items.length;
    let message = "Empty keeps every file's sizes as stored.";
    if (read.height !== null && n === 0) {
      message = `Files are converted to ${read.height} px.`;
    } else if (read.height !== null) {
      const converted = batch.items.filter(isConverted).length;
      message = `${converted} of ${n} converted`;
      if (converted < n) message += `, ${n - converted} already for ${read.height} px`;
      message += ".";
      const capped = batch.items.filter((item) => itemCapped(item).length).length;
      if (capped) {
        const text = `${capped === 1 ? "1 file has" : `${capped} files have`} sizes capped at CS2's limits.`;
        message = [message, " ", { text, problem: true }];
      }
    }
    showTargetStatus(els.batchTarget, els.batchTargetStatus, read, message, null);
  }

  function selectedItems() {
    return batch.items.filter((item) => item.selected);
  }

  /** The folders' other files that Save adds to the ZIP: all of them when the box is ticked. */
  function othersToSave() {
    return prefs.batchSaveOthers ? batch.others : [];
  }

  function updateBatchSelection() {
    const n = batch.items.length;
    const chosen = selectedItems().length;
    // The other files only go along with crosshair files, never on their own.
    const total = chosen ? chosen + othersToSave().length : 0;
    els.batchSelectedCount.textContent = n ? `${chosen} of ${n} selected` : "";
    els.batchSelectAll.disabled = n === 0 || chosen === n;
    els.batchSelectNone.disabled = chosen === 0;
    els.batchRemoveBtn.disabled = chosen === 0;
    els.batchSaveBtn.disabled = total === 0;
    els.batchSaveBtn.textContent =
      total === 0 ? "Save selected" : total === 1 ? "Save 1 file" : `Save ${total} files (.zip)`;
  }

  /** The line under the list for the files from opened folders that aren't crosshair files. */
  function updateBatchOthers() {
    const n = batch.others.length;
    els.batchOthers.hidden = n === 0;
    if (!n) return;
    els.batchSaveOthers.checked = prefs.batchSaveOthers;
    els.batchOthersText.textContent =
      n === 1
        ? "Also save the 1 file in the folder that isn't a crosshair file, unchanged"
        : `Also save the ${n} files in the folder that aren't crosshair files, unchanged`;
    els.batchOthersSummary.textContent = n === 1 ? "Which file?" : "Which files?";
    els.batchOthersList.replaceChildren(
      ...batch.others.map((other) => {
        const li = document.createElement("li");
        li.textContent = other.path;
        return li;
      })
    );
  }

  /** Ticks or unticks every file in place: rebuilding the view is slow with many files. */
  function setAllSelected(selected) {
    const nodes = batchNodes();
    for (const item of batch.items) {
      item.selected = selected;
      const node = nodes.get(item.id);
      if (!node) continue;
      node.classList.toggle("is-selected", selected);
      const box = node.querySelector(".batch-check");
      if (box) box.checked = selected;
    }
    updateBatchSelection();
  }

  function removeBatchItems(ids) {
    const gone = new Set(ids);
    const firstIndex = batch.items.findIndex((item) => gone.has(item.id));
    if (firstIndex < 0) return;
    batch.items = batch.items.filter((item) => !gone.has(item.id));
    if (batch.items.length === 0) batch.others = []; // nothing left for them to go along with
    setStatus(els.batchNotice, `Removed ${plural(gone.size, "file")} from the list.`, null);
    setStatus(els.batchSaveStatus, "", null);
    renderBatch();
    updateBatchOpenBtn();

    // Keep the keyboard where it was: on the next file, or on Add files.
    const next = batch.items[Math.min(firstIndex, batch.items.length - 1)];
    const target = next && batchNode(next.id) && batchNode(next.id).querySelector(".batch-remove");
    (target || els.batchAddBtn).focus();
  }

  /**
   * Saves files: one as a .cfg, several as a ZIP in which each file is in its
   * folder (see Core.zipLayout). others are files from opened folders that
   * aren't crosshair files; they go into the ZIP unchanged.
   */
  async function saveBatchItems(items, others = []) {
    if (items.length === 0) return;
    let saved;
    let count = items.length;
    const unread = [];
    if (items.length === 1 && others.length === 0) {
      saved = await saveFile({
        content: itemOutput(items[0]),
        fileName: items[0].fileName,
        fallbackFileName: FALLBACK_CFG_NAME,
        description: "CS2 config",
        mime: "text/plain",
        extension: ".cfg",
      });
    } else {
      const paths = [...items.map((item) => item.path), ...others.map((other) => other.path)];
      const { root, names } = Core.zipLayout(paths);
      const heights = unique(items.map((item) => item.decoded.screenHeight));
      saved = await saveFile({
        // Made once the save window is answered: reading the other files can take a moment.
        content: async () => {
          const files = items.map((item, i) => ({ name: names[i], content: itemOutput(item) }));
          for (const [i, other] of others.entries()) {
            try {
              files.push({ name: names[items.length + i], content: new Uint8Array(await other.file.arrayBuffer()) });
            } catch {
              unread.push(other.path); // changed or moved since it was opened
            }
          }
          count = files.length;
          return Core.makeZip(files);
        },
        fileName: Core.zipFileName({ root, sourceHeight: heights.length === 1 ? heights[0] : null, target: batchTargetHeight() }),
        description: "ZIP archive",
        mime: "application/zip",
        extension: ".zip",
      });
    }

    if (saved.result === "cancelled") {
      setStatus(els.batchSaveStatus, "", null);
      return;
    }
    const zipped = !(items.length === 1 && others.length === 0);
    let text = `${saved.result === "saved" ? "Saved" : "Downloaded"} "${saved.name}"${zipped ? ` with ${plural(count, "file")}` : ""}.`;
    if (unread.length) text += ` Couldn't read ${plural(unread.length, "other file")}, so ${unread.length === 1 ? "it was" : "they were"} left out: ${listNames(unread)}.`;
    setStatus(els.batchSaveStatus, text, unread.length ? "warn" : "ok");
  }

  // --- Dropping files (anywhere on the page opens the window) ---
  function hasFiles(event) {
    return Boolean(event.dataTransfer) && Array.from(event.dataTransfer.types || []).includes("Files");
  }

  document.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault(); // otherwise the browser opens the file and leaves the page
    event.dataTransfer.dropEffect = "copy";
    els.batchBody.classList.add("is-drop");
    clearTimeout(batch.dropTimer);
    batch.dropTimer = setTimeout(() => els.batchBody.classList.remove("is-drop"), 200);
  });

  /**
   * What was dropped, taken while the drop event lasts (the browser empties
   * it afterwards): each item's entry, through which a folder can be read,
   * and its file.
   */
  function takeDropped(dataTransfer) {
    const items = Array.from(dataTransfer.items || []);
    if (!items.length) return Array.from(dataTransfer.files || []).map((file) => ({ entry: null, file }));
    return items.map((item) => ({
      entry: typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null,
      file: typeof item.getAsFile === "function" ? item.getAsFile() : null,
    }));
  }

  /**
   * Reads every file in the dropped folders, with its path from the dropped
   * folder on: { entries: [{ file, path }], unreadFolders, truncated }. A
   * folder the browser won't read (Chrome on a page opened from the disk)
   * is named in unreadFolders.
   */
  async function readDropped(dropped) {
    const entries = [];
    const unreadFolders = [];
    let truncated = false;
    const readSome = (reader) => new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    const fileOf = (entry) => new Promise((resolve, reject) => entry.file(resolve, reject));

    async function walk(folder, found) {
      const reader = folder.createReader();
      for (let children = await readSome(reader); children.length; children = await readSome(reader)) {
        for (const child of children) {
          const path = child.fullPath.replace(/^\/+/, "");
          if (Core.isIgnoredPath(path)) continue;
          if (entries.length + found.length >= Core.MAX_FOLDER_FILES) {
            truncated = true;
            return;
          }
          if (child.isDirectory) await walk(child, found);
          else found.push({ file: await fileOf(child), path });
        }
      }
    }

    for (const { entry, file } of dropped) {
      if (entry && entry.isDirectory) {
        const found = [];
        try {
          await walk(entry, found);
          entries.push(...found);
        } catch {
          unreadFolders.push(entry.name);
        }
      } else if (file) {
        entries.push({ file, path: file.name });
      }
    }
    return { entries, unreadFolders, truncated };
  }

  document.addEventListener("drop", async (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    els.batchBody.classList.remove("is-drop");
    if (!els.batchDialog.open) openBatch({ pick: false });
    const dropped = takeDropped(event.dataTransfer);
    const read = await readDropped(dropped);
    await addBatchFiles(read.entries, read);
  });

  // In the grid, a plain mouse wheel scrolls sideways when there is nothing to scroll up and down.
  els.batchBody.addEventListener(
    "wheel",
    (event) => {
      const body = els.batchBody;
      if (prefs.batchView !== "grid" || event.shiftKey || event.ctrlKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (body.scrollHeight > body.clientHeight || body.scrollWidth <= body.clientWidth) return;
      const inner = event.target.closest("textarea, pre");
      if (inner && inner.scrollHeight > inner.clientHeight) return;
      event.preventDefault();
      body.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    },
    { passive: false }
  );

  // --- Wiring ---
  els.batchOpenBtn.addEventListener("click", () => openBatch());
  els.batchClose.addEventListener("click", () => els.batchDialog.close());
  els.batchDialog.addEventListener("close", updateBatchOpenBtn);
  els.batchAddBtn.addEventListener("click", () => els.batchFile.click());
  els.batchChoose.addEventListener("click", () => els.batchFile.click());
  els.batchFile.addEventListener("change", async () => {
    const files = Array.from(els.batchFile.files || []);
    els.batchFile.value = "";
    await addBatchFiles(files.map((file) => ({ file, path: file.name })));
  });
  els.batchFolderBtn.addEventListener("click", () => els.batchFolder.click());
  els.batchChooseFolder.addEventListener("click", () => els.batchFolder.click());
  els.batchFolder.addEventListener("change", async () => {
    // Every file in the folder and the folders in it, each with its path from the chosen folder on.
    const files = Array.from(els.batchFolder.files || []);
    els.batchFolder.value = "";
    await addBatchFiles(files.map((file) => ({ file, path: file.webkitRelativePath || file.name })));
  });
  els.batchSaveOthers.addEventListener("change", () => {
    prefs.batchSaveOthers = els.batchSaveOthers.checked;
    savePrefs();
    updateBatchSelection();
  });
  // The status follows every key; the view is rebuilt once typing stops, and only
  // if the height changed ("1", "10" and "108" on the way to 1080 aren't heights).
  els.batchTarget.addEventListener("input", () => {
    updateBatchTargetStatus();
    clearTimeout(batch.targetTimer);
    batch.targetTimer = setTimeout(() => {
      if (batchTargetHeight() !== batch.renderedTarget) renderBatchView();
    }, 150);
  });
  els.batchTarget.addEventListener("blur", updateBatchTargetStatus);
  els.batchViewBtns.forEach((btn) => btn.addEventListener("click", () => setBatchView(btn.dataset.view)));
  els.batchRowBtns.forEach((btn) => btn.addEventListener("click", () => setBatchRows(Number(btn.dataset.rows))));
  els.batchExpandAll.addEventListener("click", () => setAllCollapsed(false));
  els.batchCollapseAll.addEventListener("click", () => setAllCollapsed(true));
  els.batchSelectAll.addEventListener("click", () => setAllSelected(true));
  els.batchSelectNone.addEventListener("click", () => setAllSelected(false));
  els.batchRemoveBtn.addEventListener("click", () => removeBatchItems(selectedItems().map((item) => item.id)));
  els.batchSaveBtn.addEventListener("click", () => saveBatchItems(selectedItems(), othersToSave()));

  renderAll();
  renderPresets();
  updateFilenamePreview();
  updateEditedUI();
  updateTargetStatus();
  updateBatchOpenBtn();
})();
