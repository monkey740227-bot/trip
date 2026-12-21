/* 我們的旅行 PWA — 單機可用，設定同步後兩支手機共用同一份資料 */
(function () {
"use strict";
var KEY = "tripapp.v1", SKEY = "tripapp.sync";
var DB, syncTimer, lastSync = 0, syncing = false;
var app = document.getElementById("app");
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function now() { return Date.now(); }
function pad(n) { return (n < 10 ? "0" : "") + n; }
function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function today() { return iso(new Date()); }
function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
var WD = ["日", "一", "二", "三", "四", "五", "六"];
function md(s) { if (!s) return ""; var d = parse(s); return (d.getMonth() + 1) + "/" + d.getDate() + "（" + WD[d.getDay()] + "）"; }
function days(t) { var out = [], d = parse(t.start), e = parse(t.end); while (d <= e) { out.push(iso(d)); d.setDate(d.getDate() + 1); } return out; }
function nights(t) { return Math.round((parse(t.end) - parse(t.start)) / 864e5); }
function live(arr) { return (arr || []).filter(function (r) { return !r.deleted; }); }
function byTime(a, b) { return (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")); }
function gq(q) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); }
var TRANSPORTS = { walking: ["🚶 步行", "walking"], transit: ["🚇 捷運 MRT", "transit"], bus: ["🚌 巴士", "transit"], grab: ["🚗 Grab", "driving"], driving: ["🚙 開車", "driving"] };
function gdir(a, b, mode) { return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(a) + "&destination=" + encodeURIComponent(b) + "&travelmode=" + ((TRANSPORTS[mode] || TRANSPORTS.transit)[1]); }
function toast(m) { var t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
function status(t) { var d = today(); return d < t.start ? "soon" : d > t.end ? "past" : "now"; }
var TYPEI = { "交通": "🚆", "景點": "📍", "餐廳": "🍽️", "住宿": "🛏️", "購物": "🛍️", "其他": "📝" };
function seed() {
var trips = JSON.parse(JSON.stringify(window.SEED_TRIPS || []));
trips.forEach(function (t) { t.updatedAt = 1; COLS.forEach(function (c) { (t[c] = t[c] || []).forEach(function (r) { r.updatedAt = 1; }); }); });
return { trips: trips, savedAt: 0 };
}
function load() { try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; } if (!DB || !DB.trips) { DB = seed(); persist(); } }
function persist() { localStorage.setItem(KEY, JSON.stringify(DB)); }
function save() { DB.savedAt = now(); persist(); clearTimeout(syncTimer); syncTimer = setTimeout(function () { sync(true); }, 1200); }
function cfg() { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } }
function setCfg(c) { localStorage.setItem(SKEY, JSON.stringify(c)); }
function trip(id) { return DB.trips.filter(function (t) { return t.id === id && !t.deleted; })[0]; }
function sync(silent) {
var c = cfg();
if (!c.url || !c.key) { if (!silent) toast("還沒設定同步"); return Promise.resolve(false); }
if (syncing) return Promise.resolve(false);
syncing = true;
return fetch(c.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ k: c.key, data: DB }) })
.then(function (r) { return r.json(); })
.then(function (j) {
if (!j.ok) throw new Error(j.error || "同步失敗");
DB = mergeDB(DB, j.data); persist(); lastSync = now();
localStorage.setItem("tripapp.lastSync", String(lastSync));
if (!silent) toast("已同步"); render(); return true;
})
.catch(function (e) { if (!silent) toast("同步失敗：" + (navigator.onLine ? e.message : "目前離線")); return false; })
.then(function (v) { syncing = false; return v; });
}
var cvn = 0;
function cover(theme) {
var g = "g" + (++cvn);
var sky = { tropic: ["#7fc8d8", "#f6d8a8"], mountain: ["#9db7d6", "#e9eef5"], city: ["#6d8fb8", "#f2c9a0"] }[theme] || ["#7fc8d8", "#f6d8a8"];
var s = '<svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient></defs><rect width="400" height="190" fill="url(#' + g + ')"/><circle cx="318" cy="58" r="26" fill="#fff4d6" opacity=".9"/>';
if (theme === "beach") {
s = s.replace(sky[0], "#5ec4d8").replace(sky[1], "#bfeaf0");
s += '<path d="M0 118 Q100 108 200 118 T400 116 V190 H0Z" fill="#3fb0c6"/><path d="M0 132 Q100 124 200 134 T400 130 V190 H0Z" fill="#7fd0dc"/><path d="M0 146 Q120 138 240 148 T400 144 V190 H0Z" fill="#f6e3bd"/>' +
'<path d="M300 150 L300 112" stroke="#8a6a4a" stroke-width="3"/><path d="M262 116 Q300 82 338 116Z" fill="#f08a6b"/><path d="M281 116 Q300 82 300 116Z" fill="#fff" opacity=".85"/><path d="M319 116 Q300 82 300 116Z" fill="#f2b84b"/>' +
'<rect x="120" y="158" width="46" height="14" rx="3" fill="#5fb3c6"/><path d="M118 160 l6 -14 h40 l6 14z" fill="#9ad7e3"/><circle cx="60" cy="166" r="9" fill="#fff"/><path d="M51 166 h18 M60 157 v18" stroke="#f08a6b" stroke-width="3"/>' +
'<path d="M220 168l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#f2b84b"/><path d="M40 60 q8 -6 16 0 q8 -6 16 0" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M90 40 q6 -5 12 0 q6 -5 12 0" stroke="#fff" stroke-width="2" fill="none"/>';
} else if (theme === "mountain") {
s += '<path d="M0 150 L80 70 L150 140 L230 60 L320 150 L400 100 V190 H0Z" fill="#6f8db3"/><path d="M0 170 L120 110 L220 170 L320 120 L400 160 V190 H0Z" fill="#4e6d93"/>';
} else if (theme === "city") {
s += '<g fill="#3f5878"><rect x="40" y="95" width="34" height="95"/><rect x="82" y="70" width="26" height="120"/><rect x="250" y="85" width="40" height="105"/><rect x="300" y="110" width="50" height="80"/></g><g fill="#2e4361"><path d="M160 190V60l8-18 8 18v130z"/><path d="M200 190V60l8-18 8 18v130z"/><rect x="176" y="100" width="24" height="5"/></g>';
} else {
s += '<path d="M0 132 Q100 120 200 132 T400 130 V190 H0Z" fill="#3fa3b8"/><path d="M0 150 Q100 140 200 150 T400 148 V190 H0Z" fill="#2c8aa0"/><path d="M0 168 Q140 158 260 170 T400 166 V190 H0Z" fill="#f3e2bf"/>' +
'<g fill="#d98a6a"><rect x="210" y="96" width="34" height="40"/><rect x="246" y="90" width="30" height="46" fill="#e8b45f"/><rect x="278" y="98" width="32" height="38" fill="#7fb59a"/></g><g fill="#fff" opacity=".85"><rect x="216" y="104" width="8" height="10"/><rect x="230" y="104" width="8" height="10"/><rect x="252" y="100" width="8" height="10"/><rect x="284" y="106" width="8" height="10"/><rect x="296" y="106" width="8" height="10"/></g><path d="M206 98h42l-21-12z" fill="#b5654a"/>' +
'<g fill="#2f5d4a"><path d="M78 168 C80 130 86 105 96 84 L100 86 C91 106 86 130 85 168Z" fill="#7a5a3a"/><path d="M98 84c-20-6-38 2-48 14 16-6 30-6 46-2zM98 84c12-16 30-20 46-14-16 2-30 8-44 18zM98 84c-4-18 4-32 18-40-6 14-8 26-14 40zM98 84c22 0 36 12 40 28-12-12-24-18-40-24zM98 84c-18 10-26 26-24 40 4-16 12-28 24-36z"/></g>';
}
return s + "</svg>";
}
function openForm(title, fields, rec, onSave, onDelete) {
var m = document.createElement("div"); m.className = "modal";
var h = '<div class="sheet"><h2>' + esc(title) + "</h2>";
fields.forEach(function (f) {
var v = rec[f[0]] == null ? "" : rec[f[0]], id = "f_" + f[0];
h += '<label for="' + id + '">' + esc(f[1]) + "</label>";
if (f[2] === "select") h += '<select id="' + id + '">' + f[3].map(function (o) { return "<option" + (String(o) === String(v) ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
else if (f[2] === "textarea") h += '<textarea id="' + id + '">' + esc(v) + "</textarea>";
else h += '<input id="' + id + '" type="' + (f[2] || "text") + '" value="' + esc(v) + '"' + (f[2] === "number" ? ' inputmode="decimal" step="any"' : "") + ">";
});
h += '<div class="row" style="margin-top:18px"><button class="btn pri full" id="f_ok">儲存</button></div><div class="row" style="margin-top:10px">' +
(onDelete ? '<button class="btn" id="f_del" style="color:#c0392b">刪除</button>' : "") + '<span class="grow"></span><button class="btn" id="f_x">取消</button></div></div>';
m.innerHTML = h; document.body.appendChild(m);
m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
m.querySelector("#f_x").onclick = function () { m.remove(); };
if (onDelete) m.querySelector("#f_del").onclick = function () { if (confirm("確定刪除？")) { m.remove(); onDelete(); render(); } };
m.querySelector("#f_ok").onclick = function () {
var out = {}, bad = null;
fields.forEach(function (f) { var el = m.querySelector("#f_" + f[0]); if (el.validity && el.validity.badInput) bad = f[1]; var v = el.value; out[f[0]] = f[2] === "number" ? (v === "" ? "" : +v) : v.trim(); });
if (bad) { toast("「" + bad + "」還沒填完整，請補齊或清空"); return; }
if (fields[0] && fields[0][4] === "req" && out[fields[0][0]] === "") { toast("請填「" + fields[0][1] + "」"); return; }
if (onSave(out) === false) return; m.remove(); render();
};
}
function upsert(t, col, rec, vals) {
Object.assign(rec, vals); rec.updatedAt = now();
if (!rec.id) { rec.id = uid(col.slice(0, 2)); t[col].push(rec); }
save();
}
function del(t, rec) { rec.deleted = true; rec.updatedAt = now(); save(); }
function head(title, back, right) {
return (back ? '<a class="back noprint" href="' + back + '">‹ 返回</a>' : "") + '<div class="top"><h1>' + esc(title) + "</h1>" + (right || "") + "</div>";
}
var SUBTABS = [["plan", "🗓️ 每日行程"], ["map", "🗺️ 地圖路線"], ["stay", "🛏️ 住宿"], ["dining", "🍽️ 餐廳"], ["tickets", "🎫 票券交通"], ["check", "📋 出發前確認"], ["money", "💰 記帳"], ["members", "👥 旅伴"], ["phrases", "💬 常用語"]];
function subTabs(t, cur) {
return '<div class="tabs noprint">' + SUBTABS.map(function (x) { return '<a class="tab' + (x[0] === cur ? " on" : "") + '" href="#/t/' + t.id + "/" + x[0] + '">' + x[1] + "</a>"; }).join("") + "</div>";
}
function tripCard(t) {
var st = status(t), tag = st === "past" ? '<span class="tag">已結束</span>' : st === "now" ? '<span class="tag ok">旅行中</span>' : '<span class="tag warn">倒數 ' + Math.ceil((parse(t.start) - parse(today())) / 864e5) + " 天</span>";
return '<a href="#/t/' + t.id + '" class="card trip" style="display:block;color:inherit"><div class="cv">' + cover(t.cover) + tag + "<b>" + esc(t.dest.split("・")[0] || t.name) + '</b></div><div class="in"><div style="font-weight:600">' + esc(t.name) + '</div><div class="muted">' + esc(t.dest) + "・" + (nights(t) + 1) + "天" + nights(t) + "夜</div><div class=\"muted\">" + t.start.replace(/-/g, ".") + " — " + t.end.slice(5).replace("-", ".") + "</div></div></a>";
}
function vTrips() {
var ts = live(DB.trips).sort(function (a, b) { return a.start.localeCompare(b.start); });
var up = ts.filter(function (t) { return status(t) !== "past"; }), past = ts.filter(function (t) { return status(t) === "past"; });
var h = head("我的旅行", "", '<button class="fab" id="addTrip" aria-label="新增旅行">+</button>');
h += up.length ? up.map(tripCard).join("") : '<p class="muted">目前沒有進行中或即將出發的旅行。按右上角 + 新增，或到「設定 → 還原備份」匯入。</p>';
if (past.length) h += '<p class="muted" style="margin-top:18px">已結束的旅行（' + past.length + "）</p>" + past.map(tripCard).join("");
app.innerHTML = h + '<div class="foot">我們的旅行・資料存在你的手機' + (cfg().url ? "，已設定同步" : "") + "</div>";
document.getElementById("addTrip").onclick = function () { editTrip({}); };
}
function editTrip(t) {
openForm(t.id ? "編輯旅行" : "新增旅行", [["name", "旅行名稱", "text", null, "req"], ["dest", "地點（用「・」分隔）"], ["start", "出發日", "date"], ["end", "回程日", "date"],
["cover", "封面", "select", ["beach", "tropic", "city", "mountain"]], ["currency", "當地幣別", "select", ["MYR", "JPY", "USD", "THB", "KRW", "EUR", "TWD"]], ["rate", "1 當地幣 = 幾台幣", "number"]],
t, function (v) {
if (!v.start || !v.end || v.end < v.start) { toast("日期不正確"); return false; }
var isNew = !t.id;
Object.assign(t, v); t.rate = +t.rate || 1; t.updatedAt = now();
if (isNew) { t.id = uid("tr"); t.members = ["我"]; COLS.forEach(function (c) { t[c] = []; }); DB.trips.push(t); }
save(); location.hash = "#/t/" + t.id;
}, t.id ? function () { t.deleted = true; t.updatedAt = now(); save(); location.hash = "#/"; } : null);
}
function vTrip(t) {
var st = status(t), left = Math.ceil((parse(t.start) - parse(today())) / 864e5);
var pill = st === "soon" ? "還有 " + left + " 天出發" : st === "now" ? "旅行中・DAY " + (days(t).indexOf(today()) + 1) : "旅程已結束";
var need = live(t.checklist).filter(function (c) { return !c.done; }).length, dn = live(t.dining).filter(function (d) { return d.status === "需處理"; }).length;
var h = '<a class="back" href="#/">‹ 我的旅行</a><div class="page"><div class="pdate">' + t.start.replace(/-/g, ".") + " — " + t.end.slice(5).replace("-", ".") + '</div><div class="ptitle">' + esc(t.name) + '</div><div class="psub">' + esc(t.dest) + "｜" + (t.members || []).length + " 人・" + (nights(t) + 1) + "天" + nights(t) + '夜</div><span class="pill">' + pill + '</span><div class="banner">' + cover(t.cover) + "</div>";
h += '<div class="grid">' + tile("plan", "🗓️", "每日行程") + tile("map", "🗺️", "地圖路線") + tile("stay", "🛏️", "住宿管理") + tile("dining", "🍽️", "餐廳預約" + (dn ? "（" + dn + "）" : "")) + tile("tickets", "🎫", "票券交通") + tile("check", "📋", "出發前確認" + (need ? "（" + need + "）" : "")) + "</div>";
h += '<div class="grid2">' + tile("money", "💰", "旅費記帳", " lg pink") + tile("members", "👥", "旅伴", " lg blue") + "</div>" + tile("print", "📄", "匯出 PDF 行程", " wide") + "</div>";
h += '<div class="sec"><div style="font-weight:700;margin:2px 4px 10px">▦ 更多工具</div><div class="grid">' + tile("phrases", "💬", "常用語") + '<a class="tile" href="#" id="shareT" style="color:inherit"><i>🔗</i>分享</a>' + tile("import", "📥", "匯入行程") + '</div></div><div class="edit-row"><button class="btn" id="edT">✏️ 編輯旅行</button></div>';
app.innerHTML = h;
function tile(k, i, n, c) { return '<a class="tile' + (c || "") + '" style="color:inherit" href="#/t/' + t.id + "/" + k + '"><i>' + i + "</i>" + n + "</a>"; }
document.getElementById("edT").onclick = function () { editTrip(t); };
document.getElementById("shareT").onclick = function (e) { e.preventDefault(); location.hash = "#/sync"; toast("用「邀請碼」把旅行分享給旅伴"); };
}
function pickDay(t, q) { var ds = days(t), d = q || (ds.indexOf(today()) >= 0 ? today() : ds[0]); return ds.indexOf(d) >= 0 ? d : ds[0]; }
function dayStrip(t, d, base) {
return '<div class="days noprint">' + days(t).map(function (x, i) { return '<a class="day' + (x === d ? " on" : "") + '" href="' + base + "?d=" + x + '">DAY ' + (i + 1) + "<br>" + md(x).replace(/（.）/, "") + "</a>"; }).join("") + "</div>";
}
function vPlan(t, q) {
var d = pickDay(t, q.d), base = "#/t/" + t.id + "/plan";
var its = live(t.items).filter(function (i) { return i.date === d; }).sort(byTime);
var h = head("行程", "#/t/" + t.id, '<button class="fab" id="addI">+</button>') + subTabs(t, "plan") + dayStrip(t, d, base);
var tonight = live(t.stays).filter(function (s) { return s.checkin <= d && d < s.checkout; }).map(function (s) { return s.name; });
h += '<div class="daycard"><div class="d1">DAY ' + (days(t).indexOf(d) + 1) + "・" + md(d) + '</div><div class="d2">共 ' + its.length + " 站・🛏️ 今晚住：" + (tonight.length ? esc(tonight.join("、")) : "未設定") + (its.length > 1 ? '・<a target="_blank" style="color:#fff;text-decoration:underline" href="' + dayRoute(its) + '">當天路線</a>' : "") + "</div></div>";
h += '<input class="search noprint" id="planQ" type="search" placeholder="🔍 搜尋今日景點、地點、備註…"><div class="muted" id="planQn" style="margin:-4px 0 10px"></div>';
h += '<div class="tl">';
its.forEach(function (it, i) {
var prev = its[i - 1];
if (prev && prev.place && it.place) {
var tm = TRANSPORTS[it.transport] ? it.transport : "transit";
h += '<div class="leg" data-leg="' + it.id + '">↓ <select data-transport="' + it.id + '" aria-label="到這站的交通方式">' + Object.keys(TRANSPORTS).map(function (k) { return '<option value="' + k + '"' + (k === tm ? " selected" : "") + ">" + TRANSPORTS[k][0] + "</option>"; }).join("") + '</select><a target="_blank" data-nav="' + it.id + '" href="' + gdir(prev.place, it.place, tm) + '">導航到這站</a></div>';
}
h += '<div class="ev' + (it.done ? " done" : "") + '" data-id="' + it.id + '" data-search="' + esc((it.title + " " + (it.place || "") + " " + (it.note || "")).toLowerCase()) + '"><div class="tm">' + esc(it.time || "") + (it.end ? "<br>" + esc(it.end) : "") + '</div><div class="dot"></div>' +
'<div class="row"><div class="grow ttl">' + (TYPEI[it.type] || "📝") + " " + esc(it.title) + '</div><button class="chk' + (it.done ? " on" : "") + '" data-done="' + it.id + '" aria-label="完成">' + (it.done ? "✓" : "") + "</button></div>" +
(it.note ? '<div class="muted">' + esc(it.note) + "</div>" : "") + '<div class="meta">' + (it.place ? '<a class="tag" target="_blank" href="' + gq(it.place) + '">📍 ' + esc(it.place) + "</a>" : "") + "</div></div>";
});
h += "</div>" + (its.length ? "" : '<p class="muted">這天還沒有行程，按右上角 + 新增。</p>');
h += '<a class="btn full" style="margin-top:14px" href="#/t/' + t.id + '/import">📥 一鍵匯入行程</a>';
app.innerHTML = h;
document.getElementById("addI").onclick = function () { editItem(t, { date: d, type: "景點" }); };
app.querySelectorAll(".ev").forEach(function (el) {
el.onclick = function (e) { if (e.target.closest("a,button")) return; var it = t.items.filter(function (x) { return x.id === el.dataset.id; })[0]; editItem(t, it); };
});
app.querySelectorAll("[data-done]").forEach(function (b) {
b.onclick = function () { var it = t.items.filter(function (x) { return x.id === b.dataset.done; })[0]; it.done = !it.done; it.updatedAt = now(); save(); render(); };
});
app.querySelectorAll("[data-transport]").forEach(function (sel) {
sel.onchange = function () {
var it = find(t.items, sel.dataset.transport), idx = its.indexOf(it), prev = its[idx - 1];
it.transport = sel.value; it.updatedAt = now(); save();
var a = app.querySelector('[data-nav="' + it.id + '"]'); if (a && prev) a.href = gdir(prev.place, it.place, sel.value);
toast("交通方式已存：" + TRANSPORTS[sel.value][0]);
};
});
var qEl = document.getElementById("planQ");
qEl.oninput = function () {
var q = qEl.value.trim().toLowerCase(), n = 0;
app.querySelectorAll(".ev").forEach(function (el) { var hit = !q || el.dataset.search.indexOf(q) >= 0; el.style.display = hit ? "" : "none"; if (hit) n++; });
app.querySelectorAll("[data-leg]").forEach(function (el) { el.style.display = q ? "none" : ""; });
document.getElementById("planQn").textContent = q ? "符合 " + n + " 站（共 " + its.length + " 站）" : "";
};
}
function dayRoute(its) {
var p = its.filter(function (i) { return i.place; }).map(function (i) { return i.place; });
if (p.length < 2) return gq(p[0] || "");
var u = "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(p[0]) + "&destination=" + encodeURIComponent(p[p.length - 1]);
var w = p.slice(1, -1).slice(0, 9); if (w.length) u += "&waypoints=" + encodeURIComponent(w.join("|"));
return u;
}
function editItem(t, it) {
openForm(it.id ? "編輯行程" : "新增行程", [["title", "名稱", "text", null, "req"], ["date", "日期", "select", days(t)], ["time", "開始", "time"], ["end", "結束", "time"],
["type", "類型", "select", Object.keys(TYPEI)], ["place", "地點（Google 地圖搜尋用）"], ["note", "備註", "textarea"]],
it, function (v) {
if ((v.time && !/^\d{2}:\d{2}$/.test(v.time)) || (v.end && !/^\d{2}:\d{2}$/.test(v.end))) { toast("時間還沒填完整，請補齊或清空"); return false; }
if (v.time && v.end && v.end < v.time) { toast("結束時間比開始早，請確認"); return false; }
upsert(t, "items", it, v);
}, it.id ? function () { del(t, it); } : null);
}
function vCheck(t) {
var cs = live(t.checklist).sort(function (a, b) { return (a.done - b.done) || ((a.due || "9") > (b.due || "9") ? 1 : -1); });
var left = cs.filter(function (c) { return !c.done; }).length;
var h = head("出發前確認", "#/t/" + t.id, '<button class="fab" id="addC">+</button>') + subTabs(t, "check") + '<p class="muted">還有 ' + left + " 項沒完成，共 " + cs.length + " 項。</p><div class=\"card list\">";
cs.forEach(function (c) {
var late = !c.done && c.due && c.due < today();
h += '<div class="li"><button class="chk' + (c.done ? " on" : "") + '" data-t="' + c.id + '">' + (c.done ? "✓" : "") + '</button><div class="grow" data-e="' + c.id + '"><div style="' + (c.done ? "text-decoration:line-through;color:#8a9aa3" : "") + '">' + esc(c.text) + "</div>" +
(c.due ? '<span class="tag' + (late ? " warn" : "") + '">' + (late ? "已過期 " : "期限 ") + md(c.due) + "</span>" : "") + '</div><button class="del" data-x="' + c.id + '" aria-label="刪除">🗑️</button></div>';
});
app.innerHTML = h + "</div>";
document.getElementById("addC").onclick = function () { editCk(t, {}); };
app.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { var c = find(t.checklist, b.dataset.t); c.done = !c.done; c.updatedAt = now(); save(); render(); }; });
app.querySelectorAll("[data-e]").forEach(function (b) { b.onclick = function () { editCk(t, find(t.checklist, b.dataset.e)); }; });
app.querySelectorAll("[data-x]").forEach(function (b) { b.onclick = function () { var c = find(t.checklist, b.dataset.x); if (confirm("刪除「" + c.text + "」？")) { del(t, c); render(); toast("已刪除"); } }; });
}
function editCk(t, c) { openForm(c.id ? "編輯項目" : "新增項目", [["text", "要做的事", "text", null, "req"], ["due", "期限", "date"]], c, function (v) { upsert(t, "checklist", c, v); }, c.id ? function () { del(t, c); } : null); }
function find(arr, id) { return arr.filter(function (x) { return x.id === id; })[0]; }
function vMap(t) {
var h = head("地圖", "#/t/" + t.id) + subTabs(t, "map");
days(t).forEach(function (d, i) {
var its = live(t.items).filter(function (x) { return x.date === d && x.place; }).sort(byTime);
if (!its.length) return;
h += '<div class="card"><div class="row"><b class="grow">DAY ' + (i + 1) + "・" + md(d) + "</b>" + (its.length > 1 ? '<a class="btn" target="_blank" href="' + dayRoute(its) + '">🧭 當天路線</a>' : "") + "</div>" +
its.map(function (x) { return '<div style="margin-top:8px"><a target="_blank" href="' + gq(x.place) + '">📍 ' + esc(x.title) + '</a> <span class="muted">' + esc(x.time || "") + "</span></div>"; }).join("") + "</div>";
});
app.innerHTML = h;
}
function vStay(t) {
var h = head("住宿", "#/t/" + t.id, '<button class="fab" id="addS">+</button>') + subTabs(t, "stay");
live(t.stays).sort(function (a, b) { return a.checkin.localeCompare(b.checkin); }).forEach(function (s) {
h += '<div class="card" data-e="' + s.id + '"><b>' + esc(s.name) + '</b><div class="muted">' + md(s.checkin) + " → " + md(s.checkout) + "・" + Math.round((parse(s.checkout) - parse(s.checkin)) / 864e5) + " 晚</div>" +
(s.conf ? "<div>訂單：" + esc(s.conf) + "</div>" : "") + (s.price ? "<div>金額：" + esc(s.price) + "</div>" : "") + (s.cancel ? '<div><span class="tag warn">' + esc(s.cancel) + "</span></div>" : "") +
(s.note ? '<div class="muted">' + esc(s.note) + "</div>" : "") + (s.place ? '<div style="margin-top:6px"><a target="_blank" href="' + gq(s.place) + '">📍 ' + esc(s.place) + "</a></div>" : "") + "</div>";
});
app.innerHTML = h;
document.getElementById("addS").onclick = function () { editStay(t, { checkin: t.start, checkout: t.end }); };
app.querySelectorAll("[data-e]").forEach(function (el) { el.onclick = function (e) { if (e.target.closest("a")) return; editStay(t, find(t.stays, el.dataset.e)); }; });
}
function editStay(t, s) {
openForm(s.id ? "編輯住宿" : "新增住宿", [["name", "名稱", "text", null, "req"], ["checkin", "入住", "date"], ["checkout", "退房", "date"], ["conf", "訂單編號"], ["price", "金額"], ["cancel", "取消規定"], ["place", "地址"], ["note", "備註", "textarea"]],
s, function (v) { upsert(t, "stays", s, v); }, s.id ? function () { del(t, s); } : null);
}
var DST = ["需處理", "已預約", "現場候位"];
function vDining(t) {
var h = head("餐廳預約", "#/t/" + t.id, '<button class="fab" id="addD">+</button>') + subTabs(t, "dining"), all = live(t.dining).sort(byTime);
DST.forEach(function (st) {
var g = all.filter(function (x) { return x.status === st; });
h += '<p style="margin:16px 4px 4px;font-weight:600">' + st + '<span class="muted">（' + g.length + "）</span></p>";
if (!g.length) h += '<p class="muted" style="margin:0 4px">' + (st === "需處理" ? "目前沒有需要處理的預約。" : "沒有") + "</p>";
g.forEach(function (x) {
h += '<div class="card" data-e="' + x.id + '"><div class="muted">DAY ' + (days(t).indexOf(x.date) + 1) + "・" + md(x.date) + '</div><b>' + esc(x.name) + '</b><div class="muted">' + esc(x.time || "") + "・" + esc(x.people || "") + " 人" + (x.note ? "・" + esc(x.note) : "") + "</div>" +
(x.place ? '<a target="_blank" href="' + gq(x.place) + '">Google 地圖</a>' : "") + "</div>";
});
});
app.innerHTML = h;
document.getElementById("addD").onclick = function () { editDin(t, { date: t.start, people: (t.members || []).length || 2, status: "需處理" }); };
app.querySelectorAll("[data-e]").forEach(function (el) { el.onclick = function (e) { if (e.target.closest("a")) return; editDin(t, find(t.dining, el.dataset.e)); }; });
}
function editDin(t, x) {
openForm(x.id ? "編輯餐廳" : "新增餐廳", [["name", "餐廳", "text", null, "req"], ["date", "日期", "select", days(t)], ["time", "時間", "time"], ["people", "人數", "number"], ["status", "狀態", "select", DST], ["place", "地圖搜尋字"], ["note", "備註"]],
x, function (v) { upsert(t, "dining", x, v); }, x.id ? function () { del(t, x); } : null);
}
var CATS = ["餐飲", "交通", "門票", "購物", "住宿", "其他"];
function twd(t, e) { return e.currency === "TWD" ? +e.amount : (+e.amount) * (+t.rate || 1); }
function vMoney(t) {
var ex = live(t.expenses).sort(function (a, b) { return (b.date + (b.updatedAt || 0)).localeCompare(a.date + (a.updatedAt || 0)); });
var tot = ex.reduce(function (s, e) { return s + twd(t, e); }, 0);
var h = head("花費", "#/t/" + t.id, '<button class="fab" id="addE">+</button>') + subTabs(t, "money") + '<div class="card"><div class="muted">總花費（換算台幣，1 ' + esc(t.currency) + " = " + esc(t.rate) + ' TWD）</div><div class="big">NT$ ' + Math.round(tot).toLocaleString() + "</div>";
CATS.forEach(function (c) {
var v = ex.filter(function (e) { return e.cat === c; }).reduce(function (s, e) { return s + twd(t, e); }, 0);
if (v) h += '<div style="margin-top:8px"><div class="row"><span class="grow">' + c + "</span><span>NT$ " + Math.round(v).toLocaleString() + '</span></div><div class="bar" style="width:' + Math.max(3, v / tot * 100) + '%"></div></div>';
});
h += "</div>";
ex.forEach(function (e) {
h += '<div class="card row" data-e="' + e.id + '"><div class="grow"><b>' + esc(e.note || e.cat) + '</b><div class="muted">' + md(e.date) + "・" + esc(e.cat) + (e.payer ? "・" + esc(e.payer) + " 付" : "") + '</div></div><div style="text-align:right"><b>' + esc(e.currency) + " " + (+e.amount).toLocaleString() + '</b><div class="muted">≈ NT$ ' + Math.round(twd(t, e)).toLocaleString() + "</div></div></div>";
});
app.innerHTML = h + (ex.length ? "" : '<p class="muted">還沒有花費紀錄，按右上角 + 記一筆。</p>');
document.getElementById("addE").onclick = function () { var d = today(); editExp(t, { date: d >= t.start && d <= t.end ? d : t.start, currency: t.currency, cat: "餐飲", payer: (t.members || [])[0] || "" }); };
app.querySelectorAll("[data-e]").forEach(function (el) { el.onclick = function () { editExp(t, find(t.expenses, el.dataset.e)); }; });
}
function editExp(t, e) {
openForm(e.id ? "編輯花費" : "記一筆", [["amount", "金額", "number", null, "req"], ["currency", "幣別", "select", [t.currency, "TWD"].filter(function (v, i, a) { return a.indexOf(v) === i; })], ["cat", "分類", "select", CATS],
["note", "內容"], ["payer", "誰付的", "select", [""].concat(t.members || [])], ["date", "日期", "select", days(t)]],
e, function (v) { if (!(+v.amount > 0)) { toast("金額要大於 0"); return false; } upsert(t, "expenses", e, v); }, e.id ? function () { del(t, e); } : null);
}
function vTickets(t) {
var h = head("票券", "#/t/" + t.id, '<button class="fab" id="addK">+</button>') + subTabs(t, "tickets");
live(t.tickets).sort(byTime).forEach(function (k) {
h += '<div class="card" data-e="' + k.id + '"><div class="muted">' + md(k.date) + "</div><b>🎫 " + esc(k.title) + "</b>" + (k.code ? '<div style="font-size:20px;letter-spacing:2px">' + esc(k.code) + "</div>" : "") +
(k.note ? '<div class="muted">' + esc(k.note) + "</div>" : "") + (k.url ? '<a target="_blank" href="' + esc(k.url) + '">開啟票券連結</a>' : "") + "</div>";
});
app.innerHTML = h + '<p class="muted">票券的 PDF 或截圖可以放 Google 雲端，再把分享連結貼在「連結」欄。</p>';
document.getElementById("addK").onclick = function () { editTk(t, { date: t.start }); };
app.querySelectorAll("[data-e]").forEach(function (el) { el.onclick = function (e) { if (e.target.closest("a")) return; editTk(t, find(t.tickets, el.dataset.e)); }; });
}
function editTk(t, k) {
openForm(k.id ? "編輯票券" : "新增票券", [["title", "名稱", "text", null, "req"], ["date", "日期", "date"], ["code", "訂位代號／票號"], ["url", "連結（雲端檔案或電子票）", "url"], ["note", "備註", "textarea"]],
k, function (v) { upsert(t, "tickets", k, v); }, k.id ? function () { del(t, k); } : null);
}
function vPhrases(t) {
app.innerHTML = head("常用語", "#/t/" + t.id) + subTabs(t, "phrases") + '<div class="card list">' + (window.PHRASES || []).map(function (p) { return '<div class="li"><div class="grow"><div class="muted">' + esc(p[0]) + '</div><div style="font-size:19px">' + esc(p[1]) + "</div></div></div>"; }).join("") + "</div>";
}
function vMembers(t) {
var h = head("旅伴", "#/t/" + t.id) + subTabs(t, "members") + '<div class="card list">' + (t.members || []).map(function (m, i) { return '<div class="li"><div class="grow">👤 ' + esc(m) + '</div><button class="btn" data-rm="' + i + '">移除</button></div>'; }).join("") + "</div>" +
'<div class="row"><input id="mName" placeholder="名字"><button class="btn pri" id="mAdd">加入</button></div><p class="muted">旅伴名字會用在「花費」的誰付的。</p>';
app.innerHTML = h;
document.getElementById("mAdd").onclick = function () { var v = document.getElementById("mName").value.trim(); if (!v) return; t.members = (t.members || []).concat([v]); t.updatedAt = now(); save(); render(); };
app.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { t.members.splice(+b.dataset.rm, 1); t.updatedAt = now(); save(); render(); }; });
}
function vPrint(t) {
var h = '<div class="noprint">' + head("匯出 PDF", "#/t/" + t.id) + '<p class="muted">按下方按鈕後，iPhone 選「列印」→ 兩指放大預覽 → 分享 → 儲存到「檔案」就是 PDF；Android／電腦選「另存為 PDF」。</p><button class="btn pri full" onclick="print()">📄 匯出 PDF</button></div>';
h += '<h1 style="font-size:24px">' + esc(t.name) + '</h1><div class="muted">' + esc(t.dest) + "・" + t.start + " — " + t.end + "</div>";
days(t).forEach(function (d, i) {
var its = live(t.items).filter(function (x) { return x.date === d; }).sort(byTime);
h += '<div class="card pday"><b>DAY ' + (i + 1) + "・" + md(d) + "</b>" + (its.length ? its.map(function (x) { return '<div style="margin-top:6px">' + esc(x.time || "--:--") + "　" + esc(x.title) + (x.note ? '<div class="muted" style="margin-left:52px">' + esc(x.note) + "</div>" : "") + "</div>"; }).join("") : '<div class="muted">自由活動</div>') + "</div>";
});
h += '<div class="card pday"><b>住宿</b>' + live(t.stays).map(function (s) { return "<div style=\"margin-top:6px\">" + md(s.checkin) + "–" + md(s.checkout) + "　" + esc(s.name) + (s.conf ? "（" + esc(s.conf) + "）" : "") + "</div>"; }).join("") + "</div>";
app.innerHTML = h;
}
function vImport(t) {
var h = head("一鍵匯入行程", "#/t/" + t.id) + '<p class="muted">貼上 CSV（第一列要有欄名 date,time,title,place,note,type）或旅遊小幫手的 JSON。同一天同時間同名稱的行程會略過，不會重複。</p>' +
'<textarea id="imp" style="min-height:220px" placeholder="date,time,title,place,note&#10;2027-02-01,09:00,國家公園,Penang National Park,坐船"></textarea><button class="btn pri full" style="margin-top:12px" id="impGo">匯入</button>';
app.innerHTML = h;
document.getElementById("impGo").onclick = function () {
var rows; try { rows = parseImport(document.getElementById("imp").value); } catch (e) { toast("格式看不懂：" + e.message); return; }
var ds = days(t), n = 0, skip = 0;
rows.forEach(function (r) {
if (!r.date || !r.title || ds.indexOf(r.date) < 0) { skip++; return; }
var dup = live(t.items).some(function (x) { return x.date === r.date && (x.time || "") === (r.time || "") && x.title === r.title; });
if (dup) { skip++; return; }
t.items.push({ id: uid("it"), date: r.date, time: r.time || "", end: r.end || "", title: r.title, place: r.place || "", note: r.note || "", type: TYPEI[r.type] ? r.type : (TYPEI[r.segment] ? r.segment : "景點"), done: false, updatedAt: now() }); n++;
});
save(); toast("匯入 " + n + " 筆" + (skip ? "，略過 " + skip + " 筆" : "")); location.hash = "#/t/" + t.id + "/plan";
};
}
function parseImport(txt) {
txt = txt.trim(); if (!txt) throw new Error("沒有內容");
if (txt[0] === "{" || txt[0] === "[") { var j = JSON.parse(txt); return Array.isArray(j) ? j : (j.items || []); }
var lines = csvRows(txt), hd = lines.shift().map(function (s) { return s.trim().toLowerCase(); });
if (hd.indexOf("date") < 0 || hd.indexOf("title") < 0) throw new Error("第一列要有 date 和 title");
return lines.map(function (l) { var o = {}; hd.forEach(function (k, i) { o[k] = (l[i] || "").trim(); }); return o; });
}
function csvRows(s) {
var out = [], row = [], cur = "", q = false;
s = s.replace(/^﻿/, "");
for (var i = 0; i < s.length; i++) {
var c = s[i];
if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; }
else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cur); out.push(row); row = []; cur = ""; }
else cur += c;
}
row.push(cur); out.push(row);
return out.filter(function (r) { return r.join("").trim(); });
}
function vToday() {
var ts = live(DB.trips), d = today(), on = ts.filter(function (t) { return status(t) === "now"; })[0];
var h = head("今天");
if (on) {
var its = live(on.items).filter(function (x) { return x.date === d; }).sort(byTime);
h += '<div class="muted">' + esc(on.name) + "・DAY " + (days(on).indexOf(d) + 1) + "・" + md(d) + '</div><div class="card list">' + (its.map(function (x) { return '<div class="li"><b style="width:52px">' + esc(x.time || "") + '</b><div class="grow' + (x.done ? " done-line" : "") + '">' + (x.done ? "✓ " : "") + (TYPEI[x.type] || "") + " " + esc(x.title) + (x.place ? '<br><a target="_blank" href="' + gq(x.place) + '">導航</a>' : "") + "</div></div>"; }).join("") || '<div class="muted">今天沒有排行程</div>') +
'</div><a class="btn full" href="#/t/' + on.id + "/plan?d=" + d + '">看完整行程</a>';
} else {
var next = ts.filter(function (t) { return status(t) === "soon"; }).sort(function (a, b) { return a.start.localeCompare(b.start); })[0];
if (next) {
var left = live(next.checklist).filter(function (c) { return !c.done; });
h += '<a href="#/t/' + next.id + '" class="card" style="display:block;color:inherit"><div class="muted">下一趟</div><b>' + esc(next.name) + '</b><div class="big">' + Math.ceil((parse(next.start) - parse(d)) / 864e5) + ' 天</div><div class="muted">' + next.start + " 出發</div></a>";
if (left.length) h += '<div class="card"><b>出發前還要做（' + left.length + "）</b>" + left.slice(0, 5).map(function (c) { return '<div class="muted" style="margin-top:6px">□ ' + esc(c.text) + (c.due ? "（" + md(c.due) + "）" : "") + "</div>"; }).join("") + '<a href="#/t/' + next.id + '/check" style="display:block;margin-top:8px">全部清單 ›</a></div>';
} else h += '<p class="muted">還沒有安排旅行。</p>';
}
app.innerHTML = h;
}
function packInvite(c) { return btoa(unescape(encodeURIComponent(JSON.stringify({ u: c.url, k: c.key })))); }
function unpackInvite(s) { var j = JSON.parse(decodeURIComponent(escape(atob(s.trim())))); if (!j.u || !j.k) throw new Error("邀請碼不完整"); return j; }
function vSync() {
var c = cfg(), ls = +localStorage.getItem("tripapp.lastSync") || 0;
var h = head("同步") + '<p class="muted">設定後，你和旅伴的手機會共用同一份行程、清單和花費。沒有網路時照常使用，有網路時自動合併。</p>';
h += '<div class="card"><label>貼上旅伴給你的「邀請碼」</label><textarea id="inv" style="min-height:70px"></textarea><button class="btn pri full" id="invGo" style="margin-top:10px">加入</button></div>';
h += '<div class="card"><b>同步設定</b><label>Apps Script 網址</label><input id="sUrl" value="' + esc(c.url || "") + '" placeholder="https://script.google.com/macros/s/…/exec"><label>同步密碼（和 Apps Script 裡設的一樣）</label><input id="sKey" value="' + esc(c.key || "") + '">' +
'<button class="btn pri full" id="sSave" style="margin-top:12px">儲存並同步</button><div class="muted" style="margin-top:8px">上次同步：' + (ls ? new Date(ls).toLocaleString() : "尚未同步") + "</div></div>";
if (c.url && c.key) h += '<div class="card"><b>邀請旅伴</b><p class="muted">把這串邀請碼用 LINE 傳給旅伴，對方在「同步」頁貼上即可。</p><textarea id="myInv" readonly style="min-height:70px">' + esc(packInvite(c)) + '</textarea><button class="btn full" id="cpInv" style="margin-top:8px">複製邀請碼</button></div>';
app.innerHTML = h;
document.getElementById("sSave").onclick = function () { setCfg({ url: document.getElementById("sUrl").value.trim(), key: document.getElementById("sKey").value.trim() }); sync(false); };
document.getElementById("invGo").onclick = function () { try { var j = unpackInvite(document.getElementById("inv").value); setCfg({ url: j.u, key: j.k }); toast("已加入，同步中…"); sync(false); } catch (e) { toast("邀請碼不正確"); } };
var cp = document.getElementById("cpInv"); if (cp) cp.onclick = function () { var v = document.getElementById("myInv").value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast("已複製"); }, function () { document.getElementById("myInv").select(); toast("請長按複製"); }); };
}
function vAbout() {
var h = head("設定") + '<div class="card"><b>備份</b><p class="muted">下載全部資料（JSON），換手機或出問題時可以還原。</p><button class="btn full" id="bk">⬇️ 下載備份</button><label>還原備份（選 JSON 檔，會和現有資料合併）</label><input type="file" id="rs" accept=".json,application/json"></div>' +
'<div class="card"><b>加到主畫面</b><p class="muted">iPhone：用 Safari 開這個網址 → 分享 → 加入主畫面。<br>Android：Chrome 選單 → 安裝應用程式。</p></div>' +
'<div class="card"><b>重設</b><p class="muted">清掉這支手機上的資料，回到預載行程（同步端的資料不會被刪）。</p><button class="btn full" id="rst" style="color:#c0392b">重設這支手機</button></div><div class="foot">我們的旅行 v1.0</div>';
app.innerHTML = h;
document.getElementById("bk").onclick = function () {
var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: "application/json" }));
a.download = "trips-backup-" + today() + ".json"; a.click();
};
document.getElementById("rs").onchange = function (e) {
var f = e.target.files[0]; if (!f) return; var r = new FileReader();
r.onload = function () { try { var j = JSON.parse(r.result); if (!j.trips) throw 0; DB = mergeDB(DB, j); save(); toast("已還原並合併"); } catch (x) { toast("不是正確的備份檔"); } };
r.readAsText(f);
};
document.getElementById("rst").onclick = function () { if (confirm("確定清掉這支手機的資料？")) { localStorage.removeItem(KEY); load(); toast("已重設"); location.hash = "#/"; } };
}
function render() {
if (document.querySelector(".modal")) return;
var hs = location.hash.slice(1) || "/", qi = hs.indexOf("?"), q = {};
if (qi >= 0) { hs.slice(qi + 1).split("&").forEach(function (p) { var kv = p.split("="); q[kv[0]] = decodeURIComponent(kv[1] || ""); }); hs = hs.slice(0, qi); }
var p = hs.split("/").filter(Boolean), navk = "trips";
if (p[0] === "t") {
var t = trip(p[1]); if (!t) { location.hash = "#/"; return; }
var v = { plan: vPlan, check: vCheck, map: vMap, stay: vStay, dining: vDining, money: vMoney, tickets: vTickets, phrases: vPhrases, members: vMembers, print: vPrint, import: vImport }[p[2]];
v ? v(t, q) : vTrip(t);
} else if (p[0] === "today") { vToday(); navk = "today"; }
else if (p[0] === "sync") { vSync(); navk = "sync"; }
else if (p[0] === "about") { vAbout(); navk = "about"; }
else vTrips();
document.querySelectorAll("#nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.k === navk); });
var _tab = document.querySelector(".tab.on"); if (_tab && _tab.scrollIntoView) _tab.scrollIntoView({ inline: "center", block: "nearest" });
}
window.addEventListener("hashchange", function () { render(); window.scrollTo(0, 0); });
document.addEventListener("visibilitychange", function () { if (!document.hidden) sync(true); });
window.addEventListener("online", function () { sync(true); });
load(); render(); sync(true);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
window.__trip = { get DB() { return DB; }, mergeDB: mergeDB, parseImport: parseImport, render: render };
})();
