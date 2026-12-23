// Samuel Global – שרת החנות: מוצרים, תמונות, הזמנות. הכול נשמר ב-Netlify Blobs.
const J = (d, s = 200, h = {}) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h } });

const EMPTY = {
  settings: {
    store: "Samuel Global",
    tagline: "יבוא מקביל של מותגים מובילים",
    email: "",
    wa: "",
    pay: "התשלום בהעברה בנקאית או במזומן. ההזמנה נשלחת לטיפול אחרי קבלת התשלום.",
    ship: "משלוח עד הבית תוך 30 ימי עסקים",
    splash: "",
    cats: ["נעליים", "בגדים", "אביזרים"],
  },
  products: [],
};

const clean = (s, n = 300) => String(s ?? "").slice(0, n);
const okKey = (k) => /^[a-z0-9-]{8,80}$/.test(k);

export async function handle(req, store, env) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(\.netlify\/functions\/api|api)/, "") || "/";
  const pass = env("ADMIN_PASSWORD");
  const admin = () => pass && pass.length >= 6 && req.headers.get("x-pass") === pass;
  const deny = () => J({ error: pass ? "סיסמה שגויה" : "לא הוגדרה סיסמת ניהול ב-Netlify (ADMIN_PASSWORD)" }, 401);

  // ---- ציבורי ----
  if (req.method === "GET" && path === "/shop") {
    const d = (await store.get("shop", { type: "json" })) || EMPTY;
    return J(d, 200, { "cache-control": "public, max-age=0, must-revalidate" });
  }
  if (req.method === "GET" && path.startsWith("/img/")) {
    const k = path.slice(5);
    if (!okKey(k)) return new Response("not found", { status: 404 });
    const r = await store.getWithMetadata("img/" + k, { type: "arrayBuffer" });
    if (!r) return new Response("not found", { status: 404 });
    return new Response(r.data, {
      headers: { "content-type": r.metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
    });
  }
  if (req.method === "POST" && path === "/order") {
    let o;
    try { o = await req.json(); } catch { return J({ error: "bad" }, 400); }
    const id = new Date().toISOString().replace(/\D/g, "").slice(2, 14) + "-" + Math.random().toString(36).slice(2, 6);
    const order = {
      id, at: new Date().toISOString(),
      name: clean(o.name, 80), phone: clean(o.phone, 30), address: clean(o.address, 200),
      email: clean(o.email, 100), notes: clean(o.notes, 500), total: Number(o.total) || 0,
      lines: (Array.isArray(o.lines) ? o.lines : []).slice(0, 60).map((l) => ({
        id: clean(l.id, 20), name: clean(l.name, 120), variant: clean(l.variant, 60), size: clean(l.size, 20),
        qty: Math.max(1, Math.min(99, Number(l.qty) || 1)), price: Number(l.price) || 0, img: clean(l.img, 300),
      })),
    };
    if (!order.name || !order.phone || !order.lines.length) return J({ error: "חסרים פרטים" }, 400);
    await store.setJSON("order/" + id, order);
    return J({ ok: true, id });
  }

  // ---- ניהול ----
  if (path === "/login" && req.method === "POST") return admin() ? J({ ok: true }) : deny();
  if (!admin()) return deny();

  if (req.method === "PUT" && path === "/shop") {
    let d;
    try { d = await req.json(); } catch { return J({ error: "bad" }, 400); }
    if (!d || !d.settings || !Array.isArray(d.products)) return J({ error: "bad" }, 400);
    await store.setJSON("shop", { settings: d.settings, products: d.products, saved: new Date().toISOString() });
    return J({ ok: true });
  }
  if (req.method === "POST" && path === "/img") {
    const type = req.headers.get("content-type") || "";
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return J({ error: "סוג קובץ לא נתמך" }, 400);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 4_000_000) return J({ error: "התמונה גדולה מדי" }, 400);
    const k = Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 8);
    await store.set("img/" + k, buf, { metadata: { type } });
    return J({ ok: true, key: k });
  }
  if (req.method === "GET" && path === "/orders") {
    const { blobs } = await store.list({ prefix: "order/" });
    const keys = blobs.map((b) => b.key).sort().reverse().slice(0, 100);
    const orders = (await Promise.all(keys.map((k) => store.get(k, { type: "json" })))).filter(Boolean);
    return J({ orders });
  }
  if (req.method === "DELETE" && path.startsWith("/order/")) {
    await store.delete("order/" + clean(path.slice(7), 40));
    return J({ ok: true });
  }
  return J({ error: "not found" }, 404);
}

export default async (req) => {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore({ name: "samuel-shop", consistency: "strong" });
  return handle(req, store, (k) => Netlify.env.get(k));
};

export const config = { path: "/api/*" };
