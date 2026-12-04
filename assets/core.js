/* Вертепный ящик — общая модель: параметры, детали, раскрой, проверки, шаги сборки.
   Все размеры в сантиметрах. Оси: x — ширина (0 = внутренняя сторона левой боковины),
   y — высота от пола комнаты, z — глубина (0 = передний край пола, растёт назад). */
(function () {
'use strict';
/* Размеры по финальным схемам Маши (декабрь): полосы фасада снизу вверх 14 / 36 / 13 / 36
   (фартук Г, нижняя сцена В, пояс Б, верхняя сцена А вместе с открытым треугольником под скатами).
   Параметры — чистые высоты: пространство для руки 12 (уточнение Маши), фартук накрывает и его, и торцы дна и пола —
   1 + 12 + 1 = 14, без шва спереди; потолка нижней сцены нет (Маша: не нужен), пояс — зона Б 12 + торец верхнего пола = 13.
   hA — верхняя сцена от пола до карниза (верха боковин),
   hRoof — от карниза до верха конька. hA + hRoof = 36. Подставка 75 — обычный стол. */
const DEF = {W:58, D:28.8, hStand:75, hG:12, hV:36, hB:12, hA:24, hRoof:12, slotW:1.7, figH:15, handle:8};
/* ts — боковины, tf — панели, полы и скаты (фанера 10 мм, корпус на шипах); tp, td, tg — фасад, створки, задники (6 мм);
   gr — глубина канавки под пол в боковине; tab, tabM — ширина шипа и отступ крайних шипов от краёв панели;
   arch — арки-проходы в задниках по шаблону: ширина внизу w, высота h, плечики на высоте sh, уступ st с каждой стороны, верх полукругом;
   low — нижний пол: open — два овальных проёма у передних углов (центр x, z от рампы, полуоси rx, rz), crossIn — внутреннее плечо
   косого выреза за рельсом, stemZ — докуда щель от низа дуги идёт к рампе; roof — скаты: ov — свес за боковину вдоль ската,
   dowel — шканты в стыке скатов на коньке (диаметр d, длина l, штук n) */
const T = {ts:1.0, tf:1.0, tp:0.6, td:0.6, tr:0.6, tg:0.6, gr:0.2, tab:6, tabM:3, hVal:0, head:4, dg:0.3,
  arch:{w:10, h:19, m:5, sh:13.5, st:1}, low:{open:{x:9.5, z:6.4, rx:4.5, rz:3.5}, crossIn:7, stemZ:4.4, backTab:{w:4, off:10}, sideTab:8},
  roof:{ov:1.5, dowel:{d:.4, l:1.6, n:3}}};
const RANGES = [
  ['W','ширина сцены',50,100,1], ['D','глубина сцены',25,45,0.2], ['hStand','подставка',40,110,1],
  ['hG','зона руки Г (низ)',8,26,0.5], ['hV','нижняя сцена В',20,45,0.5], ['hB','зона руки Б (пояс)',8,26,0.5],
  ['hA','верхняя сцена А до карниза',20,40,0.5], ['hRoof','скаты: от карниза до конька',6,24,0.5], ['slotW','ширина щели',1.2,2.5,0.1],
  ['figH','кукла над полом',10,26,0.5], ['handle','рукоятка под полом',6,20,0.5]];
const LS = 'vertep-params-v4';
const P = Object.assign({}, DEF);
try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s) for (const k in DEF) if (typeof s[k] === 'number' && isFinite(s[k])) P[k] = s[k]; } catch (e) {}
const saveP = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) {} };
const resetP = () => { Object.assign(P, DEF); try { localStorage.removeItem(LS); } catch (e) {} };
const changed = () => RANGES.filter(r => Math.abs(P[r[0]] - DEF[r[0]]) > 1e-9);

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const r1 = v => Math.round(v * 10) / 10;
const fmt = v => { const x = r1(v); return (Number.isInteger(x) ? String(x) : x.toFixed(1)).replace('.', ',').replace('-', '−'); };

/* Уровни по высоте. Крышки нет: боковины кончаются на карнизе t0 (t1 = t0), выше — два ската.
   Скат лежит нижней пластью на внешнем верхнем ребре боковины и поднимается к коньку под углом th.
   yu — низ конька (там сходятся нижние пласти скатов над серединой сцены), apex — верх конька по пластям,
   roof — самая высокая точка: конёк. Скаты стыкуются на коньке на ус — торцы скошены по вертикали x = W/2, верхние пласти
   сходятся ровно в apex, ничего не выступает (roof = apex). Угол подбирается так, чтобы roof − t0 = hRoof. */
function roofRise(th) { const a = P.W/2 + T.ts, tf = T.tf; return a*Math.tan(th) + tf/Math.cos(th); }
function levels() {
  const tf = T.tf, y0 = P.hStand, b1 = y0 + tf, f1b = b1 + P.hG, f1 = f1b + tf, c0 = f1 + P.hV, c1 = c0,   // потолка нижней сцены нет: над сценой сразу зона руки Б
        f2b = c1 + P.hB, f2 = f2b + tf, t0 = f2 + P.hA, t1 = t0;
  let lo = .005, hi = 1.45; for (let i = 0; i < 60; i++) { const m = (lo + hi)/2; if (roofRise(m) < P.hRoof) lo = m; else hi = m; }
  const th = (lo + hi)/2, yu = t0 + (P.W/2 + T.ts)*Math.tan(th), apex = yu + tf/Math.cos(th), roof = t0 + roofRise(th);
  return {y0, b1, f1b, f1, c0, c1, f2b, f2, t0, t1, th, yu, apex, roof};
}
const bz = (p, t) => { const u = 1 - t, a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t;
  return [a*p[0][0] + b*p[1][0] + c*p[2][0] + d*p[3][0], a*p[0][1] + b*p[1][1] + c*p[2][1] + d*p[3][1]]; };
const sample = (p, n = 56) => Array.from({length: n + 1}, (_, i) => bz(p, i / n));
function arcZatX(arc, x, dense) {
  const s = dense || sample(arc, 600);
  for (let i = 1; i < s.length; i++) {
    const a = s[i-1], b = s[i];
    if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const t = (x - a[0]) / (b[0] - a[0]); return a[1] + t * (b[1] - a[1]); }
  }
  return null;
}
/* кривая Катмулла — Рома через опорные точки */
function spline(ctrl, n = 16) {
  const o = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[i-1] || ctrl[i], p1 = ctrl[i], p2 = ctrl[i+1], p3 = ctrl[i+2] || ctrl[i+1];
    for (let k = 0; k < n; k++) { const t = k/n, t2 = t*t, t3 = t2*t;
      o.push([0, 1].map(j => .5*((2*p1[j]) + (-p0[j] + p2[j])*t + (2*p0[j] - 5*p1[j] + 4*p2[j] - p3[j])*t2 + (-p0[j] + 3*p1[j] - 3*p2[j] + p3[j])*t3))); }
  }
  o.push(ctrl[ctrl.length - 1].slice()); return o;
}
const plen = pts => pts.reduce((s, q, i) => i ? s + Math.hypot(q[0] - pts[i-1][0], q[1] - pts[i-1][1]) : 0, 0);
/* точка на ломаной на доле длины k (0…1) */
function along(pts, k) {
  let need = plen(pts)*Math.max(0, Math.min(1, k));
  for (let i = 1; i < pts.length; i++) { const a = pts[i-1], b = pts[i], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (need <= l || i === pts.length - 1) { const t = l ? Math.min(1, need/l) : 0; return [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t]; } need -= l; }
  return pts[pts.length - 1];
}
/* точки через step по длине (для таблиц разметки) */
function stations(pts, step) { const L = plen(pts), n = Math.max(1, Math.round(L/step)), o = []; for (let i = 0; i <= n; i++) o.push(along(pts, i/n)); return o; }
/* Полы по финальной схеме Маши (вид сверху). Рельс на обоих этажах — одна и та же дуга окружности: полукруг с центром
   на заднем крае пола, концы — у заднего края под центрами арок. Щель сквозная от края до края и делит пол на две доски:
   внешняя задвигается в канавки боковин, середина приклеена шипами к фанерному заднику.
   Нижний пол, кроме того: два косых выреза — каждый от овального проёма у переднего угла через рельс внутрь середины
   (по линии к центру дуги), и щель от низа дуги к рампе, не доходя до края. Все вырезы тупиковые: обе доски цельные. */
function railArc() {
  const W = P.W, Dp = P.D + T.tp, A = T.arch;
  const xa = A.m + A.w/2, xb = W - xa, a = W/2 - xa, zf = Dp - a, C = [W/2, Dp], Ra = a, a0 = Math.PI, a1 = 2*Math.PI, N = 96;
  const arc = Array.from({length:N + 1}, (_, k) => { const t = a0 + (a1 - a0)*k/N; return [C[0] + Ra*Math.cos(t), k === 0 || k === N ? Dp : C[1] + Ra*Math.sin(t)]; });
  return {full:arc, xa, xb, zh:Dp, zf, a, zc:Dp, Ra, C, a0, a1};
}
/* овальные проёмы у передних углов нижнего пола */
const lowOpens = () => { const O = T.low.open; return [O.x, P.W - O.x].map(x => ({c:[x, O.z], rx:O.rx, rz:O.rz})); };
function lowerFloor() {
  const W = P.W, D = P.D, Dp = D + T.tp, w = P.slotW, Lo = T.low, gr = T.gr;
  const {full, xa, xb, zf, Ra, C, a0, a1} = railArc();
  // косые вырезы: по линии от центра дуги к центру проёма; на рельсе — точка пересечения, наружу плечо уходит в проём
  const opens = lowOpens(), crosses = opens.map(o => { let t = Math.atan2(o.c[1] - C[1], o.c[0] - C[0]); if (t < 0) t += 2*Math.PI;
    return {c:[C[0] + Ra*Math.cos(t), C[1] + Ra*Math.sin(t)], t:[-Math.sin(t), Math.cos(t)], L:Lo.crossIn, side:0, deg:t*180/Math.PI, outer:{ell:o}}; });
  const stem = {c:[W/2, zf], t:[1, 0], L:zf - Lo.stemZ, side:-1, k:'stem'};
  const P0 = strokePoly(full, w, false, false, {crosses:crosses.concat([stem])});
  // внутренняя сторона щели — край середины, внешняя — край внешней доски; концы точно на заднем крае
  const snap = pl => { pl[0][1] = Dp; pl[pl.length - 1][1] = Dp; return pl; };
  const innerEdge = snap(P0.sides.L.map(q => q.slice())), outerEdge = snap(P0.sides.R.map(q => q.slice()));
  // задник приклеен к середине шипами снизу: вырезы с заднего края середины
  const bt = Lo.backTab, tabsX = [W/2 - bt.off, W/2 + bt.off].map(x => [x - bt.w/2, x + bt.w/2]);
  let inner = cleanPoly(innerEdge.concat());
  tabsX.forEach(([x0, x1]) => { const s2 = splice(inner, rectPts(x0, D, x1, Dp)); if (s2) inner = cleanPoly(s2); });
  const outer = cleanPoly([[-gr, 0], [W + gr, 0], [W + gr, Dp]].concat(outerEdge.slice().reverse(), [[-gr, Dp]]));
  const info = {strokes:[full],
    cross:crosses.map((x, k) => { const g = [x.c[0] - C[0], x.c[1] - C[1]].map(v => v/Ra); return [[x.c[0] - g[0]*x.L, x.c[1] - g[1]*x.L], opens[k].c.slice()]; })
      .concat([[stem.c, [W/2, Lo.stemZ]]]),
    exits:[xa, xb], edgeX:[xa, xb], holes:[], opens, arc:full, hook:full, verts:null,
    rail:{C, Ra, zf, a0, a1}, crosses, stem, tabsX, split:true,
    marks:[[xa, Dp], [xb, Dp], [W/2, zf]].concat(crosses.map(x => x.c)), tables:[]};
  return {info, outer, inner, prims:[]};
}
/* Верхний пол: та же дуга, без вырезов. Щель так же делит пол на внешнюю доску и середину на заднике. */
function upperFloor() {
  const W = P.W, D = P.D, Dp = D + T.tp, w = P.slotW, gr = T.gr;
  const {full, xa, xb, zf, Ra, C, a0, a1} = railArc();
  const P0 = strokePoly(full, w, false, false, {});
  const snap = pl => { pl[0][1] = Dp; pl[pl.length - 1][1] = Dp; return pl; };
  const innerEdge = snap(P0.sides.L.map(q => q.slice())), outerEdge = snap(P0.sides.R.map(q => q.slice()));
  const bt = T.low.backTab, tabsX = [W/2 - bt.off, W/2 + bt.off].map(x => [x - bt.w/2, x + bt.w/2]);
  let inner = cleanPoly(innerEdge.concat());
  tabsX.forEach(([x0, x1]) => { const s2 = splice(inner, rectPts(x0, D, x1, Dp)); if (s2) inner = cleanPoly(s2); });
  const outer = cleanPoly([[-gr, 0], [W + gr, 0], [W + gr, Dp]].concat(outerEdge.slice().reverse(), [[-gr, Dp]]));
  const info = {strokes:[full], cross:[], exits:[xa, xb], edgeX:[xa, xb], holes:[], opens:[], arc:full, hook:full, verts:null,
    rail:{C, Ra, zf, a0, a1}, crosses:[], tabsX, split:true, marks:[[xa, Dp], [xb, Dp], [W/2, zf]], tables:[]};
  return {info, outer, inner, prims:[]};
}
/* арка-проход по шаблону Маши: внизу ширина w, на высоте sh плечики — уступ st внутрь с каждой стороны,
   выше — проём w − 2·st с полукруглым верхом, общая высота h */
function archPts(u0, w, h) { const A = T.arch, st = Math.min(A.st, w/2 - .5), sh = Math.min(A.sh, h - (w/2 - st) - .5), r = w/2 - st;
  const pts = [[u0, 0], [u0 + w, 0], [u0 + w, sh], [u0 + w - st, sh], [u0 + w - st, h - r]];
  for (let i = 1; i < 16; i++) { const a = i/16*Math.PI; pts.push([u0 + w/2 + r*Math.cos(a), h - r + r*Math.sin(a)]); }
  pts.push([u0 + st, h - r], [u0 + st, sh], [u0, sh]); return pts; }
/* ---------- контуры заготовок ---------- */
const rectPts = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/* врезать в контур многоугольник, у которого одно ребро лежит на ребре контура:
   снаружи — получится шип, внутри — вырез с края. Контур обходим как был, на общем ребре сворачиваем
   на границу многоугольника. Если общего ребра нет — null. */
function splice(outline, poly) {
  const n = outline.length, m = poly.length, eps = .005;
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx*dx + dy*dy; if (L2 < 1e-12) continue;
    const par = q => ((q[0] - a[0])*dx + (q[1] - a[1])*dy)/L2, off = q => Math.abs((q[0] - a[0])*dy - (q[1] - a[1])*dx)/Math.sqrt(L2);
    for (let k = 0; k < m; k++) {
      const p0 = poly[k], p1 = poly[(k + 1) % m];
      if (off(p0) > eps || off(p1) > eps) continue;
      const t0 = par(p0), t1 = par(p1); if (Math.min(t0, t1) < -1e-6 || Math.max(t0, t1) > 1 + 1e-6 || Math.abs(t0 - t1) < 1e-9) continue;
      const path = []; for (let j = 1; j <= m; j++) path.push(poly[(k + j) % m]);   // от p1 вокруг до p0
      if (t0 < t1) path.reverse();
      const o = outline.slice(0, i + 1).concat(path, outline.slice(i + 1));
      return o.filter((q, j) => { const r = o[(j + 1) % o.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-6; });
    }
  }
  return null;
}
/* щель (ось + ширина) как многоугольник: два края и полукруг на конце; начало щели от кромки обрезано прямо.
   o.startR / o.endR — на конце круглый проём этого радиуса (край щели упирается в окружность);
   o.crosses — поперечные вырезы {c — точка на оси, t — направление оси, L — полудлина}: щель с ними — одна фигура, без наложений. */
