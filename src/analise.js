// ---- Aba Análise
const TR = { bike: 'Bike', corrida: 'Corrida', escalada: 'Escalada', forca: 'Força', outro: 'Outro' }, DF = { hrv: ['HRV', '%', 0], fc: ['FC de repouso', ' bpm', 1], sono: ['Sono', ' h', 1] };
let efD = 'hrv', efN = 1; const NOG = 'Entre com o Google e ligue o Garmin em Ajustes para ver esta parte.';
const k0 = v => Math.round(v).toLocaleString('pt-BR'), ks = v => (v < 0 ? '−' : '+') + k0(Math.abs(v)), r50 = v => Math.round(v / 50) * 50;
function ticksLeft(n, all, txt) { const w = he('div', 'wait'), b = he('div', 'bars'); b.setAttribute('aria-hidden', 'true'); for (let i = 0; i < all; i++) b.append(he('i', i < n ? 'on' : '')); w.append(b, he('p', 'mut', txt)); return w; }
/** Barra de intervalo em volta do zero. */
function range(lo, mid, hi, max, on) { const x = v => 50 + Math.max(-1, Math.min(1, v / max)) * 50, w = he('div', 'rg' + (on ? ' on' : '')), i = he('i'), m = he('b'); i.style.left = x(lo) + '%'; i.style.width = x(hi) - x(lo) + '%'; m.style.left = x(mid) + '%'; w.append(i, m); w.setAttribute('aria-hidden', 'true'); return w; }
function rowsT(L) { const t = he('table', 'cmp two'), b = he('tbody'); L.forEach(([a, v, u]) => { const r = he('tr'), h = he('th', '', a), c = he('td', '', v); h.scope = 'row'; if (u) h.append(he('small', '', u)); r.append(h, c); b.append(r); }); t.append(b); return t; }
function analyse() {
  const items = demo ? demo.items : db.items, g = Garmin.data(), W = items.filter(e => e.kg); $('demobar2').hidden = !demo; $('gmbar').hidden = !!demo || !g; if (g && !demo) { $('gmtxt').textContent = Garmin.status(); $('gmnow').disabled = Garmin.busy(); }
  // calorias
  const c = $('a-cal'); c.textContent = ''; c.append(he('h2', '', 'Excesso de calorias')); const b = Core.balance(items);
  if (b.B == null) c.append(ticksLeft(Math.min(20, b.n), 20, `${b.n} de 20 pesagens nos últimos 28 dias. ${b.n >= 20 ? 'Faltam alguns dias de intervalo' : 'Com menos que isso'}, a água do corpo esconde a resposta.`));
  else { const none = b.lo < 0 && b.hi > 0; c.append(he('p', 'big', `${ks(b.B)} kcal por dia`), range(b.lo, b.B, b.hi, Math.max(600, Math.abs(b.lo), Math.abs(b.hi)), !none), he('p', 'mut', `Entre ${ks(b.lo)} e ${ks(b.hi)}, em 28 dias. ${none ? 'Não dá para dizer que há excesso ou déficit.' : b.B > 0 ? 'Você está guardando energia.' : 'Você está em déficit.'}`)); }
  const comp = Core.daily(items).slice(-28).map(x => Core.compose(x.e, profAt(x.e))).filter(x => x && x.ffm), ffm = comp.length ? Core.med(comp.map(x => x.ffm)) : null, rest = ffm && 500 + 22 * ffm;
  let tr = null; if (g && g.dias.length) { const end = +new Date(g.dias[g.dias.length - 1][0] + 'T23:59:00'); tr = g.atividades.filter(a => +new Date(a.inicio) > end - 28 * DAY).reduce((s, a) => s + (a.kcal || 0), 0) / 28 * 0.72; }
  const T = []; if (rest) T.push(['Repouso', k0(rest), 'kcal/dia']); if (tr != null) T.push(['Treinos', k0(tr), 'kcal/dia']); if (rest && tr != null && b.B != null) { const i = 1.4 * rest + tr + b.B; T.push(['Ingestão estimada', `${k0(r50(i - 600))} a ${k0(r50(i + 600))}`, '']); } if (T.length) c.append(rowsT(T));
  // inchaço
  const a = $('a-agua'); a.textContent = ''; a.append(he('h2', '', 'Inchaço')); const o = Core.offTrend(items);
  if (o.f == null) a.append(ticksLeft(Math.max(0, 14 - o.need), 14, `Faltam ${o.need} dias de pesagem para conhecer a sua variação normal.`));
  else { const z = Math.abs(o.z), t = z < 1 ? 'Dentro da sua variação normal.' : z < 2 ? 'Oscilação leve.' : o.z > 0 ? o.zi == null ? 'Acima da tendência: água, sal, carboidrato ou intestino.' : o.zi <= -1.5 ? 'Compatível com retenção de água: o peso subiu e a impedância caiu.' : o.zi >= 1.5 ? 'Provável comida ou bebida recente. Repita amanhã cedo.' : 'Acima da tendência, sem sinal claro de água na impedância.' : 'Compatível com menos água no corpo. Veja a sede e a cor da urina.';
    a.append(he('p', 'big', `${sgn(o.f)} kg fora da tendência`), range(0, o.f, 0, 0.02 * o.kg * 1.5, z >= 2), he('p', 'mut', `${t} Medida de ${dshort(o.ts)}.`)); }
  // suor
  const s = $('a-suor'); s.textContent = ''; s.append(he('h2', '', 'Suor nos treinos')); const kg = W.length ? Core.med(Core.daily(items).slice(-14).map(x => x.kg)) : null;
  const L = g ? g.atividades.slice(-40).reverse().map(x => ({ x, m: Core.sweat(x, items) })).filter(q => q.m || q.x.suor_ml >= 100).slice(0, 5) : [];
  if (!g) s.append(he('p', 'mut', NOG));
  else if (!L.length) s.append(he('p', 'mut', 'Ainda sem treinos com estimativa de suor.'));
  else { const t = he('table', 'cmp'), h = he('thead'), hr = he('tr'), tb = he('tbody'); ['Treino', 'Litros', '% do peso'].forEach(q => { const c = he('th', '', q); c.scope = 'col'; hr.append(c); }); h.append(hr); L.forEach(({ x, m }) => { const r = he('tr'), th = he('th', '', TR[x.tipo] || 'Outro'), l = m ? m.l : x.suor_ml / 1000, p = m ? m.pct : kg ? l / kg * 100 : null; th.scope = 'row'; th.append(he('small', '', dshort(+new Date(x.inicio)) + (m ? ', medido' : ''))); r.append(th, he('td', '', br(l)), he('td', p >= 2 ? 'ch' : '', p == null ? '–' : br(p))); tb.append(r); }); t.append(h, tb); s.append(t, he('p', 'mut', 'É o que você perde se não beber nada. Acima de 2% do peso, o desempenho costuma cair. Pese antes e depois do treino para trocar a estimativa por uma medida.')); }
  // efeito dos treinos
  const e = $('a-ef'); e.textContent = ''; e.append(he('h2', '', 'Efeito dos treinos')); if (!g || !g.efeitos.length) { e.append(he('p', 'mut', g ? 'Ainda há poucos treinos para estimar.' : NOG)); return; }
  const tabs = (lab, opts, cur, set) => { const d = he('div', 'seg3'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', lab); opts.forEach(([k, n]) => { const x = he('button', '', n); x.type = 'button'; x.setAttribute('aria-pressed', k === cur); x.onclick = () => { set(k); analyse(); }; d.append(x); }); return d; };
  e.append(tabs('Desfecho', Object.entries(DF).map(([k, v]) => [k, v[0]]), efD, k => { efD = k; }), tabs('Noite', [[1, '1ª noite'], [2, '2ª noite'], [3, '3ª noite']], efN, k => { efN = k; }));
  const E = g.efeitos.filter(x => x.desfecho === efD && x.noite === efN), max = Math.max(...E.flatMap(x => [Math.abs(x.de), Math.abs(x.ate)]), 0.1), [, u, dc] = DF[efD];
  E.forEach(x => { const ok = x.veredito === 'provavel', r = he('div', 'fr' + (ok ? ' on' : '')), n = he('span', 'nm', TR[x.treino] || x.treino); n.append(he('small', '', `${x.n} treinos`)); r.append(n, range(x.de, x.efeito, x.ate, max, ok), he('b', '', `${sgn(x.efeito, dc)}${u}`), he('span', 'vd', ok ? `provável, entre ${sgn(x.de, dc)} e ${sgn(x.ate, dc)}${u}` : 'ainda não sei')); e.append(r); });
  e.append(he('p', 'mut', 'Comparado com dias parecidos sem esse treino. São dados observados, não um experimento: outra causa ligada ao dia, como álcool ou dormir tarde, pode explicar parte.'));
}
/** Garmin inventado para o modo de exemplo. */
function demoGarmin(items) {
  const d = [], a = [], end = new Date(); end.setHours(12, 0, 0, 0); for (let i = 40; i >= 0; i--) { const t = new Date(+end - i * DAY), k = Core.isoLocal(+t).slice(0, 10), w = t.getDay(); d.push([k, 54 + i % 4, 68 + i % 9, 6.8, 320]); if (w === 6) a.push({ inicio: k + 'T07:30', tipo: 'bike', min: 120, kcal: 820, carga: 140, suor_ml: 1600 }); if (w === 3) a.push({ inicio: k + 'T19:00', tipo: 'corrida', min: 40, kcal: 390, carga: 90, suor_ml: 620 }); }
  const q = (treino, desfecho, noite, n, efeito, h, v) => ({ treino, desfecho, noite, n, efeito, de: efeito - h, ate: efeito + h, veredito: v ? 'provavel' : 'nao_sei' }), ef = []; [1, 2, 3].forEach(n => { const f = n === 1 ? 1 : 0.2; ef.push(q('bike', 'hrv', n, 30, -9 * f, 5, n === 1), q('corrida', 'hrv', n, 24, -5 * f, 7), q('forca', 'hrv', n, 14, 1 * f, 8), q('bike', 'fc', n, 30, 1.6 * f, 0.9, n === 1), q('corrida', 'fc', n, 24, 0.7 * f, 1.1), q('forca', 'fc', n, 14, 0.2 * f, 1.3), q('bike', 'sono', n, 30, 0.2 * f, 0.4), q('corrida', 'sono', n, 24, -0.1 * f, 0.5), q('forca', 'sono', n, 14, 0.1 * f, 0.6)); });
  return { dias: d, atividades: a, efeitos: ef };
}
