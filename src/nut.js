// ---- Contas da nutrição, sem tela. Lê as abas que o Claude preenche na planilha do Drive.
const Nut = (() => {
  const D = 864e5, REF = ['cafe', 'almoco', 'lanche', 'jantar'], NR = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar', extra: 'Extra', pedal: 'Pedal', dia: 'Dia inteiro' };
  const TABS = { ref: 'Refeições', card: 'Cardápio', plano: 'Plano alimentar' };
  const COL = ['data', 'hora', 'refeicao', 'descricao', 'itens', 'entrada', 'kcal', 'kcal_min', 'kcal_max', 'prot_g', 'carb_g', 'gord_g', 'fibra_g', 'alcool_doses', 'lugar', 'plano', 'fonte', 'registrado_em', 'id'];
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  /** Número vindo de célula: 1234.5, "1.234,5" ou "36,5". Vazio vira null, nunca zero. */
  const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; let s = String(v == null ? '' : v).trim(); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = Number(s); return isFinite(n) ? n : null; };
  const p2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  /** Data vinda de célula: serial do Sheets, 2027-01-04 ou 04/01/2027. */
  const data = v => { if (typeof v === 'number' && v > 40000 && v < 60000) { const d = new Date(Math.round((Math.floor(v) - 25569) * D)); return d.toISOString().slice(0, 10); } const s = String(v == null ? '' : v).trim(); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0]; m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? `${m[3]}-${p2(m[2])}-${p2(m[1])}` : null; };
  const hora = v => { if (typeof v === 'number' && v >= 0 && v < 1) { const m = Math.round(v * 1440); return `${p2(Math.floor(m / 60) % 24)}:${p2(m % 60)}`; } const m = /^(\d{1,2})[:h](\d\d)?/.exec(String(v == null ? '' : v).trim()); return m ? `${p2(m[1])}:${m[2] || '00'}` : null; };
  const t0 = s => +new Date(s + 'T00:00:00'), mais = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }, dif = (a, b) => Math.round((t0(b) - t0(a)) / D);
  const linhas = rows => { const h = (rows && rows[0] || []).map(sem); return (rows || []).slice(1).filter(r => r.some(c => c !== '' && c != null)).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] == null ? '' : r[i]]))); };
  function refeicoes(rows) {
    return linhas(rows).map(r => { const d = data(r.data), k = { 'cafe da manha': 'cafe' }[sem(r.refeicao)] || sem(r.refeicao); if (!d || !NR[k]) return null; const kc = num(r.kcal), a = num(r.kcal_min), b = num(r.kcal_max), pl = sem(r.plano);
      return { d, h: hora(r.hora), r: k, tx: String(r.descricao || r.itens || '').trim(), kcal: kc, lo: a == null ? kc : a, hi: b == null ? kc : b, p: num(r.prot_g), f: num(r.fibra_g), alc: num(r.alcool_doses) || 0, onde: sem(r.lugar), plano: pl === 'sim' ? 1 : pl === 'quase' ? .5 : pl === 'nao' ? 0 : null, ent: sem(r.entrada), id: String(r.id || '') }; }).filter(Boolean).sort((a, b) => (a.d + (a.h || '99')).localeCompare(b.d + (b.h || '99')));
  }
  const cardapio = rows => linhas(rows).map(r => ({ id: String(r.id), r: sem(r.refeicao), onde: sem(r.onde), res: sem(r.papel) === 'reserva', n: String(r.nome || '').trim(), com: String(r.com || '').trim(), kcal: num(r.kcal), p: num(r.prot_g), f: num(r.fibra_g), err: num(r.erro_pct) || 30, nota: num(r.nota), on: sem(r.ativo) !== 'nao' })).filter(r => r.on && r.n && NR[r.r]);
  const planos = rows => linhas(rows).map(r => ({ tipo: sem(r.tipo) || 'fase', ini: data(r.inicio), fim: data(r.fim), lo: num(r.kcal_min), hi: num(r.kcal_max), plo: num(r.kcal_pedal_min), phi: num(r.kcal_pedal_max), p: num(r.prot_min), pm: num(r.prot_max), fib: num(r.fibra_g), def: num(r.deficit_kcal), gasto: num(r.gasto_kcal), casa: sem(r.dias_em_casa) ? sem(r.dias_em_casa).split(/[^a-z]+/).map(x => SEMANA.indexOf(x.slice(0, 3))).filter(x => x >= 0) : null, folga: num(r.folga_kcal), piso: num(r.piso_kcal), vo2: num(r.meta_vo2), kg: num(r.meta_kg), porque: String(r.motivo || '').trim() })).filter(r => r.ini).sort((a, b) => a.ini.localeCompare(b.ini));
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']; let CASA = new Set([0, 6]);
  const le = t => { const o = { ref: refeicoes(t[TABS.ref]), card: cardapio(t[TABS.card]), plano: planos(t[TABS.plano]) }, c = o.plano.filter(q => q.casa).pop(); CASA = new Set(c ? c.casa : [0, 6]); return o; };
  /** A fase que vale numa data. Antes da primeira, a primeira, marcada como futura. */
  const fase = (P, d) => { const F = P.filter(q => q.tipo === 'fase'), a = F.filter(q => q.ini <= d), q = a[a.length - 1] || F[0]; return q ? { ...q, futura: q.ini > d } : null; };
  // Os dias em casa vêm da planilha; feriado é em casa
  const FER = new Set('2027-01-01 2027-01-25 2027-02-08 2027-02-09 2027-03-26 2027-04-21 2027-05-27 2027-07-09 2027-09-07 2027-10-12 2027-11-02 2027-11-15 2027-12-24 2027-12-31'.split(' '));
  const lugar = d => { if (FER.has(d)) return 'casa'; const w = new Date(d + 'T12:00:00').getDay(); return CASA.has(w) ? 'casa' : 'escritorio'; };
  const servem = (C, r, onde, res) => C.filter(q => q.r === r && q.res === res && (q.onde === onde || q.onde === 'qualquer') && !(q.nota != null && q.nota < 5));
  /** O prato do dia roda pela data: o mesmo dia mostra sempre o mesmo prato. */
  function prato(C, r, d, res = false) { const L = servem(C, r, r === 'almoco' ? lugar(d) : 'casa', res); if (!L.length) return null; const n = dif('2027-01-04', d), w = r === 'almoco' ? Array.from({ length: Math.abs(n) % 700 }, (_, i) => mais(d, -i - 1)).filter(x => lugar(x) === lugar(d)).length : Math.abs(n); return L[w % L.length]; }
  const ATE = { cafe: 10.5, almoco: 15, lanche: 18.5, jantar: 22.5 };
  /** A próxima refeição: a deste horário, ou a seguinte se já foi registrada. Depois do jantar, o café de amanhã. */
  function proxima(R, d, h) { const tem = new Set(R.filter(q => q.d === d).map(q => q.r)); if (tem.has('dia')) return { r: 'cafe', d: mais(d, 1) }; for (const r of REF) if (h < ATE[r] && !tem.has(r)) return { r, d }; return { r: 'cafe', d: mais(d, 1) }; }
  const AE = Math.sqrt;
  /** Um dia só entra na média com almoço, jantar e mais uma refeição, ou com a linha "dia". Dia pela metade não é dia de pouca comida. */
  function dia(R, d) {
    const L = R.filter(q => q.d === d), tem = r => L.some(q => q.r === r), cheio = tem('dia') || (tem('almoco') && tem('jantar') && L.length >= 3), K = L.filter(q => q.kcal != null), pl = L.filter(q => q.plano != null);
    return { d, L, n: L.length, cheio: cheio && K.length === L.length && L.length > 0, kcal: K.reduce((s, q) => s + q.kcal, 0), h2: K.reduce((s, q) => s + ((q.hi - q.lo) / 2) ** 2, 0), p: L.reduce((s, q) => s + (q.p || 0), 0), alc: L.reduce((s, q) => s + q.alc, 0), ades: pl.length ? pl.reduce((s, q) => s + q.plano, 0) / pl.length : null, np: pl.length };
  }
  const dias = (R, a, b) => { const r = []; for (let d = a; d <= b; d = mais(d, 1)) r.push(dia(R, d)); return r; };
  /** Média dos dias completos. A faixa junta o erro de cada prato, que se cancela em parte, com 10% que não se cancelam. */
  function media(DD) {
    const C = DD.filter(q => q.cheio), n = C.length, P = DD.filter(q => q.np); if (!n) return { n: 0, ades: P.length ? P.reduce((s, q) => s + q.ades * q.np, 0) / P.reduce((s, q) => s + q.np, 0) : null, com: DD.filter(q => q.n).length };
    const m = C.reduce((s, q) => s + q.kcal, 0) / n, e = AE(C.reduce((s, q) => s + q.h2, 0) / n / n + (.1 * m) ** 2), c = v => Math.round(v / 50) * 50;
    return { n, m, lo: c(m - e), hi: c(m + e), p: C.reduce((s, q) => s + q.p, 0) / n, ades: P.length ? P.reduce((s, q) => s + q.ades * q.np, 0) / P.reduce((s, q) => s + q.np, 0) : null, com: DD.filter(q => q.n).length };
  }
  /** Peso esperado, com o gasto caindo junto com o peso (Hall e outros 2011): déficit em kcal por dia. */
  const esperado = (P0, def, n) => { let P = P0; for (let i = 0; i < n; i++) P += (-def - 24 * (P - P0)) / 8700; return P; };
  /** Reta nos pesos da manhã: kg por semana e erro, já aumentado porque um dia puxa o outro. */
  function reta(W) {
    const f = A => { const n = A.length, mx = A.reduce((s, q) => s + q.x, 0) / n, my = A.reduce((s, q) => s + q.kg, 0) / n, S = A.reduce((s, q) => s + (q.x - mx) ** 2, 0), b = A.reduce((s, q) => s + (q.x - mx) * (q.kg - my), 0) / S, e = A.map(q => q.kg - my - b * (q.x - mx)), sd = AE(e.reduce((s, v) => s + v * v, 0) / Math.max(1, n - 2)); return { n, b, my, mx, sd, S, e }; };
    let r = f(W); const B = W.filter((_, i) => Math.abs(r.e[i]) <= 2.5 * r.sd); if (B.length >= 8 && B.length < W.length) r = f(B); return { ...r, sem: r.b * 7, ep: 1.6 * r.sd / AE(r.S) * 7 };
  }
  const MIN = 21, AGUA = 7;
  /** Revisão num dia: só a tendência do peso decide; o registro só explica. */
  function olha(W, P, R, d) {
    const F = fase(P, d); if (!F || F.futura) return { e: 'antes', F }; const ag = P.filter(q => q.tipo === 'agua' && q.ini <= d && q.ini >= F.ini), u = ag[ag.length - 1], ini = [mais(F.ini, AGUA), mais(d, -42), ...(u ? [mais(u.fim || u.ini, AGUA)] : [])].sort().pop(), n = dif(ini, d) + 1;
    if (u && (!u.fim || u.fim >= d)) return { e: 'agua', F, u }; if (n < MIN) return { e: 'cedo', F, falta: MIN - n, abre: mais(ini, MIN - 1 + 7) };
    const L = W.filter(q => q.d >= ini && q.d <= d).map(q => ({ x: dif(ini, q.d), kg: q.kg })); let bur = L.length ? Math.max(L[0].x, n - 1 - L[L.length - 1].x) : n; L.forEach((q, i) => { if (i) bur = Math.max(bur, q.x - L[i - 1].x - 1); });
    if (L.length < 8 || L.length / n * 7 < 4 || bur > 5) return { e: 'sem', F, n: L.length, bur }; const r = reta(L); if (r.sd > .9) return { e: 'sem', F, n: L.length, ruido: 1 };
    const k = dif(F.ini, ini), P0 = r.my, esp = (esperado(P0, F.def || 450, k + n - 1) - esperado(P0, F.def || 450, k)) / (n - 1) * 7, rap = r.sem < -.01 * P0 && r.sem + r.ep < -.0075 * P0, len = r.sem - r.ep > .5 * esp, m = media(dias(R, ini, d));
    return { e: rap ? 'rapido' : len ? 'lento' : 'bem', F, r, esp, ini, n, m, ades: m.com >= n * .5 ? m.ades : null };
  }
  /** O caminho até o VO2: ele é dividido pelo peso, então dá para separar o que vem de emagrecer e o que vem de treinar. */
  function caminho(v0, kgv, kg, meta, alvo) { if (!v0 || !kg || !meta) return null; const v = v0 * (kgv || kg) / kg, so = v * kg / meta, a = Math.min(kg, alvo || so), vp = v * kg / a; return { v, kg, meta, alvo: a, so, peso: Math.max(0, vp - v), treino: Math.max(0, meta - vp), pct: Math.max(0, (meta / vp - 1) * 100), falta: Math.max(0, meta - v) }; }
  /** Semanas até um peso, no déficit do plano. */
  const semanas = (P0, alvo, def) => { let P = P0, n = 0; while (P > alvo && n < 1500) { P += (-def - 24 * (P - P0)) / 8700; n++; } return n < 1500 ? n / 7 : null; };
  const primeira = F => { const d = mais(F.ini, AGUA + MIN - 1), s = segunda(d); return s === d ? d : mais(s, 7); };
  const serial = d => Math.round((Date.parse(d + 'T00:00:00Z')) / D) + 25569;
  const segunda = d => mais(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
  /** O veredito da semana, feito na segunda. Só muda o plano com duas revisões seguidas iguais. */
  function veredito(W, P, R, hoje) {
    const d = segunda(hoje), prox = mais(d, 7), F = fase(P, hoje); if (!F) return { e: 'nada' }; if (F.futura) return { e: 'antes', F, prox };
    const a = olha(W, P, R, d), b = olha(W, P, R, mais(d, -7)), base = a.e === 'antes' ? olha(W, P, R, hoje) : a, o = { ...base, prox }; if (base.e === 'lento' && b.e !== 'lento') return { ...o, e: 'olho' }; if (base.e === 'rapido' && b.e !== 'rapido') return { ...o, e: 'bem' };
    if (base.e === 'lento') { if (base.ades == null || base.ades < .8) return { ...o, e: 'naotestado' }; const falta = Math.max(0, (base.r.sem - base.esp) / 7 * 8700), c = Math.round(Math.min(200, Math.max(100, falta / 2)) / 50) * 50; return { ...o, e: F.piso && F.lo - c < F.piso ? 'piso' : 'ajustar', corte: c }; } return o;
  }
  const linha = (o, id) => COL.map(k => k === 'id' ? id : o[k] == null ? '' : o[k]);
  return { REF, NR, TABS, COL, num, data, hora, iso, mais, dif, t0, le, fase, lugar, servem, prato, proxima, dia, dias, media, esperado, reta, olha, veredito, segunda, primeira, caminho, semanas, serial, linha, sem };
})();
if (typeof module !== 'undefined') module.exports = Nut;
