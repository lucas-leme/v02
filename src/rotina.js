// ---- A rotina: o que comer agora, a semana e as compras. Os pratos vêm da planilha do Drive; quem registra é o Claude ou o botão Comi
let trD = null, trR = 'almoco', inD = null, inA = 'forca', erroC = { k: '' };
const kcalx = v => br(v, 0) + ' kcal', fxk = (a, b) => `${br(a, 0)} a ${br(b, 0)} kcal`, dma = d => dext(Nut.t0(d)), dsem = d => DS[new Date(d + 'T12:00:00').getDay()], mai1 = t => t[0].toUpperCase() + t.slice(1), min1 = t => t[0].toLowerCase() + t.slice(1);
/** A projeção única. A margem de erro vem do passado dele e só é refeita quando entra pesagem nova. */
function projetaC(W, F, hoje, v, kgv, P0) {
  const u = W[W.length - 1], k = u ? W.length + u.d + u.kg : ''; if (erroC.k !== k) erroC = { k, E: u ? Nut.erros(W) : null }; const e = P0 ? energia(P0) : null, m = t => { const a = Nut.alvo(F, t); return (a.lo + a.hi) / 2; }; let come = 0; // no pedal longo a comida sobe junto, até cobrir o que ele gasta
  if (e && F) { const x = m('longo') - m('comum'), c = (L, K) => L.reduce((s, l, i) => s + (l ? Math.min(x, K[i]) : 0), 0); come = (c(e.lg, e.kd) - c(e.lgc, e.kdc)) / 7; }
  const p = Nut.projeta(W, F, hoje, v, kgv, { P0, E: erroC.E, ...(e ? { dose: e.dose, treino: e.treino, feito: e.feito - come, mais: e.mais - come } : {}) }); if (p) p.en = e; return p;
}
/** Onde a semana leva: a data do VO2 e o peso nela. É a única meta de peso do site. */
const META = {}; function rumo(X) { const p = X && X.pj, n = p ? p.chega == null ? 84 : p.chega : null; META.p = p; META.n = n; META.o = p ? p.em(n) : null; META.chega = p && p.chega != null; META.vo2 = X && X.F && X.F.vo2; return META; }
const fraseR = (X, antes = '') => { const m = rumo(X), a = br(m.vo2, m.vo2 % 1 ? 1 : 0), A = `VO2\u00a0${a}`; return !m.p ? 'Falta uma pesagem para projetar.' : !m.o.vo2 ? 'Falta uma leitura de VO2 no relógio.' : m.n === 0 && m.chega ? `${antes}${A} já ao alcance.` : m.chega ? `${antes}${A} perto de ${dma(m.o.d)}.` : `${antes}${A} não chega em um ano.`; };
/** Junta a planilha lida com os toques que ainda não chegaram lá. */
function dadosC() {
  const T = demo ? demo.nut : db.nut; if (!T) return null; const t = Nut.le(T), fila = ((demo ? demo.nutq : db.nutq) || []).filter(r => !t.ref.some(q => q.id === r[r.length - 1]));
  if (fila.length) t.ref = Nut.le({ [Nut.TABS.ref]: [...(T[Nut.TABS.ref] || [Nut.COL]), ...fila.map(r => { const h = (T[Nut.TABS.ref] || [Nut.COL])[0].map(Nut.sem); return h.map(k => r[Nut.COL.indexOf(k)]); })] }).ref;
  const n = new Date(), hoje = Nut.iso(n), h = n.getHours() + n.getMinutes() / 60, L = linha(), F = Nut.fase(t.plano, hoje), IT = demo ? demo.items : db.items, PT = new Map(IT.filter(e => e.kg).map(e => [e.ts, e])), W = Core.mornings(IT).map(q => { const e = PT.get(q.ts), c = e && Core.compose(e, profAt(e)); return { d: Nut.iso(new Date(q.ts)), kg: q.kg, g: c && c.fatKg != null ? c.fatKg : null }; }), V = L.by.vo2 ? L.by.vo2.tudo : [], v = V[V.length - 1], K = L.by.kg ? L.by.kg.tudo : [], k = K[K.length - 1], kv = v && K.length ? K.reduce((a, q) => Math.abs(q.t - v.t) < Math.abs(a.t - v.t) ? q : a) : null;
  const M = d => { const r = minutos()[new Date(d + 'T12:00:00').getDay()], g = Garmin.data(), f = g ? fez(g, Nut.t0(d)) : [], z = (i => Math.max(r[i] || 0, f[i] || 0)); return z(AK.indexOf('z2')) + z(AK.indexOf('subida')) >= 90; };
  const g = Garmin.data(), pl = g && g.plano, forte = d => { if (M(d)) return false; if (g && g.atividades.some(a => a.inicio.slice(0, 10) === d && (a.sub != null || a.tipo === 'hiit'))) return true; if (!pl || !pl.semanas) return false; const w = Math.floor(Nut.dif(pl.ini, d) / 7), dw = new Date(d + 'T12:00:00').getDay(); return w >= 0 && (pl.semanas[Math.min(w, pl.semanas.length - 1)] || []).some(q => q[0] === dw && (q[3] === 'tiros' || q[1] === 'subida')); };
  const tipo = d => M(d) ? 'longo' : forte(d) ? 'forte' : 'comum', ver = Nut.veredito(W, t.plano, t.ref, hoje, tipo), D = g ? g.dias.map(q => q.slice(0, 4)) : [], A = g ? g.atividades : [], ac = Nut.acao(D, A, t.ref, F, hoje, ver), hp = (demo ? demo.profile : db.profile || {}).h, kf = hp ? 1 - (2.657e4 / hp / hp - .138) : .345;
  const passado = t.plano.filter(q => q.tipo === 'passado' && q.fim).map(q => { const c = Nut.compara(W, q.ini, q.fim, kf), i = D.length ? D[0][0] : null; if (c && i && Nut.dif(i, q.fim) > .5 * Nut.dif(q.ini, q.fim)) c.forca = A.filter(a => a.tipo === 'forca' && a.inicio.slice(0, 10) >= q.ini && a.inicio.slice(0, 10) <= q.fim).length; return c; }).filter(Boolean);
  return { ...t, hoje, h, L, F, W, tipo, R: t.ref, C: t.card, ver, ac, passado, comp: Nut.composicao(W, F, hoje, kf), pj: projetaC(W, F, hoje, v && v.v, kv && kv.m, k && k.m), px: Nut.proxima(t.ref, hoje, h), v };
}
function comi(p, r, d) {
  const n = new Date(), id = 's' + n.getTime().toString(36) + Math.random().toString(36).slice(2, 5), e = (p.err || 20) / 100, row = Nut.linha({ data: Nut.serial(d), hora: Nut.iso(n) === d ? `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` : '', refeicao: r, descricao: p.n + (p.com ? ', com ' + p.com : ''), entrada: 'cardapio', kcal: p.kcal, kcal_min: Math.round(p.kcal * (1 - e)), kcal_max: Math.round(p.kcal * (1 + e)), prot_g: p.p, carb_g: p.c, gord_g: p.g, fibra_g: p.f, lugar: p.pe != null ? 'restaurante' : r === 'almoco' ? Nut.lugar(d) : '', fonte: 'site, cardápio ' + p.id, registrado_em: Core.isoLocal(n.getTime()).slice(0, 16) }, id);
  const o = demo || db; (o.nutq = o.nutq || []).push(row); if (!demo) { save(); Drive.login(); } render();
}
function desfaz(id) { const o = demo || db; o.nutq = (o.nutq || []).filter(r => r[r.length - 1] !== id); if (!demo) save(); render(); }
const naFila = id => ((demo ? demo.nutq : db.nutq) || []).some(r => r[r.length - 1] === id);
const rk = (v, q) => { const u = q.hi - q.lo > .5 * q.kcal ? 50 : 10; return Math.round(v / u) * u; }, macC = q => [['p', 'prot'], ['c', 'carb'], ['g', 'gord']].filter(([k]) => q[k] != null).map(([k, t]) => `${br(q[k], 0)}\u00a0g\u00a0${t}`).join(', ');
function regC(q) { const b = he('div', 'rg2'), a = he('span', 'a'), v = he('span', 'v', q.kcal == null ? 'sem conta' : q.hi - q.lo > .25 * q.kcal ? `${br(rk(q.lo, q), 0)} a ${br(rk(q.hi, q), 0)}` : br(rk(q.kcal, q), 0)); a.append(he('span', 'n', q.tx || Nut.NR[q.r]), he('span', 's', [Nut.NR[q.r], q.h].filter(Boolean).join(', '))); const m = macC(q); if (m) a.append(he('span', 's', m)); if (q.kcal != null) v.append(he('small', '', 'kcal')); b.append(a, v); if (naFila(q.id) && !(Drive.live() && !demo)) { const u = he('button', 'txt', 'Desfazer'); u.type = 'button'; u.onclick = () => desfaz(q.id); b.append(u); } return b; }
const TIPO = { comum: 'dia comum', forte: 'treino forte', longo: 'pedal longo' }, MAC = { p: 'Proteína', c: 'Carboidrato', g: 'Gordura' }, refs = L => lista(L.map(k => ({ cafe: 'o café da manhã', almoco: 'o almoço', jantar: 'o jantar' }[k])));
/** A frase do dia. Estimativa aparece como "cerca de"; refeição que não foi contada não vira comida que falta. */
function fraseC(S, h) {
  const m = fxk(S.A.lo, S.A.hi), ja = `cerca de ${kcalx(S.kcalRed)}`;
  if (S.est === 'nada') return [`Hoje você pode comer ${m}.`, h >= 11 ? 'Nada registrado ainda. Conte no chat o que já comeu, e o Claude calcula o resto.' : 'Nada registrado ainda.'];
  if (S.est === 'lacuna') return [S.lac.length ? `Falta contar ${refs(S.lac)}.` : 'Há refeição sem calorias.', `O registrado soma ${ja}. ${S.lac.length ? `Se você pulou, ainda ${S.cabe ? `cabem cerca de ${kcalx(S.cabe)}` : 'assim chegou à meta'}.` : 'Diga a porção no chat para fechar a conta.'}`];
  if (S.est === 'passou') return [`Passou cerca de ${kcalx(S.passou)} da meta.`, `Você comeu ${ja}, e a meta ia até ${br(S.A.hi, 0)}. Não precisa compensar amanhã.`];
  if (S.est === 'bateu') return ['Você chegou à meta de hoje.', `Você comeu ${ja}. A meta é ${m}.`];
  return [`Faltam cerca de ${kcalx(S.cabe)} hoje.`, `Você comeu ${ja}, com margem de ${br(Math.max(50, S.eRed), 0)}. A meta é ${m}.`];
}
/** Barra de um número do dia: cheio é o que foi comido, a parte clara é a margem de erro, a faixa marcada é a meta. */
function barC(v, e, lo, hi, cl) { const d = he('div', 'bq' + (cl ? ' ' + cl : '')), T = Math.max(hi * 1.06, v + e), pc = x => `${Math.max(0, Math.min(100, x / T * 100)).toFixed(1)}%`, f = (c, a, b) => { const i = he('i', c); i.style.left = pc(a); i.style.width = pc(b - a); d.append(i); }; if (e) f('er', Math.max(0, v - e), v + e); f('ch', 0, Math.max(0, v - e)); f('mt', lo, hi); d.setAttribute('aria-hidden', 'true'); return d; }
/** O dia: quanto comer, quanto já foi e os macros. */
function diaCx(el, X) {
  const A = Nut.alvo(X.F, X.tipo(X.hoje)); if (!A) return null; const S = Nut.saldo(X.R, X.hoje, X.h, A), t = fraseC(S, X.h), cb = he('div', 'cab diac'), s = he('section', 'mcs'); cb.append(he('p', 'vd1', t[0]), p1(t[1])); cb.append(barC(S.kcal, S.e, A.lo, A.hi, 'gr2')); el.append(cb);
  S.M.forEach(m => { if (!m.lo) return; const d = he('div', 'mc'), v = Math.round(m.v / 5) * 5; d.append(he('span', 's', MAC[m.k]), he('b', '', `${br(v, 0)}${m.falta && v ? '+' : ''} g`), barC(m.v, 0, m.lo, m.hi), he('span', 's', `de ${br(m.lo, 0)} a ${br(m.hi, 0)}`)); s.append(d); }); el.append(s);
  if (X.h >= 18) { const d = Nut.mais(X.hoje, 1), B = Nut.alvo(Nut.fase(X.plano, d), X.tipo(d)); el.append(p1(`Amanhã é ${TIPO[B.tipo]}: ${fxk(B.lo, B.hi)}.`, 'mut')); } return S;
}
// ---- Hoje e Semana
const trocasC = () => { const o = demo || db; return o.troca || (o.troca = {}); };
/** Guarda a troca de um dia e joga fora as antigas. */
function trocaC(d, r, id) { const T = trocasC(), lim = Nut.mais(Nut.iso(new Date()), -8); for (const k in T) if (k.slice(0, 10) < lim) delete T[k]; if (id) T[d + '|' + r] = id; else delete T[d + '|' + r]; if (!demo) save(); render(); }
const pratoDe = (X, d, r) => Nut.doDia({ rot: X.rot, card: X.C }, d, r, trocasC()), nomeP = q => q ? q.n : 'Livre', qtd = i => `${br(i.q, i.q % 1 ? 1 : 0)}${i.u ? ' ' + i.u + (i.q > 1 && !/^(g|ml)$/.test(i.u) ? 's' : '') : ''}`.replace('colhers', 'colheres'), nomeI = i => i.u === 'marmita' ? i.n : min1(i.n) + (!i.u && i.q > 1 ? 's' : '');
const subP = (q, d, hoje) => q.pe != null ? `${q.pe} min a pé${q.tro ? ', ' + min1(q.tro) : ''}` : q.ves ? d > hoje ? 'deixe pronto na véspera' : 'pronto desde ontem' : q.min ? `${q.min} minutos` : q.min === 0 ? 'sem preparo' : q.com && q.gr === 'Marmita' ? 'com ' + q.com : '';
const bt1 = (t, c, f) => { const b = he('button', c, t); b.type = 'button'; b.onclick = f; return b; };
function ingC(q) { const u = he('ul', 'ing'); q.ing.filter(i => i.u !== 'marmita').forEach(i => { const l = he('li'); l.append(he('b', '', qtd(i)), he('span', '', nomeI(i) + (i.x ? ' ' + i.x : ''))); u.append(l); }); return u; }
/** Os pratos que cabem numa refeição: o do plano, as outras opções e livre. */
function pratosT(X, d, r) { const T = { rot: X.rot, card: X.C }, q = Nut.doDia(T, d, r, {}); return [q, ...Nut.opcoes(T, d, r, q && q.id), ...(q ? [null] : [])]; }
const poeT = (L, d, r, q) => trocaC(d, r, q === L[0] ? null : q ? q.id : 'livre');
/** O miolo de uma refeição: o que tem, o que fazer e os botões. Trocar passa para o prato seguinte, sem abrir nada. */
function corpoR(X, d, r, q) {
  const w = he('div', 'mio');
  if (q) { if (q.pe != null) { const L = [...(q.tro ? [['Peça', min1(q.tro)]] : []), ...(q.pre ? [['Preço', q.pre]] : [])]; if (q.com) w.append(p1('Com ' + q.com + '.')); if (L.length) w.append(pares(L)); } else if (q.ves && d <= X.hoje) w.append(p1(q.nah || q.prep)); else if (q.ing.length) { w.append(ingC(q)); if (q.prep) w.append(p1(q.prep, 'mut')); } else if (q.com) w.append(p1(mai1(q.com), 'mut')); } else w.append(p1('Coma o que quiser e conte no chat. O Claude faz a conta.', 'mut'));
  const b = he('div', 'bt'), L = pratosT(X, d, r), i = L.findIndex(z => (z && z.id) === (q && q.id)); if (q && d <= X.hoje) b.append(bt1('Comi', 'pri', () => comi(q, r, d))); if (L.length > 1) b.append(bt1('Trocar', '', () => poeT(L, d, r, L[(i + 1) % L.length]))); if (b.childNodes.length) w.append(b);
  if (trocasC()[d + '|' + r]) { const z = he('div', 'rg2 vp'), a = he('span', 'a'); a.append(he('span', 's', `No plano: ${nomeP(L[0])}.`)); z.append(a, bt1('Voltar ao plano', 'txt', () => trocaC(d, r, null))); w.append(z); } return w;
}
/** Uma linha só de leitura, com um botão à direita quando há algo a fazer. */
function linL(n, s, bt) { const b = he('div', 'rg2'), a = he('span', 'a'); a.append(he('span', 'n', n)); if (s) a.append(he('span', 's', s)); b.append(a); if (bt) b.append(bt); return b; }
const linR = (X, d, r, q, bt) => linL(nomeP(q), [Nut.NR[r], q ? subP(q, d, X.hoje) : ''].filter(Boolean).join(', '), bt);
const treinoD = (d, f) => { const M = minutos()[Nut.dow(d)], L = AK.map((k, j) => [k, M[j], f ? f[j] : 0]).filter(q => q[1]); return { L, min: L.reduce((s, q) => s + q[1], 0), ok: L.length && L.every(q => q[2] >= q[1] / 2), tx: L.length ? mai1(lista(L.map(q => nomeAt(q[0], 1)))) : '' }; };
/** O que comer por causa do treino do dia. */
const extraT = (X, d) => { const t = X.tipo(d), q = X.C.find(z => z.r === { longo: 'pedal', forte: 'forte' }[t] && (t !== 'longo' || z.ing.length)); return !q ? '' : t === 'longo' ? `Leve ${lista(q.ing.map(i => `${qtd(i)} ${i.u ? 'de ' : ''}${nomeI(i)}`))}.` : `Coma antes: ${q.com}.`; };
const subT = (X, d, t) => [`${t.ok ? 'Treino feito' : 'Treino'}, ${hm(t.min)}`, t.ok ? '' : extraT(X, d)].filter(Boolean).join('. ');
function linT(X, d, f) { const t = treinoD(d, f); return t.L.length ? linL(t.tx, subT(X, d, t)) : null; }
const semanaDe = X => X.F && X.F.futura ? Nut.segunda(X.F.ini) : Nut.segunda(X.hoje), semCompras = X => X.F && X.F.futura ? Nut.segunda(X.F.ini) : [5, 6, 0].includes(Nut.dow(X.hoje)) ? Nut.mais(Nut.segunda(X.hoje), 7) : Nut.segunda(X.hoje);
function comprasC(X) { const w = semCompras(X), o = demo || db; if (!o.cmp || o.cmp.w !== w) o.cmp = { w, ok: {} }; const L = Nut.compras({ rot: X.rot, card: X.C }, w, trocasC(), d => X.tipo(d) === 'longo'); return { w, L, ok: o.cmp.ok, falta: L.filter(i => !o.cmp.ok[i.k]).length }; }
/** A lista: um toque risca o item, e ela recomeça a cada semana. */
function listaC(el, C) { let s = ''; C.L.forEach(i => { if (i.s !== s) { s = i.s; el.append(he('h3', '', s)); } const b = bt1('', 'chk', () => { if (C.ok[i.k]) delete C.ok[i.k]; else C.ok[i.k] = 1; if (!demo) save(); render(); }); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !!C.ok[i.k]); b.append(he('i'), he('span', '', i.n), he('b', '', i.u && i.u !== 'marmita' ? qtd(i) : br(Math.ceil(i.q), 0))); el.append(b); }); }
const semC = (el, X) => { const c = he('div', 'empty'); c.append(he('h1', '', db.on ? 'Sua rotina vem do Drive' : 'Entre para ver sua rotina'), p1(db.nuterr || 'Os pratos da semana ficam na planilha do seu Google Drive.'), bt1(db.on ? 'Atualizar' : 'Entrar com o Google', 'pri', () => Drive.login())); el.append(c); };
const bloco = (t, ...c) => { const s = he('section', 'bl'); s.append(he('h2', '', t), ...c); return s; };
/** À noite, o que deixar pronto para o café de amanhã. */
function avisoN(X) { const q = pratoDe(X, Nut.mais(X.hoje, 1), 'cafe'); return q && q.ves ? bloco('Hoje à noite, para amanhã', he('p', 'vd1', `${q.n}, ${q.min || 3} minutos.`), ingC(q), ...(q.prep ? [p1(q.prep, 'mut')] : [])) : null; }
/** Do fim de semana até a compra feita: só lembra. A lista fica em Semana. */
function avisoL(X) { if (!(X.F && X.F.futura) && ![5, 6, 0].includes(Nut.dow(X.hoje))) return null; const C = comprasC(X); return C.falta ? bloco('Compras', linL(C.falta === 1 ? 'Falta 1 item' : `Faltam ${C.falta} itens`, `Para a semana de ${dma(C.w)}. A lista está em Semana.`)) : null; }
function hojeP() {
  const el = $('h-corpo'), X = dadosC(); el.textContent = ''; if (!X || !X.C.length) return semC(el, X); const R0 = X.R.filter(q => q.d === X.hoje), g = Garmin.data(), cb = he('div', 'cab'), fut = X.F && X.F.futura, px = X.px, q = pratoDe(X, px.d, px.r), am = px.d !== X.hoje, noite = avisoN(X), por = (...L) => L.forEach(z => z && el.append(z)); el.append(cb);
  const mc = bloco('Calorias e macros de hoje'), temM = diaCx(mc, X); mc.classList.add('cmh');
  if (fut) { cb.append(he('h1', '', `O plano começa ${Nut.dif(X.hoje, X.F.ini) === 1 ? 'amanhã' : dsem(X.F.ini)}, ${dma(X.F.ini)}.`), p1('Até lá, compre o que falta. No domingo à noite, deixe o café de segunda pronto.')); por(temM && mc, avisoL(X), Nut.dif(X.hoje, X.F.ini) === 1 && noite); }
  else {
    cb.append(he('p', 'sobre', [`${am ? 'Amanhã, ' : ''}${am ? min1(Nut.NR[px.r]) : Nut.NR[px.r]}`, q ? q.pe != null ? `${q.pe} min a pé` : q.ves && !am ? 'já pronto' : q.min ? `${q.min} minutos` : '' : ''].filter(Boolean).join(', ')), he('h1', '', q ? `${q.n}.` : `${am ? 'Café' : { cafe: 'Café', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' }[px.r]} livre.`)); por(corpoR(X, px.d, px.r, q), temM && mc, X.h >= 17 && !am && noite);
    const i = am ? 9 : Nut.REF.indexOf(px.r), tem = r => R0.some(z => z.r === r || z.r === 'dia'), D = Nut.REF.filter((r, j) => j > i && !tem(r)), A = Nut.REF.filter((r, j) => j < i && !tem(r)), t = linT(X, X.hoje, g ? fez(g, Nut.t0(X.hoje)) : null), V = D.filter(r => !pratoDe(X, X.hoje, r));
    if (D.length || t) por(bloco(D.length ? 'Depois' : 'Treino', ...D.filter(r => V.length < 2 || !V.includes(r) || r === V[0]).map(r => V.length > 1 && r === V[0] ? linL('Livre', mai1(lista(V.map(z => min1(Nut.NR[z]))))) : linR(X, X.hoje, r, pratoDe(X, X.hoje, r))), ...(t ? [t] : []))); por(avisoL(X));
    if (A.length) por(bloco('Antes, sem registro', ...A.map(r => { const z = pratoDe(X, X.hoje, r); return linR(X, X.hoje, r, z, z && bt1('Comi', 'mini', () => comi(z, r, X.hoje))); })));
  }
  if (R0.length) por(bloco('O que você comeu hoje', ...R0.map(regC))); por(p1('Comeu outra coisa? Mande no chat uma frase ou uma foto.', 'mut nt'), bloco('Meta', linL(fraseR(X).replace(/\.$/, ''), 'Seguindo esta semana, com treino e comida'))); pe(el, X);
}
/** Rodapé: quando a planilha foi lida. */
function pe(el, X) { if (demo) return; const r = he('div', 'demo atu'), at = db.nut && db.nut.at, n = (db.nutq || []).length; r.append(he('span', '', n ? `${n} ${n === 1 ? 'registro espera' : 'registros esperam'} para ir ao Drive` : at ? `Lido ${Nut.iso(new Date(at)) === X.hoje ? '' : dshort(at) + ' '}às ${hh(at)}` : ''), bt1('Atualizar', '', () => Drive.login())); el.append(r); }
// ---- Semana
const DW = [1, 2, 3, 4, 5, 6, 0];
/** Atualiza só as frases da projeção, sem refazer a tela: é o que roda enquanto ele digita minutos. */
function vivo() { const X = dadosC(); if (X) $('s-corpo').querySelectorAll('.vivo').forEach(v => { v.textContent = fraseR(X, 'Seguindo tudo, '); }); }
/** Campo de escolha. O iPhone abre a lista dele; a página não muda. */
function escolha(t, L, v, f) { const l = he('label', '', t), s = he('select'); L.forEach(([k, n]) => { const o = he('option', '', n); o.value = k; s.append(o); }); s.value = v; s.onchange = () => f(s.value); l.append(s); return l; }
function semanaP() {
  const el = $('s-corpo'), X = dadosC(); if (document.activeElement && document.activeElement.matches && document.activeElement.matches('#s-corpo .edl input')) return vivo(); el.textContent = ''; if (!X || !X.C.length) return semC(el, X);
  const ini = semanaDe(X), D7 = DW.map((_, i) => Nut.mais(ini, i)), g = Garmin.data(), cb = he('div', 'cab'), por = (...L) => L.forEach(z => z && el.append(z)), LA = D7.filter(d => pratoDe(X, d, 'lanche')), um = LA.length > 1 && new Set(LA.map(d => pratoDe(X, d, 'lanche').id)).size === 1;
  cb.append(he('h1', '', 'A sua semana.'), he('p', 'vivo', fraseR(X, 'Seguindo tudo, '))); if (um) cb.append(p1(`O lanche é igual ${LA.length === 5 && LA[0] === D7[0] && LA[4] === D7[4] ? 'de segunda a sexta' : LA.length === 7 ? 'todo dia' : lista(LA.map(d => dia7(Nut.t0(d))))}: ${min1(nomeP(pratoDe(X, LA[0], 'lanche')))}.`)); el.append(cb);
  D7.forEach(d => { const s = he('section', 'di'), h = he('h2', '', mai1(dsem(d))), hj = d === X.hoje, t = treinoD(d, g && d <= X.hoje ? fez(g, Nut.t0(d)) : null), ln = (a, b, c) => { const p = he('p'); p.append(he('span', '', a), he('b', c || '', b)); s.append(p); }; h.append(he('small', hj ? 'hj' : '', (hj ? 'hoje, ' : '') + (Nut.lugar(d) === 'casa' ? 'em casa' : 'no escritório'))); s.append(h);
    [['cafe', 'Café'], ['almoco', 'Almoço'], ...(um ? [] : [['lanche', 'Lanche']]), ['jantar', 'Jantar']].forEach(([r, n]) => { const q = pratoDe(X, d, r); ln(n, nomeP(q), q ? '' : 'mut'); }); if (t.L.length) ln('Treino', `${t.tx}, ${hm(t.min)}${t.ok ? ', feito' : ''}`); el.append(s); });
  // trocar um prato de qualquer dia que ainda não passou
  const DT = D7.filter(d => d >= X.hoje), LT = DT.length ? (DT.includes(trD) || (trD = DT[0]), pratosT(X, trD, trR)) : []; if (LT.length) { const q = pratoDe(X, trD, trR), w = he('div', 'duo'); w.append(escolha('Dia', DT.map(d => [d, d === X.hoje ? 'Hoje' : mai1(dsem(d))]), trD, v => { trD = v; render(); }), escolha('Refeição', Nut.REF.map(r => [r, Nut.NR[r]]), trR, v => { trR = v; render(); })); por(bloco('Trocar um prato', w, escolha('Prato', LT.map((z, i) => [z ? z.id : 'livre', (z ? z.n : 'Livre') + (i ? '' : ', no plano')]), q ? q.id : 'livre', v => poeT(LT, trD, trR, LT.find(z => (z ? z.id : 'livre') === v))), p1('Vale só nesse dia.', 'mut'))); }
  if (g) por(treinoEd(el)); const C = comprasC(X), cp = bloco('Compras da semana', p1(C.falta ? C.falta === 1 ? 'Falta 1 item.' : `Faltam ${C.falta} itens.` : 'Tudo comprado.', 'vd1'), p1(`Para a semana de ${dma(C.w)}.`, 'mut')); listaC(cp, C); por(cp);
  const RC = X.C.filter(q => q.r === 'cafe' && q.prep), G = X.C.filter(q => q.pe != null).sort((a, b) => (a.gr === 'Com colegas') - (b.gr === 'Com colegas') || a.pe - b.pe);
  if (RC.length) por(bloco('Receitas do café', ...RC.map(q => { const r = he('div', 'rec'); r.append(he('h3', '', q.n), p1([q.ves ? `${q.min} minutos na véspera` : q.min ? `${q.min} minutos` : 'Sem preparo', `cerca de ${kcalx(q.kcal)}`, `${br(q.p, 0)} g de proteína`].join(', '), 'mut'), ingC(q), p1(q.prep + (q.nah ? ' De manhã: ' + min1(q.nah) : ''), 'mut')); return r; })));
  if (G.length) { const s = bloco('Onde comer perto do escritório'); let k = ''; G.forEach(q => { if (q.gr === 'Com colegas' && k !== q.gr) s.append(he('h3', '', q.gr)); k = q.gr; const b = linL(q.n, [`${q.pe} min a pé`, `cerca de ${kcalx(q.kcal)}`, `${br(q.p, 0)} g de proteína`].join(', ')); b.firstChild.append(he('span', 's', [q.tro, q.pre].filter(Boolean).join('. '))); s.append(b); }); s.append(p1('Calorias dos restaurantes são estimativas, com margem de 30%.', 'mut')); por(s); }
  pe(el, X);
}
/** Os treinos da semana, com − e + em cada um, e a linha de incluir. */
function treinoEd(el) {
  const M = minutos(), g = Garmin.data(), s = bloco('Mudar o treino'), muda = q => { envia(); render(); const b = q && (el.querySelector(`[data-q="${q}"]`) || el.querySelector(`[data-q="${q.replace(/a$/, 'b')}"]`)); if (b) b.focus({ preventScroll: true }); };
  DW.forEach(d => AK.forEach((k, j) => { if (M[d][j]) s.append(linhaEd(d, j, M[d][j], muda, s)); })); if (!DW.some(d => M[d].some(Boolean))) s.append(p1('Sem treino marcado.', 'mut')); if (inD == null) inD = DW.find(d => !M[d].some(Boolean)) ?? 1;
  const w = he('div', 'duo'); w.append(escolha('Dia', DW.map(d => [d, mai1(DS[d])]), inD, v => { inD = +v; }), escolha('Treino', AK.map(k => [k, nomeAt(k, 0)]), inA, v => { inA = v; })); const b = bt1('Incluir treino', 'larga', () => { const j = AK.indexOf(inA); grava(inD, j, Math.min(600, minutos()[inD][j] + costume(g, inA))); muda(); }); b.id = 'inclui';
  s.append(w, b, p1('Vale para toda semana.', 'mut')); if (g.plano && (demo ? demo.sem : db.sem)) s.append(bt1('Voltar ao calendário original', 'txt', () => { if (demo) demo.sem = null; else { db.sem = null; db.semx = Date.now(); save(); envia(); } render(); })); return s;
}
/** Exemplo inventado, para abrir o site sem login. */
function demoNut() {
  const hoje = Nut.iso(new Date()), ini = Nut.mais(Nut.segunda(hoje), -35), C = [['id', 'refeicao', 'onde', 'papel', 'nome', 'com', 'kcal', 'prot_g', 'fibra_g', 'erro_pct', 'ativo', 'grupo', 'minutos', 'vespera', 'ingredientes', 'preparo', 'na_hora', 'a_pe', 'troque'],
    ['d1', 'cafe', 'qualquer', 'principal', 'Omelete com pão', '2 ovos e 1 fruta', 420, 28, 5, 15, 'sim', '', 6, '', '2 Ovos; 2 fatias Pão integral; 1 Maçã', 'Bata os ovos e cozinhe em fogo baixo enquanto o pão tosta.'], ['d9', 'cafe', 'qualquer', 'principal', 'Mingau de aveia gelado', 'iogurte e morango', 400, 26, 6, 15, 'sim', '', 3, 'sim', '1 pote Iogurte natural; 40 g Aveia em flocos; 100 g Morango', 'Misture iogurte e aveia num pote e deixe na geladeira.', 'Tire da geladeira e ponha o morango.'],
    ['d2', 'almoco', 'escritorio', 'principal', 'Marmita de frango com arroz', '1 fruta', 560, 42, 8, 10, 'sim', 'Marmita', '', '', '1 marmita Frango com arroz; 1 Maçã'], ['d3', 'almoco', 'escritorio', 'reserva', 'Restaurante da esquina: frango grelhado', 'salada', 540, 40, 8, 25, 'sim', 'Restaurante', '', '', '', '', '', 5, 'Molho à parte'], ['d4', 'almoco', 'casa', 'principal', 'Peixe com batata e legumes', '', 580, 40, 9, 20, 'sim', '', '', '', '1 filé de peixe; 2 Batatas; 1 prato Salada'], ['d5', 'lanche', 'qualquer', 'principal', 'Iogurte com castanhas', '1 banana', 330, 20, 4, 15, 'sim', '', '', '', '1 pote Iogurte natural; 30 g Castanhas; 1 Banana'],
    ['d6', 'jantar', 'casa', 'principal', 'Carne com mandioca e couve', '', 620, 42, 9, 20, 'sim', '', '', '', '150 g Carne; 200 g Mandioca; 1 prato Salada'], ['d7', 'jantar', 'casa', 'reserva', 'Sanduíche de atum', 'salada', 520, 36, 7, 20, 'sim'], ['d8', 'pedal', 'qualquer', 'principal', 'Durante o pedal longo', 'isotônico e 1 banana', 200, 1, 1, 15, 'sim', '', '', '', '1 litro Isotônico; 1 Banana']];
  const P = [['tipo', 'inicio', 'fim', 'kcal_min', 'kcal_max', 'kcal_pedal_min', 'kcal_pedal_max', 'prot_min', 'prot_max', 'fibra_g', 'deficit_kcal', 'gasto_kcal', 'folga_kcal', 'piso_kcal', 'meta_vo2', 'meta_kg', 'dias_em_casa'], ['fase', ini, '', 2000, 2200, 2400, 2600, 125, 150, 30, 350, 2450, 200, 1800, 50, 70, 'sab, dom']], R = [Nut.COL]; let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const Q = [['dia', 'refeicao', 'prato']]; ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'].forEach((d, i) => [i % 2 ? 'd1' : 'd9', i > 4 ? i === 5 ? 'd4' : 'livre' : i % 2 ? 'd3' : 'd2', 'd5', i === 5 ? 'livre' : 'd6'].forEach((p, j) => Q.push([d, Nut.REF[j], p])));
  for (let d = ini; d < hoje; d = Nut.mais(d, 1)) { if (rnd() < .12) continue; const fora = rnd() < .2; [['cafe', '08:00', 420, 'Omelete com pão'], ['almoco', '12:30', fora ? 900 : 560, fora ? 'Massa no restaurante' : 'Marmita de frango com arroz'], ['lanche', '16:30', 330, 'Iogurte com castanhas'], ['jantar', '20:00', 620, 'Carne com mandioca e couve']].forEach(([r, h, k, t]) => { const x = fora && r === 'almoco', e = x ? .35 : .12; R.push(Nut.linha({ data: d, hora: h, refeicao: r, descricao: t, kcal: k, kcal_min: k * (1 - e), kcal_max: k * (1 + e), prot_g: k / 14, plano: x ? 'nao' : 'sim' }, d + r)); }); }
  return { [Nut.TABS.ref]: R, [Nut.TABS.card]: C, [Nut.TABS.plano]: P, [Nut.TABS.rot]: Q, at: Date.now() };
}
