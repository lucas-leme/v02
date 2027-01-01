// ---- Causas: o que mexe com o quê, e com que certeza
const AC = { bike: ['Pedalar', 'pedalar'], corrida: ['Correr', 'correr'], escalada: ['Escalar', 'escalar'], forca: ['Treinar força', 'treinar força'], treino_noite: ['Treinar depois das 18h', 'treinar depois das 18h'], deitar: ['Dormir 1 hora mais tarde', 'dormir 1 hora mais tarde'], estresse: ['Um dia mais estressado', 'um dia mais estressado'] }, HAB = ['treino_noite', 'deitar', 'estresse'];
const DZ = { hrv: ['HRV', v => `${sgn(v, 0)}%`], fc: ['FC de repouso', v => `${sgn(v)} bpm`], sono: ['Sono', v => `${sgn(v * 60, 0)} min`] };
/** Junta as contas de cada ação. noite 1 é a que vem logo depois. */
function acoes() {
  const g = Garmin.data(); if (!g) return []; const A = {}; g.efeitos.filter(e => e.noite === 1).forEach(e => { (A[e.treino] = A[e.treino] || { k: e.treino, n: e.n, d: {} }).d[e.desfecho] = e; }); (g.habitos || []).forEach(e => { (A[e.habito] = A[e.habito] || { k: e.habito, n: e.vezes, d: {} }).d[e.desfecho] = e; });
  return Object.values(A).filter(a => AC[a.k]).map(a => { const L = Object.entries(a.d), ok = L.filter(([, e]) => e.veredito === 'provavel'), ju = L.filter(([, e]) => e.veredito === 'junto'); return { ...a, tipo: ok.length ? 'provavel' : ju.length ? 'junto' : 'nao_sei', achados: ok.length ? ok : ju }; });
}
const dizer = L => L.map(([k, e]) => `${DZ[k][0]} ${DZ[k][1](e.efeito)}`).join(', ');
/** Peso por dia da semana, fora da tendência das 3 semanas em volta. */
function semanaPeso() {
  const D = Core.daily(demo ? demo.items : db.items), r = [[], [], [], [], [], [], []]; D.forEach(p => { const V = D.filter(q => q !== p && Math.abs(q.d - p.d) <= 10); if (V.length < 5) return; const n = V.length, mx = V.reduce((s, q) => s + q.d, 0) / n, my = V.reduce((s, q) => s + q.kg, 0) / n, S = V.reduce((s, q) => s + (q.d - mx) ** 2, 0), b = S ? V.reduce((s, q) => s + (q.d - mx) * (q.kg - my), 0) / S : 0; r[new Date(p.ts).getDay()].push(p.kg - my - b * (p.d - mx)); });
  if (r.some(x => x.length < 8)) return null; return r.map((x, i) => { const m = x.reduce((a, b) => a + b, 0) / x.length, s = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1) / x.length); return { i, m, e: 1.65 * s, n: x.length }; });
}
const DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const CAUSA = ['Causa escondida: robustez de Cinelli e Hazlett 2020, a parte do que sobra da ação e do resultado que algo não medido precisaria explicar para zerar o efeito.', 'O que fica igual na comparação: dia da semana, tendência do ano, carga e estresse do dia anterior, e HRV e sono das noites anteriores. Álcool, viagem e doença não estão nos dados e podem pesar.', 'Dia da semana no peso: cada pesagem contra a tendência das pesagens até 10 dias em volta.'];
/** O que mexe com o sono, a HRV e o peso. Só o que tem algum sinal. */
function causas(por) {
  const A = acoes(), S = semanaPeso(), P = A.filter(a => a.tipo === 'provavel'), J = A.filter(a => a.tipo === 'junto'), H = P.filter(a => a.achados.some(([k, e]) => k === 'hrv' && e.efeito < 0)).map(a => AC[a.k][1]), t = H.length ? lista(H) : null, ln = a => linL(AC[a.k][0], dizer(a.achados)), s = bloco('O que mexe com a sua noite', he('p', 'vd1', t ? `${mai1(t)} ${H.length > 1 ? 'baixam' : 'baixa'} a sua HRV.` : 'Ainda não há um efeito claro.'), p1('Cada noite é comparada com noites parecidas. Não é um experimento, então digo provável, nunca certo.', 'mut'));
  if (P.length) s.append(he('h3', '', 'Provável'), ...P.map(ln)); if (J.length) s.append(he('h3', '', 'Andam juntos, causa incerta'), ...J.map(ln));
  if (S) { const mx = S.reduce((a, b) => b.m > a.m ? b : a), mn = S.reduce((a, b) => b.m < a.m ? b : a); s.append(he('h3', '', 'No seu peso'), linL(`${br(mx.m - mn.m)} kg a mais ${mx.i === 0 || mx.i === 6 ? 'no' : 'na'} ${DS[mx.i]} que ${mn.i === 0 || mn.i === 6 ? 'no' : 'na'} ${DS[mn.i]}`, 'Deve ser água, sal e comida. Compare sempre o mesmo dia da semana.')); } por(s);
}
