// Sheet Helper — follow piano sheet music with a cursor that moves in time.
//
// 1. Every page is drawn to a canvas (PDF.js for PDFs) and straightened.
// 2. detectRows() finds the staves, joins them into rows and finds the barlines.
// 3. buildTimeline() gives every measure its duration (beats × 60 / BPM).
// 4. The cursor crosses each measure at a steady pace, row by row, page by page.
//
// Coordinates of rows and barlines are fractions (0–1) of the page size.

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
const PAGE_W = 1600; // px every page is rendered and analysed at

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// corrections saved under the app's first name move to the new one
try {
  for (const old of Object.keys(localStorage).filter((k) => /^sheetplay[:-]/.test(k))) {
    const key = old.replace("sheetplay", "sheethelper");
    if (localStorage.getItem(key) === null) localStorage.setItem(key, localStorage.getItem(old));
    localStorage.removeItem(old);
  }
} catch {
  // storage full or blocked: nothing to move
}

let pages = []; // { canvas, overlay, rows: [{ top, bottom, bars: [x…], m: [{…}] }] }
let saveKey = "";
let editing = false;
let tool = "adjust";

let timeline = []; // measures in playing order: { p, r, i, n, t, dur, beats, spb }
let total = 0;
let pos = 0; // seconds into the piece at 100% speed (negative while counting in)
let playing = false;
let loadId = 0;
let marked = null; // the only measures to play: { a, b: first and last number, count: measures of the sheet }
let marking = false; // the next drag marks measures, also with a finger

/* ================= Loading ================= */

let pdfReady;
const loadPdfJs = () => {
  pdfReady ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = PDFJS + "pdf.min.js";
    s.onload = () => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
      ok();
    };
    s.onerror = () => {
      pdfReady = undefined;
      fail(new Error("Could not load the PDF reader. Check your internet connection."));
    };
    document.head.appendChild(s);
  });
  return pdfReady;
};

const newCanvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
};

const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

let sources = []; // every page of the opened files: { file } or { file, pdf, n }

// The pages inside the files, without drawing them yet.
const listPages = async (files) => {
  const list = [];
  for (const file of files) {
    if (!isPdf(file)) {
      list.push({ file });
      continue;
    }
    await loadPdfJs();
    // isEvalSupported off: a crafted PDF must not be able to run code
    const pdf = await pdfjsLib.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      cMapUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/",
    }).promise;
    for (let n = 1; n <= pdf.numPages; n++) list.push({ file, pdf, n });
  }
  return list;
};

const filesOf = (list) => [...new Set(list.map((s) => s.file))];
const keyOfSheet = (list) => "sheethelper:" + filesOf(list).map((f) => f.name + "|" + f.size).join(";");

const closeSources = (list) => new Set(list.map((s) => s.pdf)).forEach((pdf) => pdf?.destroy());

const drawSource = async ({ file, pdf, n }, width) => {
  if (pdf) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    const [canvas, ctx] = newCanvas(viewport.width, viewport.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas;
  }
  let img;
  try {
    img = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name}" can't be opened. Use a PDF, PNG or JPG.`);
  }
  const [canvas, ctx] = newCanvas(width, (width * img.height) / img.width);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas;
};

const loadFailed = (err) => {
  console.error(err);
  const messages = {
    PasswordException: "This PDF is password protected.",
    InvalidPDFException: "This file isn't a valid PDF.",
  };
  toast(messages[err.name] || err.message || "This file can't be opened.");
};

// Where each file is, when the browser tells: a reference to the original, not a copy.
const places = new WeakMap();
const fileAt = async (place) => {
  const file = await place.getFile();
  places.set(file, place);
  return file;
};