function strokePoly(Q, w, capStart, capEnd, o) {
  o = o || {}; const r = w/2;
  let q = resample(Q, .5);   // на прямых участках оси нужны промежуточные точки: к ним встают поперечные вырезы и проёмы
  const n = q.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const dir = i => { const a = q[Math.max(0, i - 1)], c = q[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx/l, dy/l]; };
  const X = (o.crosses || []).map(x => { let best = 0, bd = Infinity; q.forEach((p, i) => { const d = Math.hypot(p[0] - x.c[0], p[1] - x.c[1]); if (d < bd) { bd = d; best = i; } }); return Object.assign({s:S[best]}, x); });
  // дуга окружности проёма от p1 к p2 через сторону, куда смотрит d (наружу от щели)
  const ring = (C, R, p1, p2, d) => { const a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]); let a2 = Math.atan2(p2[1] - C[1], p2[0] - C[0]); const am = Math.atan2(d[1], d[0]);
    const norm = x => ((x % (2*Math.PI)) + 2*Math.PI) % (2*Math.PI), ccw = norm(am - a1) < norm(a2 - a1), span = ccw ? norm(a2 - a1) : -norm(a1 - a2), m = 32, a = [];
    for (let k = 1; k < m; k++) { const t = a1 + span*k/m; a.push([C[0] + R*Math.cos(t), C[1] + R*Math.sin(t)]); } return a; };
  // дуга эллипса проёма (оси вдоль x и z) от p1 к p2 через сторону, куда смотрит d: считаем в координатах, где эллипс — единичный круг
  const ellRing = (E, p1, p2, d) => { const f = q => [(q[0] - E.c[0])/E.rx, (q[1] - E.c[1])/E.rz], g = [d[0]/E.rx, d[1]/E.rz];
    const k = ring([0, 0], 1, f(p1), f(p2), g); return k.map(q => [E.c[0] + q[0]*E.rx, E.c[1] + q[1]*E.rz]); };
  // поперечный вырез вставляем по точкам края: всё, что на краю попадает в ширину выреза, выбрасываем, вырез ставим перед первой точкой за ним
  const side = sg => { const out = [], used = new Set();
    q.forEach((p, i) => {
      const [dx, dy] = dir(i), e = [p[0] - dy*r*sg, p[1] + dx*r*sg];
      let skip = false;
      X.forEach(x => { if (x.side && x.side !== sg) return;
        const pr = (e[0] - x.c[0])*x.t[0] + (e[1] - x.c[1])*x.t[1], near = Math.hypot(e[0] - x.c[0], e[1] - x.c[1]) < Math.max(x.L, r + .5);
        if (!near) return;
        if (!used.has(x) && pr > -r - .05) { used.add(x); const [tx, ty] = x.t, nx = -ty*sg, ny = tx*sg, c = x.c, K = x.rect, O = sg < 0 && x.outer;
          const P2 = (u, v) => [c[0] + tx*u + nx*v, c[1] + ty*u + ny*v];
          if (O && O.ell) { // плечо выреза уходит в овальный проём: края плеча упираются в эллипс, дальше — по эллипсу кругом
            const E = O.ell, hitV = u => { const b = [c[0] + tx*u - E.c[0], c[1] + ty*u - E.c[1]], A2 = (nx/E.rx)**2 + (ny/E.rz)**2,
              B2 = 2*(b[0]*nx/(E.rx*E.rx) + b[1]*ny/(E.rz*E.rz)), C2 = (b[0]/E.rx)**2 + (b[1]/E.rz)**2 - 1; return (-B2 - Math.sqrt(Math.max(0, B2*B2 - 4*A2*C2)))/(2*A2); };
            const v1 = hitV(-r), v2 = hitV(r);
            out.push(P2(-r, r), P2(-r, v1), ...ellRing(E, P2(-r, v1), P2(r, v2), [nx, ny]), P2(r, v2), P2(r, r)); }
          else if (O) { // плечо выреза уходит в круглый проём: край плеча упирается в окружность, дальше — по окружности кругом
            const v = O.d - Math.sqrt(O.R*O.R - r*r), Cc = P2(0, O.d);
            out.push(P2(-r, r), P2(-r, v), ...ring(Cc, O.R, P2(-r, v), P2(r, v), [nx, ny]), P2(r, v), P2(r, r)); }
          else {
            out.push(P2(-r, r), P2(-r, x.L)); if (K) out.push(P2(-K.w/2, x.L), P2(-K.w/2, x.L + K.d), P2(K.w/2, x.L + K.d), P2(K.w/2, x.L));   // щель упирается в прямоугольный проём
            out.push(P2(r, x.L), P2(r, r)); } }
        if (Math.abs(pr) < r + .05) skip = true; });
      if (!skip) out.push(e); });
    // проём на рельсе: край щели огибает окружность с этой стороны
    (o.bulges || []).forEach(B => { const C = B.c, inC = p => Math.hypot(p[0] - C[0], p[1] - C[1]) < B.R;
      const i = out.findIndex(inC); if (i < 1) return; let j = i; while (j < out.length && inC(out[j])) j++; if (j >= out.length) return;
      const hit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - C[0], fy = a[1] - C[1], A2 = dx*dx + dy*dy, B2 = 2*(fx*dx + fy*dy), C2 = fx*fx + fy*fy - B.R*B.R, sq = Math.sqrt(Math.max(0, B2*B2 - 4*A2*C2));
        const ts = [(-B2 - sq)/(2*A2), (-B2 + sq)/(2*A2)].filter(t => t >= -1e-9 && t <= 1 + 1e-9); const t = ts.length ? ts[0] : 0; return [a[0] + dx*t, a[1] + dy*t]; };
      const pIn = hit(out[i - 1], out[i]), pOut = hit(out[j], out[j - 1]), m = out[Math.floor((i + j - 1)/2)], d = [m[0] - C[0], m[1] - C[1]];
      out.splice(i, j - i, pIn, ...ring(C, B.R, pIn, pOut, d), pOut); });
    return out; };
  let Lf = side(1), Rt = side(-1);
  // у круглого проёма край щели обрезаем точно по окружности
  const cutIn = (pts, C, R) => { let i = 0; while (i < pts.length - 1 && Math.hypot(pts[i][0] - C[0], pts[i][1] - C[1]) < R) i++; if (!i) return pts;
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], fx = a[0] - C[0], fy = a[1] - C[1], A2 = dx*dx + dy*dy, B2 = 2*(fx*dx + fy*dy), C2 = fx*fx + fy*fy - R*R;
    const t = (-B2 + Math.sqrt(Math.max(0, B2*B2 - 4*A2*C2)))/(2*A2); return [[a[0] + dx*t, a[1] + dy*t]].concat(pts.slice(i)); };
  if (o.startR) { Lf = cutIn(Lf, Q[0], o.startR); Rt = cutIn(Rt, Q[0], o.startR); }
  if (o.endR) { Lf = cutIn(Lf.slice().reverse(), Q[Q.length - 1], o.endR).reverse(); Rt = cutIn(Rt.slice().reverse(), Q[Q.length - 1], o.endR).reverse(); }
  const cap = (c, [dx, dy]) => { const a = []; for (let k = 1; k < 12; k++) { const ph = k/12*Math.PI; a.push([c[0] - dy*r*Math.cos(ph) + dx*r*Math.sin(ph), c[1] + dx*r*Math.cos(ph) + dy*r*Math.sin(ph)]); } return a; };
  const sides = {L:Lf.slice(), R:Rt.slice()};   // края щели по отдельности: по ним режется пол, если щель делит его на две доски
  const out = Lf.slice(), dE = dir(n - 1), d0 = dir(0);
  if (o.endR) out.push(...ring(Q[Q.length - 1], o.endR, Lf[Lf.length - 1], Rt[Rt.length - 1], dE)); else if (capEnd) out.push(...cap(q[n - 1], dE));
  out.push(...Rt.reverse());
  if (o.startR) out.push(...ring(Q[0], o.startR, Rt[Rt.length - 1], Lf[0], [-d0[0], -d0[1]])); else if (capStart) out.push(...cap(q[0], [-d0[0], -d0[1]]));
  out.sides = sides;
  return out;
}
/* убрать из контура слипшиеся точки и шипы-возвраты (точка на прямой, через которую контур идёт назад) */
function cleanPoly(pl) {
  let o = pl.slice(), changed = true;
  while (changed && o.length > 3) { changed = false;
    for (let i = 0; i < o.length && o.length > 3; i++) { const a = o[(i - 1 + o.length) % o.length], b = o[i], c = o[(i + 1) % o.length];
      const ab = [b[0] - a[0], b[1] - a[1]], bc = [c[0] - b[0], c[1] - b[1]], lab = Math.hypot(...ab), lbc = Math.hypot(...bc);
      const crs = Math.abs(ab[0]*bc[1] - ab[1]*bc[0]), dt = ab[0]*bc[0] + ab[1]*bc[1];
      if (lab < .02 || (crs < 1e-4*Math.max(lab, lbc, 1) && dt < 0)) { o.splice(i, 1); changed = true; i--; } } }
  return o;
}
/* шипы вдоль края длиной len: три шипа, крайние отступают на tabM от концов */
const tabsAlong = len => { const w = T.tab, m = T.tabM; return [m, len/2 - w/2, len - m - w].map(a => [a, a + w]); };
function starPts(cx, cy, R, r, n = 8) { const o = []; for (let i = 0; i < n*2; i++) { const a = Math.PI/2 + i*Math.PI/n, rr = i % 2 ? r : R; o.push([cx + rr*Math.cos(a), cy + rr*Math.sin(a)]); } return o; }
/* задники: арки-кулисы стоят ровно над выходами щелей; глазки — напротив глаз кукловодов */
function backPrims(which, exits) {
  const h = which === 'lower' ? P.hV : P.hA, ah = Math.min(T.arch.h, h - 4), aw = T.arch.w;
  const prims = exits.map(x => ({t:'poly', pts:archPts(x - aw/2, aw, ah), role:'arch', k:'arch'}));
  const info = {h, ah, aw, arches:exits.map(x => [x - aw/2, x + aw/2])};
  // ящик узкий, поэтому кукловоды разведены по краям: нижний сидит слева, верхний стоит справа; глазки — над их арками
  // глазки — над аркой; наверху сцена до карниза ниже, поэтому глазки сразу над аркой, под скатом
  const eu = which === 'lower' ? exits[0] : exits[exits.length - 1], ev = which === 'lower' ? h - 5 : Math.max(h - 6, ah + 2.5);
  prims.push({t:'circle', c:[eu-3.2,ev], r:.75, role:'eye', k:'eye'}, {t:'circle', c:[eu+3.2,ev], r:.75, role:'eye', k:'eye'});
  info.eye = [eu, ev];
  return {prims, info};
}
function model(doorDeg, opt) {
  if (doorDeg == null) doorDeg = 180;
  opt = opt || {};
  const L = levels(), W = P.W, D = P.D, {ts, tf, tp, td, hVal} = T, th = L.th, cs = Math.cos(th), sn = Math.sin(th), tn = Math.tan(th);
  // верх пласти ската над точкой x (левый скат — до середины, правый — после): по ней идёт верх створок
  const roofTop = x => L.t0 + (Math.min(x, W - x) + ts)*tn + tf/cs, roofUnder = x => L.t0 + (Math.min(x, W - x) + ts)*tn;
  // створки закрывают обе сцены — от верха фартука до скатов, верх створки повторяет скат с зазором dg
  const Wout = W + 2*ts, Dc = D + 2*tp, Hc = L.roof - L.y0, half = Wout/2, dw = half - 0.1, dg = T.dg, yd0 = L.f1 + dg;
  const dh = roofTop(-ts) - dg - yd0, dhc = roofTop(-ts + dw) - dg - yd0;
  // корпус на шипах: дно проходит шипами насквозь через боковины; полы задвигаются сзади в канавки боковин;
  // скаты лежат на боковинах, шипы на верхнем крае боковин проходят сквозь прорези скатов; на коньке скаты стыкуются на ус на шкантах
  const Dp = D + tp, TB3 = tabsAlong(Dp), gr = T.gr, joints = [];
  const FL = lowerFloor(), FU = upperFloor(), BL = backPrims('lower', FL.info.exits), BU = backPrims('upper', FU.info.exits);
  const parts = [], B = (x0,x1,y0,y1,z0,z1) => ({x0,x1,y0,y1,z0,z1});
  // задник для проверок: сплошные куски вокруг арок; над плечиками — плечики, свод считаем сплошным (запас)
  const archSolids = (Bk, y0, y1) => { const o = [], ar = Bk.info.arches.slice().sort((a, b) => a[0] - b[0]), A = T.arch; let x = 0;
    // для куклы радиусом до 2,7 по оси арки свод начинается на высоте полукруга в 2,7 от оси
    const ra = Bk.info.aw/2 - A.st, clr = Bk.info.ah - ra + Math.sqrt(Math.max(0, ra*ra - 2.7*2.7));
    ar.forEach(([a0, a1]) => { if (a0 > x) o.push(B(x, a0, y0, y1, D, D+tp));
      o.push(B(a0, a0 + A.st, y0 + A.sh, y1, D, D+tp), B(a1 - A.st, a1, y0 + A.sh, y1, D, D+tp), B(a0 + A.st, a1 - A.st, y0 + clr, y1, D, D+tp)); x = a1; });
    if (x < W) o.push(B(x, W, y0, y1, D, D+tp)); return o; };
  const add = (id, type, name, cat, mat, b, ext) => { const p = Object.assign({id, type, name, cat, mat, b, group:'corpus'}, ext || {}); parts.push(p); return p; };
  const sy = P.hStand;
  add('standTop', null, 'Подставка (стол или козлы)', 'stand', null, B(-7, W+7, sy-3, sy, -6, D+tp+6), {group:'stand'});
  [[-6,-2],[W+2,W+6]].forEach((xx,i) => [[-5,-1],[D+tp+1,D+tp+5]].forEach((zz,j) =>
    add('leg'+i+j, null, 'Подставка (стол или козлы)', 'stand', null, B(xx[0], xx[1], 0, sy-3, zz[0], zz[1]), {group:'stand'})));
  // боковина: u — глубина от переднего края, v — высота от низа. Гнёзда дна выходят на нижний край,
  // по верхнему краю — шипы вверх, сквозь прорези скатов
  // фасадные планки на шипах: шип на каждом конце планки входит в вырез на переднем крае боковины (по высоте — там, где нет петель створок),
  // а дно проходит через фартук тремя шипами вперёд; пояс — простая планка с шипами на концах
  const hingeYs = [8, dh - 8].map(v => yd0 + v), FT = [W*.15, W*.5, W*.85].map(x => [x - T.tab/2, x + T.tab/2]);
  const fTab = (y0, y1) => { let free = [[y0 + 1, y1 - 1]];
    hingeYs.forEach(yc => { const a = yc - 4, b = yc + 4;   /* петля 5 см + по 1,5 см */ free = free.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]]).filter(([p, q]) => q - p > .01); });
    const [p, q] = free.reduce((m, x) => x[1] - x[0] > m[1] - m[0] ? x : m, [0, 0]), hh = Math.min(8, q - p), c = (p + q)/2; return hh >= 2 ? [c - hh/2, c + hh/2] : null; };
  const FA = [['apron', L.y0, L.f1, 'bottom', L.y0, L.b1], ['frieze', L.c0 - hVal, L.f2, null, 0, 0]]
    .map(([id, y0, y1, pid, py0, py1]) => ({id, y0, y1, pid, py0, py1, tab:fTab(y0, y1)}));
  const BT = [(L.f1 + L.c0)/2, (L.f2 + L.t0)/2].map(yc => [yc - T.low.sideTab/2, yc + T.low.sideTab/2]);
  // шипы боковин в скаты: по глубине — симметрично относительно середины корпуса (оба ската — одна заготовка),
  // по высоте — от карниза до верхней пласти ската над внутренней гранью боковины; верх шипа скошен по скату (bevel), снаружи заподлицо
  const RT = [T.tabM, Dc/2 - T.tab/2, Dc - T.tabM - T.tab].map(a => [a, a + T.tab]), rtTop = L.t0 + ts*tn + tf/cs;
  const sideFace = at => {
    let ol = rectPts(0, 0, Dc, L.t0 - L.y0); const prims = [];
    [[L.y0, L.b1]].forEach(([y0, y1]) => TB3.forEach(([a, b]) => {
      const r = rectPts(a + tp, y0 - L.y0, b + tp, y1 - L.y0), s2 = splice(ol, r);
      if (s2) ol = s2; else prims.push({t:'poly', pts:r, role:'mortise', k:'mortise'}); }));
    RT.forEach(([a, b]) => { ol = splice(ol, rectPts(a, L.t0 - L.y0, b, rtTop - L.y0)); });
    FA.forEach(f => { if (f.tab) ol = splice(ol, rectPts(0, f.tab[0] - L.y0, tp, f.tab[1] - L.y0)); });
    // задники входят шипами на торцах в вырезы на заднем крае боковин (вырезы открыты назад: блок задника задвигается сзади)
    BT.forEach(([y0, y1]) => { ol = splice(ol, rectPts(Dc - tp, y0 - L.y0, Dc, y1 - L.y0)); });
    [[L.f1b, L.f1], [L.f2b, L.f2]].forEach(([y0, y1]) => prims.push({t:'poly', pts:rectPts(tp, y0 - L.y0, Dc, y1 - L.y0), role:'pocket', k:'pocket', depth:gr, at}));
    return {n:'x', outline:ol, prims, bevel:{ax:1, end:'max', k:tn, at:at === 'max' ? 1 : 0}};
  };
  // панель корпуса: по три шипа с каждого конца, длина шипа — толщина боковины (насквозь)
  const panelFace = prims => { let ol = rectPts(0, 0, W, Dp); TB3.forEach(([a, b]) => { ol = splice(ol, rectPts(-ts, a, 0, b)); ol = splice(ol, rectPts(W, a, W + ts, b)); });
    FT.forEach(([a, b]) => { ol = splice(ol, rectPts(a, -tp, b, 0)); }); return {n:'y', outline:ol, prims:prims || []}; };
  const panelJoints = (id, y0, y1) => { TB3.forEach(([a, b]) => { joints.push({id, host:'sideL', kind:'tab', g:'ps', b:B(-ts, 0, y0, y1, a, b)}, {id, host:'sideR', kind:'tab', g:'ps', b:B(W, W + ts, y0, y1, a, b)}); });
    const f = FA.find(q => q.pid === id); FT.forEach(([a, b]) => joints.push({id, host:f.id, kind:'tab', g:'pf', b:B(a, b, y0, y1, -tp, 0)})); };
  // планка: шипы на концах; окна (или вырезы с края) под передние шипы своей панели
  const fasciaFace = f => { let ol = rectPts(0, 0, W, f.y1 - f.y0); const prims = [];
    if (f.tab) [[-ts, 0], [W, W + ts]].forEach(([a, b]) => { ol = splice(ol, rectPts(a, f.tab[0] - f.y0, b, f.tab[1] - f.y0)); });
    if (f.pid) FT.forEach(([a, b]) => { const r = rectPts(a, f.py0 - f.y0, b, f.py1 - f.y0), s2 = splice(ol, r); if (s2) ol = s2; else prims.push({t:'poly', pts:r, role:'mortise', k:'fmortise'}); });
    if (f.tab) joints.push({id:f.id, host:'sideL', kind:'tab', g:'fs', b:B(-ts, 0, f.tab[0], f.tab[1], -tp, 0)}, {id:f.id, host:'sideR', kind:'tab', g:'fs', b:B(W, W + ts, f.tab[0], f.tab[1], -tp, 0)});
    return {n:'z', outline:ol, prims}; };
  add('sideL', 'side', 'Боковина левая', 'carcass', 'ply10', B(-ts, 0, L.y0, rtTop, -tp, D+tp), {face:sideFace('max')});
  add('sideR', 'side', 'Боковина правая', 'carcass', 'ply10', B(W, W+ts, L.y0, rtTop, -tp, D+tp), {face:sideFace('min')});
  add('bottom', 'panel', 'Дно', 'carcass', 'ply10', B(0, W, L.y0, L.b1, 0, D+tp), {face:panelFace()}); panelJoints('bottom', L.y0, L.b1);
  // задник нижней сцены: шипы снизу вклеены в вырезы середины пола; сверху шипов нет (потолка нет), держат торцевые шипы в боковинах
  FL.info.tabsX.forEach(([x0, x1]) => joints.push({id:'backL', host:'floor1c', kind:'tab', g:'bf', b:B(x0, x1, L.f1b, L.f1, D, Dp)}));
  [['floor1', L.f1b, L.f1], ['floor2', L.f2b, L.f2]].forEach(([id, y0, y1]) => joints.push({id, host:'sideL', kind:'tongue', b:B(-gr, 0, y0, y1, 0, Dp)}, {id, host:'sideR', kind:'tongue', b:B(W, W + gr, y0, y1, 0, Dp)}));
  // полы — по две доски: внешняя (в канавках боковин) и середина (на заднике). Для расчёта пересечений — куски заведомо из дерева
  const r2 = P.slotW/2;
  { const rl = FL.info.rail, O = FL.info.opens;
    add('floor1', 'floor-lower', 'Пол нижней сцены', 'floor', 'ply10', B(0, W, L.f1b, L.f1, 0, D+tp), {face:{n:'y', outline:FL.outer, prims:FL.prims},
      solids:[B(O[0].c[0] + O[0].rx + .05, W/2 - r2 - .05, L.f1b, L.f1, 0, T.low.stemZ - .05), B(W/2 + r2 + .05, O[1].c[0] - O[1].rx - .05, L.f1b, L.f1, 0, T.low.stemZ - .05),
        B(0, O[0].c[0] - O[0].rx - .05, L.f1b, L.f1, 0, Dp), B(O[1].c[0] + O[1].rx + .05, W, L.f1b, L.f1, 0, Dp)]});
    const zi = rl.zf + r2 + T.low.crossIn + 1;
    add('floor1c', 'floor-center', 'Середина нижней сцены', 'floor', 'ply10', B(0, W, L.f1b, L.f1, 0, D+tp), {face:{n:'y', outline:FL.inner, prims:[]},
      solids:[B(W/2 - 6, W/2 + 6, L.f1b, L.f1, zi, Dp)]}); }
  // трон с Иродом стоит на середине нижнего пола (декор, условно)
  { const tz1 = D - 2, tw = 10, td2 = 8;
    add('throneS', null, 'Трон Ирода (декор, условно)', 'decor', null, B(W/2 - tw/2 + .6, W/2 + tw/2 - .6, L.f1, L.f1 + 6, tz1 - td2 + .6, tz1 - .6));
    add('throneB', null, 'Трон Ирода (декор, условно)', 'decor', null, B(W/2 - tw/2 + .6, W/2 + tw/2 - .6, L.f1 + 6, L.f1 + 13, tz1 - 2.6, tz1 - .6));
    add('herod', null, 'Ирод на троне (условно)', 'decor', null, B(W/2 - 2.4, W/2 + 2.4, L.f1 + 6, L.f1 + 6 + P.figH*.7, tz1 - td2 + 1, tz1 - 2.6)); }
  // потолка нижней сцены нет (Маша: не нужен): над нижней сценой сразу зона руки Б, спереди её закрывает пояс
  { const rl = FU.info.rail, xs0 = FU.info.exits[0] - r2 - .05, xs1 = FU.info.exits[1] + r2 + .05;
    add('floor2', 'floor-upper', 'Пол верхней сцены', 'floor', 'ply10', B(0, W, L.f2b, L.f2, 0, D+tp), {face:{n:'y', outline:FU.outer, prims:[]},
      solids:[B(0, W, L.f2b, L.f2, 0, rl.zf - r2 - .05), B(0, xs0, L.f2b, L.f2, 0, Dp), B(xs1, W, L.f2b, L.f2, 0, Dp)]});
    add('floor2c', 'floor-upper-center', 'Середина верхней сцены', 'floor', 'ply10', B(0, W, L.f2b, L.f2, 0, D+tp), {face:{n:'y', outline:FU.inner, prims:[]},
      solids:[B(W/2 - 8, W/2 + 8, L.f2b, L.f2, rl.zf + r2 + .1, Dp)]}); }
  { let ol = rectPts(0, 0, W, P.hV); FL.info.tabsX.forEach(([x0, x1]) => { ol = splice(ol, rectPts(x0, -T.tf, x1, 0)); });
    [[-ts, 0], [W, W + ts]].forEach(([a, b]) => { ol = splice(ol, rectPts(a, BT[0][0] - L.f1, b, BT[0][1] - L.f1)); });
    add('backL', 'back-lower', 'Задник нижней сцены', 'back-warm', 'ply6', B(0, W, L.f1, L.c0, D, D+tp), {face:{n:'z', outline:ol, prims:BL.prims}, solids:archSolids(BL, L.f1, L.c0)}); }
  // задник верхней сцены — пятиугольный: верхние кромки идут под скатами, вплотную к их нижней пласти
  { const hE = roofUnder(0) - L.f2, hR = L.yu - L.f2;
    let ol = [[0, 0], [W, 0], [W, hE], [W/2, hR], [0, hE]]; FU.info.tabsX.forEach(([x0, x1]) => { ol = splice(ol, rectPts(x0, -T.tf, x1, 0)); });
    [[-ts, 0], [W, W + ts]].forEach(([a, b]) => { ol = splice(ol, rectPts(a, BT[1][0] - L.f2, b, BT[1][1] - L.f2)); });
    add('backU', 'back-upper', 'Задник верхней сцены', 'back-cold', 'ply6', B(0, W, L.f2, L.yu, D, D+tp), {face:{n:'z', outline:ol, prims:BU.prims},
      solids:archSolids(BU, L.f2, L.t0).concat([{poly:[[0, L.t0], [W, L.t0], [W, L.f2 + hE], [W/2, L.yu], [0, L.f2 + hE]], z0:D, z1:D+tp}])}); }
  [['backL', BT[0]], ['backU', BT[1]]].forEach(([id, [y0, y1]]) => joints.push({id, host:'sideL', kind:'tab', g:'bs', b:B(-ts, 0, y0, y1, D, Dp)}, {id, host:'sideR', kind:'tab', g:'bs', b:B(W, W + ts, y0, y1, D, Dp)}));
  FU.info.tabsX.forEach(([x0, x1]) => joints.push({id:'backU', host:'floor2c', kind:'tab', g:'bf', b:B(x0, x1, L.f2b, L.f2, D, Dp)}));
  add('apron', 'apron', 'Фартук', 'fascia', 'ply6', B(0, W, L.y0, L.f1, -tp, 0), {face:fasciaFace(FA[0])});
  add('frieze', 'frieze', 'Пояс между этажами', 'fascia', 'ply6', B(0, W, L.c0-hVal, L.f2, -tp, 0), {face:fasciaFace(FA[1])});
  // скаты: доска 10 мм, в заготовке u — вдоль ската от нижнего края, v — по глубине от переднего края корпуса.
  // Нижняя пласть проходит через внешнее верхнее ребро боковины; свес ov за боковину. Прорези под шипы боковины —
  // по ширине шипа вплотную, вдоль ската — на всю наклонную тень шипа ts/cos + tf·tg. На коньке — стык на ус:
  // торец ската скошен так, что после сборки он стоит отвесно по середине x = W/2; верхняя пласть длиннее нижней на tf·tg.
  // Скаты встык, торец в торец, на клею и шкантах поперёк стыка (горизонтально, скрыты в теле). Ничего не выступает:
  // верхние пласти сходятся ровно на коньке. Правый скат — та же заготовка, повёрнутая на 180° (скос тоже снизу).
  const RF = T.roof, Lu = RF.ov + (W/2 + ts)/cs, Lb = Lu + tf*tn, DW = RF.dowel;
  const roofBlank = (() => { const sw = ts/cs + tf*tn; return {ol:rectPts(0, 0, Lb, Dc), slots:RT.map(([a, b]) => rectPts(RF.ov, a, RF.ov + sw, b)), sw}; })();
  const rot180 = pl => pl.map(q => [Lb - q[0], Dc - q[1]]);
  { const E = [-ts - RF.ov*cs, L.t0 - RF.ov*sn];
    add('roofL', 'roof', 'Скат левый', 'carcass', 'ply10', B(E[0], E[0] + Lb, E[1], E[1] + tf, -tp, Dc - tp),
      {group:'roof', face:{n:'y', outline:roofBlank.ol, prims:roofBlank.slots.map(pts => ({t:'poly', pts, role:'mortise', k:'rmortise'})), bevel:{ax:0, end:'max', k:tn, at:1}},
       rot:{axis:'z', angle:th, pivot:[E[0], E[1], 0]}, hosts:['sideL', 'roofR']}); }
  { const E = [W + ts + RF.ov*cs, L.t0 - RF.ov*sn];
    add('roofR', 'roof', 'Скат правый', 'carcass', 'ply10', B(E[0] - Lb, E[0], E[1], E[1] + tf, -tp, Dc - tp),
      {group:'roof', face:{n:'y', outline:rot180(roofBlank.ol), prims:roofBlank.slots.map(pts => ({t:'poly', pts:rot180(pts), role:'mortise', k:'rmortise'})), bevel:{ax:0, end:'min', k:tn, at:1}},
       rot:{axis:'z', angle:-th, pivot:[E[0], E[1], 0]}, hosts:['sideR', 'roofL']}); }
  // шканты конька: горизонтально поперёк стыка, по l/2 в каждый скат. Высота — посередине между нижней пластью у стыка
  // и верхней пластью на конце шканта: запас дерева сверху и снизу одинаковый
  const dwY = (L.yu + L.apex - DW.l/2*tn)/2, dwZ = Array.from({length:DW.n}, (_, i) => -tp + Dc*(2*i + 1)/(2*DW.n));
  dwZ.forEach((z, i) => add('dowel' + i, null, 'Шкант конька', 'hw', null, B(W/2 - DW.l/2, W/2 + DW.l/2, dwY - DW.d/2, dwY + DW.d/2, z - DW.d/2, z + DW.d/2),
    {group:'roof', hosts:['roofL', 'roofR'], dowel:{c:[W/2, dwY, z], r:DW.d/2, l:DW.l}}));
  const roof = {Lu, Lb, RT, rtTop, sw:roofBlank.sw, ov:RF.ov, dwY, dwZ, dowel:DW, bev:tf*tn};
  const ang = doorDeg * Math.PI / 180;
  const doorOl = left => left ? [[0, 0], [dw, 0], [dw, dhc], [0, dh]] : [[0, 0], [dw, 0], [dw, dh], [0, dhc]];
  add('doorL', 'door', 'Створка левая', 'door', 'ply6', B(-ts, -ts+dw, yd0, yd0+dhc, -tp-td, -tp), {group:'doors', face:{n:'z', outline:doorOl(true), prims:[]}, rotSign:-1, rot:{axis:'y', angle:-ang, pivot:[-ts, 0, -tp-td]}});
  add('doorR', 'door', 'Створка правая', 'door', 'ply6', B(W+ts-dw, W+ts, yd0, yd0+dhc, -tp-td, -tp), {group:'doors', face:{n:'z', outline:doorOl(false), prims:[]}, rotSign:1, rot:{axis:'y', angle:ang, pivot:[W+ts, 0, -tp-td]}});
  // петли створок: ось на внешнем переднем углу боковины; неподвижное крыло на боковине, подвижное на створке
  const hl = 5, hwid = 2.5, ht = .1, hingeY = hingeYs;
  hingeY.forEach((yc, i) => [['L', -ts, -1, 'doorL', 'sideL'], ['R', W + ts, 1, 'doorR', 'sideR']].forEach(([s2, px, sg, door, side]) => {
    const id = 'hinge' + s2 + i, asm = {assembly:id, hosts:[door, side], cat:'hw'};
    const xo = sg < 0 ? [px - ht, px] : [px, px + ht], xm = sg < 0 ? [px, px + hwid] : [px - hwid, px];
    add(id + 'f', null, 'Петля створки', 'hw', null, B(xo[0], xo[1], yc - hl/2, yc + hl/2, -tp - td, -tp + hwid - td), Object.assign({}, asm));
    add(id + 'm', null, 'Петля створки', 'hw', null, B(xm[0], xm[1], yc - hl/2, yc + hl/2, -tp - td - ht, -tp - td),
      Object.assign({group:'doors', rotSign:sg, rot:{axis:'y', angle:sg*ang, pivot:[px, 0, -tp - td]}}, asm));
    add(id + 'p', null, 'Петля створки', 'hw', null, B(px - .3, px + .3, yc - hl/2, yc + hl/2, -tp - td - .3, -tp - td + .3), Object.assign({}, asm));
  }));
  // пещера — внутри верхней дуги, у задника
  const ch = Math.min(20, P.hA - 12), cw = 9;
  let caveFront = D - 8; FU.info.hook.forEach(q => { if (Math.abs(q[0] - W/2) <= cw + 3.6) caveFront = Math.min(caveFront, Math.max(caveFront, q[1] + 3.6)); });
  const inU = FU.info.hook.filter(q => Math.abs(q[0] - W/2) <= cw + 3.6).reduce((m, q) => Math.max(m, q[1]), 0) + 3.6;
  caveFront = Math.max(inU, D - 8);
  add('caveL', null, 'Пещера (декор, условно)', 'decor', null, B(W/2-cw, W/2-cw+2, L.f2, L.f2+ch, caveFront, D));
  add('caveR', null, 'Пещера (декор, условно)', 'decor', null, B(W/2+cw-2, W/2+cw, L.f2, L.f2+ch, caveFront, D));
  add('caveT', null, 'Пещера (декор, условно)', 'decor', null, B(W/2-cw, W/2+cw, L.f2+ch-2, L.f2+ch, caveFront, D));
  const a1 = along(FU.info.hook, .35), a2 = along(FU.info.hook, .7), w1 = along(FL.info.arc, .25), w2 = along(FL.info.arc, .75);
  const pups = [
    {id:'pu1', name:'Пастух', tier:'upper', x:a1[0], z:a1[1]}, {id:'pu2', name:'Волхв', tier:'upper', x:a2[0], z:a2[1]},
    {id:'pl2', name:'Воин', tier:'lower', x:w1[0], z:w1[1]}, {id:'pl3', name:'Воин', tier:'lower', x:w2[0], z:w2[1]}
  ].map(o => Object.assign(o, {yF: o.tier === 'upper' ? L.f2 : L.f1, yB: o.tier === 'upper' ? L.f2b : L.f1b}));
  // габарит заготовки с шипами — по контуру
  parts.forEach(p => { if (!p.face || !p.face.outline) return; const us = p.face.outline.map(q => q[0]), vs = p.face.outline.map(q => q[1]), b = p.b;
    p.cut = [Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs), p.face.n === 'x' ? b.x1 - b.x0 : p.face.n === 'y' ? b.y1 - b.y0 : b.z1 - b.z0]; });
  return {parts, pups, L, FL, FU, BL, BU, Wout, Dc, Hc, dw, dh, dhc, dg, half, ch, joints, fascia:FA, roof, roofTop, roofUnder};
}

