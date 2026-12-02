// CRUD Katalog Buku: REST API + tampilan web, tanpa dependency.
// Jalankan: node server.js  → buka http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const DB = path.join(__dirname, "data.json");

// ---------- Penyimpanan (file JSON) ----------
let buku = [];
try { buku = JSON.parse(fs.readFileSync(DB, "utf8")); } catch { buku = [
  { id: 1, judul: "Laskar Pelangi", penulis: "Andrea Hirata", tahun: 2005, status: "sudah dibaca" },
  { id: 2, judul: "Bumi Manusia", penulis: "Pramoedya Ananta Toer", tahun: 1980, status: "ingin dibaca" },
]; }
const simpan = () => fs.writeFileSync(DB, JSON.stringify(buku, null, 2));
const nextId = () => buku.reduce((m, b) => Math.max(m, b.id), 0) + 1;

// ---------- Validasi ----------
const STATUS = ["ingin dibaca", "sedang dibaca", "sudah dibaca"];
function validasi(d) {
  const judul = String(d.judul || "").trim();
  const penulis = String(d.penulis || "").trim();
  const tahun = Number(d.tahun);
  const status = d.status || "ingin dibaca";
  if (!judul) return { error: "Judul wajib diisi." };
  if (!penulis) return { error: "Penulis wajib diisi." };
  if (!Number.isInteger(tahun) || tahun < 1000 || tahun > 2100) return { error: "Tahun tidak valid." };
  if (!STATUS.includes(status)) return { error: "Status harus salah satu dari: " + STATUS.join(", ") };
  return { data: { judul, penulis, tahun, status } };
}

// ---------- Helper HTTP ----------
const kirim = (res, code, obj) => {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
};
const bacaBody = (req) => new Promise((ok, gagal) => {
  let s = "";
  req.on("data", (c) => { s += c; if (s.length > 1e6) req.destroy(); });
  req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch { gagal(new Error("JSON tidak valid")); } });
});

// ---------- Router API ----------
async function api(req, res, url) {
  const m = url.pathname.match(/^\/api\/buku(?:\/(\d+))?$/);
  if (!m) return kirim(res, 404, { error: "Endpoint tidak ditemukan." });
  const id = m[1] ? Number(m[1]) : null;
  try {
    if (!id && req.method === "GET") {
      const q = (url.searchParams.get("q") || "").toLowerCase();
      return kirim(res, 200, buku.filter((b) => !q || (b.judul + " " + b.penulis).toLowerCase().includes(q)));
    }
    if (!id && req.method === "POST") {
      const v = validasi(await bacaBody(req));
      if (v.error) return kirim(res, 400, v);
      const baru = { id: nextId(), ...v.data };
      buku.push(baru); simpan();
      return kirim(res, 201, baru);
    }
    const b = buku.find((x) => x.id === id);
    if (id && !b) return kirim(res, 404, { error: "Buku tidak ditemukan." });
    if (id && req.method === "GET") return kirim(res, 200, b);
    if (id && req.method === "PUT") {
      const v = validasi(await bacaBody(req));
      if (v.error) return kirim(res, 400, v);
      Object.assign(b, v.data); simpan();
      return kirim(res, 200, b);
    }
    if (id && req.method === "DELETE") {
      buku = buku.filter((x) => x.id !== id); simpan();
      return kirim(res, 200, { pesan: "Terhapus", id });
    }
    kirim(res, 405, { error: "Method tidak diizinkan." });
  } catch (e) { kirim(res, 400, { error: e.message }); }
}

