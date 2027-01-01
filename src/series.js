// ---- Uma linha do tempo só: balança, cintura e Garmin no mesmo período
const gmx = () => { const g = Garmin.data(); return g && g.evolucao || null; }, at12 = d => +new Date(d.slice(0, 10) + 'T12:00:00');
/** Medidas da balança mais os pesos digitados no Garmin, nos dias em que a balança não tem peso. */
function corpo() { const src = demo ? demo.items : db.items, tem = new Set(src.filter(e => e.kg).map(e => day(e.ts))), x = gmx(); return [...src, ...((x && x.pesos) || []).filter(p => !tem.has(p[0])).map(p => ({ ts: at12(p[0]), kg: p[1], src: 'Garmin', gm: 1 }))].sort((a, b) => a.ts - b.ts); }
/** Média das medidas nos n dias até cada ponto. */
const suave = (p, h) => p.map(q => { let a = 0, b = 0; p.forEach(z => { const w = Math.exp(-(((z.t - q.t) / DAY / h) ** 2) / 2); a += w * z.v; b += w; }); return { ...q, m: a / b }; }); // tendência para séries com poucos treinos
const porDia = w => { const M = {}; w.forEach(z => { const d = day(z.t); (M[d] = M[d] || []).push(z.v); }); const V = Object.values(M).map(a => a.reduce((x, y) => x + y, 0) / a.length); return V.reduce((x, y) => x + y, 0) / V.length; }; // cada dia vale um, mesmo com várias pesagens
const movel = (p, n) => n === 42 ? suave(p, 18) : p.map(q => ({ ...q, m: porDia(p.filter(z => z.t <= q.t && z.t > q.t - n * DAY)) }));
const GM = [
  { k: 'vo2', n: 'VO2 máx', u: '', d: 1, sm: 1, pg: 'folego', f: (g, x) => (x ? x.vo2 : []).map(q => ({ t: at12(q[0]), v: q[1] })) },
  { k: 'run', n: 'Corrida', u: 'km/h', d: 1, sm: 42, pg: 'corrida', f: (g, x) => (x ? x.corrida.treinos : []).filter(q => q.ok).map(q => ({ t: +new Date(q.ini), v: q.v155 })) },
  { k: 'bike', n: 'Bike', u: 'W', d: 0, sm: 42, pg: 'bike', f: (g, x) => (x ? x.bike.treinos : []).filter(q => q.p155).map(q => ({ t: +new Date(q.ini), v: q.p155 })) },
  { k: 'hrv', n: 'HRV', u: 'ms', d: 0, sm: 7, pg: 'recup', f: g => g.dias.filter(q => q[2] != null).map(q => ({ t: at12(q[0]), v: q[2] })) },
  { k: 'fc', n: 'FC de repouso', u: 'bpm', d: 0, sm: 7, pg: 'recup', f: g => g.dias.filter(q => q[1] != null).map(q => ({ t: at12(q[0]), v: q[1] })) },
  { k: 'sono', n: 'Sono', u: 'h', d: 1, sm: 7, pg: 'recup', f: g => g.dias.filter(q => q[3] != null).map(q => ({ t: at12(q[0]), v: q[3] })) }];
