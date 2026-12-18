/* Student-only dialog and draft lifecycle. All text supplied by users is escaped. */
(() => {
  "use strict";
  const by = (id) => document.getElementById(id),
    activity = by("answerModal"),
    performance = by("performanceSubmitModal");
  const student = () => state.profile?.role === "student";
  const bucket = "mathside-submission-proofs";
  const paths = {
    x: "M6 6l12 12M18 6 6 18",
    check: "M4 12l5 5L20 6",
    back: "M8 4 2 10l6 6M2 10h12a7 7 0 0 1 7 7v2",
    save: "M4 3h12l5 5v13H3V3zM8 3v6h8V3M7 21v-8h10v8",
    retry: "M21 11a9 9 0 1 0-2 7M21 4v7h-7",
    search: "M17 17l5 5M19 10a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
    play: "M6 3v18l14-9z",
  };
  function icon(key) {
    return `<svg class="sp-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  }
  // The large illustrations and the small status badges use separate view boxes.
  // Keep paint IDs unique when a status dialog appears above another popup.
  let artId = 0;
  function art(name, compact = false) {
    const id = 'ms-popup-' + (++artId) + '-';
    const paint = key => 'url(#' + id + key + ')';
    const gradient = (key, first, middle, last) =>
      `<linearGradient id="${id+key}" x1="0" y1="0" x2=".35" y2="1">
        <stop stop-color="${first}"/><stop offset=".58" stop-color="${middle}"/><stop offset="1" stop-color="${last}"/>
      </linearGradient>`;
    const defs = gradient('amber','#ffcc66','#ff9426','#ed5d06')
      + gradient('gold','#ffe794','#ffba36','#ff8b0a')
      + gradient('red','#ff9476','#f8593e','#d53224')
      + gradient('green','#a9df58','#79bd36','#42931f')
      + gradient('paper','#ffffff','#fffdf8','#ffeed4')
      + gradient('sky','#fff5df','#ffe8cc','#ffdebb');
    const burst = (x,y,size,color='#ffae18') =>
      `<path transform="translate(${x} ${y}) scale(${size})" fill="${color}" d="M0-9 Q1-1 8 0 Q1 1 0 9 Q-1 1-8 0 Q-1-1 0-9Z"/>`;
    const badge = (x,y,r,good) => `<g transform="translate(${x} ${y}) scale(${r/40})">
      <circle cy="2" r="40" fill="${good?'#397815':'#ca3521'}"/>
      <circle r="40" fill="${paint(good?'green':'red')}"/>
      <path d="M-30-21A36 36 0 0 1 18-31" fill="none" stroke="white" opacity=".52" stroke-width="3"/>
      <path d="${good?'M-19 0l13 13 25-27':'M0-19V4m0 14v.1'}" fill="none" stroke="white" stroke-width="10"/>
    </g>`;
    const clipboard = `<g transform="rotate(-5 92 58)">
      <rect x="56" y="16" width="70" height="90" rx="10" fill="#c35209"/>
      <rect x="56" y="13" width="70" height="90" rx="10" fill="${paint('amber')}"/>
      <rect x="62" y="21" width="58" height="77" rx="5" fill="#f0be84"/>
      <rect x="62" y="19" width="58" height="76" rx="5" fill="${paint('paper')}"/>
      <path d="M72 25v-9q0-4 4-4h7a8 8 0 0 1 16 0h7q4 0 4 4v9Z" fill="${paint('gold')}" stroke="#de720e" stroke-width="2.5"/>
      <circle cx="91" cy="12" r="3.1" fill="#fff8e7"/>
      <path d="M77 19h27" stroke="white" stroke-width="2" opacity=".58"/>
      <path d="M71 39l4 4 8-9m-12 23 4 4 8-9m-12 23 4 4 8-9" fill="none" stroke="#ec720e" stroke-width="4.5"/>
      <path d="M91 39h20m-20 18h15m-15 18h9" stroke="#f8b455" stroke-width="5"/>
    </g>`;
    const illustrations = {
      send: `<path d="M13 90q6-24 27-13c17 9-3 22-7 9s11-21 30-21" stroke="#f5a454" stroke-width="2.5" stroke-dasharray="4 6" fill="none"/>
        <path d="M43 48 148 11q5-2 4 4l-31 85q-1 5-6 2L86 80 68 95l-2-32-24-10q-5-3 1-5Z" fill="#c95509"/>
        <path d="M42 46 147 9q6-2 4 5l-34 83-32-24L68 91l-1-31-25-10q-4-2 0-4Z" fill="${paint('gold')}"/>
        <path d="m67 60 74-43-58 54-15 20Z" fill="#fffaf1"/>
        <path d="m83 71 58-54-24 80Z" fill="${paint('amber')}"/>
        <path d="m68 91 15-20 5 10Z" fill="#df6106"/>
        <path d="m54 45 78-28" stroke="#fff3c4" stroke-width="3"/>${burst(32,33,.82)}${burst(151,68,.72)}`,
      exit: `<rect x="60" y="11" width="69" height="88" rx="5" fill="#be5106"/>
        <rect x="66" y="17" width="57" height="76" rx="1" fill="${paint('paper')}"/>
        <path d="M58 9 98 21v87L58 98Z" fill="${paint('amber')}" stroke="#ce5606" stroke-width="3.5"/>
        <path d="m63 15 30 9v77" fill="none" stroke="#ffe4a7" stroke-width="2.6"/>
        <circle cx="87" cy="63" r="5" fill="#c45906"/><circle cx="87" cy="61" r="4.6" fill="#ffec9a"/>
        <path d="M110 57h44m-15-16 16 16-16 16" stroke="#fff9e9" stroke-width="15" fill="none"/>
        <path d="M110 57h44m-15-16 16 16-16 16" stroke="#f07509" stroke-width="9" fill="none"/>
        ${burst(43,40,1)}${burst(147,26,.6)}`,
      missing: clipboard+`<circle cx="126" cy="81" r="29" fill="white"/>`+badge(126,80,25,false)+burst(39,50,.85)+burst(151,33,.69),
      loading: clipboard+`<circle cx="126" cy="78" r="26" fill="white" stroke="#ffe0bb" stroke-width="9"/>
        <circle class="sp-ring" cx="126" cy="78" r="26" fill="none" stroke="#f57b0e" stroke-width="9" stroke-dasharray="113 51"/>`+burst(40,48,1)+burst(151,38,.7),
      offline: `<g fill="none" stroke="${paint('red')}" stroke-width="12">
        <path d="M37 37Q96-13 155 37M53 56Q96 20 139 56M70 75Q96 53 122 75"/></g>
        <circle cx="96" cy="91" r="8" fill="#e45035"/>
        <circle cx="133" cy="81" r="27" fill="#fff9f4"/>
        <g fill="none" stroke="#e45239" stroke-width="7"><circle cx="133" cy="81" r="20"/><path d="m119 95 28-28"/></g>`,
      success: badge(96,56,44,true)+burst(35,33,1.2)+burst(145,18,.64)+burst(157,70,1.2)+burst(48,88,.65)+
        '<path d="m46 60-8-4m103 39 5 5m11-54 8-4M58 16l-3-6" stroke="#f39a0b" stroke-width="4"/>',
      error: badge(96,56,43,false),
      upload: `<path d="M63 82a22 22 0 0 1-1-44 34 34 0 0 1 66 0 22 22 0 0 1 0 44Z" stroke="#dc6205" stroke-width="5" fill="${paint('gold')}"/>
        <path d="M96 100V45m-19 18 19-19 19 19" fill="none" stroke="white" stroke-width="20"/>
        <path d="M96 100V45m-19 18 19-19 19 19" fill="none" stroke="#e66904" stroke-width="11"/>
        ${burst(31,33,1)}${burst(156,21,.77)}`
    };
    const clouds = name==='offline'?'#ffe1d7':paint('sky');
    const backdrop = `<path d="M16 90a12 12 0 0 1 1-24 17 17 0 0 1 25-15 26 26 0 0 1 42-12 34 34 0 0 1 57 11 18 18 0 0 1 32 16 12 12 0 0 1 0 24Z" fill="${clouds}"/>
      <ellipse cx="96" cy="106" rx="46" ry="5" fill="#c75c06" opacity=".09"/>`;
    const scene = compact ? badge(48,47,44,name==='success') : (name==='success'?'':backdrop)+illustrations[name];
    return `<svg class="sp-art" viewBox="${compact?'0 0 96 96':'0 0 192 116'}" preserveAspectRatio="xMidYMid meet"
      aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${scene}</svg>`;
  }
  function button(action, label, symbol, style = "primary") {
    return `<button type="button" data-sp="${action}" class="sp-${style}">${symbol ? icon(symbol) : ""}${esc(label)}</button>`;
  }
  function popup(kind, title, description, buttons, body = "", stack = false, compact = false) {
    const d = document.createElement("dialog");
    d.className = "sp-window sp-" + kind;
    d.setAttribute("closedby", "none");
    d.setAttribute("aria-label", title);
    d.innerHTML = `<button type="button" class="sp-close" data-sp="close" aria-label="Close">${icon("x")}</button>
 <div class="sp-main">${art(kind, compact)}<h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}${body}
 <div class="sp-actions ${stack ? "sp-stack" : ""}">${buttons}</div></div>`;
    document.body.append(d);
    let resolve,
      closing = false;
    const result = new Promise((done) => (resolve = done));
    function finish(action) {
      if (closing) return;
      closing = true;
      d.classList.add("sp-out");
      const end = () => {
        d.close();
        d.remove();
        resolve(action);
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) end();
      else setTimeout(end, 135);
    }
    d.addEventListener("cancel", (event) => event.preventDefault());
    d.addEventListener("click", (event) => {
      const b = event.target.closest("[data-sp]");
      if (b && !b.disabled) finish(b.dataset.sp);
    });
    d.showModal();
    return { d, result, finish };
  }
  function message(message, type, title) {
    const good = type === "success",
      error =
        type === "danger" ||
        /fail|could not|couldn’t|unable|invalid|incorrect|error|try again/i.test(message);
    const heading = title || (good ? "Success" : error ? "Something went wrong" : "Please check");
    const safe = /supabase/i.test(message) ? "The service is unavailable. Please try again later." : message;
    const view = popup(
      good ? "success" : error ? "error" : "missing",
      heading,
      safe,
      button("done", good ? "Done" : "Close", good ? "check" : null),
      "", false, good || error,
    );
    if (good || error) view.d.classList.add("sp-alert");
    return view.result;
  }
  function missing(indices = [], photo = false, pt = false) {
    const heading = pt ? "Missing output" : indices.length ? "Incomplete answers" : "Missing solution";
    const details = pt
      ? "Write your output or attach a picture before submitting."
      : [
          indices.length ? "Check the unanswered questions below." : "",
          photo ? "Attach a photo of your solution before submitting." : "",
        ]
          .filter(Boolean)
          .join(" ");
    return popup(
      "missing",
      heading,
      details,
      button("review", "Go back to review", "search") +
        (!photo && !pt && indices.length ? button("anyway", "Submit anyway", null, "quiet") : ""),
      indices.length ? `<div class="sp-numbers">${indices.map((i) => i + 1).join(", ")}</div>` : "",
      true,
    ).result;
  }
  async function confirmSubmit() {
    if (!navigator.onLine) {
      await offline();
      return false;
    }
    return (
      (await popup(
        "send",
        "Submit your work?",
        "You can no longer edit your answers after submitting.",
        button("cancel", "Cancel", null, "muted") + button("submit", "Submit", "check"),
      ).result) === "submit"
    );
  }
  async function confirmNoteDelete(title) {
    const label = String(title || "Untitled note").trim() || "Untitled note";
    const name = label.length > 90 ? label.slice(0, 90) + "…" : label;
    const view = popup(
      "missing",
      "Delete this note?",
      "“" + name + "” will be removed from your notebook. This cannot be undone.",
      button("cancel", "Keep note", null, "muted") + button("delete", "Delete note", "x", "danger"),
    );
    view.d.querySelector('[data-sp="cancel"]')?.focus({preventScroll:true});
    view.d.addEventListener("cancel", () => view.finish("cancel"));
    return (await view.result) === "delete";
  }
  function success(body) {
    return popup("success", "Submitted successfully!", body, button("done", "Done", "check")).result;
  }

  // Files are kept in IndexedDB, scoped to the account, assignment and attempt.
  // A completed write transaction is the only source of a local saved indicator.
  let storePromise;
  function draftStore() {
    if (!storePromise)
      storePromise = new Promise((resolve, reject) => {
        const req = indexedDB.open("mathside-student-work", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("drafts");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error("Storage unavailable"));
      });
    return storePromise;
  }
  async function local(session, method, value) {
    const database = await draftStore();
    return new Promise((resolve, reject) => {
      const tx = database.transaction("drafts", method === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("drafts");
      const req = method === "put" ? store.put(value, session.key) : store[method](session.key);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  }
  let current = null;
  const fields = ["awText", "performanceClassVideoUrl", "performanceClassProjectUrl"];
  const ratings = () => Array.from(performance.querySelectorAll("[data-participation-member]"));
  function snapshot(s) {
    return {
      time: Date.now(),
      files: [...s.input.files],
      answers: s.pt ? [] : MathsideV10.collectDraftAnswers(s.task),
      values: s.pt ? fields.map((id) => by(id).value) : [],
      ratings: s.pt
        ? Object.fromEntries(ratings().map((el) => [el.dataset.participationMember, el.value]))
        : {},
    };
  }
  async function saveLocal(s) {
    if (!s || s !== current || s.recorded) return false;
    await s.localReady;
    if (s !== current || s.recorded) return false;
    clearTimeout(s.timer);
    try {
      await local(s, "put", snapshot(s));
      return true;
    } catch {
      return false;
    }
  }
  function changed() {
    const s = current;
    if (!s || s.recorded) return;
    s.modified = true;
    const status = by(s.pt ? "ptDraftStatus" : "studentDraftStatus");
    status.className = "";
    status.textContent = "";
    clearTimeout(s.timer);
    s.timer = setTimeout(async () => {
      const ok = await saveLocal(s);
      if (current === s && s.pt)
        draftStatus(
          ok ? "Draft saved on this device." : "Could not save on this device. Keep this task open.",
          ok,
        );
    }, 600);
  }
  function draftStatus(text, ok) {
    if (!current) return;
    const el = by(current.pt ? "ptDraftStatus" : "studentDraftStatus");
    el.className = "sp-draft " + (ok ? "is-saved" : "is-error");
    el.innerHTML =
      icon(ok ? "check" : "save") +
      "<span>" +
      esc(text) +
      '</span><button type="button" aria-label="Dismiss draft status">' +
      icon("x") +
      "</button>";
    el.querySelector("button").onclick = () => {
      el.textContent = "";
      el.className = "";
    };
  }
  function begin(task, pt) {
    const d = pt ? performance : activity;
    const attempt =
      submissionFor(task.id)?.submitted_at || studentClearedSubmission(task.id)?.cleared_at || "first";
    if (pt && (by("performanceSubmitForm").hidden || d.querySelector("button[type=submit]").disabled)) return;
    const s = (current = {
      d,
      pt,
      task,
      key: [state.user.id, task.id, attempt],
      input: d.querySelector(".aw-input-file"),
      staged: new Map(),
      modified: false,
    });
    const status = by(pt ? "ptDraftStatus" : "studentDraftStatus");
    status.className = "";
    status.textContent = "";
    s.localReady = (async () => {
      const draft = await local(s, "get").catch(() => null);
      if (current !== s || !d.open) return;
      if (draft && !s.modified) {
        if (pt) {
          fields.forEach((id, i) => (by(id).value = draft.values[i] || ""));
          by("awLength").textContent = by("awText").value.length + " / 500";
          ratings().forEach((el) => {
            const v = draft.ratings[el.dataset.participationMember];
            if (v) el.value = v;
          });
        } else MathsideV10.applyDraftAnswers(task, draft.answers);
        if (draft.files.length) MathsideAnswers.setFiles(d, draft.files);
        draftStatus("Draft restored on this device.", true);
      }
      return draft?.time || 0;
    })();
    s.ready = s.localReady
      .then(async (time) => {
        if (current !== s || !d.open) return;
        if (!navigator.onLine) {
          offline();
          return;
        }
        if (!pt) await MathsideV10.prepareAnswerDraft(task, time || 0);
      })
      .catch(() => {
        if (current === s) draftStatus("Could not load the online draft.", false);
      });
    return s.ready;
  }
  async function exit(d) {
    const s = current;
    if (!s || s.d !== d || s.recorded) {
      d.close();
      return;
    }
    MathsideAnswers.hideTools();
    const choice = await popup(
      "exit",
      s.pt ? "Leave this performance task?" : "Leave this activity?",
      "Save your progress as a draft to continue later on this device.",
      button("stay", "Continue answering", "play") + button("save", "Save draft & exit", "save", "secondary"),
      "",
      true,
    ).result;
    if (choice !== "save" || s !== current) return;
    await withLoading("Saving your draft…", "Keeping your work on this device.", async () => {
      await s.localReady;
      if (await saveLocal(s)) {
        if (!s.pt && navigator.onLine) MathsideV10.flushDraft().catch(() => {});
        d.close();
      } else {
        const action = await popup(
          "error",
          "Could not save draft",
          "Storage on this device is unavailable. Leaving now may lose unsaved changes.",
          button("stay", "Keep answering", "play") + button("leave", "Leave without saving", null, "quiet"),
          "",
          true,
        ).result;
        if (action === "leave" && current === s) d.close();
      }
    });
  }
  async function recorded() {
    const s = current;
    if (!s) return;
    s.recorded = true;
    clearTimeout(s.timer);
    s.staged.clear();
    await local(s, "delete").catch(() => {});
  }
  for (const d of [activity, performance]) {
    d.addEventListener("input", (e) => {
      if (e.target.closest("form") && !e.target.matches("[type=file]") && current?.d === d) changed();
    });
    d.addEventListener("close", () => {
      const s = current;
      if (s?.d !== d) return;
      clearTimeout(s.timer);
      current = null;
      if (!s.recorded && !s.uncertain) discard([...s.staged.values()]);
    });
  }
  window.addEventListener("pagehide", () => {
    if (current?.modified) saveLocal(current);
  });

  // Use the signed-in student's session and the same storage bucket and policies
  // as normal submissions. XMLHttpRequest exposes real upload byte counts.
  async function discard(paths) {
    if (!paths.length || !db) return;
    try {
      await db.storage.from(bucket).remove(paths);
    } catch {}
  }
  function transfer(file, path, token, signal, update) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const aborted = () => reject(new DOMException("Upload cancelled", "AbortError"));
      if (signal.aborted) return aborted();
      xhr.open("POST", config.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + bucket + "/" + path);
      xhr.setRequestHeader("apikey", config.SUPABASE_PUBLISHABLE_KEY);
      xhr.setRequestHeader("Authorization", "Bearer " + token);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.timeout = 120000;
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) update(e.loaded / e.total);
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error("Upload failed. Check your photo and try again."));
      xhr.onerror = xhr.ontimeout = () => reject(new Error("Network request failed"));
      xhr.onabort = aborted;
      const cancel = () => xhr.abort();
      signal.addEventListener("abort", cancel, { once: true });
      xhr.onloadend = () => signal.removeEventListener("abort", cancel);
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", file);
      xhr.send(body);
    });
  }
  const cancelled = (e) => e?.name === "AbortError";
  const networkError = (e) =>
    !navigator.onLine || /failed to fetch|network|\bload failed|connection closed/i.test(e?.message || "");
  async function upload(s, file, i, n) {
    const controller = new AbortController();
    const popupView = popup(
      "upload",
      n > 1
        ? "Uploading photo " + i + " of " + n
        : s.pt
          ? "Uploading your output"
          : "Uploading your solution",
      "",
      button("cancel", "Cancel", "x", "secondary"),
      `
 <img class="sp-preview" alt="Selected attachment">
 <div class="sp-meter"><strong role="status">Processing image…</strong><span></span></div>
 <progress max="100" aria-label="Upload progress"></progress>`,
    );
    const { d, result } = popupView;
    const image = d.querySelector("img"),
      meter = d.querySelector("progress"),
      status = d.querySelector("strong"),
      size = d.querySelector(".sp-meter span");
    const url = URL.createObjectURL(file);
    image.onerror = () => (image.hidden = true);
    image.src = url;
    s.transfer = popupView;
    d.addEventListener(
      "click",
      (event) => {
        if (event.target.closest("button")) controller.abort();
      },
      { capture: true },
    );
    result.then(() => controller.abort());
    const signal = controller.signal;
    let path;
    try {
      const f = await compressImageForUpload(file, {
        maxDimension: 1600,
        targetBytes: 450 * 1024,
        hardLimitBytes: 500 * 1024,
        quality: 0.8,
        minQuality: 0.5,
        minLongEdge: 900,
      });
      size.textContent =
        f.size >= 1048576 ? (f.size / 1048576).toFixed(1) + " MB" : Math.ceil(f.size / 1024) + " KB";
      if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
      if (!navigator.onLine) throw Error("Network request failed");
      const { data, error } = await db.auth.getSession();
      if (error || !data?.session?.access_token || data.session.user.id !== s.key[0])
        throw Error("Sign in again to upload your solution.");
      path =
        s.key[0] +
        "/" +
        s.task.id +
        "/" +
        Date.now() +
        "-" +
        crypto.getRandomValues(new Uint32Array(1))[0] +
        "-" +
        safeFileName(f.name);
      status.textContent = "Uploading…";
      meter.value = 0;
      await transfer(f, path, data.session.access_token, signal, (fraction) => {
        meter.value = Math.floor(fraction * 100);
        status.textContent = meter.value === 100 ? "Verifying upload…" : "Uploading… " + meter.value + "%";
      });
      if (signal.aborted || current !== s) {
        discard([path]);
        throw new DOMException("Cancelled", "AbortError");
      }
      s.staged.set(file, path);
      meter.value = 100;
      status.textContent = "Uploaded · 100%";
      d.querySelector("h2").textContent = "Upload complete";
      d.querySelector(".sp-actions").innerHTML = button("done", "Done", "check");
      if (i < n) popupView.finish("next");
      await result;
      return path;
    } catch (e) {
      popupView.finish("failed");
      await result;
      throw e;
    } finally {
      URL.revokeObjectURL(url);
      s.transfer = null;
    }
  }
  async function stage(s, files) {
    const pending = files.filter((file) => !s.staged.has(file));
    for (const [i, file] of pending.entries()) {
      if (current !== s) throw new DOMException("Cancelled", "AbortError");
      await upload(s, file, i + 1, pending.length);
    }
    return files.map((f) => s.staged.get(f));
  }
  async function attachments(d, added = true) {
    const s = current;
    if (!s || s.d !== d) return;
    const files = [...s.input.files];
    for (const [file, path] of s.staged) {
      if (!files.includes(file)) {
        s.staged.delete(file);
        if (!s.uncertain) discard([path]);
      }
    }
    changed();
    if (!added) return;
    if (files.length > 10 || files.some((f) => !f.type.startsWith("image/") && !isHeicImage(f))) {
      return message(
        "Choose up to 10 image files. Remove any other files before submitting.",
        "danger",
        "Check your attachments",
      );
    }
    if (!navigator.onLine) return offline();
    try {
      await stage(s, files);
    } catch (e) {
      if (cancelled(e)) {
        MathsideAnswers.setFiles(
          d,
          files.filter((file) => s.staged.has(file)),
        );
        changed();
      } else if (networkError(e)) offline();
      else
        message(
          "Your picture is still attached. Try uploading again when you submit.",
          "danger",
          "Unable to upload",
        );
    }
  }
  let disconnected = null;
  async function offline() {
    const s = current;
    if (!s || s.recorded || disconnected) return;
    const ticket = {};
    disconnected = ticket;
    try {
      const saved = await saveLocal(s);
      if (s !== current || s.recorded) return;
      const view = popup(
        "offline",
        "No internet connection",
        saved ? "Your progress has been saved on this device." : "Keep this task open until you reconnect.",
        button("retry", "Retry", "retry"),
        `<div class="sp-state">${icon(saved ? "check" : "save")}<div><strong>${saved ? "Draft saved" : "Draft not saved"}</strong><p>You can retry once you’re back online.</p></div></div>`,
      );
      if (!saved) {
        view.d.querySelector(".sp-state").classList.add("sp-warning");
      }
      if ((await view.result) === "retry" && current === s && !s.recorded) {
        disconnected = null;
        if (!navigator.onLine) return offline();
        if (!s.pt) MathsideV10.flushDraft().catch(() => {});
        if (!s.transfer && s.input.files.length) await attachments(s.d);
      }
    } finally {
      if (disconnected === ticket) disconnected = null;
    }
  }
  window.addEventListener("offline", () => {
    if (current) offline();
  });
  async function submitFiles(files) {
    const s = current;
    if (!s || s.recorded) throw Error("Please reopen the task.");
    if (!navigator.onLine) throw Error("Network request failed");
    await saveLocal(s);
    return stage(s, files);
  }
  function pendingRecord() {
    // A lost response may still have committed on the server. Do not delete
    // any file submitted to the RPC unless the server confirms it was rejected.
    if (current) current.uncertain = true;
  }
  function failure(e) {
    const s = current;
    if (cancelled(e)) return;
    if (networkError(e)) {
      offline();
      return;
    }
    if (s && !s.uncertain) {
      for (const [file, path] of s.staged)
        if (![...s.input.files].includes(file)) {
          s.staged.delete(file);
          discard([path]);
        }
    }
    return message(
      friendlyErrorMessage(e, "Check your connection and try again."),
      "danger",
      "Unable to submit",
    );
  }
  function rejected(error) {
    if (current && !networkError(error)) current.uncertain = false;
  }
  function decorateLoading() {
    const d = by("appLoading");
    if (/supabase/i.test(by("loadingMessage").textContent))
      by("loadingMessage").textContent = "Please wait a moment.";
    if (!d.querySelector(".sp-art"))
      d.querySelector(".loading-card").insertAdjacentHTML("afterbegin", art("loading"));
    d.classList.add("sp-loading");
  }
  function panelLoading(title) {
    if (!student() || loadingDepth || document.querySelector("dialog[open]")) return;
    startLoading(title, "Please wait a moment.");
    requestAnimationFrame(() => requestAnimationFrame(() => stopLoading()));
  }
  window.StudentUI = {
    begin,
    exit,
    attachments,
    submitFiles,
    confirmSubmit,
    confirmNoteDelete,
    success,
    missing,
    recorded,
    pendingRecord,
    rejected,
    failure,
    offline,
    message,
    decorateLoading,
    panelLoading,
    draftStatus,
    saveLocal: () => saveLocal(current),
  };
})();
