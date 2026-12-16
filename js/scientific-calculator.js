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

  // Only the two student response dialogs can host the calculator.
  window.createAnswerCalculator = (host, copy) => {
    let degrees = true,
      last = null,
      valid = false;
    host.innerHTML = `<div class="aw-display"><button type="button" data-angle title="Switch angle unit">DEG</button>
       <input aria-label="Calculator expression" data-expr inputmode="none" spellcheck="false" autocomplete="off">
       <output data-result aria-live="polite">0</output></div>
       <div class="aw-buttons aw-calc-keys"></div>
       <button type="button" data-copy disabled>Copy result to answer</button>`;
    const input = host.querySelector("input"),
      out = host.querySelector("output"),
      toggle = host.querySelector("[data-angle]"),
      send = host.querySelector("[data-copy]");
    const grid = host.querySelector(".aw-buttons");
    const rows = [
      "sin",
      "cos",
      "tan",
      "log",
      "ln",
      "√",
      "x²",
      "xʸ",
      "π",
      "AC",
      "7",
      "8",
      "9",
      "(",
      ")",
      "4",
      "5",
      "6",
      "×",
      "÷",
      "1",
      "2",
      "3",
      "+",
      "−",
      "0",
      ".",
      "Ans",
      "⌫",
      "=",
    ];
    function calculate(final = false) {
      valid = false;
      send.disabled = true;
      try {
        const value = compile(
          input.value.replace(/√(?=\d+(?:\.\d+)?)/g, "sqrt").replace(/sqrt(\d+(?:\.\d+)?)/g, "sqrt($1)"),
          degrees,
        )();
        out.textContent = fmt(value);
        valid = Number.isFinite(value);
        if (valid && final) last = fmt(value);
        send.disabled = !valid;
      } catch (e) {
        out.textContent = final ? e.message : input.value ? "…" : "0";
      }
    }
    function press(k) {
      if (k === "=") {
        calculate(true);
        return;
      }
      if (k === "AC") input.value = "";
      else if (k === "⌫") input.value = input.value.slice(0, -1);
      else {
        const v =
          k === "Ans"
            ? last === null
              ? "0"
              : "(" + last + ")"
            : k === "x²"
              ? "²"
              : k === "xʸ"
                ? "^"
                : k === "√"
                  ? "√("
                  : ["sin", "cos", "tan", "log", "ln"].includes(k)
                    ? k + "("
                    : k;
        const start = input.selectionStart ?? input.value.length,
          end = input.selectionEnd ?? start;
        input.setRangeText(v, start, end, "end");
      }
      input.scrollLeft = input.scrollWidth;
      calculate();
    }
    for (const k of rows) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = k;
      if (k === "=") b.className = "aw-primary";
      if (k === "AC") b.className = "aw-ac";
      b.addEventListener("click", () => press(k));
      grid.append(b);
    }
    input.addEventListener("input", () => calculate());
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        calculate(true);
      }
    });
    toggle.onclick = () => {
      degrees = !degrees;
      toggle.textContent = degrees ? "DEG" : "RAD";
      calculate();
    };
    send.onclick = () => {
      if (valid) copy(out.textContent);
    };
    return {
      reset() {
        degrees = true;
        last = null;
        toggle.textContent = "DEG";
        press("AC");
      },
      setTarget(available, replace) {
        send.hidden = !available;
        send.textContent = replace ? "Replace answer with result" : "Copy result to answer";
      },
    };
  };
})();