const IMAGES = { "image/*": [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif"] };

// Lets the user choose files. Browsers that can't tell where they are use the input.
const chooseFiles = async (input, accept, use) => {
  if (!window.showOpenFilePicker) return input.click();
  let files;
  try {
    const chosen = await showOpenFilePicker({ multiple: true, types: [{ description: "Sheet music", accept }] });
    files = await Promise.all(chosen.map(fileAt));
  } catch (err) {
    if (err.name === "AbortError") return; // closed without choosing
    console.warn(err);
    return input.click();
  }
  use(files);
};

const inOrder = (files) => [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

// "again": a sheet from the recent list, opened as it was left
const openFiles = async (input, again = false) => {
  const files = again ? [...input] : inOrder(input);
  if (!files.length) return;
  pause();
  const id = ++loadId;
  if ($("picker").open) {
    // its question has to end before asking again
    $("picker").close();
    await new Promise((ok) => $("picker").addEventListener("close", ok, { once: true }));
  }
  let list;
  try {
    toast("Opening…", true);
    list = await listPages(files);
  } catch (err) {
    if (id === loadId) loadFailed(err);
    return;
  }
  if (id !== loadId) return closeSources(list); // another file was opened meanwhile
  $("toast").classList.add("hidden");

  const key = keyOfSheet(list);
  const saved = readSaved(key, list.length);
  let chosen = ((again || files.every(isPdf)) && saved?.pick) || list.map((_, i) => i + 1);
  let details;
  if (!again) {
    const picked = await pickPages(list, chosen, saved);
    if (id !== loadId || !picked) return closeSources(list);
    ({ list, chosen, details } = picked);
    // with the added images it may be a sheet that already had a name or notes
    const known = keyOfSheet(list) !== key && readSaved(keyOfSheet(list), list.length);
    if (known) {
      if (details.title === list[0].file.name) details.title = ""; // only the name filled in for them
      for (const k in details) details[k] ||= known[k] || "";
    }
  }

  const before = sources;
  if (!(await loadPages(list, chosen, details))) {
    if (sources !== list) closeSources(list);
    return;
  }
  closeSources(before);
};

const showName = () => {
  $("file-name").textContent = readSaved(saveKey, sources.length)?.title || filesOf(sources)[0].name;
};

// Draws and reads the chosen pages, and shows them. False if it didn't get to the end.
const loadPages = async (list, chosen, details) => {
  const id = ++loadId;
  const key = keyOfSheet(list);
  const loaded = [];
  try {
    for (const num of chosen) {
      const source = list[num - 1];
      const known = pages.find((page) => page.source === source);
      if (known) {
        loaded.push({ ...known, num }); // read before, with its corrections
        continue;
      }
      toast(`Reading page ${num} (${loaded.length + 1} of ${chosen.length})…`, true);
      const straight = flatten(await drawSource(source, PAGE_W));
      if (id !== loadId) return false;
      loaded.push({ num, source, canvas: straight, rows: detectRows(straight) });
      await new Promise((r) => setTimeout(r));
    }
  } catch (err) {
    if (id === loadId) loadFailed(err);
    return false;
  }
  if (id !== loadId) return false;

  const reused = new Set(pages.map((page) => page.source));
  // the same sheet with more images: what was saved for it goes along
  const grown = key !== saveKey && loaded.some((page) => reused.has(page.source)) && readSaved(saveKey, sources.length)?.rows;
  const replaced = key !== saveKey && loaded.some((page) => reused.has(page.source)) && saveKey;
  const added = Math.min(addedAt(key, list.length) ?? Date.now(), (replaced && addedAt(replaced, sources.length)) || Infinity);
  sources = list;
  pages = loaded;
  saveKey = key;
  marked = null;
  const saved = readSaved(key, list.length);
  if (saved?.bpm) {
    $("bpm").value = saved.bpm;
    $("beats").value = saved.beats;
  }
  for (const page of pages) if (!reused.has(page.source)) page.rows = saved?.rows?.[page.num - 1] ?? page.rows;
  if (grown) save();
  store({ pick: chosen, added, ...details });

  $("pages").innerHTML = "";
  pages.forEach((page, p) => {
    const el = document.createElement("div");
    el.className = "page";
    page.overlay = document.createElement("div");
    page.overlay.className = "overlay";
    el.append(page.canvas, page.overlay);
    $("pages").appendChild(el);
    listenPage(page, p);
  });

  $("empty").classList.add("hidden");
  $("player").classList.remove("hidden");
  document.querySelectorAll(".needs-sheet").forEach((b) => (b.disabled = false));
  showName();
  $("btn-pages").classList.remove("hidden");
  remember(key, list, replaced);
  $("stage").scrollTo(0, 0);
  pos = 0;
  setEditing(false);

  const missing = pages.filter((page) => !page.rows.length).map((page) => page.num);
  if (missing.length)
    toast(`No staves found on page ${missing.join(", ")}. Use "Fix measures" to mark them by hand.`);
  else toast(`Found ${countMeasures()} measures. Check the tempo and beats, then press play.`);
  if ($("notes").checked) readNotes();
  return true;
};

/* ---- choosing pages ---- */

// "2-4, 7" → [2, 3, 4, 7]; null if it can't be understood
const parsePages = (text, count) => {
  const found = new Set();
  for (const part of text.replace(/\s*[-–]\s*/g, "-").split(/[,;\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const [a, b] = [Number(m[1]), Number(m[2] ?? m[1])];
    if (a < 1 || b > count || a > b) return null;
    for (let n = a; n <= b; n++) found.add(n);
  }
  return [...found].sort((a, b) => a - b);
};

// [2, 3, 4, 7] → "2-4, 7"
const pagesText = (list) => {
  const runs = [];
  for (const n of list) {
    if (runs.length && runs.at(-1)[1] === n - 1) runs.at(-1)[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", ");
};

// A web address, completed with https:// if needed; null if it isn't one.
const webAddress = (text) => {
  const t = text.trim();
  if (!t) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : "https://" + t);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !/\s/.test(t) ? url.href : null;
  } catch {
    return null;
  }
};

// Asks which pages to read and the details of the sheet, and lets add images after
// the last one. Gives { list, chosen: their numbers, details }, or null if cancelled.
// "editing": the sheet is already open.
const pickPages = (given, start, details, editing = false) =>
  new Promise((done) => {
    const list = [...given];
    const dialog = $("picker");
    const field = $("pick-range");
    const images = list.some((s) => !s.pdf);
    let chosen = new Set(start);
    const cards = [];
    const numbers = () => cards.flatMap((card, i) => (card.disabled ? [] : [i + 1])); // the ones that can be read

    const show = (write) => {
      cards.forEach((card, i) => card.setAttribute("aria-pressed", chosen.has(i + 1)));
      const sorted = [...chosen].sort((a, b) => a - b);
      if (write) field.value = pagesText(sorted);
      const bad = !write && !parsePages(field.value, list.length);
      field.setAttribute("aria-invalid", bad);
      $("pick-hint").textContent = bad ? `Write pages from 1 to ${list.length}, like 2-4 or 1, 3.` : "";
      $("pick-ok").disabled = bad || !chosen.size;
      const same = editing && list.length === given.length && sorted.join() === start.join();
      $("pick-ok").textContent = same ? "Save" : chosen.size === 1 ? "Read 1 page" : `Read ${chosen.size} pages`;
      $("pick-tools").classList.toggle("hidden", list.length < 2);
    };

    // small pictures, drawn only when they come into view
    const watcher = new IntersectionObserver(
      (entries) =>
        entries.filter((e) => e.isIntersecting).forEach(async ({ target }) => {
          watcher.unobserve(target);
          const i = cards.indexOf(target);
          const source = list[i];
          try {
            source.thumb ??= await drawSource(source, 240);
            target.firstChild.replaceChildren(source.thumb);
          } catch {
            if (source.pdf) return; // no picture: the number is enough
            target.disabled = true;
            target.firstChild.textContent = "This image can't be opened";
            chosen.delete(i + 1);
            show(true);
          }
        }),
      { root: $("pick-body"), rootMargin: "200px" }
    );

    const addCard = (source) => {
      const n = cards.length + 1;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "pick";
      card.innerHTML = `<span class="sheet"></span><b>${n}</b>`;
      card.setAttribute("aria-label", `Page ${n}`);
      if (!source.pdf) card.title = source.file.name;
      card.onclick = () => {
        chosen.has(n) ? chosen.delete(n) : chosen.add(n);
        show(true);
      };
      cards.push(card);
      $("pick-add").before(card);
      watcher.observe(card);
    };

    field.oninput = () => {
      const typed = parsePages(field.value, list.length);
      if (typed) chosen = new Set(typed.filter((n) => numbers().includes(n)));
      show(false);
    };
    $("pick-all").onclick = () => {
      chosen = new Set(numbers());
      show(true);
    };
    $("pick-none").onclick = () => {
      chosen.clear();
      show(true);
    };
    const addImages = (files) => {
      if (!dialog.open) return;
      for (const file of inOrder(files)) {
        if (isPdf(file)) continue;
        list.push({ file });
        chosen.add(list.length);
        addCard(list.at(-1));
      }
      show(true);
      $("pick-add").scrollIntoView({ block: "nearest" });
    };
    $("pick-add").onclick = () => chooseFiles($("add-input"), IMAGES, addImages);
    $("add-input").onchange = (e) => {
      addImages(e.target.files);
      e.target.value = "";
    };
    const link = $("pick-link");
    link.oninput = () => {
      const url = webAddress(link.value);
      link.setCustomValidity(url === null ? "Write a web address, like youtube.com/watch…" : "");
      $("pick-visit").classList.toggle("hidden", !url);
      if (url) $("pick-visit").href = url;
    };
    $("pick-name").value = details?.title ?? given[0].file.name; // the first time; emptied by hand, it stays empty
    $("pick-name").placeholder = given[0].file.name;
    link.value = details?.link || "";
    link.oninput();
    $("pick-notes").value = details?.notes || "";

    $("pick-cancel").onclick = () => dialog.close();
    $("pick-form").onsubmit = (e) => {
      e.preventDefault();
      if (!$("pick-ok").disabled) dialog.close("ok");
    };

    $("pick-list").querySelectorAll(".pick:not(#pick-add)").forEach((card) => card.remove());
    $("pick-add").classList.toggle("hidden", !images);
    $("pick-title").textContent = images ? "Pages of your sheet" : "Which pages do you want to read?";
    dialog.returnValue = "";
    dialog.onclose = () => {
      watcher.disconnect();
      if (dialog.returnValue !== "ok") return done(null);
      const written = { title: $("pick-name").value.trim(), link: webAddress(link.value) || "", notes: $("pick-notes").value.trim() };
      done({ list, chosen: [...chosen].sort((a, b) => a - b), details: written });
    };
    dialog.showModal();
    list.forEach(addCard);
    show(true);
    $("pick-body").scrollTop = 0;
    $("pick-ok").focus(); // not the text field: it would open the keyboard on a tablet
  });

const countMeasures = () => pages.reduce((n, p) => n + p.rows.reduce((k, r) => k + r.m.length, 0), 0);

// What is remembered of a sheet: { title, link, notes, added, bpm, beats, pick, rows }. "rows" has a place for
// every page of the file, empty for the ones that were never read.
const readSaved = (key, count) => {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (!s || (s.rows && s.rows.length !== count)) return null;
    if (!s.pick?.length || s.pick.some((n) => !(n >= 1 && n <= count))) delete s.pick;
    return s;
  } catch {
    return null;
  }
};

const store = (part) => {
  try {
    localStorage.setItem(saveKey, JSON.stringify({ ...readSaved(saveKey, sources.length), ...part }));
  } catch {
    // storage full or blocked: the app still works, it just won't remember
  }
};

const save = () => {
  if (!pages.length) return;
  // corrections of pages that aren't being read now are kept
  const rows = readSaved(saveKey, sources.length)?.rows ?? sources.map(() => null);
  for (const page of pages) rows[page.num - 1] = page.rows;
  store({ bpm: globalBpm(), beats: globalBeats(), rows });
};

/* ================= Recent sheets ================= */

// The list is in localStorage: [{ key, name, images, count, at, thumb }]. Files are not
// copied, only where they are is kept. Browsers don't show paths: they give a reference
// to the file that can only be saved in IndexedDB, by the same key.
const RECENT = "sheethelper-recent";
const MAX_RECENT = 20;

let database;
const inPlaces = async (mode, work) => {
  database ??= new Promise((ok, fail) => {
    const open = indexedDB.open("sheethelper-places", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("places");
    open.onsuccess = () => ok(open.result);
    open.onerror = () => {
      database = undefined;
      fail(open.error);
    };
  });
  const db = await database;
  return new Promise((ok, fail) => {
    const change = db.transaction("places", mode);
    const request = work(change.objectStore("places"));
    change.oncomplete = () => ok(request.result);
    change.onerror = change.onabort = () => fail(change.error);
  });
};

const readRecent = () => {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const forget = async (keys) => {
  localStorage.setItem(RECENT, JSON.stringify(readRecent().filter((r) => !keys.includes(r.key))));
  for (const key of keys) await inPlaces("readwrite", (store) => store.delete(key));
};

// When a sheet was opened for the first time. For those from before this was saved, the
// oldest date known is the one in the list.
const addedAt = (key, count) => readSaved(key, count)?.added ?? readRecent().find((r) => r.key === key)?.at;

// Puts the open sheet first in the list. "replaced": the same sheet before adding images.
const remember = async (key, list, replaced) => {
  const files = filesOf(list);
  const [small, ctx] = newCanvas(120, (120 * pages[0].canvas.height) / pages[0].canvas.width);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(pages[0].canvas, 0, 0, small.width, small.height);
  const entry = {
    key,
    name: files[0].name,
    images: files.filter((f) => !isPdf(f)).length,
    count: list.length,
    at: Date.now(),
    thumb: small.toDataURL("image/jpeg", 0.7),
  };
  try {
    const all = [entry, ...readRecent().filter((r) => r.key !== key)];
    localStorage.setItem(RECENT, JSON.stringify(all));
    const known = files.map((f) => places.get(f));
    if (known.every(Boolean)) await inPlaces("readwrite", (store) => store.put(known, key));
    const old = all.slice(MAX_RECENT).map((r) => r.key);
    if (replaced) old.push(replaced);
    await forget(old);
  } catch (err) {
    console.warn(err); // without a reference the file is asked for again
  }
  showRecent(0);
};

const openRecent = async ({ key, name, images }) => {
  try {
    const known = await inPlaces("readonly", (store) => store.get(key));
    if (known) {
      for (const place of known) {
        const allowed = await place.queryPermission({ mode: "read" });
        if (allowed !== "granted" && (await place.requestPermission({ mode: "read" })) !== "granted") {
          return toast("The browser needs your permission to open this file again.");
        }
      }
      return openFiles(await Promise.all(known.map(fileAt)), true);
    }
  } catch (err) {
    console.warn(err); // moved, renamed or deleted
  }
  toast(`Choose "${name}"${images > 1 ? " and its other images" : ""} again: the browser can't find it by itself.`);
  choose();
};

const RECENT_PER_PAGE = 4;
let recentPage = 0;

const showRecent = (page = recentPage) => {
  const all = readRecent();
  const last = Math.max(0, Math.ceil(all.length / RECENT_PER_PAGE) - 1);
  recentPage = clamp(page, 0, last); // removing the only sheet of the last page goes one back
  const list = all.slice(recentPage * RECENT_PER_PAGE, (recentPage + 1) * RECENT_PER_PAGE);
  $("recent").classList.toggle("hidden", !all.length);
  $("recent").classList.toggle("paged", last > 0);
  $("recent-pager").classList.toggle("hidden", !last);
  $("recent-place").textContent = `${recentPage + 1} of ${last + 1}`;
  $("recent-prev").disabled = !recentPage;
  $("recent-next").disabled = recentPage === last;
  $("recent-list").replaceChildren(
    ...list.map((sheet) => {
      const { key, name, images, count, at, thumb } = sheet;
      const title = readSaved(key, count)?.title || name;
      const item = document.createElement("li");
      const open = document.createElement("button");
      open.className = "recent-open";
      const picture = document.createElement("img");
      picture.src = thumb;
      picture.alt = "";
      const text = document.createElement("span");
      const strong = document.createElement("b");
      strong.textContent = title;
      const small = document.createElement("small");
      const amount = images === count ? "image" : "page";
      const day = { day: "numeric", month: "short", year: "numeric" };
      const opened = new Date(at).toLocaleDateString("en", day);
      small.textContent = `${count} ${amount}${count === 1 ? "" : "s"} · Opened ${opened}`;
      const first = document.createElement("small");
      const added = new Date(addedAt(key, count));
      first.textContent = `Added ${added.toLocaleString("en", { ...day, hour: "numeric", minute: "2-digit" })}`;
      text.append(strong, small, first);
      open.append(picture, text);
      open.onclick = () => openRecent(sheet);
      const remove = document.createElement("button");
      remove.className = "btn recent-remove";
      remove.textContent = "✕";
      remove.title = "Remove from recent";
      remove.setAttribute("aria-label", `Remove ${title} from recent`);
      remove.onclick = async () => {
        await forget([key]).catch(console.warn);
        showRecent();
      };
      item.append(open, remove);
      return item;
    })
  );
};
$("recent-prev").onclick = () => showRecent(recentPage - 1);
$("recent-next").onclick = () => showRecent(recentPage + 1);

/* ================= Reading the page ================= */

// Black/white copy of the page. Each pixel is compared with the brightness
// around it, so photos with shadows work too.
const binarize = (canvas) => {
  const { width: W, height: H } = canvas;
  const px = canvas.getContext("2d").getImageData(0, 0, W, H).data;
  const gray = new Uint8Array(W * H);
  const sum = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let line = 0;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      gray[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
      line += gray[i];
      sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + line;
    }
  }
  const R = Math.round(W / 40);
  const bin = new Uint8Array(W * H);
  if (canvas.staves) {
    // flattened photos have even light and contrast already
    for (let i = 0; i < bin.length; i++) bin[i] = gray[i] < 188 ? 1 : 0;
    return { bin, gray, W, H };
  }
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R);
    const y1 = Math.min(H, y + R + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - R);
      const x1 = Math.min(W, x + R + 1);
      const mean =
        (sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0]) /
        ((x1 - x0) * (y1 - y0));
      const g = gray[y * W + x];
      bin[y * W + x] = g < mean * 0.85 || g < 50 ? 1 : 0;
    }
  }
  return { bin, gray, W, H };
};

