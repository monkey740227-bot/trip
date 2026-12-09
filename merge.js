var COLS = ["items", "checklist", "stays", "dining", "tickets", "expenses"];
function mergeList(a, b) {
var map = {}, order = [];
(a || []).concat(b || []).forEach(function (r) {
if (!r || !r.id) return;
var cur = map[r.id];
if (!cur) { map[r.id] = r; order.push(r.id); }
else if ((r.updatedAt || 0) > (cur.updatedAt || 0)) map[r.id] = r;
});
return order.map(function (id) { return map[id]; });
}
function mergeDB(a, b) {
a = a || { trips: [] }; b = b || { trips: [] };
var map = {}, order = [];
(a.trips || []).concat(b.trips || []).forEach(function (t) {
if (!t || !t.id) return;
var cur = map[t.id];
if (!cur) { map[t.id] = JSON.parse(JSON.stringify(t)); order.push(t.id); return; }
var newer = (t.updatedAt || 0) > (cur.updatedAt || 0) ? t : cur;
var out = {};
Object.keys(newer).forEach(function (k) { if (COLS.indexOf(k) < 0) out[k] = newer[k]; });
COLS.forEach(function (c) { out[c] = mergeList(cur[c], t[c]); });
map[t.id] = out;
});
return { trips: order.map(function (id) { return map[id]; }), savedAt: Math.max(a.savedAt || 0, b.savedAt || 0) };
}
if (typeof module !== "undefined") module.exports = { mergeDB: mergeDB, COLS: COLS };
