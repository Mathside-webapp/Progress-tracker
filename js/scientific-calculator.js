/* Mathside scientific calculator. Expressions stay local and separate from student answers. */
(() => {
  "use strict";
  // Parse supported math syntax without executing user input.
  function compile(raw, deg = true) {
    const src = String(raw)
      .trim()
      .toLowerCase()
      .replace(/π/g, "pi")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/√/g, "sqrt")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3");
    if (!src || src.length > 250) throw Error("Enter an expression (up to 250 characters).");
    const tokens = src.match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[()+*/^%-]|\S/g) || [];
    let i = 0,
      depth = 0;
    const angle = deg ? Math.PI / 180 : 1;
    const funcs = {
      sin: (x) => Math.sin(x * angle),
      cos: (x) => Math.cos(x * angle),
      tan: (x) => (Math.abs(Math.cos(x * angle)) < 1e-12 ? NaN : Math.tan(x * angle)),
      asin: (x) => Math.asin(x) / angle,
      acos: (x) => Math.acos(x) / angle,
      atan: (x) => Math.atan(x) / angle,
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      abs: Math.abs,
      log: Math.log10,
      ln: Math.log,
      exp: Math.exp,
    };
    const peek = () => tokens[i],
      take = () => tokens[i++];
    function atom() {
      if (++depth > 50) throw Error("Expression too deeply nested.");
      let t = take(),
        f;
      if (t === "(") {
        f = add();
        if (take() !== ")") throw Error("Missing closing parenthesis.");
      } else if (t === "pi") f = () => Math.PI;
      else if (t === "e") f = () => Math.E;
      else if (Object.prototype.hasOwnProperty.call(funcs, t)) {
        if (take() !== "(") throw Error("Use parentheses after functions.");
        const a = add();
        if (take() !== ")") throw Error("Missing closing parenthesis.");
        f = () => funcs[t](a());
      } else if (t && /^\d*\.?\d+(?:e[+-]?\d+)?$/.test(t)) {
        const n = Number(t);
        f = () => n;
      } else throw Error("Unexpected symbol: " + (t || "end"));
      depth--;
      return f;
    }
    function pow() {
      let a = atom();
      if (peek() === "^") {
        take();
        const b = unary();
        return () => a() ** b();
      }
      return a;
    }
    function unary() {
      if (peek() === "-") {
        take();
        let f = unary();
        return () => -f();
      }
      if (peek() === "+") {
        take();
        return unary();
      }
      return pow();
    }
    function mul() {
      let a = unary();
      while (
        peek() === "*" ||
        peek() === "/" ||
        peek() === "%" ||
        peek() === "(" ||
        /^[a-z]/.test(peek() || "")
      ) {
        let op = peek();
        if (["*", "/", "%"].includes(op)) take();
        else op = "*";
        const b = unary(),
          left = a;
        a = () => (op === "*" ? left() * b() : op === "/" ? left() / b() : left() % b());
      }
      return a;
    }
    function add() {
      let a = mul();
      while (peek() === "+" || peek() === "-") {
        const op = take(),
          b = mul(),
          left = a;
        a = () => (op === "+" ? left() + b() : left() - b());
      }
      return a;
    }
    const f = add();
    if (i !== tokens.length) throw Error("Unexpected symbol: " + peek());
    return f;
  }
  function fmt(n) {
    return Number.isFinite(n) ? String(Number(n.toPrecision(12))) : "Undefined";
  }

  const $ = (id) => document.getElementById(id);
  const panel = document.createElement("section");
  panel.id = "mathside-toolbox-panel";
  panel.className = "ms-tb";
  panel.setAttribute("aria-label", "Scientific calculator");
  panel.hidden = true;
  panel.innerHTML = `<div class="ms-tb-head"><strong>Scientific Calculator</strong>
  <button type="button" data-close-tool aria-label="Close calculator">×</button></div>
  <div class="ms-tb-row"><button type="button" data-angle aria-pressed="true">DEG</button><button type="button" data-clear>Clear</button></div>
  <label>Expression<input data-expr autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. sqrt(144)+9"></label>
  <output class="ms-tb-output" data-result aria-live="polite">0</output>
  <div class="ms-tb-grid"></div>
  <p class="ms-tb-note">Use parentheses for functions and ^ for powers. Enter your answer separately.</p>
  <div data-history class="ms-tb-note"></div>`;
  const q = (s) => panel.querySelector(s);
  let deg = true,
    history = [];
  const exp = q("[data-expr]"),
    result = q("[data-result]");
  function calc() {
    try {
      if (/\b[xy]\b/i.test(exp.value)) throw Error("Use numeric expressions in this calculator.");
      const val = compile(exp.value, deg)();
      result.textContent = fmt(val);
      if (Number.isFinite(val)) {
        history.unshift(exp.value + " = " + fmt(val));
        history = history.slice(0, 3);
        q("[data-history]").textContent = history.join(" · ");
      }
    } catch (e) {
      result.textContent = e.message;
    }
  }
  const keys = [
    "sin(",
    "cos(",
    "tan(",
    "log(",
    "ln(",
    "asin(",
    "acos(",
    "atan(",
    "sqrt(",
    "^",
    "7",
    "8",
    "9",
    "/",
    "(",
    "4",
    "5",
    "6",
    "*",
    ")",
    "1",
    "2",
    "3",
    "-",
    "⌫",
    "0",
    ".",
    "pi",
    "+",
    "=",
  ];
  for (const key of keys) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = key === "sqrt(" ? "√" : key === "pi" ? "π" : key === "*" ? "×" : key === "/" ? "÷" : key;
    b.onclick = () => {
      if (key === "=") calc();
      else if (key === "⌫") exp.value = exp.value.slice(0, -1);
      else exp.value += key;
    };
    if (key === "=") b.className = "ms-accent";
    q(".ms-tb-grid").append(b);
  }
  exp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      calc();
    }
  });
  q("[data-angle]").onclick = () => {
    deg = !deg;
    q("[data-angle]").textContent = deg ? "DEG" : "RAD";
    q("[data-angle]").setAttribute("aria-pressed", String(deg));
  };
  q("[data-clear]").onclick = () => {
    exp.value = "";
    result.textContent = "0";
    history = [];
    q("[data-history]").textContent = "";
  };

  const standalone = $("scientificCalculator");
  if (standalone) {
    standalone.replaceChildren(panel);
    panel.hidden = false;
    return;
  }

  const student = $("studentApp"),
    keyboard = $("mathKeyboardModal");
  const keyboardTool = $("mathKeyboardToolboxBtn");
  const practice = document.createElement("dialog");
  practice.className = "ms-tb-dialog";
  practice.setAttribute("aria-label", "Scientific calculator");
  document.body.append(practice);
  let owner = null,
    lastLaunch = null,
    revealAnimation = null,
    closing = false;
  const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  function stopReveal() {
    if (revealAnimation) {
      revealAnimation.onfinish = null;
      revealAnimation.cancel();
      revealAnimation = null;
    }
    closing = false;
    panel.style.pointerEvents = "";
  }
  function markExpanded(button, value) {
    if (button?.id === "mathKeyboardToolboxBtn") {
      button.setAttribute("aria-expanded", String(value));
      button.setAttribute("aria-label", value ? "Close calculator" : "Open scientific calculator");
      button.title = value ? "Close calculator" : "Open scientific calculator";
    }
  }
  function positionKeyboardPopup(button) {
    const r = button.getBoundingClientRect(),
      w = Math.min(408, innerWidth - 20),
      left = Math.max(10, Math.min(innerWidth - w - 10, r.right - w)),
      below = innerHeight - r.bottom - 16,
      above = r.top - 16,
      useAbove = below < 250 && above > below;
    const height = Math.max(100, Math.min(670, useAbove ? above : below));
    panel.style.width = w + "px";
    panel.style.maxHeight = height + "px";
    panel.style.left = left + "px";
    panel.style.right = "auto";
    panel.style.top = useAbove ? "auto" : r.bottom + 8 + "px";
    panel.style.bottom = useAbove ? innerHeight - r.top + 8 + "px" : "auto";
    const x = Math.max(0, Math.min(w, r.left + r.width / 2 - left));
    panel.style.transformOrigin = x + "px " + (useAbove ? "100%" : "0%");
    const l = Math.max(0, x - 22),
      rr = Math.max(0, w - x - 22);
    return {
      start:
        "inset(" +
        (useAbove ? "calc(100% - 42px)" : "0px") +
        " " +
        rr +
        "px " +
        (useAbove ? "0px" : "calc(100% - 42px)") +
        " " +
        l +
        "px round 26px)",
      full: "inset(0px 0px 0px 0px round 18px)",
    };
  }
  function close(animate = false) {
    const host = owner,
      launch = lastLaunch;
    stopReveal();
    markExpanded(launch, false);
    function finish() {
      host?.classList.remove("ms-calculator-open");
      panel.hidden = true;
      owner = null;
      closing = false;
      panel.style.pointerEvents = "";
      if (practice.open) practice.close();
      if (launch?.isConnected && host?.open) launch.focus({ preventScroll: true });
    }
    if (
      animate === true &&
      host?.id === "mathKeyboardModal" &&
      host.open &&
      panel.animate &&
      !reduceMotion()
    ) {
      const c = positionKeyboardPopup(launch);
      closing = true;
      panel.style.pointerEvents = "none";
      const a = panel.animate(
        [
          { clipPath: c.full, opacity: 1, transform: "scale(1)" },
          { clipPath: c.start, opacity: 0, transform: "scale(.88)", borderRadius: "30px" },
        ],
        { duration: 210, easing: "cubic-bezier(.55,.05,.9,.55)", fill: "forwards" },
      );
      revealAnimation = a;
      a.onfinish = () => {
        if (revealAnimation !== a) return;
        finish();
        stopReveal();
      };
      launch.focus({ preventScroll: true });
    } else finish();
  }

  function toggle(host, launch) {
    if (owner === host && !closing) return close(true);
    if (owner && owner !== host) close();
    stopReveal();
    owner = host;
    lastLaunch = launch;
    host.append(panel);
    panel.removeAttribute("style");
    panel.hidden = false;
    panel.scrollTop = 0;
    const keyboardHost = host === keyboard;
    if (keyboardHost) host.classList.add("ms-calculator-open");
    if (keyboardHost) {
      markExpanded(launch, true);
      const c = positionKeyboardPopup(launch);
      if (panel.animate && !reduceMotion()) {
        const a = panel.animate(
          [
            { clipPath: c.start, opacity: 0, transform: "scale(.72)", borderRadius: "32px", offset: 0 },
            {
              clipPath: c.full,
              opacity: 1,
              transform: "scale(1.025,.985)",
              borderRadius: "21px",
              offset: 0.72,
            },
            { clipPath: c.full, opacity: 1, transform: "scale(1)", borderRadius: "18px", offset: 1 },
          ],
          { duration: 390, easing: "cubic-bezier(.17,.78,.27,1)", fill: "both" },
        );
        revealAnimation = a;
        a.onfinish = () => {
          if (revealAnimation === a) stopReveal();
        };
      }
    } else q("[data-close-tool]").focus({ preventScroll: true });
  }
  q("[data-close-tool]").onclick = () => close(true);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  window.addEventListener("resize", () => {
    if (owner === keyboard && !closing) positionKeyboardPopup(keyboardTool);
  });
  keyboardTool.addEventListener("click", () => toggle(keyboard, keyboardTool));
  keyboard.addEventListener(
    "cancel",
    (event) => {
      if (owner !== keyboard) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    },
    true,
  );

  // A native modal dialog occupies the top layer. Mount the calculator in the
  // currently active dialog so it remains interactive without closing the task.
  for (const host of [keyboard, $("answerModal"), $("performanceSubmitModal"), practice]) {
    const sync = () => {
      if (!host.hasAttribute("open")) {
        if (owner === host) close();
        return;
      }
      if (host.id !== "answerModal") return;
      for (const key of host.querySelectorAll("#answerQuestions [data-math-keyboard]")) {
        if (key.closest(".ms-answer-tools")) continue;
        const actions = document.createElement("div");
        actions.className = "ms-answer-tools";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "math-keyboard-btn";
        button.dataset.scientific = "";
        button.textContent = "Calculator";
        key.before(actions);
        actions.append(key, button);
      }
    };
    new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ["open"] });
    host.addEventListener("click", (event) => {
      const launch = event.target.closest("[data-scientific]");
      if (launch) toggle(host, launch);
    });
    sync();
  }
  const home = student.querySelector("[data-ms-practice]");
  home.addEventListener("click", (event) => {
    if (!practice.showModal) return;
    event.preventDefault();
    practice.showModal();
    toggle(practice, home);
  });
  new MutationObserver(() => {
    if (!student.hidden) return;
    if (owner) close();
    q("[data-clear]").click();
    if (!deg) q("[data-angle]").click();
  }).observe(student, { attributes: true, attributeFilter: ["hidden"] });
})();