// Staff lines are level when the darkness of the pixel rows is most uneven.
const straighten = (canvas) => {
  const { bin, W, H } = binarize(canvas);
  const pts = [];
  for (let y = 0; y < H; y++) for (let x = y % 3; x < W; x += 3) if (bin[y * W + x]) pts.push(x - W / 2, y);
  const score = (deg) => {
    const t = Math.tan((deg * Math.PI) / 180);
    const rows = new Uint32Array(H + 400);
    for (let i = 0; i < pts.length; i += 2) {
      const y = Math.round(pts[i + 1] - pts[i] * t) + 200;
      if (y >= 0 && y < rows.length) rows[y]++;
    }
    return rows.reduce((s, v) => s + v * v, 0);
  };
  let best = 0;
  let bestScore = score(0) * 1.02; // only turn the page when it clearly helps
  const attempt = (d) => {
    const s = score(d);
    if (s > bestScore) [best, bestScore] = [d, s];
  };
  for (let d = -5; d <= 5; d += 0.2) attempt(d);
  const around = best;
  for (let d = -0.15; d <= 0.15; d += 0.05) attempt(around + d);
  if (Math.abs(best) < 0.04) return canvas;

  const [out, ctx] = newCanvas(W, H);
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-best * Math.PI) / 180);
  ctx.drawImage(canvas, -W / 2, -H / 2);
  return out;
};

// Flattened photos already know where their staves are: only the exact rows of the
// lines are looked up.
const knownStaves = ({ bin, W }, known) => {
  const staves = [];
  for (const { top, bottom, left, right } of known) {
    const ys = [0, 1, 2, 3, 4].map((k) => {
      const y = top + ((bottom - top) * k) / 4;
      let sum = 0;
      let at = 0;
      for (let d = -3; d <= 3; d++) {
        let n = 0;
        for (let x = left; x < right; x++) n += bin[(Math.round(y) + d) * W + x];
        const w = Math.max(0, n / (right - left) - 0.25);
        sum += w;
        at += w * (Math.round(y) + d + 0.5);
      }
      return sum > 0.1 ? at / sum : null;
    });
    if (ys.filter((y) => y === null).length > 1) continue; // print showing through from the back
    const full = ys.map((y, k) => y ?? top + ((bottom - top) * k) / 4);
    staves.push({ ys: full, top: full[0], bottom: full[4], sp: (full[4] - full[0]) / 4, traced: [left, right] });
  }
  return staves;
};

// Anywhere else staves are searched line by line.
const searchStaves = ({ bin, W, H }) => {
  // per pixel row: how many dark pixels belong to long horizontal strokes
  const minRun = W / 25;
  const strength = new Float64Array(H);
  for (let y = 0; y < H - 1; y++) {
    let run = 0;
    for (let x = 0; x <= W; x++) {
      if (x < W && (bin[y * W + x] || bin[(y + 1) * W + x])) run++;
      else {
        if (run >= minRun) strength[y] += run;
        run = 0;
      }
    }
  }
  // Neighbouring strong rows make one line. Rows much weaker than the strongest
  // one nearby are beams touching the line, not part of it.
  const lines = [];
  const reach = Math.round(W / 200);
  const strong = (y) => {
    if (strength[y] < W * 0.25) return false;
    for (let d = -reach; d <= reach; d++) if (strength[y + d] * 0.8 > strength[y]) return false;
    return true;
  };
  for (let y = 0; y < H; y++) {
    if (!strong(y)) continue;
    let mass = 0;
    let at = 0;
    let peak = 0;
    const from = y;
    for (; y < H && strong(y); y++) {
      mass += strength[y];
      peak = Math.max(peak, strength[y]);
      at += strength[y] * (y + 0.5);
    }
    if (y - from < W / 100) lines.push({ y: at / mass, peak });
  }
  // five evenly spaced lines make a staff
  const near = (y, tol) => lines.find((l) => Math.abs(l.y - y) <= tol);
  let staves = [];
  for (let i = 0; i < lines.length; i++) {
    if (staves.length && lines[i].y <= staves.at(-1).bottom + 1) continue;
    for (let j = i + 1; j < lines.length; j++) {
      const s = lines[j].y - lines[i].y;
      if (s < 4.5) continue;
      if (s > W / 30) break;
      const five = [0, 1, 2, 3, 4].map((k) => near(lines[i].y + k * s, Math.max(1.5, s * 0.22)));
      if (five.includes(undefined) || new Set(five).size < 5) continue;
      // a beam at the right distance can pass for a line, but it is shorter
      const peaks = five.map((l) => l.peak);
      if (Math.min(...peaks) < Math.max(...peaks) * 0.7) continue;
      const ys = five.map((l) => l.y);
      staves.push({ ys, top: ys[0], bottom: ys[4], sp: (ys[4] - ys[0]) / 4 });
      break;
    }
  }
  const sizes = staves.map((s) => s.sp).sort((a, b) => a - b);
  const typical = sizes[sizes.length >> 1];
  staves = staves.filter((s) => s.sp > typical * 0.6 && s.sp < typical * 1.6);

  return staves;
};

