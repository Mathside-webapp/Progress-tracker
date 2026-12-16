/* Student response dialogs. Keep all question inputs mounted so drafts and
   submissions continue to use the original question IDs and option values. */
(() => {
  "use strict";
  const by = (id) => document.getElementById(id),
    activity = by("answerModal"),
    pt = by("performanceSubmitModal"),
    questions = by("answerQuestions"),
    text = by("awText");
  const paths = {
    paper: "M5 2h10l4 4v16H5z M14 2v5h5M9 11h6m-6 4h6m-6 4h3",
    folder: "M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z",
    calc: "M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2zM8 6h8M8 11h.3m3.7 0h.3m3.7 0h.3M8 15h.3m3.7 0h.3m3.7 0h.3M8 19h.3m3.7 0h.3m3.7 0h.3",
    close: "M5 5l14 14M5 19L19 5",
    left: "M15 5l-7 7 7 7",
    right: "M9 5l7 7-7 7",
    clip: "M8 12l7-7a4 4 0 0 1 6 6L11 21a6 6 0 0 1-8-9L13 2M8 12a2 2 0 0 0 3 3l7-7",
    pen: "M3 21l1-5L17 3a2.8 2.8 0 0 1 4 4L8 20zM14 6l4 4",
    keyboard: "M2 5h20v14H2zM6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15h8",
    photo: "M3 3h18v18H3z M3 16l5-5 5 5 3-3 5 5M15 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0",
    camera: "M2 7h5l2-3h6l2 3h5v13H2z M8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
    review: "M13 3h8v8M21 3L11 13M9 5H4v15h15v-5",
    bookmark: "M6 3h12v18l-6-4-6 4z",
    trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const list = () => Array.from(questions.children);
  let index = 0,
    current = null,
    lock = null;
  const edits = new Set();
  const query = (d, s) => d.querySelector(s);
  const act = (d, k) => query(d, '[data-aw="' + k + '"]');
  const focusEditor = () => {
    if (current) current.focus({ preventScroll: true });
  };
  const panel = document.createElement("aside");
  panel.className = "aw-sheet";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Answer tools");
  panel.innerHTML = `<div class="aw-sheet-head"><div class="aw-grip"></div>
 <div class="aw-cursor"><button type="button" aria-label="Move cursor left">${icon("left")}</button><button type="button" aria-label="Move cursor right">${icon("right")}</button></div><button class="aw-switch" type="button"></button>
 <button type="button" class="aw-x" aria-label="Close tools">${icon("close")}</button></div>
 <div class="aw-keys"><div class="aw-tabs"></div><div class="aw-buttons"></div></div><div class="aw-calc"></div>`;
  const keys = query(panel, ".aw-keys"),
    calc = query(panel, ".aw-calc"),
    swap = query(panel, ".aw-switch"),
    board = query(keys, ".aw-buttons"),
    tabs = query(keys, ".aw-tabs");
  const layouts = {
    Numbers: [
      "√",
      "x²",
      "xʸ",
      "a⁄b",
      "π",
      "7",
      "8",
      "9",
      "÷",
      "4",
      "5",
      "6",
      "×",
      "1",
      "2",
      "3",
      "−",
      "⌫",
      "0",
      ".",
      "(",
      ")",
      "+",
      "✓",
    ],
    Algebra: [
      ..."xyzabcmn",
      "x²",
      "xʸ",
      "√",
      "∛",
      "a⁄b",
      "π",
      "θ",
      "sin",
      "cos",
      "tan",
      "log",
      "ln",
      "←",
      "→",
      "⌫",
      "✓",
    ],
    Symbols: [
      "=",
      "≠",
      "<",
      ">",
      "≤",
      "≥",
      "±",
      "∞",
      "°",
      "%",
      "∠",
      "△",
      "∥",
      "⊥",
      "∈",
      "∪",
      "∩",
      "∅",
      "∑",
      "≈",
      "[",
      "]",
      "|",
      "!",
      "←",
      "→",
      "⌫",
      "✓",
    ],
    ABC: [..."abcdefghijklmnopqrstuvwxyz", "Space", "←", "→", "⌫", "✓"],
  };
  const latex = {
    "√": "\\sqrt{\\placeholder{}}",
    "∛": "\\sqrt[3]{\\placeholder{}}",
    "x²": "^{2}",
    xʸ: "^{\\placeholder{}}",
    "a⁄b": "\\frac{\\placeholder{}}{\\placeholder{}}",
    π: "\\pi",
    θ: "\\theta",
    "÷": "\\div",
    "×": "\\times",
    "−": "-",
    "°": "^\\circ",
    "%": "\\%",
    Space: "\\ ",
  };
  function layout(name) {
    board.replaceChildren();
    board.dataset.tab = name;
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.textContent === name));
    layouts[name].forEach((key, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = key;
      b.className = key === "✓" ? "aw-primary" : name === "Numbers" && i < 5 ? "aw-function" : "";
      if (key === "✓") b.setAttribute("aria-label", "Done");
      b.onclick = () => type(key);
      board.append(b);
    });
  }
  for (const name of Object.keys(layouts)) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.onclick = () => layout(name);
    tabs.append(b);
  }

  function type(k, raw = false) {
    if (!current) return;
    if (k === "✓") {
      hideTools();
      return;
    }
    const commands = { "⌫": "deleteBackward", "←": "moveToPreviousChar", "→": "moveToNextChar" };
    const f = current,
      math = f.localName === "math-field";
    const fn = ["sin", "cos", "tan", "log", "ln"].includes(k);
    focusEditor();
    if (math) {
      if (commands[k]) f.executeCommand(commands[k]);
      else
        f.insert(raw ? k : latex[k] || (fn ? "\\" + k + "(" : k), {
          selectionMode: "placeholder",
          focus: true,
        });
      saveField(f);
    } else {
      let a = f.selectionStart ?? f.value.length,
        b = f.selectionEnd ?? a;
      if (k === "←" || k === "→") {
        const pos = k === "←" ? Math.max(0, a - 1) : Math.min(f.value.length, b + 1);
        f.setSelectionRange(pos, pos);
        return;
      }
      let v = raw
        ? k
        : ({ "⌫": "", "√": "√(", "∛": "∛(", "a⁄b": "/", "x²": "²", xʸ: "^", Space: " " }[k] ??
          (fn ? k + "(" : k));
      if (k === "⌫" && b === a) a = Math.max(0, a - 1);
      if (f === text && f.value.length - (b - a) + v.length > 500) return;
      f.setRangeText(v, a, b, "end");
      f.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  const machine = window.createAnswerCalculator(calc, (value) => {
    if (!current) return;
    mode("keys");
    // Replace a short response as a whole, even when the caret is in a radical.
    if (current !== text) {
      if (current.localName === "math-field") current.executeCommand("selectAll");
      else current.select();
    }
    type(value, true);
  });
  function mode(which) {
    const isCalc = which === "calc";
    query(panel, ".aw-cursor").hidden = isCalc;
    keys.hidden = isCalc;
    calc.hidden = !isCalc;
    swap.hidden = !current;
    swap.innerHTML = icon(isCalc ? "keyboard" : "calc");
    swap.setAttribute("aria-label", isCalc ? "Switch to math keyboard" : "Open calculator");
    machine.setTarget(Boolean(current), current !== text && Boolean(current?.value));
    panel.scrollTop = 0;
    if (!isCalc) focusEditor();
    else if (current === text) text.blur();
    requestAnimationFrame(() => {
      const d = panel.parentNode,
        el = current;
      if (!el || panel.hidden) return;
      const scroll = query(d, ".aw-scroll"),
        rect = el.getBoundingClientRect(),
        box = scroll.getBoundingClientRect();
      if (rect.bottom > box.bottom - 8 || rect.top < box.top)
        scroll.scrollTop += rect.bottom - box.bottom + 12;
    });
  }
  query(panel, ".aw-cursor").firstElementChild.onclick = () => type("←");
  query(panel, ".aw-cursor").lastElementChild.onclick = () => type("→");
  swap.onclick = () => mode(calc.hidden ? "calc" : "keys");
  query(panel, ".aw-x").onclick = () => hideTools();
  panel.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) e.preventDefault();
  });
  function showTools(d, which, editor) {
    const fresh = panel.hidden;
    current = editor;
    if (panel.parentNode !== d) d.append(panel);
    panel.hidden = false;
    d.classList.add("aw-active");
    if (editor === text) {
      text.inputMode = "none";
      text.blur();
    }
    if (fresh) layout("Numbers");
    mode(which);
  }
  function hideTools() {
    if (panel.hidden) return;
    panel.parentNode.classList.remove("aw-active");
    panel.hidden = true;
    if (current === text) text.removeAttribute("inputmode");
    current?.blur();
    current = null;
  }
  function saveField(f) {
    const hidden = f.parentNode.querySelector("input[type=hidden]");
    if (!hidden || hidden.value === f.value) return;
    edits.add(hidden.closest("article").dataset.questionId);
    hidden.value = f.value;
    hidden.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function syncAnswer(input) {
    const f = input.parentNode.querySelector(".aw-editor");
    if (!f) return;
    const value = studentAnswerLatex(input.value);
    if (f.value !== input.value && f.value !== value) {
      if (f.localName === "math-field") f.setValue(value, { silenceNotifications: true });
      else f.value = value;
    }
  }
  function fieldFor(card, id) {
    const wrap = document.createElement("div");
    wrap.className = "aw-short";
    const label = document.createElement("span");
    label.className = "aw-label";
    label.textContent = "Your answer";
    const hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = "answer_" + id;
    const f = document.createElement(isMathLiveReady() ? "math-field" : "textarea");
    f.className = "aw-editor";
    f.setAttribute("aria-label", "Your answer");
    f.setAttribute("inputmode", "none");
    if (f.localName === "math-field") {
      f.mathVirtualKeyboardPolicy = "manual";
      f.setAttribute("math-virtual-keyboard-policy", "manual");
      f.smartFence = true;
    } else f.rows = 1;
    wrap.append(label, hidden, f);
    card.append(wrap);
    f.addEventListener("click", () => showTools(activity, "keys", f));
    f.addEventListener("focus", () => {
      if (current !== f) showTools(activity, "keys", f);
    });
    f.addEventListener("input", (e) => {
      e.stopPropagation();
      saveField(f);
    });
    f.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        hideTools();
      }
    });
  }
  function question(n) {
    hideTools();
    const cards = list();
    index = Math.max(0, Math.min(n, cards.length - 1));
    cards.forEach((card, i) => (card.hidden = i !== index));
    act(activity, "prev").hidden = index === 0;
    act(activity, "next").hidden = index >= cards.length - 1;
    edit(activity);
    query(activity, ".aw-scroll").scrollTop = 0;
  }
  function initActivity(a, items) {
    hideTools();
    machine.reset();
    edits.clear();
    questions.replaceChildren();
    resetUploads(activity);
    items.forEach((q, i) => {
      const card = document.createElement("article");
      card.dataset.questionId = q.id;
      card.className = "answer-question aw-card";
      const point = Number(q.max_points ?? q.points ?? 1);
      card.innerHTML = `<div class="aw-meta"><b>Question ${String(i + 1).padStart(2, "0")} of ${items.length}</b><span>${point} point${point === 1 ? "" : "s"}</span></div>
    <div class="aw-prompt"><h3 class="math-content">${richMath(q.question_text)}</h3><button type="button" data-aw="mark" aria-label="Bookmark question" aria-pressed="false">${icon("bookmark")}</button></div>`;
      const prompt = query(card, "h3"),
        tail = prompt.lastElementChild;
      if (tail?.matches("math-span") && tail === prompt.lastChild) {
        const block = document.createElement("div");
        block.className = "aw-expression";
        block.append(tail);
        if (prompt.lastElementChild?.tagName === "BR") prompt.lastElementChild.remove();
        card.append(block);
      }
      if (q.question_type === "mcq") {
        const options =
          window.MathsideQuestionTools?.studentOptionOrder(q, a.id, state.user?.id) || q.options || [];
        options.forEach((opt, i) => {
          const l = document.createElement("label");
          l.className = "mathside-student-choice";
          l.innerHTML = `<input type="radio"><span class="mathside-student-choice-letter">${String.fromCharCode(65 + i)}.</span><span class="math-content">${richMath(opt)}</span>`;
          const r = l.querySelector("input");
          r.name = "answer_" + q.id;
          r.value = opt;
          r.addEventListener("input", () => edits.add(String(q.id)));
          card.append(l);
        });
      } else fieldFor(card, q.id);
      act(card, "mark").hidden = items.length < 2;
      questions.append(card);
    });
    act(activity, "calc").hidden = !items.length;
    question(0);
  }
  function edit(d) {
    d.classList.remove("aw-reviewing");
    query(d, ".aw-review").hidden = true;
    query(d, ".aw-confirm").hidden = true;
    if (d === activity) {
      const submit = query(d, 'button[type="submit"]');
      query(d, ".aw-nav").append(submit);
      submit.hidden = !act(d, "next").hidden;
      act(d, "review").hidden = list().length <= 1;
    } else query(d, ".aw-review-btn").hidden = false;
  }
  function review(d) {
    hideTools();
    const summary = query(d, ".aw-review");
    summary.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = "Review your " + (d === pt ? "output" : "answers");
    summary.append(heading);
    if (d === activity) {
      list().forEach((card, i) => {
        const choice = query(card, "input:checked"),
          short = query(card, "input[type=hidden]");
        const value = (choice || short)?.value;
        const row = document.createElement("button");
        row.type = "button";
        row.innerHTML = `<b>${i + 1}</b><span>${value ? (short ? richStudentAnswer(value) : richMath(value)) : "Unanswered"}</span>${icon(query(card, "[data-aw=mark]").getAttribute("aria-pressed") === "true" ? "bookmark" : "right")}`;
        row.onclick = () => question(i);
        summary.append(row);
      });
    } else {
      if (!by("performanceSubmitForm").reportValidity()) return;
      if (!text.value.trim() && !by("performanceOutputImages").files.length) {
        StudentUI.missing([],false,true);
        return;
      }
      const p = document.createElement("p");
      p.textContent = text.value.trim() || "See attached output.";
      summary.append(p);
    }
    d.classList.add("aw-reviewing");
    summary.hidden = false;
    query(d, ".aw-confirm").hidden = false;
    if (d === activity) {
      const submit = query(d, 'button[type="submit"]');
      query(d, ".aw-confirm").append(submit);
      submit.hidden = false;
      act(d, "review").hidden = true;
    } else query(d, ".aw-review-btn").hidden = true;
    query(d, ".aw-scroll").scrollTop = 0;
  }
  function resetUploads(d) {
    const inp = query(d, ".aw-input-file");
    inp.value = "";
    query(d, ".aw-camera").value = "";
    showFiles(d);
  }
  function showFiles(d) {
    const inp = query(d, ".aw-input-file"),
      box = query(d, ".aw-list");
    box.querySelectorAll("img").forEach((img) => URL.revokeObjectURL(img.src));
    box.replaceChildren();
    Array.from(inp.files).forEach((file, i) => {
      const row = document.createElement("div"),
        pic = new Image(),
        details = document.createElement("span"),
        remove = document.createElement("button");
      pic.src = URL.createObjectURL(file);
      pic.alt = "";
      pic.onerror = () => (pic.hidden = true);
      const size = document.createElement("small");
      size.textContent =
        file.size > 1048576 ? (file.size / 1048576).toFixed(1) + " MB" : Math.ceil(file.size / 1024) + " KB";
      details.textContent = file.name;
      details.append(size);
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + file.name);
      remove.innerHTML = icon("trash");
      remove.onclick = () => {
        setFiles(
          d,
          Array.from(inp.files).filter((_, j) => j !== i),
        );
        StudentUI.attachments(d,false);
      };
      row.append(pic, details, remove);
      box.append(row);
    });
  }
  function setFiles(d, files) {
    const transfer = new DataTransfer();
    files.forEach((f) => transfer.items.add(f));
    query(d, ".aw-input-file").files = transfer.files;
    showFiles(d);
  }
  function initPerformance(a) {
    hideTools();
    machine.reset();
    edit(pt);
    text.value = "";
    by("awLength").textContent = "0 / 500";
    by("awPtDue").textContent =
      Number(a.max_points || 0) + " points" + (a.due_at ? " · Due " + formatStudentDate(a.due_at) : "");

    resetUploads(pt);
    query(pt, ".aw-scroll").scrollTop = 0;
    const form = by("performanceSubmitForm");
    const disabled = query(form, "button[type=submit]").disabled;
    for (const el of form.querySelectorAll(".aw-written,.aw-review-btn,.aw-pickers,.aw-files .aw-label"))
      el.hidden = disabled;
    if (!disabled)
      by("performanceOutputHint").textContent =
        "Add photos, a written output, or both. Up to 10 images including your written output.";
  }
  text.addEventListener("input", () => (by("awLength").textContent = text.value.length + " / 500"));
  // Preserve compatibility with the existing image-only performance submission RPC.
  async function outputImage(value) {
    const canvas = document.createElement("canvas");
    canvas.width = 1260;
    const ctx = canvas.getContext("2d");
    ctx.font = "36px Arial";
    const lines = [];
    let line = "";
    for (const char of value) {
      if (char === "\n" || ctx.measureText(line + char).width > 1140) {
        lines.push(line);
        line = "";
      }
      if (char !== "\n") line += char;
    }
    lines.push(line);
    const height = 160 + lines.length * 52;
    if (height > 4000) throw Error("Please use fewer blank lines in your written output.");
    canvas.height = height;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, height);
    ctx.font = "bold 34px Arial";
    ctx.fillStyle = "#7242a8";
    ctx.fillText("Written output", 60, 72);
    ctx.font = "36px Arial";
    ctx.fillStyle = "#201d28";
    lines.forEach((line, i) => ctx.fillText(line, 60, 148 + i * 52));
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw Error("Could not prepare the written output. Please try again.");
    return new File([blob], "written-output.png", { type: "image/png" });
  }
  function syncLock() {
    const opened = [activity, pt, by("messageDialog"), by("v10NotificationDialog")].some((d) => d?.open);
    const studentPopup = document.querySelector(".sp-window[open],#appLoading.sp-loading[open]");
    if ((opened || studentPopup) && !lock) {
      lock = { x: scrollX, y: scrollY };
      document.body.style.setProperty("--aw-top", -lock.y + "px");
      document.documentElement.classList.add("aw-locked");
    } else if (!opened && lock && !studentPopup) {
      document.documentElement.classList.remove("aw-locked");
      document.body.style.removeProperty("--aw-top");
      window.scrollTo({ left: lock.x, top: lock.y, behavior: "instant" });
      lock = null;
    }
  }
  // The notification center is added dynamically after sign-in.
  new MutationObserver(syncLock).observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["open"],
  });
  for (const d of [activity, pt]) {
    d.querySelectorAll("[data-icon]").forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
    const file = query(d, ".aw-input-file"),
      camera = query(d, ".aw-camera");
    let saved = [];
    file.addEventListener("change", () => {
      if (!file.files.length) return;
      if (saved.length && window.DataTransfer) setFiles(d, saved.concat(Array.from(file.files)));
      else showFiles(d);
      saved = [];
      StudentUI.attachments(d);
    });
    camera.addEventListener("change", () => {
      if (camera.files.length) setFiles(d, [...file.files, ...camera.files]);
      camera.value = "";
      StudentUI.attachments(d);
    });
    d.addEventListener("click", (event) => {
      const b = event.target.closest("[data-aw]");
      if (!b) return;
      switch (b.dataset.aw) {
        case "camera":
          camera.click();
          break;
        case "gallery":
          saved = [...file.files];
          file.click();
          break;
        case "mark":
          b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
          break;
        case "prev":
          question(index - 1);
          break;
        case "next":
          question(index + 1);
          break;
        case "keys":
          showTools(d, "keys", text);
          break;
        case "calc":
          showTools(d, "calc", d === pt ? text : query(list()[index], ".aw-editor"));
          break;
        case "review":
          review(d);
          break;
        case "edit":
          edit(d);
          query(d, ".aw-scroll").scrollTop = 0;
          break;
      }
    });
    d.addEventListener(
      "submit",
      (event) => {
        if (!event.target.matches("#answerForm,#performanceSubmitForm")) return;
        if (d === activity && act(d, "next").hidden) {
          hideTools();
          return; // The normal submit handler validates attachments and unanswered items.
        }
        if (!d.classList.contains("aw-reviewing")) {
          event.preventDefault();
          event.stopImmediatePropagation();
          review(d);
        }
      },
      true,
    );
    d.addEventListener("cancel", (event) => event.preventDefault());
    d.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
    });
    new MutationObserver(() => {
      if (d.open) query(d, ".aw-scroll").scrollTop = 0;
      else {
        if (panel.parentNode === d) hideTools();
        resetUploads(d);
        saved = [];
        machine.reset();
      }
    }).observe(d, { attributes: true, attributeFilter: ["open"] });
  }
  window.MathsideAnswers = {
    setFiles, hideTools,
    activity: initActivity,
    performance: initPerformance,
    syncAnswer,
    question,
    edited: (id) => edits.has(String(id)),
    outputImage,
  };
})();
