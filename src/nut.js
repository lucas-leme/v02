// ---- Contas da nutrição, sem tela. Lê as abas que o Claude preenche na planilha do Drive.
const Nut = (() => {
  const D = 864e5, REF = ['cafe', 'almoco', 'lanche', 'jantar'], NR = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar', extra: 'Extra', pedal: 'Pedal', forte: 'Treino forte', dia: 'Dia inteiro' };
  const TABS = { ref: 'Refeições', card: 'Cardápio', plano: 'Plano alimentar', rot: 'Rotina' };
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
    return linhas(rows).map(r => { const d = data(r.data), k = { 'cafe da manha': 'cafe' }[sem(r.refeicao)] || sem(r.refeicao); if (!d || !NR[k]) return null; const kc = num(r.kcal), a = num(r.kcal_min), b = num(r.kcal_max);
      return { d, h: hora(r.hora), r: k, tx: String(r.descricao || r.itens || '').trim(), kcal: kc, lo: a == null ? kc : a, hi: b == null ? kc : b, p: num(r.prot_g), c: num(r.carb_g), g: num(r.gord_g), f: num(r.fibra_g), alc: num(r.alcool_doses) || 0, onde: sem(r.lugar), ent: sem(r.entrada), id: String(r.id || '') }; }).filter(Boolean).sort((a, b) => (a.d + (a.h || '99')).localeCompare(b.d + (b.h || '99')));
  }
  /** Ingrediente da planilha: "40 g Aveia em flocos" vira quantidade, unidade e nome. */
  const ingr = t => String(t || '').split(';').map(x => /^\s*([\d.,]+)\s*(?:(g|ml|litros?|potes?|frascos?|doses?|fatias?|colher(?:es)?|pratos?|marmitas?)\s+)?(.+?)\s*(\(.+\))?\s*$/.exec(x)).filter(Boolean).map(m => ({ q: num(m[1]), u: (m[2] || '').replace(/^colheres$/, 'colher').replace(/s$/, ''), n: m[3].replace(/^(Ovo|Banana|Maçã|Laranja)s$/, '$1'), x: m[4] || '' }));
  const cardapio = rows => linhas(rows).map(r => ({ id: String(r.id), r: sem(r.refeicao), onde: sem(r.onde), res: sem(r.papel) === 'reserva', n: String(r.nome || '').trim(), com: String(r.com || '').trim(), kcal: num(r.kcal), p: num(r.prot_g), c: num(r.carb_g), g: num(r.gord_g), f: num(r.fibra_g), err: num(r.erro_pct) || 30, nota: num(r.nota), gr: String(r.grupo || '').trim(), min: num(r.minutos), ves: sem(r.vespera) === 'sim', ing: ingr(r.ingredientes), prep: String(r.preparo || '').trim(), nah: String(r.na_hora || '').trim(), pe: num(r.a_pe), tro: String(r.troque || '').trim(), pre: String(r.preco || '').trim(), on: sem(r.ativo) !== 'nao' })).filter(r => r.on && r.n && !(r.nota != null && r.nota < 5) && NR[r.r]);
  const planos = rows => linhas(rows).map(r => ({ tipo: sem(r.tipo) || 'fase', ini: data(r.inicio), fim: data(r.fim), lo: num(r.kcal_min), hi: num(r.kcal_max), plo: num(r.kcal_pedal_min), phi: num(r.kcal_pedal_max), flo: num(r.kcal_forte_min), fhi: num(r.kcal_forte_max), p: num(r.prot_min), pm: num(r.prot_max), fib: num(r.fibra_g), cb: { comum: [num(r.carb_min), num(r.carb_max)], forte: [num(r.carb_forte_min), num(r.carb_forte_max)], longo: [num(r.carb_pedal_min), num(r.carb_pedal_max)] }, gd: [num(r.gord_min), num(r.gord_max)], def: num(r.deficit_kcal), gasto: num(r.gasto_kcal), casa: sem(r.dias_em_casa) ? sem(r.dias_em_casa).split(/[^a-z]+/).map(x => SEMANA.indexOf(x.slice(0, 3))).filter(x => x >= 0) : null, folga: num(r.folga_kcal), piso: num(r.piso_kcal), vo2: num(r.meta_vo2), kg: num(r.meta_kg), porque: String(r.motivo || '').trim() })).filter(r => r.ini).sort((a, b) => a.ini.localeCompare(b.ini));
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']; let CASA = new Set([0, 6]);
  /** A semana padrão: o prato de cada refeição, por dia da semana. "livre" é sem prato marcado. */
  const rotina = rows => { const o = {}; linhas(rows).forEach(r => { const d = SEMANA.indexOf(sem(r.dia).slice(0, 3)), k = sem(r.refeicao); if (d >= 0 && REF.includes(k) && r.prato) (o[d] = o[d] || {})[k] = String(r.prato).trim(); }); return Object.keys(o).length ? o : null; };
  const le = t => { const o = { rot: rotina(t[TABS.rot]), ref: refeicoes(t[TABS.ref]), card: cardapio(t[TABS.card]), plano: planos(t[TABS.plano]) }, c = o.plano.filter(q => q.casa).pop(); CASA = new Set(c ? c.casa : [0, 6]); return o; };
  /** A fase que vale numa data. Antes da primeira, a primeira, marcada como futura. */
  const fase = (P, d) => { const F = P.filter(q => q.tipo === 'fase'), a = F.filter(q => q.ini <= d), q = a[a.length - 1] || F[0]; return q ? { ...q, futura: q.ini > d } : null; };
  // Os dias em casa vêm da planilha; feriado é em casa
  const FER = new Set('2027-01-01 2027-01-25 2027-02-08 2027-02-09 2027-03-26 2027-04-21 2027-05-27 2027-07-09 2027-09-07 2027-10-12 2027-11-02 2027-11-15 2027-12-24 2027-12-31'.split(' '));
  const lugar = d => { if (FER.has(d)) return 'casa'; const w = new Date(d + 'T12:00:00').getDay(); return CASA.has(w) ? 'casa' : 'escritorio'; };
  const servem = (C, r, onde, res) => C.filter(q => q.r === r && q.res === res && (q.onde === onde || q.onde === 'qualquer') && !(q.nota != null && q.nota < 5));
  /** O prato do dia roda pela data: o mesmo dia mostra sempre o mesmo prato. */
  function prato(C, r, d, res = false) { const L = servem(C, r, r === 'almoco' ? lugar(d) : 'casa', res); if (!L.length) return null; const n = dif('2027-01-04', d), w = r === 'almoco' ? Array.from({ length: Math.abs(n) % 700 }, (_, i) => mais(d, -i - 1)).filter(x => lugar(x) === lugar(d)).length : Math.abs(n); return L[w % L.length]; }
  /** Pratos que cabem no que falta do dia, alternando marmita, restaurante e casa. Com a proteína atrás, os que têm mais vêm primeiro. */
  function ideias(C, r, d, cabe, prot, max = 6) {
    const on = r === 'almoco' ? lugar(d) : 'casa', h = prato(C, r, d), L = C.filter(q => q.r === r && (q.onde === on || q.onde === 'qualquer') && q.kcal <= cabe).sort((a, b) => prot ? b.p - a.p : (b === h) - (a === h) || a.res - b.res), G = [...new Set(L.map(q => q.gr))].map(g => L.filter(q => q.gr === g)), o = [];
    for (let i = 0; o.length < Math.min(max, L.length); i++) G.forEach(g => { if (g[i] && o.length < max) o.push(g[i]); }); return o;
  }
  /** A meta do dia. Carboidrato e gordura são guias: o que manda é a energia e a proteína. */
  const alvo = (F, tipo = 'comum') => { if (!F) return null; const [lo, hi] = tipo === 'longo' ? [F.plo, F.phi] : tipo === 'forte' ? [F.flo, F.fhi] : []; return { tipo, lo: lo || F.lo, hi: hi || F.hi, p: [F.p, F.pm], c: F.cb[tipo][0] ? F.cb[tipo] : null, g: F.gd[0] ? F.gd : null }; };
  const dow = d => new Date(d + 'T12:00:00').getDay();
  /** O prato de uma refeição: a troca daquele dia, a rotina ou, sem ela, o rodízio do cardápio. Devolve null quando é livre. */
  function doDia(T, d, r, troca = {}) {
    const t = troca[d + '|' + r], id = t || (T.rot && T.rot[dow(d)] && T.rot[dow(d)][r]); if (id === 'livre') return null; const q = id && T.card.find(x => x.id === id);
    if (q && (t || q.onde === 'qualquer' || r !== 'almoco' || q.onde === lugar(d))) return q; return prato(T.card, r, d); // feriado em casa não manda para o restaurante
  }
  /** Outras opções para a mesma refeição: as da rotina, os restaurantes do guia quando é no escritório e as principais do cardápio. */
  function opcoes(T, d, r, atual) { const on = r === 'almoco' ? lugar(d) : 'casa', S = new Set(T.rot ? Object.values(T.rot).map(x => x[r]) : []), p = q => S.has(q.id) ? 0 : q.pe != null ? q.gr === 'Com colegas' ? 2 : 1 : q.ing.length && !q.res ? 3 : q.prep ? 4 : 9; return T.card.filter(q => q.r === r && q.id !== atual && (q.onde === on || q.onde === 'qualquer') && p(q) < 9).sort((a, b) => p(a) - p(b)); }
  /** Tudo que a semana pede, somado. longo(d) diz se o dia tem pedal longo, que leva isotônico e banana. */
  function compras(T, ini, troca, longo) {
    const M = new Map(), poe = q => q && q.ing.forEach(i => { const k = i.n + '|' + i.u, o = M.get(k) || { ...i, k, q: 0, s: i.u === 'marmita' ? SEC[3] : secao(i.n) }; o.q += i.q; M.set(k, o); }); for (let i = 0; i < 7; i++) { const d = mais(ini, i); REF.forEach(r => poe(doDia(T, d, r, troca))); if (longo && longo(d)) poe(T.card.find(q => q.r === 'pedal' && q.ing.length)); }
    return [...M.values()].sort((a, b) => SEC.indexOf(a.s) - SEC.indexOf(b.s) || a.n.localeCompare(b.n, 'pt'));
  }
  const SEC = ['Geladeira', 'Frutas e folhas', 'Despensa', 'Congelador'], secao = n => /iogurte|cottage|leite|^ovo|queijo/i.test(n) ? SEC[0] : /banana|ma[çc][ãa]|mam[ãa]o|laranja|salada|morango|manga|fruta/i.test(n) ? SEC[1] : SEC[2];
  const r50 = v => Math.round(v / 50) * 50, PASSOU = { cafe: 11, almoco: 15.5, jantar: 23 };
  /** O que já foi comido, com a margem de erro, e o que falta. Refeição que já devia ter sido contada vira lacuna, e não comida que falta. */
  function saldo(R, d, h, A) {
    const q = dia(R, d), tem = k => q.L.some(z => z.r === k), vazias = q.L.filter(z => z.kcal == null).length, e = AE(q.h2 + (.1 * q.kcal) ** 2), meio = (A.lo + A.hi) / 2, soma = k => ({ v: q.L.reduce((s, z) => s + (z[k] || 0), 0), falta: q.L.some(z => z[k] == null && z.kcal !== 0) });
    const lac = q.n && !tem('dia') ? Object.keys(PASSOU).filter(k => h >= PASSOU[k] && !tem(k)) : [], resto = meio - q.kcal, est = !q.n ? 'nada' : lac.length || vazias ? 'lacuna' : q.kcal - A.hi > Math.max(50, e) ? 'passou' : resto > 125 || q.kcal < A.lo - 50 ? 'falta' : 'bateu';
    const M = ['p', 'c', 'g'].map(k => { const t = A[k], x = soma(k); return { k, ...x, lo: t && t[0], hi: t && (t[1] || t[0]), resta: t ? Math.max(0, t[0] - x.v) : null }; });
    return { ...q, est, lac, vazias, e, eRed: r50(e), kcalRed: r50(q.kcal), resto, cabe: Math.max(0, r50(resto)), passou: Math.max(0, r50(q.kcal - A.hi)), M, A };
  }
  const ATE = { cafe: 10.5, almoco: 15, lanche: 18.5, jantar: 22.5 };
  /** A próxima refeição: a deste horário, ou a seguinte se já foi registrada. Depois do jantar, o café de amanhã. */
  function proxima(R, d, h) { const tem = new Set(R.filter(q => q.d === d).map(q => q.r)); if (tem.has('dia')) return { r: 'cafe', d: mais(d, 1) }; for (const r of REF) if (h < ATE[r] && !tem.has(r)) return { r, d }; return { r: 'cafe', d: mais(d, 1) }; }
  const AE = Math.sqrt;
  /** Um dia só entra na média com almoço, jantar e mais uma refeição, ou com a linha "dia". Dia pela metade não é dia de pouca comida. */
  function dia(R, d) {
    const L = R.filter(q => q.d === d), tem = r => L.some(q => q.r === r), cheio = tem('dia') || (tem('almoco') && tem('jantar') && L.length >= 3), K = L.filter(q => q.kcal != null);
    return { d, L, n: L.length, cheio: cheio && K.length === L.length && L.length > 0, kcal: K.reduce((s, q) => s + q.kcal, 0), h2: K.reduce((s, q) => s + ((q.hi - q.lo) / 2) ** 2, 0), p: L.reduce((s, q) => s + (q.p || 0), 0), alc: L.reduce((s, q) => s + q.alc, 0) };
  }
  const dias = (R, a, b) => { const r = []; for (let d = a; d <= b; d = mais(d, 1)) r.push(dia(R, d)); return r; };
  /** Média dos dias completos. A faixa junta o erro de cada prato, que se cancela em parte, com 10% que não se cancelam. */
  function media(DD) {
    const C = DD.filter(q => q.cheio), n = C.length; if (!n) return { n: 0, com: DD.filter(q => q.n).length };
    const m = C.reduce((s, q) => s + q.kcal, 0) / n, e = AE(C.reduce((s, q) => s + q.h2, 0) / n / n + (.1 * m) ** 2), c = v => Math.round(v / 50) * 50;
    return { n, m, lo: c(m - e), hi: c(m + e), p: C.reduce((s, q) => s + q.p, 0) / n, com: DD.filter(q => q.n).length };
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
  function olha(W, P, R, d, tipo = () => 'comum') {
    const F = fase(P, d); if (!F || F.futura) return { e: 'antes', F }; const ag = P.filter(q => q.tipo === 'agua' && q.ini <= d && q.ini >= F.ini), u = ag[ag.length - 1], ini = [mais(F.ini, AGUA), mais(d, -42), ...(u ? [mais(u.fim || u.ini, AGUA)] : [])].sort().pop(), n = dif(ini, d) + 1;
    if (u && (!u.fim || u.fim >= d)) return { e: 'agua', F, u }; if (n < MIN) return { e: 'cedo', F, falta: MIN - n, abre: mais(ini, MIN - 1 + 7) };
    const L = W.filter(q => q.d >= ini && q.d <= d).map(q => ({ x: dif(ini, q.d), kg: q.kg })); let bur = L.length ? Math.max(L[0].x, n - 1 - L[L.length - 1].x) : n; L.forEach((q, i) => { if (i) bur = Math.max(bur, q.x - L[i - 1].x - 1); });
    if (L.length < 8 || L.length / n * 7 < 4 || bur > 5) return { e: 'sem', F, n: L.length, bur }; const r = reta(L); if (r.sd > .9) return { e: 'sem', F, n: L.length, ruido: 1 };
    const k = dif(F.ini, ini), P0 = r.my, esp = (esperado(P0, F.def || 450, k + n - 1) - esperado(P0, F.def || 450, k)) / (n - 1) * 7, rap = r.sem < -.01 * P0 && r.sem + r.ep < -.0075 * P0, len = r.sem - r.ep > .5 * esp, DD = dias(R, ini, d), m = media(DD), ch = DD.filter(q => q.cheio), alem = ch.length ? ch.reduce((s, q) => { const a = alvo(F, tipo(q.d)); return s + q.kcal - (a.lo + a.hi) / 2; }, 0) / ch.length : null;
    return { e: rap ? 'rapido' : len ? 'lento' : 'bem', F, r, esp, ini, n, m, alem: ch.length >= n * .5 ? alem : null };
  }
  /** O caminho até o VO2: ele é dividido pelo peso, então dá para separar o que vem de emagrecer e o que vem de treinar. */
  function caminho(v0, kgv, kg, meta, alvo) { if (!v0 || !kg || !meta) return null; const v = v0 * (kgv || kg) / kg, so = v * kg / meta, a = Math.min(kg, alvo || so), vp = v * kg / a; return { v, kg, meta, alvo: a, so, peso: Math.max(0, vp - v), treino: Math.max(0, meta - vp), pct: Math.max(0, (meta / vp - 1) * 100), falta: Math.max(0, meta - v) }; }
  /** Semanas até um peso, no déficit do plano. */
  const semanas = (P0, alvo, def) => { let P = P0, n = 0; while (P > alvo && n < 1500) { P += (-def - 24 * (P - P0)) / 8700; n++; } return n < 1500 ? n / 7 : null; };
  const primeira = F => { const d = mais(F.ini, AGUA + MIN - 1), s = segunda(d); return s === d ? d : mais(s, 7); };
  const serial = d => Math.round((Date.parse(d + 'T00:00:00Z')) / D) + 25569;
  const segunda = d => mais(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
  /** O veredito da semana, feito na segunda. Só muda o plano com duas revisões seguidas iguais. */
  function veredito(W, P, R, hoje, tipo) {
    const d = segunda(hoje), prox = mais(d, 7), F = fase(P, hoje); if (!F) return { e: 'nada' }; if (F.futura) return { e: 'antes', F, prox };
    const a = olha(W, P, R, d, tipo), b = olha(W, P, R, mais(d, -7), tipo), base = a.e === 'antes' ? olha(W, P, R, hoje, tipo) : a, o = { ...base, prox }; if (base.e === 'lento' && b.e !== 'lento') return { ...o, e: 'olho' }; if (base.e === 'rapido' && b.e !== 'rapido') return { ...o, e: 'bem' };
    if (base.e === 'lento') { if (base.alem == null || base.alem > 150) return { ...o, e: 'naotestado' }; const falta = Math.max(0, (base.r.sem - base.esp) / 7 * 8700), c = Math.round(Math.min(200, Math.max(100, falta / 2)) / 50) * 50; return { ...o, e: F.piso && F.lo - c < F.piso ? 'piso' : 'ajustar', corte: c }; } return o;
  }
  // ---- Composição: gordura e massa magra, e a projeção com o erro medido no próprio passado
  const FB = 10.4, EPS = 22, RITMO = .7; // Forbes 2000; Hall e outros 2011; RITMO: quanto de um ritmo de perda durou nas semanas seguintes, no histórico
  const fm = (g, p) => p == null ? FB / (FB + g) : p, rho = p => 9440 * (1 - p) + 1816 * p;
  /** Peso e gordura dia a dia, num déficit em kcal (def > 0 emagrece). p é a parte da perda que é massa magra. */
  function corre(P0, G0, def, n, p) { let P = P0, g = G0; const o = [{ kg: P, g, m: P - g }]; for (let i = 0; i < n; i++) { const q = fm(g, p), d = (-def - EPS * (P - P0)) / rho(q); P += d; g += (1 - q) * d; o.push({ kg: P, g, m: P - g }); } return o; }
  const medw = (W, a, b, k) => { const L = W.filter(q => q.d >= a && q.d <= b && q[k] != null).map(q => q[k]), n = L.length, m = n ? L.reduce((s, v) => s + v, 0) / n : null; return { n, m, v: n > 1 ? L.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1) / n * 1.5 : 0 }; };
  const q80 = a => { const s = a.map(Math.abs).sort((x, y) => x - y), i = .8 * (s.length - 1), k = Math.floor(i); return s[k] + (i - k) * ((s[k + 1] ?? s[k]) - s[k]); };
  const reta0 = A => { const n = A.length, mx = A.reduce((s, q) => s + q.x, 0) / n, my = A.reduce((s, q) => s + q.kg, 0) / n, b = A.reduce((s, q) => s + (q.x - mx) * (q.kg - my), 0) / A.reduce((s, q) => s + (q.x - mx) ** 2, 0); return { a: my - b * mx, b }; };
  /** Volta ao passado toda semana, projeta 4, 8 e 12 semanas e mede quanto errou: 8 em cada 10 vezes o erro foi menor que isto. */
  function erros(W) {
    const C = W.filter(q => q.g != null), E = { 28: [], 56: [], 84: [] }, pad = { 28: { kg: 1.5, g: 1, m: 1, pc: .9 }, 56: { kg: 2.5, g: 1.6, m: 1.5, pc: 1.3 }, 84: { kg: 3, g: 2, m: 1.8, pc: 1.6 } }; if (!C.length) return { ...pad, n: 0 };
    for (let d = mais(C[0].d, 28); d <= mais(C[C.length - 1].d, -28); d = mais(d, 7)) {
      const J = C.filter(q => q.d > mais(d, -35) && q.d <= d); if (J.length < 8 || dif(J[0].d, J[J.length - 1].d) < 21) continue; const R = reta0(J.map(q => ({ x: dif(d, q.d), kg: q.kg }))), P0 = R.a, G0 = P0 * J.reduce((s, q) => s + q.g / q.kg, 0) / J.length, c = corre(P0, G0, -R.b * RITMO * rho(fm(G0)), 84);
      for (const h of [28, 56, 84]) { const a = mais(d, h - 5), b = mais(d, h + 5), k = medw(C, a, b, 'kg'); if (k.n < 2) continue; const g = medw(C, a, b, 'g').m; E[h].push({ kg: c[h].kg - k.m, g: c[h].g - g, m: c[h].m - (k.m - g), pc: 100 * (c[h].g / c[h].kg - g / k.m) }); }
    }
    const o = { n: E[84].length }; for (const h of [28, 56, 84]) o[h] = E[h].length < 6 ? { ...pad[h] } : { kg: q80(E[h].map(q => q.kg)), g: q80(E[h].map(q => q.g)), m: q80(E[h].map(q => q.m)), pc: q80(E[h].map(q => q.pc)) }; for (const k of ['kg', 'g', 'm', 'pc']) { o[56][k] = Math.max(o[56][k], o[28][k]); o[84][k] = Math.max(o[84][k], o[56][k]); } return o;
  }
  const erroEm = (E, n, k) => { if (n >= 84) return E[84][k] * Math.sqrt(n / 84); const P = [[0, .5 * E[28][k]], [28, E[28][k]], [56, E[56][k]], [84, E[84][k]]], i = P.findIndex(q => q[0] > n), a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); };
  /** Ganho esperado do VO2 em litros, treinando 3 ou mais vezes por semana em déficit: +4% em 12 semanas e +6% em 24. */
  const ganho = (n, dose) => +dose * (.04 * Math.min(1, n / 84) + .02 * Math.max(0, Math.min(1, (n - 84) / 84)));
  /** A única projeção do site: treino e comida na mesma conta, a partir de hoje.
      o.dose: 0 a 1, treinos de fôlego planejados por semana contra três. o.mais: kcal por dia que a semana mudou contra o calendário, que já está no déficit do plano.
      o.feito: o mesmo contra o que foi treinado nas últimas 4 semanas. o.treino: quanto do déficit vem de treinar mais que antes do plano.
      Com 4 semanas de plano, o ritmo é o que a balança mostra; antes, o déficit do plano. Nos dois casos, só 70% dele. */
  function projeta(W, F, hoje, v, kgv, o = {}) {
    if (typeof o === 'boolean') o = { dose: o ? 1 : 0 }; const dose = o.dose || 0, C = W.filter(q => q.g != null), u = W[W.length - 1]; if (!F || !u || C.length < 5) return null; const K = W.filter(q => q.d > mais(u.d, -7)), P0 = o.P0 || K.reduce((s, q) => s + q.kg, 0) / K.length, U = C.slice(-7), G0 = P0 * U.reduce((s, q) => s + q.g / q.kg, 0) / U.length;
    const ini = F.ini > hoje ? F.ini : hoje, J = W.filter(q => q.d >= mais(F.ini, AGUA) && q.d > mais(hoje, -42)), med = J.length >= 8 && dif(J[0].d, J[J.length - 1].d) >= 21, base = med ? -reta0(J.map(q => ({ x: dif(J[0].d, q.d), kg: q.kg }))).b * rho(fm(G0)) + (o.feito || 0) : (F.def || 400) + (o.mais || 0), tr = o.treino || 0, E = o.E || erros(W), ab = v && kgv ? v * kgv : null, N = 365;
    const roda = (def, dz) => { const S = corre(P0, G0, def, N), vo = n => ab * (1 + ganho(n, dz)) / S[n].kg, acha = f => { for (let n = 0; n <= N; n++) if (f(n)) return n; return null; }; return { S, vo, chega: F.vo2 && ab ? acha(n => vo(n) >= F.vo2) : null, chegaKg: F.kg ? acha(n => S[n].kg <= F.kg) : null }; }, R = roda(base * RITMO, dose), def = base * RITMO;
    const em = n => { n = Math.min(n, N); const s = R.S[n], e = k => erroEm(E, n, k), q = { n, d: mais(ini, n), kg: s.kg, g: s.g, m: s.m, pc: 100 * s.g / s.kg, ekg: e('kg'), eg: e('g'), em: e('m'), epc: e('pc') }; if (ab) { q.vo2 = R.vo(n); q.evo2 = Math.sqrt((q.vo2 * q.ekg / s.kg) ** 2 + (q.vo2 * .04 * Math.min(1, n / 84)) ** 2 + 1); } return q; };
    return { ini, P0, G0, M0: P0 - G0, med, def, em, E, chega: R.chega, chegaKg: R.chegaKg, comida: roda(Math.max(0, base - tr) * RITMO, 0).chega, treino: roda(tr * RITMO, dose).chega };
  }
  /** O que mudou entre as duas pontas de um período: médias de 2 a 4 semanas, para o dia a dia não mandar. kf é quanto a fórmula da balança dá de massa magra por kg, com a mesma impedância. */
  function compara(W, a, b, kf = .345) {
    const V = W.filter(q => q.g != null).map(q => ({ ...q, m: q.kg - q.g })), pt = (x, s) => { for (const w of [13, 20, 27]) { const i = s > 0 ? x : mais(x, -w), f = s > 0 ? mais(x, w) : x; if (medw(V, i, f, 'kg').n >= 5) return { kg: medw(V, i, f, 'kg'), g: medw(V, i, f, 'g'), m: medw(V, i, f, 'm') }; } return null; }, A = pt(a, 1), B = pt(b, -1); if (!A || !B) return null;
    const P = B.kg.m - A.kg.m, g = B.g.m - A.g.m, m = B.m.m - A.m.m, e = k => 1.96 * Math.sqrt(A[k].v + B[k].v); return { a, b, P, g, m, ep: e('kg'), eg: e('g'), em: e('m'), fr: m / P, fora: m - kf * P, pa: 100 * A.g.m / A.kg.m, pb: 100 * B.g.m / B.kg.m, n: [A.kg.n, B.kg.n] };
  }
  /** Gordura ou massa magra? Calado até 6 semanas; gordura firme com 10; massa magra só como alerta, com 12 semanas e 3 kg. */
  function composicao(W, F, hoje, kf) {
    if (!F) return null; const n = dif(F.ini, hoje), abre = mais(F.ini, 42); if (n < 42) return { e: 'cedo', abre }; const c = compara(W, mais(F.ini, AGUA), hoje, kf); if (!c) return { e: 'sem', abre };
    if (c.P > -1.5) return { e: 'pouco', c }; if (n >= 84 && c.P <= -3 && c.fr > .5 && c.fora + .8 * c.em < 0) return { e: 'magra', c }; if (c.g < -.7 && c.g + c.eg < 0) return { e: n >= 70 ? 'gordura' : 'parece', c }; return { e: 'misto', c };
  }
  /** Uma ação por vez, da mais urgente para a menos. D = dias do relógio [data, fc, hrv, sono]; A = treinos. */
  function acao(D, A, R, F, hoje, ver) {
    const ult = (k, a, b) => D.filter(q => q[0] > mais(hoje, -b) && q[0] <= mais(hoje, -a) && q[k] != null).map(q => q[k]), md = L => L.length ? L.reduce((s, v) => s + v, 0) / L.length : null, fc5 = ult(1, 0, 5), fcb = ult(1, 5, 47), son = ult(3, 0, 7), tr = A.filter(q => q.inicio.slice(0, 10) > mais(hoje, -28) && q.inicio.slice(0, 10) <= hoje), m = media(dias(R, mais(hoje, -13), hoje));
    const o = { forca: tr.filter(q => q.tipo === 'forca').length, treinos: tr.length, fc: md(fc5), fcb: md(fcb), sono: son.length >= 4 ? md(son) : null, hrv: md(ult(2, 0, 7)), hrvb: md(ult(2, 7, 67)), prot: m.n >= 4 ? m.p : null, tem: D.length > 0 };
    o.e = ver && ver.e === 'rapido' ? 'coma' : fc5.length >= 4 && fcb.length >= 14 && o.fc - o.fcb >= 7 ? 'fc' : o.tem && o.forca < 4 ? 'forca' : o.sono != null && o.sono < 6.75 ? 'sono' : o.prot != null && F && F.p && o.prot < .93 * F.p ? 'prot' : 'segue'; return o;
  }
  /** Dia completo dentro da meta, com folga de 150 kcal para cada lado. */
  const naMeta = (q, A) => q.cheio && q.kcal >= A.lo - 150 && q.kcal <= A.hi + 150;
  const linha = (o, id) => COL.map(k => k === 'id' ? id : o[k] == null ? '' : o[k]);
  return { REF, NR, TABS, COL, doDia, opcoes, compras, dow, num, data, hora, iso, mais, dif, t0, le, fase, lugar, servem, prato, ideias, alvo, saldo, naMeta, proxima, dia, dias, media, esperado, reta, olha, veredito, segunda, primeira, caminho, corre, erros, projeta, compara, composicao, acao, semanas, serial, linha, sem };
})();
if (typeof module !== 'undefined') module.exports = Nut;