const findStaves = (img, known) => {
  const { bin, W } = img;
  const staves = known ? knownStaves(img, known) : searchStaves(img);

  // left and right end of each staff
  for (const st of staves) {
    const on = new Uint8Array(W);
    for (let x = 0; x < W; x++) {
      let n = 0;
      for (const y of st.ys)
        for (let d = -2; d <= 2; d++)
          if (bin[(Math.floor(y) + d) * W + x]) {
            n++;
            break;
          }
      on[x] = n >= 4 ? 1 : 0;
    }
    const win = Math.round(st.sp * 3);
    // the longest stretch with lines, so marks beside the staff don't count
    let c = 0;
    let from = -1;
    st.left = -1;
    st.right = -1;
    for (let x = 0; x < W; x++) {
      c += on[x] - (x >= win ? on[x - win] : 0);
      if (x < win || c < win * 0.85) {
        from = -1;
        continue;
      }
      if (from < 0) from = x - win + 1;
      if (st.left < 0 || x - from > st.right - st.left) [st.left, st.right] = [from, x];
    }
    if (st.traced && st.right - st.left < (st.traced[1] - st.traced[0]) * 0.7) [st.left, st.right] = st.traced;
    if (st.left < 0) [st.left, st.right] = [0, W - 1];
    while (st.left < st.right && !on[st.left]) st.left++;
    while (st.right > st.left && !on[st.right]) st.right--;
  }
  return staves;
};

const detectRows = (canvas) => {
  const img = binarize(canvas);
  const { bin, W, H } = img;
  const staves = findStaves(img, canvas.staves);
  if (!staves.length) return [];

  // is column x (±1 px) dark all the way from y0 to y1?
  // photos are blurry: allow small gaps there
  const solid = (x, y0, y1, need = canvas.staves ? 0.88 : 0.96) => {
    let dark = 0;
    const a = Math.round(y0);
    const b = Math.round(y1);
    for (let y = a; y <= b; y++) if (bin[y * W + x - 1] || bin[y * W + x] || bin[y * W + x + 1]) dark++;
    return dark >= (b - a + 1) * need;
  };

  // staves joined by a line at their left end are played together
  const joined = (a, b) => {
    if (b.top - a.bottom > a.sp * 25) return false;
    const x0 = Math.max(1, Math.min(a.left, b.left) - 4);
    const x1 = Math.max(a.left, b.left) + 5;
    for (let x = x0; x <= x1; x++) if (solid(x, a.bottom, b.top)) return true;
    return false;
  };
  const groups = [];
  staves.forEach((st, i) => {
    if (i && joined(staves[i - 1], st)) groups.at(-1).push(st);
    else groups.push([st]);
  });

  const found = groups.map((group) => {
    const sp = group[0].sp;
    const first = group[0];
    const last = group.at(-1);
    const left = Math.min(...group.map((s) => s.left));
    const right = Math.max(...group.map((s) => s.right));

    // barlines through the whole row; stems never cross between the staves
    const scan = (test) => {
      const found = [];
      for (let x = Math.max(1, left + Math.round(sp)); x <= Math.min(W - 2, right + 2); x++) {
        if (!test(x)) continue;
        // double and repeat barlines count as one
        if (found.length && x - found.at(-1).b < sp * 1.8) found.at(-1).b = x;
        else found.push({ a: x, b: x });
      }
      return found.map((f) => ({ x: (f.a + f.b) / 2, wide: f.b - f.a > sp * 0.5 }));
    };
    // on its own staff a barline ends exactly at the outer lines, a stem doesn't
    // and has no notehead or beam beside it
    const bare = (x, s) => {
      for (let y = s.top - sp; y <= s.bottom + sp; y += sp / 4)
        for (const side of [-1, 1]) {
          let n = 0;
          let all = 0;
          for (let v = Math.round(y - sp * 0.25); v <= y + sp * 0.25; v++) {
            if (s.ys.some((l) => Math.abs(l - 0.5 - v) < (canvas.staves ? sp * 0.3 : 2))) continue; // blurry lines are thicker
            for (let d = Math.round(sp * 0.35); d <= sp * 0.8; d++) {
              n += bin[v * W + x + side * d] || 0;
              all++;
            }
          }
          if (all && n / all > 0.7) return false;
        }
      return true;
    };
    const alone = (x) =>
      group.every(
        (s) =>
          solid(x, s.top, s.bottom) &&
          bare(x, s) &&
          !solid(x, s.top - sp * 0.9, s.top - sp * 0.4, 0.8) &&
          !solid(x, s.bottom + sp * 0.4, s.bottom + sp * 0.9, 0.8)
      );
    let bars = group.length > 1 ? scan((x) => solid(x, first.top, last.bottom)) : [];
    if (bars.filter((b) => b.x < right - sp * 3).length === 0) {
      const separate = scan(alone);
      if (separate.length > bars.length) bars = separate;
    }

    // the music starts after the clef and key signature
    const lineRow = new Set(group.flatMap((s) => s.ys.flatMap((y) => [-2, -1, 0, 1, 2].map((d) => Math.floor(y) + d))));
    const inked = (x) => {
      let n = 0;
      for (const s of group)
        for (let y = Math.round(s.top - sp); y <= s.bottom + sp; y++) if (!lineRow.has(y) && bin[y * W + x]) n++;
      return n > 1;
    };
    const limit = Math.min(left + sp * 14, left + ((bars[0]?.x ?? right) - left) * 0.5);
    const afterGap = (size) => {
      let x = left + Math.round(sp * 3);
      for (let gap = 0; x < limit && gap < sp * size; x++) gap = inked(x) ? 0 : gap + 1;
      return Math.min(x, limit);
    };
    // the short gap may stop before the key signature, the long one inside the music
    return { group, sp, left, right, bars, near: afterGap(0.8), far: afterGap(1.25) };
  });

  // rows of a page share clef and key, so the shortest long gap is the safe one
  const header = Math.min(...found.map((f) => f.far - f.left));
  const usual = found.map((f) => f.near - f.left).sort((a, b) => a - b)[found.length >> 1];

  return found.map(({ group, sp, left, right, bars, near, far }, g) => {
    const first = group[0];
    const last = group.at(-1);
    let start = Math.max(near, Math.min(far, left + header));
    // a slur can hide the gap before the first note; only the first row has a time signature
    if (g && start - left > usual + sp * 1.5) start = left + usual;
    // a repeat sign right after the clef opens the row, it doesn't end a measure;
    // a thin bar even closer is a blurry time signature
    if (bars.length && bars[0].x - left < sp * (bars[0].wide ? 12 : 8.5)) start = bars[0].x;
    bars = bars.map((b) => b.x).filter((x) => x > start + sp * 2);
    // what follows the last barline is a measure, unless it's just a new key signature
    if (!bars.length || right - bars.at(-1) > sp * (canvas.staves ? 5 : 8)) bars.push(right);
    bars.unshift(start);

    // leave room for ledger lines without touching the rows around
    const above = groups[g - 1]?.at(-1).bottom ?? 0;
    const below = groups[g + 1]?.[0].top ?? H;
    return {
      top: Math.max(first.top - sp * 3, (above + first.top) / 2, 0) / H,
      bottom: Math.min(last.bottom + sp * 3, (below + last.bottom) / 2, H) / H,
      bars: bars.map((x) => x / W),
      m: bars.slice(1).map(() => ({})),
    };
  });
};

/* ================= Timing ================= */

const num = (id, min, max, fallback) => {
  const v = parseFloat($(id).value);
  return v > 0 ? clamp(v, min, max) : fallback;
};
const globalBpm = () => num("bpm", 20, 400, 120);
const globalBeats = () => num("beats", 0.5, 32, 4);

const buildTimeline = () => {
  // written order first: tempo and beat changes carry on to the next measures
  let bpm = globalBpm();
  let beats = globalBeats();
  const written = [];
  pages.forEach((page, p) =>
    page.rows.forEach((row, r) =>
      row.m.forEach((m, i) => {
        if (m.bpm) bpm = m.bpm;
        if (m.beats && !m.only) beats = m.beats;
        const own = m.beats || beats;
        written.push({ p, r, i, n: written.length + 1, beats: own, spb: 60 / bpm, dur: (own * 60) / bpm, m });
      })
    )
  );
  if (notesOn()) {
    pages.forEach((pg) => (pg.music = readMusic(pg.rows, pg.symbols, pg.canvas.width, pg.canvas.height)));
    fitMeasures(pages.flatMap((pg) => pg.music.flat()));
    for (const w of written) w.music = pages[w.p].music[w.r][w.i];
  }
  // playing order: each repeat is taken once
  timeline = [];
  total = 0;
  let from = 0;
  const taken = new Set();
  const only = editing ? null : marked;
  const first = only ? only.a - 1 : 0;
  const last = only ? only.b : written.length;
  for (let k = 0; k < first; k++) {
    if (written[k].m.rs) from = k;
    if (written[k].m.re) from = k + 1;
  }
  for (let k = first; k < last; k++) {
    const w = written[k];
    if (w.m.rs) from = k;
    if (w.m.v1) {
      // second time through: skip the first ending
      const end = written.findIndex((e, j) => j >= k && e.m.re);
      if (taken.has(end)) {
        k = end;
        from = end + 1;
        continue;
      }
    }
    timeline.push({ ...w, t: total });
    total += w.dur;
    // a repeat that goes back to before the marked measures isn't taken
    if (w.m.re && !taken.has(k) && from >= first) {
      taken.add(k);
      k = from - 1;
    } else if (w.m.re) from = k + 1;
  }
  buildSounds();
  $("seek").max = total || 1;
  pos = clamp(pos, 0, total);
};

