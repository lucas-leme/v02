'use strict';
const $ = id => document.getElementById(id), KEY = 'minha-balanca-v1';
const br = (v, d = 1) => v == null || !isFinite(v) ? '–' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const sgn = (v, d = 1) => { const r = br(Math.abs(v), d); return (+Math.abs(v).toFixed(d) === 0 ? '' : v > 0 ? '+' : '−') + r; };
let db = { profile: null, items: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.items)) db = s; } catch (_) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (_) { say('Não consegui salvar neste navegador. Exporte o CSV.'); return false; } };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
let demo = null, days = db.days == null ? 365 : db.days;
const profAt = e => { const p = demo ? demo.profile : db.profile; return p && { h: p.h, male: p.s === 'm', age: Math.max(5, new Date(e ? e.ts : Date.now()).getFullYear() - p.y), kg: db.items.reduce((a, b) => b.kg && b.ts > a.ts ? b : a, { ts: 0, kg: 0 }).kg }; };

/*BLE*/
/*DRIVE*/
/*GARMIN*/
// ---- Painel
const NS = 'http://www.w3.org/2000/svg', DAY = 864e5;
const sv = (t, a, x) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (x != null) n.textContent = x; return n; };
const he = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
const dshort = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ');
const dlong = t => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '').replace(' de ', ' ');
function ticks(lo, hi, n) { const s = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= n) || 100, r = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + 1e-9; v += s) r.push(+v.toFixed(2)); return r; }
const M = [
  { k: 'kg', n: 'Peso', u: 'kg', f: e => e.kg },
  { k: 'bmi', n: 'IMC', u: '', f: (e, c) => c.bmi },
  { k: 'fat', n: 'Gordura', u: '%', f: (e, c) => c.fatPct },
  { k: 'cm', n: 'Cintura', u: 'cm', f: e => e.cm },
  { k: 'fkg', n: 'Massa de gordura', u: 'kg', f: (e, c) => c.fatKg },
  { k: 'ffm', n: 'Massa magra', u: 'kg', f: (e, c) => c.ffm },
  { k: 'sk', n: 'Músculo esquelético', u: 'kg', f: (e, c) => c.skeletalKg },
  { k: 'h2o', n: 'Água', u: '%', f: (e, c) => c.waterPct },
  { k: 'vis', n: 'Gordura visceral', u: '', d: 0, f: (e, c) => c.visceral }];