function xform(p, q) {
  if (!p.rot) return q;
  const [px, py, pz] = p.rot.pivot, a = p.rot.angle, c = Math.cos(a), s = Math.sin(a), x = q[0]-px, y = q[1]-py, z = q[2]-pz;
  if (p.rot.axis === 'y') return [px + x*c - z*s, py + y, pz + x*s + z*c];
  if (p.rot.axis === 'x') return [px + x, py + y*c - z*s, pz + y*s + z*c];
  return [px + x*c - y*s, py + x*s + y*c, pz + z];
}
function verts(p) {
  if (p.prism) { const o = []; p.prism.poly.forEach(q => { o.push([q[0], q[1], p.prism.z0], [q[0], q[1], p.prism.z1]); }); return o; }
  if (p.face && p.face.bevel) { const S = boardShape(p), o = []; for (const u of [S.bb[0], S.bb[2]]) for (const v of [S.bb[1], S.bb[3]]) for (const d of [0, S.t]) o.push(xform(p, S.to3(u, v, d))); return o; }
  const b = p.b, o = []; for (const x of [b.x0,b.x1]) for (const y of [b.y0,b.y1]) for (const z of [b.z0,b.z1]) o.push(xform(p, [x,y,z])); return o;
}

/* ---------- проверка пересечений ----------
   Каждая деталь — выпуклое тело: коробка (возможно повёрнутая на петле) или призма
   (многоугольник в плоскости x-y, вытянутый по z: фронтоны, скаты). Пересечение ищем
   по теореме о разделяющей оси: если хоть на одной оси проекции не перекрываются
   больше чем на допуск — тела не пересекаются. Касание (0 мм) пересечением не считается. */