const entryAt = (t) => {
  let lo = 0;
  let hi = timeline.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timeline[mid].t <= t + 1e-6) lo = mid;
    else hi = mid - 1;
  }
  return timeline[lo];
};

/* ================= Playing ================= */

let anchorPos = 0;
let anchorTime = 0;
let audio;
let clicks = [];
let nextClick = 0;
let clickTimer;
let wakeLock;

const speed = () => parseFloat($("speed").value);
const now = () => anchorPos + ((performance.now() - anchorTime) / 1000) * speed();

const anchor = () => {
  anchorPos = pos;
  anchorTime = performance.now();
};

// Looping: what sounds is prepared slightly early, so the next lap is handed over before this one
// ends. These say how many laps ahead of the cursor the clicks and the notes are.
let looping = false;
let clickLap = 0;
let soundLap = 0;
let lapCount = 0; // beats counted before each new lap

const countOf = (e) => Math.max(1, Math.round(e.beats));
const lapTime = () => total + lapCount * timeline[0].spb;
const setLapCount = () => (lapCount = $("countloop").checked && timeline.length ? countOf(timeline[0]) : 0);

const nextLap = () => {
  if (!looping || now() < total) return;
  const laps = Math.floor((now() - total) / lapTime()) + 1;
  anchorPos -= laps * lapTime(); // below 0 while counting
  clickLap -= laps;
  soundLap -= laps;
  // what was left of older laps is too late to sound
  if (clickLap < 0) [clickLap, nextClick] = [-1, clicks.length];
  if (soundLap < 0) [soundLap, nextSound] = [-1, sounds.length];
  songStart = 0;
  setLapCount();
};

const songClicks = () =>
  timeline.flatMap((e) => {
    const beats = [];
    for (let b = 0; b < e.beats - 1e-6; b++) beats.push({ t: e.t + b * e.spb, strong: b === 0 });
    return beats;
  });

const countClicks = (countFrom, spb, count) =>
  Array.from({ length: count }, (_, b) => ({ t: countFrom - (count - b) * spb, strong: !b, countIn: true }));

const buildClicks = (countFrom, spb, count) => {
  clicks = [...countClicks(countFrom, spb, count), ...songClicks()];
  clickLap = 0;
  setLapCount();
  nextClick = clicks.findIndex((c) => c.t >= pos - 0.02);
  if (nextClick < 0) nextClick = clicks.length;
};

/* ---- notes ---- */

let sounds = []; // { t, dur, midi } in playing order
let nextSound = 0;
let piano; // everything that is sounding goes through here

const notesOn = () => $("notes").checked && pages.length > 0 && pages.every((p) => p.symbols);

const readNotes = async () => {
  const id = loadId;
  const todo = pages.filter((p) => !p.symbols);
  if (todo.length) {
    pause();
    for (const page of todo) {
      toast(`Reading the notes of page ${page.num} (${pages.indexOf(page) + 1} of ${pages.length})…`, true);
      await new Promise((r) => setTimeout(r, 30)); // let the message show
      if (id !== loadId) return;
      page.symbols = readSymbols(page.canvas);
    }
  }
  refresh();
  if (playing) restartSounds();
  if (todo.length)
    toast(
      sounds.length
        ? "Notes ready. They are read from the picture, so a few may be wrong."
        : "No notes could be read on this sheet."
    );
};

const buildSounds = () => {
  sounds = [];
  if (!notesOn()) return;
  const held = new Map(); // note as written → its latest sound, for ties
  for (const e of timeline)
    for (const n of e.music?.notes ?? []) {
      const t = e.t + n.at * e.dur;
      const dur = n.dur * e.dur;
      const from = n.tied && held.get(n.tied);
      if (from && t > from.t && t - from.t - from.dur < 0.5) {
        from.dur = t + dur - from.t;
        held.set(n, from);
      } else {
        const s = { t, dur, midi: n.midi };
        sounds.push(s);
        held.set(n, s);
      }
    }
  sounds.sort((a, b) => a.t - b.t);
};

const silence = () => {
  if (!piano) return;
  piano.gain.setTargetAtTime(0, audio.currentTime, 0.02);
  setTimeout((p) => p.disconnect(), 200, piano);
  piano = null;
};

const restartSounds = () => {
  silence();
  soundLap = 0;
  const from = Math.max(pos, songStart) - 0.02;
  nextSound = sounds.findIndex((s) => s.t >= from);
  if (nextSound < 0) nextSound = sounds.length;
};

let limiter;
let pianoWave;
const playNote = (midi, at, dur) => {
  if (!limiter) {
    limiter = audio.createDynamicsCompressor();
    limiter.connect(audio.destination);
    const parts = [0, 1, 0.45, 0.22, 0.14, 0.08, 0.05, 0.02, 0.02];
    pianoWave = audio.createPeriodicWave(new Float32Array(parts.length), Float32Array.from(parts));
  }
  if (!piano) {
    piano = audio.createGain();
    piano.connect(limiter);
  }
  const freq = 440 * 2 ** ((midi - 69) / 12);
  const osc = audio.createOscillator();
  const tone = audio.createBiquadFilter();
  const gain = audio.createGain();
  osc.setPeriodicWave(pianoWave);
  osc.frequency.value = freq;
  // a struck string: bright and loud at first, then darker and fading; low notes ring longer
  const ring = clamp(3 * 2 ** ((60 - midi) / 24), 0.6, 6);
  const end = at + Math.max(dur, 0.08);
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(Math.min(freq * 8, 12000), at);
  tone.frequency.exponentialRampToValueAtTime(Math.min(freq * 2.5, 8000), at + 0.4);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.22, at + 0.005);
  gain.gain.setTargetAtTime(0, at + 0.005, ring / 3);
  gain.gain.setTargetAtTime(0, end, 0.06);
  osc.connect(tone).connect(gain).connect(piano);
  osc.start(at);
  osc.stop(end + 0.5);
};

const scheduleSounds = () => {
  const t = now();
  while (sounds.length) {
    if (nextSound >= sounds.length) {
      if (!looping || soundLap > 0) break;
      nextSound = 0;
      soundLap++;
    }
    const s = sounds[nextSound];
    const delay = (s.t + soundLap * lapTime() - t) / speed();
    if (delay >= 0.15 || (soundLap > 0 && !looping)) break;
    nextSound++;
    if (delay > -0.05) playNote(s.midi, audio.currentTime + Math.max(0, delay), s.dur / speed());
  }
};

// clicks are handed to the audio clock slightly early so they are never late
const scheduleClicks = () => {
  const t = now();
  while (clicks.length) {
    if (nextClick >= clicks.length) {
      if (!looping || clickLap > 0) break;
      clicks = [...countClicks(0, timeline[0].spb, lapCount), ...songClicks()];
      nextClick = 0;
      clickLap++;
    }
    const c = clicks[nextClick];
    const delay = (c.t + clickLap * lapTime() - t) / speed();
    if (delay >= 0.15 || (clickLap > 0 && !looping)) break;
    nextClick++;
    if (delay < -0.05 || !(c.countIn || $("metro").checked)) continue;
    const at = audio.currentTime + Math.max(0, delay);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    // the count is a softer, lower knock, so it isn't taken for the music
    if (c.countIn) osc.type = "triangle";
    osc.frequency.value = c.countIn ? (c.strong ? 1000 : 750) : c.strong ? 1500 : 1000;
    gain.gain.setValueAtTime(c.strong ? 0.35 : 0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.06);
  }
};

let songStart = 0; // where the music begins once the count-in is over

