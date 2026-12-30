// ---- Medir: antes de pesar, o anel enquanto a balança mede, e a medida do dia até a meia-noite
let anel = null, recado = '', pediuBt = false, diaAt = '';
const PASSO = { conectando: [.04, 'Conectando', 'Suba descalço e fique parado.'], conectada: [.1, 'Balança conectada', 'Suba descalço e fique parado.'], peso: [.16, 'Medindo o peso', 'Fique parado.'], trava: [.22, 'Medindo gordura e músculo', 'Continue parado, descalço.'], fim: [1, 'Pesagem salva', ''] };
const VOLTA = 2 * Math.PI * 112, sub = t => { if ($('sub').textContent !== t) $('sub').textContent = t; };
/** A balança não diz quanto falta. O tempo vem das últimas pesagens deste aparelho; sem nenhuma, 18 s. */
const espera = () => db.tl && db.tl.length ? Math.max(8, Math.min(35, Core.med(db.tl))) : 18;
function gira(p) { $('arco').style.strokeDashoffset = VOLTA * (1 - p); }
function abreAnel(s) {
  if (anel) clearInterval(anel.i); recado = ''; pediuBt = false; anel = { s, at: Date.now(), k: null }; anel.i = setInterval(bate, 250); showKg(null); etapa('conectando'); medir(); if (!$('tab-pesar').hidden) scrollTo(0, 0);
}
function etapa(k) { if (!anel || anel.k === k) return; anel.k = k; anel.kAt = Date.now(); say(PASSO[k][1]); sub(PASSO[k][2]); gira(PASSO[k][0]); }
function bate() {
  const a = anel, s = a.s, t = (Date.now() - a.kAt) / 1000;
  if (a.k === 'trava') { const T = espera(), b = PASSO.trava[0]; gira(t < T ? b + (.92 - b) * t / T : .92 + .05 * (1 - Math.exp((T - t) / 10))); if (t > T + 5) sub('Está demorando um pouco mais. Continue parado.'); return; } // só fecha quando os dados chegam
  if (a.k === 'conectando' && t > 45) return desiste('A balança não respondeu. Toque nela com o pé e tente de novo.');
  const q = (Date.now() - (s.rxAt || a.kAt)) / 1000; if (a.k === 'conectada' || a.k === 'peso') { if (q > 90) desiste('A balança parou de responder. Tente de novo.'); else if (q > 20) sub('Nada da balança ainda. Toque nela com o pé.'); else sub(PASSO[a.k][2]); }
}
/** Sai do anel. Com mensagem, ela aparece na tela que ficar: a de antes de pesar ou a medida do dia. */
function fechaAnel(m) { if (anel) clearInterval(anel.i); anel = null; recado = m || ''; if (m) say(m); medir(); }
function solta(s) { s.cancel = true; clearTimeout(s.timer); s.kg = null; try { if (s.dev.gatt.connected) s.dev.gatt.disconnect(); } catch (_) {} }
function desiste(m) { if (anel) solta(anel.s); fechaAnel(m); }
function pronto(s, e) { if (!anel || anel.s !== s) return; if (e.ohm || e.seg || e.fatScale) { const t = s.lockAt && (Date.now() - s.lockAt) / 1000; if (t > 3 && t < 40) { db.tl = [...(db.tl || []), Math.round(t * 10) / 10].slice(-5); save(); } } etapa('fim'); const a = anel; setTimeout(() => { if (anel === a) { fechaAnel(recado); scrollTo(0, 0); } }, 1100); }