let metric = 'kg';
/** Curva monotônica: passa pelos pontos sem inventar picos. */
function curve(P) {
  if (P.length < 3) return P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const n = P.length, s = [], m = []; for (let i = 0; i < n - 1; i++) s.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1e-6));
  for (let i = 0; i < n; i++) { const l = s[i - 1], r = s[i]; m.push(l == null ? r : r == null ? l : l * r <= 0 ? 0 : 2 * l * r / (l + r)); }
  let o = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`; for (let i = 0; i < n - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 3; o += `C${(P[i][0] + h).toFixed(1)} ${(P[i][1] + m[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)} ${(P[i + 1][1] - m[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)} ${P[i + 1][1].toFixed(1)}`; }
  return o;
}
/** Tudo que o painel precisa: as medidas do período e, por métrica, os pontos com a média de 7 dias. */
function data() {
  const L = linha(), S = L.S.slice(0, M.length), C = L.A.filter(({ e }) => e.ts >= L.from);
  const m = S.find(x => x.k === metric && x.pts.length) || S.find(x => x.pts.length) || S.find(x => x.tudo.length) || S[0], goal = (demo ? demo.profile.g : db.profile && db.profile.g) || null;
  return { C, S, m, goal: m.goal, kgGoal: goal };
}
const val = (m, v) => br(v, m.d) + (m.u ? ' ' + m.u : '');
const choose = m => { if (m.pts.length) { metric = m.k; render(); } else if (m.k === 'cm') goWaist(); else if (m.k === 'bmi') $('editp').click(); };
/*PANEL*/
/*SERIES*/
/*INICIO*/
/*ANALISE*/
/*ASSUNTOS*/
function render() {
  const g = Garmin.data(), src = demo ? demo.items : db.items, tem = src.length || g; $('demobar').hidden = !demo; document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === days));
  $('gmbar').hidden = !!demo || !g; if (g && !demo) { $('gmtxt').textContent = Garmin.status(); $('gmnow').disabled = Garmin.busy(); }
  if (!$('tab-assunto').hidden) return assunto(aberto);
  $('empty').hidden = !!tem; $('home').hidden = !tem; $('periodo').hidden = !tem || $('tab-painel').hidden; if (tem && !$('tab-painel').hidden) inicio();
}
function corpoPg() {
  const D = data(), l = $('list'); panel(D); analyse(); l.textContent = '';
  [...D.C].reverse().forEach(({ e, c }) => {
    const r = he('div', 'item'), d = he('div'), what = e.cm ? 'cintura' : 'pesagem', b = he('b', '', e.cm ? br(e.cm) + ' cm' : br(e.kg) + ' kg'), s = he('span', 'mut', (e.gm ? dshort(e.ts) + ' · Garmin' : dlong(e.ts)) + (e.gm ? '' : e.cm ? ' · cintura' : c.formula ? ` · ${br(c.fatPct)}% gordura` : '')); d.append(b, s); r.append(d);
    if (!demo && !e.gm) { const x = he('button', 'danger', 'Apagar'); x.type = 'button'; x.setAttribute('aria-label', `Apagar ${what} de ${dlong(e.ts)}`); x.onclick = () => { if (x.dataset.ok) { db.items = db.items.filter(i => i !== e); (db.gone = db.gone || []).push({ ts: e.ts, ...(e.cm ? { cm: e.cm } : { kg: e.kg }), ...(e.up || e.js ? {} : { up: 1 }) }); save(); render(); Drive.push(); } else { x.dataset.ok = 1; x.textContent = 'Confirmar'; setTimeout(() => { delete x.dataset.ok; x.textContent = 'Apagar'; }, 4000); } }; r.append(x); }
    l.append(r);
  });
}
// ---- Cintura, medida à mão
const day = t => Core.isoLocal(t).slice(0, 10);
function goWaist() { tab('pesar'); $('cintura').scrollIntoView({ block: 'center' }); $('c-cm').focus(); }
function cell(l, v) { const d = he('div'); d.append(he('b', '', v), he('span', '', l)); return d; }
function showResult(e) {
  const c = Core.compose(e, profAt(e)), g = $('result'); g.textContent = ''; if (!c) return;
  g.append(cell('IMC', br(c.bmi)));
  if (c.formula) { g.append(cell('Gordura', br(c.fatPct) + '%'), cell('Massa magra', br(c.ffm) + ' kg')); if (c.skeletalKg) g.append(cell('Músculo', br(c.skeletalKg) + ' kg')); if (c.visceral) g.append(cell('Visceral', br(c.visceral, 0))); if (c.waterPct) g.append(cell('Água', br(c.waterPct) + '%')); }
  if (e.ohm) g.append(cell('Impedância', br(e.ohm, 0) + ' Ω')); if (e.hr) g.append(cell('Batimentos', br(e.hr, 0)));
  $('note').textContent = c.formula === 'WLA25' ? 'Gordura calculada com a fórmula WLA25 do fabricante. Compare com o app da Liti.' : c.formula === 'Sun2003+Janssen2000' ? 'Estimativa por fórmulas publicadas (Sun 2003 e Janssen 2000), feitas para medição mão a pé. Pode diferir do app da Liti; olhe a tendência.' : c.formula ? 'Gordura informada pela própria balança.' : '';
}
function example() { // série inventada, sempre rotulada como exemplo
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, items = [], now = new Date(); now.setHours(7, 10, 0, 0);
  for (let d = 200; d >= 0; d--) { if (rnd() < (d < 30 ? 0.12 : 0.42)) continue; const k = 1 - d / 200, kg = 78 - 5.2 * k + 0.5 * Math.sin(d / 9) + (rnd() - .5) * 0.9, f = (0.245 - 0.045 * k) * kg + (rnd() - .5) * 0.5; items.push({ ts: +now - d * DAY + Math.round(rnd() * 40) * 6e4, kg: Math.round(kg * 100) / 100, fatEx: f, src: 'exemplo' }); if (d % 9 === 2) items.push({ ts: +now - d * DAY + 36e5, cm: Math.round((91 - 5.5 * k + (rnd() - .5) * 1.1) * 2) / 2, src: 'manual' }); }
  const p = { h: 175, y: 1990, s: 'm', g: 71, gv: 46 }; // impedâncias escolhidas para dar a gordura do exemplo
  items.filter(e => e.kg).forEach(e => { const z = [24, 300, 290, 250, 250, 22, 265, 255, 220, 220], w = Core.wla25(p.h, e.kg, z); z[8] += (e.fatEx - w.fatKg) / 0.07 * 0.5; z[9] += (e.fatEx - w.fatKg) / 0.153 * 0.5; e.seg = z; }); return { profile: p, items, gm: demoGarmin(items) };
}
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); msg.textContent = 'Copiado.'; } catch (_) { const f = $('fallback'); f.hidden = false; f.value = text; f.scrollIntoView(); f.focus(); f.select(); msg.textContent = 'Não consegui copiar sozinho. Selecione o texto no fim da página e copie.'; } }
function tab(t) {
  const s = !!NM[t], v = s ? 'assunto' : t; for (const k of ['painel', 'assunto', 'pesar', 'ajustes']) $('tab-' + k).hidden = k !== v; if (s) aberto = t; const casa = v === 'painel' || s; $('periodo').hidden = !casa; $('gmbar').hidden = !casa;
  document.querySelectorAll('nav button').forEach(b => b.dataset.t === (casa ? 'painel' : t) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); if (casa) { render(); Garmin.pull(); } if (t === 'ajustes') { Drive.show(); Garmin.show(); } scrollTo(0, 0);
}
document.querySelectorAll('#subs button').forEach(b => { b.onclick = () => tab(b.dataset.t); }); $('volta').onclick = () => tab('painel');
document.querySelectorAll('#jeito button').forEach(b => { b.onclick = () => { db.home = b.dataset.j; modo = null; save(); jeitos(); }; });
const jeitos = () => document.querySelectorAll('#jeito button').forEach(b => b.setAttribute('aria-pressed', b.dataset.j === jeito())); jeitos();
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => tab(b.dataset.t); });
document.querySelectorAll('.seg button').forEach(b => { b.onclick = () => { days = +b.dataset.d; if (!demo) { db.days = days; save(); } render(); }; });
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const fillP = () => { const p = db.profile; $('perfil').hidden = !!p; if (p) { $('p-h').value = p.h; $('p-y').value = p.y; $('p-s').value = p.s; for (const [k, q] of [['g', 'g'], ['gc', 'gc'], ['gv', 'gv']]) $('p-' + k).value = p[q] ? String(p[q]).replace('.', ',') : ''; } };
$('perfil').onsubmit = ev => { ev.preventDefault(); const g = num($('p-g').value), gc = num($('p-gc').value), gv = num($('p-gv').value); db.profile = { h: +$('p-h').value, y: +$('p-y').value, s: $('p-s').value, g: g > 30 && g < 300 ? g : null, gc: gc > 40 && gc < 200 ? gc : null, gv: gv > 15 && gv < 90 ? gv : null }; save(); fillP(); say('Perfil salvo. Acorde a balança e toque em Conectar.'); };
$('gowaist').onclick = goWaist; $('c-dia').value = $('c-dia').max = day(Date.now());
$('cintura').onsubmit = ev => { ev.preventDefault(); const cm = Math.round(num($('c-cm').value) * 10) / 10, d = $('c-dia').value, m = $('c-msg'), hoje = day(Date.now()); if (!Core.okCm(cm)) { m.textContent = 'Digite a cintura em centímetros, entre 40 e 200.'; return; } if (!d || d > hoje) { m.textContent = 'Escolha uma data até hoje.'; return; }
  if (demo) demo = null; add({ ts: d === hoje ? Date.now() : +new Date(d + 'T12:00:00'), cm, src: 'manual' }, false) ? (m.textContent = `${br(cm)} cm guardado em ${dshort(+new Date(d + 'T12:00:00'))}.`, $('c-cm').value = '', metric = 'cm') : m.textContent = 'Essa medida já estava guardada.'; };
$('editp').onclick = () => { tab('pesar'); $('perfil').hidden = false; $('p-h').focus(); };
$('gopesar').onclick = () => tab('pesar'); $('demoon').onclick = () => { demo = example(); render(); }; $('demooff').onclick = () => { demo = null; render(); };
$('connect').onclick = () => connect(false); $('cfilter').onclick = () => connect(false); $('call').onclick = () => connect(true);
$('copylog').onclick = () => copy(lines.join('\n') || '(vazio)', $('lmsg')); $('clearlog').onclick = () => { lines.length = frames.length = 0; $('log').textContent = ''; };
$('find').oninput = () => { const v = num($('find').value); $('found').textContent = v > 5 ? (Core.findWeight(frames, v).join('\n') || 'Nenhum quadro tem esse peso.') : 'Digite o peso depois de uma pesagem.'; };
const csv = () => Core.toCSV(db.items, profAt);
async function share(text, name, ext = 'csv') {
  const f = new File([text], name + '-' + new Date().toISOString().slice(0, 10) + '.' + ext, { type: ext === 'csv' ? 'text/csv' : 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('dmsg').textContent = ext === 'csv' ? 'Se o arquivo não baixar, use Copiar CSV.' : 'Arquivo gerado.';
}
$('csv').onclick = () => share(csv(), 'balanca');
$('rawjson').onclick = () => { if (!db.items.length) { $('dmsg').textContent = 'Ainda não há medidas.'; return; } share(db.items.map(e => JSON.stringify(Core.toDoc(e, profAt(e), (db.raw || []).find(r => r.ts === e.ts)))).join('\n') + '\n', 'balanca', 'jsonl'); if (db.on) $('dmsg').textContent = 'As mensagens originais já enviadas ficam no arquivo pesagens do ano, na pasta "Minha balança".'; };
$('csvcopy').onclick = () => copy(csv(), $('dmsg')); $('imp').onclick = () => $('impf').click();
$('impf').onchange = async () => { const f = $('impf').files[0]; if (!f) return; try { const L = Core.fromCSV(await f.text()), k = L.filter(e => add(e, false)).length; $('dmsg').textContent = `${k} de ${L.length} medidas importadas.`; } catch (e) { $('dmsg').textContent = e.message; } $('impf').value = ''; };
$('chip').onclick = () => Drive.login(); $('g-sync').onclick = () => Drive.login(); $('g-out').onclick = () => Drive.out();
const bt = () => { $('nobt').hidden = !!navigator.bluetooth; $('connect').disabled = !navigator.bluetooth; }; bt(); [300, 1500, 4000].forEach(t => setTimeout(bt, t)); // a extensão pode entrar depois
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; render(); } });
fillP(); Garmin.wire(); $('gmnow').onclick = () => Garmin.pull(true); tab('painel'); Garmin.pull(); Drive.show(); Drive.ready();
if (/[?&]exemplo\b/.test(location.search)) { demo = example(); render(); }
