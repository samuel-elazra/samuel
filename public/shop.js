"use strict";
const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const ILS = (n) => "₪" + Number(n || 0).toLocaleString("he-IL");
const img = (k) => !k ? "" : /^(data:|https?:|\/)/.test(k) ? k : "/api/img/" + k;
const abs = (u) => new URL(u, location.origin).href;
const ARW = (d) => `<svg class="ic" viewBox="0 0 24 24"><path d="${d}"/></svg>`;

let S = { settings: {}, products: [] }, CAT = "הכול", Q = "", timer;
let cart = []; try { cart = JSON.parse(localStorage.getItem("sg-cart")) || []; } catch {}
const keepCart = () => { try { localStorage.setItem("sg-cart", JSON.stringify(cart)); } catch {} $("#cc").textContent = cart.reduce((s, i) => s + i.qty, 0); };

function toast(m) { const t = $("#toast"); t.textContent = m; t.className = "on"; clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ""), 2000); }

// מידות: "36-45" נפתח ל-36,37...45 ; "S,M,L" נשאר כמו שהוא
function sizes(p) {
  const out = [];
  String(p.sizes || "").split(",").forEach((x) => {
    x = x.trim(); if (!x) return;
    const m = x.match(/^(\d{1,2})\s*[-–—]\s*(\d{1,2})$/);
    if (m && +m[2] > +m[1] && +m[2] - +m[1] <= 25) for (let i = +m[1]; i <= +m[2]; i++) out.push(String(i));
    else out.push(x);
  });
  return [...new Set(out)];
}
const vars = (p) => (p.variants && p.variants.length ? p.variants : [{ name: "", color: "", img: "" }]);
const cover = (p) => img(vars(p).find((v) => v.img)?.img);

// ---------- מסך כניסה ----------
function splash() {
  const sp = $("#splash"); let seen = false; try { seen = sessionStorage.getItem("sg-sp") === "1"; } catch {}
  if (seen || location.hash.length > 2) return;
  if (S.settings.splash) sp.style.backgroundImage = `url("${img(S.settings.splash)}")`;
  else sp.style.background = "radial-gradient(ellipse at 50% 35%,#1B3078,#081540 70%)";
  $("#sp-t").textContent = S.settings.tagline || "";
  sp.hidden = false;
  $("#sp-b").onclick = () => { sp.classList.add("out"); try { sessionStorage.setItem("sg-sp", "1"); } catch {} setTimeout(() => (sp.hidden = true), 650); };
}

