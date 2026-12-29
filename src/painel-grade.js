// ---- Painel "Grade": régua à direita, hastes ligando cada medida à média de 7 dias
function panel({ S, m, goal }) {
  const t = $('tabs'); t.textContent = '';
  S.slice(0, 4).forEach(x => { const b = he('button', 'tab'), L = x.pts[x.pts.length - 1], n = he('span', 'nm', x.n), txt = !L && x.k === 'cm'; if (x.u) n.append(he('small', '', x.u)); b.type = 'button'; b.setAttribute('aria-pressed', x === m); b.append(n, he('span', 'val' + (txt ? ' tx' : ''), L ? br(L.v, x.d) : txt ? 'medir' : '–')); b.onclick = () => choose(x); t.append(b); });
  const show = p => { const q = p || m.pts[m.pts.length - 1]; $('read').textContent = ''; $('read').append(he('b', '', val(m, q.v)), he('span', '', dlong(q.t)), he('span', '', `média ${val(m, q.m)}`)); };
  show(null); ruler($('chart'), m, goal, show);
  const all = S.filter(x => x.pts.length > 1), r = $('rows'); r.textContent = ''; const base = S.find(x => x.pts.length > 1);
  $('t-a').textContent = base ? dshort(base.pts[0].t) : ''; $('t-b').textContent = base ? dshort(base.pts[base.pts.length - 1].t) : ''; r.closest('table').hidden = !base;
  all.forEach(x => { const a = x.pts[0].m, b = x.pts[x.pts.length - 1].m, tr = he('tr'), th = he('th', '', x.n); th.scope = 'row'; if (x.u) th.append(he('small', '', x.u)); tr.append(th, he('td', '', br(a, x.d)), he('td', '', br(b, x.d)), he('td', 'ch', sgn(b - a, x.d))); r.append(tr); });
}
function ruler(el, m, goal, show) {
  el.textContent = ''; el.onpointermove = el.onpointerdown = el.onpointerleave = el.onpointercancel = el.onkeydown = el.onblur = null; el.removeAttribute('tabindex');
  const pts = m.pts; if (pts.length < 2) { el.append(he('p', 'mut', 'O gráfico aparece a partir da segunda medida no período.')); return; }
  const W = Math.max(280, el.clientWidth || 390), H = Math.round(Math.min(380, Math.max(300, W * 0.86))), R = 74, T = 26, B = 14, last = pts[pts.length - 1];
  const vs = pts.flatMap(p => [p.v, p.m]); if (goal && Math.abs(goal - last.v) < 12) vs.push(goal);
  let lo = Math.min(...vs), hi = Math.max(...vs); const pad = Math.max(0.3, (hi - lo) * 0.08); lo -= pad; hi += pad;
  const t0 = m.dom ? m.dom[0] : pts[0].t, t1 = m.dom ? m.dom[1] : last.t, X1 = W - R - 10, x = t => 16 + (t - t0) / (t1 - t0 || 1) * (X1 - 16), y = v => T + (hi - v) / (hi - lo) * (H - T - B), px = (H - T - B) / (hi - lo);
  const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `${m.n}: foi de ${val(m, pts[0].m)} para ${val(m, last.m)}, ${pts.length} medidas` });
  // meses
  const d = new Date(t0); d.setDate(1); d.setHours(0, 0, 0, 0); const months = []; while (+d <= t1) { months.push(+d); d.setMonth(d.getMonth() + 1); }
  const every = Math.ceil(months.length / 6); let lastX = -99;
  months.forEach((t, i) => { const a = Math.max(t, t0), X = x(a); if (t > t0) s.append(sv('line', { class: 'mo', x1: X, x2: X, y1: 0, y2: H })); if (i % every === 0 && X - lastX > 34 && X < X1 - 20) { s.append(sv('text', { class: 'ax', x: X + (t > t0 ? 6 : 0), y: 13 }, new Date(t).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))); lastX = X; } });
  // régua
  const step = [0.1, 0.2, 0.5, 1, 2].find(q => q * px >= 4.5) || 5, big = [0.5, 1, 2, 5, 10, 20].find(q => q * px >= 34 && q >= step * 5) || step * 10, rx = W - R;
  for (let n = Math.ceil(lo / step - 1e-6); n * step <= hi + 1e-6; n++) { const v = n * step, M10 = Math.abs(v / big - Math.round(v / big)) < 1e-6, M5 = Math.abs(v / big * 2 - Math.round(v / big * 2)) < 1e-6; s.append(sv('line', { class: M10 ? 'tk tk1' : 'tk', x1: rx, x2: rx + (M10 ? 22 : M5 ? 14 : 8), y1: y(v), y2: y(v) })); if (M10 && Math.abs(y(v) - y(last.m)) > 19) s.append(sv('text', { class: 'ax', x: rx + 29, y: y(v) + 4.5 }, br(v, big % 1 ? 1 : 0))); }
  if (goal && goal > lo && goal < hi) s.append(sv('line', { class: 'goal', x1: 0, x2: rx, y1: y(goal), y2: y(goal) }), sv('text', { class: 'ax', x: 16, y: y(goal) - 7 }, `meta ${br(goal, goal % 1 ? 1 : 0)}`));
  if (m.faixa) s.append(sv('rect', { class: 'fx', x: x(Math.max(t0, t1 - 67 * DAY)), width: X1 - x(Math.max(t0, t1 - 67 * DAY)), y: y(Math.min(hi, m.faixa[1])), height: Math.max(0, y(Math.max(lo, m.faixa[0])) - y(Math.min(hi, m.faixa[1]))) }));
  // cada medida, presa à média por uma haste
  pts.forEach(p => s.append(sv('line', { class: 'st', x1: x(p.t), x2: x(p.t), y1: y(p.v), y2: y(p.m) }), sv('circle', { class: 'pt', cx: x(p.t), cy: y(p.v), r: pts.length > 90 ? 1.5 : 2.2 })));
  traco(s, pts, x, y);
  if (pts.length <= 20) pts.forEach(p => s.append(sv('circle', { class: 'pt', cx: x(p.t), cy: y(p.v), r: 4 })));
  const g = sv('g', { class: 'now' }), Y = y(last.m), lab = br(last.m, m.d), w = 58; g.append(sv('line', { x1: x(last.t), x2: rx + 14, y1: Y, y2: Y }), sv('path', { d: `M${rx + 8} ${Y}l8 -14H${rx + 16 + w}V${Y + 14}H${rx + 16}Z` }), sv('text', { x: rx + 16 + w / 2 - 1, y: Y + 6.5, 'text-anchor': 'middle' }, lab)); s.append(g);
  const cur = sv('g', { class: 'cur', visibility: 'hidden' }), vl = sv('line', { y1: 0, y2: H }), cp = sv('circle', { r: 5 }); cur.append(vl, cp); s.append(cur); el.append(s); let at = pts.length - 1;
  const pick = i => { at = Math.max(0, Math.min(pts.length - 1, i)); const p = pts[at], X = x(p.t); cur.setAttribute('visibility', 'visible'); vl.setAttribute('x1', X); vl.setAttribute('x2', X); cp.setAttribute('cx', X); cp.setAttribute('cy', y(p.v)); show(p); };
  const off = () => { cur.setAttribute('visibility', 'hidden'); show(null); };
  el.onpointermove = el.onpointerdown = ev => { const X = ev.clientX - el.getBoundingClientRect().left; let b = 0; pts.forEach((p, i) => { if (Math.abs(x(p.t) - X) < Math.abs(x(pts[b].t) - X)) b = i; }); pick(b); };
  el.onpointerleave = el.onpointercancel = off; el.tabIndex = 0; el.onblur = off;
  el.onkeydown = ev => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); pick(at + (ev.key === 'ArrowLeft' ? -1 : 1)); } };
}