const play = () => {
  if (playing || !timeline.length) return;
  if (editing) setEditing(false);
  closePop();
  $("toast").classList.add("hidden");
  if (pos >= total - 0.01) pos = 0;
  audio ??= new AudioContext();
  audio.resume();
  songStart = pos;
  const e = entryAt(pos);
  const count = $("countin").checked ? countOf(e) : 0;
  pos -= count * e.spb;
  buildClicks(songStart, e.spb, count);
  // skip music clicks that would fall inside the count-in
  clicks = clicks.filter((c) => c.countIn || c.t >= songStart - 0.02);
  nextClick = 0;
  anchor();
  playing = true;
  document.body.classList.add("playing");
  restartSounds();
  const schedule = () => {
    nextLap();
    scheduleClicks();
    scheduleSounds();
  };
  clickTimer = setInterval(schedule, 25);
  schedule();
  shownRow = "";
  navigator.wakeLock?.request("screen").then(
    (l) => (playing ? (wakeLock = l) : l.release()),
    () => {}
  );
  $("btn-play").textContent = "⏸";
  $("btn-play").setAttribute("aria-label", "Pause");
  requestAnimationFrame(frame);
};

const pause = () => {
  if (!playing) return;
  playing = false;
  document.body.classList.remove("playing");
  clearInterval(clickTimer);
  silence();
  wakeLock?.release();
  wakeLock = null;
  pos = clamp(pos, songStart, total);
  $("btn-play").textContent = "▶";
  $("btn-play").setAttribute("aria-label", "Play");
  $("count").classList.add("hidden");
  showPosition();
};

const frame = () => {
  if (!playing) return;
  nextLap();
  pos = now();
  if (pos >= total) {
    pos = total;
    pause();
    return;
  }
  showPosition();
  requestAnimationFrame(frame);
};

const seek = (t) => {
  pos = clamp(t, 0, total);
  if (playing) {
    songStart = pos;
    anchor();
    buildClicks(0, 0, 0);
    restartSounds();
  }
  shownRow = "";
  showPosition();
};

/* ================= Showing ================= */

const cursor = document.createElement("div");
cursor.id = "cursor";
let shownRow = "";
let shownMeasure = null;

const clock = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

// steady from barline to barline or, once the notes are read, from note to note
const cursorAt = (e, row, part) => {
  let a = { x: row.bars[e.i], at: 0 };
  let b = { x: row.bars[e.i + 1], at: 1 };
  if (notesOn() && e.music)
    for (const c of e.music.columns)
      if (c.at <= part) a = c;
      else {
        b = c;
        break;
      }
  return a.x + (b.x - a.x) * (b.at > a.at ? (part - a.at) / (b.at - a.at) : 0);
};

const showPosition = () => {
  const counting = playing && pos < songStart;
  const t = Math.max(counting ? songStart : pos, 0);
  $("time").textContent = `${clock(t / speed())} / ${clock(total / speed())}`;
  $("seek").value = t;
  $("count").classList.toggle("hidden", !counting);

  const e = entryAt(t);
  if (!e || editing) {
    cursor.remove();
    if (!e) $("place").textContent = "No measures yet";
    return;
  }
  if (counting) {
    const count = countOf(e);
    $("count").textContent = clamp(count - Math.ceil((songStart - pos) / e.spb - 1e-6) + 1, 1, count);
  }
  const which = marked ? `${e.n} · marked ${marked.a}${marked.b > marked.a ? "–" + marked.b : ""}` : `${e.n} of ${countMeasures()}`;
  $("place").textContent = `Measure ${which} · page ${pages[e.p].num} of ${sources.length}`;

  const row = pages[e.p].rows[e.r];
  const x = cursorAt(e, row, clamp((t - e.t) / e.dur, 0, 1));
  const overlay = pages[e.p].overlay;
  if (cursor.parentNode !== overlay) overlay.appendChild(cursor);
  cursor.style.left = x * 100 + "%";
  cursor.style.top = row.top * 100 + "%";
  cursor.style.height = (row.bottom - row.top) * 100 + "%";

  const el = overlay.querySelector(`[data-m="${e.r}-${e.i}"]`);
  if (el !== shownMeasure) {
    shownMeasure?.classList.remove("current");
    el?.classList.add("current");
    shownMeasure = el;
  }

  // keep the row being played near the top, so the next one is visible
  const key = e.p + "-" + e.r;
  if (playing && key !== shownRow) {
    shownRow = key;
    showRow(e, "smooth");
  }
};

const showRow = (e, behavior) => {
  const row = pages[e.p].rows[e.r];
  const stage = $("stage");
  const box = pages[e.p].overlay.getBoundingClientRect();
  const y = stage.scrollTop + box.top - stage.getBoundingClientRect().top + row.top * box.height;
  const px = stage.scrollLeft + box.left + row.bars[0] * box.width - stage.clientWidth * 0.2;
  stage.scrollTo({ top: y - stage.clientHeight * 0.08, left: px, behavior });
};

const div = (cls, css, parent) => {
  const d = document.createElement("div");
  d.className = cls;
  for (const k in css) d.style[k] = typeof css[k] === "number" ? css[k] * 100 + "%" : css[k];
  parent.appendChild(d);
  return d;
};

const drawPage = (p) => {
  const { overlay, rows } = pages[p];
  overlay.innerHTML = "";
  overlay.className = "overlay tool-" + (editing ? tool : "none");
  let n = pages.slice(0, p).reduce((sum, page) => sum + page.rows.reduce((k, row) => k + row.m.length, 0), 0);
  rows.forEach((row, r) => {
    const height = row.bottom - row.top;
    row.m.forEach((m, i) => {
      const box = { left: row.bars[i], top: row.top, width: row.bars[i + 1] - row.bars[i], height };
      const el = div("measure", box, overlay);
      el.dataset.m = r + "-" + i;
      el.dataset.n = ++n;
      if (!editing) return;
      const notes = [n];
      if (m.rs) notes.push("|:");
      if (m.beats) notes.push(m.beats + " beats" + (m.only ? "" : " →"));
      if (m.bpm) notes.push("♩=" + m.bpm);
      if (m.v1) notes.push("1st ending");
      if (m.re) notes.push(":|");
      div("badge", {}, el).textContent = notes.join(" ");
    });
    if (!editing) return;
    for (const side of ["top", "bottom"]) {
      const el = div("edge", { left: row.bars[0], top: row[side], width: row.bars.at(-1) - row.bars[0] }, overlay);
      el.dataset.edge = r + "-" + side;
    }
    row.bars.forEach((x, i) => {
      div("barline", { left: x, top: row.top, height }, overlay).dataset.bar = r + "-" + i;
    });
  });
};

const refresh = () => {
  buildTimeline();
  shownMeasure = null;
  pages.forEach((_, p) => drawPage(p));
  showMarked(editing ? null : marked);
  showPosition();
};

const changed = () => {
  if (marked && marked.count !== countMeasures()) marked = null; // the numbers moved
  refresh();
  save();
};

/* ================= Marking measures to play only those ================= */

const showMarked = (range) => {
  for (const { overlay } of pages)
    for (const el of overlay.querySelectorAll(".measure"))
      el.classList.toggle("marked", Boolean(range) && el.dataset.n >= range.a && el.dataset.n <= range.b);
  document.body.classList.toggle("marking", marking);
  $("btn-mark").textContent = marking ? "Cancel" : marked ? "Unmark" : "Mark";
  $("btn-mark").setAttribute("aria-pressed", marking || Boolean(marked));
};

// Rebuilds the playing order with other measures in it, staying at the same one if it's still there.
const keepPlace = (change) => {
  const e = entryAt(Math.max(pos, 0));
  const part = e ? clamp((pos - e.t) / e.dur, 0, 1) : 0;
  change();
  const same = e && timeline.find((t) => t.n === e.n);
  pos = same ? same.t + part * same.dur : 0;
  showPosition();
};

const setMarked = (range) => {
  pause();
  marking = false;
  $("toast").classList.add("hidden");
  if (range) {
    marked = { ...range, count: countMeasures() };
    pos = 0;
    refresh();
  } else
    keepPlace(() => {
      marked = null;
      refresh();
    });
};

const setMarking = (on) => {
  if (on && editing) setEditing(false);
  if (on && !timeline.length) return toast("There are no measures to mark yet.");
  if (on) pause();
  marking = on;
  showMarked(marked);
  if (on) toast("Drag over the measures you want to play.", true);
  else $("toast").classList.add("hidden");
};

$("btn-mark").onclick = () => (marking ? setMarking(false) : marked ? setMarked(null) : setMarking(true));

// number of the measure closest to a point of the screen
const measureNear = (cx, cy) => {
  let best = null;
  let before = 0;
  for (const { overlay, rows } of pages) {
    const box = overlay.getBoundingClientRect();
    for (const row of rows) {
      const far = Math.max(box.top + row.top * box.height - cy, cy - box.top - row.bottom * box.height, 0);
      if (!best || far < best.far) {
        const x = (cx - box.left) / box.width;
        const i = row.bars.slice(1).findIndex((bar) => x < bar);
        best = { far, n: before + (i < 0 ? row.m.length : i + 1) };
      }
      before += row.m.length;
    }
  }
  return best?.n;
};