/** Todas as séries, cortadas no mesmo período. tudo = pontos sem corte. */
function linha() {
  const g = Garmin.data(), x = gmx(), all = corpo(), A = all.map(e => ({ e, c: e.kg && Core.compose(e, profAt(e)) || {} }));
  const B = M.map(m => ({ d: 1, pg: 'corpo', ...m, tudo: movel(A.map(({ e, c }) => ({ t: e.ts, v: m.f(e, c) })).filter(p => p.v != null && isFinite(p.v)), 7) }));
  const S = [...B, ...GM.map(m => ({ ...m, tudo: g ? movel(m.f(g, x), m.sm) : [] }))], ts = S.flatMap(s => s.tudo.length ? [s.tudo[0].t, s.tudo[s.tudo.length - 1].t] : []);
  const end = ts.length ? Math.max(...ts) : Date.now(), ini = Math.min(...ts, end - 7 * DAY), from = days ? Math.max(ini, end - days * DAY) : ini;
  S.forEach(s => { s.pts = s.tudo.filter(p => p.t >= from); s.dom = [from, end]; }); const p = demo ? demo.profile : db.profile || {};
  const mt = META.p && META.o; S.forEach(s => { s.goal = { kg: mt ? Math.round(mt.kg * 10) / 10 : p.g, cm: p.gc, vo2: META.vo2 || p.gv }[s.k] || null; if (mt && s.k === 'kg') s.goalT = `previsto em ${dshort(Nut.t0(mt.d))}`; }); // a meta vem da projeção única
  return { ini, A, S, by: Object.fromEntries(S.map(s => [s.k, s])), from, end, g, x };
}
/** Linha da média. Onde falta medida por mais de 45 dias, só um tracejado: não dá para saber o que houve no meio. */
function traco(g, P, x, y) {
  let r = [], ant = null; const fecha = () => { if (r.length > 1) g.append(sv('path', { class: 'ln', d: curve(r.map(p => [x(p.t), y(p.m)])) })); r = []; };
  P.forEach(p => { if (ant && p.t - ant.t > 45 * DAY) { fecha(); g.append(sv('line', { class: 'vz', x1: x(ant.t), y1: y(ant.m), x2: x(p.t), y2: y(p.m) })); } r.push(p); ant = p; }); fecha();
}
/** Mudança no período. Nas séries diárias, a partir da primeira média de 7 dias completa. */
const muda = s => { const P = s.pts, a = s.sm === 7 ? P.find(p => p.t >= P[0].t + 6 * DAY) : P[0], b = P[P.length - 1]; return a && b && b !== a ? b.m - a.m : null; };
const TV = { melhorou: 'Melhorou', piorou: 'Piorou', sinal_mais: 'Sinal de melhora', sinal_menos: 'Sinal de piora', nao_sei: 'Sem mudança clara', falta: 'Falta dado' };
const pct = v => sgn(v, 0) + '%', faz = t => Math.floor((Date.now() - t) / DAY);
/** Resposta da corrida ou da bike, com a comparação que tem dado suficiente. */
function resposta(e) {
  const x = gmx(); if (!x) return null; const c = x[e].comp, k = ['trimestre', 'comeco', 'metades'].find(q => c[q] && c[q].efeito != null), r = k ? c[k] : null, v = r ? r.veredito : 'falta';
  if (e === 'corrida') {
    const u = x.corrida.ultima_rua, velho = !u || faz(at12(u)) > 60;
    if (velho) return { v: 'falta', r, k, t: r ? `${r.efeito < 0 ? 'Caiu' : 'Subiu'} ${br(Math.abs(r.efeito), 0)}% até ${dshort(at12(u))}. Depois, sem corrida na rua.` : 'Ainda não há corridas na rua suficientes.', a: 'Corra 15 min na rua, num percurso plano, uma vez por semana.' };
    return { v, r, k, t: r ? `${pct(r.efeito)} de velocidade na mesma FC, entre ${pct(r.de)} e ${pct(r.ate)}.` : 'Ainda não há corridas na rua suficientes.', a: v === 'nao_sei' || v === 'falta' ? 'Mais corridas na rua, no mesmo percurso, diminuem a dúvida.' : '' };
  }
  return { v, r, k, t: r ? `${pct(r.efeito)} de potência estimada na mesma FC, entre ${pct(r.de)} e ${pct(r.ate)}.` : 'Ainda não há pedais longos suficientes.', a: v.startsWith('sinal') ? `A velocidade mudou só ${pct(r.vel.efeito)}, então ainda não é certeza.` : '' };
}
/** HRV de 7 dias contra a sua faixa: média dos 60 dias anteriores, mais ou menos meio desvio. */
function recupera() {
  const g = Garmin.data(); if (!g) return null; const L = g.dias.filter(q => q[2] != null), a = L.slice(-7), b = L.slice(-67, -7); if (a.length < 4 || b.length < 30) return null;
  const ln = q => Math.log(q[2]), mb = b.reduce((s, q) => s + ln(q), 0) / b.length, sd = Math.sqrt(b.reduce((s, q) => s + (ln(q) - mb) ** 2, 0) / (b.length - 1)), ma = a.reduce((s, q) => s + ln(q), 0) / a.length, F = g.dias.filter(q => q[1] != null).slice(-7);
  return { hrv: Math.exp(ma), lo: Math.exp(mb - sd / 2), hi: Math.exp(mb + sd / 2), v: ma < mb - sd / 2 ? -1 : ma > mb + sd / 2 ? 1 : 0, fc: F.reduce((s, q) => s + q[1], 0) / F.length };
}
/** Minutos por semana e por esporte, da semana mais antiga para a mais nova. */
function semanas(from, end) {
  const g = Garmin.data(); if (!g) return []; const seg = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return +d; }, W = new Map();
  for (let t = seg(from); t <= end; t = seg(t + 7.5 * DAY)) W.set(t, { t, bike: 0, corrida: 0, outro: 0 });
  g.atividades.forEach(a => { const w = W.get(seg(+new Date(a.inicio))); if (w) w[a.tipo === 'bike' || a.tipo === 'corrida' ? a.tipo : 'outro'] += a.min; }); return [...W.values()];
}
