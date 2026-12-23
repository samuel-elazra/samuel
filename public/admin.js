"use strict";
const $ = (s) => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const img = (k) => !k ? "" : /^(data:|https?:|\/)/.test(k) ? k : "/api/img/" + k;
const ILS = (n) => "₪" + Number(n || 0).toLocaleString("he-IL");
let PASS = ""; try { PASS = sessionStorage.getItem("sg-pass") || ""; } catch {}
let D = null, TAB = "p", dirty = false;
const toast = (m) => { const t = $("#toast"); t.textContent = m; t.className = "on"; clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ""), 2200); };
const api = (path, o = {}) => fetch("/api" + path, { ...o, headers: { ...(o.headers || {}), "x-pass": PASS } });
addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

function field(label, input, cls) { const l = el("label", cls); l.append(label, input); return l; }
function inp(v, fn, type = "text") { const i = el("input"); i.type = type; i.value = v ?? ""; i.oninput = () => { fn(i.value); dirty = true; }; return i; }

// הקטנת תמונה לפני העלאה (עד 1400 פיקסלים) כדי שהאתר יישאר מהיר
function shrink(file, max = 1400) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => (b ? res(b) : rej()), "image/jpeg", 0.82); };
    i.onerror = () => rej(new Error("לא הצלחתי לקרוא את התמונה. נסו JPG או PNG."));
    i.src = u;
  });
}
async function upload(file) {
  const b = await shrink(file);
  const r = await api("/img", { method: "POST", headers: { "content-type": "image/jpeg" }, body: b });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || "ההעלאה נכשלה"); return j.key;
}
function picker(cb) { const i = el("input"); i.type = "file"; i.accept = "image/*"; i.onchange = async () => { if (!i.files[0]) return; toast("מעלה תמונה…"); try { cb(await upload(i.files[0])); dirty = true; toast("התמונה הועלתה ✓"); } catch (e) { alert(e.message || "ההעלאה נכשלה"); } }; i.click(); }

// ---------- כניסה ----------
function login(err) {
  const a = $("#ad"); a.textContent = "";
  const b = el("div", "box"); b.style.cssText = "max-width:380px;margin:12vh auto 0;text-align:center";
  const lg = el("img"); lg.src = "logo-v.svg"; lg.alt = "Samuel Global"; lg.style.cssText = "width:220px;margin:0 auto 18px";
  const p = el("input"); p.type = "password"; p.placeholder = "סיסמת ניהול"; p.autocomplete = "current-password";
  const m = el("div", "msg", err || ""), g = el("button", "btn w", "כניסה"); g.style.marginTop = "10px";
  const go = async () => { PASS = p.value; const r = await api("/login", { method: "POST" }).catch(() => null); if (r && r.ok) { try { sessionStorage.setItem("sg-pass", PASS); } catch {} load(); } else { const j = r ? await r.json().catch(() => ({})) : {}; m.textContent = j.error || "אין חיבור לשרת"; } };
  g.onclick = go; p.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  b.append(lg, el("h2", 0, "ניהול החנות"), p, m, g); a.append(b); p.focus();
}
async function load() {
  const r = await fetch("/api/shop", { cache: "no-store" }); D = await r.json();
  D.settings.cats = D.settings.cats || []; D.products = D.products || []; render();
}
async function save() {
  const s = $("#sv"); s.textContent = "שומר…";
  const r = await api("/shop", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(D) }).catch(() => null);
  if (r && r.ok) { dirty = false; s.textContent = "נשמר ✓ השינויים כבר באתר"; toast("נשמר ✓"); }
  else if (r && r.status === 401) login("הסיסמה השתנתה. היכנסו שוב.");
  else s.textContent = "השמירה נכשלה. בדקו את החיבור ונסו שוב.";
}

// ---------- מסך ראשי ----------
function render() {
  const a = $("#ad"); a.textContent = "";
  const top = el("div", "top"), lg = el("img"); lg.src = "logo-h.svg"; lg.alt = "Samuel Global";
  const site = el("a", "btn o sm", "לצפייה באתר ↗"); site.href = "/"; site.target = "_blank";
  top.append(lg, site); a.append(top);
  const tabs = el("div", "atabs");
  [["p", "מוצרים"], ["s", "הגדרות ומסך כניסה"], ["o", "הזמנות"]].forEach(([k, t]) => { const b = el("button", TAB === k ? "on" : "", t); b.onclick = () => { TAB = k; render(); }; tabs.append(b); });
  a.append(tabs);
  const body = el("div"); a.append(body);
  if (TAB === "p") products(body); else if (TAB === "s") settings(body); else orders(body);
  if (TAB !== "o") { const bar = el("div", "bar"), sv = el("button", "btn", "💾 שמירה ופרסום באתר"); sv.onclick = save; const st = el("div", "st"); st.id = "sv"; bar.append(sv, st); a.append(bar); }
}