// Like selecting text: from the measure where the drag starts to the one where it ends,
// on any row or page. With a finger only after pressing "Mark", as it scrolls the sheet.
const listenMarks = (ov) => {
  let drag = null;
  let skipClick = false;

  const update = () => {
    const n = measureNear(drag.x, drag.y);
    drag.range = { a: Math.min(n, drag.n), b: Math.max(n, drag.n) };
    showMarked(drag.range);
  };
  // the sheet scrolls while the drag is held near its top or bottom
  const follow = () => {
    if (!drag?.range) return;
    const box = $("stage").getBoundingClientRect();
    const by = Math.min(drag.y - box.top - 50, 0) || Math.max(drag.y - box.bottom + 50, 0);
    if (by) {
      $("stage").scrollTop += clamp(by / 4, -14, 14);
      update();
    }
    requestAnimationFrame(follow);
  };
  const begin = (e) => {
    ov.setPointerCapture(e.pointerId);
    update();
    requestAnimationFrame(follow);
  };

  ov.addEventListener("pointerdown", (e) => {
    skipClick = false;
    if (drag || editing || e.button || !(marking || e.pointerType === "mouse")) return;
    const n = measureNear(e.clientX, e.clientY);
    if (!n) return;
    drag = { id: e.pointerId, n, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
    if (marking) begin(e);
  });
  ov.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.range) update();
    else if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 10) begin(e);
  });
  const finish = (e) => {
    if (drag?.id !== e.pointerId) return;
    const { range } = drag;
    drag = null;
    if (!range) return;
    skipClick = true;
    if (e.type === "pointerup") setMarked(range);
    else showMarked(marked);
  };
  ov.addEventListener("pointerup", finish);
  ov.addEventListener("pointercancel", finish);
  // the end of a drag isn't a click on a measure
  ov.addEventListener("click", (e) => skipClick && e.stopImmediatePropagation(), true);
};

/* ================= Fixing measures ================= */

const HINTS = {
  adjust: "Drag barlines and row edges. Tap a measure or barline for its options.",
  bar: "Tap inside a row where a barline is missing.",
  row: "Drag a box around a row of music.",
};

const setTool = (name) => {
  tool = name;
  closePop();
  document.querySelectorAll(".tool").forEach((b) => b.classList.toggle("active", b.dataset.tool === name));
  $("edit-hint").textContent = HINTS[name];
  refresh();
};

const setEditing = (on) => {
  if (on) pause();
  if (marked && on !== editing) return keepPlace(() => switchEditing(on));
  switchEditing(on);
};

const switchEditing = (on) => {
  editing = on;
  if (marking) $("toast").classList.add("hidden");
  marking = false;
  document.body.classList.toggle("editing", on);
  $("editbar").classList.toggle("hidden", !on);
  $("btn-edit").classList.toggle("active", on);
  $("btn-edit").textContent = on ? "Done" : "Fix measures";
  $("btn-edit").setAttribute("aria-pressed", on);
  setTool("adjust");
};

const splitMeasure = (row, i, x) => {
  const m = row.m[i];
  const right = {};
  if (m.re) {
    right.re = true;
    delete m.re;
  }
  row.bars.splice(i + 1, 0, x);
  row.m.splice(i + 1, 0, right);
};

const removeBar = (p, r, i) => {
  const row = pages[p].rows[r];
  if (row.m.length === 1) pages[p].rows.splice(r, 1);
  else {
    row.bars.splice(i, 1);
    if (i === 0) row.m.shift();
    else if (i === row.m.length) row.m.pop();
    else {
      const [gone] = row.m.splice(i, 1);
      if (gone.re) row.m[i - 1].re = true;
    }
  }
  changed();
};

const listenPage = (page, p) => {
  const ov = page.overlay;
  listenMarks(ov);
  let drag = null;
  const at = (e) => {
    const b = ov.getBoundingClientRect();
    return { x: clamp((e.clientX - b.left) / b.width, 0, 1), y: clamp((e.clientY - b.top) / b.height, 0, 1) };
  };

  ov.addEventListener("pointerdown", (e) => {
    if (!editing || e.button) return;
    closePop();
    const start = at(e);
    const { bar, edge } = e.target.dataset;
    if (tool === "row") drag = { start, box: div("draft", {}, ov) };
    else if (bar) drag = { bar: bar.split("-").map(Number), el: e.target };
    else if (edge) drag = { edge: edge.split("-"), el: e.target };
    else return;
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    ov.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  ov.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 4) return;
    drag.moved = true;
    const q = at(e);
    if (drag.box) {
      drag.rect = {
        left: Math.min(q.x, drag.start.x),
        top: Math.min(q.y, drag.start.y),
        width: Math.abs(q.x - drag.start.x),
        height: Math.abs(q.y - drag.start.y),
      };
      for (const k in drag.rect) drag.box.style[k] = drag.rect[k] * 100 + "%";
    } else if (drag.bar) {
      const [r, i] = drag.bar;
      const bars = page.rows[r].bars;
      bars[i] = clamp(q.x, (bars[i - 1] ?? -0.005) + 0.005, (bars[i + 1] ?? 1.005) - 0.005);
      drag.el.style.left = bars[i] * 100 + "%";
    } else {
      const [r, side] = drag.edge;
      const row = page.rows[r];
      row[side] = side === "top" ? Math.min(q.y, row.bottom - 0.01) : Math.max(q.y, row.top + 0.01);
      drag.el.style.top = row[side] * 100 + "%";
    }
  });

  const finish = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.box) {
      d.box.remove();
      const b = d.rect;
      if (!b || b.width < 0.05 || b.height < 0.01) return;
      page.rows.push({ top: b.top, bottom: b.top + b.height, bars: [b.left, b.left + b.width], m: [{}] });
      page.rows.sort((a, c) => a.top - c.top);
      changed();
      const r = page.rows.findIndex((row) => row.top === b.top);
      setTool("adjust");
      measureMenu(p, r, 0, e.clientX, e.clientY);
    } else if (d.moved) changed();
    else if (d.bar) barMenu(p, ...d.bar, e.clientX, e.clientY);
  };
  ov.addEventListener("pointerup", finish);
  ov.addEventListener("pointercancel", finish);

  ov.addEventListener("click", (e) => {
    const id = e.target.dataset.m;
    if (!id) return;
    const [r, i] = id.split("-").map(Number);
    if (!editing) {
      const entry = timeline.find((t) => t.p === p && t.r === r && t.i === i);
      if (entry) seek(entry.t);
      else if (marked) toast('Only the marked measures play. Press "Unmark" to play them all.');
    } else if (tool === "bar") {
      const row = page.rows[r];
      const { x } = at(e);
      if (x - row.bars[i] < 0.005 || row.bars[i + 1] - x < 0.005) return;
      splitMeasure(row, i, x);
      changed();
    } else if (tool === "adjust") measureMenu(p, r, i, e.clientX, e.clientY);
  });
};

const pop = $("pop");
const closePop = () => pop.classList.add("hidden");

const openPop = (html, x, y) => {
  pop.innerHTML = html;
  pop.classList.remove("hidden");
  pop.style.left = clamp(x, 8, Math.max(8, innerWidth - pop.offsetWidth - 8)) + "px";
  pop.style.top = clamp(y + 10, 8, Math.max(8, innerHeight - pop.offsetHeight - 8)) + "px";
};

// the (i) beside Notes: shown on hover, keyboard focus or a tap
const tip = $("tip");
const info = $("notes-info");
const closeTip = () => tip.classList.add("hidden");
const openTip = () => {
  tip.classList.remove("hidden");
  const at = info.getBoundingClientRect();
  const x = at.left + at.width / 2 - tip.offsetWidth / 2;
  const above = at.top - tip.offsetHeight - 6;
  tip.style.left = clamp(x, 8, Math.max(8, innerWidth - tip.offsetWidth - 8)) + "px";
  tip.style.top = (above >= 8 ? above : at.bottom + 6) + "px";
};
info.onclick = info.onfocus = openTip;
info.onblur = closeTip;
info.onpointerenter = (e) => e.pointerType === "mouse" && openTip();
info.onpointerleave = (e) => e.pointerType === "mouse" && closeTip();
document.addEventListener("pointerdown", (e) => !info.contains(e.target) && closeTip());
document.addEventListener("scroll", closeTip, true);
addEventListener("resize", closeTip);

const barMenu = (p, r, i, x, y) => {
  openPop(`<b>Barline</b><button class="btn" id="p-del">Delete barline</button>`, x, y);
  $("p-del").onclick = () => {
    closePop();
    removeBar(p, r, i);
  };
};