const TOL = 0.02;
function convex(p) {
  const V = verts(p);
  if (p.prism) {
    const pl = hull(p.prism.poly), N = [[0,0,1]], E = [[0,0,1]];
    pl.forEach((q, i) => { const r = pl[(i + 1) % pl.length], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1; N.push([dy/l, -dx/l, 0]); E.push([dx/l, dy/l, 0]); });
    return {V, N, E};
  }
  const ax = [[1,0,0],[0,1,0],[0,0,1]].map(a => { const o = xform(p, [0,0,0]), t = xform(p, a); return [t[0]-o[0], t[1]-o[1], t[2]-o[2]]; });
  return {V, N:ax, E:ax};
}
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
/* глубина взаимного проникновения двух выпуклых тел, см (≤ 0 — не пересекаются) */
function penetration(A, B) {
  const bb = C => C.bb || (C.bb = C.V.reduce((m, v) => [Math.min(m[0], v[0]), Math.min(m[1], v[1]), Math.min(m[2], v[2]), Math.max(m[3], v[0]), Math.max(m[4], v[1]), Math.max(m[5], v[2])], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]));
  const a = bb(A), b = bb(B);
  for (let k = 0; k < 3; k++) { const o = Math.min(a[k+3], b[k+3]) - Math.max(a[k], b[k]); if (o <= TOL) return o; }
  let best = Infinity;
  const test = ax => {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of A.V) { const d = dot(v, ax); if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const v of B.V) { const d = dot(v, ax); if (d < b0) b0 = d; if (d > b1) b1 = d; }
    return Math.min(a1, b1) - Math.max(a0, b0);
  };
  for (const ax of A.N.concat(B.N)) { const o = test(ax); if (o <= TOL) return o; if (o < best) best = o; }
  for (const e of A.E) for (const f of B.E) { const c = cross(e, f), l = Math.hypot(c[0], c[1], c[2]); if (l < 1e-6) continue;
    const o = test([c[0]/l, c[1]/l, c[2]/l]); if (o <= TOL) return o; if (o < best) best = o; }
  return best;
}
/* соприкосновение: наименьшее перекрытие проекций по всем осям (≥ −0,05 — тела касаются или пересекаются) */
function contact(A, B) {
  const axes = A.N.concat(B.N); A.E.forEach(e => B.E.forEach(f => { const c = cross(e, f), l = Math.hypot(c[0], c[1], c[2]); if (l > 1e-6) axes.push([c[0]/l, c[1]/l, c[2]/l]); }));
  let best = Infinity;
  for (const ax of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of A.V) { const d = dot(v, ax); if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const v of B.V) { const d = dot(v, ax); if (d < b0) b0 = d; if (d > b1) b1 = d; }
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o < best) best = o; if (best < -.2) return best;
  }
  return best;
}
/* капсула (отрезок a–b радиуса r) против выпуклого тела: точки отрезка против тела, раздутого на r */
function capsuleDepth(c, C) {
  let worst = -Infinity;
  for (let i = 0; i <= 12; i++) {
    const t = i/12, q = [c.a[0] + (c.b[0]-c.a[0])*t, c.a[1] + (c.b[1]-c.a[1])*t, c.a[2] + (c.b[2]-c.a[2])*t];
    let d = Infinity; // глубина точки внутри тела, раздутого на r (минимум по осям граней)
    for (const n of C.N) { let lo = Infinity, hi = -Infinity; C.V.forEach(v => { const k = dot(v, n); if (k < lo) lo = k; if (k > hi) hi = k; }); const k = dot(q, n); d = Math.min(d, Math.min(k - (lo - c.r), (hi + c.r) - k)); }
    worst = Math.max(worst, d);
  }
  return worst;
}
function wbox(p) { const r = {x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z0:1e9,z1:-1e9}; verts(p).forEach(q => { r.x0 = Math.min(r.x0,q[0]); r.x1 = Math.max(r.x1,q[0]); r.y0 = Math.min(r.y0,q[1]); r.y1 = Math.max(r.y1,q[1]); r.z0 = Math.min(r.z0,q[2]); r.z1 = Math.max(r.z1,q[2]); }); return r; }
/* координаты на пласти: z — u по x, v по y; y — u по x, v по z; x — u по z, v по y */
function faceW(p, u, v) { const b = p.b, n = p.face.n; return n === 'z' ? [b.x0+u, b.y0+v, (b.z0+b.z1)/2] : n === 'y' ? [b.x0+u, (b.y0+b.y1)/2, b.z0+v] : [(b.x0+b.x1)/2, b.y0+v, b.z0+u]; }
function faceSize(p) { const b = p.b, n = p.face.n; return n === 'z' ? [b.x1-b.x0, b.y1-b.y0] : n === 'y' ? [b.x1-b.x0, b.z1-b.z0] : [b.z1-b.z0, b.y1-b.y0]; }
/* заготовка как плоская фигура: внешний контур (с шипами, вырезами с края, щелями от края), сквозные дыры,
   круглые отверстия, карманы (канавки на часть толщины). to3(u, v, d) — точка заготовки в координатах ящика,
   d — глубина от нижней по оси пласти стороны. Работает и для деталей без описанной пласти (прямоугольник по двум большим сторонам). */
function boardShape(p) {
  const b = p.b, d3 = {x:b.x1 - b.x0, y:b.y1 - b.y0, z:b.z1 - b.z0};
  const n = p.face ? p.face.n : Object.keys(d3).reduce((m, k) => d3[k] < d3[m] ? k : m, 'x');
  const w = n === 'x' ? d3.z : d3.x, h = n === 'y' ? d3.z : d3.y, t = d3[n];
  let outer = p.face && p.face.outline ? p.face.outline.map(q => q.slice()) : rectPts(0, 0, w, h);
  const us = outer.map(q => q[0]), vs = outer.map(q => q[1]), bb = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
  const onEdge = q => q[0] < bb[0] + .01 || q[0] > bb[2] - .01 || q[1] < bb[1] + .01 || q[1] > bb[3] - .01;
  const holes = [], circles = [], pockets = [];
  (p.face ? p.face.prims : []).forEach(pr => {
    if (pr.member) return;   // проёмы и поперечные вырезы рельса входят в его фигуру
    if (pr.t === 'circle') { circles.push({c:pr.c, r:pr.r}); return; }
    let poly = pr.t === 'stroke' ? strokePoly(pr.pts, pr.w, !onEdge(pr.pts[0]), !onEdge(pr.pts[pr.pts.length - 1]), pr) : pr.pts.map(q => q.slice());
    if (pr.t === 'stroke' && onEdge(pr.pts[0])) {   // щель от края: оба угла начала — точно на кромке
      const q = pr.pts[0], k = Math.abs(q[0] - bb[0]) < .01 || Math.abs(q[0] - bb[2]) < .01 ? 0 : 1; [poly[0], poly[poly.length - 1]].forEach(c => { c[k] = q[k]; }); }
    if (pr.group) p.face.prims.filter(m => m.member === pr.group && m.merge).forEach(m => { const s2 = splice(m.pts, poly); if (s2) poly = s2; });
    if (pr.role === 'pocket') { pockets.push({pts:poly, depth:pr.depth, at:pr.at || 'max', role:pr.role}); return; }
    poly = cleanPoly(poly);
    const s2 = splice(outer, poly); if (s2) outer = cleanPoly(s2); else holes.push(poly);
  });
  // скос торца (конёк ската, верх шипов боковины): у края end по оси ax заготовка короче на k·(t − d) (at = 1) или k·d (at = 0);
  // в файле для станка контур полный, скос снимается после резки. to3 сдвигает точки этого края по скосу.
  const bv = p.face && p.face.bevel, bvEnd = bv ? (bv.end === 'max' ? bb[2 + bv.ax] : bb[bv.ax]) : 0, bvSg = bv && bv.end === 'max' ? -1 : 1;
  const bvRem = d => bv ? bv.k*(bv.at ? t - d : d) : 0;
  const sh = (u, v, d) => { if (!bv || Math.abs((bv.ax ? v : u) - bvEnd) > 1e-6) return [u, v]; const r = bvSg*bvRem(d); return bv.ax ? [u, v + r] : [u + r, v]; };
  const to3 = (u0, v0, d) => { const [u, v] = sh(u0, v0, d); return n === 'x' ? [b.x0 + d, b.y0 + v, b.z0 + u] : n === 'y' ? [b.x0 + u, b.y0 + d, b.z0 + v] : [b.x0 + u, b.y0 + v, b.z0 + d]; };
  const from3 = q => n === 'x' ? [q[2] - b.z0, q[1] - b.y0, q[0] - b.x0] : n === 'y' ? [q[0] - b.x0, q[2] - b.z0, q[1] - b.y0] : [q[0] - b.x0, q[1] - b.y0, q[2] - b.z0];
  return {n, w, h, t, bb, outer, holes, circles, pockets, to3, from3, bevel:bv ? {ax:bv.ax, end:bvEnd, sg:bvSg, rem:bvRem} : null};
}
const inPoly2 = (q, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1]) + a[0]) c = !c; } return c; };
/* есть ли дерево в точке заготовки (u, v) на глубине d */
function solidAt(S, u, v, d) {
  if (d < 0 || d > S.t || !inPoly2([u, v], S.outer)) return false;
  if (S.bevel) { const B = S.bevel, c = B.ax ? v : u, lim = B.end + B.sg*B.rem(d); if (B.sg < 0 ? c > lim : c < lim) return false; }
  if (S.holes.some(h => inPoly2([u, v], h)) || S.circles.some(c => Math.hypot(u - c.c[0], v - c.c[1]) < c.r)) return false;
  return !S.pockets.some(k => inPoly2([u, v], k.pts) && (k.at === 'max' ? d > S.t - k.depth : d < k.depth));
}
function hull(pts) {
  const p = pts.map(a => [+a[0].toFixed(4), +a[1].toFixed(4)]).sort((a,b) => a[0]-b[0] || a[1]-b[1]); if (p.length < 3) return p;
  const cr = (o,a,b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length-2], lo[lo.length-1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length-1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length-2], up[up.length-1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up);
}

/* ---------- материалы и типы деталей ---------- */
const MAT = {
  ply10:{l:'Фанера 10 мм', t:1.0, kg:6.0}, ply9:{l:'Фанера 9 мм', t:0.9, kg:5.4}, ply6:{l:'Фанера 6 мм', t:0.6, kg:3.6},
  bar22:{l:'Брусок 20×20 мм', kgm:.2}};
const GROUPS = [
  ['Корпус', ['side','panel','roof'], 'Основа. Боковины, дно и два ската из фанеры 10 мм вырезаются на ЧПУ и собираются на шипах насквозь, на клею. Потолка у нижней сцены нет: над ней сразу зона руки, спереди закрытая поясом. Крышки нет: треугольник под скатами — часть верхней сцены, спереди он открыт. Брусков и саморезов нет.', 'основа'],
  ['Фасад', ['apron','frieze','door'], 'Основа. Планки сидят на шипах: концами входят в вырезы на переднем крае боковин, дно проходит через фартук шипами вперёд. Фартук накрывает торцы дна и нижнего пола, пояс — торец верхнего пола: шва спереди нет. Пояс клеится: вместо потолка он связывает боковины посередине. Створки висят на петлях, закрывают корпус выше фартука и сверху повторяют скаты.', 'основа'],
  ['Сцена', ['floor-lower','floor-center','back-lower','floor-upper','floor-upper-center','back-upper'], 'Можно менять. Оба рельса сплошные и отрезают середину пола. Внешняя доска задвигается сзади в канавки боковин, середина приклеена шипами к фанерному заднику, и этот блок тоже задвигается сзади. Всё без клея к корпусу и вынимается назад. Рельсы, вырезы, проёмы, арки и глазки — по финальной схеме: их можно поменять, вырезав новые доски по тем же габаритам.', 'можно менять']];