// ---------- דף הבית ----------
function home(app) {
  const news = S.products.filter((p) => p.isNew);
  const list = news.length ? news : [...S.products].reverse().slice(0, 6);
  if (list.length && !Q) {
    const sec = el("section", "new in");
    sec.innerHTML = `<div class="sec-h"><h2>חדש <span>בחנות</span></h2></div>`;
    const car = el("div", "car"), tr = el("div", "track"), dots = el("div", "dots");
    list.forEach((p, i) => {
      const s = el("a", "slide"); s.href = "#/p/" + p.id;
      if (cover(p)) { const bg = el("img", "bg"), im = el("img", "fg"); bg.src = im.src = cover(p); bg.alt = ""; im.alt = p.name; if (i) bg.loading = im.loading = "lazy"; s.append(bg, im); }
      s.append(el("span", "badge", "חדש"));
      const cap = el("div", "cap"), t = el("div"); t.append(el("h3", 0, p.name), el("div", "pr", ILS(p.price)));
      cap.append(t, el("span", "btn", "לצפייה במוצר")); s.append(cap); tr.append(s);
      const d = el("button"); d.setAttribute("aria-label", "מוצר " + (i + 1)); d.onclick = () => go(i); dots.append(d);
    });
    let cur = 0;
    const go = (i) => { cur = (i + list.length) % list.length; tr.scrollTo({ left: -cur * (tr.clientWidth + 14), behavior: "smooth" }); mark(); };
    const mark = () => [...dots.children].forEach((d, i) => d.classList.toggle("on", i === cur));
    tr.addEventListener("scroll", () => { clearTimeout(tr.t); tr.t = setTimeout(() => { const w = tr.clientWidth + 14; cur = Math.round(Math.abs(tr.scrollLeft) / w); mark(); }, 80); }, { passive: true });
    if (list.length > 1) {
      const p = el("button", "arw p"); p.innerHTML = ARW("M9 6l6 6-6 6"); p.setAttribute("aria-label", "הקודם"); p.onclick = () => { go(cur - 1); restart(); };
      const n = el("button", "arw n"); n.innerHTML = ARW("M15 6l-6 6 6 6"); n.setAttribute("aria-label", "הבא"); n.onclick = () => { go(cur + 1); restart(); };
      car.append(p, n);
    }
    car.prepend(tr); sec.append(car); if (list.length > 1) sec.append(dots); app.append(sec); mark();
    const restart = () => { clearInterval(timer); if (list.length > 1 && !matchMedia("(prefers-reduced-motion:reduce)").matches) timer = setInterval(() => { if (!document.hidden && $(".track")) go(cur + 1); }, 4500); };
    car.onmouseenter = () => clearInterval(timer); car.onmouseleave = restart; tr.addEventListener("touchstart", () => clearInterval(timer), { passive: true });
    restart();
  }
  // קטלוג
  const sec = el("section", "cat in"); sec.id = "catalog";
  sec.append(Object.assign(el("div", "sec-h"), { innerHTML: "<h2>כל <span>המוצרים</span></h2>" }));
  const tabs = el("div", "tabs");
  ["הכול", ...(S.settings.cats || [])].forEach((c) => { const b = el("button", c === CAT ? "on" : "", c); b.onclick = () => { CAT = c; route(); }; tabs.append(b); });
  sec.append(tabs);
  const q = Q.replace(/^מק["״']?ט\s*/, "").trim();
  const items = S.products.filter((p) => (CAT === "הכול" || p.cat === CAT) && (!q || String(p.id) === q || (p.name + " " + p.cat).toLowerCase().includes(q.toLowerCase())));
  const g = el("div", "grid");
  items.forEach((p) => {
    const a = el("a", "card"); a.href = "#/p/" + p.id;
    const im = el("div", "im"); if (cover(p)) { const i = el("img"); i.src = cover(p); i.alt = p.name; i.loading = "lazy"; im.append(i); }
    if (p.isNew) im.append(el("span", "badge", "חדש"));
    const bd = el("div", "bd"); bd.append(el("h3", 0, p.name), el("div", "pr", ILS(p.price)));
    const meta = el("div", "meta"), sw = el("div", "sw");
    vars(p).filter((v) => v.color).slice(0, 6).forEach((v) => { const i = el("i"); i.style.background = v.color; i.title = v.name; sw.append(i); });
    meta.append(sw, el("span", 0, "מק״ט " + p.id)); bd.append(meta); a.append(im, bd); g.append(a);
  });
  sec.append(items.length ? g : el("div", "empty", S.products.length ? "לא נמצאו מוצרים. נסו חיפוש אחר." : "המוצרים יופיעו כאן בקרוב."));
  app.append(sec);
}

// ---------- דף מוצר ----------
function product(app, id) {
  const p = S.products.find((x) => String(x.id) === String(id));
  if (!p) { app.append(el("div", "empty in", "המוצר לא נמצא.")); return; }
  document.title = p.name + " – Samuel Global";
  const V = vars(p), Z = sizes(p); let vi = 0, sz = Z.length === 1 ? Z[0] : "", qty = 1;
  const w = el("section", "pp in"), back = el("button", "back"); back.innerHTML = ARW("M9 6l6 6-6 6") + "חזרה לחנות"; back.onclick = () => (history.length > 1 ? history.back() : (location.hash = "#/"));
  const g = el("div", "pg"), left = el("div"), pim = el("div", "pimg"), big = el("img"); big.alt = p.name; pim.append(big); left.append(pim);
  const th = el("div", "thumbs"); left.append(th);
  const pi = el("div", "pi"); pi.append(el("h1", 0, p.name), el("div", "pr", ILS(p.price)), el("div", "sku", "מק״ט " + p.id));
  if (p.desc) pi.append(el("p", "desc", p.desc));
  const cl = el("div", "lbl"), cols = el("div", "colors");
  const sl = el("div", "lbl"), szs = el("div", "sizes");
  const show = () => {
    const v = V[vi]; if (v.img) { big.src = img(v.img); pim.hidden = false; } else pim.hidden = !cover(p);
    if (!v.img && cover(p)) big.src = cover(p);
    cl.innerHTML = "דוגמה: "; cl.append(el("span", 0, v.name || ""));
    [...cols.children].forEach((b, i) => b.classList.toggle("on", i === vi)); [...th.children].forEach((b, i) => b.classList.toggle("on", +b.dataset.i === vi));
    sl.innerHTML = "מידה: "; sl.append(el("span", 0, sz || "בחרו מידה")); [...szs.children].forEach((b) => b.classList.toggle("on", b.textContent === sz));
  };
  if (V.length > 1 || V[0].name) {
    V.forEach((v, i) => {
      const b = el("button"); b.title = v.name; b.setAttribute("aria-label", "דוגמה " + (v.name || i + 1));
      if (v.color) b.style.background = v.color; else if (v.img) b.style.backgroundImage = `url("${img(v.img)}")`;
      b.onclick = () => { vi = i; show(); }; cols.append(b);
      if (v.img) { const t = el("button"); t.dataset.i = i; const ti = el("img"); ti.src = img(v.img); ti.alt = v.name; ti.loading = "lazy"; t.append(ti); t.onclick = () => { vi = i; show(); }; th.append(t); }
    });
    pi.append(cl, cols);
  }
  if (th.children.length < 2) th.hidden = true;
  if (Z.length) { Z.forEach((z) => { const b = el("button", 0, z); b.onclick = () => { sz = z; szs.classList.remove("err"); show(); }; szs.append(b); }); pi.append(sl, szs); }
  const qt = el("div", "qty"), mi = el("button", 0, "−"), qn = el("span", 0, "1"), pl = el("button", 0, "+");
  mi.setAttribute("aria-label", "פחות"); pl.setAttribute("aria-label", "יותר");
  mi.onclick = () => { qty = Math.max(1, qty - 1); qn.textContent = qty; }; pl.onclick = () => { qty = Math.min(20, qty + 1); qn.textContent = qty; };
  qt.append(pl, qn, mi);
  const add = el("button", "btn", "הוספה לסל");
  add.onclick = () => {
    if (Z.length && !sz) { szs.classList.add("err"); toast("יש לבחור מידה"); return; }
    const v = V[vi], k = [p.id, vi, sz].join("|"), ex = cart.find((c) => c.k === k);
    if (ex) ex.qty += qty; else cart.push({ k, id: p.id, name: p.name, variant: v.name || "", size: sz, qty, price: Number(p.price) || 0, img: v.img || vars(p).find((x) => x.img)?.img || "" });
    keepCart(); toast("נוסף לסל ✓");
  };
  const row = el("div", "addrow"); row.append(qt, add); pi.append(row);
  const go = el("a", "btn o w", "מעבר לסל ולהזמנה"); go.href = "#/cart"; go.style.marginTop = "10px"; pi.append(go);
  if (S.settings.ship) pi.append(el("div", "note", "🚚 " + S.settings.ship));
  g.append(left, pi); w.append(back, g); app.append(w); show();
}

// ---------- סל והזמנה ----------
function cartPage(app) {
  const w = el("section", "cp in"); w.append(el("h1", 0, "הסל שלי"));
  if (!cart.length) { w.append(el("div", "empty", "הסל ריק.")); const b = el("a", "btn", "לחנות"); b.href = "#/"; w.append(b); app.append(w); return; }
  const g = el("div", "cg"), box = el("div", "box");
  const total = () => cart.reduce((s, i) => s + i.qty * i.price, 0);
  cart.forEach((i) => {
    const r = el("div", "ci"), im = el("img"); im.alt = ""; if (i.img) im.src = img(i.img);
    const t = el("div", "t"); t.append(el("b", 0, i.name), el("small", 0, [i.variant && "דוגמה: " + i.variant, i.size && "מידה: " + i.size, "כמות: " + i.qty, "מק״ט " + i.id].filter(Boolean).join(" · ")));
    const x = el("button", "rm", "הסר"); x.onclick = () => { cart = cart.filter((c) => c !== i); keepCart(); route(); };
    r.append(im, t, el("b", 0, ILS(i.qty * i.price)), x); box.append(r);
  });
  const tt = el("div", "tot"); tt.append(el("span", 0, "סה״כ"), el("span", 0, ILS(total()))); box.append(tt);
  const fb = el("div", "box"), f = el("form", "form"); f.noValidate = true;
  f.append(el("h2", 0, "פרטים למשלוח"));
  const F = {}; [["name", "שם מלא", "text", "name"], ["phone", "טלפון", "tel", "tel"], ["address", "כתובת למשלוח (עיר, רחוב ומספר)", "text", "street-address"], ["email", "מייל (לא חובה)", "email", "email"]].forEach(([k, l, t, ac]) => { const i = el("input"); i.type = t; i.placeholder = l; i.setAttribute("aria-label", l); i.autocomplete = ac; F[k] = i; f.append(i); });
  const nt = el("textarea"); nt.rows = 2; nt.placeholder = "הערות (לא חובה)"; F.notes = nt; f.append(nt);
  const msg = el("div", "msg"), send = el("button", "btn w", "שליחת ההזמנה"); send.type = "submit";
  f.append(msg, send);
  if (S.settings.pay) f.append(el("div", "note", S.settings.pay));
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!F.name.value.trim() || !F.phone.value.trim() || !F.address.value.trim()) { msg.textContent = "נא למלא שם, טלפון וכתובת"; return; }
    msg.textContent = ""; send.disabled = true; send.textContent = "שולח…";
    const lines = cart.map((i) => ({ ...i }));
    const text = lines.map((i, n) => `${n + 1}. ${i.name} | מק״ט ${i.id}${i.variant ? " | דוגמה: " + i.variant : ""}${i.size ? " | מידה: " + i.size : ""} | כמות: ${i.qty} | ${ILS(i.qty * i.price)}\n   תמונה: ${i.img ? abs(img(i.img)) : "-"}\n   דף המוצר: ${abs("/#/p/" + i.id)}`).join("\n\n") + `\n\nסה״כ: ${ILS(total())}`;
    const body = new URLSearchParams({ "form-name": "order", name: F.name.value, phone: F.phone.value, email: F.email.value, address: F.address.value, notes: F.notes.value, order: text, total: ILS(total()) });
    const r1 = fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body }).then((r) => r.ok).catch(() => false);
    const r2 = fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: F.name.value, phone: F.phone.value, email: F.email.value, address: F.address.value, notes: F.notes.value, total: total(), lines }) }).then((r) => r.ok).catch(() => false);
    const [a, b] = S.demo ? [true, true] : await Promise.all([r1, r2]);
    if (a || b) {
      cart = []; keepCart(); app.textContent = "";
      const d = el("section", "done in"); d.append(el("h1", 0, "ההזמנה התקבלה ✓"), el("p", 0, "תודה " + F.name.value + "! ניצור איתך קשר בהקדם."));
      if (S.settings.pay) d.append(el("p", "note", S.settings.pay));
      const h = el("a", "btn", "חזרה לחנות"); h.href = "#/"; d.append(h); app.append(d); scrollTo(0, 0);
    } else {
      send.disabled = false; send.textContent = "שליחת ההזמנה";
      msg.textContent = "השליחה נכשלה. נסו שוב" + (S.settings.wa ? " או שלחו בוואטסאפ." : ".");
    }
  };
  fb.append(f);
  if (S.settings.wa) {
    const wa = el("a", "btn o w", "או: שליחת ההזמנה בוואטסאפ"); wa.style.marginTop = "10px"; wa.target = "_blank"; wa.rel = "noopener";
    wa.onclick = () => { wa.href = "https://wa.me/" + String(S.settings.wa).replace(/\D/g, "").replace(/^0/, "972") + "?text=" + encodeURIComponent("שלום, אני רוצה להזמין:\n" + cart.map((i) => `- ${i.name} (מק״ט ${i.id}${i.variant ? ", " + i.variant : ""}${i.size ? ", מידה " + i.size : ""}) × ${i.qty}`).join("\n") + "\nסה״כ: " + ILS(total())); };
    fb.append(wa);
  }
  g.append(box, fb); w.append(g); app.append(w);
}

// ---------- ניתוב ----------
function route() {
  clearInterval(timer);
  const app = $("#app"); app.textContent = ""; document.title = (S.settings.store || "Samuel Global") + " – יבוא מקביל של מותגים";
  const h = location.hash.replace(/^#\/?/, "");
  if (h.startsWith("p/")) product(app, decodeURIComponent(h.slice(2)));
  else if (h === "cart") cartPage(app);
  else home(app);
}
let lastHash = location.hash;
addEventListener("hashchange", () => { route(); if (!/^#\/?$/.test(location.hash) || !/^#\/p\//.test(lastHash)) scrollTo(0, 0); lastHash = location.hash; });
$("#q").addEventListener("input", (e) => { Q = e.target.value.trim(); if (location.hash.length > 2 && location.hash !== "#/") location.hash = "#/"; else route(); });
$("#yr").textContent = new Date().getFullYear();

(async () => {
  try { const r = await fetch("/api/shop", { cache: "no-store" }); if (!r.ok) throw 0; S = await r.json(); }
  catch { if (window.DEMO) { S = window.DEMO; S.demo = true; } }
  S.settings = S.settings || {}; S.products = S.products || [];
  $("#ft").textContent = S.settings.ship || "";
  keepCart(); route(); splash();
})();
