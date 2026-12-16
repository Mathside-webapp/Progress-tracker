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
    user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2z",
    mail: "M2 5h20v14H2zM2 6l10 8 10-8",
    group: "M2 9l10-6 10 6-10 6zM6 12v5q6 5 12 0v-5M22 9v7",
    edit: "M4 16 17 3l4 4-13 13-5 1zM14 6l4 4",
    class: "M3 21V9l9-6 9 6v12zM9 21v-7h6v7M12 9v1",
    upload: "M6 17a5 5 0 0 1-1-10 7 7 0 0 1 13 1 5 5 0 0 1 0 10M12 22V11m-4 4 4-4 4 4",
    play: "M6 3v18l14-9z",
  };
  function icon(key) {
    return `<svg class="sp-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  }
  const artwork = {
    send: '<path d="M31 33 94 11 76 67 59 49 49 61l-1-19z" fill="#ff8615" stroke="#de6305"/><path d="M48 42 88 17 55 48l-6 11z" fill="white" stroke="none"/><path d="M15 42h15m-9 8h16" stroke="#ffc36c"/>',
    exit: '<path d="M42 68V10h37v57H42" fill="white" stroke="#bd5612" stroke-width="4"/><path d="M40 7l23 5v58l-23-5z" fill="#ff9d36" stroke="#ef7510"/><circle cx="57" cy="42" r="2" fill="#fff" stroke="none"/><path d="M68 39h24m-8-9 9 9-9 9" fill="none" stroke="#d96009" stroke-width="5"/>',
    offline:
      '<path d="M24 24q36-34 72 0M34 36q26-24 52 0M46 48q14-13 28 0" fill="none" stroke="#eb7653" stroke-width="7"/><circle cx="60" cy="59" r="4" fill="#dc6443" stroke="none"/><circle cx="84" cy="51" r="14" stroke="#de6046" fill="#fff7ef" stroke-width="4"/><path d="M74 61l20-20" stroke="#de6046" stroke-width="4"/>',
    success:
      '<circle cx="60" cy="39" r="29" fill="#75b738" stroke="#74a935"/><path d="M45 39l10 10 20-21" stroke="white" stroke-width="7" fill="none"/><path fill="#f7a81c" stroke="none" d="M16 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3zm83 28 3 7 7 3-7 3-3 7-3-7-7-3 7-3zM96 9l2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>',
    error:
      '<circle cx="60" cy="39" r="28" fill="#e85e43" stroke="#d64431"/><path d="M60 24v17m0 10v1" stroke="#fff" stroke-width="6"/>',
  };
  const clipboard =
    '<rect x="34" y="14" width="46" height="54" rx="5" fill="white" stroke="#ed7e1a" stroke-width="4"/><path d="M45 13h7a5 5 0 0 1 10 0h7v7H45z" fill="#ffb449" stroke="#f28821"/><path d="M44 31l2 2 4-5m6 3h14M44 42l2 2 4-5m6 3h10M44 53l2 2 4-5m6 3h8" stroke="#f2932b" fill="none"/>';
  artwork.missing =
    clipboard +
    '<circle cx="80" cy="54" r="15" fill="#ef6646" stroke="white"/><path d="M80 46v9m0 6v.2" stroke="white" stroke-width="4"/>';
  artwork.loading =
    clipboard +
    '<circle class="sp-ring" cx="79" cy="50" r="18" fill="#fffcf8" stroke="#f88812" stroke-width="5" stroke-dasharray="86 28"/>';
  function art(name) {
    return `<svg aria-hidden="true" class="sp-art" viewBox="0 0 120 78" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
<path d="M12 60a8 8 0 0 1 1-16 13 13 0 0 1 17-13 18 18 0 0 1 30-6 20 20 0 0 1 35 9 11 11 0 0 1 14 11 8 8 0 0 1 0 15z" fill="currentColor"/>${artwork[name] || ""}</svg>`;
  }
  function button(action, label, symbol, style = "primary") {
    return `<button type="button" data-sp="${action}" class="sp-${style}">${symbol ? icon(symbol) : ""}${esc(label)}</button>`;
  }
  function popup(kind, title, description, buttons, body = "", stack = false) {
    const d = document.createElement("dialog");
    d.className = "sp-window sp-" + kind;
    d.setAttribute("closedby", "none");
    d.setAttribute("aria-label", title);
    d.innerHTML = `<button type="button" class="sp-close" data-sp="close" aria-label="Close">${icon("x")}</button>
 <div class="sp-main">${art(kind)}<h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}${body}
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
    d.querySelector("h2").insertAdjacentHTML("beforebegin", icon("upload"));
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
  const avatar = `<svg class="sp-avatar" viewBox="0 0 100 100" aria-hidden="true">
 <circle cx="50" cy="50" r="50" fill="#ffe5ce"/>
 <path d="M13 84q6-16 37-16t37 16Q50 116 13 84" fill="currentColor"/>
 <path d="M42 59v13q8 10 16 0V59" fill="#df9061"/>
 <path d="M27 37Q21 13 49 13t24 26v14H27z" fill="#392735"/>
 <path d="M29 40q-10-5-7 7 2 6 8 5 3 16 20 16t20-16q6 1 8-5 3-12-7-7L67 24H32z" fill="#f3b080"/>
 <path d="M27 46Q11 29 30 19q4-13 22-8 17-5 23 12 7 12-3 23L61 27Q45 40 30 33z" fill="#392735"/>
 <g fill="none" stroke="#442933" stroke-linecap="round" stroke-width="2.6"><path d="M36 39q3-3 7-1m14 0q4-2 7 1M39 45v2m22-2v2M44 55q6 5 12 0"/></g>
 <path d="M37 70q13 19 26 0" stroke="white" stroke-width="3" fill="none"/></svg>`;
  async function profile() {
    if (!student() || document.querySelector(".sp-profile")) return;
    const user = state.profile,
      section = studentClassForDashboard(),
      grade = section?.grade_level || user.grade_level;
    const label = [grade ? "Grade " + grade : "", section?.name].filter(Boolean).join(" – ") || "Student";
    const key = "mathside-avatar-" + state.user.id;
    const colors = ["#456eb7", "#2a8861", "#9956b9", "#d76219"];
    let shade = 0;
    try {
      shade = Number(localStorage.getItem(key)) || 0;
    } catch {}
    const row = (symbol, key, val, id = "") =>
      `<div>${icon(symbol)}<dt>${key}</dt><dd ${id ? 'id="' + id + '"' : ""}>${esc(val || "Not available")}</dd></div>`;
    const view = popup(
      "profile",
      user.display_name || "Student",
      "",
      button("close", "Close", null, "secondary"),
      `<div class="sp-class">${esc(label)}</div><dl>
 ${row("user", "Student ID", user.student_number || user.student_id || user.id)}
 ${row("group", "Class teacher", section?.teacher_name, "spTeacher")}
 ${row("class", "Section", section?.name)}
 ${row("mail", "Account", user.username)}</dl>`,
    );
    const head = view.d.querySelector("h2");
    head.insertAdjacentHTML(
      "beforebegin",
      `<button class="sp-face" type="button" title="Change avatar color on this device" aria-label="Change avatar color on this device">${avatar}${icon("edit")}</button>`,
    );
    const face = view.d.querySelector(".sp-face");
    face.style.color = colors[shade] || colors[0];
    face.onclick = () => {
      shade = (shade + 1) % colors.length;
      face.style.color = colors[shade];
      try {
        localStorage.setItem(key, shade);
      } catch {}
    };
    if (section?.teacher_id && !section.teacher_name && db) {
      try {
        const { data } = await db
          .from("mathside_profiles")
          .select("display_name")
          .eq("id", section.teacher_id)
          .maybeSingle();
        if (data?.display_name) view.d.querySelector("#spTeacher").textContent = data.display_name;
      } catch {}
    }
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
    success,
    missing,
    recorded,
    pendingRecord,
    rejected,
    failure,
    offline,
    message,
    profile,
    decorateLoading,
    panelLoading,
    draftStatus,
    saveLocal: () => saveLocal(current),
  };
})();
