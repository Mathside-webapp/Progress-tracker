// Shared teacher and student photo editor. Only the cropped JPEG appears in class lists.
(() => {
  "use strict";
  const by = (id) => document.getElementById(id);
  const bucket = () => db.storage.from("mathside-avatars");
  const pathForSource = (path) => path.replace(/avatar\.jpg$/, "source.jpg");
  const valid = (id, path) => path?.startsWith(id + "/") && /^[\da-f-]+\/[\da-f-]+\/avatar\.jpg$/i.test(path);
  const cache = new Map();
  const initialIcon = by("nbUserIcon").innerHTML;
  let session = 0,
    edit = null;

  async function download(path) {
    const { data, error } = await bucket().download(path);
    if (error || !data) throw error || Error("Missing image");
    return data;
  }
  function forget(path) {
    const entry = cache.get(path);
    if (entry?.url) URL.revokeObjectURL(entry.url);
    cache.delete(path);
  }
  function paint(el, profile) {
    const path = profile?.avatar_path;
    el.dataset.photo = path || "";
    el.dataset.portraitOwner = profile?.id || "";
    el.querySelector("img.mp-image")?.remove();
    if (!valid(profile?.id, path)) return;
    let entry = cache.get(path);
    if (!entry) {
      entry = {};
      cache.set(path, entry);
      entry.ready = download(path)
        .then((blob) => {
          if (cache.get(path) === entry) entry.url = URL.createObjectURL(blob);
        })
        .catch(() => {
          if (cache.get(path) === entry) cache.delete(path);
        });
    }
    function show() {
      if (el.dataset.photo !== path || !entry.url || !el.isConnected || cache.get(path) !== entry) return;
      const image = new Image();
      image.className = "mp-image";
      image.alt = "";
      image.onerror = () => image.remove();
      image.src = entry.url;
      el.querySelector("img.mp-image")?.remove();
      el.append(image);
    }
    if (entry.url) show();
    else entry.ready.then(show);
  }
  function refresh() {
    const p = state.profile;
    if (!p) return;
    if (p.role === "teacher") {
      by("teacherPhotoFace").textContent = studentInitials(p.display_name || "Teacher");
      paint(by("teacherPhotoFace"), p);
    } else {
      by("studentAccountInitials").textContent = studentInitials(p.display_name || "Student");
      paint(by("studentAccountInitials"), p);
      paint(by("nbUserIcon"), p);
    }
  }
  // The existing submissions refresh checks only the visible page, even when scores haven't changed.
  async function syncQueue() {
    const token = session;
    const faces = [...document.querySelectorAll("#submissionList .mp-face")];
    const ids = [...new Set(faces.map((el) => el.dataset.portraitOwner).filter(Boolean))];
    if (!ids.length || state.profile?.role !== "teacher") return;
    try {
      const { data, error } = await db.from("mathside_profiles").select("id,avatar_path").in("id", ids);
      if (error || !data || token !== session) return;
      const paths = new Map(data.map((p) => [p.id, p.avatar_path]));
      for (const id of ids) {
        const profile = studentById(id);
        if (!profile) continue;
        const path = paths.get(id) || null;
        if (profile.avatar_path !== path) forget(profile.avatar_path);
        profile.avatar_path = path;
        for (const el of document.querySelectorAll(".mp-face")) {
          if (
            el.dataset.portraitOwner === id &&
            (el.dataset.photo !== (path || "") || (path && !el.querySelector("img")))
          )
            paint(el, profile);
        }
      }
    } catch {
      /* Keep the current portraits if a refresh is offline. */
    }
  }
  function review(el, profile) {
    el.querySelector(".mp-face")?.remove();
    const face = document.createElement("span");
    face.className = "mp-face";
    face.setAttribute("aria-hidden", "true");
    face.textContent = studentInitials(el.textContent);
    el.prepend(face);
    paint(face, profile);
  }
  function clear() {
    session++;
    closeEditor();
    for (const path of cache.keys()) forget(path);
    document.querySelectorAll("[data-photo]").forEach((el) => paint(el, null));
    by("nbUserIcon").innerHTML = initialIcon;
    by("teacherPhotoFace").textContent = "T";
    by("studentAccountInitials").textContent = "";
  }

  const dlg = document.createElement("dialog");
  dlg.id = "mpEditor";
  dlg.setAttribute("aria-labelledby", "mpTitle");
  const paths = {
    close: "M6 6l12 12M18 6 6 18",
    photo:
      "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l6-6 5 5 3-3 4 4M15 8a1 1 0 1 0 2 0 1 1 0 0 0-2 0",
    bin: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
    rotate: "M3 12a9 9 0 1 0 3-6.7L3 8m0-6v6h6",
    reset: "M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M8 8h8v8H8z",
    plus: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    check: "m4 12 5 5L20 6",
  };
  const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>';
  const tool = (k, label) =>
    '<button type="button" data-mp="' +
    k +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    icon(k) +
    "</button>";
  dlg.innerHTML = `
    <header><h2 id="mpTitle">Profile picture</h2>${tool("close", "Close")}</header>
    <div class="mp-body">
      <div class="mp-stage">
        <span id="mpInitials"></span>
        <canvas id="mpCrop" width="512" height="512" hidden tabindex="0" aria-label="Photo crop. Drag or use arrow keys to move. Pinch or use plus and minus to zoom."></canvas>
      </div>
      <p id="mpHint"></p>
      <div class="mp-tools" hidden>
        ${tool("minus", "Zoom out")}<output id="mpZoom"></output>${tool("plus", "Zoom in")}
        <i></i>${tool("rotate", "Rotate left")}${tool("reset", "Reset crop")}
      </div>
      <input type="file" id="mpFile" hidden accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif">
      <div class="mp-row"><button type="button" data-mp="pick">${icon("photo")}<span></span></button>
      <button type="button" data-mp="remove">${icon("bin")}Remove</button></div>
      <p id="mpStatus" role="status"></p>
    </div>
    <footer><button type="button" data-mp="cancel">Cancel</button>
    <button type="button" data-mp="save">${icon("check")}<span>Save photo</span></button></footer>`;
  document.body.append(dlg);
  const canvas = by("mpCrop"),
    ctx = canvas.getContext("2d"),
    size = canvas.width;
  const btn = (k) => dlg.querySelector('[data-mp="' + k + '"]');
  const pointers = new Map();
  const base = () => ({ x: 0, y: 0, zoom: 1, turn: 0 });
  const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
  // Offsets are fractions of the crop side so a saved frame survives viewport changes.
  function draw() {
    const { image, crop: c } = edit;
    if (!image) return;
    const scale = c.zoom / Math.min(image.width, image.height);
    const wide = image.width * scale,
      high = image.height * scale;
    c.x = clamp(c.x, Math.max(0, ((c.turn % 2 ? high : wide) - 1) / 2));
    c.y = clamp(c.y, Math.max(0, ((c.turn % 2 ? wide : high) - 1) / 2));
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.translate((0.5 + c.x) * size, (0.5 + c.y) * size);
    ctx.rotate((c.turn * Math.PI) / 2);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, (-wide * size) / 2, (-high * size) / 2, wide * size, high * size);
    ctx.restore();
    by("mpZoom").textContent = Math.round(c.zoom * 100) + "%";
    btn("minus").disabled = c.zoom <= 1;
    btn("plus").disabled = c.zoom >= 6;
  }
  function render(message = "", error = false) {
    const { image, old, removing, busy } = edit;
    const hasPhoto = !!image && !removing;
    by("mpInitials").hidden = hasPhoto;
    canvas.hidden = !hasPhoto;
    dlg.querySelector(".mp-tools").hidden = !hasPhoto;
    dlg.classList.toggle("mp-empty", !hasPhoto);
    by("mpHint").textContent = removing
      ? "Save to replace your photo with initials."
      : hasPhoto
        ? "Drag to position. Pinch or scroll to zoom."
        : "Choose a photo to crop and position it.";
    btn("pick").querySelector("span").textContent = hasPhoto || old ? "Change photo" : "Choose photo";
    btn("remove").hidden = !old || removing;
    btn("save").querySelector("span").textContent = removing ? "Save removal" : "Save photo";
    dlg
      .querySelectorAll("button")
      .forEach(
        (b) => (b.disabled = !!busy && (busy === "saving" || !["close", "cancel"].includes(b.dataset.mp))),
      );
    btn("save").disabled = !!busy || (!removing && !image);
    by("mpStatus").textContent = message;
    by("mpStatus").classList.toggle("mp-error", error);
    if (hasPhoto && !busy) draw();
  }
  const jpeg = (surface, quality) =>
    new Promise((resolve, reject) =>
      surface.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("Encoding failed"))),
        "image/jpeg",
        quality,
      ),
    );
  async function decode(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      return im;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function choose(file) {
    const e = edit;
    if (!file || !e || e.busy) return;
    if (file.size > 25 * 1024 * 1024) return render("Choose a photo under 25 MB.", true);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !isHeicImage(file))
      return render("Choose a JPG, PNG, WebP or HEIC photo.", true);
    e.busy = "loading";
    render("Preparing your photo…");
    try {
      let im;
      try {
        im = await decode(file);
      } catch (err) {
        if (!isHeicImage(file)) throw err;
        im = await decode(await convertHeicToJpeg(file));
      }
      const scale = Math.min(1, 2048 / Math.max(im.width, im.height));
      const source = document.createElement("canvas");
      source.width = Math.max(1, Math.round(im.width * scale));
      source.height = Math.max(1, Math.round(im.height * scale));
      const context = source.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, source.width, source.height);
      context.drawImage(im, 0, 0, source.width, source.height);
      let blob = await jpeg(source, 0.92);
      if (blob.size > 5242880) blob = await jpeg(source, 0.78);
      if (blob.size > 5242880) throw Error("Too large");
      const image = await decode(blob);
      if (edit !== e) return;
      Object.assign(e, { source: blob, image, crop: base(), removing: false, busy: "" });
      pointers.clear();
      render();
    } catch {
      if (edit === e) {
        e.busy = "";
        render("Could not open that photo. Try another image or a smaller JPG.", true);
      }
    }
  }
  async function openEditor() {
    const p = state.profile;
    if (!p || dlg.open) return;
    const e = (edit = {
      id: p.id,
      old: p.avatar_path || null,
      crop: base(),
      busy: p.avatar_path ? "loading" : "",
    });
    by("mpInitials").textContent = studentInitials(p.display_name || p.role);
    render(e.busy ? "Opening your photo…" : "");
    dlg.showModal();
    dlg.scrollTop = 0;
    if (!e.old) return;
    try {
      if (!valid(e.id, e.old)) throw Error("Invalid photo path");
      const source = await download(pathForSource(e.old));
      const image = await decode(source);
      if (edit !== e) return;
      const c = p.avatar_crop;
      if (
        c &&
        Number.isFinite(c.x) &&
        Number.isFinite(c.y) &&
        c.zoom >= 1 &&
        c.zoom <= 6 &&
        Number.isInteger(c.turn) &&
        c.turn >= 0 &&
        c.turn < 4
      )
        e.crop = { x: c.x, y: c.y, zoom: Number(c.zoom), turn: c.turn };
      Object.assign(e, { source, image, busy: "" });
      render();
    } catch {
      if (edit === e) {
        e.busy = "";
        render("Your saved photo could not be opened. Reconnect or choose a new one.", true);
      }
    }
  }
  function closeEditor() {
    pointers.clear();
    edit = null;
    if (dlg.open) dlg.close();
    ctx.clearRect(0, 0, size, size);
    by("mpFile").value = "";
  }
  async function discard(id, path) {
    if (!valid(id, path)) return;
    try {
      const { error } = await bucket().remove([path, pathForSource(path)]);
      if (error) throw error;
    } catch {
      console.warn("Could not clean up the previous profile picture.");
    }
  }
  async function save() {
    const e = edit,
      token = session;
    if (!e || e.busy || (!e.removing && !e.image) || state.profile?.id !== e.id) return;
    e.busy = "saving";
    pointers.clear();
    render("Saving your profile picture…");
    let path = null,
      writing = false;
    try {
      // Stage both files under a new ID. Never replace the visible photo until both uploads succeed.
      if (!e.removing) {
        path = e.id + "/" + crypto.randomUUID() + "/avatar.jpg";
        const avatar = await jpeg(canvas, 0.92);
        for (const [key, blob] of [
          [pathForSource(path), e.source],
          [path, avatar],
        ]) {
          if (token !== session) return;
          const { error } = await bucket().upload(key, blob, { contentType: "image/jpeg", upsert: false });
          if (error) throw error;
        }
      }
      if (token !== session) return;
      const values = { avatar_path: path, avatar_crop: path ? e.crop : null };
      let query = db.from("mathside_profiles").update(values).eq("id", e.id);
      query = e.old ? query.eq("avatar_path", e.old) : query.is("avatar_path", null);
      writing = true;
      const { data, error } = await query.select("id,avatar_path,avatar_crop").maybeSingle();
      if (token !== session) return;
      if (error) throw error;
      if (!data) {
        await discard(e.id, path);
        if (edit === e) {
          e.busy = "";
          render("Your profile changed. Refresh the page before editing again.", true);
        }
        return;
      }
      Object.assign(state.profile, values);
      forget(e.old);
      refresh();
      closeEditor();
      toast(
        path ? "Your profile picture has been saved." : "Your profile picture has been removed.",
        "success",
        "Profile updated",
      );
      await discard(e.id, e.old);
    } catch {
      // A lost response may follow a committed update. Never delete a possibly active version.
      if (!writing && token === session) await discard(e.id, path);
      if (e === edit) {
        e.busy = "";
        render(
          writing
            ? "Could not confirm the change. Refresh to check your profile."
            : "Could not upload your photo. Check your connection and try again.",
          true,
        );
      }
    }
  }
  function move(factor = 1, point = { x: 0, y: 0 }, dx = 0, dy = 0) {
    const c = edit.crop;
    const z = Math.min(6, Math.max(1, c.zoom * factor));
    c.x = point.x + ((c.x - point.x) * z) / c.zoom + dx;
    c.y = point.y + ((c.y - point.y) * z) / c.zoom + dy;
    c.zoom = z;
    draw();
  }
  function position(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width - 0.5, y: (ev.clientY - r.top) / r.height - 0.5 };
  }
  function gesture() {
    const [a, b] = pointers.values();
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(0.01, Math.hypot(a.x - b.x, a.y - b.y)) }
      : { ...a, d: 1 };
  }
  canvas.onpointerdown = (ev) => {
    if (ev.button !== 0 || edit?.busy || pointers.size >= 2) return;
    canvas.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, position(ev));
  };
  canvas.onpointermove = (ev) => {
    if (!pointers.has(ev.pointerId) || edit?.busy) return;
    const before = gesture();
    pointers.set(ev.pointerId, position(ev));
    const after = gesture();
    move(after.d / before.d, before, after.x - before.x, after.y - before.y);
  };
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      (ev) => pointers.delete(ev.pointerId);
  canvas.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      if (!edit?.busy) move(Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.002)), position(ev));
    },
    { passive: false },
  );
  canvas.onkeydown = (ev) => {
    if (edit?.busy) return;
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (delta) {
      ev.preventDefault();
      const step = ev.shiftKey ? 0.05 : 0.01;
      move(1, undefined, delta[0] * step, delta[1] * step);
    } else if (["+", "=", "-"].includes(ev.key)) {
      ev.preventDefault();
      move(ev.key === "-" ? 1 / 1.2 : 1.2);
    }
  };
  btn("close").onclick = btn("cancel").onclick = closeEditor;
  dlg.oncancel = (ev) => ev.preventDefault();
  btn("pick").onclick = () => by("mpFile").click();
  by("mpFile").onchange = (ev) => {
    choose(ev.target.files[0]);
    ev.target.value = "";
  };
  btn("save").onclick = save;
  btn("remove").onclick = () => {
    pointers.clear();
    edit.removing = true;
    render();
  };
  btn("plus").onclick = () => move(1.2);
  btn("minus").onclick = () => move(1 / 1.2);
  btn("rotate").onclick = () => {
    const c = edit.crop;
    [c.x, c.y] = [c.y, -c.x];
    c.turn = (c.turn + 3) % 4;
    draw();
  };
  btn("reset").onclick = () => {
    edit.crop = base();
    draw();
  };
  by("studentPhoto").onclick = openEditor;
  by("teacherPhoto").onclick = () => {
    by("pmAccountMenu").hidden = true;
    by("pmAccountToggle").setAttribute("aria-expanded", "false");
    by("pmAccountToggle").focus();
    openEditor();
  };
  window.ProfilePhoto = { paint, review, refresh, clear, syncQueue };
})();