const hh = t => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; }, ddmm = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
/** A pesagem mais nova de hoje. */
const doDia = () => (demo ? demo.items : db.items).filter(e => e.kg && day(e.ts) === day(Date.now())).reduce((a, b) => a && a.ts > b.ts ? a : b, null);
function medir() {
  const e = anel ? 'anel' : doDia() ? 'dia' : 'antes', b = !!navigator.bluetooth, a = APP && !b, vis = (id, v) => { $(id).hidden = !v; };
  vis('nobt', !b && !a && (e === 'antes' || pediuBt)); vis('noapp', a && e === 'antes'); vis('medir', !a || e === 'dia'); $('medir').dataset.e = e;
  vis('m-tit', e === 'antes'); vis('anel', e === 'anel'); vis('state', e !== 'dia'); vis('sub', e === 'anel'); vis('dia', e === 'dia'); vis('connect', e !== 'anel' && !a); vis('safari2', a && e === 'dia'); vis('cancela', e === 'anel'); vis('como', e === 'antes' && !a); vis('cinturad', e !== 'anel');
  if (e === 'antes' && !recado) say('Feche o app da Liti antes de conectar.');
  $('connect').textContent = e === 'dia' ? 'Pesar de novo' : recado ? 'Tentar de novo' : 'Conectar à balança'; $('connect').classList.toggle('pri', e !== 'dia'); $('connect').disabled = !b && e === 'antes'; $('note').textContent = e === 'dia' ? recado : '';
  if (e === 'dia') diaUi($('dia'), doDia());
}
function diaUi(el, e) {
  const c = Core.compose(e, profAt(e)) || {}, src = demo ? demo.items : db.items, n = he('p', 'huge'), R = he('div', 'mds'), L = (a, v, s) => { const d = he('div'); d.append(he('span', '', a), he('b', '', v)); if (s) d.firstChild.append(he('small', '', s)); R.append(d); return d; };
  el.textContent = ''; n.append(he('span', '', br(e.kg)), he('small', '', 'kg')); el.append(n, he('p', 'mut', `Medido às ${hh(e.ts)}`)); mudanca(el, src, e);
  if (c.formula) { L('Gordura', br(c.fatPct) + '%'); if (c.skeletalKg) L('Músculo', br(c.skeletalKg) + ' kg'); }
  const w = src.filter(x => x.cm).reduce((a, b) => a && a.ts > b.ts ? a : b, null), k = he('button'); k.type = 'button'; k.onclick = goWaist; k.append(he('span', '', 'Cintura'), he('b', '', w ? br(w.cm, w.cm % 1 ? 1 : 0) + ' cm' : 'Registrar')); if (w && day(w.ts) !== day(e.ts)) k.firstChild.append(he('small', '', dshort(w.ts))); R.append(k); el.append(R);
  if (!c.formula) el.append(he('p', 'mut', db.profile || demo ? 'Desta vez a balança não mediu gordura e músculo. Pés descalços e secos ajudam.' : 'Preencha o perfil para ver gordura e músculo.'));
}
/** Quanto da mudança desde a pesagem anterior mexeu na tendência, e quanto foi oscilação. */
function mudanca(el, src, e) {
  const q = Core.dayShift(src, e.ts), s = he('section', 'mud'), r1 = v => Math.round(v * 10) / 10 + 0; if (!q) return; el.append(s);
  if (q.tarde) return s.append(p1('A comparação usa só pesagens da manhã, até o meio-dia.', 'mut'));
  const tot = r1(q.tot), kg = v => `${sgn(v)} kg`, h = he('h2', '', `${q.ontem ? 'De ontem para hoje' : 'Desde ' + ddmm(q.desde)}: ${tot ? kg(tot) : 'sem mudança'}`); s.append(h); if (q.ts !== e.ts) s.append(p1(`Na pesagem das ${hh(q.ts)}, a primeira do dia.`, 'mut'));
  if (q.mt == null) return s.append(p1(`A divisão entre tendência e oscilação aparece depois de mais ${q.falta} ${q.falta === 1 ? 'manhã' : 'manhãs'} com pesagem.`, 'mut'));
  const mt = r1(q.mt), os = r1(tot - mt), P = [['mt', mt, 'mudou a tendência'], ['os', os, 'oscilação do dia']], op = mt * os < 0; if (op && mt > 0) P.reverse(); const soma2 = Math.abs(mt) + Math.abs(os);
  if (soma2) {
    const f = Math.abs(P[0][1]) / soma2, x = P[0][1] && P[1][1] ? Math.max(.03, Math.min(.97, f)) : f, b = he('div', 'mb' + (op ? ' op' : '')), t = he('div', 'ml'); b.setAttribute('aria-hidden', 'true'); b.style.gridTemplateColumns = x === 0 || x === 1 ? '1fr' : `${x}fr ${1 - x}fr`; t.style.gridTemplateColumns = `${Math.max(.44, Math.min(.56, x))}fr ${1 - Math.max(.44, Math.min(.56, x))}fr`;
    P.forEach(([k, v, n]) => { if (v) b.append(he('i', k)); const d = he('div', k); d.append(he('b', '', kg(v)), he('span', '', n)); t.append(d); }); s.append(b, t);
  }
  const fr = frase(q, tot, mt, os); if (fr) s.append(p1(fr));
}
/** "Normal" é a faixa do peso em volta da tendência, tirada das últimas 30 manhãs. */
function frase(q, tot, mt, os) {
  if (Math.abs(tot) <= .1 && Math.abs(mt) >= .2) return `O peso quase não mudou, mas a tendência ${mt > 0 ? 'subiu' : 'desceu'}.`; if (q.lim == null) return '';
  const fora = Math.abs(q.dev) > q.lim, grande = Math.abs(os) > q.lim; if (fora) return grande && os * q.dev > 0 ? 'Oscilação maior que o seu normal.' : `O peso está ${q.dev > 0 ? 'acima' : 'abaixo'} do seu normal.`; return grande ? 'O peso voltou para perto da tendência.' : 'Dentro do seu normal.';
}
/** Virada do dia: a data muda e a tela volta ao começo, mesmo com o app aberto. */
function viraDia() { const d = day(Date.now()); if (d === diaAt) return; const era = diaAt; diaAt = d; $('hoje').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()); if (!$('c-dia').value || $('c-dia').value === era) $('c-dia').value = d; $('c-dia').max = d; if (era) { recado = ''; render(); } }