/* Сцена: детали, которые ставятся без клея и меняются вместе с драматургией. */
const STAGE = new Set(GROUPS.find(g => g[0] === 'Сцена')[1]);
const DECOR = new Set();
const DECOR_NOTE = '';
const STAGE_NOTE = 'Деталь сцены. Габариты и посадка — основа, их не трогаем. Вырезы — по картонному макету: их можно переделать, когда станет ясна драматургия. Деталь ставится без клея и вынимается назад.';
const ORDER = GROUPS.flatMap(g => g[1]);
/* имя файла заготовки в архиве для станка */
const FILE = id => id + '.dxf';
const CNC = (id, mat) => `Вырезать на ЧПУ из ${mat} по файлу ${FILE(id)} из архива для станка. Размеры в файле в миллиметрах, 1:1.`;

/* Описание каждого типа детали: название, вид на чертеже, где стоит, как сделать. */
function typeInfo(M) {
  const L = M.L, W = P.W, sw = fmt(P.slotW), Dc = M.Dc, Hc = M.Hc, gr = fmt(T.gr*10), tb = fmt(T.tab), tl = fmt(T.ts*10), A = T.arch, O = T.low.open, R = M.roof;
  const deg = fmt(L.th*180/Math.PI), arch = `${fmt(A.w)} × ${fmt(A.h)} с плечиками на высоте ${fmt(A.sh)} (уступ ${fmt(A.st*10)} мм с каждой стороны), верх полукругом R${fmt((A.w/2 - A.st)*10)} мм`;
  const FIT = 'Гнёзда под шипы — размер в размер толщины листа, без зазора. Внутренние углы гнёзд в файле острые: подрезки под радиус фрезы (dogbone) добавить в своей программе.';
  const FIXT = 'Шипы на концах — длиной в толщину боковины, окна и вырезы под шипы панели — размер в размер, без зазора.';
  return {
    side: {name:'Боковина', note:'левая и правая зеркальные', view:'Вид изнутри, на левую боковину; передний край слева. Правая — зеркально.',
      where:'Левая и правая стенки корпуса, до карниза. В них входят шипы дна и фасадных планок, а в канавки с внутренней стороны задвигаются полы. Три шипа на верхнем крае проходят сквозь прорези ската.',
      make:[CNC('side-L', 'фанеры 10 мм') + ' Правая боковина — файл side-R.dxf: она зеркальная.',
        'Гнёзда под шипы дна выходят на нижний край. На переднем крае — вырезы под шипы фартука и пояса, на заднем — под торцевые шипы задников.',
        `Шипы на верхнем крае — высотой ${fmt((R.rtTop - L.t0)*10)} мм (так в файле): верх шипа вровень с верхней пластью ската у внутренней грани боковины. Снаружи он на ${fmt(T.ts*Math.tan(L.th)*10)} мм выше ската — после сборки сострогать или зашкурить заподлицо со скатом, по уклону ската. На 3D и общих видах шипы показаны уже заподлицо.`,
        `Канавки под полы — с внутренней стороны, глубиной ${gr} мм, от заднего края до упора в ${fmt(T.tp*10)} мм от переднего. В файле они на отдельном слое POCKET. На левой и правой боковине канавки должны смотреть друг на друга.`,
        FIT]},
    panel: {name:'Дно', note:'', view:'Вид сверху, передний край внизу.',
      where:'Низ ящика, стоит на подставке. По три шипа с каждого конца проходят боковины насквозь, ещё три спереди — фартук.',
      make:[CNC('panel', 'фанеры 10 мм'), `Боковые шипы ${tb} × ${tl} мм длиной в толщину боковины, передние — длиной в толщину планки (${fmt(T.tp*10)} мм). После сборки торцы шипов выходят заподлицо.`]},
    roof: {name:'Скат', note:'левый и правый — одна заготовка', view:'Заготовка сверху: слева нижний край ската (карниз), справа — конёк; передний край корпуса внизу.',
      where:`Два ската над верхней сценой, под углом ${deg}° к горизонту. Крышки и чердака нет: треугольник под скатами — часть верхней сцены, спереди открыт. Скат лежит нижней пластью на внешнем верхнем ребре боковины, свес за боковину ${fmt(R.ov)} см вдоль ската; шипы боковины проходят сквозь три прорези. На коньке скаты стыкуются на ус: торцы скошены и после сборки стоят отвесно точно по середине, верхние пласти сходятся в одну линию конька — ничего не торчит. Стык на клею и ${R.dowel.n} скрытых шкантах Ø${fmt(R.dowel.d*10)} мм. Правый скат — та же заготовка, повёрнутая на 180°.`,
      make:[CNC('roof', 'фанеры 10 мм') + ' Нужно 2 шт. В файле прямоугольник: длина по верхней пласти.',
        `Прорези под шипы боковины ${fmt(R.sw)} × ${tb} см: по ширине шипа вплотную, вдоль ската — с запасом под наклон, клей заполнит зазор.`,
        `Торец у конька скосить: пила наклонена на ${deg}° от прямого реза, по верхней пласти длина остаётся ${fmt(R.Lb*10)} мм (как в файле), по нижней — ${fmt(R.Lu*10)} мм, то есть снизу снимается клин ${fmt(R.bev*10)} мм. Оба ската скашиваются одинаково, клин снимается с нижней пласти — той, что ляжет на боковины. Пробный рез — на обрезке, двумя обрезками проверить, что стык смыкается без щели.`,
        `Шканты конька: ${R.dowel.n} шт Ø${fmt(R.dowel.d*10)} × ${fmt(R.dowel.l*10)} мм, в торец у конька, по ${fmt(R.dowel.l*5)} мм в каждый скат. Отверстия горизонтальные (когда скат стоит на месте), то есть под углом ${deg}° к пласти; центр на ${fmt((R.dwY - L.yu)*10)} мм выше нижнего ребра торца (по отвесу), по глубине — ${R.dwZ.map(z => fmt((z + T.tp)*10)).join(', ')} мм от переднего края. Сверлить по кондуктору — брусок с отверстием, скошенный на тот же угол; отверстия обоих скатов размечать вместе, приложив торцы.`,
        'Сначала скаты склеить между собой на столе (ПВА на торцы и в отверстия, шканты), выверив угол по шаблону; потом готовую двускатную крышу опустить сверху прорезями на шипы боковин.']},
    'floor-lower': {name:'Пол нижней сцены', note:'внешняя доска', view:'Вид сверху, передний край (зритель) внизу, задний край со стороны кукловодов вверху. Ось рельса — штрихпунктир.',
      where:`Пол дворца Ирода, по финальной схеме. Рельс — полукруг от заднего края под левой аркой вперёд и назад под правую арку. Дуга отрезает середину пола — это отдельная доска на заднике. Эта, внешняя, доска задвигается краями в канавки боковин до упора в фартук. У передних углов — два овальных проёма ${fmt(O.rx*2)} × ${fmt(O.rz*2)}; от каждого к рельсу — косой вырез по линии к центру дуги, за рельсом он продолжается в середине. От низа дуги к рампе — щель, до края не доходит ${fmt(T.low.stemZ - P.slotW/2)} см.`,
      make:[CNC('floor-lower', 'фанеры 10 мм'),
        `Доска шире сцены на две канавки: по ${gr} мм с каждой стороны заходит в боковину. По ширине — без зазора, по толщине — от руки.`,
        'Вырез под середину — дуга окружности, её центр (на заднем крае) и радиус на чертеже.',
        'Прошкурить края.']},
    'floor-center': {name:'Середина нижней сцены', note:'держится на заднике', view:'Вид сверху, передний край (зритель) внизу, задний край вверху.',
      where:`Часть нижнего пола внутри дуги рельса — полукруг, в нём два тупиковых выреза по ${fmt(T.low.crossIn)} см: продолжения косых вырезов от проёмов. На ней стоит трон Ирода. Ни к боковинам, ни к внешней доске она не крепится: её держит задник — его нижние шипы вклеены в два выреза на заднем крае середины. Между серединой и внешней доской остаётся щель рельса ${fmt(P.slotW*10)} мм.`,
      make:[CNC('floor-center', 'фанеры 10 мм'), 'Вырезы на заднем крае — под нижние шипы задника, размер в размер.', 'Прошкурить края: по ним ходит шкант куклы.']},
    'floor-upper': {name:'Пол верхней сцены', note:'внешняя доска', view:'Вид сверху, передний край (зритель) внизу, задний край вверху. Ось рельса — штрихпунктир.',
      where:`Пол «неба». Рельс — та же дуга, что на нижнем полу, только без вырезов: от заднего края под левой аркой полукругом вперёд мимо пещеры и назад под правую арку. Пастухи и волхвы выходят из одной арки и уходят в другую. Дуга отрезает середину пола — это отдельная доска на заднике. Эта, внешняя, доска задвигается в канавки боковин до упора в пояс.`,
      make:[CNC('floor-upper', 'фанеры 10 мм'), `Как нижний пол: шире сцены на ${gr} мм с каждой стороны, по ширине без зазора, по толщине — от руки.`, 'Прошкурить края.']},
    'floor-upper-center': {name:'Середина верхней сцены', note:'держится на заднике', view:'Вид сверху, передний край (зритель) внизу, задний край вверху.',
      where:`Часть верхнего пола внутри рельса, на ней стоит пещера. Её держит задник верхней сцены: его нижние шипы вклеены в два выреза на заднем крае середины. Между серединой и внешней доской остаётся щель рельса ${fmt(P.slotW*10)} мм.`,
      make:[CNC('floor-upper-center', 'фанеры 10 мм'), 'Вырезы на заднем крае — под нижние шипы задника, размер в размер.', 'Прошкурить края: по ним ходит шкант куклы.']},
    'back-lower': {name:'Задник нижней сцены', note:'держит середину пола', view:'Вид от зрителя.',
      where:`Задняя стенка дворца Ирода, только фанерная: на ней держится середина нижнего пола. Два шипа снизу вклеены в вырезы середины, по шипу на торцах — в вырезы на заднем крае боковин; концами задник стоит на внешней доске пола. Две арки-прохода ${arch}, в ${fmt(A.m)} см от боковин, над концами рельса. Глазки нижнего кукловода — над левой аркой.`,
      make:[CNC('back-lower', 'фанеры 6 мм'), `Шипы ${fmt(T.low.backTab.w)} × ${fmt(T.tf)} см снизу, ${fmt(T.low.sideTab)} × ${fmt(T.ts)} см на торцах. Глазки Ø15 мм.`]},
    'back-upper': {name:'Задник верхней сцены', note:'пятиугольный, держит середину пола', view:'Вид от зрителя.',
      where:`Задняя стенка «неба», фанерная, пятиугольная: верхние кромки идут вплотную под скатами до конька. Как и внизу, на ней держится середина пола: два шипа снизу вклеены в вырезы середины верхнего пола, по шипу на торцах — в вырезы на заднем крае боковин; сверху задник упирается в скаты. Две арки-прохода ${arch}, в ${fmt(A.m)} см от боковин, над концами рельса. Глазки верхнего кукловода — над правой аркой.`,
      make:[CNC('back-upper', 'фанеры 6 мм'), `Шипы ${fmt(T.low.backTab.w)} × ${fmt(T.tf)} см снизу, ${fmt(T.low.sideTab)} × ${fmt(T.ts)} см на торцах. Глазки Ø15 мм.`]},
    apron: {name:'Фартук', note:'', view:'Вид от зрителя.',
      where:`Нижняя полоса фасада, ${fmt(L.f1 - L.y0)} см: пространство для руки нижнего кукловода ${fmt(P.hG)} см плюс торцы дна и нижнего пола — фартук накрывает их спереди, шва нет.`+' Створки её не закрывают. Концами входит шипами в боковины, по нижнему краю через неё проходят шипы дна.',
      make:[CNC('apron', 'фанеры 6 мм'), FIXT]},
    frieze: {name:'Пояс между этажами', note:'', view:'Вид от зрителя.',
      where:`Полоса фасада между сценами, ${fmt(L.f2 - L.c0)} см: закрывает зону Б (${fmt(P.hB)} см), где ходит рука верхнего кукловода, и торец верхнего пола — шва спереди нет. Простая планка с шипами на концах; клеится в вырезы боковин: потолка нет, и пояс связывает боковины посередине.`,
      make:[CNC('frieze', 'фанеры 6 мм'), FIXT]},
    door: {name:'Створка', note:'верх по скату', view:'Левая створка, вид от зрителя; правая — та же заготовка, перевёрнутая.',
      where:`Две створки закрывают обе сцены, от верха фартука до скатов: у петель ${fmt(M.dh)}, у середины ${fmt(M.dhc)}, верх идёт по скату с зазором ${fmt(M.dg*10)} мм. Закрытые, они дают силуэт дома со схемы. Открываются на 180°, внутренняя сторона становится «крыльями» для росписи.`,
      make:[`2 заготовки ${fmt(M.dw)} × ${fmt(M.dhc)} из фанеры 6 мм, файл ${FILE('door')}; правая — та же, перевёрнутая.`, `По ${fmt(M.dg*10)} мм зазора сверху и снизу. На каждую створку две петли.`]},
  };
}
function partTypes(M) {
  const info = typeInfo(M), map = new Map();
  M.parts.forEach(p => { if (!p.type) return; const t = map.get(p.type) || {id:p.type, parts:[], mat:p.mat}; t.parts.push(p); map.set(p.type, t); });
  const list = ORDER.filter(id => map.has(id)).map(id => {
    const t = map.get(id), i = info[id], p = t.parts[0];
    let size = '', area = 0, len = 0;
    if (p) {
      const b = p.b, d = p.cut ? p.cut.slice().sort((a,c) => c-a) : [b.x1-b.x0, b.y1-b.y0, b.z1-b.z0].sort((a,c) => c-a), tri = p.face && p.face.outline && p.face.outline.length === 3;
      const sz = new Map();
      t.parts.forEach(q => { const b = q.b, d = q.cut ? q.cut.slice().sort((a,c) => c-a) : [b.x1-b.x0, b.y1-b.y0, b.z1-b.z0].sort((a,c) => c-a);
        const bar = q.mat && q.mat.startsWith('bar'), k = bar ? 'L ' + fmt(d[0]) : fmt(d[0]) + ' × ' + fmt(d[1]) + (tri ? ' △' : '');
        sz.set(k, (sz.get(k) || 0) + 1); if (bar) len += d[0]/100; else area += d[0]*d[1]/1e4 * (tri ? .5 : 1); });
      size = sz.size === 1 ? [...sz.keys()][0] : [...sz.entries()].map(([k, n]) => n + ' × ' + k).join('; ');
    } else size = fmt(P.figH + P.handle + T.tf + .5) + ' в длину';
    return Object.assign({qty: t.parts.length || 1, size, area, len}, i, t);
  });
  // одна заготовка — одна карточка: если при каких-то размерах две детали выходят одинаковыми, склеиваем их
  const out = [], bySig = new Map();
  list.forEach(t => { const k = blankSig(t); const o = k && bySig.get(k);
    if (!o) { if (k) bySig.set(k, t); out.push(t); return; }
    o.aliases = (o.aliases || []).concat(t.id, t.aliases || []); o.parts = o.parts.concat(t.parts); o.qty += t.qty; o.area += t.area; o.len += t.len;
    o.name = o.name + ' и ' + t.name.charAt(0).toLowerCase() + t.name.slice(1); o.where = o.where + ' ' + t.where;
    o.make = [`Вырезать на ЧПУ ${o.qty} одинаковые заготовки ${o.size}${o.mat && MAT[o.mat] ? ' из ' + MAT[o.mat].l.toLowerCase().replace('фанера', 'фанеры') : ''} по файлу ${FILE(o.id)} из архива для станка. Размеры в файле в миллиметрах, 1:1.`].concat(o.make.slice(1)); });
  return out;
}
/* подпись заготовки: материал, размеры, вырезы, отверстия (саморезы — сборка, не считаются) */
function blankSig(t) {
  const p = t.parts[0]; if (!p || !t.mat) return null;
  const r1 = x => Math.round(x*10)/10, d = (p.cut || [p.b.x1 - p.b.x0, p.b.y1 - p.b.y0, p.b.z1 - p.b.z0]).map(r1).sort((a, b) => a - b);
  return JSON.stringify([t.mat, d, t.size, p.face ? p.face.prims : [], p.face && p.face.outline || null, (p.feats || []).filter(f => f.kind !== 'screw')], (key, v) => typeof v === 'number' ? r1(v) : v);
}
function cutData(M) {
  const types = partTypes(M).filter(t => t.mat), tot = {};
  types.forEach(t => { const x = tot[t.mat] || (tot[t.mat] = {area:0, len:0}); x.area += t.area; x.len += t.len; });
  let kg = 0; for (const m in tot) { const t = tot[m], mm = MAT[m]; if (mm.kg) kg += t.area*mm.kg; else if (mm.kgm) kg += t.len*mm.kgm; }
  return {types, tot, kg, count: types.reduce((s,t) => s + t.qty, 0)};
}
function hardware(M) {
  const cnt = n => M.parts.filter(p => p.name === n).length;
  return [
    `Петли для створок, карточные ${fmt(5)} × ${fmt(5)} см: ${cnt('Петля створки')/3} шт, к ним шурупы 3×10 (боковина ${fmt(T.ts*10)} мм: длиннее выйдут внутрь)`,
    'Клей ПВА, струбцины или стяжной ремень, киянка, шкурка',
    'Шканты Ø10 мм для кукол: по одному на куклу, ~15 см',
    `Шканты конька Ø${fmt(T.roof.dowel.d*10)} × ${fmt(T.roof.dowel.l*10)} мм: ${cnt('Шкант конька')} шт`,
    'Всё фанерное вырезается на ЧПУ по файлам из архива; саморезов и брусков в корпусе нет'
  ];
}
/* Схематичные кукловоды. Глаза стоят ровно напротив глазков задника, рука заходит
   в открытую сзади зону руки (Б или Г) и держит рукоятку куклы под полом.
   Тело — набор капсул {a, b, r} и шаров {c, r}, чтобы проверить, что они не проходят сквозь ящик. */
