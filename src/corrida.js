// ---- Corrida: quanto ele corre sem parar, em que pace e com que cadência. Um ponto por corrida
const corr = () => { const x = gmx(); return x && x.corrida && x.corrida.cont && x.corrida.cont.length ? x.corrida.cont : null; }, pc = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`, md = a => a.reduce((x, y) => x + y, 0) / a.length, soma3 = a => a.reduce((x, y) => x + y, 0);
/** Média de um grupo de corridas. Pace e cadência pesam pelo tempo correndo. */
function mediaC(L) {
  if (!L.length) return null; const T = q => soma3(q.ts), t = soma3(L.map(T)), pes = k => soma3(L.map(q => q[k] * T(q))) / t;
  return { n: L.length, tr: md(L.map(q => md(q.tr))), pace: t / soma3(L.map(q => q.kmc)), km: md(L.map(q => q.kmc)), cad: pes('cad'), c160: pes('c160') };
}
/** As 4 últimas corridas contra as 4 anteriores, sem os treinos de tiros. */
function parC() { const C = corr().filter(q => !q.tiros); return [mediaC(C.slice(-4)), C.length >= 6 ? mediaC(C.slice(-8, -4)) : null, C]; }
const MC = {
  tr: { n: 'Sem parar', un: 'km', v: q => md(q.tr), f: v => br(v), st: .5, h: a => `Você corre ${br(a.tr)} km sem parar, em média.`, p: (a, b, C) => { const x = C.reduce((m, q) => Math.max(...q.tr) > Math.max(...m.tr) ? q : m), i = x.tr.indexOf(Math.max(...x.tr)); return `${b ? `Nas 4 corridas anteriores, ${br(b.tr)} km. ` : ''}O maior trecho foi de ${br(x.tr[i])} km, ${Math.round(x.ts[i] / 60)} minutos, em ${dshort(+new Date(x.ini))}.`; } },
  pace: { n: 'Pace', un: 'min/km', inv: 1, v: q => q.pace, f: pc, st: 30, h: a => `Seu pace correndo é de ${pc(a.pace)} por km.`, p: (a, b, C) => `${b ? `Nas 4 corridas anteriores, ${pc(b.pace)}. ` : ''}Conta só o tempo correndo, sem as pausas.${C.slice(-4).some(q => !q.rua && !q.aj) ? ' Na esteira, a distância é uma estimativa do relógio.' : ''}` },
  km: { n: 'Km', un: 'km', v: q => q.kmc, f: v => br(v), st: 1, h: a => `Você corre ${br(a.km)} km por treino.`, p: (a, b) => `${b ? `Nas 4 corridas anteriores, ${br(b.km)} km. ` : ''}Conta só o que foi correndo.` },
  cad: { n: 'Cadência', un: 'passos/min', v: q => q.cad, f: v => br(v, 0), st: 5, ref: 160, h: a => `Sua cadência é de ${br(a.cad, 0)} passos por minuto.`, p: (a, b) => `${b ? `Nas 4 corridas anteriores, ${br(b.cad, 0)}. ` : ''}Você ficou abaixo de 160 em ${br(a.c160, 0)}% do tempo${b ? `; antes, em ${br(b.c160, 0)}%` : ''}.` },
  ef: { n: 'Eficiência', un: 'min/km a 155 bpm', inv: 1, f: pc, st: 30 }
};
let metC = 'tr'; const jeitoC = () => db.jc || 'a';
function corrLe(o) { const [a, b, C] = parC(), u = C[C.length - 1]; if (!a) return null; const velho = faz(+new Date(u.ini)) > 45; return { ...o, val: br(a.tr), un: 'km', velho, st: velho ? `última em ${dshort(+new Date(u.ini))}` : `sem parar, em média${b ? `; antes ${br(b.tr)}` : ''}`, fr: MC.tr.h(a), ap: MC.tr.p(a, b, C) }; }
/** Topo da corrida: duas telas em teste, até ele escolher uma. */
function corridaUi(el, L) {
  const s = he('div', 'seg esc'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Opção em teste'); [['a', '1. Corridas'], ['b', '2. Evolução']].forEach(([k, t]) => { const b = he('button', '', t); b.type = 'button'; b.dataset.jc = k; b.setAttribute('aria-pressed', jeitoC() === k); b.onclick = () => { db.jc = k; if (!demo) save(); render(); }; s.append(b); }); el.append(s);
  (jeitoC() === 'b' ? evolC : fitas)(el, L);
}
const cabC = (el, h, p) => { const c = he('div', 'cab'); c.append(he('h1', '', h)); if (p) c.append(p1(p)); el.append(c); };
/** 1. Uma linha por corrida: os blocos são os trechos sem parar; o azul é o maior. */
function fitas(el) {
  const [a, b, C] = parC(), T = corr().slice(-8).reverse(), mx = Math.max(...T.map(q => q.kmc)), G = he('div', 'fts'), x = a, y = b; cabC(el, a ? MC.tr.h(a) : 'Ainda sem corridas.', a ? MC.tr.p(a, b, C) : '');
  const h = he('div', 'ft hd'); h.append(he('span'), he('span'), he('span', '', 'km'), he('span', '', 'min/km')); G.append(h);
  T.forEach(q => { const r = he('div', 'ft'), d = he('span', 'fd', dshort(+new Date(q.ini))), f = he('span', 'fb'), M = Math.max(...q.tr); d.append(he('small', '', q.tiros ? 'tiros' : q.rua ? 'rua' : 'esteira')); f.style.width = Math.max(8, q.kmc / mx * 100) + '%'; let um = 0; q.tr.forEach(k => { const i = he('i', !um && k === M && !q.tiros ? (um = 1, 'mx') : ''); i.style.flexGrow = Math.max(.02, k); f.append(i); }); const w = he('span', 'fw'); w.append(f); w.setAttribute('role', 'img'); w.setAttribute('aria-label', `${q.tr.length} ${q.tr.length === 1 ? 'trecho' : 'trechos'}, o maior de ${br(M)} km`); r.append(d, w, he('b', '', br(q.kmc)), he('span', 'fp', pc(q.pace))); G.append(r); }); el.append(G, p1('Cada bloco é um trecho correndo. O espaço é uma pausa ou caminhada, e o azul é o maior trecho do dia.', 'mut ftn'));
  if (x) { const P = he('div', 'mds'), l = (n, v, s) => { const d = he('div'), e = he('span', '', n); if (s) e.append(he('small', '', 'antes ' + s)); d.append(e, he('b', '', v)); P.append(d); }; l('Pace', pc(x.pace) + ' /km', y && pc(y.pace)); l('Distância correndo', br(x.km) + ' km', y && br(y.km)); l('Cadência', br(x.cad, 0), y && br(y.cad, 0)); l('Tempo abaixo de 160', br(x.c160, 0) + '%', y && br(y.c160, 0) + '%'); el.append(P, p1('Médias das 4 últimas corridas, sem os tiros. "Antes" são as 4 anteriores.', 'mut')); }
}
/** 2. Uma medida por vez, com um ponto por corrida. */
function evolC(el, L) {
  const c = he('div', 'seg chs'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Medida'); Object.keys(MC).forEach(k => { const b = he('button', '', MC[k].n); b.type = 'button'; b.dataset.m = k; b.setAttribute('aria-pressed', k === metC); b.onclick = () => { metC = k; render(); }; c.append(b); }); el.append(c);
  const m = MC[metC], n = he('p', 'num'), g = he('div', 'gr'); let P, val;
  if (metC === 'ef') { const r = leitura('run', L, 1), V = L.x.corrida.treinos.filter(q => q.ok); cabC(el, r.fr, r.ap); P = V.map(q => ({ t: +new Date(q.ini), v: 3600 / q.v155, rua: 1 })); const u = P.slice(-4); val = u.length ? md(u.map(q => q.v)) : null; if (val == null) return; }
  else { const [a, b, C] = parC(); if (!a) return; cabC(el, m.h(a), m.p(a, b, C)); val = a[metC]; P = C.map(q => ({ t: +new Date(q.ini), v: m.v(q), rua: q.rua })); }
  P.forEach((p, i) => { const w = P.slice(Math.max(0, i - 3), i + 1); p.m = md(w.map(q => q.v)); }); const sh = p => { n.textContent = ''; n.append(he('b', '', m.f(p ? p.v : val)), he('small', '', m.un), he('span', '', p ? `${dshort(p.t)}, ${p.rua ? 'rua' : 'esteira'}` : metC === 'ef' ? 'na rua' : '4 últimas')); }; sh(null); el.append(n, g); pontos(g, P, m, sh);
  if (P.some(p => !p.rua)) { const l = he('p', 'leg pts'); l.append(he('span', 'r1', 'Rua'), he('span', 'r2', 'Esteira'), he('span', 'r3', 'Média de 4')); el.append(l); }
}
function pontos(el, P, m, show) {
  if (P.length < 2) return el.append(p1('O gráfico aparece a partir da segunda corrida.', 'mut vz')); const W = Math.max(270, el.clientWidth || 350), H = 220, R = 40, B = 26, T = 10, X1 = W - R - 8, vs = [...P.map(p => p.v), ...(m.ref ? [m.ref] : [])]; let lo = Math.min(...vs), hi = Math.max(...vs); const pad = (hi - lo) * .08 || m.st; lo -= pad; hi += pad; if (!m.inv && lo < m.st) lo = 0;
  const x = i => 7 + i / (P.length - 1) * (X1 - 14), y = v => T + (m.inv ? v - lo : hi - v) / (hi - lo) * (H - T - B), g = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${m.n}: de ${m.f(P[0].v)} para ${m.f(P[P.length - 1].v)}` }), st = [1, 2, 4, 10].map(k => k * m.st).find(s => (hi - lo) / s <= 4.5) || m.st * 20;
  for (let i = Math.ceil(lo / st - 1e-6); i * st <= hi + 1e-9; i++) g.append(sv('line', { class: 'gl', x1: 0, x2: X1, y1: y(i * st), y2: y(i * st) }), sv('text', { class: 'ax', x: W, y: y(i * st) + 4.5, 'text-anchor': 'end' }, m.f(i * st || 0)));
  // corridas igualmente espaçadas; o mês aparece na primeira corrida dele
  let um = ''; const ms = []; P.forEach((p, i) => { const n = new Date(p.t).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); if (n !== um) { um = n; ms.push([x(i), n, i]); } }); let ux = 1e9; ms.reverse().forEach(([X, n, i]) => { if (ux - X > 28) { ux = X; g.append(sv('text', { class: 'ax', x: Math.min(X, X1 - 12), y: H - 4, 'text-anchor': i ? 'middle' : 'start' }, n)); } });
  if (m.ref) g.append(sv('line', { class: 'meta', x1: 0, x2: X1, y1: y(m.ref), y2: y(m.ref) }));
  if (P.length > 3) g.append(sv('path', { class: 'ln', d: curve(P.slice(3).map((p, i) => [x(i + 3), y(p.m)])) })); P.forEach((p, i) => g.append(sv('circle', { class: p.rua ? 'pr1' : 'pr2', cx: x(i), cy: y(p.v), r: 4 }))); const cp = sv('circle', { class: 'cp', r: 6, visibility: 'hidden' }); g.append(cp); el.append(g);
  let at = P.length - 1; const pick = i => { at = Math.max(0, Math.min(P.length - 1, i)); const p = P[at]; cp.setAttribute('visibility', 'visible'); cp.setAttribute('cx', x(at)); cp.setAttribute('cy', y(p.v)); show(p); }, off = () => { cp.setAttribute('visibility', 'hidden'); show(null); };
  el.onpointermove = el.onpointerdown = e => { const X = e.clientX - el.getBoundingClientRect().left; let b = 0; P.forEach((p, i) => { if (Math.abs(x(i) - X) <= Math.abs(x(b) - X)) b = i; }); pick(b); }; el.onpointerleave = el.onpointercancel = el.onblur = off; el.tabIndex = 0; el.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pick(at + (e.key === 'ArrowLeft' ? -1 : 1)); } };
}