const measureMenu = (p, r, i, x, y) => {
  const row = pages[p].rows[r];
  const m = row.m[i];
  const entry = timeline.find((t) => t.p === p && t.r === r && t.i === i);
  openPop(
    `<b>Measure ${entry.n}</b>
    <label>Beats <input type="number" id="p-beats" min="0.5" max="32" step="0.5" value="${m.beats || ""}" placeholder="${entry.beats}"></label>
    <label>Only this measure <input type="checkbox" id="p-only" ${m.only || !m.beats ? "checked" : ""}></label>
    <label>Tempo from here <input type="number" id="p-bpm" min="20" max="400" value="${m.bpm || ""}" placeholder="${Math.round(60 / entry.spb)}"></label>
    <label>Repeat starts here |: <input type="checkbox" id="p-rs" ${m.rs ? "checked" : ""}></label>
    <label>Repeat ends here :| <input type="checkbox" id="p-re" ${m.re ? "checked" : ""}></label>
    <label>First ending starts here <input type="checkbox" id="p-v1" ${m.v1 ? "checked" : ""}></label>
    <label>Split into equal measures <input type="number" id="p-split" min="1" max="20" value="1"></label>
    <button class="btn primary" id="p-ok">Apply</button>
    <button class="btn" id="p-del">Delete whole row</button>`,
    x,
    y
  );
  $("p-ok").onclick = () => {
    const beats = parseFloat($("p-beats").value);
    const bpm = parseFloat($("p-bpm").value);
    const next = {};
    if (beats > 0) {
      next.beats = clamp(beats, 0.5, 32);
      if ($("p-only").checked) next.only = true;
    }
    if (bpm > 0) next.bpm = clamp(bpm, 20, 400);
    if ($("p-rs").checked) next.rs = true;
    if ($("p-re").checked) next.re = true;
    if ($("p-v1").checked) next.v1 = true;
    row.m[i] = next;
    const parts = clamp(Math.round($("p-split").value) || 1, 1, 20);
    const from = row.bars[i];
    const width = row.bars[i + 1] - from;
    for (let k = 1; k < parts; k++) splitMeasure(row, i + k - 1, from + (width * k) / parts);
    closePop();
    changed();
  };
  $("p-del").onclick = () => {
    pages[p].rows.splice(r, 1);
    closePop();
    changed();
  };
};

/* ================= Controls ================= */

let toastTimer;
function toast(text, stay) {
  $("toast").textContent = text;
  $("toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  if (!stay) toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 6000);
}

const choose = () => chooseFiles($("file-input"), { "application/pdf": [".pdf"], ...IMAGES }, openFiles);
$("btn-open").onclick = () => choose();
showRecent();
$("btn-open-big").onclick = () => choose();
$("file-input").onchange = (e) => {
  openFiles(e.target.files);
  e.target.value = "";
};

$("btn-pages").onclick = async () => {
  pause();
  closePop();
  const id = loadId;
  const now = pages.map((p) => p.num);
  const picked = await pickPages(sources, now, readSaved(saveKey, sources.length), true);
  if (!picked || id !== loadId) return;
  const { list, chosen, details } = picked;
  if (list.length !== sources.length || chosen.join() !== now.join()) loadPages(list, chosen, details);
  else {
    store(details);
    showName();
    showRecent();
  }
};

// back to the start, where the recent sheets are
$("btn-home").onclick = () => {
  loadId++; // whatever was being opened stops
  pause();
  closePop();
  $("toast").classList.add("hidden");
  closeSources(sources);
  sources = [];
  pages = [];
  marked = null;
  saveKey = "";
  pos = 0;
  setEditing(false);
  $("pages").innerHTML = "";
  $("file-name").textContent = "";
  $("player").classList.add("hidden");
  $("btn-pages").classList.add("hidden");
  $("btn-edit").disabled = true;
  $("empty").classList.remove("hidden");
  $("stage").scrollTo(0, 0);
  showRecent(0);
};

$("btn-edit").disabled = true;
$("btn-edit").onclick = () => setEditing(!editing);
document.querySelectorAll(".tool").forEach((b) => (b.onclick = () => setTool(b.dataset.tool)));
$("btn-detect").onclick = () => {
  if (!confirm("Detect the measures again? Your corrections on this sheet will be lost.")) return;
  pages.forEach((pg) => (pg.rows = detectRows(pg.canvas)));
  closePop();
  changed();
};

$("btn-play").onclick = () => (playing ? pause() : play());
$("btn-start").onclick = () => {
  seek(0);
  if (marked && !editing) showRow(timeline[0], "smooth");
  else $("stage").scrollTo({ top: 0, behavior: "smooth" });
};
$("btn-loop").onclick = () => {
  looping = !looping;
  $("btn-loop").classList.toggle("active", looping);
  $("btn-loop").setAttribute("aria-pressed", looping);
};
$("countloop").onchange = () => {
  if (!playing) return;
  // the next lap may be prepared already: undo it, unless it has begun to sound. Then it changes one lap later.
  if ((clickLap > 0 && nextClick) || (soundLap > 0 && nextSound)) return;
  if (clickLap > 0) [clickLap, nextClick] = [0, clicks.length];
  if (soundLap > 0) [soundLap, nextSound] = [0, sounds.length];
  setLapCount();
};
$("seek").oninput = (e) => seek(parseFloat(e.target.value));

// a new tempo keeps the place in the music, not the second
const retime = () => {
  if (!pages.length) return;
  pause();
  const k = timeline.indexOf(entryAt(pos));
  const part = k >= 0 ? (pos - timeline[k].t) / timeline[k].dur : 0;
  buildTimeline();
  if (k >= 0) pos = timeline[k].t + part * timeline[k].dur;
  changed();
};
for (const id of ["bpm", "beats"])
  $(id).onchange = () => {
    $(id).value = id === "bpm" ? globalBpm() : globalBeats();
    retime();
  };

let lastSpeed = speed();
$("speed").onchange = () => {
  const s = speed();
  if (playing) {
    // where the old speed had brought us
    pos = anchorPos + ((performance.now() - anchorTime) / 1000) * lastSpeed;
    anchor();
  }
  lastSpeed = s;
  showPosition();
};
$("notes").onchange = (e) => {
  if (!pages.length) return;
  if (e.target.checked) readNotes();
  else {
    refresh();
    silence();
  }
};
$("zoom").oninput = (e) => $("pages").style.setProperty("--zoom", e.target.value / 100);

/* ---- design for the TCL NXTPAPER 14 tablet ---- */

const setTablet = (on) => {
  document.body.classList.toggle("nxt", on);
  $("btn-tablet").classList.toggle("active", on);
  $("btn-tablet").setAttribute("aria-pressed", on);
  document.querySelector("meta[name=theme-color]").content = on ? "#f7f4ec" : "#23202b";
};
const wantsTablet = () => {
  try {
    const saved = localStorage.getItem("sheethelper-tablet");
    if (saved) return saved === "on";
  } catch {
    // storage blocked: go by the screen
  }
  // never chosen: on by itself if the screen is an Android one of 2400 x 1600
  const sides = [screen.width, screen.height].map((v) => v * devicePixelRatio).sort((a, b) => a - b);
  return /Android/.test(navigator.userAgent) && Math.abs(sides[0] - 1600) < 12 && Math.abs(sides[1] - 2400) < 12;
};
setTablet(wantsTablet());
$("btn-tablet").onclick = () => {
  const on = !document.body.classList.contains("nxt");
  setTablet(on);
  if (!on && document.fullscreenElement) document.exitFullscreen();
  try {
    localStorage.setItem("sheethelper-tablet", on ? "on" : "off");
  } catch {
    // it just won't be remembered
  }
};
$("btn-full").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => toast("Full screen isn't available here."));
};
document.addEventListener("fullscreenchange", () => {
  const on = Boolean(document.fullscreenElement);
  $("btn-full").textContent = on ? "Exit full screen" : "Full screen";
  $("btn-full").setAttribute("aria-pressed", on);
});
// turning the tablet keeps the current row in view
matchMedia("(orientation: portrait)").addEventListener("change", () => {
  closePop();
  const e = entryAt(Math.max(pos, 0));
  if (e) requestAnimationFrame(() => showRow(e, "instant"));
});

document.addEventListener("keydown", (e) => {
  if ($("picker").open) return;
  if (e.key === "Escape") {
    closePop();
    closeTip();
  }
  if (!pages.length || e.target.matches("input:not([type=range]):not([type=checkbox]), select")) return;
  if (e.key === " ") {
    e.preventDefault();
    if (!e.repeat) playing ? pause() : play();
  } else if (e.key === "Home") {
    e.preventDefault();
    $("btn-start").click();
  } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !editing && timeline.length) {
    e.preventDefault();
    const k = timeline.indexOf(entryAt(Math.max(pos, 0))) + (e.key === "ArrowRight" ? 1 : -1);
    seek(timeline[clamp(k, 0, timeline.length - 1)].t);
  }
});
// a focused button would also react to the space bar on release
document.addEventListener("keyup", (e) => {
  if (e.key === " " && pages.length && !$("picker").open && e.target.matches("button") && !pop.contains(e.target)) e.preventDefault();
});

const stage = $("stage");
document.addEventListener("dragover", (e) => {
  e.preventDefault();
  stage.classList.add("drop");
});
document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) stage.classList.remove("drop");
});
document.addEventListener("drop", async (e) => {
  e.preventDefault();
  stage.classList.remove("drop");
  const files = [...e.dataTransfer.files];
  // has to be asked for before anything else happens
  const asked = [...e.dataTransfer.items].filter((i) => i.kind === "file").map((i) => i.getAsFileSystemHandle?.());
  const found = await Promise.all(asked).catch(() => []);
  files.forEach((file, i) => found[i]?.kind === "file" && places.set(file, found[i]));
  openFiles(files);
});