function puppeteers(M, tgt) {
  tgt = tgt || {};
  const L = M.L, D = P.D, zb = D + T.tp, out = [];
  // верхний: стоит, смотрит в глазки верхнего задника, ведёт пастуха
  {
    const ey = L.f2 + M.BU.info.eye[1], ex = M.BU.info.eye[0], pu = M.pups[0], hy = pu.yB - P.handle*.55;
    const s = [ex - 7, ey - 16, zb + 18], h = tgt.upper ? [tgt.upper[0], hy, tgt.upper[1]] : [pu.x, hy, pu.z], e = [h[0], (L.c1 + L.f2b)/2, zb + 6];   // рука заходит сзади прямо к точке щели
    out.push({id:'upper', name:'Верхний кукловод (стоит)', tier:'upper', eyeY:ey, eyeX:ex, head:{c:[ex, ey + 1, zb + 11], r:10},
      caps:[{a:[ex + 2, ey - 20, zb + 19], b:[ex + 2, 95, zb + 24], r:11},
            {a:[ex - 3, 92, zb + 24], b:[ex - 3, 4, zb + 24], r:6}, {a:[ex + 7, 92, zb + 24], b:[ex + 7, 4, zb + 24], r:6},
            {a:s, b:e, r:4}, {a:e, b:h, r:3.3},
            {a:[ex + 11, ey - 16, zb + 18], b:[ex + 13, 100, zb + 20], r:3.5}],
      hand:h, stool:null});
  }
  // нижний: сидит на табурете, смотрит в глазки нижнего задника, ведёт Ирода
  {
    const ey = L.f1 + M.BL.info.eye[1], ex = M.BL.info.eye[0], pl = M.pups[2], hy = pl.yB - P.handle*.55, seat = 45;
    const s = [ex + 8, ey - 17, zb + 18], h = tgt.lower ? [tgt.lower[0], hy, tgt.lower[1]] : [pl.x, hy, pl.z], e = [h[0], (L.b1 + L.f1b)/2, zb + 6];
    out.push({id:'lower', name:'Нижний кукловод (сидит)', tier:'lower', eyeY:ey, eyeX:ex, head:{c:[ex, ey + 1, zb + 11], r:9.5},
      caps:[{a:[ex - 2, ey - 19, zb + 18], b:[ex - 2, seat + 7, zb + 28], r:10},
            {a:[ex - 6, seat + 5, zb + 26], b:[ex - 6, seat + 5, zb + 6], r:6}, {a:[ex + 4, seat + 5, zb + 26], b:[ex + 4, seat + 5, zb + 6], r:6},
            {a:[ex - 6, seat + 5, zb + 6], b:[ex - 6, 3, zb + 8], r:5}, {a:[ex + 4, seat + 5, zb + 6], b:[ex + 4, 3, zb + 8], r:5},
            {a:s, b:e, r:4}, {a:e, b:h, r:3.3},
            {a:[ex - 12, ey - 17, zb + 18], b:[ex - 12, 72, zb + 14], r:3.3}],
      hand:h, stool:{c:[ex - 2, seat/2, zb + 30], r:13, h:seat}});
  }
  return out;
}
/* какие детали ящика задевает кукловод (капсулы против коробок деталей) */
function puppeteerHits(M, pp) {
  const boxes = M.parts.filter(p => p.cat !== 'light-star').map(p => ({p, b:wbox(p)}));
  const dist = (q, b) => { const dx = Math.max(b.x0 - q[0], 0, q[0] - b.x1), dy = Math.max(b.y0 - q[1], 0, q[1] - b.y1), dz = Math.max(b.z0 - q[2], 0, q[2] - b.z1); return Math.hypot(dx, dy, dz); };
  const hits = new Set();
  const test = (q, r) => boxes.forEach(({p, b}) => { if (dist(q, b) < r - 0.05) hits.add(p.name); });
  pp.caps.forEach((c, k) => {
    const last = k === pp.caps.findIndex(x => x.b === pp.hand); // предплечье: кулак у рукоятки не считаем
    for (let i = 0; i <= 24; i++) { const t = i/24; if (last && t > .97) continue; test([c.a[0] + (c.b[0]-c.a[0])*t, c.a[1] + (c.b[1]-c.a[1])*t, c.a[2] + (c.b[2]-c.a[2])*t], c.r); }
  });
  test(pp.head.c, pp.head.r);
  return [...hits];
}
/* точки вдоль ломаной с шагом step */
function resample(pts, step) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const a = pts[i-1], b = pts[i], l = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.max(1, Math.ceil(l/step));
    for (let k = 1; k <= n; k++) o.push([a[0] + (b[0]-a[0])*k/n, a[1] + (b[1]-a[1])*k/n]); }
  return o;
}
/* кукла как набор вертикальных цилиндров (x, z — точка на оси щели) */
function puppetCyl(M, tier, x, z) {
  const L = M.L, yF = tier === 'upper' ? L.f2 : L.f1, yB = tier === 'upper' ? L.f2b : L.f1b, bodyH = P.figH - T.head, top = yF + .5 + P.figH, fy = yB - P.handle*.55;
  return [
    {n:'диск', r:2.25, y0:yF, y1:yF + .5}, {n:'кукла', r:2.6, y0:yF + .5, y1:yF + .5 + bodyH}, {n:'голова', r:2, y0:top - T.head, y1:top},
    {n:'шкант', r:.5, y0:yB, y1:yF, through:true}, {n:'рукоятка', r:1.2, y0:yB - P.handle, y1:yB}, {n:'кулак', r:4, y0:fy - 4, y1:fy + 4}
  ].map(c => Object.assign(c, {x, z}));
}
function cylBoxPen(c, b) {
  const oy = Math.min(c.y1, b.y1) - Math.max(c.y0, b.y0); if (oy <= TOL) return oy;
  const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1), dz = Math.max(b.z0 - c.z, 0, c.z - b.z1);
  const inside = dx === 0 && dz === 0 ? Math.min(c.x - b.x0, b.x1 - c.x, c.z - b.z0, b.z1 - c.z) : -Math.hypot(dx, dz);
  return Math.min(oy, c.r + inside);
}
function pointBoxPen(q, r, b) {
  const dx = Math.max(b.x0 - q[0], 0, q[0] - b.x1), dy = Math.max(b.y0 - q[1], 0, q[1] - b.y1), dz = Math.max(b.z0 - q[2], 0, q[2] - b.z1);
  if (dx || dy || dz) return r - Math.hypot(dx, dy, dz);
  return r + Math.min(q[0] - b.x0, b.x1 - q[0], q[1] - b.y0, b.y1 - q[1], q[2] - b.z0, b.z1 - q[2]);
}
/* полный аудит: детали попарно, створки на всём ходе, куклы по всем щелям, руки кукловодов */
function audit(M) {
  const R = {pairs:0, stat:[], doorSteps:0, doors:[], pupSteps:0, pup:[], handSteps:0, hand:[]};
  const C = new Map(M.parts.map(p => [p.id, convexes(p)]));
  const skip = (a, b) => (a.group === 'stand' && b.group === 'stand') || (a.cat === 'decor' && b.cat === 'decor') || joined(a, b);
  for (let i = 0; i < M.parts.length; i++) for (let j = i + 1; j < M.parts.length; j++) {
    const a = M.parts[i], b = M.parts[j]; if (skip(a, b)) continue; R.pairs++;
    const d = penList(C.get(a.id), C.get(b.id)); if (d > TOL) R.stat.push({a:a.name, b:b.name, d});
  }
  for (let ang = 0; ang <= 180; ang += 3) {
    R.doorSteps++;
    const Md = model(ang), mov = Md.parts.filter(p => p.group === 'doors'), mc = mov.map(convex);
    mov.forEach((d, k) => Md.parts.forEach(o => { if (o.group === 'doors' || joined(d, o)) return; const pen = penList([mc[k]], C.get(o.id)); if (pen > TOL) R.doors.push({ang, a:d.name, b:o.name, d:pen}); }));
    mov.forEach((d, k) => mov.forEach((e, j) => { if (j <= k || joined(d, e) || d.rotSign === e.rotSign) return; const pd = penetration(mc[k], mc[j]); if (pd > TOL) R.doors.push({ang, a:d.name, b:e.name, d:pd}); }));
  }
  const boxes = [];
  M.parts.filter(p => p.group !== 'roof' && p.cat !== 'light-star').forEach(p => (p.solids || [wbox(p)]).forEach(b => boxes.push({p, b:b.poly ? polyBox(b) : b})));
  [['upper', M.FU, 'floor2'], ['lower', M.FL, 'floor1']].forEach(([tier, F, fid]) => {
    const pts = []; F.info.strokes.concat(F.info.cross).forEach(s => resample(s, 1).forEach(q => pts.push(q)));
    const near = (x0, x1, y0, y1, z0, z1) => boxes.filter(({b}) => b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1);
    pts.forEach(q => {
      R.pupSteps++;
      const cyl = puppetCyl(M, tier, q[0], q[1]), y0 = Math.min(...cyl.map(c => c.y0)), y1 = Math.max(...cyl.map(c => c.y1));
      const nb = near(q[0] - 4.2, q[0] + 4.2, y0, y1, q[1] - 4.2, q[1] + 4.2);
      cyl.forEach(c => nb.forEach(({p, b}) => {
        if (c.through && (p.id === fid || p.id === fid + 'c')) return;
        const d = cylBoxPen(c, b); if (d > TOL) R.pup.push({tier, x:q[0], z:q[1], a:c.n, b:p.name, d});
      }));
      R.handSteps++;
      const pp = puppeteers(M, {[tier]: q}).find(x => x.tier === tier), arm = pp.caps.filter(c => c.b === pp.hand || c.b === pp.caps.find(k => k.b === pp.hand).a);
      arm.forEach(c => {
        const r = c.r, cb = near(Math.min(c.a[0], c.b[0]) - r, Math.max(c.a[0], c.b[0]) + r, Math.min(c.a[1], c.b[1]) - r, Math.max(c.a[1], c.b[1]) + r, Math.min(c.a[2], c.b[2]) - r, Math.max(c.a[2], c.b[2]) + r);
        for (let i = 0; i <= 24; i++) { const t = i/24; if (c.b === pp.hand && t > .9) continue;
          const pt = [c.a[0] + (c.b[0]-c.a[0])*t, c.a[1] + (c.b[1]-c.a[1])*t, c.a[2] + (c.b[2]-c.a[2])*t];
          cb.forEach(({p, b}) => { const d = pointBoxPen(pt, r, b); if (d > TOL) R.hand.push({tier, x:q[0], z:q[1], b:p.name, d}); }); } });
    });
  });
  return R;
}
/* детали, соединённые друг с другом (петля и её створка, штырь в отверстии), друг другу не мешают */
function joined(a, b) { return (a.hosts && a.hosts.includes(b.id)) || (b.hosts && b.hosts.includes(a.id)) || (a.assembly && a.assembly === b.assembly); }
/* куски детали для проверок: коробки или призмы {poly, z0, z1} (треугольник задника под скатами) */
function convexes(p) {
  // доска со скосом (скат, боковина): сечение по x-y одно по всей глубине — призма из углов со скосом
  if (!p.solids && p.face && p.face.bevel && (!p.rot || p.rot.axis === 'z')) { const vs = verts(p), zs = vs.map(q => q[2]), poly = hull(vs.map(q => [q[0], q[1]]));
    const s = {poly, z0:Math.min(...zs), z1:Math.max(...zs)}; return [convex({prism:s, b:polyBox(s)})]; }
  return p.solids ? p.solids.map(b => b.poly ? convex({prism:{poly:b.poly, z0:b.z0, z1:b.z1}, b:polyBox(b)}) : convex({b})) : [convex(p)]; }
function polyBox(s) { const xs = s.poly.map(q => q[0]), ys = s.poly.map(q => q[1]); return {x0:Math.min(...xs), x1:Math.max(...xs), y0:Math.min(...ys), y1:Math.max(...ys), z0:s.z0, z1:s.z1}; }
function penList(A, B) { let m = -Infinity; A.forEach(a => B.forEach(b => { m = Math.max(m, penetration(a, b)); })); return m; }
/* точка ящика в координатах заготовки с учётом поворота детали (скаты): обратный поворот, потом from3 */
function unxform(p, q) {
  if (!p.rot) return q;
  const [px, py, pz] = p.rot.pivot, a = -p.rot.angle, c = Math.cos(a), s = Math.sin(a), x = q[0]-px, y = q[1]-py, z = q[2]-pz;
  if (p.rot.axis === 'y') return [px + x*c - z*s, py + y, pz + x*s + z*c];
  if (p.rot.axis === 'x') return [px + x, py + y*c - z*s, pz + y*s + z*c];
  return [px + x*c - y*s, py + x*s + y*c, pz + z];
}
const solidW = (p, S, q) => { const r = S.from3(unxform(p, q)); return solidAt(S, r[0], r[1], r[2]); };
/* Скаты: сеткой точек проверяем то, что не ловят коробки: шипы боковин стоят в прорезях скатов (дерево не пересекается,
   по ширине шипа вплотную) и не торчат над скатом; на коньке стык на ус: скаты не пересекаются, стык закрыт по всей
   толщине, выше конька ничего нет; шканты целиком в дереве. */