function products(b) {
  const add = el("button", "btn", "➕ מוצר חדש");
  add.onclick = () => { const id = Math.max(100, ...D.products.map((p) => +p.id || 0)) + 1; const p = { id, name: "", cat: D.settings.cats[0] || "", price: "", sizes: "", desc: "", isNew: true, variants: [{ name: "", color: "#000000", img: "" }] }; D.products.unshift(p); dirty = true; edit(p); };
  b.append(add, el("p", "note", `${D.products.length} מוצרים. לחצו על מוצר כדי לערוך אותו.`));
  D.products.forEach((p, i) => {
    const r = el("div", "row"), c = p.variants?.find((v) => v.img);
    if (c) { const im = el("img"); im.src = img(c.img); im.alt = ""; r.append(im); } else r.append(el("div", "ph"));
    const t = el("div", "t"); t.append(el("b", 0, p.name || "(ללא שם)"), el("small", 0, `מק״ט ${p.id} · ${ILS(p.price)} · ${p.cat || ""} · ${(p.variants || []).length} דוגמאות${p.isNew ? " · ★ חדש" : ""}`));
    const e = el("button", "btn sm", "עריכה"); e.onclick = () => edit(p);
    const up = el("button", "btn o sm", "↑"); up.title = "להזיז למעלה"; up.onclick = () => { if (i) { [D.products[i - 1], D.products[i]] = [D.products[i], D.products[i - 1]]; dirty = true; render(); } };
    r.append(t, up, e); b.append(r);
  });
}

function edit(p) {
  const a = $("#ad"); a.textContent = ""; scrollTo(0, 0);
  const back = el("button", "back", "→ חזרה לרשימת המוצרים"); back.onclick = render; a.append(back, el("h2", 0, p.name ? "עריכת מוצר: " + p.name : "מוצר חדש"));
  const f = el("div", "f");
  f.append(field("שם המוצר", inp(p.name, (v) => (p.name = v))), field("מחיר ללקוח (₪)", inp(p.price, (v) => (p.price = v === "" ? "" : +v), "number")));
  const cs = el("select"); D.settings.cats.forEach((c) => { const o = el("option", 0, c); o.selected = c === p.cat; cs.append(o); }); if (!p.cat && D.settings.cats[0]) p.cat = D.settings.cats[0]; cs.onchange = () => { p.cat = cs.value; dirty = true; };
  f.append(field("קטגוריה (מוסיפים קטגוריות בהגדרות)", cs), field("מידות: טווח כמו 36-45, או S,M,L. ריק = בלי מידה", inp(p.sizes, (v) => (p.sizes = v))));
  const ds = el("textarea"); ds.rows = 3; ds.value = p.desc || ""; ds.oninput = () => { p.desc = ds.value; dirty = true; }; f.append(field("תיאור (לא חובה)", ds, "full"));
  const nw = el("input"); nw.type = "checkbox"; nw.checked = !!p.isNew; nw.onchange = () => { p.isNew = nw.checked; dirty = true; };
  const nl = el("label", "chk full"); nl.append(nw, "להציג בפס \"חדש בחנות\" בראש האתר"); f.append(nl);
  a.append(f, el("h3", 0, "דוגמאות / צבעים"), el("p", "note", "לכל דוגמה: תמונה, שם (למשל: לבן) וצבע לעיגול. הלקוח בוחר דוגמה בדף המוצר."));
  const vw = el("div"); a.append(vw);
  const drawV = () => {
    vw.textContent = ""; p.variants = p.variants || [];
    p.variants.forEach((v, i) => {
      const r = el("div", "var"), pic = el("div", "pic", v.img ? "" : "📷 בחרו תמונה");
      if (v.img) pic.style.backgroundImage = `url("${img(v.img)}")`;
      pic.onclick = () => picker((k) => { v.img = k; drawV(); });
      const col = el("input"); col.type = "color"; col.value = v.color || "#000000"; col.oninput = () => { v.color = col.value; dirty = true; }; col.title = "צבע העיגול";
      const del = el("button", "btn o sm", "מחיקה"); del.onclick = () => { if (p.variants.length > 1 || confirm("למחוק את הדוגמה היחידה?")) { p.variants.splice(i, 1); dirty = true; drawV(); } };
      r.append(pic, field("שם הדוגמה", inp(v.name, (x) => (v.name = x))), col, del); vw.append(r);
    });
    const ad = el("button", "btn o", "➕ הוספת דוגמה"); ad.onclick = () => { p.variants.push({ name: "", color: "#ffffff", img: "" }); dirty = true; drawV(); }; vw.append(ad);
  };
  drawV();
  const bar = el("div", "bar"), sv = el("button", "btn", "💾 שמירה ופרסום באתר"), st = el("div", "st"); st.id = "sv";
  sv.onclick = () => { if (!p.name.trim()) { st.textContent = "חסר שם למוצר"; return; } save(); };
  const del = el("button", "btn o", "מחיקת המוצר"); del.onclick = () => { if (confirm("למחוק את המוצר \"" + (p.name || "") + "\"? אחרי השמירה הוא יירד מהאתר.")) { D.products = D.products.filter((x) => x !== p); dirty = true; render(); save(); } };
  bar.append(sv, del, st); a.append(bar);
}

