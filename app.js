/* VEER_CF_LAZY_JSON_START */
;(function(){
  if(location.protocol === "https:" || (location.protocol === "http:" && location.hostname !== "127.0.0.1" && location.hostname !== "localhost")){
    try{
      if(typeof PROXY_BASE !== "undefined") PROXY_BASE = location.origin;
      if(typeof localProxyAlive !== "undefined") localProxyAlive = true;
    }catch(e){}
    fetch(location.origin + "/api/health", { cache: "no-store" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => { try{ localProxyAlive = !!(d && d.ok); }catch(e){} })
      .catch(() => { try{ localProxyAlive = false; }catch(e){} });
  }

  const __V_HASH = "26981740";
  const __vMem = Object.create(null);
  const __vFilePend = Object.create(null);
  let __vManifestP = null;

  function getManifest(){
    if(!__vManifestP){
      __vManifestP = fetch("./chunks_manifest.json?v=" + __V_HASH)
        .then(r => { if(!r.ok) throw new Error("manifest " + r.status); return r.json(); })
        .catch(err => { __vManifestP = null; throw err; });
    }
    return __vManifestP;
  }

  window.__veerFetchExtKey = async function(key, wantObj){
    if(Object.prototype.hasOwnProperty.call(__vMem, key)){
      return wantObj ? __vMem[key] : JSON.stringify(__vMem[key]);
    }
    const mf = await getManifest();
    const fn = mf && mf.map && mf.map[key];
    if(!fn) throw new Error("No JSON chunk mapped for " + key);

    if(!__vFilePend[fn]){
      __vFilePend[fn] = fetch("./" + fn + "?v=" + __V_HASH)
        .then(r => { if(!r.ok) throw new Error(fn + " " + r.status); return r.json(); })
        .then(pack => {
          if(pack && typeof pack === "object"){
            for(const k of Object.keys(pack)){
              __vMem[k] = pack[k];
            }
          }
          return pack;
        })
        .catch(err => {
          delete __vFilePend[fn];
          throw err;
        });
    }
    await __vFilePend[fn];
    if(!Object.prototype.hasOwnProperty.call(__vMem, key)){
      throw new Error("Key missing inside " + fn + ": " + key);
    }
    return wantObj ? __vMem[key] : JSON.stringify(__vMem[key]);
  };
})();
/* VEER_CF_LAZY_JSON_END */

let SITE = "", THUMBS = {}, OFFLINE_BATCHES = [], LIVE_NEW = [], ALL_BATCHES = [];
let filteredBatches = [], renderedCount = 0;
let curBatch = null, curCat = "All Batches", curTab = "lec", curTopic = null;
let liveSource = "direct", localProxyAlive = false;
let curTopicClasses = [], curLecIdx = -1, curLecKey = "";
let renderedTopicsBatchId = "", renderedLecKey = "", renderedOvBatchId = "", renderedShBatchId = "";
let playerOpen = false, playerPushed = false, pendingPops = 0;
let curRoute = { view: "home" };
let thumbsBankLoaded = false, thumbsBankPromise = null;
const loadedChunks = new Map();
const chunkPromises = new Map();
const LOCAL_BRIDGE = "http://127.0.0.1:8080";
const scrollSaved = {};
const preconnectedHosts = new Set(["selectionwayrecordedmp4.hranker.com","selectionwayrecorded.hranker.com","selectionwaylive.hranker.com"]);
const CATS = ["All Batches","SSC","Railway","Maths Special","Reasoning","English","GS & Science","UP Exams"];

function showToast(msg, ms){
  const t = document.getElementById("veerToast");
  if(!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.remove("show"), ms || 2000);
}
function safeGet(k){ try{ return localStorage.getItem(k) || ""; }catch(e){ return ""; } }
function safeSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
function esc(s){ return String(s || "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function normUrl(u){
  u = String(u || "").trim();
  if(!u) return "";
  u = u.replace(/^https?:\/\//i, m => m.toLowerCase());
  if(u.startsWith("//")) u = "https:" + u;
  return u;
}
function preconnectFor(url){
  try{
    const u = new URL(url);
    if(preconnectedHosts.has(u.host)) return;
    preconnectedHosts.add(u.host);
    const l = document.createElement("link");
    l.rel = "preconnect"; l.href = u.origin; l.crossOrigin = "anonymous";
    document.head.appendChild(l);
  }catch(e){}
}
function makeShieldToken(){
  const e = Date.now(), t = `${e}:SW_APP_SHIELD_2026_X:${navigator.userAgent.slice(0,32)}`;
  let n = 0; for(let i=0;i<t.length;i++) n = ((n<<5)-n+t.charCodeAt(i))|0;
  return btoa(`${e}:${Math.abs(n).toString(16).padStart(8,"0")}`).replace(/=/g,"");
}
function shieldHeaders(){
  return {"Cache-Control":"no-cache","x-requested-with":"SelectionWayApp","x-shield-token":makeShieldToken()};
}
function withFreshSt(url){
  if(!url) return "#";
  if(!url.includes("/api/pdf")) return url;
  try{
    const u = new URL(url, SITE);
    u.searchParams.set("_st", makeShieldToken());
    return u.href;
  }catch(err){ return url; }
}
function openPdfDirect(ev, rawUrl){
  ev.preventDefault();
  window.open(withFreshSt(rawUrl), "_blank", "noopener");
}
function getThumb(tk){ return tk ? (THUMBS[tk] || (tk.startsWith("http") ? tk : "")) : ""; }
function onThumbOk(el){
  el.classList.add("loaded");
  const ph = el.parentElement && el.parentElement.querySelector(".veer-ph");
  if(ph) ph.style.opacity = "0";
}

async function fetchJsonTimeout(url, opts, ms){
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = ctrl ? setTimeout(() => ctrl.abort(), ms || 4000) : null;
  try{
    const res = await fetch(url, Object.assign({}, opts || {}, ctrl ? { signal: ctrl.signal } : {}));
    if(!res.ok) throw new Error("HTTP " + res.status);
    const txt = await res.text();
    if(!txt || txt.trim().startsWith("<")) throw new Error("Non-JSON");
    return JSON.parse(txt);
  }finally{ if(t) clearTimeout(t); }
}

function waitDomReady(){
  return document.readyState === "loading"
    ? new Promise(r => document.addEventListener("DOMContentLoaded", r, { once: true }))
    : Promise.resolve();
}

async function decodeGzipScriptTag(id){
  {
    const __va = id;
    let __vraw = "";
    if(__va && typeof __va === "object" && "textContent" in __va) __vraw = String(__va.textContent || "").trim();
    else {
      const __s = String(__va == null ? "" : __va).trim();
      if(__s.startsWith("VEER_EXT:")) __vraw = __s;
      else {
        const __el = (__s ? document.getElementById(__s) : null);
        __vraw = __el ? String(__el.textContent || "").trim() : __s;
      }
    }
    if(__vraw.startsWith("VEER_EXT:")) return await window.__veerFetchExtKey(__vraw.slice(9), true);
  }

  await waitDomReady();
  const el = document.getElementById(id);
  const b64 = el ? el.textContent.trim() : "";
  if(!b64) return null;
  try{
    const resp = await fetch("data:application/octet-stream;base64," + b64);
    const ds = new DecompressionStream("gzip");
    return JSON.parse(await new Response(resp.body.pipeThrough(ds)).text());
  }catch(e){
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream("gzip");
    return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).text());
  }
}

function ensureThumbBank(){
  if(thumbsBankLoaded) return Promise.resolve();
  if(thumbsBankPromise) return thumbsBankPromise;
  thumbsBankPromise = decodeGzipScriptTag("veerThumbBank").then(obj => {
    if(obj) Object.assign(THUMBS, obj);
    thumbsBankLoaded = true;
    document.querySelectorAll(".bthumb[data-tk]").forEach(box => {
      if(box.querySelector("img")) return;
      const th = getThumb(box.dataset.tk);
      if(!th) return;
      const img = document.createElement("img");
      img.className = "thumb-img";
      img.loading = "lazy";
      img.decoding = "async";
      img.onload = () => onThumbOk(img);
      img.onerror = () => img.remove();
      img.src = th;
      box.appendChild(img);
    });
  }).catch(() => { thumbsBankLoaded = true; });
  return thumbsBankPromise;
}

async function ensureBatchLoaded(b){
  if(!b || b.classes !== null) return;
  if(b.isNew){
    await fetchLiveBatchDetails(b);
    return;
  }
  const ci = b.ci;
  if(ci === undefined || ci === null){ b.classes = []; b.sheets = []; return; }
  if(!loadedChunks.has(ci)){
    if(!chunkPromises.has(ci)){
      chunkPromises.set(ci, decodeGzipScriptTag("veerChunk" + ci).then(map => {
        loadedChunks.set(ci, map || {});
        return map || {};
      }).catch(() => { loadedChunks.set(ci, {}); return {}; }));
    }
    await chunkPromises.get(ci);
  }
  const map = loadedChunks.get(ci) || {};
  const det = map[String(b.id)];
  if(det){
    b.desc = det[0] || "";
    b.highlights = det[1] || [];
    b.classes = det[2] || [];
    b.sheets = det[3] || [];
    b.live = det[4] || [];
  }else{
    b.classes = []; b.sheets = []; b.live = [];
  }
}

/* ===== INSTANT 1-STEP NAVIGATION ===== */
function routeKey(rt){
  if(!rt || rt.view === "home") return "home";
  if(rt.view === "topic") return `topic:${rt.b}:${rt.tp}`;
  return `batch:${rt.b}:${rt.tab || "ov"}`;
}
function routeHash(rt){
  if(!rt || rt.view === "home") return "#";
  if(rt.view === "topic") return `#b=${encodeURIComponent(rt.b)}&tab=lec&tp=${encodeURIComponent(rt.tp)}`;
  return `#b=${encodeURIComponent(rt.b)}&tab=${rt.tab || "ov"}`;
}
function parseHashRoute(h){
  h = h || location.hash || "#";
  if(!h.startsWith("#b=")) return { view: "home" };
  const qs = new URLSearchParams(h.slice(1));
  const b = qs.get("b") || "", tab = qs.get("tab") || "ov", tp = qs.get("tp") || "";
  if(!b) return { view: "home" };
  if(tab === "lec" && tp) return { view: "topic", b, tab: "lec", tp };
  return { view: "batch", b, tab };
}
function saveCurrentScroll(){ scrollSaved[routeKey(curRoute)] = window.scrollY || 0; }
function restoreRouteScroll(rt){
  const y = scrollSaved[routeKey(rt)] || 0;
  window.scrollTo(0, y);
  requestAnimationFrame(() => window.scrollTo(0, y));
}
function safePushState(st, hash){
  try{ history.pushState(st, "", hash); }catch(e){ try{ location.hash = hash; }catch(e2){} }
}
function safeReplaceState(st, hash){
  try{ history.replaceState(st, "", hash); }catch(e){}
}
function goForward(nextRoute){
  saveCurrentScroll();
  safePushState(nextRoute, routeHash(nextRoute));
  applyRoute(nextRoute, false);
}
function goBackStep(){
  if(playerOpen){ closePlayer(true); return; }
  saveCurrentScroll();
  let target = { view: "home" };
  if(curRoute.view === "topic") target = { view: "batch", b: curRoute.b, tab: "lec" };
  else if(curRoute.view === "batch") target = { view: "home" };
  else return;
  applyRoute(target, true);
  pendingPops++;
  setTimeout(() => { if(pendingPops > 0) pendingPops--; }, 260);
  try{ history.back(); }catch(e){}
}
window.addEventListener("popstate", (ev) => {
  if(pendingPops > 0){ pendingPops--; return; }
  if(playerOpen){ playerPushed = false; closePlayer(false); return; }
  saveCurrentScroll();
  const st = (ev.state && ev.state.view) ? ev.state : parseHashRoute(location.hash);
  if(st.view === "player"){
    applyRoute(st.tp ? { view: "topic", b: st.b, tab: "lec", tp: st.tp } : { view: "home" }, true);
    return;
  }
  applyRoute(st, true);
});

async function applyRoute(rt, isBack){
  if(playerOpen) closePlayer(false);
  curRoute = rt;
  if(rt.view === "home"){
    curBatch = null; curTopic = null;
    document.getElementById("batchView").classList.add("hidden");
    document.getElementById("backBtn").classList.add("hidden");
    document.getElementById("homeView").classList.remove("hidden");
    document.getElementById("topTitle").textContent = "SELECTION WAY";
    document.getElementById("topSub").classList.add("hidden");
    if(!document.getElementById("batchGrid").children.length) resetBatchGrid(false);
    restoreRouteScroll(rt);
    return;
  }
  const b = ALL_BATCHES.find(x => String(x.id) === String(rt.b));
  if(!b){ applyRoute({ view: "home" }, true); return; }

  curBatch = b; curTab = rt.tab || "ov"; curTopic = rt.view === "topic" ? rt.tp : null;
  document.getElementById("homeView").classList.add("hidden");
  document.getElementById("batchView").classList.remove("hidden");
  document.getElementById("backBtn").classList.remove("hidden");

  ["ov","live","lec","sh"].forEach(k => {
    const btn = document.getElementById("t-" + k);
    btn.classList.remove("active","live-active");
    if(k === curTab) btn.classList.add(k === "live" ? "live-active" : "active");
    document.getElementById(k + "Pane").classList.toggle("hidden", k !== curTab);
  });

  const tEl = document.getElementById("topTitle");
  const sEl = document.getElementById("topSub");
  sEl.classList.remove("hidden");
  if(curTab === "lec" && curTopic){
    tEl.textContent = curTopic;
    sEl.textContent = `${curBatch.title} • LECTURES`;
  }else{
    tEl.textContent = curBatch.title;
    sEl.textContent = `${curTab.toUpperCase()} • ${curBatch.title}`;
  }

  // Decode ONLY this batch's tiny chunk (~180 KB, ~30ms)!
  if(b.classes === null) await ensureBatchLoaded(b);
  if(!thumbsBankLoaded && b.tk && !THUMBS[b.tk]) ensureThumbBank().then(() => { if(curTab === "ov") renderOverview(true); });

  if(curTab === "ov") renderOverview(false);
  else if(curTab === "live") renderLive();
  else if(curTab === "lec"){ if(curTopic) renderTopicLectures(false); else renderTopics(); }
  else if(curTab === "sh") renderSheets();

  if(isBack) restoreRouteScroll(rt);
  else window.scrollTo(0, 0);
}

function setTab(t){
  if(!curBatch) return;
  saveCurrentScroll();
  const next = { view: "batch", b: curBatch.id, tab: t };
  safeReplaceState(next, routeHash(next));
  applyRoute(next, false);
}

/* ===== PROGRESSIVE SUPERFAST BATCH GRID ===== */
function matchCat(b){
  if(curCat === "All Batches") return true;
  const txt = (b.title + " " + b.cat + " " + b.faculty).toLowerCase();
  if(curCat === "SSC") return /ssc|cgl|chsl|mts|selection batch/.test(txt);
  if(curCat === "Railway") return /rail|ntpc|alp|rrb/.test(txt);
  if(curCat === "Maths Special") return txt.includes("math");
  if(curCat === "Reasoning") return txt.includes("reason");
  if(curCat === "English") return /english|vocab/.test(txt);
  if(curCat === "GS & Science") return /gs|science|gk/.test(txt);
  if(curCat === "UP Exams") return /up|upsi|police/.test(txt);
  return true;
}

function makeBatchCardEl(b){
  const card = document.createElement("div");
  card.className = "bcard" + (b.isNew ? " is-new" : "");
  card.dataset.bid = b.id;
  const th = getThumb(b.tk);
  const lecCnt = b.classes ? b.classes.length : (b.clsCount || 0);
  const pr = b.price ? `&#8377;${b.price}` : `${lecCnt} Lec`;
  card.innerHTML = `
    <div class="bthumb" data-tk="${esc(b.tk||"")}">
      <div class="veer-ph"${th ? ' style="opacity:0"' : ""}><span>VEER</span></div>
      ${th ? `<img class="thumb-img loaded" src="${esc(th)}" loading="lazy" decoding="async" onerror="this.remove()">` : ""}
      <span class="badge-tl ${b.isNew?"badge-new":"badge-off"}">${b.isNew?"NEW • LIVE":"Veer Free Batch"}</span>
      <span class="cnt-chip">${lecCnt} Lec</span>
    </div>
    <div class="bbody">
      <div class="btitle">${esc(b.title)}</div>
      <div class="bfac">By ${esc(b.faculty)}</div>
      <div class="bprice-row"><span class="bprice-lbl">TUITION / PRICE</span><span class="bprice-val">${pr}</span></div>
      <div class="access-btn">ACCESS BATCH &rarr;</div>
    </div>`;
  return card;
}

function appendMoreBatches(count){
  if(renderedCount >= filteredBatches.length) return;
  if(!thumbsBankLoaded) ensureThumbBank();
  const grid = document.getElementById("batchGrid");
  const frag = document.createDocumentFragment();
  const end = Math.min(renderedCount + (count || 24), filteredBatches.length);
  for(let i = renderedCount; i < end; i++) frag.appendChild(makeBatchCardEl(filteredBatches[i]));
  grid.appendChild(frag);
  renderedCount = end;
}

function resetBatchGrid(keepPrerender){
  const q = document.getElementById("batchSearch").value.toLowerCase();
  filteredBatches = ALL_BATCHES.filter(b => matchCat(b) && (b.title.toLowerCase().includes(q) || b.faculty.toLowerCase().includes(q)));
  const grid = document.getElementById("batchGrid");
  if(keepPrerender && !q && curCat === "All Batches" && !LIVE_NEW.length && grid.children.length > 0){
    renderedCount = grid.children.length;
    return;
  }
  grid.innerHTML = "";
  renderedCount = 0;
  appendMoreBatches(24);
}

let searchDebounce = null;
function onBatchSearch(){
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => resetBatchGrid(false), 90);
}
function selectCat(c){
  curCat = c;
  document.querySelectorAll("#catBar .cat-pill").forEach(btn => btn.classList.toggle("active", btn.textContent === c));
  resetBatchGrid(false);
}

function renderOverview(force){
  if(!force && renderedOvBatchId === String(curBatch.id) && document.getElementById("ovPane").innerHTML) return;
  renderedOvBatchId = String(curBatch.id);
  const hl = (curBatch.highlights || []).map(h => `<div class="hl-item"><span class="hl-dot">&#10003;</span><span>${esc(h)}</span></div>`).join("");
  const th = getThumb(curBatch.tk);
  document.getElementById("ovPane").innerHTML = `
    <div class="ov-card">
      <div class="ov-hero">
        <div class="veer-ph"${th ? ' style="opacity:0"' : ""}><span>VEER</span></div>
        ${th ? `<img class="thumb-img loaded" src="${esc(th)}" onerror="this.remove()">` : ""}
      </div>
      <div class="ov-h">COURSE OVERVIEW</div>
      <div class="ov-desc">"${esc(curBatch.desc || "Live & Recorded Classes • PDF Notes • Practice Sheets")}"</div>
      <div class="hl-grid">${hl}</div>
      <div class="fac-card">
        <div class="fac-ico">SW</div>
        <div>
          <div style="font-size:13px;font-weight:800;text-transform:uppercase">${esc(curBatch.faculty)}</div>
          <div style="font-size:11px;color:var(--gold2);font-weight:600;margin-top:2px">${(curBatch.classes||[]).length} Lectures • ${(curBatch.sheets||[]).length} Sheets</div>
        </div>
      </div>
    </div>`;
}

function renderLive(){
  const pane = document.getElementById("livePane");
  const lv = curBatch.live || [];
  if(!lv.length){
    pane.innerHTML = `<div style="background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:42px 16px;text-align:center"><div style="font-size:30px;margin-bottom:6px">&#128225;</div><div style="font-size:14px;font-weight:800">NO LIVE CLASSES</div></div>`;
    return;
  }
  pane.innerHTML = "";
  const list = document.createElement("div"); list.className = "topic-list";
  lv.forEach(x => {
    const r = document.createElement("div"); r.className = "topic-row";
    r.onclick = () => playClass([x[0], "Live", x[1], x[2].includes(".m3u8") ? x[2] : "", x[2].includes(".m3u8") ? [] : [["Play", x[2]]], ""], [], -1);
    r.innerHTML = `<div class="topic-ico">&#9654;</div><div class="topic-info"><div class="topic-name">${esc(x[0])}</div><div class="topic-cnt">${esc(x[1]||"Live")}</div></div>`;
    list.appendChild(r);
  });
  pane.appendChild(list);
}

function renderTopics(){
  document.getElementById("topicListView").classList.remove("hidden");
  document.getElementById("topicLecView").classList.add("hidden");
  if(renderedTopicsBatchId === String(curBatch.id) && document.getElementById("topicListView").children.length) return;
  renderedTopicsBatchId = String(curBatch.id);
  const counts = {};
  (curBatch.classes || []).forEach(c => { const tp = c[1] || "General"; counts[tp] = (counts[tp] || 0) + 1; });
  const list = document.getElementById("topicListView");
  list.innerHTML = "";
  const frag = document.createDocumentFragment();
  Object.entries(counts).forEach(([tp, cnt]) => {
    const r = document.createElement("div"); r.className = "topic-row";
    r.onclick = () => goForward({ view: "topic", b: curBatch.id, tab: "lec", tp });
    r.innerHTML = `<div class="topic-ico">&#128214;</div><div class="topic-info"><div class="topic-name">${esc(tp)}</div><div class="topic-cnt">${cnt} LECTURES</div></div><span style="color:var(--mut);font-size:18px">&rsaquo;</span>`;
    frag.appendChild(r);
  });
  list.appendChild(frag);
}

function renderTopicLectures(forceRebuild){
  document.getElementById("topicListView").classList.add("hidden");
  document.getElementById("topicLecView").classList.remove("hidden");
  const q = document.getElementById("lecSearch").value.toLowerCase();
  const key = `${curBatch.id}::${curTopic}::${q}`;
  if(!forceRebuild && renderedLecKey === key && document.getElementById("lecGrid").children.length) return;
  renderedLecKey = key;

  const grid = document.getElementById("lecGrid");
  grid.innerHTML = "";
  const items = (curBatch.classes || []).filter(c => (c[1] || "General") === curTopic && (c[0].toLowerCase().includes(q) || c[2].toLowerCase().includes(q)));
  curTopicClasses = items;
  const frag = document.createDocumentFragment();
  items.forEach((c, idx) => {
    const matched = (curBatch.sheets || []).filter(s => s[2] && s[2].toLowerCase() === c[0].toLowerCase());
    const th = getThumb(c[5] || curBatch.tk);
    const card = document.createElement("div");
    card.className = "lec-card";
    card.dataset.lidx = String(idx);
    card.innerHTML = `
      <div class="lec-banner">
        <div class="veer-ph"${th ? ' style="opacity:0"' : ""}><span>VEER</span></div>
        ${th ? `<img class="thumb-img loaded" src="${esc(th)}" loading="lazy" decoding="async" onerror="this.remove()">` : ""}
        ${c[2] ? `<div class="teacher-tag">${esc(c[2])}</div>` : ""}
        <div class="play-circle">&#9654;</div>
      </div>
      <div class="lec-body">
        <div class="lec-title">${esc(c[0])}</div>
        <div class="lec-sub">${esc(c[1])}${c[2] ? " &bull; by " + esc(c[2]) : ""}</div>
        <button class="play-btn">&#9654; PLAY</button>
        ${matched.length ? `<div class="notes-wrap"><div class="notes-lbl">CLASS NOTES:</div><div class="notes-pills">${matched.map((s,i)=>`<a class="pdf-pill" href="${esc(s[3])}" onclick="openPdfDirect(event,'${esc(s[3])}')">&#128196; PDF ${i+1}</a>`).join("")}</div></div>` : ""}
      </div>`;
    frag.appendChild(card);
  });
  grid.appendChild(frag);

  // Pre-warm first 2 HLS lectures into RAM silently
  if(items.length){
    setTimeout(() => {
      items.slice(0, 5).forEach(c => warmLecture(c, false));
    }, 50);
  }
}

function renderSheets(){
  const q = document.getElementById("shSearch").value.toLowerCase();
  const key = `${curBatch.id}::${q}`;
  if(renderedShBatchId === key && document.getElementById("shList").children.length) return;
  renderedShBatchId = key;
  const items = (curBatch.sheets || []).filter(s => s[0].toLowerCase().includes(q) || s[1].toLowerCase().includes(q));
  document.getElementById("shCount").textContent = `ALL PDFS (${items.length})`;
  const list = document.getElementById("shList");
  list.innerHTML = "";
  const frag = document.createDocumentFragment();
  items.slice(0, 400).forEach(s => {
    const r = document.createElement("div"); r.className = "sheet-row";
    r.innerHTML = `
      <div class="sheet-ico">&#128196;</div>
      <div class="sheet-info"><div class="sheet-name">${esc(s[0])}</div><div class="sheet-tp">Topic: ${esc(s[1])}</div></div>
      ${s[3] ? `<a class="open-sheet" href="${esc(s[3])}" onclick="openPdfDirect(event,'${esc(s[3])}')">OPEN SHEET</a>` : `<span style="font-size:11px;color:var(--mut)">N/A</span>`}`;
    frag.appendChild(r);
  });
  list.appendChild(frag);
}

/* ===== TURBO RAM PREFETCH FOR HLS ===== */
const RAM_TEXT = new Map();
const RAM_BIN = new Map();
const RAM_INFLIGHT = new Map();
let ramBinBytes = 0;
const RAM_BIN_MAX = 8 * 1024 * 1024;
let bgAbortCtrl = null;

// Persist CORS-blocked hosts across reloads so 1st click never wastes a failed CORS round-trip
const CORS_BLOCKED_HOSTS = new Set((() => {
  try{
    const a = JSON.parse(safeGet("veer_cors_blocked_v1") || "[]");
    return Array.isArray(a) ? a : [];
  }catch(e){ return []; }
})());

function markCorsBlocked(host){
  if(!host || CORS_BLOCKED_HOSTS.has(host)) return;
  CORS_BLOCKED_HOSTS.add(host);
  try{ safeSet("veer_cors_blocked_v1", JSON.stringify([...CORS_BLOCKED_HOSTS].slice(-30))); }catch(e){}
}
function clearCorsBlocked(host){
  if(!host || !CORS_BLOCKED_HOSTS.has(host)) return;
  CORS_BLOCKED_HOSTS.delete(host);
  try{ safeSet("veer_cors_blocked_v1", JSON.stringify([...CORS_BLOCKED_HOSTS].slice(-30))); }catch(e){}
}

var PROXY_BASE = (location.protocol === "http:" || location.protocol === "https:") ? location.origin : "http://127.0.0.1:8080";
if(location.hostname === "127.0.0.1" || location.hostname === "localhost") localProxyAlive = true;

function getHostOf(u){
  try{ return new URL(u).host.toLowerCase(); }catch(e){ return ""; }
}

function effectiveHlsUrl(rawUrl, forceProxy){
  if(forceProxy && localProxyAlive && rawUrl && rawUrl.startsWith("http") && !rawUrl.startsWith(PROXY_BASE)){
    return PROXY_BASE + "/proxy?url=" + encodeURIComponent(rawUrl);
  }
  return rawUrl;
}

function abortBackgroundWork(){
  if(bgAbortCtrl){
    try{ bgAbortCtrl.abort(); }catch(e){}
    bgAbortCtrl = null;
  }
}

function ramPutBin(url, buf){
  if(!buf || buf.byteLength > 2.2 * 1024 * 1024) return;
  if(RAM_BIN.has(url)){ ramBinBytes -= RAM_BIN.get(url).byteLength; RAM_BIN.delete(url); }
  while(ramBinBytes + buf.byteLength > RAM_BIN_MAX && RAM_BIN.size){
    const fk = RAM_BIN.keys().next().value;
    ramBinBytes -= RAM_BIN.get(fk).byteLength;
    RAM_BIN.delete(fk);
  }
  RAM_BIN.set(url, buf);
  ramBinBytes += buf.byteLength;
}

function ramFetchText(url, signal){
  if(RAM_TEXT.has(url)) return Promise.resolve(RAM_TEXT.get(url));
  if(RAM_INFLIGHT.has(url)) return RAM_INFLIGHT.get(url);
  const p = fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal })
    .then(r => { if(!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(txt => {
      if(RAM_TEXT.size > 48) RAM_TEXT.delete(RAM_TEXT.keys().next().value);
      RAM_TEXT.set(url, txt);
      return txt;
    })
    .finally(() => RAM_INFLIGHT.delete(url));
  RAM_INFLIGHT.set(url, p);
  return p;
}

function ramFetchBin(url, signal){
  if(RAM_BIN.has(url)) return Promise.resolve(RAM_BIN.get(url));
  if(RAM_INFLIGHT.has(url)) return RAM_INFLIGHT.get(url);
  const p = fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal })
    .then(r => { if(!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); })
    .then(buf => { ramPutBin(url, buf); return buf; })
    .finally(() => RAM_INFLIGHT.delete(url));
  RAM_INFLIGHT.set(url, p);
  return p;
}

function parseFirstHlsTargets(txt, baseUrl){
  let mediaUrl = baseUrl, bestBw = Infinity;
  const lines = txt.split(/\r?\n/);
  if(txt.includes("#EXT-X-STREAM-INF")){
    for(let i = 0; i < lines.length; i++){
      if(lines[i].startsWith("#EXT-X-STREAM-INF")){
        const m = lines[i].match(/BANDWIDTH=(\d+)/i);
        const bw = m ? parseInt(m[1], 10) : 9999999;
        let j = i + 1;
        while(j < lines.length && (!lines[j].trim() || lines[j].trim().startsWith("#"))) j++;
        if(j < lines.length && bw < bestBw){
          bestBw = bw;
          try{ mediaUrl = new URL(lines[j].trim(), baseUrl).href; }catch(e){}
        }
      }
    }
    return { isMaster: true, mediaUrl, keyUrl: "", segUrl: "" };
  }
  let keyUrl = "", segUrl = "";
  for(let i = 0; i < lines.length; i++){
    const ln = lines[i].trim();
    if(!keyUrl && ln.includes('URI="')){
      const km = ln.match(/URI="([^"]+)"/);
      if(km){ try{ keyUrl = new URL(km[1], baseUrl).href; }catch(e){} }
    }
    if(!segUrl && ln && !ln.startsWith("#")){
      try{ segUrl = new URL(ln, baseUrl).href; }catch(e){}
    }
    if(keyUrl && segUrl) break;
  }
  return { isMaster: false, mediaUrl: baseUrl, keyUrl, segUrl };
}

// Light manifest warm (for topic top-2) OR deep first-chunk prime (only on actual touch/pointerdown!)
async function prefetchHls(rawUrl, includeFirstSeg){
  if(!rawUrl || !rawUrl.startsWith("http") || !rawUrl.toLowerCase().includes(".m3u8")) return;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if(conn && conn.saveData) return;
  const host = getHostOf(rawUrl);
  const useProxy = localProxyAlive && CORS_BLOCKED_HOSTS.has(host);
  if(!useProxy && CORS_BLOCKED_HOSTS.has(host)) return;

  // On local veersw3 proxy + touchstart, let server keep-alive pool prime manifest+key+1st segment concurrently
  if(includeFirstSeg && useProxy && localProxyAlive){
    fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(rawUrl), { mode: "cors", credentials: "omit" }).catch(() => {});
  }

  const targetUrl = effectiveHlsUrl(rawUrl, useProxy);
  if(!bgAbortCtrl && typeof AbortController !== "undefined") bgAbortCtrl = new AbortController();
  const sig = bgAbortCtrl ? bgAbortCtrl.signal : undefined;

  try{
    const txt = await ramFetchText(targetUrl, sig);
    if(!includeFirstSeg) return;
    let info = parseFirstHlsTargets(txt, targetUrl);
    if(info.isMaster && info.mediaUrl && info.mediaUrl !== targetUrl){
      const mTxt = await ramFetchText(info.mediaUrl, sig);
      info = parseFirstHlsTargets(mTxt, info.mediaUrl);
    }
    if(info.keyUrl) ramFetchBin(info.keyUrl, sig).catch(() => {});
    if(info.segUrl) ramFetchBin(info.segUrl, sig).catch(() => {});
  }catch(e){}
}

function warmLecture(c, deep){
  if(!c) return;
  const u0 = normUrl(c[3] || "");
  if(u0){
    if(extractYtId(u0)){
      preconnectFor("https://www.youtube.com");
      preconnectFor("https://i.ytimg.com");
      preconnectFor("https://s.ytimg.com");
      if(location.origin && /^https?:\/\//i.test(location.origin)) ensureYtApi().catch(() => {});
      return;
    }
    preconnectFor(u0);
    if(u0.toLowerCase().includes(".m3u8")) prefetchHls(u0, !!deep);
  }
  if(c[4] && c[4][0] && c[4][0][1]) preconnectFor(normUrl(c[4][0][1]));
}

function makeRamHlsLoader(){
  const Base = Hls.DefaultConfig.loader;
  return class VeerRamLoader extends Base {
    load(context, config, callbacks){
      const u = context && context.url ? context.url : "";
      const isRange = context && (context.rangeStart !== undefined || context.rangeEnd !== undefined);
      if(!u || isRange) return super.load(context, config, callbacks);
      const wantBin = context.responseType === "arraybuffer";
      const deliver = (data) => {
        const len = wantBin ? data.byteLength : data.length;
        const now = performance.now();
        const stats = {
          aborted: false, loaded: len, total: len, retry: 0, chunkCount: 1,
          bwEstimate: 12000000,
          loading: { start: now, first: now, end: now + 0.4 },
          parsing: { start: 0, end: 0 },
          buffering: { start: 0, first: 0, end: 0 }
        };
        queueMicrotask(() => {
          try{ callbacks.onSuccess({ url: u, data: wantBin ? data.slice(0) : data }, stats, context, null); }
          catch(e){ super.load(context, config, callbacks); }
        });
      };
      if(wantBin && RAM_BIN.has(u)){ deliver(RAM_BIN.get(u)); return; }
      if(!wantBin && RAM_TEXT.has(u)){ deliver(RAM_TEXT.get(u)); return; }
      if(RAM_INFLIGHT.has(u)){
        RAM_INFLIGHT.get(u).then(d => {
          if(wantBin && d instanceof ArrayBuffer) deliver(d);
          else if(!wantBin && typeof d === "string") deliver(d);
          else super.load(context, config, callbacks);
        }).catch(() => super.load(context, config, callbacks));
        return;
      }
      return super.load(context, config, callbacks);
    }
  };
}

/* ===== ULTRA-FAST SINGLE-ENGINE MULTI-FORMAT PLAYER ===== */
let curSrcs = [], curSrcIdx = 0, streamRunId = 0, hlsInst = null;
let stepTimer = null, posSaveTimer = null, loadSpinnerTimer = null;
let manualEngine = "auto", lockedWorkingEng = "", userPickedQuality = false;
let switchSeekTime = 0, stepPlan = [], stepPos = 0, playClickTs = 0;
let antiBufferMode = safeGet("veer_antibuf") === "1";
let stallCleanupFn = null;

let ytApiPromise = null, ytPlayer = null, ytPlayerReady = false, ytActiveRun = 0, ytActiveId = "", ytPlaybackStarted = false, ytUnmuteTimer = null;

window.VEER_PERF = window.VEER_PERF || [];

function recordStartupMetric(engine, quality){
  if(!playClickTs) return 0;
  const ms = Math.max(1, Math.round(performance.now() - playClickTs));
  playClickTs = 0;
  const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "";
  window.VEER_PERF.push({ title: title.slice(0, 50), engine, quality, ms, ts: new Date().toISOString() });
  if(window.VEER_PERF.length > 25) window.VEER_PERF.shift();
  return ms;
}

function getNetProfile(){
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const eff = (c && c.effectiveType) ? String(c.effectiveType).toLowerCase() : "4g";
  const dl = (c && typeof c.downlink === "number" && c.downlink > 0) ? c.downlink : 5;
  const saveData = !!(c && c.saveData);
  const slow = saveData || eff === "slow-2g" || eff === "2g" || eff === "3g" || dl < 1.5;
  const estBps = saveData ? 380000 : (eff === "2g" || eff === "slow-2g") ? 350000 : (eff === "3g" ? 700000 : Math.min(Math.max(Math.round(dl * 750000), 1100000), 3800000));
  return { eff, dl, saveData, slow, estBps };
}

function qualityHeight(label){
  const m = String(label || "").match(/(\d{3,4})\s*p?/i);
  return m ? parseInt(m[1], 10) : 0;
}

function getVid(){ return document.getElementById("vid"); }

function ensureReusableVid(forceFresh){
  let v = getVid();
  if(!v || forceFresh || v._corrupt){
    const nv = document.createElement("video");
    nv.id = "vid";
    nv.controls = true;
    nv.playsInline = true;
    nv.autoplay = true;
    nv.preload = "auto";
    if(v) v.replaceWith(nv);
    else document.getElementById("vstage").prepend(nv);
    bindCinemaVideo(nv);
    return nv;
  }
  if(!v._cin) bindCinemaVideo(v);
  return v;
}

function clearVidHandlers(v){
  if(!v) return;
  v.onerror = null; v.onplaying = null; v.oncanplay = null; v.onloadeddata = null;
  v.onloadedmetadata = null; v.onwaiting = null; v.onstalled = null;
  v.ontimeupdate = null; v.onresize = null;
}

function setVLoad(show, msg, immediate){
  const el = document.getElementById("vidLoad");
  const t = document.getElementById("vidLoadTxt");
  if(t && msg) t.textContent = msg;
  if(loadSpinnerTimer){ clearTimeout(loadSpinnerTimer); loadSpinnerTimer = null; }
  if(!el) return;
  if(!show){
    el.classList.add("hidden");
    return;
  }
  if(immediate){
    el.classList.remove("hidden");
  }else{
    loadSpinnerTimer = setTimeout(() => {
      loadSpinnerTimer = null;
      if(playerOpen && !mediaVisualReady) el.classList.remove("hidden");
    }, 150);
  }
}

function setVFail(show, sub){
  const el = document.getElementById("vidFail");
  if(el) el.classList.toggle("hidden", !show);
  if(sub){ const s = document.getElementById("vidFailSub"); if(s) s.textContent = sub; }
  if(show) showPlayerUi(false);
}

function setVStat(txt, isErr){
  const el = document.getElementById("vstat");
  if(!el) return;
  el.textContent = txt;
  el.style.color = isErr ? "#fb7185" : "#4ade80";
}

function syncAntiBufBtn(){
  const b = document.getElementById("abBtn");
  if(b) b.classList.toggle("on", antiBufferMode);
}

function applyHlsCap(h){
  if(!h || !h.levels || !h.levels.length) return;
  const net = getNetProfile();
  if(!antiBufferMode && !net.saveData){
    h.autoLevelCapping = -1;
    return;
  }
  const maxH = (net.slow && antiBufferMode) ? 360 : 480;
  let capIdx = 0;
  for(let i = 0; i < h.levels.length; i++){
    const ht = h.levels[i].height || 0;
    if(ht > 0 && ht <= maxH) capIdx = i;
  }
  h.autoLevelCapping = capIdx;
  if(!userPickedQuality && h.currentLevel > capIdx) h.nextLevel = capIdx;
}

function toggleAntiBuffer(){
  antiBufferMode = !antiBufferMode;
  safeSet("veer_antibuf", antiBufferMode ? "1" : "0");
  syncAntiBufBtn();
  showToast(antiBufferMode ? "Smooth Mode ON (<=480p Cap)" : "Smooth Mode OFF (Full Auto HD)", 1600);
  if(hlsInst) applyHlsCap(hlsInst);
}

function fmtTime(sec){
  sec = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(sec / 60)}:${sec % 60 < 10 ? "0" : ""}${sec % 60}`;
}

function flashSeek(side){
  const el = document.getElementById(side === "L" ? "seekL" : "seekR");
  if(!el) return;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 450);
}

function isYtSlotActive(){
  const slot = document.getElementById("ytSlot");
  return !!(slot && !slot.classList.contains("hidden"));
}

function seekVid(sec){
  if(isYtSlotActive() && ytPlayer && ytPlayerReady){
    try{
      const cur = typeof ytPlayer.getCurrentTime === "function" ? ytPlayer.getCurrentTime() : 0;
      const dur = typeof ytPlayer.getDuration === "function" ? ytPlayer.getDuration() : 999999;
      ytPlayer.seekTo(Math.max(0, Math.min(dur || 999999, cur + sec)), true);
      flashSeek(sec < 0 ? "L" : "R");
    }catch(e){}
    return;
  }
  const v = getVid();
  if(v && !v.classList.contains("hidden")){
    const dur = isFinite(v.duration) ? v.duration : 999999;
    v.currentTime = Math.max(0, Math.min(dur, (v.currentTime || 0) + sec));
    flashSeek(sec < 0 ? "L" : "R");
  }
}

function restartVid(){
  if(isYtSlotActive() && ytPlayer && ytPlayerReady){
    try{ ytPlayer.seekTo(0, true); ytPlayer.playVideo(); showToast("Restarted from 0:00"); }catch(e){}
    return;
  }
  const v = getVid();
  if(v && !v.classList.contains("hidden")){
    v.currentTime = 0;
    if(curLecKey) safeSet(curLecKey, "0");
    document.getElementById("restartBtn").classList.add("hidden");
    showToast("Restarted from 0:00");
  }
}

function setSpeed(val){
  const spd = parseFloat(val) || 1;
  safeSet("veer_spd", String(spd));
  if(isYtSlotActive() && ytPlayer && ytPlayerReady){
    try{ ytPlayer.setPlaybackRate(Math.min(2, Math.max(0.25, spd))); }catch(e){}
    return;
  }
  const v = getVid();
  if(v) v.playbackRate = spd;
}

function unmuteActive(){
  if(isYtSlotActive() && ytPlayer && ytPlayerReady){
    try{ ytPlayer.unMute(); ytPlayer.playVideo(); }catch(e){}
    const p = document.getElementById("unmutePill");
    if(p) p.classList.add("hidden");
    return;
  }
  const v = getVid();
  if(v){ v.muted = false; v.play().catch(() => {}); }
  const p = document.getElementById("unmutePill");
  if(p) p.classList.add("hidden");
}

async function toggleFull(){
  const modal = document.getElementById("playerModal");
  const v = getVid();
  try{
    if(document.fullscreenElement){
      await document.exitFullscreen();
      try{ screen.orientation.unlock(); }catch(e){}
    }else if(modal && modal.requestFullscreen){
      await modal.requestFullscreen();
      try{ await screen.orientation.lock("landscape"); }catch(e){}
    }else if(v && v.webkitEnterFullscreen){
      v.webkitEnterFullscreen();
    }
  }catch(e){}
}

async function togglePiP(){
  const v = getVid();
  try{
    if(document.pictureInPictureElement) await document.exitPictureInPicture();
    else if(v && v.requestPictureInPicture && !v.classList.contains("hidden")) await v.requestPictureInPicture();
    else showToast("PiP sirf HLS/Native video mein chalta hai");
  }catch(e){ showToast("PiP available nahi hai"); }
}

function stepLecture(delta){
  if(!curTopicClasses.length || curLecIdx < 0) return;
  const nxt = curLecIdx + delta;
  if(nxt >= 0 && nxt < curTopicClasses.length) playClass(curTopicClasses[nxt], curTopicClasses, nxt);
}

function markEngineBtn(eng){
  ["auto","frame","native","hlsjs"].forEach(k => {
    const b = document.getElementById("eng-" + k);
    if(b) b.classList.toggle("on", k === eng);
  });
}

function getCurrentPlayTime(){
  if(isYtSlotActive() && ytPlayer && ytPlayerReady){
    try{ const t = ytPlayer.getCurrentTime(); return t > 2 ? t : 0; }catch(e){ return 0; }
  }
  const v = getVid();
  return (v && !v.classList.contains("hidden") && v.currentTime > 2) ? v.currentTime : 0;
}

function pickEngine(eng){
  manualEngine = eng;
  lockedWorkingEng = (eng === "auto") ? "" : eng;
  markEngineBtn(eng);
  if(curSrcs.length){
    switchSeekTime = getCurrentPlayTime();
    playClickTs = performance.now();
    launchPlan(curSrcIdx, eng);
  }
}

function reloadStream(){
  if(curSrcs.length){
    switchSeekTime = getCurrentPlayTime();
    playClickTs = performance.now();
    launchPlan(curSrcIdx, manualEngine);
  }
}

function extractYtId(url){
  const m = String(url || "").match(/(?:youtu\.be\/|(?:m\.|www\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/|v\/))([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : "";
}

function toMxIntent(url){
  if(!url || !url.startsWith("http")) return "#";
  return "intent://" + url.replace(/^https?:\/\//i, "") + "#Intent;scheme=" + (url.startsWith("https") ? "https" : "http") + ";type=video/*;end";
}

function updateExternalLinks(url){
  const u = url || "#", mxu = toMxIntent(url);
  const ext = document.getElementById("extLink"); if(ext) ext.href = u;
  const mx = document.getElementById("mxLink"); if(mx) mx.href = mxu;
  const fn = document.getElementById("failNewTab"); if(fn) fn.href = u;
  const fm = document.getElementById("failMx"); if(fm) fm.href = mxu;
}

// Render ONLY real HLS levels in descending order: 1080p -> 720p -> 480p -> 360p -> 240p
function renderHlsLevels(h){
  const bar = document.getElementById("hlsLevelBar");
  if(!bar) return;
  bar.innerHTML = "";
  if(!h || !h.levels || h.levels.length < 2) return;

  const makePill = (label, lvl) => {
    const b = document.createElement("button");
    b.className = "cbtn" + ((lvl === -1 && !userPickedQuality) || (userPickedQuality && h.currentLevel === lvl) ? " gold" : "");
    b.textContent = label;
    b.onclick = () => {
      if(!hlsInst) return;
      userPickedQuality = (lvl !== -1);
      hlsInst.currentLevel = lvl;
      if(lvl === -1) applyHlsCap(hlsInst);
      else hlsInst.autoLevelCapping = -1;
      bar.querySelectorAll(".cbtn").forEach(x => x.classList.remove("gold"));
      b.classList.add("gold");
      showToast("Quality: " + label, 1000);
    };
    return b;
  };

  bar.appendChild(makePill("Auto", -1));
  const uniqueLevels = [];
  const seenH = new Set();
  h.levels.forEach((lv, i) => {
    const ht = lv.height || 0;
    const lbl = ht ? (ht + "p") : ("L" + (i + 1));
    if(seenH.has(lbl)) return;
    seenH.add(lbl);
    uniqueLevels.push({ lbl, idx: i, ht });
  });
  uniqueLevels.sort((a, b) => b.ht - a.ht);
  uniqueLevels.forEach(item => bar.appendChild(makePill(item.lbl, item.idx)));
}

function renderQualityBar(){
  const qbar = document.getElementById("qbar");
  qbar.innerHTML = "";
  const frag = document.createDocumentFragment();
  curSrcs.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "qbtn" + (i === curSrcIdx ? " active" : "");
    b.textContent = s.q;
    b.onclick = () => {
      switchSeekTime = getCurrentPlayTime();
      curSrcIdx = i;
      renderQualityBar();
      playClickTs = performance.now();
      const targetMode = (s.type === "mp4" && manualEngine === "hlsjs") ? "native" : manualEngine;
      launchPlan(i, targetMode);
    };
    frag.appendChild(b);
  });
  const curUrl = curSrcs[curSrcIdx] ? curSrcs[curSrcIdx].u : "#";
  const mx = document.createElement("a");
  mx.id = "mxLink"; mx.href = toMxIntent(curUrl);
  mx.style.cssText = "margin-left:auto;color:#fbbf24;font-size:11px;font-weight:800;text-decoration:none;padding:5px 8px;border:1px solid rgba(245,158,11,.45);border-radius:7px";
  mx.textContent = "MX / VLC";
  frag.appendChild(mx);
  const ext = document.createElement("a");
  ext.id = "extLink"; ext.target = "_blank"; ext.rel = "noopener"; ext.href = curUrl;
  ext.style.cssText = "color:#38bdf8;font-size:11px;font-weight:800;text-decoration:none;padding:5px 8px;border:1px solid #1e3a5f;border-radius:7px";
  ext.textContent = "New Tab ↗";
  frag.appendChild(ext);
  qbar.appendChild(frag);
}

function pauseReusableYt(destroy){
  if(ytUnmuteTimer){ clearTimeout(ytUnmuteTimer); ytUnmuteTimer = null; }
  ytActiveRun = 0;
  ytPlaybackStarted = false;
  if(ytPlayer){
    try{
      if(destroy){
        ytPlayer.destroy();
        ytPlayer = null;
        ytPlayerReady = false;
        ytActiveId = "";
      }else if(ytPlayerReady && typeof ytPlayer.stopVideo === "function"){
        ytPlayer.stopVideo();
      }
    }catch(e){
      if(destroy){ ytPlayer = null; ytPlayerReady = false; ytActiveId = ""; }
    }
  }
  const yslot = document.getElementById("ytSlot");
  if(yslot){
    if(destroy) yslot.innerHTML = "";
    yslot.classList.add("hidden");
  }
}

function stopPlaybackClean(releaseVid){
  if(stepTimer){ clearTimeout(stepTimer); stepTimer = null; }
  if(posSaveTimer){ clearInterval(posSaveTimer); posSaveTimer = null; }
  if(stallCleanupFn){ try{ stallCleanupFn(); }catch(e){} stallCleanupFn = null; }
  if(hlsInst){
    try{ hlsInst.stopLoad(); }catch(e){}
    try{ hlsInst.detachMedia(); }catch(e){}
    try{ hlsInst.destroy(); }catch(e){}
    hlsInst = null;
  }
  const hbar = document.getElementById("hlsLevelBar"); if(hbar) hbar.innerHTML = "";
  const v = getVid();
  if(v){
    clearVidHandlers(v);
    try{ if(!v.paused) v.pause(); }catch(e){}
    if(releaseVid){
      try{
        if(v.getAttribute("src") || v.srcObject){
          v.removeAttribute("src");
          v.srcObject = null;
          v.load();
        }
      }catch(e){}
    }
  }
  const fslot = document.getElementById("vidFrameSlot");
  if(fslot){ fslot.innerHTML = ""; fslot.classList.add("hidden"); }
  pauseReusableYt(false);
  const modal = document.getElementById("playerModal");
  if(modal) modal.classList.remove("yt-active", "frame-active");
  const pill = document.getElementById("unmutePill"); if(pill) pill.classList.add("hidden");
  setVFail(false);
}

function forcePlay(v, spd){
  v.playbackRate = spd;
  const pill = document.getElementById("unmutePill");
  try{
    const pr = v.play();
    if(pr && typeof pr.then === "function"){
      pr.then(() => { if(pill && !v.muted) pill.classList.add("hidden"); }).catch(() => {
        v.muted = true;
        const p2 = v.play();
        if(p2 && p2.then){
          p2.then(() => { if(pill) pill.classList.remove("hidden"); }).catch(() => {});
        }
      });
    }
  }catch(e){}
}

function applyResumeIfAny(v){
  if(v._resumedRun === streamRunId) return;
  v._resumedRun = streamRunId;
  if(switchSeekTime > 2){
    const t = switchSeekTime; switchSeekTime = 0;
    try{ v.currentTime = t; }catch(e){}
    return;
  }
  if(!curLecKey) return;
  const saved = parseFloat(safeGet(curLecKey) || "0");
  if(saved > 15 && (!isFinite(v.duration) || saved < v.duration - 15)){
    try{ v.currentTime = saved; }catch(e){}
    document.getElementById("restartBtn").classList.remove("hidden");
    showToast("Resumed from " + fmtTime(saved), 1200);
  }
}

function startPosSaver(v){
  if(posSaveTimer) clearInterval(posSaveTimer);
  posSaveTimer = setInterval(() => {
    if(document.hidden) return;
    if(v && !v.paused && curLecKey && v.currentTime > 10){
      if(isFinite(v.duration) && v.duration - v.currentTime < 15) safeSet(curLecKey, "0");
      else safeSet(curLecKey, String(Math.floor(v.currentTime)));
    }
  }, 3000);
}

function attachStallGuard(v, hObj, myRun){
  let nudgeTimer = null, lastT = -1;
  const clearG = () => { if(nudgeTimer){ clearTimeout(nudgeTimer); nudgeTimer = null; } };
  const trySkipGap = () => {
    try{
      const cur = v.currentTime || 0;
      for(let i = 0; i < v.buffered.length; i++){
        const bs = v.buffered.start(i), be = v.buffered.end(i);
        if(bs > cur + 0.05 && bs - cur < 2.5 && be > bs + 0.2){
          v.currentTime = bs + 0.05;
          return true;
        }
      }
    }catch(e){}
    return false;
  };
  const onStall = () => {
    clearG();
    if(document.hidden || myRun !== streamRunId || v.paused || v.seeking || !v.isConnected) return;
    lastT = v.currentTime;
    nudgeTimer = setTimeout(() => {
      if(document.hidden || myRun !== streamRunId || v.paused || v.seeking || !v.isConnected) return;
      if(Math.abs(v.currentTime - lastT) >= 0.08) return;
      setVStat("BUFFERING...", true);
      if(hObj){
        if(!userPickedQuality && hObj.levels && hObj.levels.length > 1){
          const curLvl = hObj.currentLevel >= 0 ? hObj.currentLevel : hObj.loadLevel;
          if(curLvl > 0){
            const down = Math.max(0, curLvl - 1);
            hObj.nextLevel = down;
            hObj.loadLevel = down;
          }
        }
        try{ if(!trySkipGap()) hObj.startLoad(); v.play().catch(() => {}); }catch(e){}
      }else{
        try{
          if(!trySkipGap() && isFinite(v.duration) && v.currentTime + 0.25 < v.duration) v.currentTime += 0.1;
          v.play().catch(() => {});
        }catch(e){}
      }
    }, 2200);
  };
  v.onwaiting = onStall;
  v.onstalled = onStall;
  v.ontimeupdate = () => {
    if(Math.abs(v.currentTime - lastT) > 0.25){
      clearG();
      const stEl = document.getElementById("vstat");
      if(stEl && stEl.textContent === "BUFFERING...") setVStat(hObj ? "HLS PLAYING" : "PLAYING", false);
    }
  };
  stallCleanupFn = clearG;
}

/* ===== OFFICIAL YOUTUBE IFRAME PLAYER API (PRE-WARMED + REUSABLE) ===== */
function ensureYtApi(){
  if(window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if(ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    const tm = setTimeout(() => { ytApiPromise = null; reject(new Error("YouTube API timeout")); }, 8000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(tm);
      if(typeof prev === "function"){ try{ prev(); }catch(e){} }
      resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => { clearTimeout(tm); ytApiPromise = null; reject(new Error("YouTube API load failed")); };
    document.head.appendChild(s);
  });
  return ytApiPromise;
}

function ytErrorText(code){
  if(code === 2) return "Invalid YouTube video ID.";
  if(code === 5) return "YouTube HTML5 player error. Reload ya Chrome mein open karein.";
  if(code === 100) return "Yeh YouTube video private, deleted, ya unavailable hai.";
  if(code === 101 || code === 150) return "Video owner ne is YouTube video par embedding disable kar rakhi hai. Neeche 'Open in Chrome' se YouTube par dekhein.";
  if(code === 153) return "YouTube Error 153 (Referer/Origin missing). Page ko http://127.0.0.1:8080 (veersw3) par kholein ya 'Open in Chrome' use karein.";
  return `YouTube playback error (${code}). Neeche 'Open in Chrome' se dekhein.`;
}

function startYouTubeOfficial(item, myRun, spd){
  const modal = document.getElementById("playerModal");
  const v = getVid();
  if(v) v.classList.add("hidden");
  const fslot = document.getElementById("vidFrameSlot");
  if(fslot){ fslot.innerHTML = ""; fslot.classList.add("hidden"); }

  const hasHttpOrigin = !!(location.origin && /^https?:\/\//i.test(location.origin));
  if(!hasHttpOrigin){
    if(localProxyAlive){
      modal.classList.add("frame-active", "yt-active");
      fslot.classList.remove("hidden");
      setVLoad(true, "Starting YouTube...");
      setVStat("YOUTUBE HTTP", false);
      const fr = document.createElement("iframe");
      fr.className = "yt-frame";
      fr.loading = "eager";
      fr.allowFullscreen = true;
      fr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
      fr.referrerPolicy = "strict-origin-when-cross-origin";
      fr.onload = () => {
        if(myRun !== streamRunId) return;
        const ms = recordStartupMetric("YOUTUBE_HTTP", "Auto");
        mediaVisualReady = true;
        setVLoad(false);
        setVStat(ms ? `YOUTUBE • ${(ms/1000).toFixed(2)}s` : "YOUTUBE", false);
        scheduleUiHide(1000);
      };
      fr.src = `${PROXY_BASE}/yt_embed?v=${encodeURIComponent(item.ytId)}`;
      fslot.appendChild(fr);
      return;
    }
    setVLoad(false);
    setVStat("YT ERROR 153", true);
    setVFail(true, "YouTube Error 153 se bachne ke liye Termux mein 'veersw3' chalakar http://127.0.0.1:8080 par kholein, ya neeche 'Open in Chrome' dabayein.");
    return;
  }

  const yslot = document.getElementById("ytSlot");
  yslot.classList.remove("hidden");
  modal.classList.add("frame-active", "yt-active");
  mediaVisualReady = false;
  ytActiveRun = myRun;
  ytActiveId = item.ytId;
  ytPlaybackStarted = false;
  setVLoad(true, "Starting YouTube...");
  setVStat("YOUTUBE", false);

  const onYtReady = (ev) => {
    if(ytActiveRun !== myRun || myRun !== streamRunId) return;
    ytPlayerReady = true;
    try{
      const fr = ev.target.getIframe();
      if(fr){
        fr.classList.add("yt-frame");
        fr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      }
      if(window._veerApplySavedSpeed) window._veerApplySavedSpeed(); else if(spd !== 1) ev.target.setPlaybackRate(Math.min(2, Math.max(0.25, spd)));
      if(switchSeekTime > 2){ ev.target.seekTo(switchSeekTime, true); switchSeekTime = 0; }
      ev.target.playVideo();
    }catch(e){}
    mediaVisualReady = true;
    setVLoad(false);
    ytUnmuteTimer = setTimeout(() => {
      if(ytActiveRun !== myRun || myRun !== streamRunId || ytPlaybackStarted) return;
      try{
        const st = ytPlayer && typeof ytPlayer.getPlayerState === "function" ? ytPlayer.getPlayerState() : -1;
        if(st === -1 || st === 5){
          ytPlayer.mute();
          ytPlayer.playVideo();
          const pill = document.getElementById("unmutePill");
          if(pill) pill.classList.remove("hidden");
        }
      }catch(e){}
    }, 750);
  };

  const onYtState = (ev) => {
    if(ytActiveRun !== myRun || myRun !== streamRunId) return;
    const YTState = window.YT && window.YT.PlayerState ? window.YT.PlayerState : { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
    if(ev.data === YTState.PLAYING){
      ytPlaybackStarted = true;
      mediaVisualReady = true;
      setVLoad(false);
      const ms = recordStartupMetric("YOUTUBE", "Auto");
      setVStat(ms ? `YOUTUBE • ${(ms/1000).toFixed(2)}s` : "YOUTUBE", false);
      try{
        if(!ev.target.isMuted()){
          const pill = document.getElementById("unmutePill");
          if(pill) pill.classList.add("hidden");
        }
      }catch(e){}
      scheduleUiHide(1000);
    }else if(ev.data === YTState.CUED){
      mediaVisualReady = true;
      setVLoad(false);
    }else if(ev.data === YTState.ENDED){
      showPlayerUi(false);
    }
  };

  const onYtError = (ev) => {
    if(ytActiveRun !== myRun || myRun !== streamRunId) return;
    const code = ev && typeof ev.data === "number" ? ev.data : 153;
    setVLoad(false);
    setVStat("YT ERR " + code, true);
    if(code === 153) pauseReusableYt(true);
    if(stepPos < stepPlan.length){
      showToast(`YouTube Error ${code} — switching backup...`, 1500);
      runNextStep(myRun);
    }else{
      setVFail(true, ytErrorText(code));
    }
  };

  // Reuse existing YT.Player instance -> zero iframe rebuild!
  if(ytPlayer && ytPlayerReady && typeof ytPlayer.loadVideoById === "function"){
    try{
      const startSeconds = switchSeekTime > 2 ? Math.floor(switchSeekTime) : 0;
      switchSeekTime = 0;
      ytPlayer.loadVideoById({ videoId: item.ytId, startSeconds });
      if(window._veerApplySavedSpeed) window._veerApplySavedSpeed(); else if(spd !== 1) ytPlayer.setPlaybackRate(Math.min(2, Math.max(0.25, spd)));
      mediaVisualReady = true;
      setVLoad(false);
      return;
    }catch(e){
      pauseReusableYt(true);
    }
  }

  yslot.innerHTML = "";
  const fr = document.createElement("iframe");
  fr.id = "ytPlayerHost";
  fr.className = "yt-frame";
  fr.loading = "eager";
  fr.allowFullscreen = true;
  fr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
  fr.referrerPolicy = "strict-origin-when-cross-origin";
  const qs = new URLSearchParams({
    autoplay: "1", playsinline: "1", rel: "0", modestbranding: "1",
    iv_load_policy: "3", fs: "1", enablejsapi: "1",
    origin: location.origin, widget_referrer: location.href
  });
  fr.src = `https://www.youtube.com/embed/${encodeURIComponent(item.ytId)}?${qs.toString()}`;
  yslot.appendChild(fr);

  ensureYtApi()
    .then(YT => {
      if(ytActiveRun !== myRun || myRun !== streamRunId) return;
      ytPlayer = new YT.Player("ytPlayerHost", {
        events: { onReady: onYtReady, onStateChange: onYtState, onError: onYtError, onPlaybackRateChange: (ev) => { if(window._veerSyncYtSpeed) window._veerSyncYtSpeed(ev.target); }, onPlaybackQualityChange: (ev) => { if(window._veerRequestYt720) window._veerRequestYt720(ev.target); } }
      });
    })
    .catch(() => {
      if(ytActiveRun === myRun && myRun === streamRunId){
        mediaVisualReady = true; setVLoad(false); scheduleUiHide(1100);
      }
    });
}

/* ===== SMART SINGLE-ENGINE WATERFALL PLANNER ===== */
function buildAutoPlan(startIdx, mode){
  const plan = [];
  const primary = curSrcs[startIdx];
  if(!primary) return plan;

  const isM3u8 = (s) => !!(s && (s.type === "hls" || /\.m3u8(\?|$)/i.test(s.u)));
  const pushUnique = (srcIdx, eng, extra) => {
    const s = curSrcs[srcIdx];
    if(!s) return;
    if(eng === "frame" && isM3u8(s)) return;
    const tag = extra && extra.useProxy ? "P" : "D";
    if(!plan.some(p => p.srcIdx === srcIdx && p.eng === eng && ((p.useProxy ? "P" : "D") === tag))){
      plan.push(Object.assign({ srcIdx, eng }, extra || {}));
    }
  };

  if(primary.type === "yt" && primary.ytId){
    pushUnique(startIdx, "yt");
    curSrcs.forEach((s, i) => { if(i !== startIdx && s.type === "mp4") pushUnique(i, "native"); });
    return plan;
  }

  const mp4Indices = [];
  curSrcs.forEach((s, i) => { if(s.type === "mp4") mp4Indices.push(i); });
  if(antiBufferMode){
    mp4Indices.sort((a, b) => {
      const ha = qualityHeight(curSrcs[a].q), hb = qualityHeight(curSrcs[b].q);
      const aLow = (ha > 0 && ha <= 480) ? 1 : 0, bLow = (hb > 0 && hb <= 480) ? 1 : 0;
      if(aLow !== bLow) return bLow - aLow;
      return hb - ha;
    });
  }

  const pushHlsChain = (idx) => {
    const s = curSrcs[idx];
    if(!s || !isM3u8(s)) return;
    const hostBlocked = CORS_BLOCKED_HOSTS.has(getHostOf(s.u));
    if(hostBlocked && localProxyAlive){
      pushUnique(idx, "hlsjs", { useProxy: true });
    }else{
      if(!hostBlocked) pushUnique(idx, "hlsjs", { useProxy: false });
      if(localProxyAlive) pushUnique(idx, "hlsjs", { useProxy: true });
    }
  };

  if(mode === "frame"){
    if(!isM3u8(primary)){
      pushUnique(startIdx, "frame", { isAuto: false });
      pushUnique(startIdx, "native");
    }else{
      if(localProxyAlive) pushUnique(startIdx, "frame-hls", { isAuto: false });
      else if(mp4Indices.length) pushUnique(mp4Indices[0], "frame", { isAuto: false });
      pushHlsChain(startIdx);
    }
    return plan;
  }

  if(mode === "hlsjs"){
    if(primary.type === "mp4"){ pushUnique(startIdx, "native"); return plan; }
    pushHlsChain(startIdx);
    mp4Indices.forEach(i => pushUnique(i, "native"));
    pushUnique(startIdx, "native");
    return plan;
  }

  if(mode === "native"){
    pushUnique(startIdx, "native");
    mp4Indices.forEach(i => { if(i !== startIdx) pushUnique(i, "native"); });
    if(isM3u8(primary)) pushHlsChain(startIdx);
    return plan;
  }

  if(primary.type === "mp4"){
    pushUnique(startIdx, "native");
    mp4Indices.forEach(i => { if(i !== startIdx) pushUnique(i, "native"); });
    const hIdx = curSrcs.findIndex(s => isM3u8(s));
    if(hIdx >= 0) pushHlsChain(hIdx);
    pushUnique(startIdx, "frame", { isAuto: true });
  }else{
    pushHlsChain(startIdx);
    mp4Indices.forEach(i => pushUnique(i, "native"));
    pushUnique(startIdx, "native", { useProxy: false });
    if(mp4Indices.length) pushUnique(mp4Indices[0], "frame", { isAuto: true });
    else if(localProxyAlive) pushUnique(startIdx, "frame-hls", { isAuto: true });
  }
  return plan;
}

function launchPlan(startIdx, mode, skipInitialQbar){
  const myRun = ++streamRunId;
  abortBackgroundWork();
  resetCinemaUi();
  stepPlan = buildAutoPlan(startIdx, mode);
  stepPos = 0;
  curSrcIdx = startIdx;
  runNextStep(myRun, !!skipInitialQbar);
}

function runNextStep(myRun, deferUi){
  if(myRun !== streamRunId) return;
  if(stepPos >= stepPlan.length){
    stopPlaybackClean(true);
    setVLoad(false);
    setVStat("STREAM ERROR", true);
    setVFail(true, "Video stream load nahi ho payi. Internet check karein ya neeche Retry / MX-VLC try karein.");
    return;
  }

  const st = stepPlan[stepPos++];
  const item = curSrcs[st.srcIdx];
  if(!item){ runNextStep(myRun, deferUi); return; }

  const keepVidAlive = (st.eng === "hlsjs" || st.eng === "native");
  stopPlaybackClean(!keepVidAlive);
  curSrcIdx = st.srcIdx;

  // Defer quality bar DOM work to microtask so network fetch starts at millisecond 0!
  if(deferUi){
    queueMicrotask(() => {
      if(myRun !== streamRunId) return;
      renderQualityBar();
      updateExternalLinks(item.u);
    });
  }else{
    renderQualityBar();
    updateExternalLinks(item.u);
  }

  const modal = document.getElementById("playerModal");
  const spd = parseFloat(document.getElementById("spdSel").value) || 1;
  const isLocalFile = (location.protocol === "content:" || location.protocol === "file:");
  const host = getHostOf(item.u);

  if(st.eng === "yt"){
    startYouTubeOfficial(item, myRun, spd);
    return;
  }

  if(st.eng === "frame" || st.eng === "frame-hls"){
    mediaVisualReady = false;
    const v = getVid();
    if(v) v.classList.add("hidden");
    const fslot = document.getElementById("vidFrameSlot");
    fslot.innerHTML = "";
    fslot.classList.remove("hidden");
    modal.classList.add("frame-active");

    const isHlsFrame = st.eng === "frame-hls";
    const fUrl = isHlsFrame ? `${PROXY_BASE}/frame_player?url=${encodeURIComponent(item.u)}` : item.u;
    setVLoad(true, isHlsFrame ? "Opening Frame HLS..." : `Opening Frame ${item.q}...`);
    setVStat(st.isAuto ? "AUTO FRAME" : "FRAME MODE", false);

    const fr = document.createElement("iframe");
    fr.loading = "eager";
    fr.allowFullscreen = true;
    fr.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
    fr.referrerPolicy = "no-referrer";
    if(!isHlsFrame) fr.dataset.mediaFrame = "1";
    fr.onload = () => {
      if(myRun !== streamRunId) return;
      if(stepTimer){ clearTimeout(stepTimer); stepTimer = null; }
      if(!isHlsFrame && typeof fitFrameToStage === "function") fitFrameToStage();
      const ms = recordStartupMetric("FRAME", item.q);
      mediaVisualReady = true;
      setVLoad(false);
      setVStat(ms ? `FRAME • ${(ms/1000).toFixed(2)}s` : "FRAME", false);
      scheduleUiHide(650);
    };
    fr.onerror = () => { if(myRun === streamRunId) runNextStep(myRun, false); };
    fr.src = fUrl;
    fslot.appendChild(fr);
    if(!isHlsFrame && typeof fitFrameToStage === "function"){
      fitFrameToStage(); requestAnimationFrame(fitFrameToStage);
    }
    stepTimer = setTimeout(() => {
      if(myRun !== streamRunId || mediaVisualReady) return; return; /* V34 owns failover */
      if(stepPos < stepPlan.length) runNextStep(myRun, false);
      else{ setVLoad(false); showPlayerUi(false); }
    }, 3500);
    return;
  }

  modal.classList.remove("frame-active", "yt-active");
  const v = ensureReusableVid(false);
  v.classList.remove("hidden");
  v.muted = false;

  let stepDone = false;
  const failStep = (markCorrupt) => {
    if(stepDone || myRun !== streamRunId) return;
    stepDone = true;
    if(markCorrupt) v._corrupt = true;
    if(stepTimer){ clearTimeout(stepTimer); stepTimer = null; }
    runNextStep(myRun, false);
  };

  const confirmWin = (label, hObj) => {
    if(stepDone || myRun !== streamRunId) return;
    if(v.error || v.readyState < 2 || v.videoWidth === 0) return;
    stepDone = true;
    if(stepTimer){ clearTimeout(stepTimer); stepTimer = null; }

    applyResumeIfAny(v);
    forcePlay(v, spd);
    startPosSaver(v);
    attachStallGuard(v, hObj || null, myRun);
    setVFail(false);
    lockedWorkingEng = st.eng;
    if(hObj) renderHlsLevels(hObj);

    const finalizePaint = () => {
      if(myRun !== streamRunId) return;
      const ms = recordStartupMetric(label, item.q);
      mediaVisualReady = true;
      setVLoad(false);
      setVStat(ms ? `${label} • ${(ms/1000).toFixed(2)}s` : label, false);
      scheduleUiHide(450);
    };

    if(typeof v.requestVideoFrameCallback === "function" && !v.paused){
      let painted = false;
      const fallbackT = setTimeout(() => { if(!painted){ painted = true; finalizePaint(); } }, 200);
      v.requestVideoFrameCallback(() => {
        if(!painted){ painted = true; clearTimeout(fallbackT); finalizePaint(); }
      });
    }else{
      finalizePaint();
    }
  };

  // Stage A: Progressive + RAM-Accelerated HLS.js
  if(st.eng === "hlsjs"){
    if(typeof Hls === "undefined" || !Hls.isSupported()){ failStep(false); return; }
    const useP = !!st.useProxy && localProxyAlive;
    const hlsUrl = effectiveHlsUrl(item.u, useP);
    const isWarm = RAM_TEXT.has(hlsUrl);
    const net = getNetProfile();

    setVLoad(true, isWarm ? "Instant Start..." : (useP ? "Turbo Proxy..." : "Starting HLS..."));
    setVStat(useP ? "HLS PROXY" : (isWarm ? "HLS RAM" : "HLS"), false);

    let netTries = 0, medTries = 0, parsedOk = false, upgradedAbr = false;
    try{
      const h = new Hls({
        loader: makeRamHlsLoader(),
        enableWorker: !isLocalFile,
        progressive: true,
        lowLatencyMode: false,
        startFragPrefetch: true,
        testBandwidth: false,
        startLevel: 0,
        capLevelToPlayerSize: true,
        abrEwmaDefaultEstimate: net.estBps,
        abrBandWidthFactor: 0.82,
        abrBandWidthUpFactor: 0.68,
        maxBufferLength: net.slow ? 18 : 28,
        maxMaxBufferLength: net.slow ? 40 : 60,
        maxBufferSize: 40 * 1000 * 1000,
        backBufferLength: 15,
        maxBufferHole: 0.6,
        maxStarvationDelay: 0.8,
        maxLoadingDelay: 0.8,
        nudgeOffset: 0.15,
        nudgeMaxRetry: 8,
        highBufferWatchdogPeriod: 2,
        manifestLoadingTimeOut: useP ? 4500 : 2000,
        manifestLoadingMaxRetry: useP ? 1 : 0,
        levelLoadingTimeOut: 4000,
        levelLoadingMaxRetry: 1,
        fragLoadingTimeOut: 9000,
        fragLoadingMaxRetry: 3,
        fragLoadingRetryDelay: 250,
        xhrSetup: xhr => { xhr.withCredentials = false; }
      });
      hlsInst = h;
      h.loadSource(hlsUrl);
      h.attachMedia(v);

      h.on(Hls.Events.MANIFEST_PARSED, () => {
        if(stepDone || myRun !== streamRunId) return;
        parsedOk = true;
        if(!useP && host) clearCorsBlocked(host);
        applyHlsCap(h);
        forcePlay(v, spd);
        if(stepTimer) clearTimeout(stepTimer);
        stepTimer = setTimeout(() => { if(!stepDone && v.videoWidth === 0) failStep(true); }, 8500);
      });

      const onHlsReady = () => {
        if(stepDone || myRun !== streamRunId || v.videoWidth === 0) return;
        if(!upgradedAbr && !userPickedQuality && !antiBufferMode && !net.saveData && hlsInst){
          upgradedAbr = true;
          hlsInst.nextLevel = -1;
        }
        confirmWin(useP ? "HLS PROXY" : (isWarm ? "HLS RAM" : "HLS"), h);
      };
      h.on(Hls.Events.FRAG_BUFFERED, onHlsReady);
      v.onloadeddata = onHlsReady;
      v.oncanplay = onHlsReady;
      v.onplaying = onHlsReady;
      v.onresize = onHlsReady;

      h.on(Hls.Events.ERROR, (e, d) => {
        if(myRun !== streamRunId || !d || !d.fatal) return;
        const code = d.response && typeof d.response.code === "number" ? d.response.code : -1;
        if(!stepDone && !useP && d.details === "manifestLoadError" && code === 0 && navigator.onLine !== false){
          if(host) markCorsBlocked(host);
          failStep(false);
          return;
        }
        if(!stepDone && (d.details === "manifestLoadError" || d.details === "levelLoadError") && (code === 403 || code === 404 || code === 502)){
          failStep(false);
          return;
        }
        if(d.type === Hls.ErrorTypes.NETWORK_ERROR && netTries < 1){ netTries++; h.startLoad(); return; }
        if(d.type === Hls.ErrorTypes.MEDIA_ERROR && medTries < 2){ medTries++; h.recoverMediaError(); return; }
        if(!stepDone) failStep(true);
      });

      stepTimer = setTimeout(() => { if(!stepDone && !parsedOk && v.videoWidth === 0) failStep(false); }, useP ? 4800 : 2200);
    }catch(err){ failStep(true); }
    return;
  }

  // Stage B: Native HTML5 <video> (direct src assignment without redundant v.load() reset)
  const isHlsNative = item.type === "hls";
  const nativeUrl = (isHlsNative && st.useProxy && localProxyAlive) ? effectiveHlsUrl(item.u, true) : item.u;
  setVLoad(true, isHlsNative ? "Starting Native HLS..." : `Starting ${item.q}...`);
  setVStat(isHlsNative ? "NATIVE HLS" : `${item.q}`, false);

  let metaOk = false;
  const onNatReady = () => {
    if(v.videoWidth > 0) confirmWin(isHlsNative ? "NATIVE HLS" : `${item.q}`, null);
  };
  v.onloadedmetadata = () => {
    if(stepDone || myRun !== streamRunId) return;
    metaOk = true;
    applyResumeIfAny(v);
    forcePlay(v, spd);
    if(stepTimer) clearTimeout(stepTimer);
    stepTimer = setTimeout(() => { if(!stepDone && v.videoWidth === 0) failStep(true); }, 2200);
  };
  v.onloadeddata = onNatReady;
  v.oncanplay = onNatReady;
  v.onplaying = onNatReady;
  v.onresize = onNatReady;
  v.onerror = () => failStep(false);

  v.src = nativeUrl;
  forcePlay(v, spd);

  stepTimer = setTimeout(() => {
    if(!stepDone && !metaOk && v.videoWidth === 0) failStep(false);
  }, isHlsNative ? 2400 : 3000);
}

function playClass(c, listRef, idxInList){
  playClickTs = performance.now();
  const srcs = [], seenU = new Set();
  const addSrc = (q, rawU, forceType) => {
    const u = normUrl(rawU);
    if(!u || seenU.has(u)) return;
    seenU.add(u);
    const ytId = extractYtId(u);
    const type = ytId ? "yt" : (u.toLowerCase().includes(".m3u8") ? "hls" : (forceType || "mp4"));
    srcs.push({ q: ytId ? "YouTube" : q, u, type, ytId });
  };

  if(c[3]) addSrc("Auto HLS", c[3], "hls");
  // Strict descending quality order: 1080p (if present) -> 720p -> 480p -> 360p -> 240p
  const mp4List = (c[4] || []).slice().sort((a, b) => qualityHeight(b[0]) - qualityHeight(a[0]));
  mp4List.forEach(m => addSrc(m[0] || "MP4", m[1], "mp4"));

  if(!srcs.length){ showToast("Direct video link nahi mila"); return; }

  curLecKey = "veer_pos_" + ((curBatch ? curBatch.id : "") + "_" + c[0]).slice(0, 64);
  curSrcs = srcs;
  curSrcIdx = 0;
  switchSeekTime = 0;
  userPickedQuality = false;

  // 1) Show modal & launch video stream FIRST (0ms main-thread overhead!)
  const modal = document.getElementById("playerModal");
  modal.style.display = "flex";
  const startMode = (srcs[0].type === "yt") ? "auto" : manualEngine;
  launchPlan(0, startMode, true);

  // 2) Update header, history, and Prev/Next controls asynchronously right after stream request is in-flight
  queueMicrotask(() => {
    document.getElementById("pTitle").textContent = c[0];
    document.getElementById("restartBtn").classList.add("hidden");
    markEngineBtn(manualEngine);
    syncAntiBufBtn();
    if(Array.isArray(listRef)){ curTopicClasses = listRef; curLecIdx = idxInList; }
    document.getElementById("prevLecBtn").disabled = !(curTopicClasses.length && curLecIdx > 0);
    document.getElementById("nextLecBtn").disabled = !(curTopicClasses.length && curLecIdx >= 0 && curLecIdx < curTopicClasses.length - 1);
    if(!playerOpen){
      playerOpen = true;
      playerPushed = true;
      safePushState(Object.assign({}, curRoute, { view: "player" }), routeHash(curRoute) + "&play=1");
    }
    if(curTopicClasses.length && curLecIdx >= 0 && curLecIdx + 1 < curTopicClasses.length){
      const nxt = curTopicClasses[curLecIdx + 1];
      if(nxt && nxt[3]) setTimeout(() => { if(playerOpen) preconnectFor(normUrl(nxt[3])); }, 2500);
    }
  });
}

function closePlayer(popHist){
  if(!playerOpen && document.getElementById("playerModal").style.display !== "flex") return;
  playerOpen = false;
  streamRunId++;
  playClickTs = 0;
  abortBackgroundWork();
  cleanupCinemaUi();
  stopPlaybackClean(true);
  setVLoad(false);
  const v = getVid(); if(v) v.classList.remove("hidden");
  document.getElementById("playerModal").style.display = "none";
  if(popHist && playerPushed){
    playerPushed = false;
    pendingPops++;
    setTimeout(() => { if(pendingPops > 0) pendingPops--; }, 260);
    try{ history.back(); }catch(e){}
  }else{
    playerPushed = false;
  }
}

document.addEventListener("visibilitychange", () => {
  if(document.hidden && stallCleanupFn){
    try{ stallCleanupFn(); }catch(e){}
  }
});
setTimeout(() => { syncAntiBufBtn(); const v = getVid(); if(v) bindCinemaVideo(v); }, 0);
/* ===== CINEMA AUTO-HIDE & DESKTOP VIEWPORT ENGINE ===== */
let uiHideTimer = null, singleTapTimer = null, lastTouchTs = 0, selectOpen = false, lastTapAt = 0, lastTapZone = "", mediaVisualReady = false;

function clearUiTimer(){ if(uiHideTimer){ clearTimeout(uiHideTimer); uiHideTimer = null; } }
function isFailureOpen(){ const f = document.getElementById("vidFail"); return f && !f.classList.contains("hidden"); }
function isMediaPlaying(){
  if(!mediaVisualReady) return false;
  const modal = document.getElementById("playerModal");
  if(modal.classList.contains("frame-active")) return true;
  const v = getVid();
  return !!(v && !v.classList.contains("hidden") && v.readyState >= 2 && v.videoWidth > 0);
}
function hidePlayerUi(){
  clearUiTimer();
  if(!playerOpen || selectOpen || isFailureOpen() || !isMediaPlaying()) return;
  document.getElementById("playerModal").classList.add("ui-hidden");
}
function scheduleUiHide(ms){
  clearUiTimer();
  if(!playerOpen || selectOpen || isFailureOpen() || !mediaVisualReady) return;
  uiHideTimer = setTimeout(() => {
    if(playerOpen && !selectOpen && !isFailureOpen() && isMediaPlaying()){
      document.getElementById("playerModal").classList.add("ui-hidden");
    }
  }, ms || 3400);
}
function showPlayerUi(autoHideAfter){
  clearUiTimer();
  document.getElementById("playerModal").classList.remove("ui-hidden");
  if(autoHideAfter !== false && isMediaPlaying()){
    scheduleUiHide(typeof autoHideAfter === "number" ? autoHideAfter : 3500);
  }
}
function togglePlayerUi(){
  if(document.getElementById("playerModal").classList.contains("ui-hidden")) showPlayerUi(3500);
  else hidePlayerUi();
}
function resetCinemaUi(){
  clearUiTimer(); selectOpen = false; mediaVisualReady = false;
  document.getElementById("playerModal").classList.remove("ui-hidden", "frame-active");
}
function cleanupCinemaUi(){
  clearUiTimer(); selectOpen = false; mediaVisualReady = false;
  const m = document.getElementById("playerModal");
  m.classList.remove("ui-hidden", "frame-active");
  if(document.fullscreenElement === m){ try{ document.exitFullscreen().catch(() => {}); }catch(e){} }
}
function bindCinemaVideo(v){
  if(!v || v._cin) return;
  v._cin = true;
  const onVidVisible = () => {
    if(!playerOpen) return;
    if(v.readyState >= 2 && v.videoWidth > 0){
      mediaVisualReady = true;
      setVLoad(false);
      scheduleUiHide(450);
    }
  };
  v.addEventListener("loadeddata", onVidVisible);
  v.addEventListener("playing", onVidVisible);
  /* Pause inside video keeps screen clean; tap outside video to show dock */
  v.addEventListener("ended", () => { if(playerOpen) showPlayerUi(false); });
}
function fitFrameToStage(){
  const stage = document.getElementById("vstage");
  const fr = document.querySelector('#vidFrameSlot iframe[data-media-frame="1"]');
  if(!stage || !fr) return;
  const rect = stage.getBoundingClientRect();
  const w = rect.width || window.innerWidth || 360;
  const h = rect.height || window.innerHeight || 640;
  if(w > 460){
    const baseW = document.documentElement.classList.contains("desktop-wide") ? 640 : 426;
    const baseH = Math.round(baseW * 9 / 16);
    const scale = Math.min(w / baseW, h / baseH);
    fr.style.setProperty("--fw", baseW + "px");
    fr.style.setProperty("--fh", baseH + "px");
    fr.style.setProperty("--fs", scale.toFixed(4));
    fr.classList.add("scaled-frame");
  }else{
    fr.classList.remove("scaled-frame");
    fr.style.removeProperty("--fw"); fr.style.removeProperty("--fh"); fr.style.removeProperty("--fs");
  }
}
function updateViewportMode(){
  const w = window.innerWidth || 360, h = window.innerHeight || 640;
  const sw = Math.min(screen.width || w, screen.height || h);
  const isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  const isDeskPort = (w >= 760 && h > w * 1.08);
  const isDeskLand = (!isDeskPort && isTouch && w >= 760 && h <= 560 && sw <= 560);
  const root = document.documentElement;
  root.classList.toggle("desktop-mobile", isDeskPort);
  root.classList.toggle("desktop-mobile-land", isDeskLand);
  root.classList.toggle("desktop-wide", w >= 760 && !isDeskPort && !isDeskLand);
  fitFrameToStage();
}

/* ===== LIVE API SYNC ===== */
function normalizeLiveList(arr, originBase){
  const offIds = new Set(OFFLINE_BATCHES.map(b => String(b.id)));
  return arr.filter(x => {
    const id = String(x.id || x._id || x.course_id || "");
    return id && !offIds.has(id);
  }).map(x => {
    const rawTh = x.thumb || x.thumbnail || x.banner || "";
    const th = rawTh.startsWith("/") ? (originBase + rawTh) : rawTh;
    return {
      id: String(x.id || x._id || x.course_id), title: x.title || "New Batch",
      faculty: x.faculty || "Selection Way Team", price: String(x.discountPrice || x.price || ""),
      cat: x.cat || x.category || "", tk: th, clsCount: x.cls || x.recordedClassesCount || 0,
      shCount: x.sh || 0, desc: x.description || "", highlights: x.courseHighlights || [],
      classes: null, sheets: null, live: [], isNew: true
    };
  });
}
async function syncLiveApi(silent){
  if(!silent) showToast("Checking new batches...", 1600);
  const stTok = makeShieldToken(), ts = Date.now();
  const attempts = [
    { source: "bridge", run: async () => {
      const j = await fetchJsonTimeout(LOCAL_BRIDGE + "/api/sync/batches?_r=" + ts, { mode: "cors", credentials: "omit" }, 2500);
      if(!j || !j.ok || !Array.isArray(j.batches)) throw new Error("off");
      localProxyAlive = true; return j.batches;
    }},
    { source: "direct", run: async () => {
      const j = await fetchJsonTimeout(`${SITE}/api/batches?_st=${encodeURIComponent(stTok)}&_r=${ts}`, { mode: "cors", credentials: "omit" }, 3500);
      const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.batches) ? j.batches : (Array.isArray(j) ? j : null));
      if(!arr) throw new Error("empty"); return arr;
    }},
    { source: "direct", run: async () => {
      const j = await fetchJsonTimeout(`${SITE}/api/batches?_r=${ts}`, { mode: "cors", credentials: "omit", headers: shieldHeaders() }, 3500);
      const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.batches) ? j.batches : (Array.isArray(j) ? j : null));
      if(!arr) throw new Error("empty"); return arr;
    }}
  ];
  for(const att of attempts){
    try{
      const arr = await att.run();
      liveSource = att.source;
      LIVE_NEW = normalizeLiveList(arr, SITE);
      safeSet("veer_live_batches_v1", JSON.stringify(LIVE_NEW));
      ALL_BATCHES = [...LIVE_NEW, ...OFFLINE_BATCHES];
      if(LIVE_NEW.length || !silent){
        resetBatchGrid(false);
        showToast(LIVE_NEW.length ? `${LIVE_NEW.length} naye batches mile!` : `All ${OFFLINE_BATCHES.length} batches synced!`);
      }
      return;
    }catch(e){}
  }
  if(!silent) showToast("Offline mode • Live sync ke liye Termux server chalayein", 2400);
}
async function fetchLiveBatchDetails(b){
  const ts = Date.now();
  const tryBridge = async () => {
    const j = await fetchJsonTimeout(LOCAL_BRIDGE + "/api/sync/preview_batch?id=" + encodeURIComponent(b.id) + "&_r=" + ts, { mode: "cors", credentials: "omit" }, 7000);
    if(!j || !j.ok || !j.data) throw new Error("fail");
    const d = j.data;
    b.desc = d.desc || b.desc; b.highlights = d.highlights || b.highlights;
    b.classes = (d.classes || []).map(c => [c.t||"Untitled", c.tp||"General", c.tc||"", c.hls||"", (c.mp4||[]).map(m => [m.q||"MP4", m.u||""]).filter(m => m[1]), ""]);
    b.sheets = (d.sheets || []).map(s => [s.n||"PDF", s.tp||"General", s.ct||"", (s.u||"").startsWith("/") ? (SITE + s.u) : (s.u||"")]);
    b.live = (d.live || []).map(lv => [lv.t||"Live", lv.tc||"", lv.hls||lv.u||""]);
  };
  const tryDirect = async () => {
    const j = await fetchJsonTimeout(`${SITE}/api/batch_details?course_id=${encodeURIComponent(b.id)}&_st=${encodeURIComponent(makeShieldToken())}&_r=${ts}`, { mode: "cors", credentials: "omit" }, 7000);
    const dt = j.data || j || {};
    b.classes = (dt.classes || []).map(c => [c.title||"Untitled", c.topic||"General", c.teacher||"", c.raw_video_link||"", (c.mp4Recordings||[]).map(m => [m.quality||"MP4", m.rawUrl||""]).filter(m => m[1]), ""]);
    b.sheets = (dt.sheets || []).map(s => [s.name||"PDF", s.topic||"General", s.classTitle||"", (s.url||"").startsWith("/") ? (SITE + s.url) : (s.url||"")]);
  };
  try{
    if(liveSource === "bridge"){ try{ await tryBridge(); return; }catch(e){ await tryDirect(); return; } }
    else{ try{ await tryDirect(); return; }catch(e){ await tryBridge(); return; } }
  }catch(e){ b.classes = []; b.sheets = []; }
}

/* ===== BOOT & EVENTS ===== */
function boot(){
  safeSet("veer_best_engine", "");
  updateViewportMode();
  window.addEventListener("resize", updateViewportMode);
  window.addEventListener("orientationchange", () => setTimeout(updateViewportMode, 120));
  document.addEventListener("fullscreenchange", () => setTimeout(updateViewportMode, 100));

  // Speed dropdown & controls keep Cinema UI open while tapping
  const spd = document.getElementById("spdSel");
  const svSpd = safeGet("veer_spd");
  if(svSpd && spd) spd.value = svSpd;
  if(spd){
    spd.addEventListener("focus", () => { selectOpen = true; clearUiTimer(); });
    spd.addEventListener("change", () => { selectOpen = false; scheduleUiHide(2200); });
    spd.addEventListener("blur", () => { selectOpen = false; scheduleUiHide(2200); });
  }
  const modal = document.getElementById("playerModal");
  [modal.querySelector(".modal-head"), document.getElementById("vBottomDock")].forEach(bar => {
    if(bar) bar.addEventListener("pointerdown", () => { if(!modal.classList.contains("ui-hidden")) scheduleUiHide(3800); }, { passive: true });
  });

  // Wake layer over iframe
  document.querySelectorAll("#frameWake, .frame-wake-top, .frame-wake-bot").forEach(w => {
    const onWake = (ev) => { ev.preventDefault(); ev.stopPropagation(); showPlayerUi(3600); };
    w.addEventListener("touchend", (ev) => { lastTouchTs = Date.now(); onWake(ev); }, { passive: false });
    w.addEventListener("click", (ev) => { if(Date.now() - lastTouchTs < 500) return; onWake(ev); });
  });
  window.addEventListener("blur", () => {
    if(playerOpen && modal.classList.contains("frame-active")){
      setTimeout(() => { if(document.activeElement && document.activeElement.tagName === "IFRAME"){ mediaVisualReady = true; setVLoad(false); scheduleUiHide(350); } }, 60);
    }
  });

  // Unified stage tap (show/hide controls) + double-tap (-10s/+10s)
  const stage = document.getElementById("vstage");
  const onStageTap = (cx, cy, target, ev, isTouch) => {
    if(target && (target.closest(".vfail") || target.closest(".unmute-pill") || target.id === "frameWake" || target.classList.contains("frame-wake-top") || target.classList.contains("frame-wake-bot"))) return;
    if(target && target.tagName === "VIDEO"){
      const rect = target.getBoundingClientRect();
      const tx = cx - rect.left, ty = cy - rect.top;
      if(ty > rect.height * 0.78) return;
      const zone = tx < rect.width * 0.34 ? "L" : (tx > rect.width * 0.66 ? "R" : "C");
      const now = Date.now();
      if(zone !== "C" && zone === lastTapZone && (now - lastTapAt) < 300){
        if(isTouch && ev.cancelable) ev.preventDefault();
        seekVid(zone === "L" ? -10 : 10);
        lastTapAt = 0;
        return;
      }
      lastTapAt = now; lastTapZone = zone;
      // Video area ke andar single tap par custom dock/header show nahi hoga
      return;
    }
    // Video area ke bahar (upar/neeche black space) tap karne par controls show/hide honge
    togglePlayerUi();
  };
  stage.addEventListener("touchend", (ev) => {
    if(!ev.changedTouches || ev.changedTouches.length !== 1) return;
    lastTouchTs = Date.now();
    onStageTap(ev.changedTouches[0].clientX, ev.changedTouches[0].clientY, ev.target, ev, true);
  }, { passive: false });
  stage.addEventListener("click", (ev) => {
    if(Date.now() - lastTouchTs < 500) return;
    onStageTap(ev.clientX, ev.clientY, ev.target, ev, false);
  });

  // Delegated batch card clicks + instant pointerdown chunk pre-warm!
  const bGrid = document.getElementById("batchGrid");
  bGrid.addEventListener("pointerdown", (ev) => {
    const card = ev.target && ev.target.closest ? ev.target.closest(".bcard[data-bid]") : null;
    if(!card) return;
    const b = ALL_BATCHES.find(x => String(x.id) === card.dataset.bid);
    if(b && b.classes === null && !b.isNew) ensureBatchLoaded(b);
  }, { passive: true });
  bGrid.addEventListener("click", (ev) => {
    const card = ev.target && ev.target.closest ? ev.target.closest(".bcard[data-bid]") : null;
    if(card) goForward({ view: "batch", b: card.dataset.bid, tab: "ov" });
  });

  // Delegated lecture card prefetch + play
  const lGrid = document.getElementById("lecGrid");
  lGrid.addEventListener("pointerdown", (ev) => {
    const card = ev.target && ev.target.closest ? ev.target.closest(".lec-card[data-lidx]") : null;
    if(!card) return;
    const c = curTopicClasses[parseInt(card.dataset.lidx, 10)];
    if(c) warmLecture(c, true);
  }, { passive: true });
  lGrid.addEventListener("click", (ev) => {
    if(ev.target && ev.target.closest && ev.target.closest("a")) return;
    const trig = ev.target && ev.target.closest ? ev.target.closest(".lec-banner, .play-btn") : null;
    if(!trig) return;
    const card = trig.closest(".lec-card[data-lidx]");
    if(!card) return;
    const idx = parseInt(card.dataset.lidx, 10);
    if(curTopicClasses[idx]) playClass(curTopicClasses[idx], curTopicClasses, idx);
  });

  // Parse tiny veerIndex (~25 KB -> <3ms!)
  try{
    const idx = JSON.parse(document.getElementById("veerIndex").textContent);
    SITE = (idx.site || "").replace(/\/$/,"");
    THUMBS = idx.thumbs || {};
    OFFLINE_BATCHES = (idx.batches || []).map(x => ({
      id:x[0], title:x[1], faculty:x[2], price:x[3], cat:x[4], tk:x[5],
      clsCount:x[6]||0, shCount:x[7]||0, ci:x[8],
      desc:"", highlights:[], classes:null, sheets:null, live:[], isNew:false
    }));
  }catch(e){}

  try{
    const raw = safeGet("veer_live_batches_v1");
    if(raw){ const arr = JSON.parse(raw); if(Array.isArray(arr) && arr.length) LIVE_NEW = arr; }
  }catch(e){}

  ALL_BATCHES = [...LIVE_NEW, ...OFFLINE_BATCHES];

  // Infinite smooth scroll sentinel for batch cards
  const sent = document.getElementById("gridSentinel");
  if("IntersectionObserver" in window && sent){
    const io = new IntersectionObserver((ents) => {
      if(ents.some(e => e.isIntersecting) && curRoute.view === "home"){
        appendMoreBatches(24);
      }
    }, { rootMargin: "500px 0px" });
    io.observe(sent);
  }

  const initRoute = parseHashRoute(location.hash);
  curRoute = initRoute;
  safeReplaceState(initRoute, routeHash(initRoute));

  if(initRoute.view !== "home") applyRoute(initRoute, false);
  else resetBatchGrid(!LIVE_NEW.length);

  // Silent low-priority background tasks AFTER first paint
  waitDomReady().then(() => {
    setTimeout(() => {
      ensureThumbBank();
      fetchJsonTimeout(LOCAL_BRIDGE + "/api/veer_proxy_ping", { mode: "cors", credentials: "omit" }, 700)
        .then(j => { if(j && j.ok) localProxyAlive = true; }).catch(() => {});
    }, 180);
  });
}

window.addEventListener("online", () => {
  if(playerOpen && curSrcs.length && isFailureOpen()){
    showToast("Network back — starting video...", 1200);
    reloadStream();
  }
});
/* VEER_FULLSITE_JS_START */
;(function(){
  if(window.__VEER_FULLSITE_V1) return;
  window.__VEER_FULLSITE_V1 = true;

  const METRICS = window.VEER_METRICS = {
    bootAt: performance.now(),
    fcpMs: null,
    lcpMs: null,
    inpMs: 0,
    domInteractiveMs: null,
    domReadyMs: null,
    routes: [],
    pdfOpens: [],
    cache: { hits: 0, misses: 0 },
    swStatus: "unsupported"
  };

  /* 1) REAL WEB VITALS TELEMETRY (FCP, LCP, INP, Navigation Timing) */
  try{
    const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if(nav){
      METRICS.domInteractiveMs = Math.round(nav.domInteractive);
      METRICS.domReadyMs = Math.round(nav.domContentLoadedEventEnd);
    }
    if(typeof PerformanceObserver !== "undefined"){
      new PerformanceObserver(list => {
        for(const e of list.getEntries()){
          if(e.name === "first-contentful-paint") METRICS.fcpMs = Math.round(e.startTime);
        }
      }).observe({ type: "paint", buffered: true });

      new PerformanceObserver(list => {
        const entries = list.getEntries();
        if(entries.length) METRICS.lcpMs = Math.round(entries[entries.length - 1].startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });

      try{
        new PerformanceObserver(list => {
          for(const e of list.getEntries()){
            if(e.interactionId && e.duration > METRICS.inpMs) METRICS.inpMs = Math.round(e.duration);
          }
        }).observe({ type: "event", buffered: true, durationThreshold: 16 });
      }catch(e){}
    }
  }catch(e){}

  /* 2) L1 RAM + L2 INDEXEDDB METADATA CACHE (Safe reusable metadata only, versioned) */
  const CACHE_VER = "veer_v2";
  const L1 = new Map();
  let idbPromise = null;

  function openIdb(){
    if(idbPromise) return idbPromise;
    if(typeof indexedDB === "undefined") return Promise.resolve(null);
    idbPromise = new Promise(resolve => {
      try{
        const req = indexedDB.open("veer_fast_meta", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if(!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      }catch(e){ resolve(null); }
    });
    return idbPromise;
  }

  window.VEER_CACHE = {
    getSync(key){
      const k = CACHE_VER + ":" + key;
      if(L1.has(k)){ METRICS.cache.hits++; return L1.get(k); }
      METRICS.cache.misses++;
      return undefined;
    },
    setSync(key, val){
      const k = CACHE_VER + ":" + key;
      if(L1.size > 160) L1.delete(L1.keys().next().value);
      L1.set(k, val);
    },
    async get(key){
      const k = CACHE_VER + ":" + key;
      if(L1.has(k)){ METRICS.cache.hits++; return L1.get(k); }
      const db = await openIdb();
      if(!db){ METRICS.cache.misses++; return undefined; }
      return new Promise(resolve => {
        try{
          const tx = db.transaction("kv", "readonly");
          const rq = tx.objectStore("kv").get(k);
          rq.onsuccess = () => {
            if(rq.result !== undefined){
              L1.set(k, rq.result);
              METRICS.cache.hits++;
              resolve(rq.result);
            }else{
              METRICS.cache.misses++;
              resolve(undefined);
            }
          };
          rq.onerror = () => { METRICS.cache.misses++; resolve(undefined); };
        }catch(e){ METRICS.cache.misses++; resolve(undefined); }
      });
    },
    async set(key, val){
      const k = CACHE_VER + ":" + key;
      if(L1.size > 160) L1.delete(L1.keys().next().value);
      L1.set(k, val);
      const db = await openIdb();
      if(!db) return;
      try{
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(val, k);
      }catch(e){}
    }
  };

  /* 3) INSTANT NAVIGATION SCROLL RESTORATION + ROUTE TRANSITION TIMING */
  const SCROLL_MAP = new Map();
  let scrollRaf = 0;
  let lastRouteKey = location.hash || "#home";
  let navStartTs = 0;

  function routeKeyNow(){ return location.hash || "#home"; }

  function saveScrollNow(){
    const k = routeKeyNow();
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    SCROLL_MAP.set(k, y);
    try{ sessionStorage.setItem("veer_sy_" + k.slice(0, 64), String(Math.round(y))); }catch(e){}
  }

  function restoreScrollFor(k){
    let y = SCROLL_MAP.get(k);
    if(y === undefined){
      try{
        const s = sessionStorage.getItem("veer_sy_" + k.slice(0, 64));
        if(s !== null) y = parseInt(s, 10) || 0;
      }catch(e){}
    }
    if(typeof y === "number" && y >= 0){
      requestAnimationFrame(() => {
        window.scrollTo(0, y);
        requestAnimationFrame(() => { if(Math.abs((window.scrollY || 0) - y) > 40) window.scrollTo(0, y); try{ window.dispatchEvent(new Event("scroll")); }catch(e){} try{ window.dispatchEvent(new Event("scroll")); }catch(e){} });
      });
    }
  }

  window.addEventListener("scroll", () => {
    if(scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; saveScrollNow(); });
  }, { passive: true });

  function onRouteChanged(kind){
    const nk = routeKeyNow();
    if(nk !== lastRouteKey){
      const dur = navStartTs ? Math.max(1, Math.round(performance.now() - navStartTs)) : 0;
      if(dur && dur < 5000){
        METRICS.routes.push({ kind, to: nk.slice(0, 48), ms: dur });
        if(METRICS.routes.length > 30) METRICS.routes.shift();
      }
      navStartTs = 0;
      lastRouteKey = nk;
      if(kind === "popstate") restoreScrollFor(nk);
    }
  }

  window.addEventListener("hashchange", () => onRouteChanged("hash"), { passive: true });
  window.addEventListener("popstate", () => onRouteChanged("popstate"), { passive: true });

  /* 4) PREDICTIVE INTERACTION PRECONNECT (Batches, Folders, Chapters, PDFs) */
  const preconnOrigins = new Set();
  function quickPreconnect(rawUrl){
    if(!rawUrl || !rawUrl.startsWith("http")) return;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if(conn && conn.saveData) return;
    try{
      const origin = new URL(rawUrl).origin;
      if(preconnOrigins.has(origin) || preconnOrigins.size > 24) return;
      preconnOrigins.add(origin);
      const l = document.createElement("link");
      l.rel = "preconnect";
      l.href = origin;
      l.crossOrigin = "";
      document.head.appendChild(l);
    }catch(e){}
  }

  document.addEventListener("pointerdown", (ev) => {
    navStartTs = performance.now();
    const target = ev.target && ev.target.closest ? ev.target.closest("a,button,[onclick],[data-pdf],[data-url]") : null;
    if(!target) return;
    const href = target.getAttribute("href") || target.getAttribute("data-pdf") || target.getAttribute("data-url") || "";
    if(href.startsWith("http")){
      quickPreconnect(href);
      if(/\.pdf(\?|$)/i.test(href)){
        METRICS.pdfOpens.push({ url: href.slice(0, 60), at: Math.round(performance.now()) });
        if(METRICS.pdfOpens.length > 15) METRICS.pdfOpens.shift();
      }
    }
  }, { passive: true });

  /* 5) IMAGE PRIORITY & LAZY DECODING SCHEDULER + PDF MODAL CLEANUP */
  function optimizeVisibleImages(){
    const imgs = document.getElementsByTagName("img");
    for(let i = 0; i < imgs.length; i++){
      const im = imgs[i];
      if(im._vOpt) continue;
      im._vOpt = true;
      im.decoding = "async";
      if(i < 5){
        try{ im.fetchPriority = "high"; }catch(e){}
      }else if(!im.getAttribute("loading")){
        im.loading = "lazy";
      }
    }
  }

  let imgTimer = null;
  const scheduleImgOpt = () => {
    if(imgTimer) return;
    imgTimer = setTimeout(() => { imgTimer = null; optimizeVisibleImages(); }, 90);
  };

  window.addEventListener("DOMContentLoaded", () => {
    optimizeVisibleImages();
    const appRoot = document.getElementById("app") || document.getElementById("main") || document.body;
    if(appRoot && typeof MutationObserver !== "undefined"){
      new MutationObserver(scheduleImgOpt).observe(appRoot, { childList: true, subtree: true });
    }
  }, { once: true });

  // Clean up hidden PDF modal iframes to free Android Chrome memory
  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if(!btn) return;
    const txt = (btn.textContent || "").trim().toLowerCase();
    if(txt === "close" || txt === "✕" || txt === "x"){
      setTimeout(() => {
        document.querySelectorAll("iframe").forEach(fr => {
          if(fr.id === "ytPlayerHost" || fr.closest("#playerModal")) return;
          const box = fr.closest(".modal,[id*='pdf' i],[id*='doc' i]");
          if(box && (box.style.display === "none" || box.classList.contains("hidden"))){
            try{ fr.src = "about:blank"; }catch(e){}
          }
        });
      }, 150);
    }
  }, { passive: true });

  /* 6) SERVICE WORKER REGISTRATION (HTTP localhost/veersw3 only, deferred after load) */
  window.addEventListener("load", () => {
    const runIdle = window.requestIdleCallback || (fn => setTimeout(fn, 600));
    runIdle(() => {
      openIdb();
      if("serviceWorker" in navigator && (location.hostname === "127.0.0.1" || location.hostname === "localhost")){
        navigator.serviceWorker.register("/sw.js", { scope: "/" })
          .then(reg => { METRICS.swStatus = reg.active ? "active" : "registered"; })
          .catch(err => { METRICS.swStatus = "error:" + (err && err.message ? err.message : "fail"); });
      }else{
        METRICS.swStatus = "skipped_non_http";
      }
    });
  }, { once: true });

  /* 7) REAL PERFORMANCE SUMMARY HELPER */
  window.veerPerfReport = function(){
    const vPerf = Array.isArray(window.VEER_PERF) ? window.VEER_PERF : [];
    const totalCache = METRICS.cache.hits + METRICS.cache.misses;
    const mem = performance && performance.memory ? {
      usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
      totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1)
    } : null;
    const out = {
      fcpMs: METRICS.fcpMs,
      lcpMs: METRICS.lcpMs,
      inpMs: METRICS.inpMs,
      domInteractiveMs: METRICS.domInteractiveMs,
      domReadyMs: METRICS.domReadyMs,
      swStatus: METRICS.swStatus,
      cacheHitRate: totalCache ? Math.round((METRICS.cache.hits / totalCache) * 100) + "%" : "n/a",
      recentRoutes: METRICS.routes.slice(-8),
      videoStartups: vPerf.slice(-8),
      memory: mem
    };
    console.table(vPerf.slice(-8));
    return out;
  };
})();
/* VEER_FULLSITE_JS_END */
/* VEER_STICKY_BACK_FIX_START */
;(function(){
  if(window.__VEER_STICKY_BACK_V1) return;
  window.__VEER_STICKY_BACK_V1 = true;

  function findHeaderEl(){
    const t = document.getElementById("topTitle");
    if(t){
      const h = t.closest("header, .topbar, .top, nav");
      if(h) return h;
      if(t.parentElement && t.parentElement.parentElement) return t.parentElement.parentElement;
    }
    return document.querySelector("header, .topbar, .top");
  }

  function hasCards(el){
    if(!el) return false;
    return !!el.querySelector(".bcard, .card, .batch-card, [data-batch-id]") || (el.textContent && el.textContent.includes("ACCESS BATCH"));
  }

  function findSearchWrap(){
    const inp = document.querySelector('input[placeholder*="Search" i], input[type="search"]');
    if(!inp) return null;
    let cur = inp;
    while(cur.parentElement && cur.parentElement !== document.body){
      const p = cur.parentElement;
      if(hasCards(p) || p.id === "homeView" || p.id === "batchesView" || p.id === "app" || p.tagName === "MAIN") break;
      if(p.querySelector("button") && /all batches/i.test(p.textContent || "")) break;
      cur = p;
    }
    return cur;
  }

  function findCatWrap(){
    const btns = document.querySelectorAll("button, .chip, .pill, .cat, .tab, a");
    let allBtn = null;
    for(const b of btns){
      if(/^all batches$/i.test((b.textContent || "").trim())){ allBtn = b; break; }
    }
    if(!allBtn) return null;
    let cur = allBtn.parentElement;
    while(cur && cur.parentElement && cur.parentElement !== document.body){
      const p = cur.parentElement;
      if(hasCards(p) || p.id === "homeView" || p.id === "batchesView" || p.id === "app" || p.tagName === "MAIN") break;
      if(p.querySelector('input[placeholder*="Search" i]')) break;
      cur = p;
    }
    return cur;
  }

  function clearStickyOverflowBlockers(el){
    let p = el ? el.parentElement : null;
    while(p && p !== document.documentElement){
      const cs = getComputedStyle(p);
      if(cs.overflow === "hidden" || cs.overflowY === "hidden" || cs.overflowY === "auto" || cs.overflowY === "scroll"){
        if(p !== document.body && !p.classList.contains("modal")){
          if(cs.overflowY === "hidden"){
            p.style.overflowX = "clip";
            p.style.overflowY = "visible";
          }
        }
      }
      p = p.parentElement;
    }
  }

  function updateStickyHeights(){
    const hdr = findHeaderEl();
    if(hdr){
      const h = Math.max(44, Math.floor(hdr.getBoundingClientRect().height));
      document.documentElement.style.setProperty("--veer-hdr-h", h + "px");
      const bg = getComputedStyle(hdr).backgroundColor || getComputedStyle(document.body).backgroundColor;
      if(bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent"){
        document.documentElement.style.setProperty("--veer-sticky-bg", bg);
      }
    }
    const srch = document.querySelector(".veer-sticky-search-only");
    if(srch){
      const sh = Math.max(42, Math.floor(srch.getBoundingClientRect().height));
      document.documentElement.style.setProperty("--veer-srch-h", sh + "px");
    }
  }

  function ensureStickyControls(){
    const inp = document.querySelector('input[placeholder*="Search" i], input[type="search"]');
    // Typing ke dauran DOM move mat karein taaki keyboard band na ho
    if(inp && document.activeElement === inp){
      updateStickyHeights();
      return;
    }
    const sw = findSearchWrap();
    const cw = findCatWrap();
    updateStickyHeights();
    if(!sw && !cw) return;

    const existing = document.getElementById("veerStickySubbar");
    if(existing && (!sw || existing.contains(sw)) && (!cw || existing.contains(cw))){
      clearStickyOverflowBlockers(existing);
      updateStickyHeights();
      return;
    }

    if(sw && cw && sw === cw){
      sw.classList.add("veer-sticky-controls");
      clearStickyOverflowBlockers(sw);
      updateStickyHeights();
      return;
    }

    if(sw && cw && sw.parentElement && sw.parentElement === cw.parentElement && !hasCards(sw) && !hasCards(cw)){
      const parent = sw.parentElement;
      const box = existing || document.createElement("div");
      box.id = "veerStickySubbar";
      box.className = "veer-sticky-controls";
      const pcs = getComputedStyle(parent);
      const pl = parseFloat(pcs.paddingLeft) || 0;
      const pr = parseFloat(pcs.paddingRight) || 0;
      if(pl > 0 || pr > 0){
        box.style.marginLeft = (-pl) + "px";
        box.style.marginRight = (-pr) + "px";
        box.style.paddingLeft = pl + "px";
        box.style.paddingRight = pr + "px";
      }
      parent.insertBefore(box, sw);
      box.appendChild(sw);
      if(!sw.contains(cw)) box.appendChild(cw);
      clearStickyOverflowBlockers(box);
      updateStickyHeights();
      return;
    }

    if(sw && !hasCards(sw)){
      sw.classList.add("veer-sticky-search-only");
      clearStickyOverflowBlockers(sw);
    }
    if(cw && !hasCards(cw)){
      cw.classList.add("veer-sticky-cats-only");
      clearStickyOverflowBlockers(cw);
    }
    updateStickyHeights();
  }

  /* BACK NAVIGATION & REMAINING BATCHES RECOVERY */
  let wakeTimer = null;
  function wakeAllRemainingBatches(isBackEvent){
    const h = location.hash || "";
    const isHomeHash = (!h || h === "#" || h === "#home" || h === "#/" || (!h.includes("b=") && !h.includes("play=")));
    if(!isHomeHash) return;

    // 1) Agar koi Load More button ya pagination trigger maujood ho to use activate karein
    document.querySelectorAll("button, .load-more, [data-load-more]").forEach(btn => {
      const txt = (btn.textContent || "").trim();
      if(/load more|show more|more batches/i.test(txt) && btn.offsetParent !== null){
        const r = btn.getBoundingClientRect();
        if(r.top < window.innerHeight + 900) try{ btn.click(); }catch(e){}
      }
    });

    // 2) Known batch-append functions (agar app mein paginated batch renderer ho)
    ["renderMoreBatches", "loadMoreBatches", "appendMoreBatches", "renderNextBatchPage"].forEach(fnName => {
      if(typeof window[fnName] === "function"){
        try{ window[fnName](); }catch(e){}
      }
    });

    // 3) Visible & upcoming batch thumbnails ko turant decode/load karwayein
    const imgs = document.getElementsByTagName("img");
    const vh = window.innerHeight || 800;
    for(let i = 0; i < imgs.length; i++){
      const im = imgs[i];
      if(im.offsetParent === null) continue;
      const r = im.getBoundingClientRect();
      if(r.bottom >= -300 && r.top <= vh + 900){
        if(im.loading === "lazy") im.loading = "eager";
        const ds = im.getAttribute("data-src");
        if(ds && (!im.src || im.src === location.href)) im.src = ds;
      }
    }

    // 4) Scroll/resize events dispatch karein taaki koi bhi IntersectionObserver/scroll-loader wake ho jaye
    if(isBackEvent){
      try{ window.dispatchEvent(new Event("scroll")); }catch(e){}
      try{ window.dispatchEvent(new Event("resize")); }catch(e){}
    }
  }

  function onHomeReturn(){
    ensureStickyControls();
    clearTimeout(wakeTimer);
    wakeTimer = setTimeout(() => {
      ensureStickyControls();
      wakeAllRemainingBatches(true);
      setTimeout(() => wakeAllRemainingBatches(true), 240);
      setTimeout(() => wakeAllRemainingBatches(false), 600);
    }, 60);
  }

  window.addEventListener("popstate", onHomeReturn, { passive: true });
  window.addEventListener("hashchange", onHomeReturn, { passive: true });
  window.addEventListener("resize", () => { updateStickyHeights(); }, { passive: true });
  window.addEventListener("scroll", () => {
    const doc = document.documentElement;
    if((window.scrollY + window.innerHeight) >= (doc.scrollHeight - 750)){
      wakeAllRemainingBatches(false);
    }
  }, { passive: true });

  // DOM changes par sticky bar & header height sync rakhein
  let mutTimer = null;
  function bindObservers(){
    ensureStickyControls();
    const hdr = findHeaderEl();
    if(hdr && typeof ResizeObserver !== "undefined"){
      try{ new ResizeObserver(updateStickyHeights).observe(hdr); }catch(e){}
    }
    const root = document.getElementById("app") || document.getElementById("main") || document.body;
    if(root && typeof MutationObserver !== "undefined"){
      new MutationObserver(() => {
        if(mutTimer) return;
        mutTimer = setTimeout(() => {
          mutTimer = null;
          ensureStickyControls();
        }, 70);
      }).observe(root, { childList: true, subtree: true });
    }
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bindObservers, { once: true });
  }else{
    bindObservers();
  }
})();
/* VEER_STICKY_BACK_FIX_END */
/* VEER_SPEED_PRO_JS_START */
;(function(){
  if(window.__VEER_SPEED_PRO_V2) return;
  window.__VEER_SPEED_PRO_V2 = true;

  const ALL_SPEEDS = [
    0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2,
    2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4,
    4.25, 4.5, 4.75, 5
  ];
  const QUICK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5];

  let preferredRate = 1.0;
  let activeAppliedRate = 1.0;
  let popoverOpen = false;
  let supportedRates = null; // null => full 0.25x-5.0x HTML5 range; array => YouTube API supported list
  let speedEngineMode = "html5"; // "html5" | "youtube" | "frame-hls" | "frame-ext"

  function clampRate(val){
    const n = parseFloat(val);
    if(!isFinite(n)) return 1.0;
    const clamped = Math.min(5.0, Math.max(0.25, Math.round(n * 4) / 4));
    return clamped;
  }

  function fmtRate(r){
    const n = Number(r);
    if(!isFinite(n)) return "1.0x";
    return (Number.isInteger(n) ? n.toFixed(1) : String(Number(n.toFixed(2)))) + "x";
  }

  function rateEq(a, b){
    return Math.abs(Number(a) - Number(b)) < 0.015;
  }

  function detectSpeedEngine(){
    if(typeof isYtSlotActive === "function" && isYtSlotActive()) return "youtube";
    const fslot = document.getElementById("vidFrameSlot");
    if(fslot && !fslot.classList.contains("hidden")){
      const fr = fslot.querySelector("iframe");
      if(fr && fr.src && fr.src.includes("/yt_embed")) return "youtube";
      if(fr && fr.src && fr.src.includes("/frame_player")) return "frame-hls";
      return "frame-ext";
    }
    return "html5";
  }

  function setSpdNote(msg){
    const el = document.getElementById("spdNote");
    if(!el) return;
    if(msg){
      el.textContent = msg;
      el.classList.remove("hidden");
    }else{
      el.textContent = "";
      el.classList.add("hidden");
    }
  }

  function syncSpeedUi(){
    const hiddenSel = document.getElementById("spdSel");
    if(hiddenSel) hiddenSel.value = String(preferredRate);

    const valEl = document.getElementById("spdCurVal");
    if(valEl){
      valEl.textContent = (speedEngineMode === "frame-ext") ? "Frame" : fmtRate(activeAppliedRate);
    }

    const capEl = document.getElementById("spdPopCap");
    if(capEl){
      if(speedEngineMode === "youtube" && Array.isArray(supportedRates) && supportedRates.length){
        const mn = Math.min(...supportedRates), mx = Math.max(...supportedRates);
        capEl.textContent = `YouTube: ${fmtRate(mn)} – ${fmtRate(mx)}`;
      }else if(speedEngineMode === "frame-ext"){
        capEl.textContent = "Use Frame Menu";
      }else{
        capEl.textContent = "0.25x – 5.0x";
      }
    }

    const isAllowed = (r) => {
      if(speedEngineMode === "frame-ext") return false;
      if(Array.isArray(supportedRates)) return supportedRates.some(x => rateEq(x, r));
      return true;
    };

    document.querySelectorAll("#spdQuickRail .vp-spd-chip, #spdGrid .vp-spd-opt").forEach(btn => {
      const r = parseFloat(btn.dataset.rate);
      const allowed = isAllowed(r);
      const isAct = allowed && rateEq(r, activeAppliedRate);
      btn.classList.toggle("active", isAct);
      btn.classList.toggle("is-disabled", !allowed);
      btn.disabled = !allowed;
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    const activeChip = document.querySelector("#spdQuickRail .vp-spd-chip.active");
    if(activeChip && typeof activeChip.scrollIntoView === "function"){
      try{ activeChip.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }catch(e){}
    }
  }

  function buildSpeedControls(){
    const rail = document.getElementById("spdQuickRail");
    const grid = document.getElementById("spdGrid");
    if(rail && !rail.childElementCount){
      const frag = document.createDocumentFragment();
      QUICK_SPEEDS.forEach(r => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "vp-spd-chip";
        b.dataset.rate = String(r);
        b.textContent = fmtRate(r);
        b.onclick = (ev) => { ev.stopPropagation(); applySpeed(r, true); };
        frag.appendChild(b);
      });
      rail.appendChild(frag);
    }
    if(grid && !grid.childElementCount){
      const frag = document.createDocumentFragment();
      ALL_SPEEDS.forEach(r => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "vp-spd-opt";
        b.role = "option";
        b.dataset.rate = String(r);
        b.textContent = fmtRate(r);
        b.onclick = (ev) => {
          ev.stopPropagation();
          applySpeed(r, true);
          closeSpeedPopover();
        };
        frag.appendChild(b);
      });
      grid.appendChild(frag);
    }
  }

  function openSpeedPopover(){
    const pop = document.getElementById("spdPopover");
    const trig = document.getElementById("spdTriggerBtn");
    if(!pop) return;
    buildSpeedControls();
    refreshEngineSpeedCaps();
    pop.classList.remove("hidden");
    popoverOpen = true;
    if(trig) trig.setAttribute("aria-expanded", "true");
    // Prevent Cinema Auto-Hide while user picks speed
    if(typeof selectOpen !== "undefined") selectOpen = true;
    if(typeof clearUiTimer === "function") clearUiTimer();
    const act = pop.querySelector(".vp-spd-opt.active");
    if(act) try{ act.scrollIntoView({ block: "nearest" }); }catch(e){}
  }

  function closeSpeedPopover(){
    const pop = document.getElementById("spdPopover");
    const trig = document.getElementById("spdTriggerBtn");
    if(pop) pop.classList.add("hidden");
    popoverOpen = false;
    if(trig) trig.setAttribute("aria-expanded", "false");
    if(typeof selectOpen !== "undefined") selectOpen = false;
    if(typeof scheduleUiHide === "function" && typeof playerOpen !== "undefined" && playerOpen){
      scheduleUiHide(3200);
    }
  }

  function toggleSpeedPopover(ev){
    if(ev) ev.stopPropagation();
    if(popoverOpen) closeSpeedPopover();
    else openSpeedPopover();
  }

  function refreshEngineSpeedCaps(){
    speedEngineMode = detectSpeedEngine();
    if(speedEngineMode === "youtube"){
      let avail = null;
      try{
        const _ytObj = window._veerActiveYtAdapter || (typeof ytPlayer !== "undefined" ? ytPlayer : null);
        if(_ytObj && typeof _ytObj.getAvailablePlaybackRates === "function"){
          const arr = _ytObj.getAvailablePlaybackRates();
          if(Array.isArray(arr) && arr.length) avail = arr.slice().sort((a, b) => a - b);
        }
      }catch(e){}
      supportedRates = avail || [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
      const maxYt = Math.max(...supportedRates);
      if(preferredRate > maxYt){
        setSpdNote(`YouTube supports up to ${fmtRate(maxYt)} (active: ${fmtRate(activeAppliedRate)})`);
      }else{
        setSpdNote("");
      }
    }else if(speedEngineMode === "frame-ext"){
      supportedRates = [];
      setSpdNote("Frame mode: change speed from video ⋮ menu, or switch to Native/HLS for up to 5.0x.");
    }else{
      supportedRates = null;
      setSpdNote("");
    }
    syncSpeedUi();
  }

  function applySpeed(val, isUserAction){
    const req = clampRate(val);
    preferredRate = req;
    try{ safeSet("veer_spd", String(req)); }catch(e){}
    const hiddenSel = document.getElementById("spdSel");
    if(hiddenSel) hiddenSel.value = String(req);

    speedEngineMode = detectSpeedEngine();

    // 1) YOUTUBE OFFICIAL IFRAME API
    if(speedEngineMode === "youtube"){
      let avail = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
      try{
        const _ytObj = window._veerActiveYtAdapter || (typeof ytPlayer !== "undefined" ? ytPlayer : null);
        if(_ytObj && typeof _ytObj.getAvailablePlaybackRates === "function"){
          const a = _ytObj.getAvailablePlaybackRates();
          if(Array.isArray(a) && a.length) avail = a.slice().sort((x, y) => x - y);
        }
      }catch(e){}
      supportedRates = avail;
      const maxYt = Math.max(...avail);
      const target = avail.reduce((best, r) => (Math.abs(r - req) < Math.abs(best - req) ? r : best), avail[0]);
      try{
        const _ytSet = window._veerActiveYtAdapter || (typeof ytPlayer !== "undefined" ? ytPlayer : null);
        if(_ytSet && typeof _ytSet.setPlaybackRate === "function"){
          _ytSet.setPlaybackRate(target);
          const verified = typeof _ytSet.getPlaybackRate === "function" ? _ytSet.getPlaybackRate() : target;
          activeAppliedRate = isFinite(verified) && verified > 0 ? verified : target;
        }else{
          activeAppliedRate = target;
        }
      }catch(e){
        activeAppliedRate = target;
      }
      if(req > maxYt){
        setSpdNote(`YouTube supports up to ${fmtRate(maxYt)} — applied ${fmtRate(activeAppliedRate)}`);
        if(isUserAction) showToast(`YouTube max speed is ${fmtRate(maxYt)}`, 1700);
      }else{
        setSpdNote("");
        if(isUserAction) showToast(`Speed: ${fmtRate(activeAppliedRate)}`, 1000);
      }
      syncSpeedUi();
      return;
    }

    // 2) SAME-ORIGIN /frame_player (HLS FRAME)
    if(speedEngineMode === "frame-hls"){
      supportedRates = null;
      const fr = document.querySelector("#vidFrameSlot iframe");
      if(fr){
        try{
          const iv = fr.contentDocument && fr.contentDocument.getElementById("v");
          if(iv){
            try{ iv.preservesPitch = true; iv.webkitPreservesPitch = true; }catch(e){}
            iv.playbackRate = req;
            activeAppliedRate = iv.playbackRate || req;
          }else if(fr.contentWindow){
            fr.contentWindow.postMessage({ type: "veer_set_speed", rate: req }, "*");
            activeAppliedRate = req;
          }
        }catch(e){
          try{ fr.contentWindow.postMessage({ type: "veer_set_speed", rate: req }, "*"); }catch(x){}
          activeAppliedRate = req;
        }
      }
      setSpdNote(req > 4 ? "High speed (>4.0x): Chrome may mute audio while keeping video smooth." : "");
      if(isUserAction) showToast(`Speed: ${fmtRate(activeAppliedRate)}`, 1000);
      syncSpeedUi();
      return;
    }

    // 3) CROSS-ORIGIN FRAME (Honest limitation — never fake speed!)
    if(speedEngineMode === "frame-ext"){
      supportedRates = [];
      setSpdNote("Frame mode: change speed inside video ⋮ menu, or switch to Native/HLS for up to 5.0x.");
      if(isUserAction) showToast("Switch to Native/HLS for 5.0x speed control", 1600);
      syncSpeedUi();
      return;
    }

    // 4) HTML5 <video> (NATIVE MP4 & HLS.js) — Real playbackRate + verification!
    supportedRates = null;
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v){
      try{ v.preservesPitch = true; v.webkitPreservesPitch = true; }catch(e){}
      let actual = req;
      try{
        v.defaultPlaybackRate = req;
        v.playbackRate = req;
        actual = v.playbackRate;
      }catch(err){
        // Graceful fallback if an older browser rejects >4.0x
        const fallback = Math.min(req, 4.0);
        try{ v.playbackRate = fallback; actual = v.playbackRate; }catch(e2){ actual = v.playbackRate || 1.0; }
      }
      activeAppliedRate = actual;
      if(Math.abs(actual - req) > 0.05){
        setSpdNote(`Browser capped playback speed at ${fmtRate(actual)}`);
        if(isUserAction) showToast(`Browser max supported: ${fmtRate(actual)}`, 1600);
      }else if(actual > 4.0){
        setSpdNote("Note: Chrome may mute audio above 4.0x while playing video at " + fmtRate(actual));
        if(isUserAction) showToast(`Speed: ${fmtRate(actual)}`, 1100);
      }else{
        setSpdNote("");
        if(isUserAction) showToast(`Speed: ${fmtRate(actual)}`, 1000);
      }
    }else{
      activeAppliedRate = req;
      setSpdNote("");
    }
    syncSpeedUi();
  }

  // Override global setSpeed cleanly so all existing callers use the upgraded 5.0x engine
  window.setSpeed = function(val){ applySpeed(val, true); };
  window._veerApplySavedSpeed = function(){ applySpeed(preferredRate, false); };
  window._veerSyncYtSpeed = function(playerObj){
    try{
      if(playerObj && typeof playerObj.getAvailablePlaybackRates === "function"){
        const a = playerObj.getAvailablePlaybackRates();
        if(Array.isArray(a) && a.length) supportedRates = a.slice().sort((x, y) => x - y);
      }
      if(playerObj && typeof playerObj.getPlaybackRate === "function"){
        const cur = playerObj.getPlaybackRate();
        if(isFinite(cur) && cur > 0) activeAppliedRate = cur;
      }
    }catch(e){}
    speedEngineMode = "youtube";
    refreshEngineSpeedCaps();
  };

  // Sync HTML5 video ratechange & new stream start
  function hookVideoRateSync(v){
    if(!v || v._spdBound) return;
    v._spdBound = true;
    v.addEventListener("loadedmetadata", () => {
      if(detectSpeedEngine() === "html5") applySpeed(preferredRate, false);
    });
    v.addEventListener("playing", () => {
      if(detectSpeedEngine() === "html5"){
        if(Math.abs(v.playbackRate - preferredRate) > 0.02) applySpeed(preferredRate, false);
        else{ activeAppliedRate = v.playbackRate; refreshEngineSpeedCaps(); }
      }
    });
    v.addEventListener("ratechange", () => {
      if(detectSpeedEngine() === "html5" && isFinite(v.playbackRate) && v.playbackRate > 0){
        activeAppliedRate = v.playbackRate;
        syncSpeedUi();
      }
    });
  }

  // Wrap existing player lifecycle hooks safely (additive, no rebuild)
  if(typeof bindCinemaVideo === "function"){
    const _origBind = bindCinemaVideo;
    bindCinemaVideo = function(v){
      const r = _origBind.apply(this, arguments);
      hookVideoRateSync(v);
      return r;
    };
  }
  if(typeof forcePlay === "function"){
    const _origForcePlay = forcePlay;
    forcePlay = function(v, spd){
      hookVideoRateSync(v);
      const useRate = clampRate(spd || preferredRate);
      try{ v.preservesPitch = true; v.webkitPreservesPitch = true; v.defaultPlaybackRate = useRate; }catch(e){}
      const r = _origForcePlay.call(this, v, useRate);
      activeAppliedRate = (v && isFinite(v.playbackRate)) ? v.playbackRate : useRate;
      refreshEngineSpeedCaps();
      return r;
    };
  }
  if(typeof closePlayer === "function"){
    const _origClose = closePlayer;
    closePlayer = function(){
      closeSpeedPopover();
      return _origClose.apply(this, arguments);
    };
  }
  if(typeof runNextStep === "function"){
    const _origRunNext = runNextStep;
    runNextStep = function(){
      closeSpeedPopover();
      const r = _origRunNext.apply(this, arguments);
      setTimeout(refreshEngineSpeedCaps, 120);
      return r;
    };
  }

  // Receive actual speed ack from /frame_player
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(d && typeof d === "object" && d.type === "veer_speed_ack" && isFinite(d.actual)){
      activeAppliedRate = d.actual;
      syncSpeedUi();
    }
  });

  // Bind UI triggers, outside-click dismissal, and Escape-key dismissal
  function initSpeedUi(){
    const saved = safeGet("veer_spd");
    preferredRate = saved ? clampRate(saved) : 1.0;
    activeAppliedRate = preferredRate;
    buildSpeedControls();

    const trig = document.getElementById("spdTriggerBtn");
    if(trig && !trig._b){ trig._b = true; trig.addEventListener("click", toggleSpeedPopover); }

    const rst = document.getElementById("spdResetBtn");
    if(rst && !rst._b){ rst._b = true; rst.addEventListener("click", (ev) => { ev.stopPropagation(); applySpeed(1.0, true); closeSpeedPopover(); }); }

    const cls = document.getElementById("spdPopCloseBtn");
    if(cls && !cls._b){ cls._b = true; cls.addEventListener("click", (ev) => { ev.stopPropagation(); closeSpeedPopover(); }); }

    const pop = document.getElementById("spdPopover");
    if(pop && !pop._b){ pop._b = true; pop.addEventListener("click", (ev) => ev.stopPropagation()); }

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) hookVideoRateSync(v);
    syncSpeedUi();
  }

  document.addEventListener("pointerdown", (ev) => {
    if(!popoverOpen) return;
    const sec = document.getElementById("spdSection");
    if(sec && !sec.contains(ev.target)) closeSpeedPopover();
  }, { passive: true });

  document.addEventListener("keydown", (ev) => {
    if(ev.key === "Escape" && popoverOpen){
      ev.preventDefault();
      ev.stopPropagation();
      closeSpeedPopover();
    }
  }, true);

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", initSpeedUi, { once: true });
  }else{
    initSpeedUi();
  }
})();
/* VEER_SPEED_PRO_JS_END */
/* VEER_FRAME720_SMOOTH_START */
;(function(){
  if(window.__VEER_FRAME720_SMOOTH_V1) return;
  window.__VEER_FRAME720_SMOOTH_V1 = true;

  // 1) SMOOTH MODE AUTO-ENABLED BY DEFAULT (new key so old 480p-cap preference does not disable upgraded Smooth Mode)
  const SMOOTH_KEY = "veer_smooth_v2";
  if(safeGet(SMOOTH_KEY) === null || safeGet(SMOOTH_KEY) === ""){
    safeSet(SMOOTH_KEY, "1");
  }
  antiBufferMode = safeGet(SMOOTH_KEY) !== "0";

  function syncSmoothVisual(){
    const b = document.getElementById("abBtn");
    if(b){
      b.classList.toggle("on", !!antiBufferMode);
      b.setAttribute("aria-pressed", antiBufferMode ? "true" : "false");
    }
    const m = document.getElementById("playerModal");
    if(m) m.classList.toggle("smooth-active", !!antiBufferMode);
  }

  // 2) QUALITY PRIORITY HELPER: 720p -> 480p -> 360p -> 240p (1080p+ kept manually selectable)
  function prefQualityRank(label){
    const h = typeof qualityHeight === "function" ? qualityHeight(label) : 0;
    if(h === 720) return 1;
    if(h === 480) return 2;
    if(h === 360) return 3;
    if(h === 240) return 4;
    if(h > 720) return 5;
    if(h > 0) return 6;
    return 7;
  }

  function findPreferred720Level(h){
    if(!h || !h.levels || !h.levels.length) return -1;
    let exact720 = -1, bestUnder720 = -1, bestUnderH = -1, lowestIdx = 0, lowestH = Infinity;
    for(let i = 0; i < h.levels.length; i++){
      const ht = h.levels[i].height || 0;
      if(ht > 0 && ht < lowestH){ lowestH = ht; lowestIdx = i; }
      if(ht === 720){ exact720 = i; break; }
      if(ht > 0 && ht < 720 && ht > bestUnderH){ bestUnderH = ht; bestUnder720 = i; }
    }
    if(exact720 >= 0) return exact720;
    if(bestUnder720 >= 0) return bestUnder720;
    return lowestIdx;
  }

  function findCap720Level(h){
    if(!h || !h.levels || !h.levels.length) return -1;
    let capIdx = -1, bestH = -1;
    for(let i = 0; i < h.levels.length; i++){
      const ht = h.levels[i].height || 0;
      if(ht > 0 && ht <= 720 && ht >= bestH){ bestH = ht; capIdx = i; }
    }
    return capIdx;
  }

  function ytQualToLabel(q){
    const map = { hd2160: "2160p", hd1440: "1440p", hd1080: "1080p", hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p" };
    return map[q] || "";
  }

  // Upgrade HLS level capping & 720p-first selection (preserves 1080p manual selection & real resolution display)
  window.applyHlsCap = function(h){
    if(!h || !h.levels || !h.levels.length) return;
    const net = typeof getNetProfile === "function" ? getNetProfile() : { slow: false, saveData: false };
    const pref720 = findPreferred720Level(h);
    const cap720 = findCap720Level(h);

    // Smooth mode optimizes steady buffer & caps auto-ABR at 720p (never blocking 720p like the old 480p cap!)
    if(antiBufferMode){
      if(h.config){
        h.config.maxBufferLength = net.slow ? 24 : 35;
        h.config.maxMaxBufferLength = net.slow ? 50 : 75;
        h.config.abrBandWidthFactor = 0.78;
        h.config.abrBandWidthUpFactor = 0.62;
      }
      if(!userPickedQuality && cap720 >= 0) h.autoLevelCapping = cap720;
    }else{
      if(!userPickedQuality) h.autoLevelCapping = -1;
    }

    // Request 720p immediately when network is not 2g/saveData; allow ABR step-down if bandwidth cannot sustain 720p
    if(!userPickedQuality && pref720 >= 0 && !net.saveData && net.eff !== "2g" && net.eff !== "slow-2g"){
      try{
        h.nextLevel = pref720;
        if(h.currentLevel < 0) h.loadLevel = pref720;
      }catch(e){}
    }

    // Bind real level-switch listener once so UI ALWAYS reflects actual playing resolution (never faked)
    if(!h._veer720Bound){
      h._veer720Bound = true;
      h.on(Hls.Events.LEVEL_SWITCHED, (_e, d) => {
        if(!d || typeof d.level !== "number" || !h.levels[d.level]) return;
        const ht = h.levels[d.level].height || 0;
        const lbl = ht ? (ht + "p") : "";
        const stEl = document.getElementById("vstat");
        if(stEl && lbl && !stEl.textContent.includes("ERR") && !stEl.textContent.includes("BUFFER")){
          const base = stEl.textContent.replace(/\s+\d{3,4}p\b/g, "").split("•")[0].trim();
          const tail = stEl.textContent.includes("•") ? (" • " + stEl.textContent.split("•").slice(1).join("•").trim()) : "";
          stEl.textContent = `${base} ${lbl}${tail}`;
        }
      });
    }
  };

  // Override toggleAntiBuffer to sync Smooth Mode across HTML5, HLS, and active Frame player
  window.toggleAntiBuffer = function(){
    antiBufferMode = !antiBufferMode;
    safeSet(SMOOTH_KEY, antiBufferMode ? "1" : "0");
    syncSmoothVisual();
    showToast(antiBufferMode ? "Smooth Mode ON (720p Smart Buffer)" : "Smooth Mode OFF (Unrestricted ABR)", 1600);
    if(hlsInst) window.applyHlsCap(hlsInst);
    if(activeFrameBridge && activeFrameBridge.frame && activeFrameBridge.frame.contentWindow){
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_set_smooth", enabled: antiBufferMode }, "*"); }catch(e){}
    }
  };

  // Upgrade client-side manifest prefetch target parser to prefer 720p variant over lowest bitrate
  if(typeof parseFirstHlsTargets === "function"){
    window.parseFirstHlsTargets = function(txt, baseUrl){
      const lines = txt.split(/\r?\n/);
      if(txt.includes("#EXT-X-STREAM-INF")){
        const variants = [];
        for(let i = 0; i < lines.length; i++){
          if(lines[i].startsWith("#EXT-X-STREAM-INF")){
            const rm = lines[i].match(/RESOLUTION=\d+x(\d+)/i);
            const bm = lines[i].match(/BANDWIDTH=(\d+)/i);
            const ht = rm ? parseInt(rm[1], 10) : 0;
            const bw = bm ? parseInt(bm[1], 10) : 0;
            let j = i + 1;
            while(j < lines.length && (!lines[j].trim() || lines[j].trim().startsWith("#"))) j++;
            if(j < lines.length){
              try{ variants.push({ url: new URL(lines[j].trim(), baseUrl).href, ht, bw }); }catch(e){}
            }
          }
        }
        if(variants.length){
          const exact720 = variants.find(v => v.ht === 720);
          const under720 = variants.filter(v => v.ht > 0 && v.ht < 720).sort((a, b) => b.ht - a.ht)[0];
          const chosen = exact720 || under720 || variants.sort((a, b) => a.bw - b.bw)[0];
          return { isMaster: true, mediaUrl: chosen.url, keyUrl: "", segUrl: "" };
        }
      }
      let keyUrl = "", segUrl = "";
      for(let i = 0; i < lines.length; i++){
        const ln = lines[i].trim();
        if(!keyUrl && ln.includes('URI="')){
          const km = ln.match(/URI="([^"]+)"/);
          if(km){ try{ keyUrl = new URL(km[1], baseUrl).href; }catch(e){} }
        }
        if(!segUrl && ln && !ln.startsWith("#")){
          try{ segUrl = new URL(ln, baseUrl).href; }catch(e){}
        }
        if(keyUrl && segUrl) break;
      }
      return { isMaster: false, mediaUrl: baseUrl, keyUrl, segUrl };
    };
  }

  // 3) ACTIVE FRAME-FIRST BRIDGE & TELEMETRY STATE
  let activeFrameBridge = null; // { run, session, frame, isHlsBridge, ready, curTime, dur, levels, currentLevel, height, buffCount }
  let frameSessionSeq = 0;
  let frameFallbackTimer = null;
  let curFailedAttempts = 0;
  let curBufferEvents = 0;
  let curInitMs = 0;
  let smoothRecoveryTimer = null;

  function clearFrameTimers(){
    if(frameFallbackTimer){ clearTimeout(frameFallbackTimer); frameFallbackTimer = null; }
    if(smoothRecoveryTimer){ clearTimeout(smoothRecoveryTimer); smoothRecoveryTimer = null; }
  }

  function isFrameCompatibleFor(src){
    if(!src || !src.u) return false;
    if(src.type === "yt" || src.ytId) return false; // YouTube always uses official YT IFrame Player API
    const isM3u8 = (src.type === "hls" || /\.m3u8(\?|$)/i.test(src.u));
    if(isM3u8) return !!localProxyAlive; // HLS Frame requires local /frame_player to prevent Chrome .m3u8 download popup
    return src.type === "mp4" || src.u.startsWith("http");
  }

  function renderFrameHlsLevels(levels, activeIdx){
    const bar = document.getElementById("hlsLevelBar");
    if(!bar) return;
    bar.innerHTML = "";
    if(!Array.isArray(levels) || levels.length < 2) return;
    const sendLvl = (lvl) => {
      if(!activeFrameBridge || !activeFrameBridge.frame || !activeFrameBridge.frame.contentWindow) return;
      userPickedQuality = (lvl !== -1);
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_set_level", level: lvl }, "*"); }catch(e){}
      bar.querySelectorAll(".cbtn").forEach(x => x.classList.remove("gold"));
    };
    const mk = (lbl, lvl, isGold) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cbtn" + (isGold ? " gold" : "");
      b.textContent = lbl;
      b.onclick = () => { sendLvl(lvl); b.classList.add("gold"); showToast("Quality: " + lbl, 1000); };
      return b;
    };
    bar.appendChild(mk("Auto", -1, !userPickedQuality));
    const uniq = [];
    const seenH = new Set();
    levels.forEach((lv, i) => {
      const ht = lv.height || 0;
      const lbl = ht ? (ht + "p") : ("L" + (i + 1));
      if(seenH.has(lbl)) return;
      seenH.add(lbl);
      uniq.push({ lbl, idx: i, ht });
    });
    // Order: 720p -> 480p -> 360p -> 240p, with 1080p+ manually selectable
    uniq.sort((a, b) => prefQualityRank(a.lbl) - prefQualityRank(b.lbl));
    uniq.forEach(item => bar.appendChild(mk(item.lbl, item.idx, userPickedQuality && activeIdx === item.idx)));
  }

  function recordDetailedPerf(engine, actualRes, extra){
    const ms = playClickTs ? Math.max(1, Math.round(performance.now() - playClickTs)) : 0;
    if(playClickTs) playClickTs = 0;
    const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "";
    const entry = Object.assign({
      title: title.slice(0, 48),
      engine,
      actualRes: actualRes || "unknown",
      clickToInitMs: curInitMs || 0,
      clickToFirstFrameMs: ms,
      smoothMode: !!antiBufferMode,
      bufferingEvents: curBufferEvents,
      failedAttempts: curFailedAttempts,
      ts: new Date().toISOString()
    }, extra || {});
    window.VEER_PERF.push(entry);
    if(window.VEER_PERF.length > 30) window.VEER_PERF.shift();
    return ms;
  }

  // Receive real verified events from /frame_player
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object" || !activeFrameBridge) return;
    if(d.session !== activeFrameBridge.session || activeFrameBridge.run !== streamRunId) return;

    if(d.type === "veer_frame_init"){
      if(playClickTs && !curInitMs) curInitMs = Math.max(1, Math.round(performance.now() - playClickTs));
    }else if(d.type === "veer_frame_ready"){
      clearFrameTimers();
      activeFrameBridge.ready = true;
      activeFrameBridge.height = d.height || 0;
      activeFrameBridge.dur = d.duration || 0;
      const realRes = d.height ? (d.height + "p") : (curSrcs[curSrcIdx] ? curSrcs[curSrcIdx].q : "");
      const ms = recordDetailedPerf("FRAME", realRes, { frameType: d.mode || "hls" });
      mediaVisualReady = true;
      setVLoad(false);
      setVFail(false);
      markEngineBtn("frame");
      setVStat(`FRAME ${realRes ? realRes + " " : ""}• ${(ms/1000).toFixed(2)}s`, false);
      if(Array.isArray(d.levels) && d.levels.length > 1){
        activeFrameBridge.levels = d.levels;
        activeFrameBridge.currentLevel = d.currentLevel;
        renderFrameHlsLevels(d.levels, d.currentLevel);
      }
      if(typeof window._veerApplySavedSpeed === "function") window._veerApplySavedSpeed();
      scheduleUiHide(450);
    }else if(d.type === "veer_frame_level"){
      activeFrameBridge.height = d.height || activeFrameBridge.height;
      activeFrameBridge.currentLevel = d.level;
      const realRes = d.height ? (d.height + "p") : "";
      const stEl = document.getElementById("vstat");
      if(stEl && realRes && !stEl.textContent.includes("ERR")){
        const tail = stEl.textContent.includes("•") ? (" • " + stEl.textContent.split("•").slice(1).join("•").trim()) : "";
        stEl.textContent = `FRAME ${realRes}${tail}`;
      }
    }else if(d.type === "veer_frame_muted"){
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.remove("hidden");
    }else if(d.type === "veer_frame_unmuted"){
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
    }else if(d.type === "veer_frame_buffer"){
      curBufferEvents++;
      setVStat("BUFFERING...", true);
    }else if(d.type === "veer_frame_playing"){
      const realRes = activeFrameBridge.height ? (activeFrameBridge.height + "p") : "";
      const stEl = document.getElementById("vstat");
      if(stEl && stEl.textContent === "BUFFERING..."){
        setVStat(`FRAME ${realRes || "SMOOTH"}`, false);
      }
    }else if(d.type === "veer_frame_time"){
      activeFrameBridge.curTime = d.currentTime || 0;
      activeFrameBridge.dur = d.duration || 0;
      if(curLecKey && d.currentTime > 10 && !document.hidden){
        if(isFinite(d.duration) && d.duration > 0 && d.duration - d.currentTime < 15) safeSet(curLecKey, "0");
        else safeSet(curLecKey, String(Math.floor(d.currentTime)));
      }
    }else if(d.type === "veer_frame_error"){
      if(!activeFrameBridge.ready && activeFrameBridge.allowAutoFallback){
        clearFrameTimers();
        curFailedAttempts++;
        const fallbackIdx = activeFrameBridge.srcIdx;
        activeFrameBridge = null;
        markEngineBtn("auto");
        showToast("Frame fallback -> Auto", 1100);
        _origLaunchPlan(fallbackIdx, "auto", false);
      }
    }
  });

  // 4) FRAME-FIRST LAUNCHER (Hands over immediately to untouched existing AUTO on incompatibility/failure)
  const _origLaunchPlan = launchPlan;
  const _origStopClean = stopPlaybackClean;
  const _origSeekVid = seekVid;
  const _origRestartVid = restartVid;
  const _origUnmute = unmuteActive;
  const _origGetCurTime = getCurrentPlayTime;
  const _origTogglePiP = togglePiP;
  const _origAttachStall = attachStallGuard;

  window.stopPlaybackClean = function(releaseVid){
    clearFrameTimers();
    activeFrameBridge = null;
    return _origStopClean.apply(this, arguments);
  };

  window.getCurrentPlayTime = function(){
    if(activeFrameBridge && activeFrameBridge.curTime > 2) return activeFrameBridge.curTime;
    return _origGetCurTime.apply(this, arguments);
  };

  window.seekVid = function(sec){
    if(activeFrameBridge && activeFrameBridge.isHlsBridge && activeFrameBridge.frame && activeFrameBridge.frame.contentWindow){
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_seek_delta", delta: sec }, "*"); }catch(e){}
      if(typeof flashSeek === "function") flashSeek(sec < 0 ? "L" : "R");
      return;
    }
    return _origSeekVid.apply(this, arguments);
  };

  window.restartVid = function(){
    if(activeFrameBridge && activeFrameBridge.isHlsBridge && activeFrameBridge.frame && activeFrameBridge.frame.contentWindow){
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_seek_to", time: 0 }, "*"); }catch(e){}
      if(curLecKey) safeSet(curLecKey, "0");
      const rb = document.getElementById("restartBtn"); if(rb) rb.classList.add("hidden");
      showToast("Restarted from 0:00");
      return;
    }
    return _origRestartVid.apply(this, arguments);
  };

  window.unmuteActive = function(){
    if(activeFrameBridge && activeFrameBridge.isHlsBridge && activeFrameBridge.frame && activeFrameBridge.frame.contentWindow){
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_unmute" }, "*"); }catch(e){}
      const p = document.getElementById("unmutePill"); if(p) p.classList.add("hidden");
      return;
    }
    return _origUnmute.apply(this, arguments);
  };

  window.togglePiP = async function(){
    if(activeFrameBridge && activeFrameBridge.isHlsBridge && activeFrameBridge.frame && activeFrameBridge.frame.contentWindow){
      try{ activeFrameBridge.frame.contentWindow.postMessage({ type: "veer_toggle_pip" }, "*"); }catch(e){}
      return;
    }
    return _origTogglePiP.apply(this, arguments);
  };

  // Enhanced Smooth Mode stall recovery for existing AUTO/HLS engine (steps down on stall, recovers toward 720p when healthy)
  window.attachStallGuard = function(v, hObj, myRun){
    _origAttachStall.apply(this, arguments);
    if(!v || v._veerSmoothRecBound) return;
    v._veerSmoothRecBound = true;
    let lastStallAt = 0;
    v.addEventListener("waiting", () => {
      if(myRun === streamRunId && !v.paused && !v.seeking){
        curBufferEvents++;
        lastStallAt = Date.now();
      }
    });
    v.addEventListener("playing", () => {
      if(myRun !== streamRunId || !hObj || !antiBufferMode || userPickedQuality) return;
      if(smoothRecoveryTimer) clearTimeout(smoothRecoveryTimer);
      smoothRecoveryTimer = setTimeout(() => {
        if(myRun !== streamRunId || !hlsInst || userPickedQuality || !antiBufferMode || v.paused) return;
        if(Date.now() - lastStallAt < 16000) return;
        let bufAhead = 0;
        try{
          for(let i = 0; i < v.buffered.length; i++){
            if(v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) > v.currentTime){
              bufAhead = v.buffered.end(i) - v.currentTime;
              break;
            }
          }
        }catch(e){}
        if(bufAhead >= 10){
          const cap720 = findCap720Level(hlsInst);
          if(cap720 >= 0 && hlsInst.autoLevelCapping < cap720){
            hlsInst.autoLevelCapping = cap720;
            hlsInst.nextLevel = -1;
          }
        }
      }, 18000);
    });
  };

  function launchFrameFirst(startIdx, allowAutoFallback, skipInitialQbar){
    const item = curSrcs[startIdx];
    if(!item || !isFrameCompatibleFor(item)){
      // Incompatible source (e.g. YouTube or offline content:// raw .m3u8) -> immediately hand over to existing AUTO!
      markEngineBtn("auto");
      return _origLaunchPlan(startIdx, "auto", skipInitialQbar);
    }

    const myRun = ++streamRunId;
    const sess = ++frameSessionSeq;
    curFailedAttempts = 0;
    curBufferEvents = 0;
    curInitMs = playClickTs ? Math.max(1, Math.round(performance.now() - playClickTs)) : 0;

    abortBackgroundWork();
    resetCinemaUi();
    stopPlaybackClean(true);
    curSrcIdx = startIdx;
    markEngineBtn("frame");
    syncSmoothVisual();

    if(skipInitialQbar){
      queueMicrotask(() => {
        if(myRun !== streamRunId) return;
        renderQualityBar();
        updateExternalLinks(item.u);
      });
    }else{
      renderQualityBar();
      updateExternalLinks(item.u);
    }

    const modal = document.getElementById("playerModal");
    const v = getVid();
    if(v) v.classList.add("hidden");
    const fslot = document.getElementById("vidFrameSlot");
    fslot.innerHTML = "";
    fslot.classList.remove("hidden");
    modal.classList.add("frame-active");
    mediaVisualReady = false;

    // Determine saved resume time
    let resumeSec = 0;
    if(switchSeekTime > 2){
      resumeSec = Math.floor(switchSeekTime);
      switchSeekTime = 0;
    }else if(curLecKey){
      const sv = parseFloat(safeGet(curLecKey) || "0");
      if(sv > 15){
        resumeSec = Math.floor(sv);
        const rb = document.getElementById("restartBtn"); if(rb) rb.classList.remove("hidden");
      }
    }

    const spd = parseFloat((document.getElementById("spdSel") && document.getElementById("spdSel").value) || safeGet("veer_spd") || "1") || 1;
    const useLocalFramePlayer = !!localProxyAlive;
    let fUrl = item.u;
    if(useLocalFramePlayer){
      const host = getHostOf(item.u);
      const qs = new URLSearchParams({
        url: item.u,
        sess: String(sess),
        smooth: antiBufferMode ? "1" : "0",
        prefQ: "720",
        spd: String(spd),
        t: String(resumeSec),
        cors: (function(){ try{ const ok = JSON.parse(safeGet("veer_cors_ok_v1") || "[]"); return (Array.isArray(ok) && ok.includes(host)) ? "1" : "0"; }catch(e){ return "0"; } })()
      });
      fUrl = `${PROXY_BASE}/frame_player?${qs.toString()}`;
    }

    setVLoad(true, "Starting Frame...");
    setVStat("FRAME INIT", false);

    const fr = document.createElement("iframe");
    fr.loading = "eager";
    fr.allowFullscreen = true;
    fr.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
    fr.referrerPolicy = "no-referrer";
    if(!useLocalFramePlayer) fr.dataset.mediaFrame = "1";

    activeFrameBridge = {
      run: myRun,
      session: sess,
      frame: fr,
      srcIdx: startIdx,
      isHlsBridge: useLocalFramePlayer,
      allowAutoFallback: !!allowAutoFallback,
      ready: false,
      curTime: resumeSec,
      dur: 0,
      levels: [],
      currentLevel: -1,
      height: 0
    };

    fr.onload = () => {
      if(myRun !== streamRunId || !activeFrameBridge || activeFrameBridge.session !== sess) return;
      if(!useLocalFramePlayer){
        clearFrameTimers();
        if(typeof fitFrameToStage === "function") fitFrameToStage();
        activeFrameBridge.ready = true;
        const ms = recordDetailedPerf("FRAME", item.q || "MP4", { frameType: "direct" });
        mediaVisualReady = true;
        setVLoad(false);
        setVStat(`FRAME ${item.q || ""} • ${(ms/1000).toFixed(2)}s`, false);
        scheduleUiHide(550);
      }
    };

    fr.onerror = () => {
      if(myRun !== streamRunId || !activeFrameBridge || activeFrameBridge.session !== sess) return;
      if(allowAutoFallback){
        clearFrameTimers();
        curFailedAttempts++;
        activeFrameBridge = null;
        markEngineBtn("auto");
        _origLaunchPlan(startIdx, "auto", false);
      }
    };

    fr.src = fUrl;
    fslot.appendChild(fr);
    if(!useLocalFramePlayer && typeof fitFrameToStage === "function"){
      fitFrameToStage();
      requestAnimationFrame(fitFrameToStage);
    }

    // Fast fallback guard: never get stuck waiting on FRAME -> hand over to existing AUTO!
    frameFallbackTimer = setTimeout(() => {
      if(myRun !== streamRunId || !activeFrameBridge || activeFrameBridge.session !== sess || activeFrameBridge.ready) return;
      if(allowAutoFallback){
        curFailedAttempts++;
        activeFrameBridge = null;
        markEngineBtn("auto");
        showToast("Switching to Auto engine...", 1100);
        _origLaunchPlan(startIdx, "auto", false);
      }else{
        setVLoad(false);
        showPlayerUi(false);
      }
    }, useLocalFramePlayer ? 3800 : 3000);
  }

  // Intercept launchPlan cleanly:
  // - mode === "frame-first": try FRAME first, fallback to untouched AUTO
  // - mode === "auto" / "native" / "hlsjs": pass directly to untouched existing AUTO/engine logic
  // - mode === "frame": manual FRAME selection
  window.launchPlan = function(startIdx, mode, skipInitialQbar){
    if(mode === "frame-first"){
      return launchFrameFirst(startIdx, true, skipInitialQbar);
    }
    if(mode === "frame"){
      const item = curSrcs[startIdx];
      if(item && isFrameCompatibleFor(item)) return launchFrameFirst(startIdx, false, skipInitialQbar);
      return _origLaunchPlan(startIdx, "frame", skipInitialQbar);
    }
    curFailedAttempts = 0;
    curBufferEvents = 0;
    curInitMs = playClickTs ? Math.max(1, Math.round(performance.now() - playClickTs)) : 0;
    if(mode === "auto") markEngineBtn("auto");
    return _origLaunchPlan(startIdx, mode, skipInitialQbar);
  };

  // Override playClass lightly to enforce:
  // 1) Smooth Mode ON by default (synced visually & functionally)
  // 2) 720p -> 480p -> 360p -> 240p quality priority (1080p manually selectable)
  // 3) FRAME-FIRST default engine (falling back to existing AUTO)
  window.playClass = function(c, listRef, idxInList){
    playClickTs = performance.now();
    curFailedAttempts = 0;
    curBufferEvents = 0;
    curInitMs = 0;

    // Auto-enable Smooth Mode unless user explicitly toggled it off in this session
    if(safeGet(SMOOTH_KEY) === null || safeGet(SMOOTH_KEY) === ""){
      antiBufferMode = true;
      safeSet(SMOOTH_KEY, "1");
    }
    syncSmoothVisual();

    const srcs = [], seenU = new Set();
    const addSrc = (q, rawU, forceType) => {
      const u = normUrl(rawU);
      if(!u || seenU.has(u)) return;
      seenU.add(u);
      const ytId = extractYtId(u);
      const type = ytId ? "yt" : (u.toLowerCase().includes(".m3u8") ? "hls" : (forceType || "mp4"));
      srcs.push({ q: ytId ? "YouTube" : q, u, type, ytId });
    };

    if(c[3]) addSrc("Auto HLS", c[3], "hls");

    // 720p first -> 480p -> 360p -> 240p -> 1080p+ (manually selectable)
    const mp4List = (c[4] || []).slice().sort((a, b) => prefQualityRank(a[0]) - prefQualityRank(b[0]));
    mp4List.forEach(m => addSrc(m[0] || "MP4", m[1], "mp4"));

    if(!srcs.length){ showToast("Direct video link nahi mila"); return; }

    curLecKey = "veer_pos_" + ((curBatch ? curBatch.id : "") + "_" + c[0]).slice(0, 64);
    curSrcs = srcs;
    curSrcIdx = 0;
    switchSeekTime = 0;
    userPickedQuality = false;

    const modal = document.getElementById("playerModal");
    modal.style.display = "flex";

    // Engine decision:
    // - YouTube -> official YouTube engine via existing AUTO
    // - Manual engine (native/hlsjs/auto explicitly picked by user) -> honor it
    // - Default -> FRAME-FIRST with immediate fallback to existing AUTO!
    let startMode = "frame-first";
    if(srcs[0].type === "yt"){
      startMode = "auto";
    }else if(manualEngine === "native" || manualEngine === "hlsjs"){
      startMode = manualEngine;
    }else if(manualEngine === "frame"){
      startMode = "frame";
    }else{
      startMode = "frame-first";
    }

    launchPlan(0, startMode, true);

    queueMicrotask(() => {
      document.getElementById("pTitle").textContent = c[0];
      const rb = document.getElementById("restartBtn"); if(rb) rb.classList.add("hidden");
      syncSmoothVisual();
      if(Array.isArray(listRef)){ curTopicClasses = listRef; curLecIdx = idxInList; }
      document.getElementById("prevLecBtn").disabled = !(curTopicClasses.length && curLecIdx > 0);
      document.getElementById("nextLecBtn").disabled = !(curTopicClasses.length && curLecIdx >= 0 && curLecIdx < curTopicClasses.length - 1);
      if(!playerOpen){
        playerOpen = true;
        playerPushed = true;
        safePushState(Object.assign({}, curRoute, { view: "player" }), routeHash(curRoute) + "&play=1");
      }
      // Controlled lightweight preconnect for next lecture (does not download full video)
      if(curTopicClasses.length && curLecIdx >= 0 && curLecIdx + 1 < curTopicClasses.length){
        const nxt = curTopicClasses[curLecIdx + 1];
        if(nxt && nxt[3]) setTimeout(() => { if(playerOpen) preconnectFor(normUrl(nxt[3])); }, 2200);
      }
    });
  };

  // 5) YOUTUBE 720p PREFERENCE + REAL QUALITY VERIFICATION (Official IFrame API)
  const _origSyncYtSpeed = window._veerSyncYtSpeed;
  window._veerRequestYt720 = function(playerObj){
    if(!playerObj) return;
    try{
      const avail = typeof playerObj.getAvailableQualityLevels === "function" ? playerObj.getAvailableQualityLevels() : [];
      if(Array.isArray(avail) && avail.length){
        const pick = ["hd720", "large", "medium", "small"].find(q => avail.includes(q));
        if(pick && typeof playerObj.setPlaybackQuality === "function"){
          playerObj.setPlaybackQuality(pick);
        }
      }else if(typeof playerObj.setPlaybackQuality === "function"){
        playerObj.setPlaybackQuality("hd720");
      }
      const actualQ = typeof playerObj.getPlaybackQuality === "function" ? ytQualToLabel(playerObj.getPlaybackQuality()) : "";
      if(actualQ){
        const stEl = document.getElementById("vstat");
        if(stEl && stEl.textContent.startsWith("YOUTUBE") && !stEl.textContent.includes(actualQ)){
          const tail = stEl.textContent.includes("•") ? (" • " + stEl.textContent.split("•").slice(1).join("•").trim()) : "";
          stEl.textContent = `YOUTUBE ${actualQ}${tail}`;
        }
      }
    }catch(e){}
  };

  if(typeof window._veerApplySavedSpeed === "function"){
    const _origApplySpd = window._veerApplySavedSpeed;
    window._veerApplySavedSpeed = function(){
      const r = _origApplySpd.apply(this, arguments);
      if(typeof isYtSlotActive === "function" && isYtSlotActive() && typeof ytPlayer !== "undefined" && ytPlayer){
        window._veerRequestYt720(ytPlayer);
      }
      return r;
    };
  }

  // 6) BENCHMARK INSPECTION HELPER FOR REAL MEASUREMENTS
  window.veerPlayerBench = function(){
    const list = (window.VEER_PERF || []).slice(-12);
    console.table(list);
    return {
      smoothModeActive: !!antiBufferMode,
      activeEngine: activeFrameBridge ? "FRAME" : (typeof isYtSlotActive === "function" && isYtSlotActive() ? "YOUTUBE" : (hlsInst ? "AUTO/HLS" : "AUTO/NATIVE")),
      samples: list
    };
  };

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", syncSmoothVisual, { once: true });
  }else{
    syncSmoothVisual();
  }
})();
/* VEER_FRAME720_SMOOTH_END */
/* VEER_YT_INTELLIGENT_START */
;(function(){
  if(window.__VEER_YT_INTELLIGENT_V1) return;
  window.__VEER_YT_INTELLIGENT_V1 = true;

  const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
  const YT_HOST_RE = /(?:^|\.)(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;
  const YT_QUAL_LABELS = {
    hd2160: "2160p", hd1440: "1440p", hd1080: "1080p",
    hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p"
  };

  /* A. YOUTUBE SOURCE DETECTION & STRICT ID VALIDATION */
  function detectYouTubeSource(rawInput){
    const raw = String(rawInput || "").trim();
    if(!raw) return { isYoutube: false, valid: false, id: "", kind: "none", canonicalUrl: "", originalUrl: "" };

    // 1) Standalone valid 11-char YouTube Video ID
    if(YT_ID_RE.test(raw) && !raw.includes(".") && !raw.includes("/") && !raw.includes(":")){
      return {
        isYoutube: true,
        valid: true,
        id: raw,
        kind: "id",
        canonicalUrl: `https://www.youtube.com/watch?v=${raw}`,
        originalUrl: `https://www.youtube.com/watch?v=${raw}`
      };
    }

    // 2) URL parsing (watch, shorts, youtu.be, embed, live, v)
    let parseTarget = raw;
    if(!/^https?:\/\//i.test(parseTarget) && /^(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(parseTarget)){
      parseTarget = "https://" + parseTarget;
    }

    let u = null;
    try{ u = new URL(parseTarget); }catch(e){ u = null; }
    if(!u || !YT_HOST_RE.test(u.hostname)){
      return { isYoutube: false, valid: false, id: "", kind: "none", canonicalUrl: raw, originalUrl: raw };
    }

    const host = u.hostname.toLowerCase();
    const segs = u.pathname.split("/").filter(Boolean);
    let cand = "", kind = "watch";

    if(host === "youtu.be" || host.endsWith(".youtu.be")){
      cand = segs[0] || "";
      kind = "short";
    }else if(segs[0] === "shorts"){
      cand = segs[1] || "";
      kind = "shorts";
    }else if(segs[0] === "embed"){
      cand = segs[1] || "";
      kind = "embed";
    }else if(segs[0] === "live" || segs[0] === "v"){
      cand = segs[1] || "";
      kind = "embed";
    }else if(u.searchParams.has("v")){
      cand = u.searchParams.get("v") || "";
      kind = "watch";
    }else if(segs[0] === "watch" && u.searchParams.get("vi")){
      cand = u.searchParams.get("vi") || "";
      kind = "watch";
    }

    cand = String(cand || "").trim();
    if(YT_ID_RE.test(cand)){
      return {
        isYoutube: true,
        valid: true,
        id: cand,
        kind,
        canonicalUrl: `https://www.youtube.com/watch?v=${cand}`,
        originalUrl: u.href
      };
    }

    return {
      isYoutube: true,
      valid: false,
      id: "",
      kind: "invalid",
      canonicalUrl: u.href,
      originalUrl: u.href
    };
  }

  window.detectYouTubeSource = detectYouTubeSource;
  window.extractYtId = function(raw){
    const info = detectYouTubeSource(raw);
    return (info.isYoutube && info.valid) ? info.id : "";
  };

  /* B. ERROR 153 & ENVIRONMENT DIAGNOSTICS */
  function diagnoseYtEnv(){
    const proto = String(location.protocol || "").toLowerCase();
    const hasHttpOrigin = (proto === "http:" || proto === "https:") && !!(location.origin && /^https?:\/\//i.test(location.origin));
    let meta = document.querySelector('meta[name="referrer"]');
    let refPolicy = meta ? String(meta.getAttribute("content") || "").toLowerCase() : "";
    if(refPolicy === "no-referrer" || !refPolicy){
      if(!meta){
        meta = document.createElement("meta");
        meta.name = "referrer";
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", "strict-origin-when-cross-origin");
      refPolicy = "strict-origin-when-cross-origin";
    }
    return {
      proto,
      hasHttpOrigin,
      refPolicy,
      proxyHttpAvailable: !!localProxyAlive,
      online: navigator.onLine !== false
    };
  }

  function ytCodeExplanation(code, env){
    if(code === "INVALID_ID") return "Invalid YouTube video ID. Video link sahi format mein nahi hai.";
    if(code === "OFFLINE") return "Internet connection offline hai. Network check karke dobara try karein.";
    if(code === "NO_HTTP_ORIGIN" || code === 153){
      if(env && !env.hasHttpOrigin && !env.proxyHttpAvailable){
        return "YouTube Error 153: Offline content:// origin par YouTube HTTP Referer ke bina embed block karta hai. Termux mein 'veersw3' chalakar http://127.0.0.1:8080 par kholein, ya neeche YouTube par dekhein.";
      }
      return "YouTube Error 153 (Player Configuration / Referrer error). Sabhi compatible embed methods fail ho gaye — neeche 'Open on YouTube' se direct chalayein.";
    }
    if(code === 2) return "Invalid YouTube video ID ya request parameter (Error 2).";
    if(code === 5) return "YouTube HTML5 player playback error (Error 5). Neeche 'Open on YouTube' se direct chalayein.";
    if(code === 100) return "Yeh YouTube video private, deleted, ya unavailable hai (Error 100).";
    if(code === 101 || code === 150) return "Video owner ne is YouTube video par external embedding disable kar rakhi hai (Error " + code + "). Neeche 'Open on YouTube' se direct dekhein.";
    if(code === "TIMEOUT") return "YouTube player load hone mein zyada time lag gaya ya network slow hai. Neeche 'Open on YouTube' se dekhein.";
    return `YouTube playback fail hui (${code}). Neeche 'Open on YouTube' se direct chalayein.`;
  }

  /* C. MULTI-PLAYER ORCHESTRATOR STATE */
  let ytRunCtx = null; // { run, item, ytInfo, methods, pos, tried, activeMethod, activeHost, frameSess, frameEl, timer, curTime, dur, rates, actualRate, actualQual, ready, playing, failedLog }
  let ytFrameSessSeq = 0;
  let ytReusableHostDomain = "";
  let ytUnmuteFallbackTimer = null;

  function clearYtTimers(){
    if(ytRunCtx && ytRunCtx.timer){ clearTimeout(ytRunCtx.timer); ytRunCtx.timer = null; }
    if(ytUnmuteFallbackTimer){ clearTimeout(ytUnmuteFallbackTimer); ytUnmuteFallbackTimer = null; }
  }

  function setFailBtnLabel(isYt){
    const fn = document.getElementById("failNewTab");
    if(fn) fn.textContent = isYt ? "Open on YouTube ↗" : "Open in Chrome ↗";
  }

  function updateYtStatusBadge(ctx, elapsedMs){
    if(!ctx) return;
    const methodLbl = ctx.activeMethod === "yt-frame" ? "YT FRAME"
      : (ctx.activeMethod === "yt-nocookie" ? "YT NOCOOKIE" : "YT API");
    const qPart = ctx.actualQual ? (" " + ctx.actualQual) : "";
    const tPart = elapsedMs ? ` • ${(elapsedMs / 1000).toFixed(2)}s` : "";
    setVStat(`${methodLbl}${qPart}${tPart}`, false);
  }

  function buildYtFrameAdapter(ctx){
    return {
      _isFrameAdapter: true,
      getAvailablePlaybackRates(){ return Array.isArray(ctx.rates) && ctx.rates.length ? ctx.rates : [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]; },
      getPlaybackRate(){ return ctx.actualRate || 1; },
      setPlaybackRate(r){
        if(ctx.frameEl && ctx.frameEl.contentWindow){
          try{ ctx.frameEl.contentWindow.postMessage({ type: "veer_yt_set_speed", rate: r }, "*"); }catch(e){}
        }
      },
      getCurrentTime(){ return ctx.curTime || 0; },
      getDuration(){ return ctx.dur || 0; },
      seekTo(sec){
        ctx.curTime = Math.max(0, sec || 0);
        if(ctx.frameEl && ctx.frameEl.contentWindow){
          try{ ctx.frameEl.contentWindow.postMessage({ type: "veer_yt_seek_to", time: ctx.curTime }, "*"); }catch(e){}
        }
      },
      unMute(){
        if(ctx.frameEl && ctx.frameEl.contentWindow){
          try{ ctx.frameEl.contentWindow.postMessage({ type: "veer_yt_unmute" }, "*"); }catch(e){}
        }
      },
      playVideo(){
        if(ctx.frameEl && ctx.frameEl.contentWindow){
          try{ ctx.frameEl.contentWindow.postMessage({ type: "veer_yt_play" }, "*"); }catch(e){}
        }
      }
    };
  }

  function buildCompatibleYtMethods(ytInfo, env){
    const list = [];
    // 1) FRAME playback method ONLY when genuinely supported (compliant HTTP /yt_embed wrapper via veersw3)
    if(env.proxyHttpAvailable){
      list.push({ id: "yt-frame", label: "YT FRAME", host: "youtube" });
    }
    // 2) Official YouTube IFrame Player API (www.youtube.com) when valid HTTP/HTTPS origin exists
    if(env.hasHttpOrigin){
      list.push({ id: "yt-api", label: "YT API", host: "https://www.youtube.com" });
      // 3) Legitimate additional official YouTube integration (privacy-enhanced youtube-nocookie.com)
      list.push({ id: "yt-nocookie", label: "YT NOCOOKIE", host: "https://www.youtube-nocookie.com" });
    }else if(env.proxyHttpAvailable){
      // Even from content:// when veersw3 HTTP bridge is alive, nocookie HTTP wrapper is an additional valid option
      list.push({ id: "yt-nocookie-frame", label: "YT NOCOOKIE", host: "nocookie" });
    }
    return list;
  }

  function recordYtPerf(ctx, extra){
    const ms = playClickTs ? Math.max(1, Math.round(performance.now() - playClickTs)) : 0;
    if(playClickTs) playClickTs = 0;
    const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "";
    window.VEER_PERF.push(Object.assign({
      title: title.slice(0, 48),
      engine: ctx.activeMethod.toUpperCase(),
      ytSourceKind: ctx.ytInfo ? ctx.ytInfo.kind : "unknown",
      actualRes: ctx.actualQual || "Auto",
      clickToFirstFrameMs: ms,
      smoothMode: !!antiBufferMode,
      failedMethods: ctx.failedLog.slice(),
      ts: new Date().toISOString()
    }, extra || {}));
    if(window.VEER_PERF.length > 30) window.VEER_PERF.shift();
    return ms;
  }

  function showYtFinalFallback(ctx, reasonCode){
    clearYtTimers();
    const env = diagnoseYtEnv();
    const canon = (ctx && ctx.ytInfo && ctx.ytInfo.canonicalUrl) || (ctx && ctx.item && ctx.item.u) || "#";
    stopPlaybackClean(true);
    updateExternalLinks(canon);
    setFailBtnLabel(true);
    setVLoad(false);
    setVStat("YT UNAVAILABLE", true);
    setVFail(true, ytCodeExplanation(reasonCode, env));
  }

  function advanceYtMethod(ctx, failReason, isPermanentVideoError){
    if(!ctx || ctx !== ytRunCtx || ctx.run !== streamRunId) return;
    clearYtTimers();
    if(ctx.activeMethod){
      ctx.tried.add(ctx.activeMethod);
      ctx.failedLog.push(`${ctx.activeMethod}:${failReason}`);
    }

    // Permanent YouTube video restrictions (100 Private/Deleted, 101/150 Embed Disabled, 2 Invalid ID):
    // Never retry other YouTube embed hosts or bypass restrictions -> try non-YT backup if any, else Final Fallback!
    if(isPermanentVideoError){
      const nonYtIdx = curSrcs.findIndex((s, i) => i !== curSrcIdx && s.type !== "yt");
      if(nonYtIdx >= 0){
        showToast(`YouTube Error ${failReason} — trying backup source...`, 1600);
        ytRunCtx = null;
        setFailBtnLabel(false);
        launchPlan(nonYtIdx, "auto", false);
        return;
      }
      showYtFinalFallback(ctx, failReason);
      return;
    }

    // Find next compatible untried method (never retry a failed method!)
    while(ctx.pos < ctx.methods.length){
      const cand = ctx.methods[ctx.pos++];
      if(!ctx.tried.has(cand.id)){
        runYtMethod(ctx, cand);
        return;
      }
    }

    // All compatible YouTube methods exhausted -> check if lecture has non-YT backup source, else Final Fallback
    const nonYtIdx = curSrcs.findIndex((s, i) => i !== curSrcIdx && s.type !== "yt");
    if(nonYtIdx >= 0){
      showToast("YouTube unavailable — switching to backup stream...", 1500);
      ytRunCtx = null;
      setFailBtnLabel(false);
      launchPlan(nonYtIdx, "auto", false);
      return;
    }
    showYtFinalFallback(ctx, failReason || 153);
  }

  function runYtMethod(ctx, method){
    if(!ctx || ctx !== ytRunCtx || ctx.run !== streamRunId) return;
    clearYtTimers();

    const modal = document.getElementById("playerModal");
    const v = getVid(); if(v) v.classList.add("hidden");
    const fslot = document.getElementById("vidFrameSlot");
    const yslot = document.getElementById("ytSlot");

    ctx.activeMethod = method.id;
    ctx.ready = false;
    ctx.playing = false;
    ctx.actualQual = "";
    mediaVisualReady = false;
    window._veerActiveYtAdapter = null;

    // Clean previous slot cleanly without leaving duplicate iframes
    if(fslot){ fslot.innerHTML = ""; fslot.classList.add("hidden"); }
    if(yslot && method.id !== "yt-api"){ pauseReusableYt(true); }

    // Determine resume time & preferred speed
    let resumeSec = 0;
    if(switchSeekTime > 2){ resumeSec = Math.floor(switchSeekTime); switchSeekTime = 0; }
    else if(curLecKey){
      const sv = parseFloat(safeGet(curLecKey) || "0");
      if(sv > 15){
        resumeSec = Math.floor(sv);
        const rb = document.getElementById("restartBtn"); if(rb) rb.classList.remove("hidden");
      }
    }
    const spd = parseFloat((document.getElementById("spdSel") && document.getElementById("spdSel").value) || safeGet("veer_spd") || "1") || 1;

    // METHOD 1 & 3b: YT FRAME (/yt_embed compliant HTTP wrapper with official YT API + telemetry)
    if(method.id === "yt-frame" || method.id === "yt-nocookie-frame"){
      if(yslot) yslot.classList.add("hidden");
      fslot.classList.remove("hidden");
      modal.classList.add("frame-active", "yt-active");
      markEngineBtn("frame");
      setVLoad(true, method.id === "yt-frame" ? "Starting YT Frame..." : "Trying YT NoCookie...");
      setVStat(method.label, false);

      const sess = ++ytFrameSessSeq;
      ctx.frameSess = sess;
      const qs = new URLSearchParams({
        v: ctx.ytInfo.id,
        sess: String(sess),
        host: method.host === "nocookie" ? "nocookie" : "youtube",
        spd: String(Math.min(2, Math.max(0.25, spd))),
        t: String(resumeSec),
        smooth: antiBufferMode ? "1" : "0"
      });
      const fr = document.createElement("iframe");
      fr.className = "yt-frame";
      fr.loading = "eager";
      fr.allowFullscreen = true;
      fr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
      fr.referrerPolicy = "strict-origin-when-cross-origin";
      fr.onerror = () => advanceYtMethod(ctx, "FRAME_ERR", false);
      fr.src = `${PROXY_BASE}/yt_embed?${qs.toString()}`;
      ctx.frameEl = fr;
      fslot.appendChild(fr);
      window._veerActiveYtAdapter = buildYtFrameAdapter(ctx);

      ctx.timer = setTimeout(() => {
        if(ctx === ytRunCtx && ctx.run === streamRunId && !ctx.ready && !ctx.playing){
          advanceYtMethod(ctx, "TIMEOUT", false);
        }
      }, 5500);
      return;
    }

    // METHOD 2 & 3: Direct Official YouTube IFrame Player API (www.youtube.com or www.youtube-nocookie.com)
    const hostDomain = method.host;
    yslot.classList.remove("hidden");
    modal.classList.add("frame-active", "yt-active");
    markEngineBtn("auto");
    setVLoad(true, method.id === "yt-nocookie" ? "Trying YT NoCookie API..." : "Starting YouTube API...");
    setVStat(method.label, false);

    const request720AndSpeed = (playerObj) => {
      try{
        const availQ = typeof playerObj.getAvailableQualityLevels === "function" ? playerObj.getAvailableQualityLevels() : [];
        if(Array.isArray(availQ) && availQ.length){
          const pickQ = ["hd720", "large", "medium", "small"].find(q => availQ.includes(q));
          if(pickQ && typeof playerObj.setPlaybackQuality === "function") playerObj.setPlaybackQuality(pickQ);
        }else if(typeof playerObj.setPlaybackQuality === "function"){
          playerObj.setPlaybackQuality("hd720");
        }
        const curQ = typeof playerObj.getPlaybackQuality === "function" ? (YT_QUAL_LABELS[playerObj.getPlaybackQuality()] || "") : "";
        if(curQ) ctx.actualQual = curQ;
      }catch(e){}
      window._veerActiveYtAdapter = playerObj;
      if(typeof window._veerApplySavedSpeed === "function") window._veerApplySavedSpeed();
      else if(typeof window._veerSyncYtSpeed === "function") window._veerSyncYtSpeed(playerObj);
    };

    const onReady = (ev) => {
      if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
      clearYtTimers();
      ytPlayerReady = true;
      ctx.ready = true;
      try{
        const ifr = ev.target.getIframe();
        if(ifr){
          ifr.classList.add("yt-frame");
          ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        }
      }catch(e){}
      request720AndSpeed(ev.target);
      try{
        if(resumeSec > 2) ev.target.seekTo(resumeSec, true);
        ev.target.playVideo();
      }catch(e){}
      mediaVisualReady = true;
      setVLoad(false);
      updateYtStatusBadge(ctx, 0);

      // Autoplay policy check (never fake playback)
      ytUnmuteFallbackTimer = setTimeout(() => {
        if(ctx !== ytRunCtx || ctx.run !== streamRunId || ctx.playing) return;
        try{
          const st = typeof ev.target.getPlayerState === "function" ? ev.target.getPlayerState() : -1;
          if(st === -1 || st === 5){
            ev.target.mute();
            ev.target.playVideo();
            const pill = document.getElementById("unmutePill");
            if(pill) pill.classList.remove("hidden");
          }
        }catch(e){}
      }, 750);
    };

    const onStateChange = (ev) => {
      if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
      const S = (window.YT && window.YT.PlayerState) || { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
      if(ev.data === S.PLAYING){
        clearYtTimers();
        const firstStart = !ctx.playing;
        ctx.playing = true;
        ctx.ready = true;
        mediaVisualReady = true;
        setVLoad(false);
        request720AndSpeed(ev.target);
        const ms = firstStart ? recordYtPerf(ctx) : 0;
        updateYtStatusBadge(ctx, ms);
        try{
          if(!ev.target.isMuted()){
            const pill = document.getElementById("unmutePill");
            if(pill) pill.classList.add("hidden");
          }
        }catch(e){}
        scheduleUiHide(1000);
      }else if(ev.data === S.BUFFERING){
        setVStat("BUFFERING...", true);
      }else if(ev.data === S.CUED){
        ctx.ready = true;
        mediaVisualReady = true;
        setVLoad(false);
      }else if(ev.data === S.ENDED){
        showPlayerUi(false);
      }
    };

    const onQualChange = (ev) => {
      if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
      const lbl = YT_QUAL_LABELS[ev && ev.data] || "";
      if(lbl){ ctx.actualQual = lbl; updateYtStatusBadge(ctx, 0); }
    };

    const onRateChange = (ev) => {
      if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
      if(typeof window._veerSyncYtSpeed === "function") window._veerSyncYtSpeed(ev.target);
    };

    const onError = (ev) => {
      if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
      const code = (ev && typeof ev.data === "number") ? ev.data : 153;
      const isPerm = (code === 100 || code === 101 || code === 150 || code === 2);
      pauseReusableYt(true);
      ytReusableHostDomain = "";
      advanceYtMethod(ctx, code, isPerm);
    };

    // Reuse existing official YT.Player ONLY when host domain matches and player is healthy
    if(ytPlayer && ytPlayerReady && ytReusableHostDomain === hostDomain && typeof ytPlayer.loadVideoById === "function"){
      try{
        ytActiveRun = ctx.run;
        ytActiveId = ctx.ytInfo.id;
        ytPlayer.loadVideoById({ videoId: ctx.ytInfo.id, startSeconds: resumeSec });
        request720AndSpeed(ytPlayer);
        ctx.ready = true;
        mediaVisualReady = true;
        setVLoad(false);
        ctx.timer = setTimeout(() => {
          if(ctx === ytRunCtx && ctx.run === streamRunId && !ctx.playing){
            pauseReusableYt(true);
            ytReusableHostDomain = "";
            advanceYtMethod(ctx, "TIMEOUT", false);
          }
        }, 6000);
        return;
      }catch(e){
        pauseReusableYt(true);
        ytReusableHostDomain = "";
      }
    }

    // Fresh single compliant YT.Player instance
    pauseReusableYt(true);
    ytReusableHostDomain = hostDomain;
    yslot.classList.remove("hidden");
    yslot.innerHTML = '<div id="ytPlayerMount"></div>';

    ctx.timer = setTimeout(() => {
      if(ctx === ytRunCtx && ctx.run === streamRunId && !ctx.ready && !ctx.playing){
        pauseReusableYt(true);
        ytReusableHostDomain = "";
        advanceYtMethod(ctx, "TIMEOUT", false);
      }
    }, 6500);

    ensureYtApi()
      .then(YT => {
        if(ctx !== ytRunCtx || ctx.run !== streamRunId) return;
        ytActiveRun = ctx.run;
        ytActiveId = ctx.ytInfo.id;
        ytPlayer = new YT.Player("ytPlayerMount", {
          host: hostDomain,
          videoId: ctx.ytInfo.id,
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3,
            fs: 1,
            enablejsapi: 1,
            origin: location.origin,
            widget_referrer: location.href,
            start: resumeSec
          },
          events: {
            onReady,
            onStateChange,
            onPlaybackQualityChange: onQualChange,
            onPlaybackRateChange: onRateChange,
            onError
          }
        });
      })
      .catch(() => {
        if(ctx === ytRunCtx && ctx.run === streamRunId){
          advanceYtMethod(ctx, "API_LOAD_FAIL", false);
        }
      });
  }

  /* D. RECEIVE REAL VERIFIED EVENTS FROM /yt_embed (YT FRAME) */
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object" || !ytRunCtx) return;
    if(d.session !== ytRunCtx.frameSess || ytRunCtx.run !== streamRunId) return;
    const ctx = ytRunCtx;

    if(d.type === "veer_yt_frame_ready"){
      clearYtTimers();
      ctx.ready = true;
      if(Array.isArray(d.rates) && d.rates.length) ctx.rates = d.rates;
      if(d.actualRate) ctx.actualRate = d.actualRate;
      if(d.actualQuality) ctx.actualQual = YT_QUAL_LABELS[d.actualQuality] || d.actualQuality;
      mediaVisualReady = true;
      setVLoad(false);
      updateYtStatusBadge(ctx, 0);
      window._veerActiveYtAdapter = buildYtFrameAdapter(ctx);
      if(typeof window._veerSyncYtSpeed === "function") window._veerSyncYtSpeed(window._veerActiveYtAdapter);
    }else if(d.type === "veer_yt_frame_playing"){
      clearYtTimers();
      const firstStart = !ctx.playing;
      ctx.playing = true;
      ctx.ready = true;
      if(d.actualQuality) ctx.actualQual = YT_QUAL_LABELS[d.actualQuality] || d.actualQuality;
      if(d.actualRate) ctx.actualRate = d.actualRate;
      mediaVisualReady = true;
      setVLoad(false);
      const ms = firstStart ? recordYtPerf(ctx) : 0;
      updateYtStatusBadge(ctx, ms);
      scheduleUiHide(1000);
    }else if(d.type === "veer_yt_frame_quality"){
      if(d.actualQuality){
        ctx.actualQual = YT_QUAL_LABELS[d.actualQuality] || d.actualQuality;
        updateYtStatusBadge(ctx, 0);
      }
    }else if(d.type === "veer_yt_frame_rate"){
      if(d.actualRate){
        ctx.actualRate = d.actualRate;
        if(typeof window._veerSyncYtSpeed === "function") window._veerSyncYtSpeed(buildYtFrameAdapter(ctx));
      }
    }else if(d.type === "veer_yt_frame_muted"){
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.remove("hidden");
    }else if(d.type === "veer_yt_frame_unmuted"){
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
    }else if(d.type === "veer_yt_frame_buffer"){
      setVStat("BUFFERING...", true);
    }else if(d.type === "veer_yt_frame_ended"){
      showPlayerUi(false);
    }else if(d.type === "veer_yt_frame_time"){
      ctx.curTime = d.currentTime || 0;
      ctx.dur = d.duration || 0;
      if(curLecKey && d.currentTime > 10 && !document.hidden){
        if(isFinite(d.duration) && d.duration > 0 && d.duration - d.currentTime < 15) safeSet(curLecKey, "0");
        else safeSet(curLecKey, String(Math.floor(d.currentTime)));
      }
    }else if(d.type === "veer_yt_frame_error"){
      const code = (typeof d.code === "number" || typeof d.code === "string") ? d.code : 153;
      const isPerm = (code === 100 || code === 101 || code === 150 || code === 2);
      advanceYtMethod(ctx, code, isPerm);
    }
  });

  /* E. ENTRY POINT FOR ANY YOUTUBE SOURCE (PLUGS CLEANLY INTO EXISTING PLAYER) */
  function startIntelligentYouTube(item, myRun){
    const env = diagnoseYtEnv();
    const ytInfo = item.ytInfo || detectYouTubeSource(item.u);
    updateExternalLinks(ytInfo.canonicalUrl || item.u);
    setFailBtnLabel(true);

    // 1) Pre-validate ID before creating any player
    if(!ytInfo.valid || !ytInfo.id){
      showYtFinalFallback({ item, ytInfo }, "INVALID_ID");
      return;
    }
    if(!env.online){
      showYtFinalFallback({ item, ytInfo }, "OFFLINE");
      return;
    }

    const methods = buildCompatibleYtMethods(ytInfo, env);
    if(!methods.length){
      showYtFinalFallback({ item, ytInfo }, "NO_HTTP_ORIGIN");
      return;
    }

    // If user explicitly tapped "Auto", prefer direct YT API before YT Frame; otherwise FRAME-first!
    if(window._veerExplicitEngine === "auto" && methods.length > 1 && methods[0].id === "yt-frame"){
      const apiIdx = methods.findIndex(m => m.id === "yt-api");
      if(apiIdx > 0){
        const [apiM] = methods.splice(apiIdx, 1);
        methods.unshift(apiM);
      }
    }

    const ctx = {
      run: myRun,
      item,
      ytInfo,
      methods,
      pos: 0,
      tried: new Set(),
      activeMethod: "",
      frameSess: 0,
      frameEl: null,
      timer: null,
      curTime: 0,
      dur: 0,
      rates: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
      actualRate: 1,
      actualQual: "",
      ready: false,
      playing: false,
      failedLog: []
    };
    ytRunCtx = ctx;
    const first = ctx.methods[ctx.pos++];
    runYtMethod(ctx, first);
  }

  /* F. INTEGRATE CLEANLY WITH EXISTING PLAYER LIFECYCLE & CONTROLS */
  const _prevLaunchPlan = window.launchPlan;
  const _prevStopClean = window.stopPlaybackClean;
  const _prevSeekVid = window.seekVid;
  const _prevRestartVid = window.restartVid;
  const _prevUnmute = window.unmuteActive;
  const _prevGetCurTime = window.getCurrentPlayTime;
  const _prevPlayClass = window.playClass;

  window.stopPlaybackClean = function(releaseVid){
    clearYtTimers();
    ytRunCtx = null;
    window._veerActiveYtAdapter = null;
    return _prevStopClean.apply(this, arguments);
  };

  window.getCurrentPlayTime = function(){
    if(ytRunCtx && ytRunCtx.curTime > 2) return ytRunCtx.curTime;
    return _prevGetCurTime.apply(this, arguments);
  };

  window.seekVid = function(sec){
    if(ytRunCtx && ytRunCtx.frameEl && ytRunCtx.frameEl.contentWindow){
      try{ ytRunCtx.frameEl.contentWindow.postMessage({ type: "veer_yt_seek_delta", delta: sec }, "*"); }catch(e){}
      if(typeof flashSeek === "function") flashSeek(sec < 0 ? "L" : "R");
      return;
    }
    return _prevSeekVid.apply(this, arguments);
  };

  window.restartVid = function(){
    if(ytRunCtx && ytRunCtx.frameEl && ytRunCtx.frameEl.contentWindow){
      try{ ytRunCtx.frameEl.contentWindow.postMessage({ type: "veer_yt_seek_to", time: 0 }, "*"); }catch(e){}
      if(curLecKey) safeSet(curLecKey, "0");
      const rb = document.getElementById("restartBtn"); if(rb) rb.classList.add("hidden");
      showToast("Restarted from 0:00");
      return;
    }
    return _prevRestartVid.apply(this, arguments);
  };

  window.unmuteActive = function(){
    if(ytRunCtx && ytRunCtx.frameEl && ytRunCtx.frameEl.contentWindow){
      try{ ytRunCtx.frameEl.contentWindow.postMessage({ type: "veer_yt_unmute" }, "*"); }catch(e){}
      const p = document.getElementById("unmutePill"); if(p) p.classList.add("hidden");
      return;
    }
    return _prevUnmute.apply(this, arguments);
  };

  window.launchPlan = function(startIdx, mode, skipInitialQbar){
    const item = curSrcs[startIdx];
    const ytCheck = item ? (item.ytInfo || detectYouTubeSource(item.u)) : null;
    if(item && (item.type === "yt" || (ytCheck && ytCheck.isYoutube))){
      const myRun = ++streamRunId;
      abortBackgroundWork();
      resetCinemaUi();
      stopPlaybackClean(true);
      curSrcIdx = startIdx;
      item.type = "yt";
      item.ytInfo = ytCheck;
      item.ytId = ytCheck.id;
      if(skipInitialQbar){
        queueMicrotask(() => { if(myRun === streamRunId) renderQualityBar(); });
      }else{
        renderQualityBar();
      }
      startIntelligentYouTube(item, myRun);
      return;
    }
    setFailBtnLabel(false);
    return _prevLaunchPlan.apply(this, arguments);
  };

  // Enhance playClass so bare 11-char YouTube IDs & Shorts/Watch/Embed URLs are detected BEFORE normUrl()
  window.playClass = function(c, listRef, idxInList){
    if(c && c[3]){
      const yInfo = detectYouTubeSource(c[3]);
      if(yInfo.isYoutube){
        const clone = c.slice();
        clone[3] = yInfo.canonicalUrl;
        return _prevPlayClass.call(this, clone, listRef, idxInList);
      }
    }
    return _prevPlayClass.apply(this, arguments);
  };
})();
/* VEER_YT_INTELLIGENT_END */
/* VEER_LUXURY_V3_JS_START */
;(function(){
  if(window.__VEER_LUXURY_V4) return;
  window.__VEER_LUXURY_V4 = true;

  const INACTIVITY_HIDE_MS = 3800;
  let savedPageScrollY = 0;
  let pageLocked = false;
  let dockHovering = false;
  let lastBgToggleAt = 0;
  let frameMediaPaused = false;
  let ytMediaPaused = false;
  let v3HideTimer = null;
  let stageRo = null;

  /* 1. DYNAMIC STAGE BOUNDS + VIEWPORT ANCHOR (ZERO OVERLAP IN NORMAL & DESKTOP MODES!) */
  function syncViewportHeight(){
    const vv = window.visualViewport;
    const h = Math.max(240, Math.round((vv && vv.height) ? vv.height : window.innerHeight));
    document.documentElement.style.setProperty("--vp-h", h + "px");
    return h;
  }

  function syncStageBounds(){
    const vh = syncViewportHeight();
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;

    const vv = window.visualViewport;
    const vw = Math.max(240, Math.round((vv && vv.width) ? vv.width : window.innerWidth));
    const isShortLandscape = (vw > vh && vh <= 540);
    const isRealDesktop = (vw >= 900 && vw > vh);
    const uiHidden = modal.classList.contains("ui-hidden");

    let topInset = 0, botInset = 0;
    if(!uiHidden && !isShortLandscape){
      const hdr = modal.querySelector(".modal-head");
      const dock = modal.querySelector(".vbottom-dock");
      if(hdr) topInset = Math.ceil(hdr.getBoundingClientRect().height);
      if(dock){
        const dh = Math.ceil(dock.getBoundingClientRect().height);
        botInset = dh + (isRealDesktop ? 18 : 0);
      }
      // Always guarantee at least 16:9 video height (or >= 200px) unobstructed above dock
      const idealVidH = Math.min(Math.round(vw * 9 / 16), Math.round(vh * 0.52));
      const minStageH = Math.max(195, idealVidH + 12);
      if(vh - topInset - botInset < minStageH){
        botInset = Math.max(0, vh - topInset - minStageH);
      }
    }

    const stageH = Math.max(180, vh - topInset - botInset);
    modal.style.setProperty("--stage-top", topInset + "px");
    modal.style.setProperty("--stage-bot", botInset + "px");
    modal.style.setProperty("--stage-h", stageH + "px");
  }

  function lockBackgroundScroll(){
    if(pageLocked) return;
    savedPageScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    document.documentElement.classList.add("veer-player-lock");
    pageLocked = true;
  }

  function unlockBackgroundScroll(){
    if(!pageLocked) return;
    document.documentElement.classList.remove("veer-player-lock");
    pageLocked = false;
    const y = savedPageScrollY;
    requestAnimationFrame(() => { try{ window.scrollTo(0, y); }catch(e){} });
  }

  function anchorPlayerViewport(reason){
    syncStageBounds();
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;

    try{
      modal.scrollTop = 0; modal.scrollLeft = 0;
      const st = document.getElementById("vstage");
      if(st){ st.scrollTop = 0; st.scrollLeft = 0; }
      const fs = document.getElementById("vidFrameSlot");
      if(fs){ fs.scrollTop = 0; fs.scrollLeft = 0; }
      const ys = document.getElementById("ytSlot");
      if(ys){ ys.scrollTop = 0; ys.scrollLeft = 0; }
    }catch(e){}

    const fr = document.querySelector("#vidFrameSlot iframe");
    if(fr && fr.contentWindow){
      try{ fr.contentWindow.postMessage({ type: "veer_frame_reanchor", reason: reason || "resize" }, "*"); }catch(e){}
    }

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden")){
      v.style.transform = "translateZ(0)";
      if(reason === "foreground" && v.readyState >= 2 && !v.paused){
        try{ v.play().catch(() => {}); }catch(e){}
      }
    }
  }

  /* 2. SMART PAUSE-AWARE & TAP-ANYWHERE CONTROL VISIBILITY */
  function isActiveMediaPaused(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return true;
    const yslot = document.getElementById("ytSlot");
    if(yslot && !yslot.classList.contains("hidden")) return ytMediaPaused;
    const fslot = document.getElementById("vidFrameSlot");
    if(fslot && !fslot.classList.contains("hidden")) return frameMediaPaused;
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden")) return !!v.paused;
    return false;
  }

  function clearV3Timer(){
    if(v3HideTimer){ clearTimeout(v3HideTimer); v3HideTimer = null; }
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function isPopOrFailOpen(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return true;
    const pop = document.getElementById("spdPopover");
    if(pop && !pop.classList.contains("hidden")) return true;
    if(typeof selectOpen !== "undefined" && selectOpen) return true;
    return false;
  }

  window.scheduleUiHide = function(ms){
    clearV3Timer();
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    if(dockHovering || isPopOrFailOpen() || isActiveMediaPaused()) return;
    if(typeof mediaVisualReady !== "undefined" && !mediaVisualReady) return;
    v3HideTimer = setTimeout(() => {
      v3HideTimer = null;
      if(modal.style.display !== "flex" || dockHovering || isPopOrFailOpen() || isActiveMediaPaused()) return;
      modal.classList.add("ui-hidden");
      syncStageBounds();
    }, typeof ms === "number" ? ms : INACTIVITY_HIDE_MS);
  };

  window.showPlayerUi = function(autoHideAfter){
    clearV3Timer();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    modal.classList.remove("ui-hidden");
    syncStageBounds();
    requestAnimationFrame(syncStageBounds);
    if(autoHideAfter !== false && !isActiveMediaPaused() && !dockHovering && !isPopOrFailOpen()){
      window.scheduleUiHide(typeof autoHideAfter === "number" ? autoHideAfter : INACTIVITY_HIDE_MS);
    }
  };

  window.hidePlayerUi = function(){
    clearV3Timer();
    const modal = document.getElementById("playerModal");
    if(!modal || isPopOrFailOpen() || isActiveMediaPaused()) return;
    if(typeof mediaVisualReady !== "undefined" && !mediaVisualReady) return;
    modal.classList.add("ui-hidden");
    syncStageBounds();
  };

  window.togglePlayerUi = function(){
    const now = Date.now();
    if(now - lastBgToggleAt < 180) return;
    lastBgToggleAt = now;
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    if(modal.classList.contains("ui-hidden")){
      window.showPlayerUi(INACTIVITY_HIDE_MS);
    }else if(!isActiveMediaPaused() && !isPopOrFailOpen()){
      window.hidePlayerUi();
    }else{
      window.showPlayerUi(false);
    }
  };

  function isPointInsideRect(x, y, rect){
    if(!rect || rect.width <= 0 || rect.height <= 0) return false;
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function handleEmptyBackgroundTap(ev){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    const t = ev.target;
    if(!t) return;
    if(t.closest(".vbottom-dock, .modal-head, .vp-spd-pop, .vfail, .unmute-pill")) return;

    const cx = ev.clientX, cy = ev.clientY;
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden") && isPointInsideRect(cx, cy, v.getBoundingClientRect())) return;

    const ytFr = document.querySelector("#ytSlot iframe, #vidFrameSlot iframe.yt-frame");
    if(ytFr && ytFr.offsetParent !== null && isPointInsideRect(cx, cy, ytFr.getBoundingClientRect())) return;

    window.togglePlayerUi();
  }

  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object") return;
    if(d.type === "veer_frame_bg_tap"){
      window.togglePlayerUi();
    }else if(d.type === "veer_frame_paused"){
      frameMediaPaused = true;
      window.showPlayerUi(false);
    }else if(d.type === "veer_frame_playing" || d.type === "veer_frame_ready"){
      frameMediaPaused = false;
      syncStageBounds();
      window.scheduleUiHide(d.type === "veer_frame_ready" ? 750 : INACTIVITY_HIDE_MS);
    }else if(d.type === "veer_yt_frame_playing" || d.type === "veer_yt_frame_ready"){
      ytMediaPaused = false;
      syncStageBounds();
      window.scheduleUiHide(1200);
    }else if(d.type === "veer_yt_frame_paused" || d.type === "veer_yt_frame_ended"){
      ytMediaPaused = true;
      window.showPlayerUi(false);
    }
  });

  // Preserve exact aspect-ratio on HTML5 <video> (16:9 default so it NEVER shrinks while loading!)
  function syncVideoAspect(v){
    if(!v) return;
    if(v.videoWidth > 0 && v.videoHeight > 0){
      const ratio = v.videoWidth / v.videoHeight;
      if(ratio >= 0.4 && ratio <= 2.6){
        v.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
        return;
      }
    }
    v.style.aspectRatio = "16 / 9";
  }

  function bindV3VideoEvents(v){
    if(!v || v._veerV4Bound) return;
    v._veerV4Bound = true;
    v.style.aspectRatio = "16 / 9";
    v.addEventListener("loadedmetadata", () => { syncVideoAspect(v); syncStageBounds(); });
    v.addEventListener("resize", () => { syncVideoAspect(v); syncStageBounds(); });
    v.addEventListener("pause", () => {
      const m = document.getElementById("playerModal");
      if(m && m.style.display === "flex" && !v.seeking) window.showPlayerUi(false);
    });
    v.addEventListener("playing", () => {
      syncVideoAspect(v);
      const m = document.getElementById("playerModal");
      if(m && m.style.display === "flex") window.scheduleUiHide(INACTIVITY_HIDE_MS);
    });
  }

  if(typeof bindCinemaVideo === "function"){
    const _oBindCin = bindCinemaVideo;
    window.bindCinemaVideo = function(v){
      const r = _oBindCin.apply(this, arguments);
      bindV3VideoEvents(v);
      return r;
    };
  }

  if(typeof playClass === "function"){
    const _oPlayClassV3 = playClass;
    window.playClass = function(){
      frameMediaPaused = false;
      ytMediaPaused = false;
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      if(v) v.style.aspectRatio = "16 / 9";
      lockBackgroundScroll();
      const r = _oPlayClassV3.apply(this, arguments);
      syncStageBounds();
      requestAnimationFrame(() => anchorPlayerViewport("open"));
      setTimeout(() => anchorPlayerViewport("open_settle"), 140);
      return r;
    };
  }

  if(typeof closePlayer === "function"){
    const _oCloseV3 = closePlayer;
    window.closePlayer = function(){
      clearV3Timer();
      dockHovering = false;
      frameMediaPaused = false;
      ytMediaPaused = false;
      const r = _oCloseV3.apply(this, arguments);
      unlockBackgroundScroll();
      return r;
    };
  }

  window.addEventListener("online", () => {
    const m = document.getElementById("playerModal");
    if(!m || m.style.display !== "flex") return;
    if(typeof hlsInst !== "undefined" && hlsInst){ try{ hlsInst.startLoad(); }catch(e){} }
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden") && v.readyState < 3 && !v.paused){
      try{ v.play().catch(() => {}); }catch(e){}
    }
    const fr = document.querySelector("#vidFrameSlot iframe");
    if(fr && fr.contentWindow){
      try{ fr.contentWindow.postMessage({ type: "veer_frame_online" }, "*"); }catch(e){}
    }
  });

  window.addEventListener("resize", () => anchorPlayerViewport("resize"), { passive: true });
  window.addEventListener("orientationchange", () => {
    anchorPlayerViewport("orientation");
    setTimeout(() => anchorPlayerViewport("orientation_post"), 180);
    setTimeout(() => anchorPlayerViewport("orientation_settle"), 450);
  }, { passive: true });
  document.addEventListener("fullscreenchange", () => {
    anchorPlayerViewport("fullscreen");
    setTimeout(() => anchorPlayerViewport("fullscreen_post"), 180);
  });
  document.addEventListener("visibilitychange", () => {
    if(!document.hidden){
      anchorPlayerViewport("foreground");
      setTimeout(() => anchorPlayerViewport("foreground_post"), 160);
    }
  });
  window.addEventListener("pageshow", () => anchorPlayerViewport("pageshow"), { passive: true });
  window.addEventListener("focus", () => anchorPlayerViewport("focus"), { passive: true });
  if(window.visualViewport){
    window.visualViewport.addEventListener("resize", () => anchorPlayerViewport("vv_resize"), { passive: true });
    window.visualViewport.addEventListener("scroll", () => anchorPlayerViewport("vv_scroll"), { passive: true });
  }

  function wireV3Dom(){
    syncStageBounds();
    const modal = document.getElementById("playerModal");
    if(modal && !modal._veerV4Wired){
      modal._veerV4Wired = true;
      modal.addEventListener("click", handleEmptyBackgroundTap);
    }

    // Auto-update stage height whenever bottom dock changes height (e.g. HLS level pills or speed note appears!)
    const dockEl = document.querySelector("#playerModal .vbottom-dock");
    const hdrEl = document.querySelector("#playerModal .modal-head");
    if(typeof ResizeObserver !== "undefined" && !stageRo){
      stageRo = new ResizeObserver(() => syncStageBounds());
      if(dockEl) stageRo.observe(dockEl);
      if(hdrEl) stageRo.observe(hdrEl);
    }

    document.querySelectorAll("#playerModal .vbottom-dock, #playerModal .modal-head").forEach(el => {
      if(el._veerV4Int) return;
      el._veerV4Int = true;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if(!isActiveMediaPaused()) window.scheduleUiHide(INACTIVITY_HIDE_MS);
      });
      el.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        clearV3Timer();
      }, { passive: true });
      el.addEventListener("pointerenter", (ev) => {
        if(ev.pointerType === "mouse"){ dockHovering = true; clearV3Timer(); }
      });
      el.addEventListener("pointerleave", (ev) => {
        if(ev.pointerType === "mouse"){
          dockHovering = false;
          if(!isActiveMediaPaused()) window.scheduleUiHide(2200);
        }
      });
    });

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) bindV3VideoEvents(v);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", wireV3Dom, { once: true });
  }else{
    wireV3Dom();
  }
})();
/* VEER_LUXURY_V3_JS_END */
/* VEER_SITE_PERF_V5_JS_START */
;(function(){
  if(window.__VEER_SITE_PERF_V5) return;
  window.__VEER_SITE_PERF_V5 = true;

  const M = window.VEER_METRICS = window.VEER_METRICS || {
    bootAt: performance.now(),
    fcpMs: null,
    lcpMs: null,
    inpMs: 0,
    clsScore: 0,
    ttfbMs: null,
    domInteractiveMs: null,
    domReadyMs: null,
    fullLoadMs: null,
    routes: [],
    searches: [],
    pdfOpens: [],
    cache: { hits: 0, misses: 0 },
    swStatus: "pending"
  };

  /* 1) REAL NAVIGATION, FCP, LCP, INP & CLS COLLECTOR */
  try{
    const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if(nav){
      M.ttfbMs = Math.round(nav.responseStart - nav.requestStart);
      M.domInteractiveMs = Math.round(nav.domInteractive);
      M.domReadyMs = Math.round(nav.domContentLoadedEventEnd);
      if(nav.loadEventEnd > 0) M.fullLoadMs = Math.round(nav.loadEventEnd);
    }
    window.addEventListener("load", () => {
      setTimeout(() => {
        const n2 = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
        if(n2 && n2.loadEventEnd > 0) M.fullLoadMs = Math.round(n2.loadEventEnd);
      }, 0);
    }, { once: true });

    if(typeof PerformanceObserver !== "undefined"){
      new PerformanceObserver(list => {
        for(const e of list.getEntries()){
          if(e.name === "first-contentful-paint") M.fcpMs = Math.round(e.startTime);
        }
      }).observe({ type: "paint", buffered: true });

      new PerformanceObserver(list => {
        const arr = list.getEntries();
        if(arr.length) M.lcpMs = Math.round(arr[arr.length - 1].startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });

      try{
        new PerformanceObserver(list => {
          for(const e of list.getEntries()){
            if(e.interactionId && e.duration > M.inpMs) M.inpMs = Math.round(e.duration);
          }
        }).observe({ type: "event", buffered: true, durationThreshold: 16 });
      }catch(e){}

      try{
        new PerformanceObserver(list => {
          for(const e of list.getEntries()){
            if(!e.hadRecentInput) M.clsScore += (e.value || 0);
          }
        }).observe({ type: "layout-shift", buffered: true });
      }catch(e){}
    }
  }catch(e){}

  /* 2) DEDUPLICATED FETCH & SEARCH RESULT CACHE */
  const INFLIGHT_GET = new Map();
  const SEARCH_CACHE = new Map();
  let searchDebounceT = null;

  window.veerDedupFetch = function(url, opts, timeoutMs){
    const key = String(url) + "|" + ((opts && opts.method) || "GET");
    if(INFLIGHT_GET.has(key)) return INFLIGHT_GET.get(key);
    const ms = timeoutMs || 6000;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const p = (typeof fetchJsonTimeout === "function")
      ? fetchJsonTimeout(url, Object.assign({}, opts || {}, ctrl ? { signal: ctrl.signal } : {}), ms)
      : fetch(url, Object.assign({}, opts || {}, ctrl ? { signal: ctrl.signal } : {})).then(r => r.json());
    const wrapped = p.finally(() => INFLIGHT_GET.delete(key));
    INFLIGHT_GET.set(key, wrapped);
    return wrapped;
  };

  function runDebouncedSearch(inp){
    if(!inp) return;
    const t0 = performance.now();
    const q = String(inp.value || "").trim().toLowerCase();
    const cacheKey = (location.hash || "#") + "::" + q;
    if(SEARCH_CACHE.has(cacheKey)){
      M.cache.hits++;
    }else{
      M.cache.misses++;
      if(SEARCH_CACHE.size > 80) SEARCH_CACHE.delete(SEARCH_CACHE.keys().next().value);
      SEARCH_CACHE.set(cacheKey, true);
    }
    try{
      inp.dispatchEvent(new Event("change", { bubbles: true }));
    }catch(e){}
    const elapsed = Math.max(1, Math.round(performance.now() - t0));
    M.searches.push({ q: q.slice(0, 32), ms: elapsed, cached: SEARCH_CACHE.has(cacheKey) });
    if(M.searches.length > 25) M.searches.shift();
  }

  document.addEventListener("input", (ev) => {
    const inp = ev.target && ev.target.closest ? ev.target.closest('input[type="search"], input[placeholder*="Search" i], input[placeholder*="search" i]') : null;
    if(!inp) return;
    inp.classList.add("veer-search-pulse");
    clearTimeout(searchDebounceT);
    searchDebounceT = setTimeout(() => {
      inp.classList.remove("veer-search-pulse");
      runDebouncedSearch(inp);
    }, 75);
  }, { passive: true });

  /* 3) MEMORY & LISTENER HYGIENE ON ROUTE CHANGE / BACKGROUND */
  document.addEventListener("visibilitychange", () => {
    if(document.hidden){
      if(searchDebounceT){ clearTimeout(searchDebounceT); searchDebounceT = null; }
      if(SEARCH_CACHE.size > 40){
        while(SEARCH_CACHE.size > 40) SEARCH_CACHE.delete(SEARCH_CACHE.keys().next().value);
      }
    }
  }, { passive: true });

  /* 4) COMPREHENSIVE REAL AUDIT REPORT */
  window.veerFullAudit = function(){
    const vPerf = Array.isArray(window.VEER_PERF) ? window.VEER_PERF : [];
    const hitTot = (M.cache.hits || 0) + (M.cache.misses || 0);
    const resEntries = (performance.getEntriesByType && performance.getEntriesByType("resource")) || [];
    const totalTransferKB = Math.round(resEntries.reduce((acc, r) => acc + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
    const mem = (performance && performance.memory) ? {
      usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
      totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1)
    } : null;
    const report = {
      ttfbMs: M.ttfbMs,
      fcpMs: M.fcpMs,
      lcpMs: M.lcpMs,
      inpMs: M.inpMs,
      cls: +Number(M.clsScore || 0).toFixed(4),
      domInteractiveMs: M.domInteractiveMs,
      domReadyMs: M.domReadyMs,
      fullLoadMs: M.fullLoadMs,
      networkRequests: resEntries.length,
      approxTransferKB: totalTransferKB,
      cacheHitRate: hitTot ? Math.round((M.cache.hits / hitTot) * 100) + "%" : "n/a",
      swStatus: M.swStatus,
      routes: M.routes.slice(-8),
      searches: M.searches.slice(-8),
      videoStartups: vPerf.slice(-8),
      memory: mem
    };
    if(vPerf.length) console.table(vPerf.slice(-8));
    return report;
  };
})();
/* VEER_SITE_PERF_V5_JS_END */
/* VEER_TURBO_V9_JS_START */
;(function(){
  if(window.__VEER_TURBO_V9) return;
  window.__VEER_TURBO_V9 = true;

  const OPEN_STAY_MS = 30000; // 30 seconds stay-open on open or tap
  let uiHideT = null;
  let lastTapToggleAt = 0;
  let uiObs = null;
  let uiObsTimer = null;
  let isHardwareBack = false;
  let backFlagTimer = null;
  let miniPipActive = false;
  let miniPipEl = null;

  /* 1. SCROLL UNLOCK & ANTI-WHITE-SCREEN GUARD */
  function ensureScrollAndPaint(){
    document.documentElement.style.backgroundColor = "#060913";
    document.body.style.backgroundColor = "#060913";
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex"){
      document.documentElement.classList.remove("veer-player-lock");
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.documentElement.style.touchAction = "";
      document.body.style.touchAction = "";
    }
  }

  function healOnResume(){
    ensureScrollAndPaint();
    const root = document.getElementById("app") || document.getElementById("main");
    if(root){
      root.style.opacity = "0.999";
      requestAnimationFrame(() => { root.style.opacity = ""; });
    }
  }

  document.addEventListener("visibilitychange", () => {
    if(!document.hidden){
      healOnResume();
      setTimeout(healOnResume, 150);
    }else{
      /* V19: non-gesture PiP on minimize disabled to prevent Chrome Android white screen */
    }
  }, { passive: true });
  window.addEventListener("pageshow", healOnResume, { passive: true });
  window.addEventListener("focus", ensureScrollAndPaint, { passive: true });

  /* 2. CLEAN TOP HEADER (REMOVE CIRCLED BATCH SUBTITLE) + LUXURY SELECTED BATCH CARD ABOVE TABS */
  function cleanBatchNameFromSub(raw){
    let s = String(raw || "").trim();
    // Strip prefixes like "OV • ", "LIVE • ", "LEC • ", "SH • ", "TOPIC • "
    s = s.replace(/^(?:OV|OVERVIEW|LIVE|LEC|LECTURES|SH|SHEETS|TOPIC|CHAPTER)\s*[•·|\-:]\s*/i, "").trim();
    return s;
  }

  function runSafeDomPolish(){
    if(uiObs) uiObs.disconnect();
    try{
      // A) Keep top header clean: Veer Free Batch + SELECTION WAY only; hide circled batch subtitle (#topSub etc.)
      const topEl = document.getElementById("topTitle");
      let fallbackBatchTitle = "";
      if(topEl){
        const rawTop = (topEl.textContent || "").trim();
        if(rawTop && rawTop !== "Veer Free Batch" && rawTop !== "SELECTION WAY"){
          fallbackBatchTitle = cleanBatchNameFromSub(rawTop);
        }
        let wrap = topEl.parentElement;
        if(!wrap || !wrap.classList.contains("veer-brand-lockup")){
          wrap = document.createElement("div");
          wrap.className = "veer-brand-lockup";
          topEl.parentNode.insertBefore(wrap, topEl);
          wrap.appendChild(topEl);
        }
        if(topEl.className !== "veer-brand-title") topEl.className = "veer-brand-title";
        if(topEl.textContent !== "Veer Free Batch") topEl.textContent = "Veer Free Batch";

        let sub = wrap.querySelector(".veer-brand-sub");
        if(!sub){
          sub = document.createElement("div");
          sub.className = "veer-brand-sub";
          sub.textContent = "SELECTION WAY";
          wrap.appendChild(sub);
        }else if(sub.textContent !== "SELECTION WAY"){
          sub.textContent = "SELECTION WAY";
        }

        // Hide any extra batch subtitle inside header (like "OV • MATHS SPECIAL 14.0")
        const hdr = topEl.closest("header, .topbar, .top, nav");
        if(hdr){
          const subCandidates = hdr.querySelectorAll("#topSub, .top-sub, .sub, small, p, div, span");
          for(let i = 0; i < subCandidates.length; i++){
            const el = subCandidates[i];
            if(el === topEl || el === sub || el === wrap || el.contains(topEl) || el.closest("button")) continue;
            if(el.children.length > 0) continue;
            const tx = (el.textContent || "").trim();
            if(!tx || tx === "Veer Free Batch" || tx === "SELECTION WAY" || /^live$/i.test(tx) || tx === "←" || tx === "↻") continue;
            if(el.id === "topSub" || /[•·]/.test(tx) || /batch|special|foundation|vod|maths|gs|english|reasoning/i.test(tx)){
              if(!fallbackBatchTitle) fallbackBatchTitle = cleanBatchNameFromSub(tx);
              el.classList.add("veer-hdr-sub-hide");
            }
          }
        }
      }

      // B) Place luxury SELECTED BATCH card cleanly right above OVERVIEW | LIVE | LECTURES | SHEETS
      const isBatchRoute = (location.hash || "").includes("b=");
      let batchTitle = "";
      if(isBatchRoute){
        if(typeof curBatch !== "undefined" && curBatch && curBatch.title){
          batchTitle = String(curBatch.title).trim();
        }else if(fallbackBatchTitle){
          batchTitle = fallbackBatchTitle;
        }
      }

      let banner = document.getElementById("veerBatchBanner");
      if(!isBatchRoute || !batchTitle){
        if(banner && !banner.classList.contains("hidden")) banner.classList.add("hidden");
      }else{
        let tabRow = null;
        const btns = document.querySelectorAll("button, .tab, [role='tab']");
        for(let i = 0; i < btns.length; i++){
          const tx = (btns[i].textContent || "").trim().toUpperCase();
          if(tx === "OVERVIEW" || tx === "LECTURES" || tx === "SHEETS"){
            tabRow = btns[i].parentElement;
            while(tabRow && tabRow.parentElement && tabRow.parentElement !== document.body){
              const p = tabRow.parentElement;
              if(p.id === "app" || p.id === "main" || p.tagName === "MAIN") break;
              if(p.querySelector("input") || p.querySelector(".lec, .card")) break;
              tabRow = p;
            }
            break;
          }
        }
        if(tabRow && tabRow.parentElement){
          if(!banner){
            banner = document.createElement("div");
            banner.id = "veerBatchBanner";
            banner.innerHTML = `<div class="vbb-left"><span class="vbb-kicker">SELECTED BATCH</span><div class="vbb-name"></div></div><span class="vbb-badge">Veer Free Batch</span>`;
          }
          if(banner.nextElementSibling !== tabRow){
            tabRow.parentElement.insertBefore(banner, tabRow);
          }
          const nameEl = banner.querySelector(".vbb-name");
          if(nameEl && nameEl.textContent !== batchTitle) nameEl.textContent = batchTitle;
          if(banner.classList.contains("hidden")) banner.classList.remove("hidden");
        }
      }

      // C) Lecture card VEER emblem (processed once per card, zero loop)
      const cards = document.querySelectorAll(".lec:not([data-veer-wm]), .card:not([data-veer-wm]), .vthumb:not([data-veer-wm])");
      for(let i = 0; i < cards.length; i++){
        const box = cards[i];
        box.setAttribute("data-veer-wm", "1");
        let veerEl = null, playEl = null;
        const els = box.querySelectorAll("div, span");
        for(let j = 0; j < els.length; j++){
          const el = els[j];
          if(el.children.length > 0) continue;
          const tx = (el.textContent || "").trim();
          if(!veerEl && tx === "VEER") veerEl = el;
          else if(!playEl && (tx === "▶" || tx === "►")) playEl = el.parentElement || el;
          if(veerEl && playEl) break;
        }
        if(veerEl && playEl && playEl.parentElement && veerEl !== playEl){
          const p = playEl.parentElement;
          p.style.display = "flex";
          p.style.flexDirection = "column";
          p.style.alignItems = "center";
          p.style.justifyContent = "center";
          veerEl.className = "veer-card-brand-badge";
          p.insertBefore(veerEl, playEl);
        }
      }
    }catch(e){
    }finally{
      if(uiObs){
        const root = document.getElementById("app") || document.getElementById("main") || document.body;
        uiObs.observe(root, { childList: true, subtree: true });
      }
    }
  }

  function scheduleDomPolish(){
    if(uiObsTimer) return;
    uiObsTimer = setTimeout(() => {
      uiObsTimer = null;
      runSafeDomPolish();
    }, 150);
  }

  /* 3. SILENT BACKGROUND LOADING LABEL ("Loading...") */
  if(typeof setVLoad === "function"){
    const _oSetVLoad = setVLoad;
    window.setVLoad = function(show, msg, immediate){
      let cleanMsg = msg;
      if(show){
        const s = String(msg || "");
        if(!s || /^starting\b/i.test(s) || /\b\d{3,4}p\b/i.test(s) || /proxy|hls|frame/i.test(s)){
          cleanMsg = "Loading...";
        }
      }
      return _oSetVLoad.call(this, show, cleanMsg, immediate);
    };
  }

  /* 4. EXACT 30-SECOND STAY-OPEN + INSTANT EMPTY-SPACE TAP TOGGLE */
  function clearV9UiTimer(){
    if(uiHideT){ clearTimeout(uiHideT); uiHideT = null; }
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function isBlockingOverlayOpen(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return true;
    const pop = document.getElementById("spdPopover");
    if(pop && !pop.classList.contains("hidden")) return true;
    return false;
  }

  // Override scheduleUiHide so short 450ms/1000ms/3800ms timers from older hooks NEVER hide controls early!
  window.scheduleUiHide = function(ms){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex" || modal.classList.contains("ui-hidden")) return;
    const wait = (typeof ms === "number" && ms >= OPEN_STAY_MS) ? ms : OPEN_STAY_MS;
    clearV9UiTimer();
    uiHideT = setTimeout(() => {
      uiHideT = null;
      if(modal.style.display !== "flex" || isBlockingOverlayOpen()) return;
      modal.classList.add("ui-hidden");
      if(typeof syncStageBounds === "function") syncStageBounds();
    }, wait);
  };

  window.showPlayerUi = function(autoHideAfter){
    clearV9UiTimer();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    modal.classList.remove("ui-hidden");
    if(typeof syncStageBounds === "function"){
      syncStageBounds();
      requestAnimationFrame(syncStageBounds);
    }
    if(autoHideAfter === false) return;
    const wait = (typeof autoHideAfter === "number" && autoHideAfter >= OPEN_STAY_MS) ? autoHideAfter : OPEN_STAY_MS;
    uiHideT = setTimeout(() => {
      uiHideT = null;
      if(modal.style.display !== "flex" || isBlockingOverlayOpen()) return;
      modal.classList.add("ui-hidden");
      if(typeof syncStageBounds === "function") syncStageBounds();
    }, wait);
  };

  window.hidePlayerUi = function(){
    clearV9UiTimer();
    const modal = document.getElementById("playerModal");
    if(!modal || isBlockingOverlayOpen()) return;
    modal.classList.add("ui-hidden");
    if(typeof syncStageBounds === "function") syncStageBounds();
  };

  window.togglePlayerUi = function(){
    const now = Date.now();
    if(now - lastTapToggleAt < 140) return;
    lastTapToggleAt = now;
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    if(modal.classList.contains("ui-hidden")){
      window.showPlayerUi(OPEN_STAY_MS);
    }else{
      window.hidePlayerUi();
    }
  };

  /* 5. SUPERFAST STARTUP ENGINE: BYPASS SLOW IFRAME BOOT ON DEFAULT PLAY + FAST FIRST-FRAME -> 720p */
  // Upgrade applyHlsCap so chunk 0 loads instantaneously on fastest small level, then steps up to 720p right after first frame!
  if(typeof applyHlsCap === "function"){
    const _oApplyHlsCap = applyHlsCap;
    window.applyHlsCap = function(h){
      if(!h || !h.levels || !h.levels.length) return;
      const net = typeof getNetProfile === "function" ? getNetProfile() : { slow: false, saveData: false, eff: "4g" };
      // Find 720p target & cap
      let exact720 = -1, bestUnder720 = -1, bestUnderH = -1, cap720 = -1, capH = -1;
      for(let i = 0; i < h.levels.length; i++){
        const ht = h.levels[i].height || 0;
        if(ht === 720) exact720 = i;
        if(ht > 0 && ht < 720 && ht > bestUnderH){ bestUnderH = ht; bestUnder720 = i; }
        if(ht > 0 && ht <= 720 && ht >= capH){ capH = ht; cap720 = i; }
      }
      const target720 = exact720 >= 0 ? exact720 : bestUnder720;

      if(antiBufferMode && !userPickedQuality && cap720 >= 0){
        h.autoLevelCapping = cap720;
      }else if(!userPickedQuality){
        h.autoLevelCapping = -1;
      }

      // Let chunk 0 stay on fast startLevel (0) for sub-second first frame; switch nextLevel to 720p once first frame buffers!
      if(!h._veerFastUpgrade && target720 >= 0 && !userPickedQuality && !net.saveData && net.eff !== "2g" && net.eff !== "slow-2g"){
        h._veerFastUpgrade = true;
        const bumpTo720 = () => {
          if(userPickedQuality || !hlsInst || hlsInst !== h) return;
          try{ h.nextLevel = target720; }catch(e){}
        };
        h.once(Hls.Events.FRAG_BUFFERED, bumpTo720);
      }

      if(!h._veer720Bound){
        h._veer720Bound = true;
        h.on(Hls.Events.LEVEL_SWITCHED, (_e, d) => {
          if(!d || typeof d.level !== "number" || !h.levels[d.level]) return;
          const ht = h.levels[d.level].height || 0;
          const lbl = ht ? (ht + "p") : "";
          const stEl = document.getElementById("vstat");
          if(stEl && lbl && !stEl.textContent.includes("ERR") && !stEl.textContent.includes("BUFFER")){
            const base = stEl.textContent.replace(/\s+\d{3,4}p\b/g, "").split("•")[0].trim();
            const tail = stEl.textContent.includes("•") ? (" • " + stEl.textContent.split("•").slice(1).join("•").trim()) : "";
            stEl.textContent = `${base} ${lbl}${tail}`;
          }
        });
      }
    };
  }

  // Upgrade parseFirstHlsTargets to pre-warm fast-start level (chunk 0 = tiny ~120KB -> instant RAM hit!)
  if(typeof parseFirstHlsTargets === "function"){
    window.parseFirstHlsTargets = function(txt, baseUrl){
      const lines = txt.split(/\r?\n/);
      if(txt.includes("#EXT-X-STREAM-INF")){
        let bestU = "", bestBw = Infinity;
        for(let i = 0; i < lines.length; i++){
          if(lines[i].startsWith("#EXT-X-STREAM-INF")){
            const bm = lines[i].match(/BANDWIDTH=(\d+)/i);
            const bw = bm ? parseInt(bm[1], 10) : 9999999;
            let j = i + 1;
            while(j < lines.length && (!lines[j].trim() || lines[j].trim().startsWith("#"))) j++;
            if(j < lines.length && bw < bestBw){
              bestBw = bw;
              try{ bestU = new URL(lines[j].trim(), baseUrl).href; }catch(e){}
            }
          }
        }
        if(bestU) return { isMaster: true, mediaUrl: bestU, keyUrl: "", segUrl: "" };
      }
      let keyUrl = "", segUrl = "";
      for(let i = 0; i < lines.length; i++){
        const ln = lines[i].trim();
        if(!keyUrl && ln.includes('URI="')){
          const km = ln.match(/URI="([^"]+)"/);
          if(km){ try{ keyUrl = new URL(km[1], baseUrl).href; }catch(e){} }
        }
        if(!segUrl && ln && !ln.startsWith("#")){
          try{ segUrl = new URL(ln, baseUrl).href; }catch(e){}
        }
        if(keyUrl && segUrl) break;
      }
      return { isMaster: false, mediaUrl: baseUrl, keyUrl, segUrl };
    };
  }

  // Intercept default "frame-first" -> launch direct ultra-fast "auto" (reusable <video> + RAM HLS.js, ZERO iframe delay!)
  // Manual "Frame" button still launches Frame mode normally.
  if(typeof launchPlan === "function"){
    const _prevLaunchV9 = launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      const item = curSrcs[startIdx];
      /* V17: FRAME-first restored as primary preference */
      return _prevLaunchV9.apply(this, arguments);
    };
  }

  /* 6. YOUTUBE-STYLE MINI PiP ON BACK + BACKGROUND PiP ON MINIMIZE */
  function ensureMiniPipBox(){
    if(miniPipEl) return miniPipEl;
    const old = document.getElementById("veerMiniPip");
    if(old) old.remove();

    const el = document.createElement("div");
    el.id = "veerMiniPip";
    el.innerHTML = `<div class="vmp-stage"></div>
      <div class="vmp-overlay">
        <div class="vmp-top">
          <button type="button" class="vmp-ico expand" title="Expand" aria-label="Expand">⛶</button>
          <button type="button" class="vmp-ico close" title="Close" aria-label="Close">✕</button>
        </div>
        <div class="vmp-bot">
          <button type="button" class="vmp-ico prev" title="Prev" aria-label="Previous">⏮</button>
          <button type="button" class="vmp-ico play" title="Play/Pause" aria-label="Play or Pause">⏸</button>
          <button type="button" class="vmp-ico next" title="Next" aria-label="Next">⏭</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    el.querySelector(".vmp-ico.expand").addEventListener("click", (ev) => { ev.stopPropagation(); restoreFromMiniPip(true); });
    el.querySelector(".vmp-ico.close").addEventListener("click", (ev) => {
      ev.stopPropagation();
      restoreFromMiniPip(false);
      if(typeof stopPlaybackClean === "function") stopPlaybackClean(true);
    });
    el.querySelector(".vmp-ico.prev").addEventListener("click", (ev) => { ev.stopPropagation(); if(typeof stepLecture === "function") stepLecture(-1); });
    el.querySelector(".vmp-ico.next").addEventListener("click", (ev) => { ev.stopPropagation(); if(typeof stepLecture === "function") stepLecture(1); });
    el.querySelector(".vmp-ico.play").addEventListener("click", (ev) => {
      ev.stopPropagation();
      const v = el.querySelector("video");
      if(v){
        if(v.paused){ v.play().catch(() => {}); ev.currentTarget.textContent = "⏸"; }
        else{ v.pause(); ev.currentTarget.textContent = "▶"; }
        return;
      }
      const fr = el.querySelector("iframe");
      if(fr && fr.contentWindow){
        try{ fr.contentWindow.postMessage({ type: "veer_frame_toggle_play" }, "*"); }catch(e){}
      }
    });

    let dragging = false, sx = 0, sy = 0, sl = 0, st = 0;
    el.addEventListener("pointerdown", (ev) => {
      if(ev.target.closest("button")) return;
      dragging = true; sx = ev.clientX; sy = ev.clientY;
      const r = el.getBoundingClientRect(); sl = r.left; st = r.top;
      try{ el.setPointerCapture(ev.pointerId); }catch(e){}
    });
    el.addEventListener("pointermove", (ev) => {
      if(!dragging) return;
      const nx = Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, sl + (ev.clientX - sx)));
      const ny = Math.max(8, Math.min(window.innerHeight - el.offsetHeight - 8, st + (ev.clientY - sy)));
      el.style.left = nx + "px"; el.style.top = ny + "px"; el.style.right = "auto"; el.style.bottom = "auto";
    });
    el.addEventListener("pointerup", () => { dragging = false; });

    miniPipEl = el;
    return el;
  }

  function enterMiniPip(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return false;
    const pip = ensureMiniPipBox();
    const stage = pip.querySelector(".vmp-stage");
    stage.innerHTML = "";

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    const fslot = document.getElementById("vidFrameSlot");
    const yslot = document.getElementById("ytSlot");

    if(v && !v.classList.contains("hidden") && (v.currentSrc || v.src) && v.readyState >= 1){
      v._v9Parent = v.parentElement;
      v._v9Next = v.nextSibling;
      stage.appendChild(v);
      try{ v.autoPictureInPicture = true; if(v.paused && !v.ended) v.play().catch(() => {}); }catch(e){}
    }else if(fslot && !fslot.classList.contains("hidden") && fslot.firstElementChild){
      const fr = fslot.firstElementChild;
      fr._v9Slot = fslot;
      stage.appendChild(fr);
      try{ fr.contentWindow && fr.contentWindow.postMessage({ type: "veer_frame_play" }, "*"); }catch(e){}
    }else if(yslot && !yslot.classList.contains("hidden") && yslot.firstElementChild){
      const yfr = yslot.firstElementChild;
      yfr._v9Slot = yslot;
      stage.appendChild(yfr);
    }else{
      return false;
    }

    miniPipActive = true;
    playerOpen = false;
    playerPushed = false;
    modal.style.display = "none";
    ensureScrollAndPaint();
    pip.classList.add("active");
    return true;
  }

  function restoreFromMiniPip(reopenModal){
    if(!miniPipEl) return;
    const stage = miniPipEl.querySelector(".vmp-stage");
    const v = stage.querySelector("video");
    if(v && v._v9Parent){
      v._v9Parent.insertBefore(v, v._v9Next || null);
      v._v9Parent = null; v._v9Next = null;
    }
    stage.querySelectorAll("iframe").forEach(fr => {
      if(fr._v9Slot){
        fr._v9Slot.innerHTML = "";
        fr._v9Slot.classList.remove("hidden");
        fr._v9Slot.appendChild(fr);
        fr._v9Slot = null;
      }
    });
    stage.innerHTML = "";
    miniPipEl.classList.remove("active");
    miniPipActive = false;

    if(reopenModal){
      const modal = document.getElementById("playerModal");
      if(modal){
        modal.style.display = "flex";
        playerOpen = true;
        playerPushed = true;
        try{ safePushState(Object.assign({}, curRoute, { view: "player" }), routeHash(curRoute) + "&play=1"); }catch(e){}
        document.documentElement.classList.add("veer-player-lock");
        window.showPlayerUi(OPEN_STAY_MS);
        if(typeof anchorPlayerViewport === "function") anchorPlayerViewport("pip_expand");
      }
    }else{
      ensureScrollAndPaint();
    }
  }

  function requestBackgroundPip(){
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden") && !v.paused){
      try{
        v.autoPictureInPicture = true;
        if(v.requestPictureInPicture && document.pictureInPictureEnabled && !document.pictureInPictureElement){
          v.requestPictureInPicture().catch(() => {});
        }
      }catch(e){}
      setTimeout(() => { if(document.hidden && v.paused && !v.ended) try{ v.play().catch(() => {}); }catch(e){} }, 120);
    }
    const fr = document.querySelector("#vidFrameSlot iframe, #veerMiniPip iframe");
    if(fr && fr.contentWindow){
      try{ fr.contentWindow.postMessage({ type: "veer_minimize_pip" }, "*"); }catch(e){}
    }
  }

  window.addEventListener("popstate", () => {
    isHardwareBack = true;
    clearTimeout(backFlagTimer);
    backFlagTimer = setTimeout(() => { isHardwareBack = false; }, 320);
    setTimeout(ensureScrollAndPaint, 50);
    scheduleDomPolish();
  }, true);

  if(typeof closePlayer === "function"){
    const _oCloseV9 = closePlayer;
    window.closePlayer = function(popHist){
      clearV9UiTimer();
      if(!popHist && isHardwareBack && !miniPipActive && enterMiniPip()){
        return;
      }
      if(miniPipActive) restoreFromMiniPip(false);
      const r = _oCloseV9.apply(this, arguments);
      ensureScrollAndPaint();
      return r;
    };
  }

  if(typeof playClass === "function"){
    const _oPlayV9 = playClass;
    window.playClass = function(){
      if(miniPipActive) restoreFromMiniPip(false);
      const r = _oPlayV9.apply(this, arguments);
      // Keep controls visible for full 30 seconds on first open (until tapped!)
      window.showPlayerUi(OPEN_STAY_MS);
      setTimeout(() => {
        const m = document.getElementById("playerModal");
        if(m && m.style.display === "flex" && !m.classList.contains("ui-hidden")){
          window.showPlayerUi(OPEN_STAY_MS);
        }
      }, 120);
      return r;
    };
  }

  function bootV9(){
    ensureScrollAndPaint();
    if(typeof MutationObserver !== "undefined"){
      uiObs = new MutationObserver(scheduleDomPolish);
    }
    runSafeDomPolish();
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV9, { once: true });
  }else{
    bootV9();
  }
})();
/* VEER_TURBO_V9_JS_END */
/* VEER_V10_UX_JS_START */
;(function(){
  if(window.__VEER_V10_UX) return;
  window.__VEER_V10_UX = true;

  const INITIAL_OPEN_MS = 30000; // First open: stay open up to 30s (unless tapped earlier!)
  const TAP_AUTOHIDE_MS = 3500;  // Every subsequent tap: auto-hide cleanly after 3.5s

  let initialWindowActive = false;
  let v10HideTimer = null;
  let lastTapAt = 0;
  let qualPopOpen = false;
  let frameHlsLevels = [];
  let frameCurLevel = -1;

  /* 1. PIXEL-EXACT VIDEO CENTER FOR LOADING INDICATOR */
  function updateLoaderCenter(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    let rect = null;
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    const yfr = document.querySelector("#ytSlot iframe");
    const ffr = document.querySelector("#vidFrameSlot iframe");
    if(v && !v.classList.contains("hidden")){
      const r = v.getBoundingClientRect();
      if(r.width > 40 && r.height > 40) rect = r;
    }else if(yfr && yfr.offsetParent !== null){
      const r = yfr.getBoundingClientRect();
      if(r.width > 40 && r.height > 40) rect = r;
    }else if(ffr && ffr.offsetParent !== null){
      const r = ffr.getBoundingClientRect();
      if(r.width > 40 && r.height > 40) rect = r;
    }
    if(!rect){
      const st = document.getElementById("vstage");
      if(st){
        const r = st.getBoundingClientRect();
        if(r.width > 40 && r.height > 40) rect = r;
      }
    }
    if(rect){
      modal.style.setProperty("--vid-cx", Math.round(rect.left + rect.width / 2) + "px");
      modal.style.setProperty("--vid-cy", Math.round(rect.top + rect.height / 2) + "px");
    }
  }

  if(typeof setVLoad === "function"){
    const _oSetVLoad10 = setVLoad;
    window.setVLoad = function(show){
      if(show){
        updateLoaderCenter();
        requestAnimationFrame(updateLoaderCenter);
      }
      return _oSetVLoad10.apply(this, arguments);
    };
  }

  /* 2. EXACT 30s INITIAL + IMMEDIATE TAP HIDE + SUBSEQUENT 3.5s AUTO-HIDE */
  function clearAllUiTimers(){
    if(v10HideTimer){ clearTimeout(v10HideTimer); v10HideTimer = null; }
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function isMenuBlockingHide(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return true;
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) return true;
    const qp = document.getElementById("qualPopover");
    if(qp && !qp.classList.contains("hidden")) return true;
    const ep = document.getElementById("engPopover");
    if(ep && !ep.classList.contains("hidden")) return true;
    return false;
  }

  function startHideCountdown(ms){
    clearAllUiTimers();
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex" || modal.classList.contains("ui-hidden")) return;
    if(isMenuBlockingHide()) return;
    v10HideTimer = setTimeout(() => {
      v10HideTimer = null;
      initialWindowActive = false;
      if(modal.style.display !== "flex" || isMenuBlockingHide()) return;
      modal.classList.add("ui-hidden");
      if(typeof syncStageBounds === "function") syncStageBounds();
      requestAnimationFrame(updateLoaderCenter);
    }, ms);
  }

  window.scheduleUiHide = function(ms){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex" || modal.classList.contains("ui-hidden")) return;
    if(isMenuBlockingHide()) return;
    // During first 30s after opening a video, do NOT cut the 30s window short unless user taps!
    if(initialWindowActive){
      if(!v10HideTimer) startHideCountdown(INITIAL_OPEN_MS);
      return;
    }
    const wait = (typeof ms === "number" && ms > 0 && ms <= 6000) ? ms : TAP_AUTOHIDE_MS;
    startHideCountdown(wait);
  };

  window.showPlayerUi = function(autoHideAfter){
    clearAllUiTimers();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    modal.classList.remove("ui-hidden");
    if(typeof syncStageBounds === "function"){
      syncStageBounds();
      requestAnimationFrame(() => { syncStageBounds(); updateLoaderCenter(); });
    }
    if(autoHideAfter === false) return;
    const wait = initialWindowActive
      ? INITIAL_OPEN_MS
      : ((typeof autoHideAfter === "number" && autoHideAfter > 0 && autoHideAfter <= 6000) ? autoHideAfter : TAP_AUTOHIDE_MS);
    startHideCountdown(wait);
  };

  window.hidePlayerUi = function(){
    initialWindowActive = false;
    closeQualPopover();
    clearAllUiTimers();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return;
    modal.classList.add("ui-hidden");
    if(typeof syncStageBounds === "function") syncStageBounds();
    requestAnimationFrame(updateLoaderCenter);
  };

  // Tap empty black area:
  // - If visible (even before 30s!) -> hide IMMEDIATELY & end 30s initial window
  // - If hidden -> show immediately & auto-hide in 3.5s
  window.togglePlayerUi = function(){
    const now = Date.now();
    if(now - lastTapAt < 140) return;
    lastTapAt = now;
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    if(modal.classList.contains("ui-hidden")){
      initialWindowActive = false;
      window.showPlayerUi(TAP_AUTOHIDE_MS);
    }else{
      initialWindowActive = false;
      window.hidePlayerUi();
    }
  };

  /* 3. SPEED-STYLE QUALITY SELECTOR BAR (#qualSection) */
  function ensureQualitySectionDom(){
    if(document.getElementById("qualSection")) return;
    const spdSec = document.getElementById("spdSection");
    if(!spdSec || !spdSec.parentElement) return;

    const sec = document.createElement("div");
    sec.id = "qualSection";
    sec.className = "vp-sec vp-sec-qualbar";
    sec.setAttribute("role", "group");
    sec.setAttribute("aria-label", "Video quality controls");
    sec.innerHTML = `
      <div class="vp-qual-bar">
        <button type="button" id="qualTriggerBtn" class="vp-qual-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="qualPopover">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 9v6M11 9v6M7 12h4M15 9h1.5a2 2 0 0 1 0 6H15V9z"/></svg>
          <span class="vp-spd-lbl">Quality</span>
          <span id="qualCurVal" class="vp-spd-val">Auto</span>
          <svg class="vp-spd-chev" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div id="qualQuickRail" class="vp-qual-rail" role="group" aria-label="Quick video qualities"></div>
      </div>

      <div id="qualPopover" class="vp-qual-pop hidden" role="dialog" aria-label="Select video quality">
        <div class="vp-spd-pop-head">
          <div class="vp-spd-pop-title">
            <span>Video Quality</span>
            <span id="qualPopCap" class="vp-spd-cap">Auto HD</span>
          </div>
          <div class="vp-spd-pop-actions">
            <button type="button" class="vp-spd-reset" id="qualResetBtn">Auto</button>
            <button type="button" class="vp-spd-close" id="qualPopCloseBtn" aria-label="Close quality panel">✕</button>
          </div>
        </div>
        <div id="qualGrid" class="vp-qual-grid" role="listbox" aria-label="Video quality options"></div>
      </div>`;

    spdSec.insertAdjacentElement("afterend", sec);

    const trig = document.getElementById("qualTriggerBtn");
    const rst = document.getElementById("qualResetBtn");
    const cls = document.getElementById("qualPopCloseBtn");
    const pop = document.getElementById("qualPopover");

    if(trig) trig.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if(qualPopOpen) closeQualPopover();
      else openQualPopover();
    });
    if(rst) rst.addEventListener("click", (ev) => {
      ev.stopPropagation();
      selectAutoQuality();
      closeQualPopover();
    });
    if(cls) cls.addEventListener("click", (ev) => { ev.stopPropagation(); closeQualPopover(); });
    if(pop) pop.addEventListener("click", (ev) => ev.stopPropagation());

    // Close quality popover if user taps Speed trigger
    const spdTrig = document.getElementById("spdTriggerBtn");
    if(spdTrig) spdTrig.addEventListener("click", () => { if(qualPopOpen) closeQualPopover(); }, true);
  }

  function openQualPopover(){
    ensureQualitySectionDom();
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) sp.classList.add("hidden");
    const pop = document.getElementById("qualPopover");
    const trig = document.getElementById("qualTriggerBtn");
    if(!pop) return;
    renderSpeedStyleQualityBar();
    pop.classList.remove("hidden");
    qualPopOpen = true;
    if(trig) trig.setAttribute("aria-expanded", "true");
    if(typeof selectOpen !== "undefined") selectOpen = true;
    clearAllUiTimers();
  }

  function closeQualPopover(){
    const pop = document.getElementById("qualPopover");
    const trig = document.getElementById("qualTriggerBtn");
    if(pop) pop.classList.add("hidden");
    qualPopOpen = false;
    if(trig) trig.setAttribute("aria-expanded", "false");
    if(typeof selectOpen !== "undefined") selectOpen = false;
    if(typeof playerOpen !== "undefined" && playerOpen){
      window.scheduleUiHide(TAP_AUTOHIDE_MS);
    }
  }

  function qHeightVal(lbl){
    const m = String(lbl || "").match(/(\d{3,4})\s*p?/i);
    return m ? parseInt(m[1], 10) : 0;
  }

  function selectAutoQuality(){
    // 1) Direct HLS.js
    if(typeof hlsInst !== "undefined" && hlsInst && hlsInst.levels && hlsInst.levels.length > 1){
      userPickedQuality = false;
      hlsInst.currentLevel = -1;
      if(typeof applyHlsCap === "function") applyHlsCap(hlsInst);
      showToast("Quality: Auto", 1000);
      renderSpeedStyleQualityBar();
      return;
    }
    // 2) Frame HLS
    const ffr = document.querySelector("#vidFrameSlot iframe");
    if(ffr && ffr.src && ffr.src.includes("/frame_player") && frameHlsLevels.length > 1){
      userPickedQuality = false;
      frameCurLevel = -1;
      try{ ffr.contentWindow.postMessage({ type: "veer_set_level", level: -1 }, "*"); }catch(e){}
      showToast("Quality: Auto", 1000);
      renderSpeedStyleQualityBar();
      return;
    }
    // 3) Switch back to Auto HLS source if available
    if(Array.isArray(curSrcs) && curSrcs.length){
      const hIdx = curSrcs.findIndex(s => s.type === "hls");
      if(hIdx >= 0 && curSrcIdx !== hIdx){
        switchSeekTime = typeof getCurrentPlayTime === "function" ? getCurrentPlayTime() : 0;
        curSrcIdx = hIdx;
        playClickTs = performance.now();
        launchPlan(hIdx, manualEngine);
        return;
      }
    }
    renderSpeedStyleQualityBar();
  }

  function getQualityOptionsModel(){
    const opts = [];
    let currentLabel = "Auto";
    let capText = "Auto HD";

    // Case A: Direct HLS.js active with multi-level manifest
    if(typeof hlsInst !== "undefined" && hlsInst && hlsInst.levels && hlsInst.levels.length > 1){
      const activeLvl = hlsInst.currentLevel;
      const isAuto = !userPickedQuality || activeLvl === -1;
      opts.push({
        label: "Auto",
        active: isAuto,
        onPick: () => selectAutoQuality()
      });
      const uniq = [], seen = new Set();
      hlsInst.levels.forEach((lv, i) => {
        const ht = lv.height || 0;
        const lbl = ht ? (ht + "p") : ("L" + (i + 1));
        if(seen.has(lbl)) return;
        seen.add(lbl);
        uniq.push({ lbl, idx: i, ht });
      });
      uniq.sort((a, b) => b.ht - a.ht);
      uniq.forEach(u => {
        const act = !isAuto && activeLvl === u.idx;
        if(act) currentLabel = u.lbl;
        opts.push({
          label: u.lbl,
          active: act,
          onPick: () => {
            if(!hlsInst) return;
            userPickedQuality = true;
            hlsInst.currentLevel = u.idx;
            hlsInst.autoLevelCapping = -1;
            showToast("Quality: " + u.lbl, 1000);
            renderSpeedStyleQualityBar();
          }
        });
      });
      if(isAuto){
        const curH = (activeLvl >= 0 && hlsInst.levels[activeLvl]) ? hlsInst.levels[activeLvl].height : 0;
        currentLabel = curH ? ("Auto") : "Auto";
        capText = curH ? (`Auto (${curH}p)`) : "Auto HLS";
      }else{
        capText = currentLabel;
      }
      return { opts, currentLabel, capText };
    }

    // Case B: Frame HLS (/frame_player) active with levels
    const ffr = document.querySelector("#vidFrameSlot iframe");
    if(ffr && ffr.src && ffr.src.includes("/frame_player") && frameHlsLevels.length > 1){
      const isAuto = !userPickedQuality || frameCurLevel === -1;
      opts.push({ label: "Auto", active: isAuto, onPick: () => selectAutoQuality() });
      const uniq = [], seen = new Set();
      frameHlsLevels.forEach((lv, i) => {
        const ht = lv.height || 0;
        const lbl = ht ? (ht + "p") : ("L" + (i + 1));
        if(seen.has(lbl)) return;
        seen.add(lbl);
        uniq.push({ lbl, idx: i, ht });
      });
      uniq.sort((a, b) => b.ht - a.ht);
      uniq.forEach(u => {
        const act = !isAuto && frameCurLevel === u.idx;
        if(act) currentLabel = u.lbl;
        opts.push({
          label: u.lbl,
          active: act,
          onPick: () => {
            userPickedQuality = true;
            frameCurLevel = u.idx;
            try{ ffr.contentWindow.postMessage({ type: "veer_set_level", level: u.idx }, "*"); }catch(e){}
            showToast("Quality: " + u.lbl, 1000);
            renderSpeedStyleQualityBar();
          }
        });
      });
      capText = isAuto ? "Auto Frame" : currentLabel;
      return { opts, currentLabel, capText };
    }

    // Case C: Source list (Auto HLS + MP4 720p/480p/360p/240p or YouTube)
    if(Array.isArray(curSrcs) && curSrcs.length){
      const hasHls = curSrcs.findIndex(s => s.type === "hls");
      const mp4s = [];
      curSrcs.forEach((s, i) => { if(s.type === "mp4") mp4s.push({ s, i, ht: qHeightVal(s.q) }); });
      mp4s.sort((a, b) => b.ht - a.ht);

      if(hasHls >= 0){
        const act = (curSrcIdx === hasHls);
        if(act) currentLabel = "Auto";
        opts.push({
          label: "Auto",
          active: act,
          onPick: () => {
            switchSeekTime = typeof getCurrentPlayTime === "function" ? getCurrentPlayTime() : 0;
            curSrcIdx = hasHls;
            playClickTs = performance.now();
            launchPlan(hasHls, manualEngine);
          }
        });
      }
      mp4s.forEach(m => {
        const act = (curSrcIdx === m.i);
        if(act) currentLabel = m.s.q;
        opts.push({
          label: m.s.q,
          active: act,
          onPick: () => {
            switchSeekTime = typeof getCurrentPlayTime === "function" ? getCurrentPlayTime() : 0;
            curSrcIdx = m.i;
            playClickTs = performance.now();
            const mode = (manualEngine === "hlsjs") ? "native" : manualEngine;
            launchPlan(m.i, mode);
          }
        });
      });
      if(!opts.length && curSrcs[curSrcIdx]){
        currentLabel = curSrcs[curSrcIdx].q || "Auto";
        opts.push({ label: currentLabel, active: true, onPick: () => {} });
      }
      capText = currentLabel;
    }
    return { opts, currentLabel, capText };
  }

  function cleanDuplicateQbarButtons(){
    const qbar = document.getElementById("qbar");
    if(!qbar) return;
    qbar.querySelectorAll(".qbtn").forEach(btn => {
      const tx = (btn.textContent || "").trim();
      const isRes = /^\d{3,4}p$/i.test(tx);
      btn.classList.toggle("v10-dup-q", isRes);
    });
  }

  function renderSpeedStyleQualityBar(){
    ensureQualitySectionDom();
    cleanDuplicateQbarButtons();

    const rail = document.getElementById("qualQuickRail");
    const grid = document.getElementById("qualGrid");
    const valEl = document.getElementById("qualCurVal");
    const capEl = document.getElementById("qualPopCap");
    if(!rail || !grid) return;

    const { opts, currentLabel, capText } = getQualityOptionsModel();
    if(valEl) valEl.textContent = currentLabel;
    if(capEl) capEl.textContent = capText;

    rail.innerHTML = "";
    grid.innerHTML = "";
    const rFrag = document.createDocumentFragment();
    const gFrag = document.createDocumentFragment();

    opts.forEach(o => {
      const rb = document.createElement("button");
      rb.type = "button";
      rb.className = "vp-qual-chip" + (o.active ? " active" : "");
      rb.textContent = o.label;
      rb.onclick = (ev) => {
        ev.stopPropagation();
        o.onPick();
        if(!initialWindowActive) startHideCountdown(TAP_AUTOHIDE_MS);
      };
      rFrag.appendChild(rb);

      const gb = document.createElement("button");
      gb.type = "button";
      gb.className = "vp-qual-opt" + (o.active ? " active" : "");
      gb.role = "option";
      gb.textContent = o.label;
      gb.onclick = (ev) => {
        ev.stopPropagation();
        o.onPick();
        closeQualPopover();
      };
      gFrag.appendChild(gb);
    });

    rail.appendChild(rFrag);
    grid.appendChild(gFrag);

    const activeChip = rail.querySelector(".vp-qual-chip.active");
    if(activeChip && typeof activeChip.scrollIntoView === "function"){
      try{ activeChip.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }catch(e){}
    }
  }

  /* 4. HOOK INTO EXISTING PLAYER EVENTS (ADDITIVE, ZERO BREAKAGE) */
  if(typeof renderHlsLevels === "function"){
    const _oRenderHls10 = renderHlsLevels;
    window.renderHlsLevels = function(h){
      const r = _oRenderHls10.apply(this, arguments);
      if(h && !h._v10LvlSync){
        h._v10LvlSync = true;
        h.on(Hls.Events.LEVEL_SWITCHED, () => renderSpeedStyleQualityBar());
      }
      renderSpeedStyleQualityBar();
      return r;
    };
  }

  if(typeof renderQualityBar === "function"){
    const _oRenderQ10 = renderQualityBar;
    window.renderQualityBar = function(){
      const r = _oRenderQ10.apply(this, arguments);
      renderSpeedStyleQualityBar();
      return r;
    };
  }

  if(typeof playClass === "function"){
    const _oPlay10 = playClass;
    window.playClass = function(){
      frameHlsLevels = [];
      frameCurLevel = -1;
      closeQualPopover();
      initialWindowActive = true;
      const r = _oPlay10.apply(this, arguments);
      ensureQualitySectionDom();
      renderSpeedStyleQualityBar();
      window.showPlayerUi(INITIAL_OPEN_MS);
      requestAnimationFrame(updateLoaderCenter);
      setTimeout(updateLoaderCenter, 180);
      return r;
    };
  }

  if(typeof closePlayer === "function"){
    const _oClose10 = closePlayer;
    window.closePlayer = function(){
      initialWindowActive = false;
      closeQualPopover();
      clearAllUiTimers();
      return _oClose10.apply(this, arguments);
    };
  }

  // Sync Frame HLS levels + reposition loader on resize/orientation
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object") return;
    if(d.type === "veer_frame_ready" && Array.isArray(d.levels)){
      frameHlsLevels = d.levels;
      frameCurLevel = typeof d.currentLevel === "number" ? d.currentLevel : -1;
      renderSpeedStyleQualityBar();
      updateLoaderCenter();
    }else if(d.type === "veer_frame_level"){
      if(typeof d.level === "number") frameCurLevel = d.level;
      renderSpeedStyleQualityBar();
    }
  });

  window.addEventListener("resize", updateLoaderCenter, { passive: true });
  window.addEventListener("orientationchange", () => {
    setTimeout(updateLoaderCenter, 180);
    setTimeout(updateLoaderCenter, 420);
  }, { passive: true });

  // Dismiss Quality popover on outside tap or Escape
  document.addEventListener("pointerdown", (ev) => {
    if(!qualPopOpen) return;
    const qs = document.getElementById("qualSection");
    if(qs && !qs.contains(ev.target)) closeQualPopover();
  }, { passive: true });

  document.addEventListener("keydown", (ev) => {
    if(ev.key === "Escape" && qualPopOpen){
      ev.preventDefault();
      ev.stopPropagation();
      closeQualPopover();
    }
  }, true);

  function initV10(){
    ensureQualitySectionDom();
    renderSpeedStyleQualityBar();
    updateLoaderCenter();
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", initV10, { once: true });
  }else{
    initV10();
  }
})();
/* VEER_V10_UX_JS_END */
/* VEER_V13_FAST_SYNC_JS_START */
;(function(){
  if(window.__VEER_V13_FAST_SYNC) return;
  window.__VEER_V13_FAST_SYNC = true;

  const START_HIDE_MS = 1800; // Auto-hide smoothly after playback starts
  const TAP_HIDE_MS = 4000;   // Auto-hide after tapping empty space to reveal controls

  let hideT = null;
  let lastToggleAt = 0;
  let frameCurHeight = 0;
  let frameCurRate = 0;
  let ytCurQualLabel = "";
  let ytCurRate = 0;

  // Persistent cache of CORS-friendly hosts so direct HLS starts at 0ms without proxy race
  const CORS_OK_HOSTS = new Set((() => {
    try{
      const a = JSON.parse(safeGet("veer_cors_ok_v1") || "[]");
      return Array.isArray(a) ? a : [];
    }catch(e){ return []; }
  })());

  function markCorsOk(host){
    if(!host || CORS_OK_HOSTS.has(host)) return;
    CORS_OK_HOSTS.add(host);
    if(typeof clearCorsBlocked === "function") clearCorsBlocked(host);
    try{ safeSet("veer_cors_ok_v1", JSON.stringify([...CORS_OK_HOSTS].slice(-30))); }catch(e){}
  }

  function snapHeightLabel(ht){
    const h = parseInt(ht, 10) || 0;
    if(!h) return "";
    if(h >= 1000) return "1080p";
    if(h >= 680) return "720p";
    if(h >= 440) return "480p";
    if(h >= 320) return "360p";
    if(h >= 200) return "240p";
    return h + "p";
  }

  function fmtSpdLabel(r){
    const n = parseFloat(r);
    if(!isFinite(n) || n <= 0) return "1.0x";
    return (Number.isInteger(n) ? n.toFixed(1) : String(Number(n.toFixed(2)))) + "x";
  }

  const YT_Q_MAP = {
    hd2160: "2160p", hd1440: "1440p", hd1080: "1080p",
    hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p"
  };

  /* 1. LIVE PLAYING QUALITY + LIVE PLAYING SPEED SYNC */
  function detectActualPlayingQuality(){
    // A) Direct HLS.js active
    if(typeof hlsInst !== "undefined" && hlsInst && hlsInst.levels && hlsInst.levels.length){
      const idx = hlsInst.currentLevel >= 0 ? hlsInst.currentLevel : hlsInst.loadLevel;
      if(idx >= 0 && hlsInst.levels[idx] && hlsInst.levels[idx].height){
        return hlsInst.levels[idx].height + "p";
      }
    }
    // B) Frame HLS / MP4 active
    const fslot = document.getElementById("vidFrameSlot");
    if(fslot && !fslot.classList.contains("hidden")){
      if(frameCurHeight > 0) return snapHeightLabel(frameCurHeight);
    }
    // C) YouTube active
    const yslot = document.getElementById("ytSlot");
    if((yslot && !yslot.classList.contains("hidden")) || (fslot && !fslot.classList.contains("hidden") && fslot.querySelector("iframe.yt-frame"))){
      if(ytCurQualLabel) return ytCurQualLabel;
      try{
        const ytObj = window._veerActiveYtAdapter || (typeof ytPlayer !== "undefined" ? ytPlayer : null);
        if(ytObj && typeof ytObj.getPlaybackQuality === "function"){
          const q = YT_Q_MAP[ytObj.getPlaybackQuality()] || "";
          if(q) return q;
        }
      }catch(e){}
    }
    // D) Native HTML5 <video> active
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden") && v.videoHeight > 0){
      return snapHeightLabel(v.videoHeight);
    }
    if(Array.isArray(curSrcs) && curSrcs[curSrcIdx] && curSrcs[curSrcIdx].type === "mp4"){
      return curSrcs[curSrcIdx].q || "Auto";
    }
    return "Auto";
  }

  function detectActualPlayingSpeed(){
    const yslot = document.getElementById("ytSlot");
    const fslot = document.getElementById("vidFrameSlot");
    if(yslot && !yslot.classList.contains("hidden")){
      try{
        const ytObj = window._veerActiveYtAdapter || (typeof ytPlayer !== "undefined" ? ytPlayer : null);
        if(ytObj && typeof ytObj.getPlaybackRate === "function"){
          const r = ytObj.getPlaybackRate();
          if(isFinite(r) && r > 0) return r;
        }
      }catch(e){}
      if(ytCurRate > 0) return ytCurRate;
    }
    if(fslot && !fslot.classList.contains("hidden")){
      const fr = fslot.querySelector("iframe");
      if(fr && fr.src && fr.src.includes("/yt_embed") && ytCurRate > 0) return ytCurRate;
      if(fr && fr.src && fr.src.includes("/frame_player")){
        try{
          const iv = fr.contentDocument && fr.contentDocument.getElementById("v");
          if(iv && isFinite(iv.playbackRate) && iv.playbackRate > 0) return iv.playbackRate;
        }catch(e){}
        if(frameCurRate > 0) return frameCurRate;
      }
    }
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v && !v.classList.contains("hidden") && isFinite(v.playbackRate) && v.playbackRate > 0){
      return v.playbackRate;
    }
    const saved = parseFloat((document.getElementById("spdSel") && document.getElementById("spdSel").value) || safeGet("veer_spd") || "1");
    return isFinite(saved) && saved > 0 ? saved : 1.0;
  }

  function syncSpeedAndQualityDisplay(){
    // Mount #qualSection directly right of #spdTriggerBtn inside .vp-spd-bar
    const spdBar = document.querySelector("#spdSection .vp-spd-bar");
    const qualSec = document.getElementById("qualSection");
    if(spdBar && qualSec && qualSec.parentElement !== spdBar){
      spdBar.appendChild(qualSec);
    }

    // 1) Update Quality button & active highlight in Quality panel to ACTUAL playing resolution
    const actualQ = detectActualPlayingQuality();
    const qVal = document.getElementById("qualCurVal");
    if(qVal && actualQ) qVal.textContent = actualQ;

    const qCap = document.getElementById("qualPopCap");
    if(qCap){
      qCap.textContent = (!userPickedQuality && actualQ !== "Auto") ? (`Auto • ${actualQ}`) : actualQ;
    }

    const qOpts = document.querySelectorAll("#qualGrid .vp-qual-opt");
    if(qOpts.length){
      let matched = false;
      qOpts.forEach(btn => {
        const lbl = (btn.textContent || "").trim();
        const isMatch = (actualQ !== "Auto" && lbl.toLowerCase() === actualQ.toLowerCase());
        if(isMatch) matched = true;
        btn.classList.toggle("active", isMatch);
      });
      if(!matched){
        qOpts.forEach(btn => {
          const lbl = (btn.textContent || "").trim().toLowerCase();
          btn.classList.toggle("active", lbl === "auto");
        });
      }
    }

    // 2) Update Speed button & active highlight in Speed panel to ACTUAL playing speed
    const actualSpd = detectActualPlayingSpeed();
    const sVal = document.getElementById("spdCurVal");
    if(sVal && sVal.textContent !== "Frame"){
      sVal.textContent = fmtSpdLabel(actualSpd);
    }
    document.querySelectorAll("#spdGrid .vp-spd-opt").forEach(btn => {
      const r = parseFloat(btn.dataset.rate);
      const act = isFinite(r) && Math.abs(r - actualSpd) < 0.02;
      btn.classList.toggle("active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });

    // Mutual exclusion between Speed & Quality popovers
    const qTrig = document.getElementById("qualTriggerBtn");
    if(qTrig && !qTrig._v13Sync){
      qTrig._v13Sync = true;
      qTrig.addEventListener("click", () => {
        const sp = document.getElementById("spdPopover");
        const sc = document.getElementById("spdPopCloseBtn");
        if(sp && !sp.classList.contains("hidden") && sc) sc.click();
      }, true);
    }
    const sTrig = document.getElementById("spdTriggerBtn");
    if(sTrig && !sTrig._v13Sync){
      sTrig._v13Sync = true;
      sTrig.addEventListener("click", () => {
        const qp = document.getElementById("qualPopover");
        const qc = document.getElementById("qualPopCloseBtn");
        if(qp && !qp.classList.contains("hidden") && qc) qc.click();
      }, true);
    }

    if(typeof syncStageBounds === "function"){
      requestAnimationFrame(syncStageBounds);
    }
  }

  /* 2. FASTEST STARTUP ENGINE: CHUNK-0 INSTANT START + PARALLEL MANIFEST RACE + SKIP DEAD NATIVE HLS */
  // Keep chunk 0 on fastest smallest level (startLevel: 0), upgrade to Auto ABR ONLY AFTER first frame buffers!
  window.applyHlsCap = function(h){
    if(!h || !h.levels || !h.levels.length) return;
    if(!userPickedQuality){
      h.autoLevelCapping = -1; // Allow best sustainable quality once playing
    }
    if(!h._v13Bound){
      h._v13Bound = true;
      h.once(Hls.Events.FRAG_BUFFERED, () => {
        if(!userPickedQuality && hlsInst === h){
          try{ h.nextLevel = -1; }catch(e){}
        }
        syncSpeedAndQualityDisplay();
      });
      h.on(Hls.Events.LEVEL_SWITCHED, (_e, d) => {
        if(d && typeof d.level === "number" && h.levels[d.level]){
          const ht = h.levels[d.level].height || 0;
          const lbl = ht ? (ht + "p") : "";
          const stEl = document.getElementById("vstat");
          if(stEl && lbl && !stEl.textContent.includes("ERR") && !stEl.textContent.includes("BUFFER")){
            const base = stEl.textContent.replace(/\s+\d{3,4}p\b/g, "").split("•")[0].trim();
            const tail = stEl.textContent.includes("•") ? (" • " + stEl.textContent.split("•").slice(1).join("•").trim()) : "";
            stEl.textContent = `${base} ${lbl}${tail}`;
          }
        }
        syncSpeedAndQualityDisplay();
      });
      h.on(Hls.Events.FRAG_CHANGED, () => syncSpeedAndQualityDisplay());
    }
  };

  // Race direct manifest vs local /proxy manifest simultaneously when host CORS status is unknown
  function raceHlsManifest(rawUrl){
    if(!localProxyAlive || !rawUrl || !rawUrl.startsWith("http") || !rawUrl.toLowerCase().includes(".m3u8")) return Promise.resolve();
    const host = typeof getHostOf === "function" ? getHostOf(rawUrl) : "";
    if(!host || CORS_OK_HOSTS.has(host) || (typeof CORS_BLOCKED_HOSTS !== "undefined" && CORS_BLOCKED_HOSTS.has(host))){
      // Already known host -> just prime via known fast path
      const useP = !CORS_OK_HOSTS.has(host) && typeof CORS_BLOCKED_HOSTS !== "undefined" && CORS_BLOCKED_HOSTS.has(host);
      if(useP) fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(rawUrl), { mode: "cors", credentials: "omit" }).catch(() => {});
      return Promise.resolve();
    }
    const pUrl = effectiveHlsUrl(rawUrl, true);
    if(RAM_TEXT.has(rawUrl) || RAM_TEXT.has(pUrl)) return Promise.resolve();

    // Also kick off server-side chunk-0 priming immediately in parallel
    fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(rawUrl), { mode: "cors", credentials: "omit" }).catch(() => {});

    return new Promise(resolve => {
      let settled = false;
      const c1 = typeof AbortController !== "undefined" ? new AbortController() : null;
      const c2 = typeof AbortController !== "undefined" ? new AbortController() : null;
      const done = () => { if(!settled){ settled = true; clearTimeout(tm); resolve(); } };
      const tm = setTimeout(() => {
        try{ c1 && c1.abort(); }catch(e){}
        try{ c2 && c2.abort(); }catch(e){}
        done();
      }, 650);

      ramFetchText(rawUrl, c1 ? c1.signal : undefined)
        .then(txt => {
          if(txt && txt.includes("#EXTM3U")){
            markCorsOk(host);
            try{ c2 && c2.abort(); }catch(e){}
            done();
          }
        })
        .catch(() => {
          if(navigator.onLine !== false && typeof markCorsBlocked === "function") markCorsBlocked(host);
        });

      ramFetchText(pUrl, c2 ? c2.signal : undefined)
        .then(txt => {
          if(txt && txt.includes("#EXTM3U")){
            if(!CORS_OK_HOSTS.has(host) && typeof markCorsBlocked === "function") markCorsBlocked(host);
            try{ c1 && c1.abort(); }catch(e){}
            done();
          }
        })
        .catch(() => {});
    });
  }

  // Smart buildAutoPlan: skip dead NATIVE HLS on Chrome Android!
  if(typeof buildAutoPlan === "function"){
    const _oBuildPlan13 = buildAutoPlan;
    window.buildAutoPlan = function(startIdx, mode){
      const plan = _oBuildPlan13.apply(this, arguments);
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      const supportsNativeHls = !!(v && v.canPlayType && v.canPlayType("application/vnd.apple.mpegurl"));
      return plan.filter(st => {
        const s = curSrcs[st.srcIdx];
        if(st.eng === "native" && s && (s.type === "hls" || /\.m3u8(\?|$)/i.test(s.u)) && !supportsNativeHls){
          return false;
        }
        return true;
      });
    };
  }

  /* 3. UNIFIED TAP-ANYWHERE TOGGLE + CLEAN AUTO-HIDE */
  function clearV13Timers(){
    if(hideT){ clearTimeout(hideT); hideT = null; }
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function isOverlayBlockingHide(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return true;
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) return true;
    const qp = document.getElementById("qualPopover");
    if(qp && !qp.classList.contains("hidden")) return true;
    const ep = document.getElementById("engPopover");
    if(ep && !ep.classList.contains("hidden")) return true;
    return false;
  }

  function scheduleV13AutoHide(ms){
    clearV13Timers();
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex" || modal.classList.contains("ui-hidden")) return;
    if(isOverlayBlockingHide()) return;
    const wait = (typeof ms === "number" && ms >= 600 && ms <= 7000) ? ms : TAP_HIDE_MS;
    hideT = setTimeout(() => {
      hideT = null;
      if(modal.style.display !== "flex" || isOverlayBlockingHide()) return;
      modal.classList.add("ui-hidden");
      if(typeof syncStageBounds === "function") syncStageBounds();
    }, wait);
  }

  window.scheduleUiHide = function(ms){
    scheduleV13AutoHide((typeof ms === "number" && ms >= 600 && ms <= 7000) ? ms : TAP_HIDE_MS);
  };

  window.showPlayerUi = function(autoHideAfter){
    clearV13Timers();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    modal.classList.remove("ui-hidden");
    if(typeof syncStageBounds === "function"){
      syncStageBounds();
      requestAnimationFrame(syncStageBounds);
    }
    if(autoHideAfter === false) return;
    scheduleV13AutoHide((typeof autoHideAfter === "number" && autoHideAfter >= 600 && autoHideAfter <= 7000) ? autoHideAfter : TAP_HIDE_MS);
  };

  window.hidePlayerUi = function(){
    clearV13Timers();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return;
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) sp.classList.add("hidden");
    const qp = document.getElementById("qualPopover");
    if(qp && !qp.classList.contains("hidden")) qp.classList.add("hidden");
    const ep = document.getElementById("engPopover");
    if(ep && !ep.classList.contains("hidden")) ep.classList.add("hidden");
    modal.classList.add("ui-hidden");
    if(typeof syncStageBounds === "function") syncStageBounds();
  };

  window.togglePlayerUi = function(){
    const now = Date.now();
    if(now - lastToggleAt < 220) return;
    lastToggleAt = now;
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    if(modal.classList.contains("ui-hidden")){
      window.showPlayerUi(TAP_HIDE_MS);
    }else{
      window.hidePlayerUi();
    }
  };

  // Reset auto-hide timer whenever user taps inside bottom dock so controls don't vanish mid-selection
  function wireDockActivityReset(){
    const dock = document.querySelector("#playerModal .vbottom-dock");
    if(dock && !dock._v13Act){
      dock._v13Act = true;
      dock.addEventListener("click", () => {
        if(!isOverlayBlockingHide()) scheduleV13AutoHide(TAP_HIDE_MS);
      }, { passive: true });
    }
  }

  /* 4. HOOK LAUNCH, VIDEO EVENTS & MESSAGE EVENTS */
  if(typeof launchPlan === "function"){
    const _oLaunch13 = launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      const item = curSrcs[startIdx];
      const isHls = !!(item && (item.type === "hls" || /\.m3u8(\?|$)/i.test(item.u)));
      const host = isHls && typeof getHostOf === "function" ? getHostOf(item.u) : "";
      const needsRace = isHls && localProxyAlive && host && !CORS_OK_HOSTS.has(host) && !(typeof CORS_BLOCKED_HOSTS !== "undefined" && CORS_BLOCKED_HOSTS.has(host)) && !RAM_TEXT.has(item.u) && !RAM_TEXT.has(effectiveHlsUrl(item.u, true));
      if(false && needsRace && (mode === "auto" || mode === "hlsjs" || mode === "frame-first")){
        const self = this, args = arguments;
        raceHlsManifest(item.u).then(() => _oLaunch13.apply(self, args));
        return;
      }
      return _oLaunch13.apply(this, arguments);
    };
  }

  if(typeof playClass === "function"){
    const _oPlay13 = playClass;
    window.playClass = function(){
      frameCurHeight = 0;
      frameCurRate = 0;
      ytCurQualLabel = "";
      ytCurRate = 0;
      userPickedQuality = false;
      const r = _oPlay13.apply(this, arguments);
      syncSpeedAndQualityDisplay();
      window.showPlayerUi(TAP_HIDE_MS);
      return r;
    };
  }

  if(typeof renderQualityBar === "function"){
    const _oRenderQ13 = renderQualityBar;
    window.renderQualityBar = function(){
      const r = _oRenderQ13.apply(this, arguments);
      syncSpeedAndQualityDisplay();
      return r;
    };
  }

  if(typeof renderHlsLevels === "function"){
    const _oRenderH13 = renderHlsLevels;
    window.renderHlsLevels = function(){
      const r = _oRenderH13.apply(this, arguments);
      syncSpeedAndQualityDisplay();
      return r;
    };
  }

  if(typeof setSpeed === "function"){
    const _oSetSpd13 = setSpeed;
    window.setSpeed = function(){
      const r = _oSetSpd13.apply(this, arguments);
      syncSpeedAndQualityDisplay();
      return r;
    };
  }

  if(typeof closePlayer === "function"){
    const _oClose13 = closePlayer;
    window.closePlayer = function(){
      clearV13Timers();
      return _oClose13.apply(this, arguments);
    };
  }

  function bindV13Video(v){
    if(!v || v._v13Bound) return;
    v._v13Bound = true;
    const onPlayLive = () => {
      syncSpeedAndQualityDisplay();
      const m = document.getElementById("playerModal");
      if(m && m.style.display === "flex" && !m.classList.contains("ui-hidden")){
        scheduleV13AutoHide(START_HIDE_MS);
      }
    };
    v.addEventListener("loadedmetadata", syncSpeedAndQualityDisplay);
    v.addEventListener("resize", syncSpeedAndQualityDisplay);
    v.addEventListener("ratechange", syncSpeedAndQualityDisplay);
    v.addEventListener("playing", onPlayLive);
  }

  if(typeof bindCinemaVideo === "function"){
    const _oBind13 = bindCinemaVideo;
    window.bindCinemaVideo = function(v){
      const r = _oBind13.apply(this, arguments);
      bindV13Video(v);
      return r;
    };
  }

  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object") return;
    if(d.type === "veer_frame_ready"){
      if(d.height) frameCurHeight = d.height;
      if(d.actualRate) frameCurRate = d.actualRate;
      syncSpeedAndQualityDisplay();
      scheduleV13AutoHide(START_HIDE_MS);
    }else if(d.type === "veer_frame_level"){
      if(d.height) frameCurHeight = d.height;
      syncSpeedAndQualityDisplay();
    }else if(d.type === "veer_speed_ack"){
      if(d.actual) frameCurRate = d.actual;
      syncSpeedAndQualityDisplay();
    }else if(d.type === "veer_yt_frame_ready" || d.type === "veer_yt_frame_playing" || d.type === "veer_yt_frame_quality"){
      if(d.actualQuality) ytCurQualLabel = YT_Q_MAP[d.actualQuality] || d.actualQuality;
      if(d.actualRate) ytCurRate = d.actualRate;
      syncSpeedAndQualityDisplay();
      if(d.type === "veer_yt_frame_playing") scheduleV13AutoHide(START_HIDE_MS);
    }else if(d.type === "veer_yt_frame_rate"){
      if(d.actualRate) ytCurRate = d.actualRate;
      syncSpeedAndQualityDisplay();
    }
  });

  function bootV13(){
    wireDockActivityReset();
    syncSpeedAndQualityDisplay();
    setTimeout(syncSpeedAndQualityDisplay, 160);
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) bindV13Video(v);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV13, { once: true });
  }else{
    bootV13();
  }
})();
/* VEER_V13_FAST_SYNC_JS_END */
/* VEER_V14_TURBO_JS_START */
;(function(){
  if(window.__VEER_V14_TURBO) return;
  window.__VEER_V14_TURBO = true;

  let curStageLog = null;
  let fastMp4Guard = null;
  window.VEER_STAGE_PERF = window.VEER_STAGE_PERF || [];

  function clearMp4Guard(){
    if(fastMp4Guard){ clearTimeout(fastMp4Guard); fastMp4Guard = null; }
  }

  // 1) Fast stage telemetry + Smart 2.2s MP4 fallback when HLS is slow & MP4 backup exists
  const _oApplyHls14 = window.applyHlsCap;
  window.applyHlsCap = function(h){
    const r = typeof _oApplyHls14 === "function" ? _oApplyHls14.apply(this, arguments) : undefined;
    if(h && !h._v14Stats){
      h._v14Stats = true;
      const t0 = playClickTs || performance.now();
      curStageLog = {
        title: ((document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "").slice(0, 44),
        manifestMs: Math.max(1, Math.round(performance.now() - t0)),
        frag0LoadedMs: 0,
        firstFrameMs: 0,
        engine: "HLS"
      };
      clearMp4Guard();

      h.once(Hls.Events.FRAG_LOADED, () => {
        if(curStageLog) curStageLog.frag0LoadedMs = Math.max(1, Math.round(performance.now() - t0));
      });
      h.once(Hls.Events.FRAG_BUFFERED, () => {
        if(curStageLog){
          curStageLog.firstFrameMs = Math.max(1, Math.round(performance.now() - t0));
          window.VEER_STAGE_PERF.push(Object.assign({}, curStageLog));
          if(window.VEER_STAGE_PERF.length > 20) window.VEER_STAGE_PERF.shift();
        }
      });
    }
    return r;
  };

  // 2) Wrap launchPlan: trigger instant server-side /api/prime & guard slow HLS if fast MP4 backup exists
  if(typeof launchPlan === "function"){
    const _oLaunch14 = launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      clearMp4Guard();
      const item = curSrcs[startIdx];
      const isHls = !!(item && (item.type === "hls" || /\.m3u8(\?|$)/i.test(item.u)));

      if(isHls && localProxyAlive && item.u && item.u.startsWith("http")){
        // Immediately ask veersw3 to speculate variant + key + segment 0 in parallel
        fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(item.u), { mode: "cors", credentials: "omit" }).catch(() => {});
      }

      const res = _oLaunch14.apply(this, arguments);

      // If lecture has a direct MP4 backup & HLS manifest doesn't even arrive in 2.2s, switch to MP4 right away
      if(isHls && mode === "auto"){
        const mp4Idx = curSrcs.findIndex(s => s.type === "mp4");
        if(mp4Idx >= 0){
          const guardRun = streamRunId;
          fastMp4Guard = setTimeout(() => {
            fastMp4Guard = null;
            if(guardRun !== streamRunId || mediaVisualReady) return;
            const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
            const hParsed = !!(typeof hlsInst !== "undefined" && hlsInst && hlsInst.levels && hlsInst.levels.length);
            if(!hParsed && (!v || v.videoWidth === 0)){
              // HLS manifest still stuck at 2.2s -> immediately switch to direct MP4
              launchPlan(mp4Idx, "native", false);
            }
          }, 2200);
        }
      }
      return res;
    };
  }

  // 3) Warm next lecture's lightweight manifest once active lecture starts playing (zero full-video download)
  if(typeof playClass === "function"){
    const _oPlay14 = playClass;
    window.playClass = function(){
      clearMp4Guard();
      const r = _oPlay14.apply(this, arguments);
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if(!(conn && conn.saveData) && curTopicClasses.length && curLecIdx >= 0 && curLecIdx + 1 < curTopicClasses.length){
        const nxt = curTopicClasses[curLecIdx + 1];
        if(nxt && nxt[3]){
          setTimeout(() => {
            if(playerOpen && typeof warmLecture === "function") warmLecture(nxt, false);
          }, 1800);
        }
      }
      return r;
    };
  }

  if(typeof closePlayer === "function"){
    const _oClose14 = closePlayer;
    window.closePlayer = function(){
      clearMp4Guard();
      return _oClose14.apply(this, arguments);
    };
  }

  // Diagnostic helper: run veerSlowReport() in Chrome DevTools to inspect exact stage ms
  window.veerSlowReport = function(){
    const rows = (window.VEER_STAGE_PERF || []).slice(-10);
    console.table(rows);
    return rows;
  };
})();
/* VEER_V14_TURBO_JS_END */
/* VEER_V15_STAGE_SPEED_JS_START */
;(function(){
  if(window.__VEER_V15_STAGE_SPEED) return;
  window.__VEER_V15_STAGE_SPEED = true;

  let shiftRo = null;
  let cardIo = null;
  const probedHosts = new Set();

  /* 1. SMOOTH UPWARD VIDEO SHIFT WHEN CONTROLS ARE OPEN (EXACT REFERENCE ALIGNMENT) */
  function applySmartStageShift(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;

    const vv = window.visualViewport;
    const vh = Math.max(240, Math.round((vv && vv.height) ? vv.height : window.innerHeight));
    const vw = Math.max(240, Math.round((vv && vv.width) ? vv.width : window.innerWidth));
    document.documentElement.style.setProperty("--vp-h", vh + "px");

    const uiHidden = modal.classList.contains("ui-hidden");
    const isShortLandscape = (vw > vh && vh <= 540);
    const isRealDesktop = (vw >= 900 && vw > vh);

    if(uiHidden || isShortLandscape){
      modal.style.setProperty("--vstage-shift", "0px");
      modal.style.setProperty("--stage-top", "0px");
      modal.style.setProperty("--stage-bot", "0px");
      modal.style.setProperty("--stage-h", vh + "px");
      modal.style.setProperty("--vid-cx", Math.round(vw / 2) + "px");
      modal.style.setProperty("--vid-cy", Math.round(vh / 2) + "px");
      return;
    }

    const hdr = modal.querySelector(".modal-head");
    const dock = modal.querySelector(".vbottom-dock");
    const hdrH = hdr ? Math.ceil(hdr.getBoundingClientRect().height) : 54;
    const dockH = dock ? Math.ceil(dock.getBoundingClientRect().height) : 290;

    // Measure actual video box height (fallback to 16:9 width)
    let vidH = Math.round(vw * 9 / 16);
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    const yfr = document.querySelector("#ytSlot iframe, #vidFrameSlot iframe.yt-frame");
    const activeEl = (v && !v.classList.contains("hidden")) ? v : ((yfr && yfr.offsetParent !== null) ? yfr : null);
    if(activeEl){
      const r = activeEl.getBoundingClientRect();
      if(r.height > 80 && r.height < vh * 0.85) vidH = Math.round(r.height);
    }

    let shiftY = 0;
    let targetCenterY = Math.round(vh / 2);

    if(isRealDesktop){
      // Desktop landscape: lift cleanly above floating theater dock
      shiftY = -Math.round((dockH + 14 - hdrH) * 0.48);
      targetCenterY = Math.round((vh / 2) + shiftY);
    }else{
      // Mobile Portrait / Tablet Portrait: lift video upward with clean breathing room below header & above dock
      const availH = Math.max(150, vh - hdrH - dockH);
      const freeSpace = Math.max(0, availH - vidH);
      const topGap = Math.max(12, Math.min(44, Math.round(freeSpace * 0.28)));
      targetCenterY = Math.round(hdrH + topGap + (vidH / 2));
      // Never clip under top header
      const minCenterY = Math.round(hdrH + 8 + (vidH / 2));
      if(targetCenterY < minCenterY) targetCenterY = minCenterY;
      shiftY = Math.round(targetCenterY - (vh / 2));
    }

    modal.style.setProperty("--vstage-shift", shiftY + "px");
    modal.style.setProperty("--stage-top", hdrH + "px");
    modal.style.setProperty("--stage-bot", dockH + "px");
    modal.style.setProperty("--stage-h", Math.max(160, vh - hdrH - dockH) + "px");
    modal.style.setProperty("--vid-cx", Math.round(vw / 2) + "px");
    modal.style.setProperty("--vid-cy", targetCenterY + "px");
  }

  // Export globally so all showPlayerUi / hidePlayerUi / togglePlayerUi hooks trigger smooth upward shift!
  window.syncStageBounds = applySmartStageShift;

  /* 2. ZERO-WAIT SUB-SECOND VIDEO STARTUP ENGINE */
  function bgProbeDirectCors(rawUrl){
    if(!rawUrl || !rawUrl.startsWith("http")) return;
    const host = typeof getHostOf === "function" ? getHostOf(rawUrl) : "";
    if(!host || probedHosts.has(host)) return;
    probedHosts.add(host);
    // Test direct CORS silently in background for future lectures (never delays current click!)
    fetch(rawUrl, { method: "HEAD", mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" })
      .then(r => {
        if(r.ok && typeof clearCorsBlocked === "function"){
          clearCorsBlocked(host);
          try{
            const arr = JSON.parse(safeGet("veer_cors_ok_v1") || "[]");
            if(Array.isArray(arr) && !arr.includes(host)){
              arr.push(host);
              safeSet("veer_cors_ok_v1", JSON.stringify(arr.slice(-30)));
            }
          }catch(e){}
        }
      })
      .catch(() => {
        if(navigator.onLine !== false && typeof markCorsBlocked === "function") markCorsBlocked(host);
      });
  }

  // Skip cold CORS failures on localhost: if host isn't confirmed CORS-OK yet, start immediately via veersw3 RAM proxy!
  if(typeof buildAutoPlan === "function"){
    const _oBuild15 = buildAutoPlan;
    window.buildAutoPlan = function(startIdx, mode){
      const plan = _oBuild15.apply(this, arguments);
      if(!localProxyAlive || mode === "frame") return plan;
      let okList = [];
      try{ okList = JSON.parse(safeGet("veer_cors_ok_v1") || "[]"); }catch(e){}
      const okSet = new Set(Array.isArray(okList) ? okList : []);

      // If first step is direct HLS on an unverified host, promote proxy HLS first (0ms local hit + keep-alive pool!)
      if(plan.length >= 2 && plan[0].eng === "hlsjs" && !plan[0].useProxy && plan[1].eng === "hlsjs" && plan[1].useProxy){
        const s = curSrcs[plan[0].srcIdx];
        const host = s && typeof getHostOf === "function" ? getHostOf(s.u) : "";
        if(host && !okSet.has(host)){
          const pStep = plan.splice(1, 1)[0];
          plan.unshift(pStep);
          setTimeout(() => bgProbeDirectCors(s.u), 1200);
        }
      }
      return plan;
    };
  }

  // Instant pointerdown deep-prime on ANY lecture card / PLAY button (~180-250ms head-start before click!)
  document.addEventListener("pointerdown", (ev) => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if(conn && conn.saveData) return;
    const card = ev.target && ev.target.closest ? ev.target.closest(".lec, .card, [data-lec-idx]") : null;
    if(!card || !Array.isArray(curTopicClasses) || !curTopicClasses.length) return;
    const allCards = Array.from(card.parentElement ? card.parentElement.children : []);
    const idx = allCards.indexOf(card);
    if(idx >= 0 && idx < curTopicClasses.length){
      const c = curTopicClasses[idx];
      if(c && c[3] && typeof warmLecture === "function"){
        const u = normUrl(c[3]);
        if(u && u.toLowerCase().includes(".m3u8") && localProxyAlive){
          fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(u), { mode: "cors", credentials: "omit" }).catch(() => {});
        }
        warmLecture(c, true);
      }
    }
  }, { passive: true });

  // Viewport IntersectionObserver: gently pre-warm manifest-only for visible cards as user scrolls a topic
  function observeVisibleLectures(){
    if(typeof IntersectionObserver === "undefined") return;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if(conn && conn.saveData) return;
    if(!cardIo){
      cardIo = new IntersectionObserver((entries) => {
        let warmed = 0;
        for(const en of entries){
          if(!en.isIntersecting || warmed >= 3) continue;
          const el = en.target;
          cardIo.unobserve(el);
          if(!Array.isArray(curTopicClasses) || !curTopicClasses.length) continue;
          const parent = el.parentElement;
          const idx = parent ? Array.prototype.indexOf.call(parent.children, el) : -1;
          const c = (idx >= 0 && idx < curTopicClasses.length) ? curTopicClasses[idx] : null;
          if(c && c[3] && typeof warmLecture === "function"){
            warmed++;
            warmLecture(c, false);
          }
        }
      }, { rootMargin: "160px 0px" });
    }
    document.querySelectorAll(".lec:not([data-v15-io])").forEach(el => {
      el.setAttribute("data-v15-io", "1");
      cardIo.observe(el);
    });
  }

  // Clear stuck "BUFFERING..." status immediately once playback frames advance
  function bindBufferClear(v){
    if(!v || v._v15Buf) return;
    v._v15Buf = true;
    const clearBufStat = () => {
      const st = document.getElementById("vstat");
      if(st && st.textContent === "BUFFERING..."){
        const q = (document.getElementById("qualCurVal") && document.getElementById("qualCurVal").textContent) || "";
        st.textContent = (typeof hlsInst !== "undefined" && hlsInst) ? (`HLS ${q}`).trim() : (`PLAYING ${q}`).trim();
        st.style.color = "#4ade80";
      }
      applySmartStageShift();
    };
    v.addEventListener("playing", clearBufStat);
    v.addEventListener("loadedmetadata", applySmartStageShift);
    v.addEventListener("resize", applySmartStageShift);
  }

  if(typeof bindCinemaVideo === "function"){
    const _oBind15 = bindCinemaVideo;
    window.bindCinemaVideo = function(v){
      const r = _oBind15.apply(this, arguments);
      bindBufferClear(v);
      return r;
    };
  }

  if(typeof playClass === "function"){
    const _oPlay15 = playClass;
    window.playClass = function(){
      const r = _oPlay15.apply(this, arguments);
      applySmartStageShift();
      requestAnimationFrame(applySmartStageShift);
      setTimeout(applySmartStageShift, 140);
      return r;
    };
  }

  function bootV15(){
    const modal = document.getElementById("playerModal");
    const dock = modal && modal.querySelector(".vbottom-dock");
    const hdr = modal && modal.querySelector(".modal-head");
    if(typeof ResizeObserver !== "undefined" && !shiftRo){
      shiftRo = new ResizeObserver(() => applySmartStageShift());
      if(dock) shiftRo.observe(dock);
      if(hdr) shiftRo.observe(hdr);
    }
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) bindBufferClear(v);
    observeVisibleLectures();
    const appEl = document.getElementById("app") || document.getElementById("main") || document.body;
    if(appEl && typeof MutationObserver !== "undefined"){
      let ioT = null;
      new MutationObserver(() => {
        if(ioT) return;
        ioT = setTimeout(() => { ioT = null; observeVisibleLectures(); }, 220);
      }).observe(appEl, { childList: true, subtree: true });
    }
    window.addEventListener("resize", applySmartStageShift, { passive: true });
    window.addEventListener("orientationchange", () => {
      applySmartStageShift();
      setTimeout(applySmartStageShift, 220);
    }, { passive: true });
    if(window.visualViewport){
      window.visualViewport.addEventListener("resize", applySmartStageShift, { passive: true });
    }
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV15, { once: true });
  }else{
    bootV15();
  }
})();
/* VEER_V15_STAGE_SPEED_JS_END */
/* VEER_V16_TAPZONES_JS_START */
;(function(){
  if(window.__VEER_V16_TAPZONES) return;
  window.__VEER_V16_TAPZONES = true;

  let zTop = null, zBot = null, zLeft = null, zRight = null;
  let syncT1 = null, syncT2 = null;

  function ensureTapZones(){
    const modal = document.getElementById("playerModal");
    if(!modal) return false;
    if(zTop && zTop.isConnected) return true;

    const makeZone = (id) => {
      let el = document.getElementById(id);
      if(!el){
        el = document.createElement("div");
        el.id = id;
        el.className = "veer-tap-zone hidden";
        el.setAttribute("aria-label", "Toggle player controls");
        modal.appendChild(el);
      }
      if(!el._v16Bound){
        el._v16Bound = true;
        let sx = 0, sy = 0, st = 0;
        el.addEventListener("pointerdown", (ev) => {
          sx = ev.clientX;
          sy = ev.clientY;
          st = Date.now();
          ev.stopPropagation();
        }, { passive: true });

        el.addEventListener("pointerup", (ev) => {
          const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
          const dt = Date.now() - st;
          if(dist < 14 && dt < 550){
            ev.preventDefault();
            ev.stopPropagation();
            if(typeof window.togglePlayerUi === "function"){
              window.togglePlayerUi();
            }
          }
        });

        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
        });
      }
      return el;
    };

    zTop = makeZone("veerTapTop");
    zBot = makeZone("veerTapBot");
    zLeft = makeZone("veerTapLeft");
    zRight = makeZone("veerTapRight");
    return true;
  }

  function getPaintedVideoRect(modalRect){
    const mw = modalRect.width, mh = modalRect.height;
    let elemRect = null;
    let ar = 16 / 9;

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    const yfr = document.querySelector("#ytSlot iframe");
    const ffr = document.querySelector("#vidFrameSlot iframe");

    if(v && !v.classList.contains("hidden")){
      const r = v.getBoundingClientRect();
      if(r.width > 40 && r.height > 40){
        elemRect = r;
        if(v.videoWidth > 0 && v.videoHeight > 0){
          const cand = v.videoWidth / v.videoHeight;
          if(cand >= 0.4 && cand <= 2.6) ar = cand;
        }
      }
    }else if(yfr && yfr.offsetParent !== null){
      const r = yfr.getBoundingClientRect();
      if(r.width > 40 && r.height > 40) elemRect = r;
    }else if(ffr && ffr.offsetParent !== null){
      // For same-origin /frame_player iframe, read inner <video> rect directly when accessible
      try{
        const iv = ffr.contentDocument && ffr.contentDocument.getElementById("v");
        if(iv){
          const ir = iv.getBoundingClientRect();
          const fr = ffr.getBoundingClientRect();
          if(ir.width > 40 && ir.height > 40){
            elemRect = {
              left: fr.left + ir.left,
              top: fr.top + ir.top,
              right: fr.left + ir.right,
              bottom: fr.top + ir.bottom,
              width: ir.width,
              height: ir.height
            };
            if(iv.videoWidth > 0 && iv.videoHeight > 0){
              const cand = iv.videoWidth / iv.videoHeight;
              if(cand >= 0.4 && cand <= 2.6) ar = cand;
            }
          }
        }
      }catch(e){}
      if(!elemRect){
        const r = ffr.getBoundingClientRect();
        if(r.width > 40 && r.height > 40) elemRect = r;
      }
    }

    if(!elemRect){
      // Fallback: centered 16:9 area inside #vstage
      const st = document.getElementById("vstage");
      const r = st ? st.getBoundingClientRect() : modalRect;
      elemRect = r;
    }

    // Compute exact painted content box inside elemRect (accounts for object-fit:contain letterboxing)
    const ew = elemRect.width, eh = elemRect.height;
    let pw = ew, ph = eh;
    if(ew / eh > ar){
      ph = eh;
      pw = eh * ar;
    }else{
      pw = ew;
      ph = ew / ar;
    }

    const left = (elemRect.left - modalRect.left) + (ew - pw) / 2;
    const top = (elemRect.top - modalRect.top) + (eh - ph) / 2;
    return {
      left: Math.max(0, Math.round(left)),
      top: Math.max(0, Math.round(top)),
      right: Math.min(mw, Math.round(left + pw)),
      bottom: Math.min(mh, Math.round(top + ph))
    };
  }

  function syncTapZones(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex"){
      if(zTop){
        zTop.classList.add("hidden");
        zBot.classList.add("hidden");
        zLeft.classList.add("hidden");
        zRight.classList.add("hidden");
      }
      return;
    }
    if(!ensureTapZones()) return;

    const mr = modal.getBoundingClientRect();
    if(mr.width < 100 || mr.height < 100) return;

    const vr = getPaintedVideoRect(mr);
    // Keep a tiny safe margin around video & seekbar so tapping seekbar never hits the bottom zone
    const safeTop = Math.max(0, vr.top - 4);
    const safeBot = Math.min(mr.height, vr.bottom + 10);
    const safeLeft = Math.max(0, vr.left - 4);
    const safeRight = Math.min(mr.width, vr.right + 4);
    const midH = Math.max(0, safeBot - safeTop);

    // 1) Top empty black area
    if(safeTop > 6){
      zTop.style.top = "0px";
      zTop.style.left = "0px";
      zTop.style.width = "100%";
      zTop.style.height = safeTop + "px";
      zTop.classList.remove("hidden");
    }else{
      zTop.classList.add("hidden");
    }

    // 2) Bottom empty black area
    const botH = Math.max(0, Math.round(mr.height - safeBot));
    if(botH > 6){
      zBot.style.top = safeBot + "px";
      zBot.style.left = "0px";
      zBot.style.width = "100%";
      zBot.style.height = botH + "px";
      zBot.classList.remove("hidden");
    }else{
      zBot.classList.add("hidden");
    }

    // 3) Left empty black area (landscape / desktop pillarboxes)
    if(safeLeft > 6 && midH > 10){
      zLeft.style.top = safeTop + "px";
      zLeft.style.left = "0px";
      zLeft.style.width = safeLeft + "px";
      zLeft.style.height = midH + "px";
      zLeft.classList.remove("hidden");
    }else{
      zLeft.classList.add("hidden");
    }

    // 4) Right empty black area (landscape / desktop pillarboxes)
    const rightW = Math.max(0, Math.round(mr.width - safeRight));
    if(rightW > 6 && midH > 10){
      zRight.style.top = safeTop + "px";
      zRight.style.left = safeRight + "px";
      zRight.style.width = rightW + "px";
      zRight.style.height = midH + "px";
      zRight.classList.remove("hidden");
    }else{
      zRight.classList.add("hidden");
    }
  }

  function scheduleTapZoneSync(){
    syncTapZones();
    if(syncT1) clearTimeout(syncT1);
    if(syncT2) clearTimeout(syncT2);
    syncT1 = setTimeout(syncTapZones, 140);
    syncT2 = setTimeout(syncTapZones, 290); // right after 240ms stage shift animation finishes
  }

  window.syncVeerTapZones = scheduleTapZoneSync;

  // Hook into stage & UI visibility transitions cleanly
  if(typeof window.syncStageBounds === "function"){
    const _oSync16 = window.syncStageBounds;
    window.syncStageBounds = function(){
      const r = _oSync16.apply(this, arguments);
      scheduleTapZoneSync();
      return r;
    };
  }
  if(typeof window.playClass === "function"){
    const _oPlay16 = window.playClass;
    window.playClass = function(){
      const r = _oPlay16.apply(this, arguments);
      scheduleTapZoneSync();
      return r;
    };
  }
  if(typeof window.closePlayer === "function"){
    const _oClose16 = window.closePlayer;
    window.closePlayer = function(){
      const r = _oClose16.apply(this, arguments);
      syncTapZones();
      return r;
    };
  }

  function bindV16Video(v){
    if(!v || v._v16TapSync) return;
    v._v16TapSync = true;
    v.addEventListener("loadedmetadata", scheduleTapZoneSync);
    v.addEventListener("resize", scheduleTapZoneSync);
    v.addEventListener("playing", scheduleTapZoneSync);
  }
  if(typeof bindCinemaVideo === "function"){
    const _oBind16 = bindCinemaVideo;
    window.bindCinemaVideo = function(v){
      const r = _oBind16.apply(this, arguments);
      bindV16Video(v);
      return r;
    };
  }

  window.addEventListener("resize", scheduleTapZoneSync, { passive: true });
  window.addEventListener("orientationchange", scheduleTapZoneSync, { passive: true });
  document.addEventListener("fullscreenchange", scheduleTapZoneSync);
  if(window.visualViewport){
    window.visualViewport.addEventListener("resize", scheduleTapZoneSync, { passive: true });
  }
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(d && typeof d === "object" && (d.type === "veer_frame_ready" || d.type === "veer_yt_frame_ready")){
      scheduleTapZoneSync();
    }
  });

  function bootV16(){
    ensureTapZones();
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) bindV16Video(v);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV16, { once: true });
  }else{
    bootV16();
  }
})();
/* VEER_V16_TAPZONES_JS_END */
/* VEER_V17_FRAME_FIRST_JS_START */
;(function(){
  if(window.__VEER_V17_FRAME_FIRST) return;
  window.__VEER_V17_FRAME_FIRST = true;

  // Track if user explicitly clicked another engine (Auto / Native / HLS) during current session
  window._veerExplicitEngine = "";

  if(typeof pickEngine === "function"){
    const _oPick17 = pickEngine;
    window.pickEngine = function(eng){
      window._veerExplicitEngine = eng || "";
      return _oPick17.apply(this, arguments);
    };
  }

  // Ensure every new lecture opens in FRAME first (unless user explicitly switched engine manually),
  // and immediately falls back to AUTO / other engines if FRAME fails or is incompatible.
  if(typeof playClass === "function"){
    const _oPlay17 = playClass;
    window.playClass = function(){
      // Reset manualEngine to default so new videos always try FRAME first
      if(!window._veerExplicitEngine || window._veerExplicitEngine === "frame"){
        manualEngine = "auto";
      }
      return _oPlay17.apply(this, arguments);
    };
  }
})();
/* VEER_V17_FRAME_FIRST_JS_END */
/* VEER_V19_NOWHITE_JS_START */
;(function(){
  if(window.__VEER_V19_NOWHITE) return;
  window.__VEER_V19_NOWHITE = true;

  let resumeTimers = [];
  let lastResumeRun = 0;

  function clearResumeTimers(){
    while(resumeTimers.length) clearTimeout(resumeTimers.pop());
  }

  function saveExactViewState(){
    try{
      const modal = document.getElementById("playerModal");
      const isModalOpen = !!(modal && modal.style.display === "flex");
      const st = {
        hash: location.hash || "#",
        scrollY: Math.round(window.scrollY || document.documentElement.scrollTop || 0),
        modalOpen: isModalOpen,
        ts: Date.now()
      };
      sessionStorage.setItem("veer_last_view_v19", JSON.stringify(st));
    }catch(e){}
  }

  function forceCompositorSurfaceRepaint(passTag){
    if(document.hidden) return;
    try{
      document.documentElement.style.backgroundColor = "#060913";
      document.body.style.backgroundColor = "#060913";

      const modal = document.getElementById("playerModal");
      const isModalOpen = !!(modal && modal.style.display === "flex");

      // 1) Keep scroll lock strictly synced with actual modal state
      if(!isModalOpen){
        document.documentElement.classList.remove("veer-player-lock");
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.documentElement.style.touchAction = "";
        document.body.style.touchAction = "";
      }

      // 2) Guard against transient 0px viewport height right as Android Activity resumes
      const vv = window.visualViewport;
      const vh = Math.round((vv && vv.height) ? vv.height : window.innerHeight);
      if(vh > 200){
        document.documentElement.style.setProperty("--vp-h", vh + "px");
      }

      // 3) Synchronous Blink/Viz surface invalidation (NO iframe reload, NO video reset!)
      const target = isModalOpen ? modal : (document.getElementById("app") || document.getElementById("main") || document.body);
      if(target){
        target.classList.add("veer-repaint-kick");
        const prevPad = target.style.paddingBottom;
        target.style.paddingBottom = "0.02px";
        void target.offsetHeight;
        target.style.paddingBottom = prevPad;
        requestAnimationFrame(() => {
          target.classList.remove("veer-repaint-kick");
        });
      }

      if(isModalOpen){
        // Re-bind Android hardware SurfaceTexture for native/HLS <video> without losing playback position
        const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
        if(v && !v.classList.contains("hidden") && passTag === "immediate"){
          v.style.visibility = "hidden";
          void v.offsetWidth;
          v.style.visibility = "visible";
        }
        // Re-bind inner <video> inside /frame_player iframe if active
        const fr = document.querySelector("#vidFrameSlot iframe");
        if(fr && fr.contentWindow){
          try{ fr.contentWindow.postMessage({ type: "veer_frame_repaint" }, "*"); }catch(e){}
        }
        if(typeof window.syncStageBounds === "function") window.syncStageBounds();
        if(typeof window.syncVeerTapZones === "function") window.syncVeerTapZones();
      }else{
        // If Android discarded page content while in background, restore exact saved hash & scroll
        const mainEl = document.getElementById("app") || document.getElementById("main");
        if(mainEl && mainEl.innerHTML.trim().length < 40){
          if(typeof handleRoute === "function") handleRoute();
          else if(typeof renderRoute === "function") renderRoute();
        }
      }
    }catch(e){}
  }

  function scheduleResumeHeal(){
    if(document.hidden) return;
    const now = Date.now();
    if(now - lastResumeRun < 120) return;
    lastResumeRun = now;
    clearResumeTimers();

    // Multi-pass heal: immediate + right after MIUI/Android Activity transition settles
    forceCompositorSurfaceRepaint("immediate");
    resumeTimers.push(setTimeout(() => forceCompositorSurfaceRepaint("settle1"), 120));
    resumeTimers.push(setTimeout(() => forceCompositorSurfaceRepaint("settle2"), 360));
    resumeTimers.push(setTimeout(() => forceCompositorSurfaceRepaint("settle3"), 700));
  }

  document.addEventListener("visibilitychange", () => {
    if(document.hidden){
      clearResumeTimers();
      saveExactViewState();
    }else{
      scheduleResumeHeal();
    }
  }, { passive: true });

  window.addEventListener("pagehide", saveExactViewState, { passive: true });
  window.addEventListener("pageshow", () => { scheduleResumeHeal(); }, { passive: true });
  window.addEventListener("focus", () => { scheduleResumeHeal(); }, { passive: true });
  document.addEventListener("resume", () => { scheduleResumeHeal(); }, { passive: true });

  if(window.visualViewport){
    window.visualViewport.addEventListener("resize", () => {
      if(!document.hidden){
        const vv = window.visualViewport;
        if(vv && vv.height > 200){
          document.documentElement.style.setProperty("--vp-h", Math.round(vv.height) + "px");
        }
      }
    }, { passive: true });
  }
})();
/* VEER_V19_NOWHITE_JS_END */
/* VEER_V20_INSTANT_FRAME_JS_START */
;(function(){
  if(window.__VEER_V20_INSTANT_FRAME) return;
  window.__VEER_V20_INSTANT_FRAME = true;

  function qPrefRank(label){
    const m = String(label || "").match(/(\d{3,4})\s*p?/i);
    const h = m ? parseInt(m[1], 10) : 0;
    if(h === 720) return 1;
    if(h === 480) return 2;
    if(h === 360) return 3;
    if(h === 240) return 4;
    if(h > 720) return 5;
    if(h > 0) return 6;
    return 7;
  }

  function findBestMp4Index(){
    if(!Array.isArray(curSrcs) || !curSrcs.length) return -1;
    let bestIdx = -1, bestRank = 99;
    for(let i = 0; i < curSrcs.length; i++){
      const s = curSrcs[i];
      if(s && s.type === "mp4"){
        const r = qPrefRank(s.q);
        if(r < bestRank){ bestRank = r; bestIdx = i; }
      }
    }
    return bestIdx;
  }

  // 1) Make AUTO FRAME / FRAME the #1 step in Auto & Frame plans (no 20s wasted waterfall!)
  if(typeof window.buildAutoPlan === "function"){
    const _oBuild20 = window.buildAutoPlan;
    window.buildAutoPlan = function(startIdx, mode){
      const primary = curSrcs[startIdx];
      if(!primary || primary.type === "yt" || primary.ytId){
        return _oBuild20.apply(this, arguments);
      }

      // Honor explicit manual Native or HLS engine selection
      if(mode === "native" || mode === "hlsjs"){
        return _oBuild20.apply(this, arguments);
      }

      const plan = [];
      const isM3u8 = (s) => !!(s && (s.type === "hls" || /\.m3u8(\?|$)/i.test(s.u)));
      const pushU = (srcIdx, eng, extra) => {
        const s = curSrcs[srcIdx];
        if(!s) return;
        if(eng === "frame" && isM3u8(s)) return;
        const tag = extra && extra.useProxy ? "P" : "D";
        if(!plan.some(p => p.srcIdx === srcIdx && p.eng === eng && ((p.useProxy ? "P" : "D") === tag))){
          plan.push(Object.assign({ srcIdx, eng }, extra || {}));
        }
      };

      const mp4s = [];
      curSrcs.forEach((s, i) => { if(s.type === "mp4") mp4s.push(i); });
      mp4s.sort((a, b) => qPrefRank(curSrcs[a].q) - qPrefRank(curSrcs[b].q));
      const hlsIdx = curSrcs.findIndex(s => isM3u8(s));

      const pushFastHls = (idx) => {
        if(idx < 0 || !curSrcs[idx]) return;
        let okList = [];
        try{ okList = JSON.parse(safeGet("veer_cors_ok_v1") || "[]"); }catch(e){}
        const host = typeof getHostOf === "function" ? getHostOf(curSrcs[idx].u) : "";
        const isConfirmedOk = Array.isArray(okList) && host && okList.includes(host);
        if(localProxyAlive && !isConfirmedOk){
          pushU(idx, "hlsjs", { useProxy: true });
          pushU(idx, "hlsjs", { useProxy: false });
        }else{
          pushU(idx, "hlsjs", { useProxy: false });
          if(localProxyAlive) pushU(idx, "hlsjs", { useProxy: true });
        }
      };

      // Primary is MP4 -> Direct FRAME at 0ms FIRST, then Native MP4, then HLS fallback
      if(primary.type === "mp4"){
        pushU(startIdx, "frame", { isAuto: mode !== "frame" });
        pushU(startIdx, "native");
        const altMp4 = mp4s.find(i => i !== startIdx);
        if(altMp4 !== undefined) pushU(altMp4, "frame", { isAuto: true });
        if(hlsIdx >= 0){
          if(localProxyAlive) pushU(hlsIdx, "frame-hls", { isAuto: true });
          pushFastHls(hlsIdx);
        }
        return plan;
      }

      // Primary is HLS (e.g. HLS-only lecture or manual Auto HLS tap):
      // Frame HLS first -> Fast HLS.js -> MP4 Direct Frame fallback
      if(localProxyAlive) pushU(startIdx, "frame-hls", { isAuto: mode !== "frame" });
      pushFastHls(startIdx);
      if(mp4s.length){
        pushU(mp4s[0], "frame", { isAuto: true });
        pushU(mp4s[0], "native");
      }
      return plan;
    };
  }

  // 2) On default open ("frame-first") or manual "frame" on MP4: launch Direct FRAME immediately at 0ms!
  if(typeof window.launchPlan === "function"){
    const _oLaunch20 = window.launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      const item = curSrcs[startIdx];
      if(!item || item.type === "yt" || item.ytId){
        return _oLaunch20.apply(this, arguments);
      }

      if(mode === "frame-first"){
        const bestMp4 = findBestMp4Index();
        if(bestMp4 >= 0){
          // Start best MP4 directly in AUTO FRAME at 0ms (no 5s HLS stall!)
          return _oLaunch20.call(this, bestMp4, "auto", skipInitialQbar);
        }
        // HLS-only lecture -> run full /frame_player Frame HLS first, fallback to HLS.js
        return _oLaunch20.call(this, startIdx, "frame-first", skipInitialQbar);
      }

      if(mode === "frame" && item.type === "mp4"){
        return _oLaunch20.call(this, startIdx, "auto", skipInitialQbar);
      }

      return _oLaunch20.apply(this, arguments);
    };
  }

  // 3) Sync active engine button, stage shift, and tap zones cleanly for Direct FRAME
  if(typeof window.runNextStep === "function"){
    const _oRun20 = window.runNextStep;
    window.runNextStep = function(myRun, deferUi){
      const nextStep = (Array.isArray(stepPlan) && stepPos < stepPlan.length) ? stepPlan[stepPos] : null;
      const r = _oRun20.apply(this, arguments);
      if(nextStep){
        if(nextStep.eng === "frame" || nextStep.eng === "frame-hls"){
          if(typeof markEngineBtn === "function") markEngineBtn("frame");
          setTimeout(() => {
            if(typeof window.syncStageBounds === "function") window.syncStageBounds();
            if(typeof window.syncVeerTapZones === "function") window.syncVeerTapZones();
          }, 120);
        }else if(nextStep.eng === "hlsjs"){
          if(typeof markEngineBtn === "function") markEngineBtn(manualEngine === "hlsjs" ? "hlsjs" : "auto");
        }else if(nextStep.eng === "native"){
          if(typeof markEngineBtn === "function") markEngineBtn(manualEngine === "native" ? "native" : "auto");
        }
      }
      return r;
    };
  }
})();
/* VEER_V20_INSTANT_FRAME_JS_END */
/* VEER_V21_TOPSTAGE_PDF_JS_START */
;(function(){
  if(window.__VEER_V21_TOPSTAGE_PDF) return;
  window.__VEER_V21_TOPSTAGE_PDF = true;

  const USER_OPEN_HIDE_MS = 6000;
  let v21HideTimer = null;
  let lastTapToggleTs = 0;
  let lastClickedCardEl = null;

  function isTopModeViewport(){
    if(document.fullscreenElement) return false;
    const vv = window.visualViewport;
    const vh = Math.round((vv && vv.height) ? vv.height : window.innerHeight);
    const vw = Math.round((vv && vv.width) ? vv.width : window.innerWidth);
    if(vw > vh && vh <= 540) return false;
    return true;
  }

  /* 0. CAPTURE EXACT LECTURE CARD ON CLICK (CLASS-NAME AGNOSTIC) */
  function findCardAncestor(el){
    if(!el || !el.closest) return null;
    if(el.closest("#playerModal, #veerMiniPip")) return null;
    let cur = el;
    let fallback = null;
    for(let step = 0; step < 12 && cur && cur !== document.body; step++){
      const tx = cur.textContent || "";
      const hasPlay = /\bplay\b|▶|►/i.test(tx);
      const hasPdfHints = /class\s*notes|\bpdf\b|\bnotes\b|\bsheet\b/i.test(tx);
      if(hasPlay && hasPdfHints && tx.length < 1800) return cur;
      if(!fallback && hasPlay && tx.length > 15 && tx.length < 1200) fallback = cur;
      cur = cur.parentElement;
    }
    return fallback;
  }

  document.addEventListener("pointerdown", (ev) => {
    const card = findCardAncestor(ev.target);
    if(card) lastClickedCardEl = card;
  }, true);
  document.addEventListener("click", (ev) => {
    const card = findCardAncestor(ev.target);
    if(card) lastClickedCardEl = card;
  }, true);

  /* 1. ENSURE BELOW-VIDEO INFO + PDFs PANEL DOM & EMPTY-SPACE TAP HANDLER */
  function ensureInfoPanelDom(){
    const modal = document.getElementById("playerModal");
    if(!modal) return null;
    let panel = document.getElementById("veerLecInfoPanel");
    if(panel) return panel;

    panel = document.createElement("div");
    panel.id = "veerLecInfoPanel";
    panel.innerHTML = `
      <div class="vli-card" id="vliMetaCard">
        <div class="vli-kicker" id="vliKicker">VEER FREE BATCH</div>
        <h4 class="vli-title" id="vliTitle">Loading lecture...</h4>
        <div class="vli-meta" id="vliMeta"></div>
      </div>
      <div class="vli-card vli-pdf-card" id="vliPdfCard">
        <div class="vli-pdf-head">
          <div class="vli-pdf-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </div>
          <div class="vli-pdf-htxt">
            <div class="vli-pdf-htitle">CLASS NOTES &amp; STUDY PDFS</div>
            <div class="vli-pdf-hsub" id="vliPdfCount">Checking documents...</div>
          </div>
        </div>
        <div class="vli-pdf-list" id="vliPdfList"></div>
      </div>
      <div class="vli-empty-spacer" aria-label="Tap empty space for player controls"></div>
    `;
    modal.appendChild(panel);

    let sx = 0, sy = 0, st = 0;
    panel.addEventListener("pointerdown", (ev) => {
      sx = ev.clientX;
      sy = ev.clientY;
      st = Date.now();
    }, { passive: true });

    panel.addEventListener("pointerup", (ev) => {
      if(ev.target && ev.target.closest && ev.target.closest("button, a, .vli-pdf-btn")) return;
      const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
      const dt = Date.now() - st;
      if(dist < 14 && dt < 550){
        ev.stopPropagation();
        toggleDockStrictly();
      }
    });

    panel.addEventListener("click", (ev) => {
      if(ev.target && ev.target.closest && ev.target.closest("button, a, .vli-pdf-btn")) return;
      ev.stopPropagation();
    });

    return panel;
  }

  /* 2. UNIVERSAL SAME-CLASS PDF EXTRACTOR (CARD MIRROR + TUPLE SCAN) */
  function expandUrl(raw){
    if(raw == null) return "";
    const s = String(raw).trim();
    if(!s || s.length < 4) return "";
    let out = s;
    if(typeof normUrl === "function"){
      try{
        const n = normUrl(s);
        if(n) out = String(n).trim();
      }catch(e){}
    }
    if(out.startsWith("//")) out = "https:" + out;
    return out;
  }

  function isVideoOrImgUrl(u){
    const low = String(u || "").toLowerCase();
    if(/\.m3u8(\?|$|#)|\.mp4(\?|$|#)|\.webm(\?|$|#)|\.mkv(\?|$|#)|\.ts(\?|$|#)|youtu\.be\/|youtube\.com\/|vimeo\.com\//i.test(low)) return true;
    if(/\.(jpg|jpeg|png|webp|gif|svg|ico)(\?|$|#)/i.test(low)) return true;
    if(/phototourl\.com|\/thumb|thumbnail/i.test(low) && !/\.pdf(\?|$|#)/i.test(low)) return true;
    return false;
  }

  function isDocUrl(u){
    const s = String(u || "").trim();
    if(!s || s.length < 8 || isVideoOrImgUrl(s)) return false;
    if(/^(https?:\/\/|\/proxy\b|\/pdf\b|blob:|data:application\/pdf)/i.test(s)) return true;
    if(/\.pdf(\?|$|#)/i.test(s)) return true;
    return false;
  }

  function nicePdfTitle(name, url, idx){
    let lbl = String(name || "").replace(/\s+/g, " ").trim();
    if(lbl && !/^https?:\/\//i.test(lbl) && !/^[~^$]\d+\//.test(lbl) && !/^\d{3,4}p$/i.test(lbl)){
      return lbl;
    }
    if(url){
      try{
        const uObj = new URL(url, location.origin);
        const seg = decodeURIComponent((uObj.pathname.split("/").pop() || "").trim());
        const cleaned = seg.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
        if(cleaned && cleaned.length >= 2 && !/^(download|file|view|proxy|pdf)$/i.test(cleaned)){
          return cleaned;
        }
      }catch(e){}
    }
    return "PDF " + (idx + 1);
  }

  function findMatchingCardInDom(title){
    const needle = String(title || "").replace(/\s+/g, " ").trim().slice(0, 28).toLowerCase();
    if(lastClickedCardEl && lastClickedCardEl.isConnected && !lastClickedCardEl.closest("#playerModal")){
      const ctxt = (lastClickedCardEl.textContent || "").replace(/\s+/g, " ").toLowerCase();
      if(!needle || ctxt.includes(needle)) return lastClickedCardEl;
    }
    if(!needle) return null;

    // Scan visible DOM outside #playerModal to find the smallest card containing this lecture title + controls
    const root = document.getElementById("app") || document.getElementById("main") || document.body;
    const allEls = root.querySelectorAll("div, article, li, section");
    let best = null;
    let bestLen = Infinity;
    for(let i = 0; i < allEls.length; i++){
      const el = allEls[i];
      if(el.closest("#playerModal, #veerMiniPip")) continue;
      const tx = (el.textContent || "").replace(/\s+/g, " ");
      if(tx.length < needle.length || tx.length > 1800) continue;
      if(!tx.toLowerCase().includes(needle)) continue;
      const hasAction = !!el.querySelector("button, a, [onclick], [data-pdf], [data-url]");
      if(!hasAction) continue;
      const hasPdfHint = /class\s*notes|\bpdf\b|\bnotes\b|\bsheet\b/i.test(tx);
      const scoreLen = tx.length - (hasPdfHint ? 400 : 0);
      if(scoreLen < bestLen){
        bestLen = scoreLen;
        best = el;
      }
    }
    return best;
  }

  function extractPdfsFromCardDom(cardEl, seenUrls){
    const res = [];
    if(!cardEl) return res;
    const controls = cardEl.querySelectorAll("button, a, [onclick], [data-pdf], [data-url], [role='button']");
    const cardHasNotesLabel = /class\s*notes/i.test(cardEl.textContent || "");

    controls.forEach(el => {
      const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
      if(!tx || /^(play|►|▶|watch|video|live|close|back|open)$/i.test(tx)) return;
      if(/^\s*[▶►]\s*play\s*$/i.test(tx)) return;

      const onclk = String(el.getAttribute("onclick") || "");
      const href = String(el.getAttribute("href") || "");
      const dPdf = String(el.getAttribute("data-pdf") || el.getAttribute("data-url") || el.getAttribute("data-u") || "");
      const cls = String(el.className || "");

      const isPdfControl =
        /\b(pdf|note|notes|sheet|doc|slide|dpp|handwritten|class\s*notes|solution|ppt)\b/i.test(tx) ||
        /pdf|note|sheet|doc/i.test(cls) ||
        /openpdf|pdf/i.test(onclk) ||
        !!dPdf ||
        (cardHasNotesLabel && (el.tagName === "A" || el.tagName === "BUTTON") && !/play/i.test(tx));

      if(!isPdfControl) return;

      let rawLink = dPdf || (href && href !== "#" && !href.startsWith("javascript:") ? href : "");
      if(!rawLink && onclk){
        const um = onclk.match(/['"]((?:https?:\/\/|\/proxy|\/pdf)[^'"]+)['"]/i);
        if(um) rawLink = um[1];
      }
      const expanded = rawLink ? expandUrl(rawLink) : "";
      if(expanded && isVideoOrImgUrl(expanded)) return;
      if(expanded && seenUrls.has(expanded)) return;
      if(expanded) seenUrls.add(expanded);

      res.push({
        title: nicePdfTitle(tx, expanded, res.length),
        url: isDocUrl(expanded) ? expanded : "",
        origBtn: el
      });
    });
    return res;
  }

  function extractPdfsFromLecture(c, title, listRef, idxInList){
    const out = [];
    const seenUrls = new Set();

    const pushUrl = (name, rawU) => {
      const u = expandUrl(rawU);
      if(!isDocUrl(u) || seenUrls.has(u)) return;
      seenUrls.add(u);
      out.push({ title: nicePdfTitle(name, u, out.length), url: u, origBtn: null });
    };

    const walkNode = (node, depth, hintName) => {
      if(node == null || depth > 4) return;
      if(typeof node === "string"){
        pushUrl(hintName, node);
        return;
      }
      if(Array.isArray(node)){
        if(node.length === 2 && typeof node[0] === "string" && typeof node[1] === "string"){
          const u1 = expandUrl(node[1]);
          const u0 = expandUrl(node[0]);
          if(isDocUrl(u1)){ pushUrl(node[0], node[1]); return; }
          if(isDocUrl(u0)){ pushUrl(node[1], node[0]); return; }
        }
        for(let i = 0; i < node.length; i++){
          walkNode(node[i], depth + 1, "");
        }
        return;
      }
      if(typeof node === "object"){
        if(typeof node.q === "string" && /^\d{3,4}p$/i.test(node.q)) return;
        const uKey = node.pdf_url || node.pdfUrl || node.pdf || node.url || node.link || node.file || node.href || node.u || node.l || node.p || "";
        const tKey = node.title || node.name || node.label || node.t || node.n || hintName || "";
        if(typeof uKey === "string" && uKey){
          pushUrl(tKey, uKey);
        }
        for(const k of Object.keys(node)){
          const lk = k.toLowerCase();
          if(lk === "hls" || lk === "mp4" || lk === "video" || lk === "videos" || lk === "qualities" || lk === "thumb" || lk === "thumbnail" || lk === "image" || lk === "img") continue;
          const v = node[k];
          if(v && (typeof v === "object" || (typeof v === "string" && v !== uKey))){
            walkNode(v, depth + 1, tKey);
          }
        }
      }
    };

    // 1) Mirror exact CLASS NOTES / PDF buttons from the lecture's own card in DOM first!
    const cardEl = findMatchingCardInDom(title);
    if(cardEl){
      const domPdfs = extractPdfsFromCardDom(cardEl, seenUrls);
      domPdfs.forEach(item => out.push(item));
    }

    // 2) Scan lecture tuple/object + curTopicClasses[curLecIdx] for any additional PDF URLs
    const sources = [];
    if(c) sources.push(c);
    if(Array.isArray(listRef) && typeof idxInList === "number" && listRef[idxInList] && listRef[idxInList] !== c){
      sources.push(listRef[idxInList]);
    }
    if(typeof curTopicClasses !== "undefined" && Array.isArray(curTopicClasses) && typeof curLecIdx === "number" && curTopicClasses[curLecIdx]){
      const cc = curTopicClasses[curLecIdx];
      if(!sources.includes(cc)) sources.push(cc);
    }

    sources.forEach(lecObj => {
      if(Array.isArray(lecObj)){
        for(let i = 1; i < lecObj.length; i++){
          walkNode(lecObj[i], 0, "");
        }
      }else if(lecObj && typeof lecObj === "object"){
        walkNode(lecObj, 0, "");
      }
    });

    return out;
  }

  function liftAnyOpenedPdfModal(){
    // Ensure any built-in PDF viewer modal opened while #playerModal is active appears on top (zIndex > 9999)
    document.querySelectorAll("div, section, dialog").forEach(el => {
      if(el.id === "playerModal" || el.id === "veerMiniPip" || el.closest("#playerModal")) return;
      const cs = getComputedStyle(el);
      if(cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") return;
      const r = el.getBoundingClientRect();
      if(r.width < 200 || r.height < 200) return;
      const z = parseInt(cs.zIndex, 10) || 0;
      if(z < 10150){
        el.style.zIndex = "10200";
      }
    });
  }

  function openLecturePdfSmart(entry){
    if(!entry) return;
    if(entry.origBtn && typeof entry.origBtn.click === "function"){
      try{
        entry.origBtn.click();
        setTimeout(liftAnyOpenedPdfModal, 35);
        setTimeout(liftAnyOpenedPdfModal, 180);
        return;
      }catch(e){}
    }
    const url = entry.url || "";
    const title = entry.title || "Class Notes";
    if(!url) return;

    if(typeof window.openPdf === "function"){
      try{
        const fnSrc = Function.prototype.toString.call(window.openPdf);
        const m = fnSrc.match(/\(([^)]*)\)/);
        const firstParam = m ? (m[1].split(",")[0] || "").trim().toLowerCase() : "";
        if(firstParam && /^(title|name|t|lbl|label)$/.test(firstParam)){
          window.openPdf(title, url);
        }else{
          window.openPdf(url, title);
        }
        setTimeout(liftAnyOpenedPdfModal, 35);
        setTimeout(liftAnyOpenedPdfModal, 180);
        return;
      }catch(e){}
    }
    window.open(url, "_blank", "noopener");
  }

  function populateLectureInfoPanel(c, listRef, idxInList){
    const panel = ensureInfoPanelDom();
    if(!panel) return;

    const lecObj = c || (Array.isArray(listRef) && idxInList >= 0 ? listRef[idxInList] : null)
                     || (typeof curTopicClasses !== "undefined" && Array.isArray(curTopicClasses) && typeof curLecIdx === "number" ? curTopicClasses[curLecIdx] : null);
    const title = String(
      (Array.isArray(lecObj) ? lecObj[0] : (lecObj && (lecObj.title || lecObj.name))) ||
      (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) ||
      "Lecture"
    ).trim();

    const batchName = (typeof curBatch !== "undefined" && curBatch && (curBatch.title || curBatch.name))
      ? String(curBatch.title || curBatch.name).trim()
      : "VEER FREE BATCH";
    let topicOrSubj = "";
    if(typeof curTopic !== "undefined" && curTopic){
      topicOrSubj = typeof curTopic === "string" ? curTopic : (curTopic.title || curTopic.name || "");
    }else if(typeof curSubj !== "undefined" && curSubj){
      topicOrSubj = typeof curSubj === "string" ? curSubj : (curSubj.title || curSubj.name || "");
    }

    // Properly separate Subject/Topic (c[1]) from Teacher (c[2] or title "by ...")
    let teacher = "";
    if(Array.isArray(lecObj)){
      const c1 = (typeof lecObj[1] === "string") ? lecObj[1].trim() : "";
      const c2 = (typeof lecObj[2] === "string") ? lecObj[2].trim() : "";
      if(!topicOrSubj && c1 && !isDocUrl(expandUrl(c1)) && !isVideoOrImgUrl(expandUrl(c1)) && c1.length < 60){
        topicOrSubj = c1;
      }
      if(c2 && !isDocUrl(expandUrl(c2)) && !isVideoOrImgUrl(expandUrl(c2)) && c2.length < 60 && c2.toLowerCase() !== c1.toLowerCase() && c2.toLowerCase() !== topicOrSubj.toLowerCase()){
        teacher = c2;
      }
    }
    if(!teacher){
      const bm = title.match(/\bby\s+([^|•\-(\[]+)/i);
      if(bm) teacher = bm[1].trim();
    }

    const kickerEl = document.getElementById("vliKicker");
    const titleEl = document.getElementById("vliTitle");
    const metaEl = document.getElementById("vliMeta");

    if(kickerEl){
      kickerEl.textContent = topicOrSubj ? `${batchName} • ${topicOrSubj}` : batchName;
    }
    if(titleEl){
      titleEl.textContent = title;
    }
    if(metaEl){
      metaEl.innerHTML = "";
      const total = Array.isArray(listRef) ? listRef.length : (Array.isArray(curTopicClasses) ? curTopicClasses.length : 0);
      const pos = (typeof idxInList === "number" && idxInList >= 0) ? idxInList : (typeof curLecIdx === "number" ? curLecIdx : -1);
      if(total > 0 && pos >= 0){
        const s1 = document.createElement("span");
        s1.textContent = `Lecture #${pos + 1} of ${total}`;
        metaEl.appendChild(s1);
      }
      if(teacher){
        if(metaEl.childNodes.length){
          const dot = document.createElement("span");
          dot.textContent = "•";
          metaEl.appendChild(dot);
        }
        const s2 = document.createElement("span");
        s2.className = "vli-meta-teacher";
        s2.textContent = /^by\b/i.test(teacher) ? teacher : ("By " + teacher);
        metaEl.appendChild(s2);
      }
    }

    const pdfs = extractPdfsFromLecture(lecObj, title, listRef, idxInList);
    const cntEl = document.getElementById("vliPdfCount");
    const listEl = document.getElementById("vliPdfList");
    if(cntEl){
      cntEl.textContent = pdfs.length
        ? `${pdfs.length} Document${pdfs.length > 1 ? "s" : ""} available for this lecture`
        : "No PDF document attached for this lecture";
    }
    if(listEl){
      listEl.innerHTML = "";
      if(!pdfs.length){
        const em = document.createElement("div");
        em.className = "vli-pdf-empty";
        em.textContent = "Is lecture ke saath koi PDF notes link nahi hai.";
        listEl.appendChild(em);
      }else{
        const frag = document.createDocumentFragment();
        pdfs.forEach((p, i) => {
          const row = document.createElement("div");
          row.className = "vli-pdf-row";

          const num = document.createElement("span");
          num.className = "vli-pdf-num";
          num.textContent = String(i + 1);

          const nm = document.createElement("span");
          nm.className = "vli-pdf-name";
          nm.textContent = p.title;

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "vli-pdf-btn";
          btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><span>OPEN PDF</span>`;
          btn.onclick = (ev) => {
            ev.stopPropagation();
            openLecturePdfSmart(p);
          };

          row.appendChild(num);
          row.appendChild(nm);
          row.appendChild(btn);
          frag.appendChild(row);
        });
        listEl.appendChild(frag);
      }
    }
    panel.scrollTop = 0;
  }

  /* 3. FIXED-TOP STAGE BOUNDS */
  const _prevSyncStage21 = window.syncStageBounds;
  function syncTopFixedStage(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;

    const topMode = isTopModeViewport();
    modal.classList.toggle("v21-top-mode", topMode);

    if(!topMode){
      if(typeof _prevSyncStage21 === "function") _prevSyncStage21();
      return;
    }

    const vv = window.visualViewport;
    const vh = Math.max(240, Math.round((vv && vv.height) ? vv.height : window.innerHeight));
    const vw = Math.max(240, Math.round((vv && vv.width) ? vv.width : window.innerWidth));
    document.documentElement.style.setProperty("--vp-h", vh + "px");

    const hdr = modal.querySelector(".modal-head");
    const hdrH = hdr ? Math.max(46, Math.ceil(hdr.getBoundingClientRect().height)) : 54;

    const isWideDesktop = (vw >= 900 && vw > vh);
    const maxStageH = isWideDesktop ? Math.round(vh * 0.56) : Math.round(vh * 0.44);
    const ideal16x9 = Math.round(((vw - 20) * 9) / 16) + 12;
    const stageH = Math.max(185, Math.min(ideal16x9, maxStageH));

    modal.style.setProperty("--v21-hdr-h", hdrH + "px");
    modal.style.setProperty("--v21-stage-h", stageH + "px");
    modal.style.setProperty("--stage-top", hdrH + "px");
    modal.style.setProperty("--stage-h", stageH + "px");
    modal.style.setProperty("--vstage-shift", "0px");
    modal.style.setProperty("--vid-cx", Math.round(vw / 2) + "px");
    modal.style.setProperty("--vid-cy", Math.round(hdrH + stageH / 2) + "px");
  }
  window.syncStageBounds = syncTopFixedStage;

  /* 4. STRICT HIDE-BY-DEFAULT CONTROLS + EMPTY-SPACE TAP ONLY */
  function clearV21Timer(){
    if(v21HideTimer){ clearTimeout(v21HideTimer); v21HideTimer = null; }
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function isPopOrErrOpen(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return true;
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) return true;
    const qp = document.getElementById("qualPopover");
    if(qp && !qp.classList.contains("hidden")) return true;
    const ep = document.getElementById("engPopover");
    if(ep && !ep.classList.contains("hidden")) return true;
    return false;
  }

  function closeAllMenus(){
    const sp = document.getElementById("spdPopover");
    if(sp && !sp.classList.contains("hidden")) sp.classList.add("hidden");
    const qp = document.getElementById("qualPopover");
    if(qp && !qp.classList.contains("hidden")) qp.classList.add("hidden");
    const ep = document.getElementById("engPopover");
    if(ep && !ep.classList.contains("hidden")) ep.classList.add("hidden");
  }

  function hideDockNow(){
    clearV21Timer();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")) return;
    closeAllMenus();
    modal.classList.add("ui-hidden");
    syncTopFixedStage();
  }

  function showDockByUserTap(){
    clearV21Timer();
    const modal = document.getElementById("playerModal");
    if(!modal) return;
    modal.classList.remove("ui-hidden");
    syncTopFixedStage();
    v21HideTimer = setTimeout(() => {
      v21HideTimer = null;
      if(modal.style.display !== "flex" || isPopOrErrOpen()) return;
      modal.classList.add("ui-hidden");
    }, USER_OPEN_HIDE_MS);
  }

  function toggleDockStrictly(){
    const now = Date.now();
    if(now - lastTapToggleTs < 200) return;
    lastTapToggleTs = now;
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    if(modal.classList.contains("ui-hidden")){
      showDockByUserTap();
    }else{
      hideDockNow();
    }
  }

  window.togglePlayerUi = toggleDockStrictly;
  window.hidePlayerUi = hideDockNow;
  window.scheduleUiHide = function(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.classList.contains("ui-hidden")) return;
    clearV21Timer();
    v21HideTimer = setTimeout(() => {
      v21HideTimer = null;
      if(modal.style.display !== "flex" || isPopOrErrOpen()) return;
      modal.classList.add("ui-hidden");
    }, USER_OPEN_HIDE_MS);
  };
  window.showPlayerUi = function(){
    const f = document.getElementById("vidFail");
    if(f && !f.classList.contains("hidden")){
      clearV21Timer();
      const modal = document.getElementById("playerModal");
      if(modal) modal.classList.remove("ui-hidden");
      syncTopFixedStage();
    }
  };

  function wireDockKeepAlive(){
    const dock = document.querySelector("#playerModal .vbottom-dock");
    if(dock && !dock._v21Keep){
      dock._v21Keep = true;
      dock.addEventListener("pointerdown", () => { clearV21Timer(); }, { passive: true });
      dock.addEventListener("click", () => {
        const modal = document.getElementById("playerModal");
        if(modal && !modal.classList.contains("ui-hidden") && !isPopOrErrOpen()){
          clearV21Timer();
          v21HideTimer = setTimeout(() => {
            v21HideTimer = null;
            if(modal.style.display !== "flex" || isPopOrErrOpen()) return;
            modal.classList.add("ui-hidden");
          }, USER_OPEN_HIDE_MS);
        }
      }, { passive: true });
    }
  }

  if(typeof window.playClass === "function"){
    const _oPlay21 = window.playClass;
    window.playClass = function(c, listRef, idxInList){
      const r = _oPlay21.apply(this, arguments);
      ensureInfoPanelDom();
      populateLectureInfoPanel(c, listRef, idxInList);
      hideDockNow();
      requestAnimationFrame(syncTopFixedStage);
      setTimeout(syncTopFixedStage, 140);
      return r;
    };
  }

  if(typeof window.closePlayer === "function"){
    const _oClose21 = window.closePlayer;
    window.closePlayer = function(){
      clearV21Timer();
      const modal = document.getElementById("playerModal");
      if(modal) modal.classList.remove("v21-top-mode");
      return _oClose21.apply(this, arguments);
    };
  }

  window.addEventListener("resize", syncTopFixedStage, { passive: true });
  window.addEventListener("orientationchange", () => {
    syncTopFixedStage();
    setTimeout(syncTopFixedStage, 200);
  }, { passive: true });
  document.addEventListener("fullscreenchange", () => {
    syncTopFixedStage();
    setTimeout(syncTopFixedStage, 180);
  });

  function bootV21(){
    ensureInfoPanelDom();
    wireDockKeepAlive();
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV21, { once: true });
  }else{
    bootV21();
  }
})();
/* VEER_V21_TOPSTAGE_PDF_JS_END */
/* VEER_V22_ENGBAR_JS_START */
;(function(){
  if(window.__VEER_V22_ENGBAR) return;
  window.__VEER_V22_ENGBAR = true;

  const ENG_ITEMS = [
    { key: "auto",   btnId: "eng-auto",   label: "Auto" },
    { key: "frame",  btnId: "eng-frame",  label: "Frame" },
    { key: "native", btnId: "eng-native", label: "Native" },
    { key: "hlsjs",  btnId: "eng-hlsjs",  label: "HLS" }
  ];

  let engPopOpen = false;

  function ensureEngineSelectorDom(){
    const spdBar = document.querySelector("#spdSection .vp-spd-bar");
    if(!spdBar) return;

    let sec = document.getElementById("engSection");
    if(!sec){
      sec = document.createElement("div");
      sec.id = "engSection";
      sec.className = "vp-sec-engbar";
      sec.setAttribute("role", "group");
      sec.setAttribute("aria-label", "Playback engine controls");
      sec.innerHTML = `
        <div class="vp-eng-bar-wrap">
          <button type="button" id="engTriggerBtn" class="vp-eng-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="engPopover">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span class="vp-spd-lbl">Mode</span>
            <span id="engCurVal" class="vp-spd-val">Frame</span>
            <svg class="vp-spd-chev" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
        </div>
        <div id="engPopover" class="vp-eng-pop hidden" role="dialog" aria-label="Select playback mode">
          <div class="vp-spd-pop-head">
            <div class="vp-spd-pop-title">
              <span>Player Mode</span>
              <span id="engPopCap" class="vp-spd-cap">Frame</span>
            </div>
            <div class="vp-spd-pop-actions">
              <button type="button" class="vp-spd-reset" id="engResetBtn">Auto</button>
              <button type="button" class="vp-spd-close" id="engPopCloseBtn" aria-label="Close mode panel">✕</button>
            </div>
          </div>
          <div id="engGrid" class="vp-eng-grid" role="listbox" aria-label="Player mode options"></div>
        </div>
      `;

      const trig = sec.querySelector("#engTriggerBtn");
      const rst = sec.querySelector("#engResetBtn");
      const cls = sec.querySelector("#engPopCloseBtn");
      const pop = sec.querySelector("#engPopover");

      if(trig) trig.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if(engPopOpen) closeEngPopover();
        else openEngPopover();
      });
      if(rst) rst.addEventListener("click", (ev) => {
        ev.stopPropagation();
        triggerEnginePick("auto");
        closeEngPopover();
      });
      if(cls) cls.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeEngPopover();
      });
      if(pop) pop.addEventListener("click", (ev) => ev.stopPropagation());
    }

    // Mount strictly BETWEEN Speed (#spdTriggerBtn) and Quality (#qualSection)
    const qualSec = document.getElementById("qualSection");
    if(qualSec && qualSec.parentElement === spdBar){
      if(sec.parentElement !== spdBar || sec.nextElementSibling !== qualSec){
        spdBar.insertBefore(sec, qualSec);
      }
    }else if(sec.parentElement !== spdBar){
      spdBar.appendChild(sec);
    }

    // Cleanly collapse the old 4-button wrapper if it doesn't hold Smooth/Status
    const oldAuto = document.getElementById("eng-auto");
    if(oldAuto && oldAuto.parentElement){
      const p = oldAuto.parentElement;
      if(!p.querySelector("#abBtn") && !p.querySelector("#vstat")){
        p.classList.add("v22-old-eng-wrap");
      }
      const row = p.closest(".vp-eng-row");
      if(row) row.classList.add("v22-compact-stat");
    }

    // Wire mutual exclusion with Speed & Quality triggers
    const sTrig = document.getElementById("spdTriggerBtn");
    if(sTrig && !sTrig._v22Sync){
      sTrig._v22Sync = true;
      sTrig.addEventListener("click", () => { if(engPopOpen) closeEngPopover(); }, true);
    }
    const qTrig = document.getElementById("qualTriggerBtn");
    if(qTrig && !qTrig._v22Sync){
      qTrig._v22Sync = true;
      qTrig.addEventListener("click", () => { if(engPopOpen) closeEngPopover(); }, true);
    }
  }

  function detectActiveEngineKey(){
    for(const it of ENG_ITEMS){
      const b = document.getElementById(it.btnId);
      if(b && b.classList.contains("on")) return it.key;
    }
    if(typeof manualEngine === "string" && ENG_ITEMS.some(x => x.key === manualEngine)){
      return manualEngine;
    }
    return "frame";
  }

  function syncEngineSelectorUi(forcedKey){
    ensureEngineSelectorDom();
    const activeKey = (forcedKey && ENG_ITEMS.some(x => x.key === forcedKey))
      ? forcedKey
      : detectActiveEngineKey();
    const activeObj = ENG_ITEMS.find(x => x.key === activeKey) || ENG_ITEMS[1];

    const valEl = document.getElementById("engCurVal");
    const capEl = document.getElementById("engPopCap");
    const grid = document.getElementById("engGrid");

    if(valEl) valEl.textContent = activeObj.label;
    if(capEl) capEl.textContent = activeObj.label;

    if(grid){
      grid.innerHTML = "";
      const frag = document.createDocumentFragment();
      ENG_ITEMS.forEach(it => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "vp-eng-opt" + (it.key === activeObj.key ? " active" : "");
        b.setAttribute("role", "option");
        b.setAttribute("aria-selected", it.key === activeObj.key ? "true" : "false");
        b.textContent = it.label;
        b.onclick = (ev) => {
          ev.stopPropagation();
          triggerEnginePick(it.key);
          closeEngPopover();
        };
        frag.appendChild(b);
      });
      grid.appendChild(frag);
    }
  }

  function triggerEnginePick(key){
    const obj = ENG_ITEMS.find(x => x.key === key);
    if(!obj) return;
    const origBtn = document.getElementById(obj.btnId);
    if(origBtn && typeof origBtn.click === "function"){
      origBtn.click();
    }else if(typeof window.pickEngine === "function"){
      window.pickEngine(key);
    }
    syncEngineSelectorUi(key);
  }

  function openEngPopover(){
    ensureEngineSelectorDom();
    // Close Speed & Quality popovers first
    const sp = document.getElementById("spdPopover");
    const sc = document.getElementById("spdPopCloseBtn");
    if(sp && !sp.classList.contains("hidden")){
      if(sc) sc.click();
      else sp.classList.add("hidden");
    }
    const qp = document.getElementById("qualPopover");
    const qc = document.getElementById("qualPopCloseBtn");
    if(qp && !qp.classList.contains("hidden")){
      if(qc) qc.click();
      else qp.classList.add("hidden");
    }

    syncEngineSelectorUi();
    const pop = document.getElementById("engPopover");
    const trig = document.getElementById("engTriggerBtn");
    if(!pop) return;
    pop.classList.remove("hidden");
    engPopOpen = true;
    if(trig) trig.setAttribute("aria-expanded", "true");
    if(typeof selectOpen !== "undefined") selectOpen = true;
    if(typeof clearUiTimer === "function") clearUiTimer();
  }

  function closeEngPopover(){
    const pop = document.getElementById("engPopover");
    const trig = document.getElementById("engTriggerBtn");
    if(pop) pop.classList.add("hidden");
    engPopOpen = false;
    if(trig) trig.setAttribute("aria-expanded", "false");
    if(typeof selectOpen !== "undefined") selectOpen = false;
    if(typeof playerOpen !== "undefined" && playerOpen && typeof window.scheduleUiHide === "function"){
      window.scheduleUiHide();
    }
  }

  // Hook markEngineBtn, pickEngine, playClass, renderQualityBar, hidePlayerUi so Mode button always stays live & centered
  if(typeof window.markEngineBtn === "function"){
    const _oMark22 = window.markEngineBtn;
    window.markEngineBtn = function(eng){
      const r = _oMark22.apply(this, arguments);
      syncEngineSelectorUi(eng);
      return r;
    };
  }
  if(typeof window.pickEngine === "function"){
    const _oPick22 = window.pickEngine;
    window.pickEngine = function(eng){
      const r = _oPick22.apply(this, arguments);
      syncEngineSelectorUi(eng);
      return r;
    };
  }
  if(typeof window.playClass === "function"){
    const _oPlay22 = window.playClass;
    window.playClass = function(){
      closeEngPopover();
      const r = _oPlay22.apply(this, arguments);
      syncEngineSelectorUi();
      return r;
    };
  }
  if(typeof window.renderQualityBar === "function"){
    const _oRenderQ22 = window.renderQualityBar;
    window.renderQualityBar = function(){
      const r = _oRenderQ22.apply(this, arguments);
      ensureEngineSelectorDom();
      return r;
    };
  }
  if(typeof window.hidePlayerUi === "function"){
    const _oHide22 = window.hidePlayerUi;
    window.hidePlayerUi = function(){
      closeEngPopover();
      return _oHide22.apply(this, arguments);
    };
  }
  if(typeof window.closePlayer === "function"){
    const _oClose22 = window.closePlayer;
    window.closePlayer = function(){
      closeEngPopover();
      return _oClose22.apply(this, arguments);
    };
  }

  // Dismiss on outside tap or Escape
  document.addEventListener("pointerdown", (ev) => {
    if(!engPopOpen) return;
    const es = document.getElementById("engSection");
    if(es && !es.contains(ev.target)) closeEngPopover();
  }, { passive: true });

  document.addEventListener("keydown", (ev) => {
    if(ev.key === "Escape" && engPopOpen){
      ev.preventDefault();
      ev.stopPropagation();
      closeEngPopover();
    }
  }, true);

  function bootV22(){
    syncEngineSelectorUi();
    setTimeout(syncEngineSelectorUi, 160);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV22, { once: true });
  }else{
    bootV22();
  }
})();
/* VEER_V22_ENGBAR_JS_END */
/* VEER_V25_TWOROW_JS_START */
;(function(){
  if(window.__VEER_V25_TWOROW) return;
  window.__VEER_V25_TWOROW = true;

  function buildDedicatedSecondRow(){
    const dock = document.querySelector("#playerModal .vbottom-dock");
    const abBtn = document.getElementById("abBtn");
    const vstat = document.getElementById("vstat");
    if(!dock || !abBtn) return;

    let fullBtn = null, pipBtn = null;
    const btns = dock.querySelectorAll("button");
    for(let i = 0; i < btns.length; i++){
      const b = btns[i];
      if(b === abBtn) continue;
      const id = (b.id || "").toLowerCase();
      const tx = (b.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if(!fullBtn && (id === "fsbtn" || id === "fullbtn" || tx === "full" || tx.endsWith(" full"))){
        fullBtn = b;
      }else if(!pipBtn && (id === "pipbtn" || tx === "pip" || tx.endsWith(" pip"))){
        pipBtn = b;
      }
      if(fullBtn && pipBtn) break;
    }

    if(!fullBtn || !pipBtn) return;
    const topSec = fullBtn.closest(".vp-sec");
    if(!topSec) return;

    const oldSec = (vstat && vstat.closest(".vp-sec") !== topSec)
      ? vstat.closest(".vp-sec")
      : (abBtn.closest(".vp-sec") !== topSec ? abBtn.closest(".vp-sec") : null);

    // Clean any old V23/V24 classes from Row 1 container so Prev/-10s/+10s/Next/Refresh breathe freely
    topSec.querySelectorAll(".v24-action-row, .v23-fs-smooth-pip").forEach(el => {
      el.classList.remove("v24-action-row", "v23-fs-smooth-pip");
    });

    // Create dedicated Row 2 right at the bottom of the top section (just below Prev/-10s/+10s/Next/Refresh)
    let subRow = document.getElementById("v25SubActionRow");
    if(!subRow){
      subRow = document.createElement("div");
      subRow.id = "v25SubActionRow";
    }
    if(subRow.parentElement !== topSec || topSec.lastElementChild !== subRow){
      topSec.appendChild(subRow);
    }

    // Place the 4 items cleanly inside Row 2: [Full] [PiP] [Smooth] [FRAME/Status]
    if(fullBtn.parentElement !== subRow) subRow.appendChild(fullBtn);
    if(pipBtn.parentElement !== subRow) subRow.appendChild(pipBtn);
    if(abBtn.parentElement !== subRow) subRow.appendChild(abBtn);
    if(vstat && vstat.parentElement !== subRow) subRow.appendChild(vstat);

    // Collapse the old empty lower section
    if(oldSec && oldSec !== topSec && oldSec.id !== "spdSection" && !oldSec.querySelector("#qbar")){
      const visibleLeftovers = Array.from(oldSec.querySelectorAll("button, a, select, input")).filter(el => {
        if(el.id === "eng-auto" || el.id === "eng-frame" || el.id === "eng-native" || el.id === "eng-hlsjs") return false;
        return getComputedStyle(el).display !== "none";
      });
      if(!visibleLeftovers.length){
        oldSec.classList.add("v25-empty-sec");
      }
    }

    if(typeof window.syncStageBounds === "function"){
      requestAnimationFrame(window.syncStageBounds);
    }
  }

  if(typeof window.playClass === "function"){
    const _oPlay25 = window.playClass;
    window.playClass = function(){
      const r = _oPlay25.apply(this, arguments);
      buildDedicatedSecondRow();
      return r;
    };
  }
  if(typeof window.renderQualityBar === "function"){
    const _oRenderQ25 = window.renderQualityBar;
    window.renderQualityBar = function(){
      const r = _oRenderQ25.apply(this, arguments);
      buildDedicatedSecondRow();
      return r;
    };
  }
  if(typeof window.markEngineBtn === "function"){
    const _oMark25 = window.markEngineBtn;
    window.markEngineBtn = function(){
      const r = _oMark25.apply(this, arguments);
      buildDedicatedSecondRow();
      return r;
    };
  }

  function bootV25(){
    buildDedicatedSecondRow();
    setTimeout(buildDedicatedSecondRow, 160);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV25, { once: true });
  }else{
    bootV25();
  }
})();
/* VEER_V25_TWOROW_JS_END */
/* VEER_V26_MASTER_JS_START */
;(function(){
  if(window.__VEER_V26_MASTER) return;
  window.__VEER_V26_MASTER = true;

  let lastAutoLecturesSig = "";
  let lecTabObsTimer = null;
  let dockRo = null;
  let lastAutoChromeRunId = -1;
  let lastMp4ProxyTryRunId = -1;
  let lastWatchBlobUrl = "";
  const preconnectedOrigins = new Set();

  /* 1. OPEN EVERY BATCH DIRECTLY ON "LECTURES" TAB (NOT OVERVIEW) */
  function getActiveBatchSignature(){
    const h = String(location.hash || "");
    const bm = h.match(/[?&#]b=([^&#]+)/i);
    if(bm && bm[1]) return "b:" + bm[1];
    const ban = document.querySelector("#veerBatchBanner .vbb-name");
    if(ban && ban.offsetParent !== null && ban.textContent.trim()){
      return "t:" + ban.textContent.trim();
    }
    return "";
  }

  function autoSelectLecturesOnBatchEntry(){
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    const sig = getActiveBatchSignature();
    if(!sig){
      lastAutoLecturesSig = "";
      return;
    }

    let ovBtn = null, lecBtn = null;
    const btns = document.querySelectorAll("button, .tab, [role='tab']");
    for(let i = 0; i < btns.length; i++){
      const b = btns[i];
      if(b.closest("#playerModal, #veerMiniPip")) continue;
      const tx = (b.textContent || "").trim().toUpperCase();
      if(tx === "OVERVIEW") ovBtn = b;
      else if(tx === "LECTURES") lecBtn = b;
      if(ovBtn && lecBtn) break;
    }
    if(!ovBtn || !lecBtn) return;

    if(sig === lastAutoLecturesSig) return;
    lastAutoLecturesSig = sig;

    const h = String(location.hash || "").toLowerCase();
    if(/[?&#](tab|t)=(live|sheets|sh)\b/.test(h) || /[?&#](s|sub|topic)=/.test(h)) return;

    const lecActive = lecBtn.classList.contains("on") || lecBtn.classList.contains("active") || lecBtn.getAttribute("aria-selected") === "true";
    if(!lecActive){
      try{ lecBtn.click(); }catch(e){}
    }
  }

  function scheduleLecturesCheck(){
    if(lecTabObsTimer) return;
    lecTabObsTimer = setTimeout(() => {
      lecTabObsTimer = null;
      autoSelectLecturesOnBatchEntry();
    }, 55);
  }

  /* 2. HIDE "Frame mode: change speed..." HELPER NOTE TO SAVE SPACE */
  function hideFrameSpeedNote(){
    const spdSec = document.getElementById("spdSection");
    if(!spdSec) return;
    spdSec.querySelectorAll("div, p, span, small").forEach(el => {
      if(el.children.length > 1) return;
      const tx = (el.textContent || "").trim();
      if(/frame mode:\s*change speed|switch to native\/hls/i.test(tx)){
        el.classList.add("v26-hide-note");
      }
    });
  }

  /* 3. AUTO-ADJUSTABLE PDF PANEL CLEARANCE ABOVE BOTTOM DOCK (VIDEO SIZE UNTOUCHED) */
  function syncDockClearanceForPdf(){
    const modal = document.getElementById("playerModal");
    if(!modal || modal.style.display !== "flex") return;
    hideFrameSpeedNote();
    const dock = modal.querySelector(".vbottom-dock");
    if(!dock) return;
    if(modal.classList.contains("ui-hidden")){
      modal.style.setProperty("--v26-dock-h", "0px");
      return;
    }
    const r = dock.getBoundingClientRect();
    const h = Math.max(120, Math.ceil(r.height || 0));
    modal.style.setProperty("--v26-dock-h", h + "px");
  }

  /* 4. HRANKER & MP4 NO-DOWNLOAD INLINE WATCH URL BUILDER */
  function isDownloadRiskMp4Url(u){
    const s = String(u || "").toLowerCase();
    if(!s) return false;
    return /hranker\.com|\.mp4(\?|$|#)|\.mkv(\?|$|#)|\.webm(\?|$|#)/i.test(s);
  }

  function escapeAttr(s){
    return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function buildInlineWatchUrl(rawUrl, title){
    const u = String(rawUrl || "").trim();
    if(!u) return "";
    const low = u.toLowerCase();
    const isHls = /\.m3u8(\?|$|#)/i.test(low);
    const isMp4 = isDownloadRiskMp4Url(u);

    if(typeof localProxyAlive !== "undefined" && localProxyAlive && typeof PROXY_BASE === "string" && PROXY_BASE){
      if(isMp4){
        return PROXY_BASE + "/frame_player?src=" + encodeURIComponent(u) + "&mode=mp4&cors=0";
      }
      if(isHls){
        return PROXY_BASE + "/frame_player?src=" + encodeURIComponent(u) + "&mode=hls&cors=0";
      }
    }

    if(isMp4 && typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL){
      try{
        if(lastWatchBlobUrl){ try{ URL.revokeObjectURL(lastWatchBlobUrl); }catch(e){} }
        const safeTitle = escapeAttr(title || "Veer Video Player");
        const safeSrc = escapeAttr(u);
        const sOpen = "<" + "script>";
        const sClose = "<" + "/script>";
        const html = [
          '<!doctype html><html lang="en"><head><meta charset="utf-8">',
          '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">',
          '<meta name="referrer" content="no-referrer"><meta name="color-scheme" content="dark">',
          '<title>' + safeTitle + '</title>',
          '',
          '</head><body><header>' + safeTitle + '</header>',
          '<main><video id="v" controls autoplay playsinline preload="auto" controlsList="nodownload" referrerpolicy="no-referrer" src="' + safeSrc + '"></video></main>',
          sOpen + 'const v=document.getElementById("v");v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});' + sClose,
          '</body></html>'
        ].join("");
        lastWatchBlobUrl = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
        return lastWatchBlobUrl;
      }catch(e){}
    }

    return u;
  }

  function openWatchInChromeNow(rawUrl, title){
    const watchUrl = buildInlineWatchUrl(rawUrl, title);
    if(!watchUrl) return false;
    try{
      const w = window.open(watchUrl, "_blank", "noopener");
      if(w) return true;
    }catch(e){}
    try{
      const a = document.createElement("a");
      a.href = watchUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 250);
      return true;
    }catch(e){}
    return false;
  }

  /* 5. BOOSTED TURBO VIDEO ENGINE */
  function preconnectUrlOrigin(rawUrl){
    if(!rawUrl || !/^https?:\/\//i.test(rawUrl)) return;
    try{
      const orig = new URL(rawUrl).origin;
      if(!orig || preconnectedOrigins.has(orig)) return;
      preconnectedOrigins.add(orig);
      const l1 = document.createElement("link");
      l1.rel = "preconnect";
      l1.href = orig;
      l1.crossOrigin = "anonymous";
      document.head.appendChild(l1);
    }catch(e){}
  }

  function qSpeedRank(label){
    const m = String(label || "").match(/(\d{3,4})\s*p?/i);
    const h = m ? parseInt(m[1], 10) : 0;
    if(h === 720) return 1;
    if(h === 480) return 2;
    if(h === 360) return 3;
    if(h === 240) return 4;
    if(h > 720) return 5;
    return 6;
  }

  function findBestMp4SrcIdx(){
    if(!Array.isArray(curSrcs) || !curSrcs.length) return -1;
    let best = -1, bestRank = 99;
    for(let i = 0; i < curSrcs.length; i++){
      const s = curSrcs[i];
      if(s && (s.type === "mp4" || isDownloadRiskMp4Url(s.u))){
        const r = qSpeedRank(s.q);
        if(r < bestRank){ bestRank = r; best = i; }
      }
    }
    return best;
  }

  if(typeof window.buildAutoPlan === "function"){
    const _oBuild26 = window.buildAutoPlan;
    window.buildAutoPlan = function(startIdx, mode){
      const primary = curSrcs[startIdx];
      if(!primary || primary.type === "yt" || primary.ytId){
        return _oBuild26.apply(this, arguments);
      }

      const isM3u8 = (s) => !!(s && (s.type === "hls" || /\.m3u8(\?|$)/i.test(s.u)));
      const isMp4 = (s) => !!(s && (s.type === "mp4" || isDownloadRiskMp4Url(s.u)));

      const plan = [];
      const pushStep = (srcIdx, eng, extra) => {
        const s = curSrcs[srcIdx];
        if(!s) return;
        if(eng === "frame" && (isMp4(s) || isM3u8(s))) return;
        if(eng === "frame-hls" && !(typeof localProxyAlive !== "undefined" && localProxyAlive)) return;
        const tag = extra && extra.useProxy ? "P" : "D";
        if(!plan.some(p => p.srcIdx === srcIdx && p.eng === eng && ((p.useProxy ? "P" : "D") === tag))){
          plan.push(Object.assign({ srcIdx, eng }, extra || {}));
        }
      };

      const mp4List = [];
      curSrcs.forEach((s, i) => { if(isMp4(s)) mp4List.push(i); });
      mp4List.sort((a, b) => qSpeedRank(curSrcs[a].q) - qSpeedRank(curSrcs[b].q));
      const hlsIdx = curSrcs.findIndex(s => isM3u8(s));

      const pushFastHls = (idx) => {
        if(idx < 0 || !curSrcs[idx]) return;
        let okList = [];
        try{ okList = JSON.parse(safeGet("veer_cors_ok_v1") || "[]"); }catch(e){}
        const host = typeof getHostOf === "function" ? getHostOf(curSrcs[idx].u) : "";
        const isConfirmedOk = Array.isArray(okList) && host && okList.includes(host);
        if(localProxyAlive && !isConfirmedOk){
          pushStep(idx, "hlsjs", { useProxy: true });
          pushStep(idx, "hlsjs", { useProxy: false });
        }else{
          pushStep(idx, "hlsjs", { useProxy: false });
          if(localProxyAlive) pushStep(idx, "hlsjs", { useProxy: true });
        }
      };

      if(mode === "native"){
        if(isMp4(primary)) pushStep(startIdx, "native");
        mp4List.forEach(i => { if(i !== startIdx) pushStep(i, "native"); });
        if(hlsIdx >= 0) pushFastHls(hlsIdx);
        return plan;
      }

      if(mode === "hlsjs"){
        if(hlsIdx >= 0) pushFastHls(hlsIdx);
        if(mp4List.length) pushStep(mp4List[0], "native");
        return plan;
      }

      if(isMp4(primary)){
        pushStep(startIdx, "native");
        if(mp4List.length > 1){
          const alt = mp4List.find(i => i !== startIdx);
          if(alt !== undefined) pushStep(alt, "native");
        }
        if(hlsIdx >= 0){
          pushFastHls(hlsIdx);
          if(localProxyAlive) pushStep(hlsIdx, "frame-hls", { isAuto: true });
        }
        return plan;
      }

      if(mode === "frame" && localProxyAlive){
        pushStep(startIdx, "frame-hls", { isAuto: false });
        pushFastHls(startIdx);
      }else{
        pushFastHls(startIdx);
        if(localProxyAlive) pushStep(startIdx, "frame-hls", { isAuto: true });
      }
      if(mp4List.length){
        pushStep(mp4List[0], "native");
      }
      return plan;
    };
  }

  if(typeof window.launchPlan === "function"){
    const _oLaunch26 = window.launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      const item = curSrcs[startIdx];
      if(!item || item.type === "yt" || item.ytId){
        return _oLaunch26.apply(this, arguments);
      }

      preconnectUrlOrigin(item.u);

      const bestMp4 = findBestMp4SrcIdx();
      if(mode === "frame-first"){
        if(bestMp4 >= 0){
          preconnectUrlOrigin(curSrcs[bestMp4].u);
          return _oLaunch26.call(this, bestMp4, "auto", skipInitialQbar);
        }
        return _oLaunch26.call(this, startIdx, "auto", skipInitialQbar);
      }

      if(mode === "frame" && (item.type === "mp4" || isDownloadRiskMp4Url(item.u))){
        return _oLaunch26.call(this, startIdx, "auto", skipInitialQbar);
      }

      return _oLaunch26.apply(this, arguments);
    };
  }

  function hardenVideoElement(v){
    if(!v) return;
    try{
      v.setAttribute("referrerpolicy", "no-referrer");
      v.setAttribute("controlslist", "nodownload");
      v.setAttribute("playsinline", "");
      v.preload = "auto";
    }catch(e){}
  }

  /* 6. AUTO-FALLBACK: PROXY MP4 RETRY -> DIRECT AUTO-OPEN WATCH IN CHROME */
  function getCurrentActiveVideoUrl(){
    if(Array.isArray(curSrcs) && curSrcs.length){
      const cur = curSrcs[curSrcIdx] || curSrcs[0];
      if(cur && cur.u) return cur.u;
    }
    return "";
  }

  function handlePlayerFailAutomatically(){
    const f = document.getElementById("vidFail");
    if(!f || f.classList.contains("hidden")) return;
    if(typeof playerOpen !== "undefined" && !playerOpen) return;

    const u = getCurrentActiveVideoUrl();
    const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "Veer Video";
    const runId = (typeof streamRunId !== "undefined") ? streamRunId : 0;

    if(u && isDownloadRiskMp4Url(u) && typeof localProxyAlive !== "undefined" && localProxyAlive && lastMp4ProxyTryRunId !== runId){
      lastMp4ProxyTryRunId = runId;
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      if(v){
        try{
          f.classList.add("hidden");
          hardenVideoElement(v);
          v.classList.remove("hidden");
          const pSrc = PROXY_BASE + "/proxy?url=" + encodeURIComponent(u);
          v.src = pSrc;
          v.load();
          v.play().catch(() => {});
          if(typeof setVStat === "function") setVStat("PROXY MP4", false);
          if(typeof hidePlayerUi === "function") hidePlayerUi();
          const chkRun = runId;
          setTimeout(() => {
            if(chkRun !== streamRunId) return;
            if(v.readyState < 2 && v.videoWidth === 0){
              if(lastAutoChromeRunId !== chkRun){
                lastAutoChromeRunId = chkRun;
                if(typeof showToast === "function") showToast("Chrome mein video open ho raha hai...", 1800);
                openWatchInChromeNow(u, title);
              }
            }
          }, 3200);
          return;
        }catch(e){}
      }
    }

    /* V31 controlled */
  }

  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("#playerModal button, #playerModal a") : null;
    if(!btn) return;
    const tx = (btn.textContent || "").trim().toLowerCase();
    const id = (btn.id || "").toLowerCase();
    if(tx.includes("open in chrome") || tx.includes("new tab") || id.includes("newtab") || id.includes("openchrome")){
      const u = getCurrentActiveVideoUrl();
      if(u && isDownloadRiskMp4Url(u)){
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "Veer Video";
        openWatchInChromeNow(u, title);
      }
    }
  }, true);

  document.addEventListener("pointerdown", (ev) => {
    const card = ev.target && ev.target.closest ? ev.target.closest(".lec, .card, [data-lec-idx]") : null;
    if(!card || !Array.isArray(curTopicClasses) || !curTopicClasses.length) return;
    const parent = card.parentElement;
    const idx = parent ? Array.prototype.indexOf.call(parent.children, card) : -1;
    const c = (idx >= 0 && idx < curTopicClasses.length) ? curTopicClasses[idx] : null;
    if(!c) return;
    const rawHls = (typeof c[3] === "string" && typeof normUrl === "function") ? normUrl(c[3]) : "";
    if(rawHls) preconnectUrlOrigin(rawHls);
    if(Array.isArray(c[4]) && c[4].length){
      const firstMp4 = c[4][0];
      const rawMp4 = typeof firstMp4 === "string" ? firstMp4 : (firstMp4 && (firstMp4.u || firstMp4.url || firstMp4[1]));
      const uMp4 = rawMp4 && typeof normUrl === "function" ? normUrl(rawMp4) : rawMp4;
      if(uMp4){
        preconnectUrlOrigin(uMp4);
        if(typeof localProxyAlive !== "undefined" && localProxyAlive && typeof PROXY_BASE === "string"){
          fetch(PROXY_BASE + "/api/prime_mp4?url=" + encodeURIComponent(uMp4), { mode: "cors", credentials: "omit" }).catch(() => {});
        }
      }
    }
  }, { passive: true });

  /* 7. HOOK PLAYER LIFECYCLE & OBSERVERS */
  if(typeof window.playClass === "function"){
    const _oPlay26 = window.playClass;
    window.playClass = function(){
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      hardenVideoElement(v);
      const r = _oPlay26.apply(this, arguments);
      hideFrameSpeedNote();
      syncDockClearanceForPdf();
      return r;
    };
  }

  for(const fnName of ["togglePlayerUi", "showPlayerUi", "hidePlayerUi", "markEngineBtn", "renderQualityBar"]){
    if(typeof window[fnName] === "function"){
      const _orig = window[fnName];
      window[fnName] = function(){
        const r = _orig.apply(this, arguments);
        requestAnimationFrame(syncDockClearanceForPdf);
        setTimeout(syncDockClearanceForPdf, 120);
        return r;
      };
    }
  }

  function bootV26(){
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    hardenVideoElement(v);
    hideFrameSpeedNote();

    const vf = document.getElementById("vidFail");
    if(vf && typeof MutationObserver !== "undefined"){
      new MutationObserver(() => {
        if(!vf.classList.contains("hidden")){
          /* V31: Auto-New-Tab now runs ONLY after all 3 exhaustive rounds complete */
        }
      }).observe(vf, { attributes: true, attributeFilter: ["class", "style"] });
    }

    const dock = document.querySelector("#playerModal .vbottom-dock");
    if(dock && typeof ResizeObserver !== "undefined" && !dockRo){
      dockRo = new ResizeObserver(() => syncDockClearanceForPdf());
      dockRo.observe(dock);
    }

    window.addEventListener("hashchange", scheduleLecturesCheck, { passive: true });
    window.addEventListener("popstate", scheduleLecturesCheck, { passive: true });
    const appRoot = document.getElementById("app") || document.getElementById("main") || document.body;
    if(appRoot && typeof MutationObserver !== "undefined"){
      new MutationObserver(scheduleLecturesCheck).observe(appRoot, { childList: true, subtree: true });
    }
    autoSelectLecturesOnBatchEntry();
    setTimeout(autoSelectLecturesOnBatchEntry, 180);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV26, { once: true });
  }else{
    bootV26();
  }
})();
/* VEER_V26_MASTER_JS_END */
/* VEER_V27_LUXURY_FAST_JS_START */
;(function(){
  if(window.__VEER_V27_LUXURY_FAST) return;
  window.__VEER_V27_LUXURY_FAST = true;

  let wasInsideBatchOrPlayer = false;
  let audioContextUnlocked = false;
  const preconnectedHosts = new Set();

  /* 1. ALL BATCHES HOME RESTORE FIX (NEVER LOSES HEADER OR BATCH GRID AFTER VIDEO) */
  function isHomeRoute(){
    const h = String(location.hash || "").trim();
    if(!h || h === "#" || h === "#/" || h === "#home") return true;
    return !/[?&#](b|batch)=/i.test(h);
  }

  function restoreAllBatchesView(forceScrollTop){
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    // Unlock scroll completely on html & body
    document.documentElement.classList.remove("veer-player-lock");
    document.body.classList.remove("veer-player-lock");
    document.documentElement.style.overflow = "";
    document.documentElement.style.height = "";
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.height = "";
    document.body.style.touchAction = "";

    // Ensure top header is visible & sticky
    document.querySelectorAll("header, .topbar, #topBar").forEach(hdr => {
      if(hdr.closest("#playerModal")) return;
      hdr.style.visibility = "visible";
      hdr.style.opacity = "1";
      hdr.style.transform = "";
      if(getComputedStyle(hdr).display === "none") hdr.style.display = "flex";
    });

    if(!isHomeRoute()){
      wasInsideBatchOrPlayer = true;
      return;
    }

    // Hide batch-specific banner on Home
    const ban = document.getElementById("veerBatchBanner");
    if(ban) ban.classList.add("hidden");

    // Ensure main app root & home batch grid are visible
    const appEl = document.getElementById("app") || document.getElementById("main");
    if(appEl){
      if(getComputedStyle(appEl).display === "none") appEl.style.display = "";
      appEl.style.visibility = "visible";
      appEl.style.opacity = "1";

      // If batch cards disappeared after returning from player, re-render Home cleanly
      const hasCards = appEl.querySelectorAll(".card, .bcard, .batch-card, [data-batch], button").length >= 3;
      if(!hasCards || appEl.innerHTML.trim().length < 80){
        try{
          if(typeof renderHome === "function") renderHome();
          else if(typeof renderBatches === "function") renderBatches();
          else if(typeof handleRoute === "function") handleRoute();
          else if(typeof renderRoute === "function") renderRoute();
        }catch(e){}
      }
    }

    // When returning to All Batches from a batch or video, scroll cleanly back to top (header + Search + All Batches!)
    if(forceScrollTop || wasInsideBatchOrPlayer){
      wasInsideBatchOrPlayer = false;
      requestAnimationFrame(() => {
        try{
          window.scrollTo(0, 0);
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        }catch(e){}
      });
      setTimeout(() => {
        if(isHomeRoute() && (!modal || modal.style.display !== "flex")){
          try{ window.scrollTo(0, 0); }catch(e){}
        }
      }, 120);
    }
  }

  window.addEventListener("hashchange", () => {
    setTimeout(() => restoreAllBatchesView(false), 30);
    setTimeout(() => restoreAllBatchesView(false), 180);
  }, { passive: true });

  window.addEventListener("popstate", () => {
    setTimeout(() => restoreAllBatchesView(false), 40);
    setTimeout(() => restoreAllBatchesView(false), 200);
  }, { passive: true });

  /* 2. DIRECT SOUND ENGINE (UNLOCKS AUDIO ON USER TAP + REMOVES "TAP FOR SOUND") */
  function unlockDirectAudioGesture(){
    // Unlock Web Audio once per session
    if(!audioContextUnlocked){
      try{
        const AC = window.AudioContext || window.webkitAudioContext;
        if(AC){
          const ctx = new AC();
          if(ctx.state === "suspended") ctx.resume().catch(() => {});
          setTimeout(() => { try{ ctx.close(); }catch(e){} }, 250);
        }
        audioContextUnlocked = true;
      }catch(e){}
    }
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v){
      try{
        v.defaultMuted = false;
        v.muted = false;
        v.volume = 1.0;
        v.removeAttribute("muted");
      }catch(e){}
    }
    const pill = document.getElementById("unmutePill");
    if(pill) pill.classList.add("hidden");
  }

  // Unlock on first touch/click anywhere on the page
  document.addEventListener("pointerdown", unlockDirectAudioGesture, { passive: true, capture: true });

  function enforceDirectSoundOnVideo(v){
    if(!v || v._v27Audio) return;
    v._v27Audio = true;

    const ensureUnmuted = () => {
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
      if(v.muted && !v._userExplicitMute){
        try{
          v.muted = false;
          v.volume = 1.0;
          v.removeAttribute("muted");
        }catch(e){}
      }
    };

    v.addEventListener("loadedmetadata", ensureUnmuted);
    v.addEventListener("canplay", ensureUnmuted);
    v.addEventListener("playing", ensureUnmuted);
    v.addEventListener("volumechange", () => {
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
    });

    // Wrap tryPlay globally if present so it ALWAYS tries direct unmuted playback first
    if(typeof window.tryPlay === "function" && !window.tryPlay._v27){
      const _origTryPlay = window.tryPlay;
      const wrappedTryPlay = function(vidEl){
        const el = vidEl || v;
        if(el){
          try{
            el.defaultMuted = false;
            el.muted = false;
            el.volume = 1.0;
            el.removeAttribute("muted");
          }catch(e){}
          const p = el.play();
          if(p && typeof p.then === "function"){
            return p.then(() => {
              const pill = document.getElementById("unmutePill");
              if(pill) pill.classList.add("hidden");
            }).catch(() => {
              // Retry unmuted once on next microtask; never leave permanently muted with Tap-for-Sound pill
              setTimeout(() => {
                try{
                  el.muted = false;
                  el.volume = 1.0;
                  el.play().catch(() => {
                    // Last-resort autoplay policy fallback: start silently then auto-unmute on very first touch
                    el.muted = true;
                    el.play().catch(() => {});
                    const unmuteOnTap = () => {
                      try{ el.muted = false; el.volume = 1.0; }catch(e){}
                    };
                    document.addEventListener("pointerdown", unmuteOnTap, { once: true, capture: true, passive: true });
                  });
                }catch(e){}
              }, 30);
            });
          }
          return p;
        }
        return _origTryPlay.apply(this, arguments);
      };
      wrappedTryPlay._v27 = true;
      window.tryPlay = wrappedTryPlay;
    }
  }

  /* 3. TURBO SUB-SECOND STARTUP ACCELERATOR */
  function preconnectOriginFast(rawU){
    if(!rawU || !/^https?:\/\//i.test(rawU)) return;
    try{
      const orig = new URL(rawU).origin;
      if(!orig || preconnectedHosts.has(orig) || preconnectedHosts.size >= 10) return;
      preconnectedHosts.add(orig);
      const l1 = document.createElement("link");
      l1.rel = "preconnect";
      l1.href = orig;
      l1.crossOrigin = "anonymous";
      document.head.appendChild(l1);
      const l2 = document.createElement("link");
      l2.rel = "dns-prefetch";
      l2.href = orig;
      document.head.appendChild(l2);
    }catch(e){}
  }

  function preconnectCurrentTopicOrigins(){
    if(!Array.isArray(curTopicClasses) || !curTopicClasses.length) return;
    const sample = curTopicClasses.slice(0, 12);
    for(let i = 0; i < sample.length; i++){
      const c = sample[i];
      if(!Array.isArray(c)) continue;
      if(typeof c[3] === "string" && typeof normUrl === "function"){
        preconnectOriginFast(normUrl(c[3]));
      }
      if(Array.isArray(c[4]) && c[4].length){
        const f = c[4][0];
        const raw = typeof f === "string" ? f : (f && (f.u || f.url || f[1]));
        if(raw && typeof normUrl === "function") preconnectOriginFast(normUrl(raw));
      }
    }
  }

  // Upgrade launchPlan: when veersw3 proxy is alive and HLS exists, start tiny chunk-0 HLS first
  // (fast 1.8s failover to Direct MP4 if HLS stalls) -> beats 350MB MP4 moov atom startup!
  let fastHlsFailoverTimer = null;
  function clearHlsFailover(){
    if(fastHlsFailoverTimer){ clearTimeout(fastHlsFailoverTimer); fastHlsFailoverTimer = null; }
  }

  if(typeof window.launchPlan === "function"){
    const _oLaunch27 = window.launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      clearHlsFailover();
      const item = curSrcs[startIdx];
      if(!item || item.type === "yt" || item.ytId){
        return _oLaunch27.apply(this, arguments);
      }

      // On localhost veersw3 + default open: if an HLS stream exists, tiny chunk-0 HLS via primed RAM starts fastest!
      if(mode === "frame-first" && typeof localProxyAlive !== "undefined" && localProxyAlive){
        const hlsIdx = curSrcs.findIndex(s => s && (s.type === "hls" || /\.m3u8(\?|$)/i.test(s.u)));
        const mp4Idx = curSrcs.findIndex(s => s && s.type === "mp4");
        if(hlsIdx >= 0){
          preconnectOriginFast(curSrcs[hlsIdx].u);
          fetch(PROXY_BASE + "/api/prime?url=" + encodeURIComponent(curSrcs[hlsIdx].u), { mode: "cors", credentials: "omit" }).catch(() => {});
          const res = _oLaunch27.call(this, hlsIdx, "auto", skipInitialQbar);
          // If HLS manifest/first frame doesn't respond within 1.8s and MP4 exists, jump straight to MP4!
          if(mp4Idx >= 0){
            const myRun = streamRunId;
            fastHlsFailoverTimer = setTimeout(() => {
              fastHlsFailoverTimer = null;
              if(myRun !== streamRunId || mediaVisualReady) return; return; /* V34 owns failover */
              const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
              const parsed = !!(typeof hlsInst !== "undefined" && hlsInst && hlsInst.levels && hlsInst.levels.length);
              if(!parsed && (!v || v.readyState < 2)){
                _oLaunch27.call(this, mp4Idx, "native", false);
              }
            }, 1800);
          }
          return res;
        }
      }

      return _oLaunch27.apply(this, arguments);
    };
  }

  /* 4. HOOK playClass, closePlayer & bindCinemaVideo */
  if(typeof window.playClass === "function"){
    const _oPlay27 = window.playClass;
    window.playClass = function(){
      wasInsideBatchOrPlayer = true;
      clearHlsFailover();
      unlockDirectAudioGesture();
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      if(v){
        enforceDirectSoundOnVideo(v);
        // Prime <video> element synchronously inside click gesture for guaranteed direct audio
        try{
          v.defaultMuted = false;
          v.muted = false;
          v.volume = 1.0;
          v.removeAttribute("muted");
        }catch(e){}
      }
      const r = _oPlay27.apply(this, arguments);
      // Force hide Tap for Sound immediately
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
      return r;
    };
  }

  if(typeof window.closePlayer === "function"){
    const _oClose27 = window.closePlayer;
    window.closePlayer = function(){
      clearHlsFailover();
      const r = _oClose27.apply(this, arguments);
      setTimeout(() => restoreAllBatchesView(isHomeRoute()), 50);
      setTimeout(() => restoreAllBatchesView(isHomeRoute()), 220);
      return r;
    };
  }

  if(typeof window.bindCinemaVideo === "function"){
    const _oBind27 = window.bindCinemaVideo;
    window.bindCinemaVideo = function(v){
      const r = _oBind27.apply(this, arguments);
      enforceDirectSoundOnVideo(v);
      return r;
    };
  }

  // Listen for iframe audio messages too
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(d && typeof d === "object" && (d.type === "veer_frame_ready" || d.type === "veer_frame_playing")){
      const pill = document.getElementById("unmutePill");
      if(pill) pill.classList.add("hidden");
      clearHlsFailover();
    }
  });

  function bootV27(){
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v) enforceDirectSoundOnVideo(v);

    // Preconnect topic origins whenever lecture lists mount
    const appRoot = document.getElementById("app") || document.getElementById("main") || document.body;
    if(appRoot && typeof MutationObserver !== "undefined"){
      let pt = null;
      new MutationObserver(() => {
        if(pt) return;
        pt = setTimeout(() => {
          pt = null;
          preconnectCurrentTopicOrigins();
          if(isHomeRoute()){
            const m = document.getElementById("playerModal");
            if(!m || m.style.display !== "flex"){
              const ban = document.getElementById("veerBatchBanner");
              if(ban) ban.classList.add("hidden");
            }
          }
        }, 180);
      }).observe(appRoot, { childList: true, subtree: true });
    }
    restoreAllBatchesView(false);
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV27, { once: true });
  }else{
    bootV27();
  }
})();
/* VEER_V27_LUXURY_FAST_JS_END */
/* VEER_V28_SCROLL_PDF_JS_START */
;(function(){
  if(window.__VEER_V28_SCROLL_PDF) return;
  window.__VEER_V28_SCROLL_PDF = true;

  let prevWasBatchRoute = false;
  let lastScrollHealAt = 0;

  function isOnHomePage(){
    const h = String(location.hash || "").trim();
    if(!h || h === "#" || h === "#/" || h === "#home") return true;
    return !/[?&#](b|batch)=/i.test(h);
  }

  function unlockFullHomeScrollAndBatches(fromRouteChange){
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    // 1) Guarantee zero scroll lock on html, body, and main containers
    document.documentElement.classList.remove("veer-player-lock");
    document.body.classList.remove("veer-player-lock");
    document.documentElement.style.overflow = "";
    document.documentElement.style.height = "";
    document.documentElement.style.maxHeight = "";
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.height = "";
    document.body.style.maxHeight = "";

    ["app", "main"].forEach(id => {
      const el = document.getElementById(id);
      if(el){
        el.style.overflow = "";
        el.style.height = "";
        el.style.maxHeight = "";
      }
    });

    if(!isOnHomePage()){
      prevWasBatchRoute = true;
      return;
    }

    // 2) Ensure top header stays visible
    const topT = document.getElementById("topTitle");
    const hdr = topT ? topT.closest("header, .topbar, .top, nav, div") : null;
    if(hdr && !hdr.closest("#playerModal")){
      hdr.style.visibility = "visible";
      hdr.style.opacity = "1";
    }

    // 3) Clear any stuck empty search filter or hidden batch cards when coming back from a batch
    if(fromRouteChange && prevWasBatchRoute){
      prevWasBatchRoute = false;

      // Reset stale search input ONLY if it's empty or whitespace
      document.querySelectorAll('input[type="search"], input[type="text"]').forEach(inp => {
        if(inp.closest("#playerModal")) return;
        if(inp.value && !inp.value.trim()){
          inp.value = "";
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });

      // Reset scroll cleanly to top once so user sees header + Search + Batch #1
      try{
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }catch(e){}

      // Wake up any scroll/IntersectionObserver lazy batch loader
      setTimeout(() => {
        if(!isOnHomePage()) return;
        try{
          window.dispatchEvent(new Event("resize"));
          window.dispatchEvent(new Event("scroll"));
        }catch(e){}
      }, 90);
      setTimeout(() => {
        if(!isOnHomePage()) return;
        try{ window.dispatchEvent(new Event("scroll")); }catch(e){}
      }, 280);
    }
  }

  // Auto-trigger any "Load More" button if user scrolls near bottom on Home
  function checkHomeLoadMoreOnScroll(){
    if(!isOnHomePage()) return;
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    const now = Date.now();
    if(now - lastScrollHealAt < 180) return;
    lastScrollHealAt = now;

    const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const scrolled = (window.scrollY || document.documentElement.scrollTop || 0) + window.innerHeight;
    if(docH - scrolled < 450){
      const btns = document.querySelectorAll("button");
      for(let i = 0; i < btns.length; i++){
        const b = btns[i];
        if(b.closest("#playerModal, #veerMiniPip") || b.offsetParent === null) continue;
        const tx = (b.textContent || "").trim().toLowerCase();
        if(/load\s*more|show\s*more|more\s*batch/i.test(tx)){
          try{ b.click(); }catch(e){}
          break;
        }
      }
    }
  }

  window.addEventListener("scroll", checkHomeLoadMoreOnScroll, { passive: true });
  window.addEventListener("hashchange", () => {
    setTimeout(() => unlockFullHomeScrollAndBatches(true), 30);
    setTimeout(() => unlockFullHomeScrollAndBatches(false), 220);
  }, { passive: true });
  window.addEventListener("popstate", () => {
    setTimeout(() => unlockFullHomeScrollAndBatches(true), 40);
    setTimeout(() => unlockFullHomeScrollAndBatches(false), 240);
  }, { passive: true });

  if(typeof window.closePlayer === "function"){
    const _oClose28 = window.closePlayer;
    window.closePlayer = function(){
      const r = _oClose28.apply(this, arguments);
      setTimeout(() => unlockFullHomeScrollAndBatches(false), 60);
      return r;
    };
  }

  // If user is already on Home at boot, make sure all scroll containers are clean
  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", () => unlockFullHomeScrollAndBatches(false), { once: true });
  }else{
    unlockFullHomeScrollAndBatches(false);
  }
})();
/* VEER_V28_SCROLL_PDF_JS_END */
/* VEER_V33_ROYAL_HEADER_JS_START */
;(function(){
  if(window.__VEER_V33_ROYAL_HEADER) return;
  window.__VEER_V33_ROYAL_HEADER = true;

  let v33Timer = null;
  let bannerRo = null;
  let activeTitleEl = null;

  function findRealMainHeader(){
    // 1) Semantic top header selectors first (never #topTitle, never inside #playerModal)
    const direct = document.querySelectorAll("header, .topbar, #topBar, .top-bar, .hdr, .app-header");
    for(let i = 0; i < direct.length; i++){
      const el = direct[i];
      if(!el.closest("#playerModal") && el.id !== "topTitle") return el;
    }

    // 2) Walk strictly UP from #topTitle.parentElement (NEVER #topTitle itself!)
    const topT = document.getElementById("topTitle");
    if(topT && topT.parentElement){
      let cur = topT.parentElement;
      for(let step = 0; step < 6 && cur && cur !== document.body && cur !== document.documentElement; step++){
        if(cur.closest("#playerModal")) break;
        const hasImg = !!cur.querySelector("img");
        const hasBtn = !!cur.querySelector("button");
        const r = cur.getBoundingClientRect();
        if((hasImg || hasBtn) && r.width > 220 && r.height >= 42 && r.height <= 145){
          return cur;
        }
        cur = cur.parentElement;
      }
    }
    return null;
  }

  function enhanceMainHeader(){
    const hdr = findRealMainHeader();
    if(!hdr) return;

    // Purge any stale misapplied header class from child text nodes like #topTitle
    hdr.querySelectorAll(".v32-topbar-royal, .v33-header-shell").forEach(el => {
      el.classList.remove("v32-topbar-royal", "v33-header-shell");
    });
    hdr.classList.add("v33-header-shell");

    // 1) Logo double-bezel 24K gold crest
    const logoImg = hdr.querySelector("img");
    if(logoImg) logoImg.classList.add("v33-logo-crest");

    // 2) Brand Title ("Veer Free Batch" / #topTitle) — ALWAYS visible & luminous 24K gold
    const topT = document.getElementById("topTitle");
    if(topT && hdr.contains(topT)){
      topT.classList.remove("v32-topbar-royal", "v33-header-shell");
      topT.classList.add("v33-brand-title");
      // If text ever got wiped empty on route change, restore "Veer Free Batch"
      if(!(topT.textContent || "").trim()){
        topT.textContent = "Veer Free Batch";
      }
    }

    hdr.querySelectorAll("h1, h2, h3, div, span").forEach(el => {
      if(el === hdr || el.children.length > 0) return;
      const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
      if(/^veer free batch$/i.test(tx)){
        el.classList.remove("v32-topbar-royal", "v33-header-shell");
        el.classList.add("v33-brand-title");
      }else if(/selection way/i.test(tx) && tx.length < 32){
        el.classList.add("v33-brand-sub");
      }
    });

    // 3) Header Buttons (Back <- & Live)
    hdr.querySelectorAll("button").forEach(btn => {
      const tx = (btn.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      const id = (btn.id || "").toLowerCase();
      if(tx.includes("live") || id.includes("live") || id.includes("sync")){
        btn.classList.add("v33-hdr-live");
      }else if(tx === "←" || tx === "<-" || tx === "back" || id.includes("back")){
        btn.classList.add("v33-hdr-back");
      }
    });

    // 4) Search box right below header
    document.querySelectorAll('input[type="search"], input[type="text"]').forEach(inp => {
      if(inp.closest("#playerModal")) return;
      const ph = (inp.getAttribute("placeholder") || "").toLowerCase();
      if(ph.includes("search") || ph.includes("batch")){
        const wrap = inp.parentElement;
        if(wrap && wrap !== document.body) wrap.classList.add("v33-lux-search");
      }
    });
  }

  function fitBatchTitleOneLine(el){
    if(!el || !el.isConnected || el.offsetParent === null) return;
    const isBigPortrait = (window.innerWidth >= 760 && window.innerHeight > window.innerWidth);
    const isDesktop = (window.innerWidth >= 900 && window.innerWidth > window.innerHeight);
    const maxPx = isBigPortrait ? 28 : (isDesktop ? 21 : 17.5);
    const minPx = isBigPortrait ? 16 : (isDesktop ? 13 : 11.2);

    el.style.whiteSpace = "nowrap";
    el.style.overflow = "hidden";
    el.style.textOverflow = "ellipsis";
    el.style.fontSize = maxPx + "px";

    let sz = maxPx;
    let guard = 0;
    while(sz > minPx && el.scrollWidth > el.clientWidth + 1 && guard < 40){
      sz = Math.round((sz - 0.5) * 10) / 10;
      el.style.fontSize = sz + "px";
      guard++;
    }
  }

  function enhanceSelectedBatchBanner(){
    let banner = document.getElementById("veerBatchBanner");
    if(!banner){
      const cands = document.querySelectorAll("div, section");
      for(let i = 0; i < cands.length; i++){
        const el = cands[i];
        if(el.closest("#playerModal, #veerMiniPip, .v33-header-shell")) continue;
        const tx = (el.textContent || "");
        if(/SELECTED\s+BATCH/i.test(tx) && /Veer\s+Free\s+Batch/i.test(tx) && tx.length < 220){
          if(!el.querySelector("div, section") || el.children.length <= 4){
            banner = el;
            break;
          }
        }
      }
    }
    if(!banner || banner.offsetParent === null) return;

    banner.classList.add("v33-royal-banner");

    let vfbPill = null;
    banner.querySelectorAll("button, span, div, a").forEach(el => {
      if(el === banner || el.children.length > 1) return;
      const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
      if(/^✦?\s*veer free batch$/i.test(tx)) vfbPill = el;
    });
    if(vfbPill) vfbPill.classList.add("v33-vfb-pill");

    let kickerEl = null;
    let titleEl = banner.querySelector(".vbb-name");
    banner.querySelectorAll("h1, h2, h3, h4, div, span, p").forEach(el => {
      if(el === banner || el === vfbPill || (vfbPill && vfbPill.contains(el))) return;
      if(el.children.length > 1) return;
      const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
      if(!tx) return;
      if(/selected\s+batch/i.test(tx) && tx.length < 28){
        kickerEl = el;
      }else if(!titleEl && !/^✦?\s*veer free batch$/i.test(tx) && tx.length >= 2){
        titleEl = el;
      }
    });

    if(kickerEl) kickerEl.classList.add("v33-banner-kicker");
    if(titleEl){
      titleEl.classList.add("v33-batch-title");
      const leftCol = titleEl.parentElement;
      if(leftCol && leftCol !== banner && leftCol !== vfbPill){
        leftCol.classList.add("v33-banner-left");
      }
      activeTitleEl = titleEl;
      fitBatchTitleOneLine(titleEl);
      requestAnimationFrame(() => fitBatchTitleOneLine(titleEl));
    }

    if(typeof ResizeObserver !== "undefined" && !bannerRo){
      bannerRo = new ResizeObserver(() => {
        if(activeTitleEl) fitBatchTitleOneLine(activeTitleEl);
      });
      bannerRo.observe(banner);
    }
  }

  function enhanceTabsAndCards(){
    try{
      const modal = document.getElementById("playerModal");
      if(modal && modal.style.display === "flex") return;

      const btns = document.querySelectorAll("button, .tab, [role='tab']");
      for(let i = 0; i < btns.length; i++){
        const b = btns[i];
        if(b.closest("#playerModal")) continue;
        if((b.textContent || "").trim().toUpperCase() === "LECTURES"){
          const bar = b.parentElement;
          if(bar && /OVERVIEW/i.test(bar.textContent || "")){
            bar.classList.add("v33-royal-tabs");
            break;
          }
        }
      }

      const root = document.getElementById("app") || document.getElementById("main") || document.body;
      if(!root) return;

      const bgScan = document.getElementById("batchGrid");
      if(bgScan){
        bgScan.querySelectorAll("span:not([data-v42b]), div:not([data-v42b]), button:not([data-v42b])").forEach(el => {
          el.dataset.v42b = "1";
          if(el.children.length > 0) return;
          const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
          if(/^veer free batch$/i.test(tx)) el.classList.add("v33-card-vfb-badge");
          else if(/^access batch/i.test(tx)) el.classList.add("v33-access-btn");
        });
      }

      root.querySelectorAll(".card:not(.v33-lux-card), .bcard:not(.v33-lux-card), .batch-card:not(.v33-lux-card), .subj:not(.v33-lux-card), .topic:not(.v33-lux-card), .lec:not(.v33-lux-card)").forEach(c => {
        if(c.closest("#playerModal, .v33-royal-banner, .v33-header-shell")) return;
        c.classList.add("v33-lux-card");
      });
    }catch(e){
      console.error("[V42 enhanceTabsAndCards]", e);
    }
  }

  function applyAllV33(){
    try{ enhanceMainHeader(); }catch(e){}
    try{ enhanceSelectedBatchBanner(); }catch(e){}
    try{ enhanceTabsAndCards(); }catch(e){}
  }

  function scheduleV33(){
    if(v33Timer) return;
    v33Timer = setTimeout(() => {
      v33Timer = null;
      applyAllV33();
    }, 130);
  }

  function bootV33(){
    applyAllV33();
    setTimeout(applyAllV33, 180);
    const appRoot = document.getElementById("app") || document.getElementById("main") || document.body;
    if(appRoot && typeof MutationObserver !== "undefined"){
      new MutationObserver(scheduleV33).observe(appRoot, { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", scheduleV33, { passive: true });
    window.addEventListener("popstate", scheduleV33, { passive: true });
    window.addEventListener("resize", () => {
      if(activeTitleEl) fitBatchTitleOneLine(activeTitleEl);
    }, { passive: true });
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV33, { once: true });
  }else{
    bootV33();
  }
})();
/* VEER_V33_ROYAL_HEADER_JS_END */
/* VEER_V34_LOCK_HOME_JS_START */
;(function(){
  if(window.__VEER_V34_LOCK_HOME) return;
  window.__VEER_V34_LOCK_HOME = true;

  /* ===============================================================
     0. FRESH OPEN -> ALWAYS START ON "ALL BATCHES" (NEVER LAST BATCH)
     =============================================================== */
  (function forceHomeOnFreshOpen(){
    try{
      const __ne = performance.getEntriesByType && performance.getEntriesByType('navigation');
      const __isRel = (__ne && __ne[0] && (__ne[0].type === 'reload' || __ne[0].type === 'back_forward')) || (performance.navigation && performance.navigation.type === 1);
      const __sameTab = !!sessionStorage.getItem('veer_v40_tab_alive');
      sessionStorage.setItem('veer_v40_tab_alive', '1');
      if(__isRel || __sameTab) return;
    }catch(e){}
    
    try{
      // Clear any saved last-route / last-batch state so reopening always opens Home (All Batches)
      const routeKeyRe = /(last_?(route|hash|batch|view|state|tab|url)|saved_?(route|hash|batch)|veer_last_view|resume_?route)/i;
      for(const st of [window.localStorage, window.sessionStorage]){
        if(!st) continue;
        const toDel = [];
        for(let i = 0; i < st.length; i++){
          const k = st.key(i);
          if(k && routeKeyRe.test(k)) toDel.push(k);
        }
        toDel.forEach(k => { try{ st.removeItem(k); }catch(e){} });
      }
      // Reset any #b=... batch hash on page open right before boot() runs
      const h = String(location.hash || "").trim();
      if(h && h !== "#" && h !== "#/" && h !== "#home"){
        history.replaceState(null, "", location.pathname + location.search + "#");
      }
    }catch(e){}
  })();

  const TIME_RE = /^\d{1,2}:\d{2}(?::\d{2})?(?:\s*\/\s*\d{1,2}:\d{2}(?::\d{2})?)?$/;

  /* ===============================================================
     1. BULLETPROOF 0:00 TIMER BAR REMOVAL
     =============================================================== */
  function killZeroTimeBar(){
    const dock = document.querySelector("#playerModal .vbottom-dock");
    if(!dock) return;
    const topSec = dock.querySelector(".vp-sec");
    const scopes = topSec ? [topSec, dock] : [dock];
    scopes.forEach(scope => {
      const els = scope.querySelectorAll("button, span, div, p, small, label, output");
      for(let i = 0; i < els.length; i++){
        const el = els[i];
        if(el.closest("#v25SubActionRow, #spdSection, #qualSection, #engSection, #qbar")) continue;
        if(el.id === "vstat" || el.id === "abBtn") continue;
        if(el.classList.contains("vp-sec") || el === dock) continue;
        const tx = (el.textContent || "").replace(/\s+/g, " ").trim();
        const idCls = ((el.id || "") + " " + (typeof el.className === "string" ? el.className : "")).toLowerCase();
        if(el.tagName !== "BUTTON" && el.querySelector("button:not(.v31-zero-killed)")) continue;
        if((tx && TIME_RE.test(tx)) || /\b(vtime|vidtime|curtime|timedisp|tdisp|ptime|vp-time)\b/.test(idCls)){
          el.classList.add("v31-zero-killed");
          el.style.setProperty("display", "none", "important");
          el.style.setProperty("height", "0px", "important");
          el.style.setProperty("margin", "0px", "important");
          el.style.setProperty("padding", "0px", "important");
          const p = el.parentElement;
          if(p && p !== dock && !p.classList.contains("vp-sec") && p.id !== "v25SubActionRow"){
            const pTx = (p.textContent || "").replace(/\s+/g, " ").trim();
            if(!p.querySelector("button:not(.v31-zero-killed)") && (!pTx || TIME_RE.test(pTx))){
              p.classList.add("v31-zero-killed");
              p.style.setProperty("display", "none", "important");
            }
          }
        }
      }
    });
    if(typeof window.syncStageBounds === "function"){
      requestAnimationFrame(window.syncStageBounds);
    }
  }

  /* ===============================================================
     2. STRICT PLAYBACK-LOCKED 3-ROUND ENGINE (NEVER KILLS PLAYING VIDEO!)
     =============================================================== */
  let warmHost = null;
  let warmIframe = null;
  let warmBooted = false;
  let warmActive = false;
  let pendingWarmPayload = null;
  let warmLevels = [];
  let warmCurLevel = -1;

  let v31SessionId = 0;
  let v34LockedSession = 0;
  let v34LastAutoTabSess = 0;
  let v31StepTimer = null;
  let v34LivePoll = null;
  let v31GraceGiven = false;
  let v31Queue = [];
  let v31Pos = 0;
  let v31StartTs = 0;
  let v31ActiveHls = null;
  let v31CurrentStep = null;
  let v31MetaCleanup = null;
  let lastBlobTabUrl = "";

  function isM3u8Src(s){
    return !!(s && (s.type === "hls" || /\.m3u8(\?|$|#)/i.test(String(s.u || ""))));
  }
  function isHrankerUrl(u){
    return /hranker\.com/i.test(String(u || ""));
  }
  function isMp4Src(s){
    return !!(s && (s.type === "mp4" || /\.mp4(\?|$|#)/i.test(String(s.u || "")) || (isHrankerUrl(s.u) && !isM3u8Src(s))));
  }
  function qRank34(lbl){
    const m = String(lbl || "").match(/(\d{3,4})\s*p?/i);
    const h = m ? parseInt(m[1], 10) : 0;
    if(h === 720) return 1;
    if(h === 480) return 2;
    if(h === 360) return 3;
    if(h === 240) return 4;
    if(h > 720) return 5;
    if(h > 0) return 6;
    return 7;
  }
  function getSavedSpeed(){
    const sel = document.getElementById("spdSel");
    const v = parseFloat((sel && sel.value) || (typeof safeGet === "function" ? safeGet("veer_spd") : "") || "1");
    return (isFinite(v) && v > 0) ? v : 1.0;
  }
  function fmtSpd(r){
    const n = parseFloat(r) || 1;
    return (Number.isInteger(n) ? n.toFixed(1) : String(Number(n.toFixed(2)))) + "x";
  }

  function ensureWarmFrameMounted(){
    if(typeof localProxyAlive === "undefined" || !localProxyAlive || typeof PROXY_BASE !== "string" || !PROXY_BASE) return false;
    const stage = document.getElementById("vstage");
    if(!stage) return false;
    if(!warmHost || !warmHost.isConnected){
      warmHost = document.getElementById("veerWarmHost");
      if(!warmHost){
        warmHost = document.createElement("div");
        warmHost.id = "veerWarmHost";
        warmHost.className = "warm-parked";
        stage.appendChild(warmHost);
      }
    }
    if(!warmIframe || !warmIframe.isConnected){
      warmIframe = document.getElementById("veerWarmFrame");
      if(!warmIframe){
        warmIframe = document.createElement("iframe");
        warmIframe.id = "veerWarmFrame";
        warmIframe.setAttribute("allow", "autoplay; fullscreen; picture-in-picture");
        warmIframe.setAttribute("allowfullscreen", "");
        warmIframe.setAttribute("referrerpolicy", "no-referrer");
        warmIframe.src = PROXY_BASE + "/veer_warm_frame";
        warmHost.appendChild(warmIframe);
      }
    }
    return true;
  }

  function postWarm(msg){
    if(warmIframe && warmIframe.contentWindow){
      try{ warmIframe.contentWindow.postMessage(msg, "*"); return true; }catch(e){}
    }
    return false;
  }

  function clearStepTimersAndListeners(){
    if(v31StepTimer){ clearTimeout(v31StepTimer); v31StepTimer = null; }
    if(v34LivePoll){ clearInterval(v34LivePoll); v34LivePoll = null; }
    v31GraceGiven = false;
    if(typeof v31MetaCleanup === "function"){
      try{ v31MetaCleanup(); }catch(e){}
      v31MetaCleanup = null;
    }
  }

  function stopV31PlaybackOnly(){
    clearStepTimersAndListeners();
    warmActive = false;
    pendingWarmPayload = null;
    warmLevels = [];
    warmCurLevel = -1;
    postWarm({ type: "veer_warm_stop" });
    if(warmHost) warmHost.classList.add("warm-parked");
    if(v31ActiveHls){
      try{ v31ActiveHls.destroy(); }catch(e){}
      v31ActiveHls = null;
    }
    const fslot = document.getElementById("vidFrameSlot");
    if(fslot){ fslot.innerHTML = ""; fslot.classList.add("hidden"); }
    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    if(v){
      try{ v.pause(); v.removeAttribute("src"); v.load(); }catch(e){}
    }
  }

  function stopV31Completely(){
    v31SessionId++;
    v34LockedSession = 0;
    v31Queue = [];
    v31Pos = 0;
    v31CurrentStep = null;
    stopV31PlaybackOnly();
  }

  // Live check: is the active <video> or same-origin iframe <video> ALREADY playing right now?
  function checkLiveVideoPlaying(){
    try{
      const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
      if(v && !v.classList.contains("hidden") && v.currentSrc){
        if(v.videoWidth > 0 || (v.currentTime || 0) >= 0.15 || (!v.paused && v.readyState >= 3)){
          return { ok: true, height: v.videoHeight || 0, eng: (v31CurrentStep && v31CurrentStep.eng === "hlsjs") ? "hlsjs" : "native" };
        }
      }
      const fslot = document.getElementById("vidFrameSlot");
      if(fslot && !fslot.classList.contains("hidden")){
        const ifr = fslot.querySelector("iframe");
        if(ifr && ifr.contentDocument){
          const iv = ifr.contentDocument.getElementById("v") || ifr.contentDocument.querySelector("video");
          if(iv && (iv.videoWidth > 0 || (iv.currentTime || 0) >= 0.15 || (!iv.paused && iv.readyState >= 3))){
            return { ok: true, height: iv.videoHeight || 0, eng: "frame" };
          }
        }
      }
      if(warmActive && warmIframe && warmIframe.contentDocument){
        const wv = warmIframe.contentDocument.getElementById("v");
        if(wv && (wv.videoWidth > 0 || (wv.currentTime || 0) >= 0.15 || (!wv.paused && wv.readyState >= 3))){
          return { ok: true, height: wv.videoHeight || 0, eng: "frame" };
        }
      }
    }catch(e){}
    return { ok: false, height: 0, eng: "" };
  }

  function refreshWarmQualityUI(){
    if(!warmActive || !warmLevels.length) return;
    const grid = document.getElementById("qualGrid");
    const valEl = document.getElementById("qualCurVal");
    const capEl = document.getElementById("qualPopCap");
    if(!grid || warmLevels.length <= 1) return;

    const isAuto = (warmCurLevel === -1);
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    const mk = (lbl, act, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "vp-qual-opt" + (act ? " active" : "");
      b.textContent = lbl;
      b.onclick = (ev) => {
        ev.stopPropagation();
        fn();
        const cls = document.getElementById("qualPopCloseBtn");
        if(cls) cls.click();
      };
      frag.appendChild(b);
    };
    mk("Auto", isAuto, () => {
      warmCurLevel = -1;
      postWarm({ type: "veer_set_level", level: -1 });
      if(capEl) capEl.textContent = "Auto Frame";
      refreshWarmQualityUI();
    });
    const seen = new Set(), uniq = [];
    warmLevels.forEach((lv, i) => {
      const ht = lv.height || 0;
      const lbl = ht ? (ht + "p") : ("L" + (i + 1));
      if(!seen.has(lbl)){ seen.add(lbl); uniq.push({ lbl, idx: i, ht }); }
    });
    uniq.sort((a, b) => b.ht - a.ht);
    uniq.forEach(u => {
      mk(u.lbl, !isAuto && warmCurLevel === u.idx, () => {
        warmCurLevel = u.idx;
        postWarm({ type: "veer_set_level", level: u.idx });
        if(valEl) valEl.textContent = u.lbl;
        if(capEl) capEl.textContent = u.lbl;
        refreshWarmQualityUI();
      });
    });
    grid.appendChild(frag);
  }

  function buildThreeRoundQueue(startIdx, mode){
    const hasProxy = (typeof localProxyAlive !== "undefined" && localProxyAlive);
    const mp4s = [];
    const hlsList = [];

    curSrcs.forEach((s, i) => {
      if(!s || !s.u) return;
      if(isM3u8Src(s)) hlsList.push(i);
      else if(isMp4Src(s)) mp4s.push(i);
    });
    mp4s.sort((a, b) => qRank34(curSrcs[a].q) - qRank34(curSrcs[b].q));

    if(mp4s.includes(startIdx)){
      mp4s.splice(mp4s.indexOf(startIdx), 1);
      mp4s.unshift(startIdx);
    }else if(hlsList.includes(startIdx)){
      hlsList.splice(hlsList.indexOf(startIdx), 1);
      hlsList.unshift(startIdx);
    }

    const q = [];
    const pushStep = (round, eng, srcIdx, useProxy) => {
      const s = curSrcs[srcIdx];
      if(!s || !s.u) return;
      if(useProxy && !hasProxy) return;
      if(eng === "warm-hls" && !hasProxy) return;
      if(eng === "warm-mp4" && !hasProxy) eng = "srcdoc-mp4";
      if(q.some(x => x.round === round && x.eng === eng && x.srcIdx === srcIdx && x.useProxy === useProxy)) return;
      q.push({ round, eng, srcIdx, useProxy, qLabel: s.q || (isM3u8Src(s) ? "HLS" : "MP4") });
    };

    const primaryIsHrankerMp4 = (mp4s.length > 0 && isHrankerUrl(curSrcs[mp4s[0]].u));
    const hasHls = hlsList.length > 0;
    const hasMp4 = mp4s.length > 0;

    // ROUND 1: Fast Frame primary
    if(mode === "native"){
      if(hasMp4) pushStep(1, "native-mp4", mp4s[0], false);
      else if(hasHls) pushStep(1, "hlsjs", hlsList[0], hasProxy);
    }else if(mode === "hlsjs"){
      if(hasHls) pushStep(1, "hlsjs", hlsList[0], hasProxy);
      else if(hasMp4) pushStep(1, "native-mp4", mp4s[0], false);
    }else{
      if(primaryIsHrankerMp4 || (!hasHls && hasMp4)){
        pushStep(1, "warm-mp4", mp4s[0], false);
      }else if(hasHls && hasProxy){
        pushStep(1, "warm-hls", hlsList[0], true);
      }else if(hasMp4){
        pushStep(1, "warm-mp4", mp4s[0], false);
      }else if(hasHls){
        pushStep(1, "hlsjs", hlsList[0], false);
      }
    }

    // ROUND 2: 2nd Frame Try (all qualities) -> HLS.js + Native (all qualities)
    if(hasMp4){
      if(hasProxy) pushStep(2, "warm-mp4", mp4s[0], true);
      pushStep(2, "warm-mp4", mp4s[0], false);
      for(let i = 1; i < mp4s.length; i++){
        pushStep(2, "warm-mp4", mp4s[i], false);
        if(hasProxy) pushStep(2, "warm-mp4", mp4s[i], true);
      }
    }
    if(hasHls && hasProxy){
      hlsList.forEach(idx => {
        pushStep(2, "warm-hls", idx, true);
        pushStep(2, "warm-hls", idx, false);
      });
    }
    if(hasHls){
      hlsList.forEach(idx => {
        if(hasProxy) pushStep(2, "hlsjs", idx, true);
        pushStep(2, "hlsjs", idx, false);
      });
    }
    if(hasMp4){
      mp4s.forEach(idx => {
        pushStep(2, "native-mp4", idx, false);
        if(hasProxy) pushStep(2, "native-mp4", idx, true);
      });
    }

    // ROUND 3: Final Full Pass across all modes & qualities
    if(hasMp4){
      mp4s.forEach(idx => {
        if(hasProxy) pushStep(3, "warm-mp4", idx, true);
        pushStep(3, "warm-mp4", idx, false);
      });
    }
    if(hasHls && hasProxy){
      hlsList.forEach(idx => pushStep(3, "warm-hls", idx, true));
    }
    if(hasHls){
      hlsList.forEach(idx => {
        if(hasProxy) pushStep(3, "hlsjs", idx, true);
        pushStep(3, "hlsjs", idx, false);
      });
    }
    if(hasMp4){
      mp4s.forEach(idx => {
        if(hasProxy) pushStep(3, "native-mp4", idx, true);
        pushStep(3, "native-mp4", idx, false);
      });
    }

    return q;
  }

  function openSmartWatchNewTab(isManualClick){
    if(!Array.isArray(curSrcs) || !curSrcs.length) return;
    if(!isManualClick){
      if(v34LockedSession === v31SessionId || v34LastAutoTabSess === v31SessionId) return;
      v34LastAutoTabSess = v31SessionId;
    }

    const title = (document.getElementById("pTitle") && document.getElementById("pTitle").textContent) || "Veer Watch Player";
    const mp4Obj = curSrcs.find(s => isMp4Src(s));
    const hlsObj = curSrcs.find(s => isM3u8Src(s));
    const mainObj = mp4Obj || hlsObj || curSrcs[0];
    const altObj = (mainObj === mp4Obj) ? hlsObj : mp4Obj;
    if(!mainObj || !mainObj.u) return;

    let watchUrl = mainObj.u;
    if(typeof localProxyAlive !== "undefined" && localProxyAlive && typeof PROXY_BASE === "string" && PROXY_BASE){
      const m = isM3u8Src(mainObj) ? "hls" : "mp4";
      watchUrl = PROXY_BASE + "/veer_warm_frame?src=" + encodeURIComponent(mainObj.u) + "&mode=" + m + "&title=" + encodeURIComponent(title);
      if(altObj && altObj.u) watchUrl += "&alt=" + encodeURIComponent(altObj.u);
    }else if(isMp4Src(mainObj) && typeof Blob !== "undefined" && URL.createObjectURL){
      try{
        if(lastBlobTabUrl){ try{ URL.revokeObjectURL(lastBlobTabUrl); }catch(e){} }
        const esc = (s) => String(s || "").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
        const sO = "<" + "script>";
        const sC = "<" + "/script>";
        const html = [
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>' + esc(title) + '</title>',
          '',
          '</head><body><header>' + esc(title) + '</header><main><video id="v" controls autoplay playsinline preload="auto" controlsList="nodownload" referrerpolicy="no-referrer" src="' + esc(mainObj.u) + '"></video></main>',
          sO + 'const v=document.getElementById("v");v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});' + sC,
          '</body></html>'
        ].join("");
        lastBlobTabUrl = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
        watchUrl = lastBlobTabUrl;
      }catch(e){}
    }

    // Single clean window.open (NO double fallback click that triggers Chrome popup-blocker spam!)
    try{ window.open(watchUrl, "_blank", "noopener"); }catch(e){}
  }

  function extendGraceOnce(mySess, extraMs){
    if(mySess !== v31SessionId || mySess === v34LockedSession || v31GraceGiven || !v31StepTimer) return;
    v31GraceGiven = true;
    clearTimeout(v31StepTimer);
    v31StepTimer = setTimeout(() => {
      if(mySess !== v31SessionId || mySess === v34LockedSession) return;
      const live = checkLiveVideoPlaying();
      if(live.ok){
        const lbl = live.eng === "frame" ? "FRAME" : (live.eng === "hlsjs" ? "HLS" : "NATIVE");
        markStepSuccess(mySess, lbl, live.eng || "frame", live.height);
        return;
      }
      advanceV31Step(mySess, "grace_timeout");
    }, extraMs || 3800);
  }

  function markStepSuccess(mySess, engineLabel, modeKey, heightPx){
    if(mySess !== v31SessionId) return;
    // HARD LOCK THIS SESSION — ZERO FURTHER RETRIES OR MODE SWITCHES!
    v34LockedSession = mySess;
    v31Queue = [];
    clearStepTimersAndListeners();

    const failEl = document.getElementById("vidFail");
    if(failEl) failEl.classList.add("hidden");
    if(typeof setVLoad === "function") setVLoad(false);
    if(typeof mediaVisualReady !== "undefined") mediaVisualReady = true;

    const sec = Math.max(0.05, (performance.now() - v31StartTs) / 1000).toFixed(2);
    const qStr = heightPx > 0 ? (heightPx + "p") : ((v31CurrentStep && v31CurrentStep.qLabel) || "");
    const badge = (qStr && !engineLabel.includes(qStr)) ? `${engineLabel} ${qStr} • ${sec}s` : `${engineLabel} • ${sec}s`;
    if(typeof setVStat === "function") setVStat(badge, false);
    if(typeof markEngineBtn === "function") markEngineBtn(modeKey);
    const qVal = document.getElementById("qualCurVal");
    if(qVal && qStr) qVal.textContent = qStr;
    const sVal = document.getElementById("spdCurVal");
    if(sVal) sVal.textContent = fmtSpd(getSavedSpeed());
    killZeroTimeBar();
    if(typeof window.syncStageBounds === "function") window.syncStageBounds();
  }

  function startLiveSuccessPoll(mySess, fallbackLabel, fallbackMode){
    if(v34LivePoll){ clearInterval(v34LivePoll); v34LivePoll = null; }
    v34LivePoll = setInterval(() => {
      if(mySess !== v31SessionId || mySess === v34LockedSession){
        clearInterval(v34LivePoll); v34LivePoll = null;
        return;
      }
      const live = checkLiveVideoPlaying();
      if(live.ok){
        markStepSuccess(mySess, fallbackLabel, fallbackMode, live.height);
      }
    }, 200);
  }

  function scheduleStepTimeout(mySess, ms, lbl, modeKey){
    v31StepTimer = setTimeout(() => {
      if(mySess !== v31SessionId || mySess === v34LockedSession) return;
      const live = checkLiveVideoPlaying();
      if(live.ok){
        markStepSuccess(mySess, lbl, modeKey, live.height);
        return;
      }
      advanceV31Step(mySess, "step_timeout");
    }, ms);
  }

  function advanceV31Step(mySess, reason){
    // NEVER advance if session changed OR playback already locked!
    if(mySess !== v31SessionId || mySess === v34LockedSession) return;

    // Final safety check before tearing down current step: is it ALREADY playing?
    if(reason !== "start"){
      const live = checkLiveVideoPlaying();
      if(live.ok){
        const lbl = live.eng === "frame" ? "FRAME" : (live.eng === "hlsjs" ? "HLS" : "NATIVE");
        markStepSuccess(mySess, lbl, live.eng || "frame", live.height);
        return;
      }
    }

    stopV31PlaybackOnly();

    if(v31Pos >= v31Queue.length){
      if(typeof setVLoad === "function") setVLoad(false);
      if(typeof setVStat === "function") setVStat("STREAM ERROR", true);
      const f = document.getElementById("vidFail");
      if(f) f.classList.remove("hidden");
      openSmartWatchNewTab(false);
      return;
    }

    const st = v31Queue[v31Pos++];
    v31CurrentStep = st;
    const item = curSrcs[st.srcIdx];
    if(!item || !item.u){
      advanceV31Step(mySess, "empty_src");
      return;
    }
    curSrcIdx = st.srcIdx;

    const tagName = (st.eng.startsWith("warm") || st.eng === "srcdoc-mp4") ? "FRAME" : (st.eng === "hlsjs" ? "HLS" : "NATIVE");
    const statusTxt = `R${st.round} ${tagName} ${st.qLabel || ""}`.trim();
    if(typeof setVLoad === "function") setVLoad(true, statusTxt + "...");
    if(typeof setVStat === "function") setVStat(statusTxt, false);

    const v = typeof getVid === "function" ? getVid() : document.getElementById("vid");
    const rate = getSavedSpeed();
    const stepMs = (st.round === 1) ? 3400 : (st.round === 2 ? 3200 : 3500);

    // --- ENGINE A: PERSISTENT WARM FRAME (veersw3 localhost) ---
    if(st.eng === "warm-mp4" || st.eng === "warm-hls"){
      if(!ensureWarmFrameMounted()){
        advanceV31Step(mySess, "no_warm_host");
        return;
      }
      if(v) v.classList.add("hidden");
      warmHost.classList.remove("warm-parked");
      warmActive = true;
      if(typeof markEngineBtn === "function") markEngineBtn("frame");

      const payload = {
        type: "veer_warm_load",
        runId: mySess,
        src: item.u,
        mode: st.eng === "warm-hls" ? "hls" : "mp4",
        useProxy: !!st.useProxy,
        rate: rate,
        smooth: (typeof antiBufferMode !== "undefined") ? !!antiBufferMode : true
      };
      if(warmBooted) postWarm(payload);
      else pendingWarmPayload = payload;

      const lbl = st.eng === "warm-hls" ? "FRAME HLS" : "FRAME";
      startLiveSuccessPoll(mySess, lbl, "frame");
      scheduleStepTimeout(mySess, stepMs, lbl, "frame");
      return;
    }

    // --- ENGINE B: STANDALONE / EDGEONE SRCDOC FRAME ---
    if(st.eng === "srcdoc-mp4"){
      const fslot = document.getElementById("vidFrameSlot");
      if(!fslot){ advanceV31Step(mySess, "no_fslot"); return; }
      if(v) v.classList.add("hidden");
      if(typeof markEngineBtn === "function") markEngineBtn("frame");

      const esc = String(item.u).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
      const sO = "<" + "script>";
      const sC = "<" + "/script>";
      const docHtml = [
        '<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"></head><body>',
        '<video id="v" controls autoplay playsinline preload="auto" controlsList="nodownload" referrerpolicy="no-referrer" src="' + esc + '"></video>',
        sO + 'const v=document.getElementById("v");let ok=false,pt=null;v.playbackRate=' + rate + ';function win(){if(ok)return;if(v.videoWidth>0||(v.currentTime||0)>=0.15||(!v.paused&&v.readyState>=3)){ok=true;if(pt)clearInterval(pt);parent.postMessage({type:"veer_v31_sd_ok",runId:' + mySess + ',h:v.videoHeight||0},"*");}}v.addEventListener("loadedmetadata",()=>{parent.postMessage({type:"veer_v31_sd_meta",runId:' + mySess + '},"*");win();});v.addEventListener("loadeddata",win);v.addEventListener("canplay",win);v.addEventListener("playing",win);v.addEventListener("timeupdate",win);v.addEventListener("resize",win);v.addEventListener("error",()=>{if(!ok)parent.postMessage({type:"veer_v31_sd_err",runId:' + mySess + '},"*");});pt=setInterval(win,180);v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});' + sC,
        '</body></html>'
      ].join("");

      fslot.innerHTML = "";
      fslot.classList.remove("hidden");
      const ifr = document.createElement("iframe");
      ifr.className = "yt-frame";
      ifr.setAttribute("allow", "autoplay; fullscreen; picture-in-picture");
      ifr.setAttribute("allowfullscreen", "");
      ifr.srcdoc = docHtml;
      fslot.appendChild(ifr);

      startLiveSuccessPoll(mySess, "FRAME", "frame");
      scheduleStepTimeout(mySess, stepMs + 800, "FRAME", "frame");
      return;
    }

    // --- ENGINE C: MAIN <video> HLS.js ---
    if(st.eng === "hlsjs"){
      if(!v || typeof Hls === "undefined" || !Hls.isSupported()){
        advanceV31Step(mySess, "no_hlsjs");
        return;
      }
      v.classList.remove("hidden");
      try{
        v.setAttribute("referrerpolicy", "no-referrer");
        v.setAttribute("controlslist", "nodownload");
        v.defaultMuted = false; v.muted = false; v.volume = 1.0;
      }catch(e){}
      if(typeof markEngineBtn === "function") markEngineBtn("hlsjs");

      const srcUrl = st.useProxy ? (PROXY_BASE + "/proxy?url=" + encodeURIComponent(item.u)) : item.u;
      const smooth = (typeof antiBufferMode !== "undefined") ? !!antiBufferMode : true;
      const h = new Hls({
        enableWorker: true, lowLatencyMode: false, startLevel: 0, startFragPrefetch: true,
        maxBufferLength: smooth ? 50 : 30, maxMaxBufferLength: smooth ? 105 : 65,
        maxBufferSize: 60 * 1000 * 1000, maxBufferHole: 1.0, maxStarvationDelay: 4, maxLoadingDelay: 4,
        abrBandWidthFactor: smooth ? 0.70 : 0.78, abrBandWidthUpFactor: smooth ? 0.55 : 0.65,
        manifestLoadingTimeOut: st.useProxy ? 3400 : 2200, manifestLoadingMaxRetry: 1,
        fragLoadingTimeOut: 14000, fragLoadingMaxRetry: 4
      });
      v31ActiveHls = h;
      if(typeof hlsInst !== "undefined") hlsInst = h;
      h.loadSource(srcUrl);
      h.attachMedia(v);

      const lbl = st.useProxy ? "HLS PROXY" : "HLS";
      const onPlayOk = () => {
        if(mySess !== v31SessionId || mySess === v34LockedSession) return;
        if(v.videoWidth > 0 || (v.currentTime || 0) >= 0.15){
          try{ v.playbackRate = rate; }catch(e){}
          markStepSuccess(mySess, lbl, "hlsjs", v.videoHeight || 0);
          if(typeof attachStallGuard === "function") attachStallGuard(v, h, streamRunId);
          if(typeof renderQualityBar === "function") renderQualityBar();
        }
      };
      ["playing", "loadeddata", "canplay", "timeupdate", "resize"].forEach(ev => v.addEventListener(ev, onPlayOk));
      v31MetaCleanup = () => {
        ["playing", "loadeddata", "canplay", "timeupdate", "resize"].forEach(ev => v.removeEventListener(ev, onPlayOk));
      };

      h.on(Hls.Events.MANIFEST_PARSED, () => {
        if(mySess !== v31SessionId || mySess === v34LockedSession) return;
        extendGraceOnce(mySess, 3800);
        try{ v.playbackRate = rate; }catch(e){}
        if(typeof window.tryPlay === "function") window.tryPlay(v);
        else v.play().catch(() => {});
      });
      h.on(Hls.Events.ERROR, (_e, data) => {
        if(mySess !== v31SessionId || mySess === v34LockedSession || !data || !data.fatal) return;
        if(data.type === Hls.ErrorTypes.MEDIA_ERROR){
          try{ h.recoverMediaError(); return; }catch(e){}
        }
        advanceV31Step(mySess, "hls_fatal");
      });

      startLiveSuccessPoll(mySess, lbl, "hlsjs");
      scheduleStepTimeout(mySess, stepMs, lbl, "hlsjs");
      return;
    }

    // --- ENGINE D: MAIN <video> NATIVE MP4 ---
    if(st.eng === "native-mp4"){
      if(!v){ advanceV31Step(mySess, "no_vid"); return; }
      v.classList.remove("hidden");
      try{
        v.setAttribute("referrerpolicy", "no-referrer");
        v.setAttribute("controlslist", "nodownload");
        v.defaultMuted = false; v.muted = false; v.volume = 1.0;
      }catch(e){}
      if(typeof markEngineBtn === "function") markEngineBtn("native");

      const srcUrl = st.useProxy ? (PROXY_BASE + "/proxy?url=" + encodeURIComponent(item.u)) : item.u;
      const lbl = st.useProxy ? "PROXY MP4" : "NATIVE";
      const onMeta = () => {
        if(mySess !== v31SessionId || mySess === v34LockedSession) return;
        extendGraceOnce(mySess, 3800);
      };
      const onPlayOk = () => {
        if(mySess !== v31SessionId || mySess === v34LockedSession) return;
        if(v.videoWidth > 0 || (v.currentTime || 0) >= 0.15){
          try{ v.playbackRate = rate; }catch(e){}
          markStepSuccess(mySess, lbl, "native", v.videoHeight || 0);
        }
      };
      const onErr = () => {
        if(mySess !== v31SessionId || mySess === v34LockedSession) return;
        advanceV31Step(mySess, "native_err");
      };

      v.addEventListener("loadedmetadata", onMeta);
      ["playing", "loadeddata", "canplay", "timeupdate", "resize"].forEach(ev => v.addEventListener(ev, onPlayOk));
      v.addEventListener("error", onErr);
      v31MetaCleanup = () => {
        v.removeEventListener("loadedmetadata", onMeta);
        ["playing", "loadeddata", "canplay", "timeupdate", "resize"].forEach(ev => v.removeEventListener(ev, onPlayOk));
        v.removeEventListener("error", onErr);
      };

      try{
        v.src = srcUrl;
        v.load();
        if(typeof window.tryPlay === "function") window.tryPlay(v);
        else v.play().catch(() => {});
      }catch(e){
        advanceV31Step(mySess, "native_throw");
        return;
      }

      startLiveSuccessPoll(mySess, lbl, "native");
      scheduleStepTimeout(mySess, stepMs + 600, lbl, "native");
      return;
    }

    advanceV31Step(mySess, "unknown_eng");
  }

  /* 3. HOOK launchPlan */
  if(typeof window.launchPlan === "function"){
    const _oLaunch34 = window.launchPlan;
    window.launchPlan = function(startIdx, mode, skipInitialQbar){
      const item = curSrcs[startIdx];
      if(!item || item.type === "yt" || item.ytId){
        stopV31Completely();
        return _oLaunch34.apply(this, arguments);
      }
      if(typeof stopPlaybackClean === "function"){
        try{ stopPlaybackClean(false); }catch(e){}
      }
      stopV31Completely();
      const failEl = document.getElementById("vidFail");
      if(failEl) failEl.classList.add("hidden");

      const mySess = ++v31SessionId;
      streamRunId++;
      v31StartTs = performance.now();
      v31Queue = buildThreeRoundQueue(startIdx, mode || "frame-first");
      v31Pos = 0;

      if(typeof renderQualityBar === "function") renderQualityBar();
      killZeroTimeBar();
      advanceV31Step(mySess, "start");
    };
  }

  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if(!d || typeof d !== "object") return;
    if(d.type === "veer_warm_booted"){
      warmBooted = true;
      if(pendingWarmPayload){
        const p = pendingWarmPayload;
        pendingWarmPayload = null;
        postWarm(p);
      }
      return;
    }
    if(d.runId && d.runId !== v31SessionId) return;

    if(d.type === "veer_frame_meta" || d.type === "veer_v31_sd_meta"){
      extendGraceOnce(v31SessionId, 3800);
    }else if(d.type === "veer_frame_levels" && Array.isArray(d.levels)){
      warmLevels = d.levels;
      warmCurLevel = typeof d.currentLevel === "number" ? d.currentLevel : -1;
      refreshWarmQualityUI();
    }else if(d.type === "veer_frame_ready" || d.type === "veer_v31_sd_ok"){
      if(Array.isArray(d.levels) && d.levels.length){
        warmLevels = d.levels;
        warmCurLevel = typeof d.currentLevel === "number" ? d.currentLevel : -1;
      }
      const lbl = (d.mode === "hls") ? "FRAME HLS" : "FRAME";
      markStepSuccess(v31SessionId, lbl, "frame", d.height || d.h || 0);
      refreshWarmQualityUI();
    }else if(d.type === "veer_frame_level"){
      if(typeof d.level === "number") warmCurLevel = d.level;
      if(d.height > 0){
        const qVal = document.getElementById("qualCurVal");
        if(qVal) qVal.textContent = d.height + "p";
      }
      refreshWarmQualityUI();
    }else if(d.type === "veer_speed_ack" && d.actual > 0){
      const sVal = document.getElementById("spdCurVal");
      if(sVal) sVal.textContent = fmtSpd(d.actual);
    }else if(d.type === "veer_frame_error" || d.type === "veer_v31_sd_err"){
      if(v34LockedSession === v31SessionId) return; // NEVER interrupt locked video!
      advanceV31Step(v31SessionId, d.reason || "frame_err");
    }
  });

  if(typeof window.setSpeed === "function"){
    const _oSpd34 = window.setSpeed;
    window.setSpeed = function(rate){
      const r = _oSpd34.apply(this, arguments);
      const rv = parseFloat(rate) || getSavedSpeed();
      if(warmActive){
        postWarm({ type: "veer_set_speed", rate: rv });
        const sVal = document.getElementById("spdCurVal");
        if(sVal) sVal.textContent = fmtSpd(rv);
      }else{
        // Also apply playbackRate to srcdoc iframe video if active
        try{
          const ifr = document.querySelector("#vidFrameSlot iframe");
          const iv = ifr && ifr.contentDocument && ifr.contentDocument.getElementById("v");
          if(iv){ iv.playbackRate = rv; const sVal = document.getElementById("spdCurVal"); if(sVal) sVal.textContent = fmtSpd(rv); }
        }catch(e){}
      }
      return r;
    };
  }
  if(typeof window.closePlayer === "function"){
    const _oClose34 = window.closePlayer;
    window.closePlayer = function(){
      stopV31Completely();
      return _oClose34.apply(this, arguments);
    };
  }

  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("#playerModal .vbottom-dock button") : null;
    if(!btn) return;
    const tx = (btn.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    const id = (btn.id || "").toLowerCase();

    if(warmActive){
      if(tx === "-10s"){ ev.preventDefault(); ev.stopPropagation(); postWarm({ type: "veer_seek_rel", delta: -10 }); }
      else if(tx === "+10s"){ ev.preventDefault(); ev.stopPropagation(); postWarm({ type: "veer_seek_rel", delta: 10 }); }
      else if(id === "pipbtn" || tx === "pip" || tx.endsWith(" pip")){ ev.preventDefault(); ev.stopPropagation(); postWarm({ type: "veer_pip" }); }
      else if(id === "abbtn" || tx === "smooth"){
        setTimeout(() => postWarm({ type: "veer_set_smooth", smooth: (typeof antiBufferMode !== "undefined") ? !!antiBufferMode : true }), 30);
      }else if(id === "qualtriggerbtn"){
        setTimeout(refreshWarmQualityUI, 25);
      }
    }else{
      // Mirror -10s / +10s / PiP into srcdoc iframe video too
      try{
        const ifr = document.querySelector("#vidFrameSlot iframe");
        const iv = ifr && ifr.contentDocument && ifr.contentDocument.getElementById("v");
        if(iv){
          if(tx === "-10s"){ ev.preventDefault(); ev.stopPropagation(); iv.currentTime = Math.max(0, (iv.currentTime || 0) - 10); }
          else if(tx === "+10s"){ ev.preventDefault(); ev.stopPropagation(); iv.currentTime = (iv.currentTime || 0) + 10; }
          else if(id === "pipbtn" || tx === "pip" || tx.endsWith(" pip")){
            ev.preventDefault(); ev.stopPropagation();
            if(ifr.contentDocument.pictureInPictureElement) ifr.contentDocument.exitPictureInPicture().catch(() => {});
            else if(iv.requestPictureInPicture) iv.requestPictureInPicture().catch(() => {});
          }
        }
      }catch(e){}
    }
  }, true);

  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("#playerModal button, #playerModal a") : null;
    if(!btn) return;
    const tx = (btn.textContent || "").trim().toLowerCase();
    const id = (btn.id || "").toLowerCase();
    if(tx.includes("open in chrome") || tx.includes("new tab") || id.includes("newtab") || id.includes("openchrome")){
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      openSmartWatchNewTab(true);
    }
  }, true);

  /* ===============================================================
     3. COMPLETE "ALL BATCHES" SCROLL RESTORE ON HOME & AFTER BACK
     =============================================================== */
  let wasOnSubPage = false;

  function isHomeHashNow(){
    const h = String(location.hash || "").trim();
    if(!h || h === "#" || h === "#/" || h === "#home") return true;
    return !/[?&#](b|batch|s|sub|topic)=/i.test(h);
  }

  function wakeAllBatchesHome(fromBack){
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    if(!isHomeHashNow()){
      wasOnSubPage = true;
      return;
    }

    // Unlock any scroll trap on html, body, #app, #main
    document.documentElement.classList.remove("veer-player-lock");
    document.body.classList.remove("veer-player-lock");
    document.documentElement.style.overflow = "";
    document.documentElement.style.height = "";
    document.body.style.overflow = "";
    document.body.style.height = "";
    document.body.style.position = "";

    // Ensure every batch card & grid container is visible (no leftover display:none or max-height clip)
    const root = document.getElementById("app") || document.getElementById("main") || document.body;
    root.querySelectorAll(".grid, .bgrid, .cards, .batch-grid").forEach(g => {
      g.style.overflow = "visible";
      g.style.maxHeight = "none";
      g.style.height = "auto";
    });

    if(fromBack && wasOnSubPage){
      wasOnSubPage = false;
      // Clear any empty search filter & ensure "All Batches" pill is active
      document.querySelectorAll('input[type="search"], input[type="text"]').forEach(inp => {
        if(inp.closest("#playerModal")) return;
        if(inp.value && !inp.value.trim()){
          inp.value = "";
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });

      // If "All Batches" button exists and is NOT active, click it so ALL batches render cleanly
      const allBtn = Array.from(document.querySelectorAll("button")).find(b =>
        !b.closest("#playerModal") && (b.textContent || "").trim().toLowerCase() === "all batches"
      );
      if(allBtn && !allBtn.classList.contains("on") && !allBtn.classList.contains("active")){
        try{ allBtn.click(); }catch(e){}
      }

      // Reset to top cleanly, then wake up any scroll/load-more listeners
      try{ window.scrollTo(0, 0); }catch(e){}
      setTimeout(() => {
        if(!isHomeHashNow()) return;
        try{
          window.dispatchEvent(new Event("resize"));
          window.dispatchEvent(new Event("scroll"));
        }catch(e){}
      }, 100);
    }

    // Trigger any Load More / Show More button if present
    const loadMoreBtn = Array.from(document.querySelectorAll("button")).find(b =>
      !b.closest("#playerModal") && b.offsetParent !== null && /load\s*more|show\s*more|all\s*batches\s*\(/i.test((b.textContent || "").trim())
    );
    if(loadMoreBtn){
      try{ loadMoreBtn.click(); }catch(e){}
    }
  }

  window.addEventListener("hashchange", () => {
    setTimeout(() => wakeAllBatchesHome(true), 35);
    setTimeout(() => wakeAllBatchesHome(false), 220);
  }, { passive: true });
  window.addEventListener("popstate", () => {
    setTimeout(() => wakeAllBatchesHome(true), 45);
    setTimeout(() => wakeAllBatchesHome(false), 240);
  }, { passive: true });

  function bootV34(){
    killZeroTimeBar();
    ensureWarmFrameMounted();
    setTimeout(ensureWarmFrameMounted, 700);
    setTimeout(killZeroTimeBar, 150);
    setTimeout(() => wakeAllBatchesHome(false), 200);

    const dock = document.querySelector("#playerModal .vbottom-dock");
    if(dock && typeof MutationObserver !== "undefined"){
      let t = null;
      new MutationObserver(() => {
        if(t) return;
        t = setTimeout(() => { t = null; killZeroTimeBar(); }, 50);
      }).observe(dock, { childList: true, subtree: true, characterData: true });
    }
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV34, { once: true });
  }else{
    bootV34();
  }
})();
/* VEER_V34_LOCK_HOME_JS_END */
boot();

/* VEER_V40_VER_START */
window.__VEER_BUILD_VER = "v42";
/* VEER_V40_VER_END */
/* VEER_V41_TURBO_FIT_JS_START */
;(function(){
  if(window.__VEER_V41_TURBO_FIT) return;
  window.__VEER_V41_TURBO_FIT = true;

  let v41Raf = 0;

  function fitBannerSafely(){
    const banner = document.getElementById("veerBatchBanner") || document.querySelector(".v33-royal-banner");
    if(!banner || banner.offsetParent === null) return;
    const titleEl = banner.querySelector(".v33-batch-title, .vbb-name");
    if(!titleEl) return;

    const pill = banner.querySelector(".v33-vfb-pill");
    const pillW = pill ? Math.ceil(pill.getBoundingClientRect().width) : 0;
    const cs = getComputedStyle(banner);
    const padX = (parseFloat(cs.paddingLeft) || 14) + (parseFloat(cs.paddingRight) || 11);
    const maxAvail = Math.max(96, Math.floor(banner.clientWidth - pillW - padX - 14));

    const isDesktop = window.innerWidth >= 760;
    const maxPx = isDesktop ? 23 : 16.8;
    const minPx = isDesktop ? 14 : 11;

    titleEl.style.whiteSpace = "nowrap";
    titleEl.style.overflow = "hidden";
    titleEl.style.textOverflow = "ellipsis";
    titleEl.style.fontSize = maxPx + "px";

    let sz = maxPx;
    let guard = 0;
    while(sz > minPx && (titleEl.scrollWidth > Math.min(titleEl.clientWidth || maxAvail, maxAvail) + 1) && guard < 36){
      sz = Math.round((sz - 0.5) * 10) / 10;
      titleEl.style.fontSize = sz + "px";
      guard++;
    }
  }

  function enhanceOverflowAndPerf(){
    const modal = document.getElementById("playerModal");
    if(modal && modal.style.display === "flex") return;

    const root = document.getElementById("app") || document.getElementById("main");
    if(!root) return;

    // 1) Wrap every Class Notes PDF buttons row so PDF 1..PDF 8 NEVER push page wider than 100%
    const btns = root.querySelectorAll("button:not([data-v41p]), a:not([data-v41p])");
    for(let i = 0; i < btns.length; i++){
      const b = btns[i];
      b.dataset.v41p = "1";
      const tx = (b.textContent || "").trim();
      if(/^pdf\s*\d+/i.test(tx) || /\bnotes?\b/i.test(tx) && tx.length < 18){
        const par = b.parentElement;
        if(par && par !== root && !par.classList.contains("v41-pdf-wrap")){
          par.classList.add("v41-pdf-wrap");
        }
      }
      // Mark parent lecture card for CSS content-visibility virtualization
      if(/^▶?\s*play$/i.test(tx)){
        const card = b.closest(".v33-lux-card, .lec, .card");
        if(card && !card.classList.contains("v41-perf-card")){
          card.classList.add("v41-perf-card");
        }
      }
    }

    // 2) Async lazy image decoding on all thumbnails for stutter-free scrolling
    const imgs = root.querySelectorAll("img:not([data-v41img])");
    for(let i = 0; i < imgs.length; i++){
      const im = imgs[i];
      im.dataset.v41img = "1";
      try{
        if(!im.getAttribute("loading")) im.setAttribute("loading", "lazy");
        im.decoding = "async";
      }catch(e){}
    }

    // 3) Re-fit batch banner title inside exact available width
    fitBannerSafely();
  }

  function scheduleV41(){
    if(v41Raf) return;
    v41Raf = requestAnimationFrame(() => {
      v41Raf = 0;
      enhanceOverflowAndPerf();
    });
  }

  function bootV41(){
    scheduleV41();
    setTimeout(scheduleV41, 140);
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(fitBannerSafely).catch(() => {});
    }
    const root = document.getElementById("app") || document.getElementById("main") || document.body;
    if(root && typeof MutationObserver !== "undefined"){
      let mt = null;
      new MutationObserver(() => {
        if(mt) return;
        mt = setTimeout(() => { mt = null; scheduleV41(); }, 90);
      }).observe(root, { childList: true, subtree: true });
    }
    window.addEventListener("resize", scheduleV41, { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(scheduleV41, 120), { passive: true });
    window.addEventListener("hashchange", () => setTimeout(scheduleV41, 60), { passive: true });
    window.addEventListener("pageshow", () => setTimeout(scheduleV41, 60), { passive: true });
  }

  if(document.readyState === "loading"){
    window.addEventListener("DOMContentLoaded", bootV41, { once: true });
  }else{
    bootV41();
  }
})();
/* VEER_V41_TURBO_FIT_JS_END */