function roofChecks(M) {
  const out = [], L = M.L, W = P.W, ts = T.ts, tp = T.tp, tf = T.tf, Dp = P.D + tp, R = M.roof, g = id => M.parts.find(p => p.id === id), tn = Math.tan(L.th), cs = Math.cos(L.th);
  const parts = ['sideL', 'sideR', 'roofL', 'roofR'].map(g), S = new Map(parts.map(p => [p.id, boardShape(p)])), sol = (p, q) => solidW(p, S.get(p.id), q);
  const top = x => L.t0 + (Math.min(x, W - x) + ts)*tn + tf/cs;   // верхняя пласть ската над точкой x
  let overlap = 0, n = 0, loose = 0, tabs = 0, proud = 0, flush = 0, fl = 0;
  [['sideL', 'roofL', -ts, 0], ['sideR', 'roofR', W, W + ts]].forEach(([sid, rid, x0, x1]) => { const sp = g(sid), rp = g(rid);
    for (let x = x0 + .05; x < x1; x += .1) for (let y = L.t0 - 1.95; y < R.rtTop + .5; y += .05) for (let z = -tp + .05; z < Dp; z += .2) {
      const q = [x, y, z]; if (!sol(sp, q)) continue; n++; if (sol(rp, q)) overlap++; if (y > top(x) + .01) proud++; }
    R.RT.forEach(([a, b]) => { tabs++; const za = a - tp, zb = b - tp;
      for (let k = 1; k < 10; k++) { const x = x0 + (x1 - x0)*k/10, yU = top(x) - tf/2/cs;   // середина толщины ската над точкой x
        [za - .05, zb + .05].forEach(z => { if (!sol(rp, [x, yU, z])) loose++; });
        fl++; if (!sol(sp, [x, top(x) - .03, (za + zb)/2])) flush++; } }); });   // верх шипа доходит до верхней пласти ската
  out.push({c:!overlap && !loose && !proud && !flush && tabs === 6, t:`Скаты лежат на боковинах: ${tabs} шипов на верхних краях боковин проходят сквозь прорези скатов, по ширине шипа вплотную; дерево боковин и скатов нигде не пересекается (${n} точек), верх шипов заподлицо со скатом, над скатом ничего не выступает` + (overlap || loose || proud || flush ? ` — пересечений ${overlap}, неплотно ${loose}, выступает ${proud}, не доходит ${flush}.` : '.')});
  // конёк: стык на ус по x = W/2; скаты не пересекаются, стык закрыт от нижней пласти до верха, выше конька нет ни одной детали
  const rl = g('roofL'), rr = g('roofR'); let ov = 0, m = 0, gap = 0, gn = 0, above = 0, apexMax = -Infinity;
  for (let x = W/2 - 2 + .05; x < W/2 + 2; x += .1) for (let y = L.yu - .5; y <= L.apex + .5; y += .05) for (let z = -tp + .05; z < Dp; z += .25) {
    const q = [x, y, z], a = sol(rl, q), b = sol(rr, q); if (a || b) m++; if (a && b) ov++; if ((a || b) && y > L.apex + .005) above++; }
  for (let y = L.yu + .03; y < L.apex - .03; y += .05) for (let z = -tp + .05; z < Dp; z += .25) { gn++; if (!sol(rl, [W/2 - .03, y, z]) || !sol(rr, [W/2 + .03, y, z])) gap++; }
  M.parts.forEach(p => { if (p.cat === 'decor' || p.cat.startsWith('light') || p.pup) return; verts(p).forEach(q => { if (q[1] > apexMax) apexMax = q[1]; }); });
  // шканты: точки по поверхности цилиндра — каждая в дереве своего ската
  let dIn = 0, dOut = 0, dMin = Infinity;
  M.parts.filter(p => p.dowel).forEach(p => { const {c, r, l} = p.dowel;
    for (let i = 0; i <= 20; i++) for (let k = 0; k < 16; k++) { const x = c[0] - l/2 + .005 + (l - .01)*i/20 + (i === 10 ? .01 : 0), a = k/16*2*Math.PI, q = [x, c[1] + r*Math.cos(a), c[2] + r*Math.sin(a)];
      const rp = x < W/2 ? rl : rr; if (sol(rp, q)) dIn++; else dOut++; }
    // наименьший слой дерева над и под шкантом: сверху — у дальнего конца, снизу — у стыка
    dMin = Math.min(dMin, top(W/2 - l/2) - (c[1] + r), c[1] - r - L.yu); });
  const nd = M.parts.filter(p => p.dowel).length;
  // одна заготовка: правый скат — левый, повёрнутый на 180° в своей плоскости (контур, прорези, скос снизу)
  const r180 = pl => JSON.stringify(pl.map(q => [Math.round((R.Lb - q[0])*1e4), Math.round((M.Dc - q[1])*1e4)]).sort()), s0 = pl => JSON.stringify(pl.map(q => [Math.round(q[0]*1e4), Math.round(q[1]*1e4)]).sort());
  const same = r180(rl.face.outline) === s0(rr.face.outline) && rl.face.prims.every((pr, i) => r180(pr.pts) === s0(rr.face.prims[i].pts)) && !!rl.face.bevel && !!rr.face.bevel && rl.face.bevel.at === rr.face.bevel.at && rl.face.bevel.k === rr.face.bevel.k;
  out.push({c:!ov && !gap && !above && apexMax <= L.roof + .005 && !dOut && nd === R.dowel.n && dMin > .1 && same,
    t:`Конёк без выступов: скаты стыкуются на ус по середине, верхние пласти сходятся в линию конька на +${fmt(L.apex)}; скаты не пересекаются (${m} точек), стык закрыт по всей толщине (${gn} точек), выше конька нет ни одной детали. ${nd} шканта Ø${fmt(R.dowel.d*10)} × ${fmt(R.dowel.l*10)} мм целиком в дереве, слой дерева вокруг не меньше ${fmt(dMin*10)} мм. Оба ската — одна заготовка` +
      (ov || gap || above || dOut || apexMax > L.roof + .005 ? ` — пересечений ${ov}, щель ${gap}, выше конька ${above} (верх деталей +${fmt(apexMax)}), шканты наружу ${dOut}.` : '.')});
  // верх сцены: треугольник под скатами открыт спереди, высота до конька по схеме
  out.push({c:Math.abs(L.roof - L.f2 - (P.hA + P.hRoof)) < .01, t:`Верхняя сцена с открытым треугольником: от пола до карниза ${fmt(P.hA)}, до верха конька ${fmt(L.roof - L.f2)}, скаты под углом ${fmt(L.th*180/Math.PI)}°.`});
  return out;
}
function checks(M) {
  const W = P.W, D = P.D, out = [], ok = (c, t) => out.push({c, t});
  ok(P.handle <= P.hG - 2, `Рукоятка ${fmt(P.handle)} помещается в зону руки Г (${fmt(P.hG)}), запас ${fmt(P.hG - P.handle)}.`);
  ok(P.handle <= P.hB - 2, `Рукоятка ${fmt(P.handle)} помещается в зону руки Б (${fmt(P.hB)}), запас ${fmt(P.hB - P.handle)}.`);
  const cl = P.hV - T.hVal - P.figH, cu = M.roofUnder(0) - M.L.f2 - P.figH;
  ok(cl >= 8, `Нижняя сцена: над головой куклы до пояса ${fmt(cl)} (нужно не меньше 8).`);
  ok(cu >= 8, `Верхняя сцена: над головой куклы до ската у самой боковины ${fmt(cu)}, к середине выше (нужно не меньше 8).`);
  // вырезы полов — из того же контура, что идёт в файлы для станка
  const Dp = D + T.tp, sd2 = (q, a, b) => { const dx = b[0]-a[0], dy = b[1]-a[1], l = dx*dx + dy*dy, t = l ? Math.max(0, Math.min(1, ((q[0]-a[0])*dx + (q[1]-a[1])*dy)/l)) : 0; return Math.hypot(q[0]-a[0]-t*dx, q[1]-a[1]-t*dy); };
  const cutsOf = id => { const S = boardShape(M.parts.find(p => p.id === id)); return {S, cuts:S.holes.concat(S.circles.map(c => Array.from({length:48}, (_, i) => [c.c[0] + c.r*Math.cos(i/48*2*Math.PI), c.c[1] + c.r*Math.sin(i/48*2*Math.PI)])))}; };
  const polyDist = (A, B) => { if (A.some(q => inPoly2(q, B)) || B.some(q => inPoly2(q, A))) return -1; let m = Infinity;
    A.forEach(q => B.forEach((a, i) => { m = Math.min(m, sd2(q, a, B[(i + 1) % B.length])); })); B.forEach(q => A.forEach((a, i) => { m = Math.min(m, sd2(q, a, A[(i + 1) % A.length])); })); return m; };
  // самая узкая перемычка дерева: ближайшие точки двух далёких по контуру мест, между которыми — дерево, а не щель
  const neck = S => { const rings = [S.outer].concat(S.holes, S.circles.map(c => Array.from({length:48}, (_, i) => [c.c[0] + c.r*Math.cos(i/48*2*Math.PI), c.c[1] + c.r*Math.sin(i/48*2*Math.PI)])));
    const wood = q => inPoly2(q, S.outer) && !rings.slice(1).some(h => inPoly2(q, h));
    const per = rings.map(pl => { const c = [0]; for (let i = 1; i <= pl.length; i++) c.push(c[i - 1] + Math.hypot(pl[i % pl.length][0] - pl[i - 1][0], pl[i % pl.length][1] - pl[i - 1][1])); return c; });
    let m = Infinity;
    rings.forEach((A, ia) => A.forEach((q, i) => rings.forEach((B, ib) => B.forEach((a, j) => {
      const b = B[(j + 1) % B.length];
      if (ia === ib) { const L = per[ia][A.length], d1 = Math.abs(per[ia][i] - per[ib][j]), d2 = Math.abs(per[ia][i] - per[ib][j + 1]); if (Math.min(d1, L - d1, d2, L - d2) < 6) return; }
      const dx = b[0]-a[0], dy = b[1]-a[1], l = dx*dx + dy*dy, t = l ? Math.max(0, Math.min(1, ((q[0]-a[0])*dx + (q[1]-a[1])*dy)/l)) : 0, c = [a[0] + dx*t, a[1] + dy*t], d = Math.hypot(q[0] - c[0], q[1] - c[1]);
      if (d < m && d > 1e-6 && wood([(q[0] + c[0])/2, (q[1] + c[1])/2])) m = d; }))));
    return m; };
  const mi = {side:1e9, front:1e9, back:1e9, gap:1e9};
  ['floor1', 'floor1c', 'floor2', 'floor2c'].forEach(id => { const {S, cuts} = cutsOf(id);
    const inner = S.outer.filter(q => q[0] > S.bb[0] + .01 && q[0] < S.bb[2] - .01 && q[1] > S.bb[1] + .01 && q[1] < S.bb[3] - .01);
    inner.concat(...cuts).forEach(q => { mi.side = Math.min(mi.side, q[0], W - q[0]); mi.front = Math.min(mi.front, q[1]); });
    cuts.forEach(c => c.forEach(q => { mi.back = Math.min(mi.back, Dp - q[1]); }));
    mi.gap = Math.min(mi.gap, neck(S)); });
  ok(mi.side >= 2.5 && mi.front >= 2.5 && mi.back >= 2, `Вырезы полов не подходят к краям: до боковины не меньше ${fmt(mi.side)}, до рампы — ${fmt(mi.front)}` + (mi.back < 1e8 ? `, проём в углу до заднего края — ${fmt(mi.back)}` : '') + ' (нужно 2,5).');
  ok(mi.gap >= 2, `Каждый рельс сплошной и делит свой пол на две доски: внешнюю в канавках боковин и середину на фанерном заднике. Самая узкая перемычка дерева ${fmt(mi.gap)} (нужно не меньше 2).`);
  { // все вырезы с чертежа есть в контуре, который идёт в файлы для станка и в 3D: на оси каждой щели и в центре проёма — пустота
    const miss = [];
    ['backL', 'backU', 'roofL', 'roofR'].forEach(id => { const p = M.parts.find(q => q.id === id), S = boardShape(p), sh = q => [q[0], q[1]];
      p.face.prims.forEach(pr => { const ins = pl => { const L = plen(pl); return Array.from({length:41}, (_, i) => along(pl, (.05 + (L - .1)*i/40)/L)); };   // без самых концов: они лежат на кромке
      const pts = pr.t === 'circle' ? [pr.c] : pr.t === 'stroke' ? ins(pr.pts) : [pr.pts.reduce((m, q) => [m[0] + q[0]/pr.pts.length, m[1] + q[1]/pr.pts.length], [0, 0])];
        if (pr.role === 'pocket') return;
        if (pts.some(q => solidAt(S, q[0], q[1], S.t/2))) miss.push(p.name + ': ' + (pr.k || pr.role)); }); });
    [['floor1', M.FL.info, 'Нижний пол'], ['floor2', M.FU.info, 'Верхний пол']].forEach(([id, F, nm]) => { // пол из двух досок: на оси рельса, вырезов, щели трона и в центрах проёмов — пустота в обеих досках
      const S1 = boardShape(M.parts.find(p => p.id === id)), S2 = boardShape(M.parts.find(p => p.id === id + 'c'));
      const ins = pl => { const L = plen(pl); return Array.from({length:81}, (_, i) => along(pl, (.05 + (L - .1)*i/80)/L)); };
      F.strokes.concat(F.cross).forEach(pl => { if (ins(pl).some(q => solidAt(S1, q[0], q[1], .5) || solidAt(S2, q[0], q[1], .5))) miss.push(nm + ': рельс и вырезы'); });
      F.opens.forEach(h => { if (solidAt(S1, h.c[0], h.c[1], .5) || solidAt(S2, h.c[0], h.c[1], .5)) miss.push(nm + ': проём'); }); });
    ok(!miss.length, 'Все щели, вырезы и проёмы с чертежей есть в контурах для станка и в 3D' + (miss.length ? ` — нет: ${[...new Set(miss)].join('; ')}.` : '.')); }
  { // контур каждого пола — простой многоугольник: иначе станок и 3D получат перехлёст
    const cr = (o, a, b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]);
    const X = (a, b, c, d) => { const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d); return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9)); };
    let bad = 0; ['floor1', 'floor1c', 'floor2', 'floor2c'].forEach(id => { const S = boardShape(M.parts.find(p => p.id === id)); [S.outer].concat(S.holes).forEach(pl => { const n = pl.length;
      for (let i = 0; i < n && !bad; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; if (X(pl[i], pl[(i + 1) % n], pl[j], pl[(j + 1) % n])) { bad++; break; } } }); });
    ok(!bad, 'Контуры вырезов в полах без перехлёстов: файл для станка режется одним проходом по каждому контуру.'); }
  { // топология по схеме: каждый пол — ровно две доски, обе без дыр (все вырезы тупиковые или выходят на рельс)
    const one = ['floor1', 'floor1c', 'floor2', 'floor2c'].every(id => boardShape(M.parts.find(p => p.id === id)).holes.length === 0);
    ok(one, 'Полы как на схеме: рельс сквозной от заднего края до заднего края и делит каждый пол на две доски; косые вырезы, щель к рампе и овальные проёмы — тупиковые, ни одна доска не распадается и не имеет замкнутых дыр.'); }
  { const F = M.FL.info, r2 = P.slotW/2, O = F.opens, mn = Math.min(...O.map(o => 2*Math.min(o.rx, o.rz)));
    const reach = F.crosses.every((x, k) => { const o = O[k], d = Math.hypot(o.c[0] - x.c[0], o.c[1] - x.c[1]); return d > r2 + Math.max(o.rx, o.rz) + 1; });
    ok(mn >= 2*2.6 + 1 && reach, `На нижнем полу у передних углов два овальных проёма ${fmt(2*O[0].rx)} × ${fmt(2*O[0].rz)}: кукла (Ø5,2) уходит вниз или поднимается снизу; от каждого косой вырез доходит до рельса и продолжается за ним на ${fmt(T.low.crossIn)}.`); }
  const exitOk = [[M.FL, M.BL, M.L.f1b], [M.FU, M.BU, M.L.f2b]].every(([F, Bk, yb]) => F.info.strokes.every((st, k) => { const x = st[0][0], [a0, a1] = Bk.info.arches[k];
    const free = !M.parts.some(p => p.b.z1 > D - 2.5 && p.b.y1 > yb - 3.5 && p.b.y1 <= yb + .01 && p.b.x0 < x + 1.7 && p.b.x1 > x - 1.7);
    return Math.abs(st[0][1] - Dp) < .01 && x - 2.6 - .3 >= a0 && x + 2.6 + .3 <= a1 && free; }));
  ok(exitOk, 'Рельс начинается у заднего края пола прямо под аркой: кукла заходит из-за задника через арку, под полом на выходе шканту и рукоятке ничего не мешает.');
  const eyeOk = [M.BL, M.BU].every(Bk => Bk.info.eye[1] - .75 >= Bk.info.ah + .5);
  ok(eyeOk, 'Глазки в задниках выше арок: кукловод смотрит поверх кулисы.');
  const front = Math.min(...M.parts.filter(p => !['door','roof','stand','hw'].includes(p.cat) && p.group !== 'roof').map(p => wbox(p).z0));
  ok(front >= -T.tp - 1e-6, 'Ничего не выступает вперёд за плоскость фасада, створки закрываются.');
  { const g = id => M.parts.find(p => p.id === id).b, stop = (f, pl) => { const a = g(f), b = g(pl); return Math.abs(b.z1 - a.z0) < .01 && b.y0 <= a.y0 + .01 && b.y1 >= a.y1 - .01 && b.x0 <= a.x0 + .01 && b.x1 >= a.x1 - .01; };
    ok(stop('floor1', 'apron') && stop('floor2', 'frieze'), 'Полы не выезжают вперёд: передний торец нижнего пола целиком упирается в фартук, верхнего — в пояс.'); }
    { const L = M.L, g = id => M.parts.find(p => p.id === id).b, ap = g('apron'), fr = g('frieze'), bt = g('bottom'), f1 = g('floor1'), f2 = g('floor2'), e = 1e-6;
      // свет зон рук: между деревом сверху и снизу, внутри корпуса; ничего горизонтального между нижней сценой и верхним полом
      const hG = f1.y0 - bt.y1, hB = f2.y0 - L.c0, mid = M.parts.filter(p => p.mat && p.b.y0 > L.c0 - e && p.b.y1 < f2.y0 + e && p.b.x0 < P.W && p.b.x1 > 0 && p.b.z0 >= 0 && p.cat !== 'fascia');
      ok(hG >= 12 - e && hB >= 12 - e && Math.abs(ap.y0 - bt.y0) < e && Math.abs(ap.y1 - f1.y1) < e && Math.abs(fr.y0 - L.c0) < e && Math.abs(fr.y1 - f2.y1) < e && !mid.length,
        `Пространство для руки ${fmt(hG)} внизу и ${fmt(hB)} между этажами (нужно 12). Фартук ${fmt(ap.y1 - ap.y0)} одним куском закрывает торцы дна и нижнего пола, пояс ${fmt(fr.y1 - fr.y0)} — от верха нижней сцены до верха верхнего пола: шва спереди нет. Потолка у нижней сцены нет` + (mid.length ? ` — между этажами лишнее: ${mid.map(p => p.name).join(', ')}.` : '.')); }
  { const dL = M.parts.find(p => p.id === 'doorL'), ol = dL.face.outline, y0 = dL.b.y0, x0 = -T.ts;
    const top = ol.filter(q => q[1] > .01), fit = top.every(q => Math.abs(M.roofTop(x0 + q[0]) - M.dg - (y0 + q[1])) < .01);
    ok(Math.abs(2*M.dw + .2 - M.Wout) < .01 && Math.abs(y0 - M.L.f1 - M.dg) < .01 && fit,
      `Створки 2 × ${fmt(M.dw)} закрывают корпус выше фартука во всю ширину ${fmt(M.Wout)}: высота у петель ${fmt(M.dh)}, у середины ${fmt(M.dhc)}, верх идёт по скату; зазоры ${fmt(M.dg*10)} мм сверху и снизу.`); }
  { // ящик узкий: кукловоды разведены по краям, их головы и туловища не должны сталкиваться
    const [u, l] = puppeteers(M), segD = (a, b, c, d) => { let m = Infinity; for (let i = 0; i <= 16; i++) { const t = i/16, q = [0, 1, 2].map(k => a[k] + (b[k] - a[k])*t);
      const dd = [0, 1, 2].map(k => d[k] - c[k]), L2 = dd.reduce((s2, x) => s2 + x*x, 0), tt = L2 ? Math.max(0, Math.min(1, dd.reduce((s2, x, k) => s2 + x*(q[k] - c[k]), 0)/L2)) : 0;
      m = Math.min(m, Math.hypot(...[0, 1, 2].map(k => q[k] - c[k] - dd[k]*tt))); } return m; };
    const body = pp => [{a:pp.head.c, b:pp.head.c, r:pp.head.r}].concat(pp.caps.slice(0, pp.tier === 'upper' ? 3 : 5));
    let gap = Infinity; body(u).forEach(x => body(l).forEach(y => { gap = Math.min(gap, segD(x.a, x.b, y.a, y.b) - x.r - y.r); }));
    ok(gap >= 0, `Кукловоды разведены по краям ящика (нижний слева, верхний справа): головы и туловища не сталкиваются, зазор ${fmt(gap)}.`); }
  ok(M.ch <= P.hA - 10, `Пещера (${fmt(M.ch)}) ниже глазков верхнего задника.`);
  { // шипы и канавки: в гнезде нет дерева, шаг наружу через каждую грань гнезда — дерево (вплотную) или край заготовки; сам шип — дерево
    const bad = [], cnt = {ps:0, pf:0, fs:0, bf:0, bc:0, bs:0}, e = .05;
    M.joints.forEach(j => {
      const host = M.parts.find(p => p.id === j.host), S = boardShape(host), own = boardShape(M.parts.find(p => p.id === j.id)), b = j.b;
      const c = [[b.x0, b.y0, b.z0], [b.x1, b.y1, b.z1]].map(S.from3), lo = [0, 1, 2].map(k => Math.min(c[0][k], c[1][k])), hi = [0, 1, 2].map(k => Math.max(c[0][k], c[1][k]));
      const mid = lo.map((v, k) => (v + hi[k])/2), pts = [mid];
      for (const u of [lo[0] + e, hi[0] - e]) for (const v of [lo[1] + e, hi[1] - e]) for (const d of [lo[2] + e, hi[2] - e]) pts.push([u, v, d]);
      const empty = pts.every(q => !solidAt(S, q[0], q[1], q[2]));
      const out = q => q[0] < S.bb[0] || q[0] > S.bb[2] || q[1] < S.bb[1] || q[1] > S.bb[3] || q[2] < 0 || q[2] > S.t;
      let snug = true;
      for (let k = 0; k < 3; k++) [[lo[k], -1], [hi[k], 1]].forEach(([v, s]) => { const q = mid.slice(); q[k] = v + s*e; if (!out(q) && !solidAt(S, q[0], q[1], q[2])) snug = false; });
      const m3 = [(b.x0 + b.x1)/2, (b.y0 + b.y1)/2, (b.z0 + b.z1)/2], mo = own.from3(m3), filled = solidAt(own, mo[0], mo[1], mo[2]);
      if (!empty || !snug || !filled) bad.push(j.id + ' в ' + host.name);
      if (j.g) cnt[j.g]++;
    });
    ok(!bad.length, `Шипы стоят в гнёздах вплотную и насквозь: панелей в боковинах — ${cnt.ps}, панелей в фасадных планках — ${cnt.pf}, планок в боковинах — ${cnt.fs}, задников в серединах полов — ${cnt.bf}, в боковинах — ${cnt.bs}; края полов входят в канавки боковин на ${fmt(T.gr*10)} мм` + (bad.length ? ` — не сходится: ${[...new Set(bad)].slice(0, 4).join('; ')}.` : '.'));
    const leaves = M.parts.filter(p => /^hinge[LR]\df$/.test(p.id)), hit = leaves.some(l => M.joints.some(j => j.kind === 'tab' && j.host === 'side' + l.id[5] && j.b.y0 < l.b.y1 + 1 && j.b.y1 > l.b.y0 - 1 && j.b.z0 < l.b.z1 && j.b.z1 > l.b.z0));
    ok(M.fascia.every(f => f.tab), 'У каждой фасадной планки есть место под шипы в боковины, не занятое петлями створок.');
    ok(leaves.length && !hit, 'Петли створок не попадают на торцы шипов: шурупы петель идут в целую фанеру боковины.'); }
  roofChecks(M).forEach(x => ok(x.c, x.t));
  puppeteers(M).forEach(pp => { const h = puppeteerHits(M, pp);
    ok(!h.length, `${pp.name}: глаза на высоте +${fmt(pp.eyeY)}, ровно напротив глазков; рука проходит в зону ${pp.tier === 'upper' ? 'Б' : 'Г'} и ничего не задевает` + (h.length ? ` — задевает: ${h.join(', ')}.` : '.')); });
  const A = audit(M), list = (arr, f) => { const m = new Map(); arr.forEach(x => { const k = f(x); m.set(k, (m.get(k) || 0) + 1); }); return [...m.keys()].slice(0, 4).join('; '); };
  ok(!A.stat.length, `Детали в собранном виде не пересекаются: проверено ${A.pairs} пар деталей` + (A.stat.length ? ` — пересекаются: ${list(A.stat, x => x.a + ' и ' + x.b)}.` : '.'));
  ok(!A.doors.length, `Створки на всём ходе 0–180° (${A.doorSteps} положений) ни во что не упираются` + (A.doors.length ? ` — задевают: ${list(A.doors, x => x.a + ' и ' + x.b)}, от ${Math.min(...A.doors.map(x => x.ang))}°.` : '.'));
  ok(!A.pup.length, `Куклы проходят все щели (${A.pupSteps} точек): кукла, диск, шкант, рукоятка и кулак ничего не задевают` + (A.pup.length ? ` — задевают: ${list(A.pup, x => x.a + ' и ' + x.b)}.` : '.'));
  ok(!A.hand.length, `Руки кукловодов дотягиваются до каждой точки щелей через зоны Б и Г, не задевая корпус (${A.handSteps} положений)` + (A.hand.length ? ` — задевают: ${list(A.hand, x => x.b)}.` : '.'));
  return out;
}
const STEPS = [
  {t:'Корпус на шипах', ids:['sideL','sideR','bottom'], types:['side','panel'], sheets:['side'],
   text:'Боковины и дно вставляются друг в друга шипами. Сначала насухо, потом на клей.',
   do:['Сначала собрать насухо, без клея. Положить левую боковину на стол внутренней стороной (с канавками) вверх.',
     'Вставить шипы дна в вырезы по нижнему краю боковины. Передние шипы дна — к переднему краю боковины.',
     'Сверху надеть правую боковину канавками внутрь, совместить шипы и осадить киянкой через брусок. Гнёзда вплотную: если шип не идёт, подшкурить шип, а не гнездо.',
     'Разобрать, нанести ПВА в гнёзда и на шипы, собрать снова и стянуть струбцинами или ремнём. Проверить угольником, что боковины стоят под прямым углом к дну: до скатов и пояса их больше ничего не держит. Вытекший клей стереть сразу.',
     'Когда клей высохнет, торцы шипов снаружи зашкурить заподлицо с боковинами.']},
  {t:'Скаты', ids:['roofL','roofR'].concat(Array.from({length:T.roof.dowel.n}, (_, i) => 'dowel' + i)), types:['roof'],
   text:'Два одинаковых ската склеиваются на коньке на ус, на скрытых шкантах, и готовой крышей ложатся на боковины: шипы боковин проходят сквозь прорези. Над скатами ничего не торчит. Крышки нет — треугольник под скатами остаётся частью верхней сцены.',
   do:['Скосить торцы скатов у конька и просверлить отверстия под шканты (см. карточку «Скат»). Насухо приложить скаты торец в торец со шкантами: стык смыкается без щели, верхние пласти сходятся в одну линию.',
     'Склеить скаты на столе: ПВА на торцы и в отверстия, шканты, выставить угол по шаблону из обрезка (или прямо на корпусе, насухо). Вытекший клей стереть, дать высохнуть.',
     'Скаты держат верх боковин вместо крышки, поэтому до клея проверить, что боковины стоят отвесно и корпус не перекошен. Крышу опустить сверху ровно вниз: прорези наденутся на шипы обеих боковин сразу.',
     'Снять, ПВА на шипы и в прорези, опустить снова и прижать грузом. После высыхания верх шипов боковин сострогать заподлицо со скатом (снаружи он чуть выше). Конёк шкурить не нужно: стык ровный.']},
  {t:'Фартук и пояс', ids:['apron','frieze'], types:['apron','frieze'],
   text:'Две фасадные планки надеваются спереди на шипы и закрывают зоны рук и торцы дна и полов — шва спереди нет. Выше пояса фасад открыт.',
   do:['Фартук — к дну: передние шипы дна входят в окна или вырезы фартука, а шипы на концах планки — в вырезы на переднем крае боковин. Пояс — только концами в вырезы боковин.',
     'Осадить планку киянкой через брусок. Пояс — обязательно на ПВА: потолка нет, и он связывает боковины посередине. Фартук — по месту: если сидит плотно, можно без клея.',
     'Фартук доходит ровно до верха нижнего пола, пояс — до верха верхнего: в них потом упрутся полы, и вперёд они не выедут. К полам не клеить.']},
  {t:'Створки', ids:['doorL','doorR'].concat([0,1].flatMap(i => ['L','R'].flatMap(s => ['f','m','p'].map(k => 'hinge' + s + i + k)))), types:['door'], sheets:['door'],
   text:'Створки вешаем на петли на передний угол боковин, выше фартука. Верх створок идёт по скатам: закрытый ящик — домик со схемы.',
   do:['Низ створки — на 3 мм выше верха фартука. На каждую створку 2 петли, места на схеме. Петлю ставить на внешний передний угол боковины, иначе створка не откроется на 180°. Шурупы 3×10 с засверловкой Ø2: длиннее нельзя, боковина 10 мм.',
     'Высокий край створки — к середине, низкий — к петлям. Правая створка — та же заготовка, перевёрнутая.',
     'Проверить: створки открываются на 180°, между закрытыми створками зазор 2 мм, сверху до ската 3 мм.',
     'Чем держать створки закрытыми (крючок и т. п.), решаем на месте.']},
  {t:'Пол нижней сцены', ids:['floor1'], types:['floor-lower'], sheets:['floor-lower'],
   text:'Сцены ставим, когда корпус готов. Внешнюю доску нижнего пола задвигаем сзади в канавки боковин до упора в фартук, без крепежа.',
   do:['Завести края доски в нижние канавки боковин и задвинуть сзади до упора в фартук. Ничем не крепить. Если идёт туго — подшкурить края.']},
  {t:'Пол верхней сцены', ids:['floor2'], types:['floor-upper'], sheets:['floor-upper'],
   text:'Как нижний: внешнюю доску задвигаем сзади в канавки до упора в пояс, без крепежа.',
   do:['Завести края доски в верхние канавки боковин и задвинуть до упора в пояс между этажами. Ничем не крепить.']},
  {t:'Задник нижней сцены с серединой пола', ids:['backL','floor1c'], types:['back-lower','floor-center'], sheets:['floor-center'],
   text:'Середина нижнего пола приклеена к заднику. Блок задвигается сзади целиком.',
   do:['На столе: вставить нижние шипы задника в вырезы на заднем крае середины пола и проклеить. Проверить угольником, что задник стоит ровно под прямым углом.',
     'Когда клей высохнет, задвинуть блок сзади: середина входит в вырез внешней доски, торцевые шипы задника — в вырезы на заднем крае боковин, концами задник ложится на внешнюю доску.',
     'Чтобы поменять сцену, блок вытягивают назад.']},
  {t:'Задник верхней сцены с серединой пола', ids:['backU','floor2c'], types:['back-upper','floor-upper-center'], sheets:['floor-upper-center'],
   text:'Так же, как внизу: середина верхнего пола приклеена к заднику, блок задвигается сзади под скаты.',
   do:['На столе вклеить нижние шипы задника в вырезы середины верхнего пола, проверить прямой угол.',
     'Задвинуть блок сзади: середина входит в вырез внешней доски, торцевые шипы задника — в вырезы боковин, верхние кромки задника скользят под скатами.']},
  {t:'На подставку, декор, куклы', ids:['standTop','leg00','leg01','leg10','leg11','caveL','caveR','caveT','throneS','throneB','herod'], types:[],
   text:'Ставим ящик на подставку и наполняем сцены.',
   do:['Поставить корпус на стол или козлы, высоту подобрать по кукловодам: по умолчанию обычный стол 75 см.', 'Трон с Иродом поставить на середину нижнего пола, пещеру — на середину верхнего. Это художественная часть, в модели она показана условно.']}
];
window.V = {DEF, T, P, RANGES, saveP, resetP, changed, esc, fmt, r1, levels, bz, sample, model, xform, verts, wbox, faceW, faceSize, hull,
  MAT, GROUPS, ORDER, FILE, blankSig, STAGE, STAGE_NOTE, DECOR, DECOR_NOTE, typeInfo, partTypes, cutData, hardware, checks, STEPS, puppeteers, puppeteerHits, audit, convex, convexes, penetration, contact, joined, puppetCyl, along, stations, dot, cross, TOL,
  rectPts, splice, strokePoly, boardShape, solidAt, unxform, solidW, roofChecks, polyBox, VARIANT:'shipy'};
})();
