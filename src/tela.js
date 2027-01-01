// ---- Telas. O início mostra um assunto por vez: frase, gráfico e as métricas do assunto
const NM = { kg: 'Peso', fat: 'Gordura', cm: 'Cintura', bike: 'Bike', run: 'Corrida', vo2: 'VO2 máx', hrv: 'HRV', fc: 'FC de repouso', sono: 'Sono', treino: 'Treino' };
const GR = { corpo: ['Corpo', ['kg', 'fat', 'cm']], cond: ['Condicionamento', ['bike', 'run', 'vo2', 'treino']], recup: ['Recuperação', ['hrv', 'fc', 'sono']] }, DIA = ['hrv', 'fc', 'sono'];
const grupo = k => Object.keys(GR).find(g => GR[g][1].includes(k)), mes = t => new Date(t).toLocaleDateString('pt-BR', { month: 'long' }), hm = min => min >= 60 ? `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.round(min)} min`;
const p1 = (t, c) => he('p', c || '', t), lista = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1] : L[0];

/** Últimos 7 dias contra a faixa dos 60 dias anteriores: média mais ou menos meio desvio. */
function faixa(k) {
  const g = Garmin.data(), c = { fc: 1, hrv: 2, sono: 3 }[k]; if (!g) return null; const f = k === 'hrv' ? Math.log : x => x, i = k === 'hrv' ? Math.exp : x => x, L = g.dias.filter(q => q[c] != null).map(q => ({ t: at12(q[0]), v: f(q[c]) })), a = L.slice(-7), b = L.slice(-67, -7);
  if (a.length < 4 || b.length < 30) return null; const m = q => q.reduce((s, z) => s + z.v, 0) / q.length, mb = m(b), sd = Math.sqrt(b.reduce((s, z) => s + (z.v - mb) ** 2, 0) / (b.length - 1)), ma = m(a); return { v: i(ma), lo: i(mb - sd / 2), hi: i(mb + sd / 2), de: b[0].t, lado: ma < mb - sd / 2 ? -1 : ma > mb + sd / 2 ? 1 : 0 };
}
/** O que dizer de cada métrica: estado curto para a linha, frase para o topo do detalhe e o apoio. velho = sem medida recente. */
function leitura(k, L, antiga) {
  const s = L.by[k], T = s ? s.tudo : [], u = T[T.length - 1], o = { k, val: u ? br(u.m, s.d) : null, un: s ? s.u : '' };
  if (k === 'treino') {
    if (!L.g || !L.g.atividades.length) return { k, falta: 1, st: 'ainda sem treinos', fr: 'Ainda sem treinos.', ap: '' }; const w = semanas(L.end - 112 * DAY, L.end), tot = w.map(q => q.bike + q.corrida + q.outro), md = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), a = md(tot.slice(-5, -1)), b = md(tot.slice(-17, -5)), r = a / (b || 1), t = r > 1.15 ? 'mais que antes' : r < .85 ? 'menos que antes' : 'como antes';
    return { ...o, val: hm(a), un: 'por semana', st: `por semana, antes ${hm(b)}`, fr: r > 1.15 ? 'Você está treinando mais.' : r < .85 ? 'Você está treinando menos.' : 'Seu volume de treino está estável.', ap: `São ${hm(a)} por semana nas últimas 4 semanas, contra ${hm(b)} nas 12 anteriores.` };
  }
  if (k === 'run' && !antiga && corr()) { const c = corrLe(o); if (c) return c; }
  if (k === 'bike' && !u && funda(k)) { const [a, b] = par4(k); if (a) return { ...o, val: br(a.vel), un: 'km/h', st: 'em movimento', fr: MB.vel.h(a), ap: MB.vel.p(a, b) }; }
  if (!u) return { ...o, falta: 1, st: k === 'cm' ? 'registre em Medir' : k === 'fat' ? 'na próxima pesagem' : 'ainda sem medida', fr: k === 'cm' ? 'Falta a primeira medida da cintura.' : `Ainda sem ${{ run: 'corridas', bike: 'pedais' }[k] || NM[k]}.`, ap: '' };
  if (k === 'kg' || k === 'fat' || k === 'cm') {
    const A = T.filter(p => p.t > u.t - 365 * DAY), rec = A.filter(p => p.t <= u.t - 80 * DAY && p.t >= u.t - 110 * DAY), ref = rec[rec.length - 1] || A[0], d = u.m - ref.m, lim = k === 'cm' ? 1 : .5, un = k === 'fat' ? 'pontos' : s.u, velho = faz(u.t) > 45;
    if (ref === u || u.t - ref.t < 6 * DAY) return { ...o, st: `medida de ${dshort(u.t)}`, fr: 'Primeira medida guardada.', ap: 'A mudança aparece depois de uma semana de medidas.' };
    const des = `desde ${dshort(ref.t)}`, q = `${br(Math.abs(d))}\u00a0${un}`, est = Math.abs(d) < lim, nm = { kg: 'peso', fat: 'gordura', cm: 'cintura' }[k]; let ap = `De ${val(s, ref.m)} em ${dshort(ref.t)} para ${val(s, u.m)} em ${dshort(u.t)}.`; const mn = A.reduce((b, p) => p.m < b.m ? p : b); if (u.m - mn.m > 2 * lim && mn !== ref) ap += ` O menor foi ${val(s, mn.m)}, em ${dshort(mn.t)}.`;
    return { ...o, velho, cai: !est && d < 0, sobe: !est && d > 0, st: velho ? `última medida em ${dshort(u.t)}` : est ? 'estável' : `${sgn(d)} ${k === 'fat' ? 'pontos' : un} em ${Math.max(1, Math.round((u.t - ref.t) / (30.4 * DAY)))} meses`, fr: est ? `Seu ${nm} está estável ${des}.`.replace('Seu gordura', 'Sua gordura').replace('Seu cintura', 'Sua cintura') : `${{ kg: d < 0 ? 'Você perdeu' : 'Você ganhou', fat: d < 0 ? 'Sua gordura caiu' : 'Sua gordura subiu', cm: d < 0 ? 'Sua cintura caiu' : 'Sua cintura subiu' }[k]} ${q} ${des}.`, ap };
  }
  if (k === 'vo2') {
    const mx = T.reduce((b, q) => q.v > b.v ? q : b), cai = mx.v - u.v, velho = faz(u.t) > 45; return { ...o, velho, melhor: !velho && cai <= 1.8 && T.length > 2 && u.v - T[0].v > 1.8, pior: !velho && cai > 1.8, st: velho ? `medido em ${dshort(u.t)}` : cai > 1.8 ? `${br(cai)} a menos que em ${mes(mx.t)}` : 'perto do seu melhor',
      fr: cai > 1.8 ? `Seu VO2 caiu ${br(cai)} pontos de ${mes(mx.t)} a ${mes(u.t)}.` : 'Seu VO2 está perto do seu melhor.', ap: velho ? `Não há leitura há ${faz(u.t)} dias. O relógio só mede em corrida na rua, com GPS, de 10 minutos ou mais.` : `O melhor foi ${br(mx.v)}, em ${dshort(mx.t)}.` };
  }
  if (k === 'run' || k === 'bike') {
    if (k === 'bike' && funda(k) && valFc(k, L)) o.val = br(valFc(k, L), 0);
    const r = resposta(k === 'run' ? 'corrida' : 'bike'), c = r.r, m = c && `entre ${br(Math.abs(c.de), 0)}${Math.sign(c.de) !== Math.sign(c.ate) ? '% a menos' : ''} e ${br(Math.abs(c.ate), 0)}%${Math.sign(c.de) !== Math.sign(c.ate) ? ' a mais' : ''}`, q = c && `${br(Math.abs(c.efeito), 0)}%`, per = c && `de ${mesc(c.de_1)} a ${mesc(c.ate_1)} para ${mesc(c.de_2)} a ${mesc(c.ate_2)}`, N = k === 'run' ? 'corrida' : 'bike', gr = k === 'run' ? 'velocidade' : 'potência estimada';
    if (r.v === 'falta') { const ur = k === 'run' && L.x.corrida.ultima_rua; return { ...o, velho: 1, st: ur ? `na rua, só até ${dshort(at12(ur))}` : 'faltam treinos para comparar', fr: k === 'run' ? 'Falta uma corrida na rua para saber.' : 'Faltam pedais longos para saber.', ap: (c ? `Até ${dshort(at12(ur))}, a velocidade na mesma FC tinha ${c.efeito < 0 ? 'caído' : 'subido'} ${q}, ${m}. ` : '') + (k === 'run' ? 'Corra 15 minutos num percurso plano, uma vez por semana.' : '') }; }
    const up = c.efeito > 0, sinal = r.v.startsWith('sinal'), est = r.v === 'nao_sei'; return { ...o, melhor: !est && up, pior: !est && !up, sinal, st: est ? 'sem mudança clara' : `${sinal ? 'sinal de ' : ''}${up ? 'melhora' : 'piora'}, ${sgn(c.efeito, 0)}%`, fr: est ? `Sua ${N} não mudou de forma clara.` : sinal ? `Sua ${N} dá sinal de ${up ? 'melhora' : 'piora'}.` : `Sua ${N} ${up ? 'melhorou' : 'piorou'}.`,
      ap: `Na mesma FC, a ${gr} ${up ? 'subiu' : 'caiu'} ${q} (${m}), ${per}.` + (sinal && c.vel ? ` A velocidade, só ${br(Math.abs(c.vel.efeito), 0)}%.` : '') };
  }
  const f = faixa(k), fx = f && `${br(f.lo, s.d)} a ${br(f.hi, s.d)}`, ruim = f && f.lado === (k === 'fc' ? 1 : -1); if (!f) return { ...o, falta: 1, st: 'faltam noites com o relógio', fr: 'Faltam noites com o relógio.', ap: 'São precisas umas 40 noites para conhecer a sua faixa.' };
  const on = ['abaixo da', 'dentro da', 'acima da'][f.lado + 1]; return { ...o, val: br(f.v, s.d), f, ruim, bom: f.lado && !ruim, st: ['abaixo do normal', 'dentro do normal', 'acima do normal'][f.lado + 1], fr: `${k === 'sono' ? 'Seu sono' : k === 'hrv' ? 'Sua HRV' : 'Sua FC de repouso'} está ${on} sua faixa.`, ap: `Média de 7 dias: ${val(s, f.v)}. Nos 60 dias antes, o normal era de ${fx}.${ruim && k === 'hrv' ? ' Prefira um treino leve hoje.' : ''}` };
}
const mesc = d => new Date(at12(d)).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
// ---- Gráficos
/** Trechos com medida. Mais de 45 dias sem medida (20 no peso) separa: o vazio fica vazio. */
const trechos = (P, k) => P.reduce((r, p) => { const u = r[r.length - 1]; if (u && p.t - u[u.length - 1].t <= (['kg', 'fat'].includes(k) ? 20 : 45) * DAY) u.push(p); else r.push([p]); return r; }, []);
/** Gráfico grande. show(p) avisa qual ponto está sob o dedo. */
function grafico(el, s, o, show) {
  el.textContent = ''; el.onpointermove = el.onpointerdown = el.onpointerleave = el.onpointercancel = el.onkeydown = el.onblur = null; el.removeAttribute('tabindex'); const P = s.pts;
  if (P.length < 2) { el.append(p1(s.tudo.length > 1 ? `Sem medidas neste período. A última é de ${dshort(s.tudo[s.tudo.length - 1].t)}.` : 'O gráfico aparece a partir da segunda medida.', 'mut vz')); return; }
  const W = Math.max(270, el.clientWidth || 350), H = 236, R = 38, B = 26, T = 10, last = P[P.length - 1], muitos = P.length > 60, vs = P.flatMap(p => [p.v, p.m]); if (muitos) { const z = P.map(p => p.v).sort((a, b) => a - b); vs.length = 0; vs.push(z[Math.floor(z.length * .02)], z[Math.ceil(z.length * .98) - 1], ...P.map(p => p.m)); } if (o.meta && Math.abs(o.meta - last.v) < (s.k === 'kg' || s.k === 'cm' ? 12 : 6)) vs.push(o.meta); if (o.f) vs.push(o.f.lo, o.f.hi);
  let lo = Math.min(...vs), hi = Math.max(...vs); const pad = Math.max(.15, (hi - lo) * .06); lo -= pad; hi += pad; const [t0, t1] = s.dom, X1 = W - R - 8, x = t => 2 + (t - t0) / (t1 - t0 || 1) * (X1 - 4), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const g = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${s.n}, de ${val(s, P[0].m)} para ${val(s, last.m)}` });
  if (o.f) { const a = Math.max(x(t0), x(o.f.de)); g.append(sv('rect', { class: 'fx', x: a, width: X1 - a, y: y(o.f.hi), height: y(o.f.lo) - y(o.f.hi), rx: 2 })); }
  const st = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100].find(q => (hi - lo) / q <= 4.2) || 200; for (let n = Math.ceil(lo / st - 1e-6); n * st <= hi; n++) g.append(sv('line', { class: 'gl', x1: 0, x2: X1, y1: y(n * st), y2: y(n * st) }), sv('text', { class: 'ax', x: W, y: y(n * st) + 4.5, 'text-anchor': 'end' }, br(n * st, st % 1 ? 1 : 0)));
  // no eixo do tempo, no máximo 5 meses; em janelas curtas, dias
  const curto = t1 - t0 < 50 * DAY, d = new Date(t0), M = []; d.setHours(0, 0, 0, 0); if (curto) { for (let t = t1; t > t0; t -= 7 * DAY) M.unshift(t); } else { d.setDate(1); d.setMonth(d.getMonth() + 1); while (+d <= t1) { M.push(+d); d.setMonth(d.getMonth() + 1); } } const ev = Math.ceil(M.length / 5); M.forEach((t, i) => { const X = x(t); if ((M.length - 1 - i) % ev === 0 && X < X1 + 4) g.append(sv('text', { class: 'ax', x: Math.min(X1 - 2, X), y: H - 4, 'text-anchor': X > X1 - 24 ? 'end' : X < 14 ? 'start' : 'middle' }, curto ? dshort(t) : new Date(t).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))); });
  if (o.meta && o.meta > lo && o.meta < hi) g.append(sv('line', { class: 'meta', x1: 0, x2: X1, y1: y(o.meta), y2: y(o.meta) }), sv('text', { class: 'ax', x: 0, y: y(o.meta) - 6 }, `${s.goalT || 'sua meta'}, ${br(o.meta, o.meta % 1 ? 1 : 0)}`));
  if (s.sm !== 1 || P.length < 30) P.forEach(p => { const Y = y(p.v); if (Y > T - 6 && Y < H - B + 4) g.append(sv('circle', { class: 'pt', cx: x(p.t), cy: Y, r: muitos ? 1.3 : 2.2 })); });
  const TT = trechos(P, s.k); TT.forEach((t, i) => { if (t.length > 1) g.append(sv('path', { class: 'ln', d: curve(t.map(p => [x(p.t), y(p.m)])) })); const n = TT[i + 1]; if (n) { const a = x(t[t.length - 1].t), b = x(n[0].t); if (b - a > 96) g.append(sv('text', { class: 'ax', x: (a + b) / 2, y: T + (H - T - B) * .52, 'text-anchor': 'middle' }, 'sem medida')); } });
  g.append(sv('circle', { class: 'fim', cx: x(last.t), cy: y(last.m), r: 5 })); const vl = sv('line', { class: 'cur', y1: T, y2: H - B, visibility: 'hidden' }), cp = sv('circle', { class: 'cp', r: 5, visibility: 'hidden' }); g.append(vl, cp); el.append(g);
  let at = P.length - 1; const pick = i => { at = Math.max(0, Math.min(P.length - 1, i)); const p = P[at], X = x(p.t); [vl, cp].forEach(e => e.setAttribute('visibility', 'visible')); vl.setAttribute('x1', X); vl.setAttribute('x2', X); cp.setAttribute('cx', X); cp.setAttribute('cy', Math.max(T, Math.min(H - B, y(p.v)))); show(p); }, off = () => { [vl, cp].forEach(e => e.setAttribute('visibility', 'hidden')); show(null); };
  el.onpointermove = el.onpointerdown = ev => { const X = ev.clientX - el.getBoundingClientRect().left; let b = 0; P.forEach((p, i) => { if (Math.abs(x(p.t) - X) < Math.abs(x(P[b].t) - X)) b = i; }); pick(b); }; el.onpointerleave = el.onpointercancel = el.onblur = off; el.tabIndex = 0; el.onkeydown = ev => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); pick(at + (ev.key === 'ArrowLeft' ? -1 : 1)); } };
}
function barras(el, L, show) {
  el.textContent = ''; const w = semanas(L.from, L.end), W = Math.max(270, el.clientWidth || 350), H = 236, B = 26, R = 38, X1 = W - R - 8, mx = Math.max(60, ...w.map(q => q.bike + q.corrida + q.outro)), b = X1 / w.length, g = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Tempo de treino por semana' }), y = v => H - B - v / mx * (H - B - 12), st = [60, 120, 180, 300].find(q => mx / q <= 3.5) || 600;
  for (let v = st; v <= mx; v += st) g.append(sv('line', { class: 'gl', x1: 0, x2: X1, y1: y(v), y2: y(v) }), sv('text', { class: 'ax', x: W, y: y(v) + 4.5, 'text-anchor': 'end' }, v / 60 + ' h')); const ev = Math.ceil(w.length / 5); let um = '';
  w.forEach((q, i) => { let Y = H - B; const c = sv('g', { class: 'bw' }), l = Math.max(1.5, Math.min(24, b - Math.min(4, b * .28))); [['b1', q.bike], ['b2', q.corrida], ['b3', q.outro]].forEach(([k, m]) => { const h = H - B - y(m); if (h > .4) { c.append(sv('rect', { class: k, x: i * b, y: Y - h, width: l, height: Math.max(.5, h - 1) })); Y -= h; } }); g.append(c); const n = new Date(q.t).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); if (n !== um && i % 1 === 0) { um = n; if (!g._m) g._m = []; g._m.push([i * b, n]); } });
  const MM = g._m || [], e2 = Math.ceil(MM.length / 5); MM.forEach(([X, n], i) => { if ((MM.length - 1 - i) % e2 === 0 && X < X1 - 16) g.append(sv('text', { class: 'ax', x: X, y: H - 4 }, n)); }); el.append(g);
  el.onpointermove = el.onpointerdown = e => { const i = Math.max(0, Math.min(w.length - 1, Math.floor((e.clientX - el.getBoundingClientRect().left) / b))); [...g.querySelectorAll('.bw')].forEach((c, j) => c.setAttribute('opacity', j === i ? 1 : .35)); show(w[i]); }; el.onpointerleave = el.onpointercancel = () => { g.querySelectorAll('.bw').forEach(c => c.removeAttribute('opacity')); show(null); };
}
// ---- Os blocos de Resultado. Tudo à vista: nada abre, nada leva a outra tela
/** Peso ou outra medida: a frase, o número, o gráfico e o período, que só muda este gráfico. */
function quadro(k, L, r) {
  const s = L.by[k], n = he('p', 'num'), g = he('div', 'gr'), pr = he('div', 'seg'), sh = p => { const u = s.tudo[s.tudo.length - 1]; n.textContent = ''; n.append(he('b', '', p ? br(p.v, s.d) : r.val), he('small', '', s.u), he('span', '', p ? dshort(p.t) : s.sm === 1 ? `em ${dshort(u.t)}` : 'média de 7 dias')); };
  pr.setAttribute('role', 'group'); pr.setAttribute('aria-label', 'Período do gráfico'); [[30, '30 dias'], [90, '3 meses'], [365, '1 ano'], [0, 'Tudo']].forEach(([d, t]) => { const b = he('button', '', t); b.type = 'button'; b.dataset.d = d; b.setAttribute('aria-pressed', d === days); b.onclick = () => { days = d; if (!demo) { db.days = d; save(); } render(); }; pr.append(b); });
  sh(null); return [n, g, pr, () => grafico(g, s, { meta: s.goal, f: r.f }, sh)];
}
/** Treino por semana, no último meio ano. */
function treinoG(L, r) {
  const n = he('p', 'num'), g = he('div', 'gr'), lg = he('p', 'leg'), sh = q => { n.textContent = ''; n.append(he('b', '', q ? hm(q.bike + q.corrida + q.outro) : r.val), he('span', '', q ? `semana de ${dshort(q.t)}` : 'por semana, nas últimas 4')); };
  [['b1', 'Bike'], ['b2', 'Corrida'], ['b3', 'Outros']].forEach(([c, t]) => lg.append(he('span', c, t))); sh(null); return [n, g, lg, () => barras(g, { ...L, from: Math.max(L.ini, L.end - 182 * DAY) }, sh)];
}
const pares = L => { const t = he('dl', 'pr'); L.forEach(([a, b, c]) => { const d = he('div'), x = he('dt', '', a); if (c) x.append(he('small', '', c)); d.append(x, he('dd', '', b)); t.append(d); }); return t; };
const ritmo = v => { const s = Math.round(3600 / v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** As últimas medidas, com Apagar. As outras ficam na planilha do Drive. */
function ultimas() {
  const el = $('ultimas'), A = corpo().filter(e => !e.gm).slice(-6).reverse(); el.textContent = ''; el.hidden = !A.length; if (!A.length) return; el.append(he('h2', '', 'Últimas medidas'));
  A.forEach(e => { const q = e.kg && Core.compose(e, profAt(e)) || {}, r = he('div', 'item'), a = he('div'), what = e.cm ? 'cintura' : 'pesagem'; a.append(he('b', '', e.cm ? br(e.cm) + ' cm' : br(e.kg) + ' kg'), he('span', 'mut', dlong(e.ts) + (e.cm ? ', cintura' : q.formula ? `, ${br(q.fatPct)}% de gordura` : ''))); r.append(a);
    if (!demo) { const x = he('button', 'danger', 'Apagar'); x.type = 'button'; x.setAttribute('aria-label', `Apagar ${what} de ${dlong(e.ts)}`); x.onclick = () => { if (x.dataset.ok) { db.items = db.items.filter(i => i !== e); (db.gone = db.gone || []).push({ ts: e.ts, ...(e.cm ? { cm: e.cm } : { kg: e.kg }), ...(e.up || e.js ? {} : { up: 1 }) }); save(); render(); Drive.push(); } else { x.dataset.ok = 1; x.textContent = 'Confirmar'; setTimeout(() => { delete x.dataset.ok; x.textContent = 'Apagar'; }, 4000); } }; r.append(x); } el.append(r); });
  if (corpo().filter(e => !e.gm).length > 6) el.append(p1(db.on ? 'As outras estão na planilha do seu Drive.' : 'As outras saem em Exportar CSV, em Ajustes.', 'mut'));
}
const PESO = ['Peso, gordura e cintura mostram a média de 7 dias. Um dia sozinho varia mais de 1 kg por água e comida (Kay e outros 2013).', 'Pesos digitados no Garmin entram nos dias sem pesagem e não vão para o seu Drive.'];
const NOITE = ['Média de 7 dias contra a dos 60 dias anteriores, mais ou menos meio desvio (Plews e outros 2013; Buchheit 2014).', 'O que muda a noite: regressão nos seus dias, ajustada por carga, dia da semana, tendência e noite anterior. "Provável" exige passar num corte para muitas contas, num teste com o dia seguinte e num teste contra o acaso. Vai na direção de Faust e outros 2020 e de Leota e outros 2025.'];
const VO2C = ['Estimativa do relógio pela relação entre velocidade e FC na corrida. Contra o laboratório, relógios Garmin erraram em média de 6% a 8% (Engel e outros 2026; Düking e outros 2022). Mudança menor que uns 2 pontos pode ser só erro.', 'Oito semanas de treino intervalado aumentaram o VO2 em até 7% em homens já ativos (Helgerud e outros 2007).'];
/** Em Ajustes: as contas do site inteiro, num lugar só. */
function contas() {
  const el = $('contas'), X = dadosC(), F = X && X.F; el.textContent = ''; el.append(he('h2', '', 'Como os números são calculados'));
  [['Plano e projeção', FONTES(F)], ['Peso, gordura e cintura', PESO], ['Recuperação', NOITE], ['O que mexe com a sua noite', CAUSA], ['VO2', VO2C], ['Corrida', CONTA(MC)], ['Bike', CONTA(MB)]].forEach(([t, L]) => el.append(he('h3', '', t), ...L.map(q => p1(q, 'mut'))));
}
/** Refaz a tela sem sair do lugar. Sem isso, o conteúdo some por um instante, a página encolhe e o navegador pula para o topo. */
let noLugar = 0; function firme(f) {
  if (noLugar) return f(); noLugar = 1; const m = document.querySelector('main'), y = scrollY; m.style.minHeight = m.offsetHeight + 'px'; try { f(); } finally { m.style.minHeight = ''; noLugar = 0; if (Math.abs(scrollY - y) > 1) scrollTo(0, y); }
}
const render = () => firme(desenha);
/** A linha de cima: a data ou, na Semana, os dias que ela mostra. */
function cabeca() { let x = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()); if (telaAt === 'semana') { const X = dadosC(); if (X) { const a = semanaDe(X), b = Nut.mais(a, 6); x = a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} a ${dma(b)}` : `${dma(a)} a ${dma(b)}`; } } if ($('hoje').textContent !== x) $('hoje').textContent = x; }
function desenha() {
  const on = k => !$('tab-' + k).hidden; if (on('pesar')) { medir(); ultimas(); } if (on('ajustes')) contas(); cabeca();
  const g = Garmin.data(), src = demo ? demo.items : db.items, tem = src.length || g || db.nut || demo; $('demobar').hidden = !demo; $('gmbar').hidden = !!demo || !g || !on('resultado'); if (g && !demo) { $('gmtxt').textContent = Garmin.status(); $('gmnow').disabled = Garmin.busy(); }
  ['h-corpo', 's-corpo', 'r-corpo'].forEach(k => { if (!on({ h: 'hoje', s: 'semana', r: 'resultado' }[k[0]])) $(k).textContent = ''; }); $('empty').hidden = !!tem; $('h-corpo').hidden = !tem;
  if (on('semana')) semanaP(); else if (on('resultado')) resultadoP(); else if (on('hoje') && tem) hojeP();
}
