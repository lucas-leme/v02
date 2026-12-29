// ---- Início. Duas opções: "linha" (tudo na mesma linha do tempo) e "respostas" (uma resposta por assunto)
let modo = (/[?&]inicio=(linha|respostas)\b/.exec(location.search) || [])[1] || null;
const jeito = () => modo || db.home || 'linha';
function inicio() { const L = linha(), el = $('home'); el.textContent = ''; el.className = jeito(); (jeito() === 'respostas' ? respostas : trilhas)(el, L); meses(el, L); }
const hm = min => min >= 60 ? `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.round(min)} min`;
function eixo(L, W, H, com) { // meses, iguais em todas as faixas
  const x = t => (t - L.from) / (L.end - L.from || 1) * (W - 7) + 1, s = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }), d = new Date(L.from); d.setDate(1); d.setHours(0, 0, 0, 0); let n = 0, last = -99; const N = (L.end - L.from) / (30 * DAY), every = Math.ceil(N / 5);
  for (d.setMonth(d.getMonth() + 1); +d <= L.end; d.setMonth(d.getMonth() + 1), n++) { const X = x(+d); s.append(sv('line', { class: 'mo', x1: X, x2: X, y1: 0, y2: H })); if (com && n % every === 0 && X - last > 34 && X < W - 26) { s.append(sv('text', { class: 'ax', x: X + 5, y: H - 6 }, d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))); last = X; } }
  return { s, x };
}
function trilhas(el, L) {
  const R = ['kg', 'cm', 'fat', 'vo2', 'run', 'bike', 'hrv', 'fc'].map(k => L.by[k]).filter(s => s.tudo.length || (L.g && !['cm', 'fat'].includes(s.k)) || s.k === 'kg' || s.k === 'cm');
  const quando = he('p', 'qd'), box = he('div', 'tr'), cur = he('i', 'cx'); el.append(quando, box); const LW = 118, W = Math.max(160, (el.clientWidth || 358) - LW), H = 66, rows = [];
  const topo = he('div', 'th'), ex = eixo(L, W, 24, 1); topo.append(he('span'), ex.s); box.append(topo);
  R.forEach(s => {
    const r = he('button', 'ln1'), a = he('span', 'l'), v = he('span', 'v'), n = he('span', 'nm', s.n), sub = he('span', 'sb'); r.type = 'button'; a.append(n, v, sub); const { s: g, x } = eixo(L, W, H), P = s.pts, z = s.tudo[s.tudo.length - 1];
    if (P.length) {
      const q = P.flatMap(p => s.sm === 1 ? [p.v] : [p.v, p.m]); let lo = Math.min(...q), hi = Math.max(...q); const mn = { kg: 1, cm: 1, fat: 1, vo2: 1.5, run: .8, bike: 12, hrv: 10, fc: 4 }[s.k]; if (hi - lo < mn) { const c = (hi + lo) / 2; lo = c - mn / 2; hi = c + mn / 2; }
      const y = q => 9 + (hi - q) / (hi - lo) * (H - 20); P.forEach(p => g.append(sv('circle', { class: 'pt', cx: x(p.t), cy: y(p.v), r: P.length > 60 ? 1.1 : 2 })));
      traco(g, P, x, y); const e = P[P.length - 1]; g.append(sv('circle', { class: 'fim', cx: x(e.t), cy: y(e.m), r: 4.5 }));
    } else g.append(sv('text', { class: 'ax', x: 10, y: H / 2 + 4 }, z ? 'sem medida no período' : s.k === 'cm' ? 'toque para medir' : s.k === 'fat' ? 'suba na balança' : 'ainda sem dado'));
    const RS = s.k === 'run' ? resposta('corrida') : s.k === 'bike' ? resposta('bike') : null, RC = s.k === 'hrv' ? recupera() : null;
    const show = t => { const p = t == null ? P[P.length - 1] || z : P.reduce((b, q) => !b || Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b, null), perto = p && (t == null || Math.abs(p.t - t) < Math.max(4 * DAY, (L.end - L.from) * .04)); v.textContent = ''; v.append(perto ? br(t == null ? p.m : p.v, s.d) : '–', he('small', '', s.u)); const B = P[P.length - 1]; sub.textContent = t != null ? perto ? dshort(p.t) : '' : !P.length ? z ? dshort(z.t) : '' : RS && RS.v !== 'nao_sei' ? TV[RS.v].toLowerCase() : RC && RC.v ? RC.v < 0 ? 'abaixo do normal' : 'acima do normal' : muda(s) != null ? `${sgn(muda(s), s.d)} no período` : dshort(B.t); sub.className = 'sb' + (t == null && RS && /melhor|mais/.test(RS.v) ? ' on' : ''); };
    show(null); rows.push(show); r.append(a, g); r.setAttribute('aria-label', `${s.n}, ${v.textContent}, ${sub.textContent}. Abrir detalhe`); r.onclick = () => { if (!arr) s.k === 'cm' && !z ? goWaist() : (s.pg === 'corpo' && s.pts.length && (metric = s.k), tab(s.pg)); }; box.append(r);
  });
  if (L.g) { const w = semanas(L.from, L.end), H2 = 74, { s: g, x } = eixo(L, W, H2), mx = Math.max(60, ...w.map(q => q.bike + q.corrida + q.outro)), bw = Math.max(2, Math.min(18, x(L.from + 7 * DAY) - x(L.from) - 2)), r = he('div', 'ln1'), a = he('span', 'l'), tot = w.slice(-4).reduce((s, q) => s + q.bike + q.corrida + q.outro, 0) / Math.max(1, w.slice(-4).length); w.forEach(q => { let y = H2 - 6; [['bike', q.bike], ['corr', q.corrida], ['outr', q.outro]].forEach(([c, m]) => { const h = m / mx * (H2 - 14); if (h > 0) { g.append(sv('rect', { class: c, x: Math.max(0, x(q.t)), width: bw, y: y - h, height: Math.max(.5, h - .5) })); y -= h; } }); }); const v = he('span', 'v', hm(tot)); a.append(he('span', 'nm', 'Treino'), v, he('span', 'sb', 'por semana, em 4')); r.append(a, g); box.append(r); el.append(legenda()); }
  else el.append(he('p', 'mut', 'Entre com o Google e ligue o Garmin em Ajustes para somar VO2, corrida, bike e recuperação a esta linha.'));
  box.append(cur); let arr = false, x0 = 0; const per = () => { quando.textContent = `${dshort(L.from)} a ${dshort(L.end)}`; }; per();
  const mv = ev => { const b = box.getBoundingClientRect(), X = ev.clientX - b.left - LW; if (ev.type === 'pointerdown') { x0 = ev.clientX; arr = false; if (ev.pointerType !== 'mouse') return; } else if (ev.pointerType !== 'mouse' && Math.abs(ev.clientX - x0) > 6) arr = true; if (X < 0 || X > W) return fim(); const t = L.from + (X - 1) / (W - 7) * (L.end - L.from); cur.style.transform = `translateX(${LW + X}px)`; cur.style.opacity = 1; quando.textContent = dlongd(t); rows.forEach(f => f(t)); }, fim = () => { cur.style.opacity = 0; per(); rows.forEach(f => f(null)); setTimeout(() => { arr = false; }, 50); };
  box.onpointermove = box.onpointerdown = mv; box.onpointerleave = box.onpointercancel = fim; box.onpointerup = ev => { if (ev.pointerType !== 'mouse') fim(); };
}
const dlongd = t => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
function respostas(el, L) {
  const bloco = (pg, n, big, txt, act, on, vis) => { const b = he('button', 'rp' + (on ? ' on' : '')); b.type = 'button'; b.append(he('span', 'nm', n), he('span', 'bg', big)); if (vis) b.append(vis); if (txt) b.append(he('span', 'tx', txt)); if (act) b.append(he('span', 'ac', act)); b.onclick = () => tab(pg); el.append(b); };
  const S = L.by, m = s => s.pts.length ? muda(s) : null, kg = S.kg, dk = m(kg), dc = m(S.cm), df = m(S.fat), z = kg.tudo[kg.tudo.length - 1];
  const mini = s => { if (s.pts.length < 3) return null; const W = Math.max(200, el.clientWidth || 358), H = 54, { s: g, x } = eixo(L, W, H), q = s.pts.flatMap(p => [p.v, p.m]), lo = Math.min(...q), hi = Math.max(...q), y = v => 6 + (hi - v) / (hi - lo || 1) * (H - 12); s.pts.forEach(p => g.append(sv('circle', { class: 'pt', cx: x(p.t), cy: y(p.v), r: s.pts.length > 60 ? 1.1 : 2 }))); traco(g, s.pts, x, y); return g; };
  const vista = r => r && r.r && r.r.efeito != null ? range(r.r.de, r.r.efeito, r.r.ate, Math.max(25, Math.abs(r.r.de), Math.abs(r.r.ate)), /melhorou|piorou|sinal/.test(r.v)) : null;
  bloco('corpo', 'Corpo', dk == null ? z ? `${br(z.v)} kg` : 'Sem peso' : `${sgn(dk)} kg`, [z && dk != null ? `${br(kg.pts[kg.pts.length - 1].m)} kg agora, contra ${br(kg.pts[0].m)} em ${dshort(kg.pts[0].t)}` : '', dc != null ? `cintura ${sgn(dc)} cm` : '', df != null ? `gordura ${sgn(df)} pontos` : ''].filter(Boolean).join(', ') || 'Pese-se para começar.', '', 0, mini(kg));
  if (!L.g) { el.append(he('p', 'mut', 'Entre com o Google e ligue o Garmin em Ajustes para ver fôlego, corrida, bike e recuperação.')); return; }
  const V = S.vo2.tudo, u = V[V.length - 1], mx = V.reduce((a, q) => !a || q.v > a.v ? q : a, null);
  bloco('folego', 'Fôlego', u ? `VO2 ${br(u.v)}` : 'Sem VO2', u ? `${dshort(u.t)}. ${mx.v - u.v > 1.8 ? `${br(mx.v - u.v)} abaixo do seu melhor, em ${dshort(mx.t)}.` : 'Perto do seu melhor.'}` : 'O relógio calcula em corrida na rua.', u && faz(u.t) > 45 ? `Faz ${faz(u.t)} dias que o relógio não atualiza.` : '');
  [['bike', 'Bike'], ['corrida', 'Corrida']].forEach(([k, n]) => { const r = resposta(k); if (r) bloco(k, n, TV[r.v], r.t, r.a, /melhor|mais/.test(r.v), vista(r)); });
  const c = recupera(); bloco('recup', 'Recuperação', c ? ['Abaixo do normal', 'Normal', 'Acima do normal'][c.v + 1] : 'Falta dado', c ? `HRV ${br(c.hrv, 0)}, sua faixa é de ${br(c.lo, 0)} a ${br(c.hi, 0)}. FC de repouso ${br(c.fc, 0)}.` : 'Use o relógio para dormir por um mês.', c && c.v < 0 ? 'Prefira um treino leve hoje.' : '');
}