// ---------- Tampilan web ----------
const HTML = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Katalog Buku</title>
<style>
:root{--bg:#f6f4ef;--card:#fff;--tx:#1d2420;--sub:#66706a;--ac:#1f5c4a;--ln:#dcd8cc;--bad:#b3261e}
@media(prefers-color-scheme:dark){:root{--bg:#161a18;--card:#1f2522;--tx:#ece9e1;--sub:#9aa39d;--ac:#6fc2a6;--ln:#333b37;--bad:#f2867f}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.5 Georgia,"Times New Roman",serif}
main{max-width:640px;margin:0 auto;padding:20px 16px 60px}
h1{font-size:28px;margin:8px 0 4px}
p.sub{margin:0 0 20px;color:var(--sub);font-family:system-ui,sans-serif;font-size:14px}
form,.item{background:var(--card);border:1px solid var(--ln);border-radius:10px;padding:14px}
form{display:grid;gap:10px;margin-bottom:18px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
input,select,button{font:15px system-ui,sans-serif;padding:10px;border-radius:8px;border:1px solid var(--ln);background:var(--bg);color:var(--tx);width:100%}
button{cursor:pointer;width:auto;background:var(--ac);color:var(--bg);border:0;font-weight:600}
button.alt{background:transparent;color:var(--tx);border:1px solid var(--ln)}
button.del{background:transparent;color:var(--bad);border:1px solid var(--ln)}
:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
.bar{display:flex;gap:8px}
#cari{margin-bottom:14px}
.item{margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;align-items:center}
.item h3{margin:0;font-size:18px}
.item small{color:var(--sub);font-family:system-ui,sans-serif}
.act{display:flex;gap:6px;flex-shrink:0}
.act button{padding:6px 10px;font-size:13px}
#pesan{min-height:22px;font:14px system-ui,sans-serif;margin-bottom:8px}
.kosong{color:var(--sub);text-align:center;padding:30px 0;font-family:system-ui,sans-serif}
</style></head>
<body><main>
<h1>Katalog Buku</h1>
<p class="sub">CRUD terhubung ke REST API di <code>/api/buku</code></p>
<form id="f">
  <input type="hidden" id="id">
  <input id="judul" placeholder="Judul buku" required>
  <div class="row">
    <input id="penulis" placeholder="Penulis" required>
    <input id="tahun" type="number" placeholder="Tahun terbit" required>
  </div>
  <select id="status"><option>ingin dibaca</option><option>sedang dibaca</option><option>sudah dibaca</option></select>
  <div class="bar"><button id="simpan">Tambah buku</button><button type="button" class="alt" id="batal" hidden>Batal</button></div>
</form>
<div id="pesan" role="status"></div>
<input id="cari" placeholder="Cari judul atau penulis">
<div id="list"></div>
</main>
<script>
const $ = (i) => document.getElementById(i);
const API = "/api/buku";
let data = [];

function pesan(t, err) { $("pesan").textContent = t; $("pesan").style.color = err ? "var(--bad)" : "var(--ac)"; }

async function req(url, opt) {
  const r = await fetch(url, opt);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Terjadi kesalahan");
  return j;
}

async function muat() {
  try { data = await req(API + "?q=" + encodeURIComponent($("cari").value)); tampil(); }
  catch (e) { pesan(e.message, true); }
}

function tampil() {
  const box = $("list"); box.textContent = "";
  if (!data.length) { const d = document.createElement("div"); d.className = "kosong"; d.textContent = "Belum ada buku. Tambahkan lewat formulir di atas."; box.appendChild(d); return; }
  data.forEach((b) => {
    const el = document.createElement("div"); el.className = "item";
    const info = document.createElement("div");
    const h = document.createElement("h3"); h.textContent = b.judul;
    const s = document.createElement("small"); s.textContent = b.penulis + ", " + b.tahun + " (" + b.status + ")";
    info.append(h, s);
    const act = document.createElement("div"); act.className = "act";
    const e = document.createElement("button"); e.className = "alt"; e.textContent = "Ubah"; e.onclick = () => ubah(b);
    const x = document.createElement("button"); x.className = "del"; x.textContent = "Hapus"; x.onclick = () => hapus(b);
    act.append(e, x); el.append(info, act); box.appendChild(el);
  });
}

function reset() { $("f").reset(); $("id").value = ""; $("simpan").textContent = "Tambah buku"; $("batal").hidden = true; }

function ubah(b) {
  $("id").value = b.id; $("judul").value = b.judul; $("penulis").value = b.penulis;
  $("tahun").value = b.tahun; $("status").value = b.status;
  $("simpan").textContent = "Simpan perubahan"; $("batal").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function hapus(b) {
  if (!confirm("Hapus \\"" + b.judul + "\\"?")) return;
  try { await req(API + "/" + b.id, { method: "DELETE" }); pesan("Buku dihapus."); muat(); }
  catch (e) { pesan(e.message, true); }
}

$("f").onsubmit = async (ev) => {
  ev.preventDefault();
  const id = $("id").value;
  const body = JSON.stringify({ judul: $("judul").value, penulis: $("penulis").value, tahun: $("tahun").value, status: $("status").value });
  try {
    await req(id ? API + "/" + id : API, { method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body });
    pesan(id ? "Perubahan disimpan." : "Buku ditambahkan."); reset(); muat();
  } catch (e) { pesan(e.message, true); }
};
$("batal").onclick = reset;
$("cari").oninput = muat;
muat();
</script></body></html>`;

// ---------- Server ----------
http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) return api(req, res, url);
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(HTML);
}).listen(PORT, () => console.log("Berjalan di http://localhost:" + PORT));
