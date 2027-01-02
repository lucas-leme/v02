// ---- Treino: os minutos da semana, o gasto de cada atividade e o que isso muda na projeção única do site
const AT = { z2: ['Pedal Z2', 'pedal Z2'], escalada: ['Escalada', 'escalada'], corrida: ['Corrida', 'corrida'], subida: ['Pedal com subida', 'pedal com subida'], forca: ['Musculação', 'musculação'] }, AK = Object.keys(AT), DC = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const zero = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; }, soma = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; }, quant = (a, q) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, b = Math.floor(i); return s.length ? s[b] + (s[Math.min(s.length - 1, b + 1)] - s[b]) * (i - b) : null; };
const dext = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(new Date(t).getFullYear() !== new Date().getFullYear() && t - Date.now() > 300 * DAY ? { year: 'numeric' } : {}) }), cem = v => Math.round(v / 50) * 50;
const nomeAt = (k, i) => { const g = Garmin.data(), n = g && g.plano && g.plano.nomes && g.plano.nomes[k]; return n ? i ? n[0].toLowerCase() + n.slice(1) : n : AT[k][i]; };
/** Do calendário guardado com os dados do Garmin: minutos de cada atividade num dia. */
function doCalendario(pl, t) { const w = Math.floor((t - new Date(pl.ini + 'T00:00:00')) / DAY / 7 + .01), d = new Date(t).getDay(), v = AK.map(() => 0); (w >= 0 && pl.semanas[Math.min(w, pl.semanas.length - 1)] || []).forEach(([dd, tipo, min]) => { if (dd === d) v[AK.indexOf(tipo === 'bike' ? 'z2' : tipo)] += min; }); return v; }
/** A sua semana, por dia da semana (0 é domingo). Antes da primeira mudança, vem do calendário. */
function minutos() { const s = demo ? demo.sem : db.sem; if (s) return s.v.map(r => AK.map((_, j) => r[j] || 0)); const g = Garmin.data(), pl = g && g.plano, h = zero(Date.now()), v = Array.from({ length: 7 }, () => AK.map(() => 0)); if (pl) for (let i = 0; i < 7; i++) { const t = soma(h, i); v[new Date(t).getDay()] = doCalendario(pl, t); } return v; }
function grava(d, j, min) { const v = minutos().map(r => [...r]); v[d][j] = min; const s = { v, at: Date.now() }; if (demo) demo.sem = s; else { db.sem = s; save(); } }
/** Semana em texto curto, para ir na pasta do Drive e chegar aos outros aparelhos. */
const semTexto = s => s.v.flat().map(m => m.toString(36).padStart(2, '0')).join('') + '|' + s.at.toString(36), semLe = t => { const m = /^((?:[0-9a-z]{14})+)\|([0-9a-z]+)$/.exec(t || ''); if (!m) return null; const n = m[1].match(/../g).map(x => parseInt(x, 36)), q = n.length / 7; return { v: Array.from({ length: 7 }, (_, i) => AK.map((_, j) => j < q ? n[i * q + j] : 0)), at: parseInt(m[2], 36) }; };
/** Qual das quatro atividades um treino do relógio é. */
const qual = a => a.tipo === 'bike' ? a.sub != null ? 'subida' : 'z2' : ['corrida', 'escalada', 'forca'].includes(a.tipo) ? a.tipo : null;
/** kcal por hora acima do repouso, com os seus treinos: baixo, central e alto. No pedal, alto é o relógio e baixo é a física pela velocidade e pela subida. */
function taxas(g, kg) {
  const V = new Map(((g.evolucao && g.evolucao.bike.treinos) || []).map(q => [q.ini, q])), U = {}; AK.forEach(k => { U[k] = g.atividades.filter(a => qual(a) === k); });
  const fis = (v, sobe, min) => { v /= 3.6; return ((.006 * (kg + 12) * 9.81 * v + .5 * 1.1 * .38 * v ** 3) * 1.08 + (kg + 12) * 9.81 * sobe / (min * 60)) / .97 * 3600 / 4184 / .22 - 84; }, h = a => a.kcal / a.min * 60, T = {};
  const z = U.z2.filter(a => a.min >= 60 && V.has(a.inicio) && V.get(a.inicio).fc >= 125 && V.get(a.inicio).fc <= 156).slice(-8), s = U.subida.slice(-8), c = U.corrida.filter(a => a.km > 2).slice(-8), e = U.escalada.filter(a => a.min >= 45).slice(-8), tr = (lo, hi) => ({ lo: Math.min(lo, hi), hi: Math.max(lo, hi), c: (lo + hi) / 2 });
  T.z2 = tr(quant(z.map(a => fis(V.get(a.inicio).v, 0, 1)), .5) || 3 * kg, quant(z.map(h), .5) || 5.8 * kg); T.subida = tr(quant(s.map(a => fis(a.km / a.min * 60, a.sub, a.min)), .5) || 3.2 * kg, quant(s.map(h), .5) || 6 * kg);
  const r = quant(c.map(h), .5) || 6.4 * kg; T.corrida = { lo: r * .8, c: r * .9, hi: r }; T.escalada = e.length >= 4 ? { lo: quant(e.map(h), .25), c: quant(e.map(h), .5), hi: quant(e.map(h), .75) } : { lo: 1.2 * kg, c: 2 * kg, hi: 2.8 * kg }; // musculação: o gasto é real, mas o músculo ganho segura a balança. Conta de nada a tudo; o meio é um palpite
  const f = U.forca.filter(a => a.min >= 30).slice(-8), w = f.length >= 4 ? quant(f.map(h), .5) : 2.4 * kg; T.forca = { lo: 0, c: w / 2, hi: w, gasto: w };
  T.n = { z2: z.length, subida: s.length, corrida: c.length, escalada: e.length, forca: f.length }; return T;
}
const KT = .72; // o corpo compensa parte do gasto (Careau e outros 2021)
/** O treino em kcal por dia, já compensado: a semana planejada contra o calendário, contra as últimas 4 semanas e contra as 8 semanas antes do plano. */
function energia(kg) {
  const g = Garmin.data(); if (!g) return null; const T = taxas(g, kg), h = zero(Date.now()), pl = g.plano, i0 = pl ? +new Date(pl.ini + 'T00:00:00') : h, M = minutos(), kc = v => v.reduce((s, m, j) => s + m / 60 * T[AK[j]].c, 0);
  const C = M.map(() => AK.map(() => 0)); if (pl) for (let i = 0; i < 7; i++) { const t = soma(h, i); C[new Date(t).getDay()] = doCalendario(pl, t); }
  const fez2 = (a, b, n) => g.atividades.filter(x => { const t = +new Date(x.inicio); return t >= a && t < b && qual(x); }).reduce((s, x) => { const k = qual(x); return s + x.kcal * (['z2', 'subida', 'forca'].includes(k) ? T[k].c / T[k].hi : 1); }, 0) / n, sem = M.reduce((s, v) => s + kc(v), 0), cal = pl ? C.reduce((s, v) => s + kc(v), 0) : sem, antes = fez2(soma(i0, -56), i0, 8), feito = fez2(soma(h, -28), soma(h, 1), 4);
  const fol = M.reduce((s, v) => s + ['z2', 'corrida', 'subida'].filter(k => v[AK.indexOf(k)] >= 20).length, 0), F4 = g.atividades.filter(x => qual(x) && +new Date(x.inicio) >= soma(h, -28)).length, longos = X => X.map(v => v[0] + v[3] >= 90);
  return { T, M, C, sem, cal, antes, mais: KT * (sem - cal) / 7, feito: KT * (sem - feito) / 7, treino: KT * (sem - antes) / 7, dose: fol <= 3 ? fol / 3 : Math.min(1.2, 1 + (fol - 3) / 10), fol, kd: M.map(v => KT * kc(v)), kdc: C.map(v => KT * kc(v)), F4, lg: longos(M), lgc: pl ? longos(C) : longos(M) };
}
const fez = (g, t) => AK.map(k => g.atividades.filter(a => qual(a) === k && zero(+new Date(a.inicio)) === t).reduce((s, a) => s + a.min, 0));
/** Resumo do relógio para a aba "Garmin" da planilha privada, lida pelo widget: 30 dias, hoje e mais 6. Nomes públicos, nunca o nome privado do plano. Sem dado, célula vazia. */
const GCOL = ['data', 'sono_h', 'sono_nota', 'vo2', 'vo2_meta', 'treino_min', 'treino', 'plano_min', 'plano', 'tipo_dia', 'lido_em', 'hrv'];
function resumoRelogio() {
  const g = !demo && db.on && Garmin.data(); if (!g) return null;
  const h = zero(Date.now()), D = new Map(g.dias.map(q => [q[0], q])), V = new Map(((g.evolucao && g.evolucao.vo2) || []).map(q => [q[0], q[1]])), X = dadosC(), M = minutos(), meta = X && X.F && X.F.vo2 || (db.profile || {}).gv, lido = g.gerado ? Core.isoLocal(+new Date(g.gerado)) : '';
  const c = v => v || '', som = v => v.reduce((s, m) => s + m, 0), nm = v => AK.filter((k, j) => v[j]).map(k => AT[k][0]).join(' e ');
  return [GCOL, ...Array.from({ length: 37 }, (_, i) => { const t = soma(h, i - 30), d = day(t), q = D.get(d) || [], f = i <= 30 ? fez(g, t) : [], p = i >= 30 ? M[new Date(t).getDay()] : [], hj = i >= 30; return [d, c(q[3]), c(q[8]), c(V.get(d)), hj ? c(meta) : '', c(som(f)), nm(f), c(som(p)), nm(p), X ? X.tipo(d) : '', hj ? lido : '', c(q[2])]; })];
}
const IC = { z2: '<circle cx="6" cy="16" r="3.6"/><circle cx="18" cy="16" r="3.6"/><path d="M6 16l4-7.5h5.2L18 16M10 8.500l3 7.500 2.200-7.500L14.300 6H16.500M8.500 8.500h3"/>', escalada: '<path d="M7 10.500V16a4.500 4.500 0 0 0 4.500 4.500h1A4.500 4.500 0 0 0 17 16V8a4.500 4.500 0 0 0-8.200-2.500L7 8M7 10.500l3.500-5.500"/>', corrida: '<circle cx="14.500" cy="4.500" r="1.900"/><path d="M6 11.500l2.500-3 4 .5-2.500 5 3.500 2.500-1 4.500M12.500 9l2 2.500 3.500.5M10 14l-1.500 3H5"/>', subida: '<path d="M2.500 19 9 7.500l4.500 7 2.500-3.500L21.500 19z"/>', forca: '<path d="M3 10v4M6 7.500v9M18 7.500v9M21 10v4M6 12h12"/>' };
const icone = k => { const s = sv('svg', { width: 22, height: 22, viewBox: '0 0 24 24', class: 'ic2', 'aria-hidden': 'true' }); s.innerHTML = IC[k]; return s; };
/** Duração de costume de cada atividade: é o que um toque no + coloca. */
function costume(g, k) { const m = quant(g.atividades.filter(a => qual(a) === k && a.min >= 20).slice(-8).map(a => a.min), .5) || { z2: 90, escalada: 80, corrida: 30, subida: 50, forca: 45 }[k]; return Math.max(5, Math.round(m / 5) * 5); }
/** Um treino da semana: − e + ajustam, ou digite. Com zero minutos ele sai. */
function linhaEd(d, j, m, mudou, c) {
  const k = AK[j], r = he('div', 'edl'), pm = he('span', 'pm'), n = he('span', 'n', nomeAt(k, 0)), ps = k === 'z2' || k === 'escalada' ? 15 : 5, bt = (t, l, v, q) => { const b = he('button', '', t); b.type = 'button'; b.dataset.q = `${d}-${k}-${q}`; b.setAttribute('aria-label', `${nomeAt(k, 0)} ${dia7(soma(zero(Date.now()), (d - new Date().getDay() + 7) % 7))}, ${l}`); b.onclick = () => { grava(d, j, Math.max(0, Math.min(600, v()))); mudou(b.dataset.q); }; return b; };
  const i = he('input'); i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 3; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.value = m; i.setAttribute('aria-label', `${nomeAt(k, 0)}, minutos ${dia7(soma(zero(Date.now()), (d - new Date().getDay() + 7) % 7))}`); i.onfocus = () => i.select(); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; i.oninput = () => { const v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v; grava(d, j, Math.min(600, +v || 0)); vivo(); }; i.onblur = () => { envia(); setTimeout(() => { if (!c.contains(document.activeElement)) mudou(); }, 150); };
  n.append(he('small', '', mai1(DS[d]))); pm.append(bt('−', 'menos', () => (m % ps ? Math.floor(m / ps) * ps : m - ps), 'a'), i, he('small', '', 'min'), bt('+', 'mais', () => (Math.floor(m / ps) + 1) * ps, 'b')); r.append(icone(k), n, pm); return r;
}
const envia = () => { if (!demo && Drive.live()) { clearTimeout(envia.t); envia.t = setTimeout(() => Drive.push(), 1500); } }, resumoDia = v => lista(AK.map((k, j) => v[j] ? `${nomeAt(k, 0)} ${hm(v[j])}` : '').filter(Boolean)) || '';
const dia7 = t => { const d = new Date(t).getDay(); return (d === 0 || d === 6 ? 'no ' : 'na ') + DS[d]; };
/** Calendário inventado, só para os dados de exemplo. */
function demoPlano() { const h = zero(Date.now()), s = soma(h, -((new Date(h).getDay() + 6) % 7) - 7); return { ini: day(s), semanas: Array.from({ length: 12 }, (_, i) => [[2, 'corrida', 25 + Math.min(15, i * 2), 'leve'], [6, 'bike', 90 + Math.min(60, i * 10), 'z2'], [0, 'corrida', 30, 'leve']]) }; }