function settings(b) {
  const s = D.settings, f = el("div", "f");
  f.append(field("שם החנות", inp(s.store, (v) => (s.store = v))), field("משפט במסך הכניסה", inp(s.tagline, (v) => (s.tagline = v))));
  f.append(field("וואטסאפ להזמנות (למשל 0521234567). ריק = בלי כפתור", inp(s.wa, (v) => (s.wa = v), "tel")), field("הערת משלוח", inp(s.ship, (v) => (s.ship = v))));
  const pay = el("textarea"); pay.rows = 3; pay.value = s.pay || ""; pay.oninput = () => { s.pay = pay.value; dirty = true; }; f.append(field("הוראות תשלום ללקוח", pay, "full"));
  b.append(f, el("h3", 0, "תמונת מסך הכניסה"), el("p", "note", "תמונה גדולה לרוחב. הלוגו יופיע מעליה."));
  const sp = el("div", "pic"); sp.style.cssText = "width:100%;max-width:420px;aspect-ratio:16/9;border-radius:8px;background:#0A1746 center/cover;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--mute)";
  if (s.splash) sp.style.backgroundImage = `url("${img(s.splash)}")`; else sp.textContent = "📷 בחרו תמונה";
  sp.onclick = () => picker((k) => { s.splash = k; render(); }); b.append(sp);
  if (s.splash) { const r = el("button", "btn o sm", "הסרת התמונה"); r.style.marginTop = "8px"; r.onclick = () => { s.splash = ""; dirty = true; render(); }; b.append(r); }
  b.append(el("h3", 0, "קטגוריות"));
  s.cats.forEach((c, i) => { const r = el("div", "row"), t = el("div", "t", c), d = el("button", "btn o sm", "מחיקה"); d.onclick = () => { s.cats.splice(i, 1); dirty = true; render(); }; r.append(t, d); b.append(r); });
  const nr = el("div", "row"), ni = el("input"); ni.placeholder = "קטגוריה חדשה"; const nb = el("button", "btn sm", "הוספה");
  nb.onclick = () => { const v = ni.value.trim(); if (v && !s.cats.includes(v)) { s.cats.push(v); dirty = true; render(); } }; nr.append(ni, nb); b.append(nr);
}

async function orders(b) {
  b.append(el("p", "note", "טוען הזמנות…"));
  const r = await api("/orders").catch(() => null); b.textContent = "";
  if (!r || !r.ok) { b.append(el("p", "msg", "לא הצלחתי לטעון הזמנות.")); return; }
  const { orders } = await r.json();
  if (!orders.length) { b.append(el("p", "empty", "עוד אין הזמנות.")); return; }
  orders.forEach((o) => {
    const c = el("div", "ord");
    c.append(el("b", 0, `${o.name} · ${o.phone} · ${ILS(o.total)}`), el("div", "note", `${new Date(o.at).toLocaleString("he-IL")} · ${o.address}${o.email ? " · " + o.email : ""}${o.notes ? " · הערות: " + o.notes : ""}`));
    o.lines.forEach((l) => { const r = el("div", "l"), im = el("img"); im.alt = ""; if (l.img) im.src = img(l.img); r.append(im, el("span", 0, `${l.name} · מק״ט ${l.id}${l.variant ? " · " + l.variant : ""}${l.size ? " · מידה " + l.size : ""} · כמות ${l.qty}`)); c.append(r); });
    const d = el("button", "btn o sm", "מחיקת ההזמנה"); d.style.marginTop = "8px"; d.onclick = async () => { if (confirm("למחוק את ההזמנה מהרשימה?")) { await api("/order/" + o.id, { method: "DELETE" }); render(); } };
    c.append(d); b.append(c);
  });
}

PASS ? api("/login", { method: "POST" }).then((r) => (r.ok ? load() : login())).catch(() => login("אין חיבור לשרת")) : login();
