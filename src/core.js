/* Funções puras: quadros, fórmulas, CSV. Sem DOM, para poder testar no Node. */
const Core = (() => {
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const unhex = s => Uint8Array.from((s.replace(/[^0-9a-f]/gi, '').match(/../g) || []).map(h => parseInt(h, 16)));
  const u16 = (b, i) => b[i] << 8 | b[i + 1];
  const u24 = (b, i) => b[i] << 16 | b[i + 1] << 8 | b[i + 2];
  const u32 = (b, i) => (u16(b, i) * 65536) + u16(b, i + 2);
  const sum = (b, a, z) => { let s = 0; for (let i = a; i <= z; i++) s += b[i]; return s; };
  const G19 = 0x7ffff, G18 = 0x3ffff;

  // ---- Família nova (FFB1/FFB2/FFB3): [seq][len][parte][tipo...][verificação]
  const okSeq = b => b.length === 20 && b[1] > 0 && b[1] <= 48 && b[2] < 3 && (b[19] & 0x1f) === (sum(b, 3, 18) & 0x1f);
  function seqFrame(seq, payload, flags) {
    const f = new Uint8Array(20); f[0] = seq & 255; f[1] = payload.length; f.set(payload.slice(0, 16), 3);
    f[19] = (sum(f, 3, 18) & 0x1f) | (flags || 0); return f;
  }
  const t32 = t => [t >>> 24 & 255, t >>> 16 & 255, t >>> 8 & 255, t & 255];
  const prof4 = p => { const w = Math.min(65535, Math.round((p.kg || 0) * 100)); return [p.h, w >> 8, w & 255, (p.male ? 128 : 0) | Math.min(127, p.age)]; };
  function b1(p, now, offMin, first) { // relógio + perfil; fuso em minutos com bit de sinal
    const o = (offMin < 0 ? 0x8000 : 0) | Math.abs(offMin);
    return [0xb1, ...t32(now), o >> 8, o & 255, 1, ...prof4(p), first ? 0x3f : (p.kg ? 0x2f : 0x2b), 0x13, 0x88, 0];
  }
  const b2 = p => [0xb2, 1, ...prof4(p)];
  const segments = (b, o) => { const r = []; for (let i = 0; i < 10; i++) r.push(u16(b, o + 2 * i) / 10); return r; };
  const segOk = z => !!z && z.length === 10 && z[0] >= 1 && z[5] >= 1 && [1, 2, 3, 4, 6, 7, 8, 9].every(i => z[i] >= 100);
  const ohm1 = z => z >= 200 && z <= 1200 ? z : null;

  class Decoder {
    constructor() { this.family = null; this.rx = null; this.last = null; this.locked = null; this.rep = 0; this.live = false; }
    /** Recebe um quadro e devolve {t:'live'|'settled'|'imp'|'result'|'stored'|'info'|'ack'|'unknown', ...} ou null. */
    feed(b) {
      if (b.length === 8 && b[0] === 0xac && b[1] === 2) return this.ac02(b);
      if (b.length === 20 && b[0] === 0xac && b[1] === 0x27) return this.ac27(b);
      if (b.length === 20 && b[0] === 0xac && (b[1] === 2 || b[1] === 3) && b[2] === 0xff) {
        this.family = 'AC02 composto'; const kg = u16(b, 12) / 10, fat = u16(b, 16) / 10;
        return kg > 5 && kg < 250 ? { t: 'result', kg, fatScale: fat > 0 && fat < 75 ? fat : null } : { t: 'unknown' };
      }
      if (okSeq(b)) return this.seq(b);
      return this.lefu(b);
    }
    ac02(b) {
      if ((sum(b, 2, 6) & 255) !== b[7]) return null;
      this.family = 'AC02';
      if ((b[6] === 0xce || b[6] === 0xca) && !b[4] && !b[5]) {
        const raw = u16(b, 2), kg = raw < 2500 ? raw / 10 : raw / 100; // algumas SWAN mandam em 0,1 kg
        return { t: b[6] === 0xca ? 'settled' : 'live', kg };
      }
      if (b[6] === 0xcb && b[2] === 0xfd && b[3] === 1) return { t: 'imp', ohm: u16(b, 4) };
      if (b[6] === 0xcb && b[2] === 0xfd && b[3] === 0xff) return { t: 'imp', ohm: 0 };
      return { t: 'unknown' };
    }
    ac27(b) {
      if ((b[19] & 0x1f) !== (sum(b, 2, 18) & 0x1f)) return null;
      this.family = 'AC27';
      if (b[18] === 0xd5) return { t: b[2] & 0x80 ? 'settled' : 'live', kg: (u24(b, 3) & G18) / 1000 };
      if (b[18] === 0xd6) return { t: 'result', kg: (u24(b, 8) & G18) / 1000 || null, ohm: u16(b, 4) };
      if (b[18] === 0xd8) return { t: 'stored', ts: u32(b, 3), kg: (u24(b, 8) & G18) / 1000 };
      return { t: 'unknown' };
    }
    seq(b) {
      this.family = 'FFB3';
      let p;
      if (b[1] <= 16) { if (b[2]) return null; p = b.slice(3, 3 + b[1]); }
      else {
        if (b[2] === 0) this.rx = { seq: b[0], len: b[1], parts: [b.slice(3, 19)] };
        else { if (!this.rx || this.rx.seq !== b[0] || b[2] !== this.rx.parts.length) { this.rx = null; return null; } this.rx.parts.push(b.slice(3, 19)); }
        if (this.rx.parts.length * 16 < this.rx.len) return { t: 'part' };
        p = new Uint8Array(this.rx.parts.length * 16); this.rx.parts.forEach((x, i) => p.set(x, i * 16)); p = p.slice(0, this.rx.len); this.rx = null;
      }
      const g = i => (u24(p, i) & G19) / 1000, long = p.length > 16;
      switch (p[0]) {
        case 0xa0: return { t: 'ack' };
        case 0xa1: return { t: 'info', seq: b[0], flags: b[19] & 0xe0, data: hex(p) };
        case 0xa2: if (p.length < 6) return null; { const kg = g(3); if (kg > 0) this.live = true; return { t: p[1] >= 3 ? 'settled' : 'live', kg }; }
        case 0xa3: if (p.length < 5) return null;
          return { t: 'result', resend: !this.live, alg: p[1], kg: g(2), ...(long ? { seg: p.length >= 26 ? segments(p, 6) : null } : { hr: p[5] || null, ohm: p.length >= 8 ? u16(p, 6) : 0 }) };
        case 0xa4: if (p.length < 9) return null;
          return { t: 'stored', ts: u32(p, 1), alg: p[5], kg: g(6), ...(long ? { seg: p.length >= 30 ? segments(p, 10) : null } : { hr: p[9] || null, ohm: p.length >= 12 ? u16(p, 10) : 0 }) };
      }
      return { t: 'unknown' };
    }
    lefu(b) { // variante com tamanho em 2 bytes: [seq][len u16][parte][tipo][...]
      if (b.length < 7 || b.length !== u16(b, 1) + 5) return null;
      if (((sum(b, 4, b.length - 2)) & 0x1f) !== (b[b.length - 1] & 0x1f)) return null;
      this.family = 'FFB3 longa';
      if (b[4] === 0xa2 && b.length >= 11) { const kg = u24(b, 7) / 1000; if (kg > 0) this.live = true; return { t: b[5] === 3 ? 'settled' : 'live', kg }; }
      if (b[4] === 0xa7 && b.length >= 35) return { t: 'result', resend: !this.live, ts: u32(b, 5), alg: b[9], kg: u24(b, 10) / 1000, seg: segments(b, 15) };
      return { t: 'unknown' };
    }
  }

  /** Anúncio das balanças "AAA": dados XOR com o byte alto do id do fabricante. */
  function advert(id, d) {
    if (d.length < 12) return null;
    const p = d.slice(6, 12).map(x => x ^ (id >> 8));
    if ((sum(p, 0, 4) & 0x1f) !== (p[5] & 0x1f)) return null;
    if (p[4] === 0xad) return { t: p[0] & 0x80 ? 'settled' : 'live', kg: (u32(p, 0) & G18) / 1000 };
    if (p[4] === 0xa6) return { t: 'imp', ohm: u16(p, 0), alg: p[3] };
    return null;
  }

  const ac02Frame = (a, b, c, d) => { const f = new Uint8Array([0xac, 2, a, b, c, d, 0xcc, 0]); f[7] = sum(f, 2, 6) & 255; return f; };
  function ac02Hello(p, d) {
    return [ac02Frame(0xf7, 0, 0, 0), ac02Frame(0xfa, 0, 0, 0), ac02Frame(0xfb, p.male ? 1 : 2, p.age, p.h),
      ac02Frame(0xfd, d.getFullYear() - 2000, d.getMonth() + 1, d.getDate()), ac02Frame(0xfc, d.getHours(), d.getMinutes(), d.getSeconds()), ac02Frame(0xfe, 6, 0, 0)];
  }
  function ac27Frame(body, type) { const f = new Uint8Array(20); f[0] = 0xac; f[1] = 0x27; f.set(body, 2); f[18] = type; f[19] = sum(f, 2, 18) & 255; return f; }
  function ac27Hello(p, now, offMin) {
    const w = Math.round((p.kg || 0) * 100), prof = [...t32(now), (offMin / 15) & 255, 0, 0, p.h, w >> 8, w & 255, p.age, p.male ? 1 : 2, 0, 0, 3, 0];
    return [ac27Frame(prof, 0xd0), ac27Frame([1], 0xdf), ac27Frame(prof, 0xd0)];
  }

  // ---- Fórmulas
  const F = Math.fround;
  function round1(v) { v = F(v); const w = Math.trunc(v); let t = F(F(v % 1) * 10); if (F(t % 1) > 0.5) t = F(t + 1); return F(F(Math.trunc(t) / 10) + w); }
  /** O que o fabricante deriva da massa livre de gordura (igual para qualquer fonte de gordura). */
  function derive(kg, fatKg, pct) {
    const ffm = kg - fatKg, water = ffm * 0.733;
    const skPct = round1((water * 0.834 - 2.627) / kg * 100);
    return { fatPct: pct, fatKg, ffm, waterPct: round1(water / kg * 100), skeletalPct: skPct, skeletalKg: skPct / 100 * kg,
      visceral: Math.min(20, Math.max(1, Math.trunc(ffm * -0.029 + fatKg * 0.502 - 0.477))), bmr: Math.trunc(ffm * 21.6 + 370) };
  }
  /** WLA25, 8 eletrodos. Portado do openScale. */
  function wla25(h, rawKg, z) {
    if (!segOk(z)) return null;
    const kg = round1(rawKg), bmi = round1(kg * 10000 / (h * h)), s0 = z[0] * 0.826, s5 = z[5] <= z[0] ? z[5] * 0.826 : s0 - 3;
    const fat = kg * -0.138 + h * 0.164 + bmi * 2.657 + z[2] * -0.053 + z[1] * -0.000491 + s0 * -0.03 + z[4] * -0.127 + z[3] * -0.052
      + z[7] * 0.07 + z[6] * 0.019 + s5 * 0.439 + z[9] * 0.153 + z[8] * 0.07 - 88.052;
    const pct = Math.min(60, Math.max(3, fat / kg * 100));
    return derive(kg, round1(pct / 100 * kg), round1(pct));
  }
  /** Uma impedância só: massa magra por Sun et al. 2003, músculo por Janssen et al. 2000. */
  function sun(p, kg, ohm) {
    const r = p.h * p.h / ohm, ffm = p.male ? -10.68 + 0.65 * r + 0.26 * kg + 0.02 * ohm : -9.53 + 0.69 * r + 0.17 * kg + 0.02 * ohm;
    if (!(ffm > 0 && ffm < kg)) return null;
    const sk = 0.401 * r + (p.male ? 3.825 : 0) - 0.071 * p.age + 5.102;
    return { fatPct: (1 - ffm / kg) * 100, fatKg: kg - ffm, ffm, waterPct: null, skeletalPct: sk / kg * 100, skeletalKg: sk, visceral: null, bmr: Math.trunc(ffm * 21.6 + 370) };
  }
  function compose(e, p) {
    if (!p || !p.h) return null;
    const bmi = e.kg * 10000 / (p.h * p.h);
    let r = null, formula = null;
    if (segOk(e.seg)) { r = wla25(p.h, e.kg, e.seg); formula = 'WLA25'; }
    else if (ohm1(e.ohm)) { r = sun(p, e.kg, e.ohm); formula = 'Sun2003+Janssen2000'; }
    else if (e.fatScale && /^historico da Liti/.test(e.src || '')) { r = derive(e.kg, e.kg * e.fatScale / 100, e.fatScale); formula = 'Liti'; } // a conta do fabricante reproduz o músculo que a Liti mostra
    else if (e.fatScale) { const f = e.kg * e.fatScale / 100; r = { fatPct: e.fatScale, fatKg: f, ffm: e.kg - f, waterPct: null, skeletalPct: null, skeletalKg: null, visceral: null, bmr: null }; formula = 'balanca'; }
    return { bmi, formula: r ? formula : null, ...(r || {}) };
  }

  // ---- CSV
  const COLS = ['data_hora', 'peso_kg', 'imc', 'gordura_pct', 'gordura_kg', 'massa_magra_kg', 'musculo_esqueletico_kg', 'agua_pct', 'gordura_visceral', 'metabolismo_kcal', 'formula', 'impedancia_ohm',
    'z20_tronco', 'z20_braco_e', 'z20_braco_d', 'z20_perna_1', 'z20_perna_2', 'z100_tronco', 'z100_braco_e', 'z100_braco_d', 'z100_perna_1', 'z100_perna_2', 'fc_bpm', 'gordura_balanca_pct', 'algoritmo', 'aparelho', 'fonte', 'cintura_cm'];
  const okCm = v => v >= 40 && v <= 200;
  /** Mesma medida vista por dois caminhos. Pesagem: até 5 min e 0,02 kg. Cintura: mesmo instante e valor. */
  const same = (a, b) => a.cm || b.cm ? a.cm === b.cm && Math.abs(a.ts - b.ts) < 1000 : Math.abs(a.ts - b.ts) < 300000 && Math.abs(a.kg - b.kg) < 0.02;
  const n = (v, d) => v == null || !isFinite(v) ? '' : (+v).toFixed(d);
  const txt = v => String(v || '').replace(/[^\wÀ-ú .-]/g, '').slice(0, 40);
  function toCSV(list, profAt) {
    const rows = [...list].sort((a, b) => a.ts - b.ts).map(e => {
      if (e.cm) return [new Date(e.ts).toISOString(), ...Array(COLS.length - 3).fill(''), e.src || '', n(e.cm, 1)].join(',');
      const c = compose(e, profAt(e)) || {}, z = e.seg || Array(10).fill(null);
      return [new Date(e.ts).toISOString(), n(e.kg, 2), n(c.bmi, 1), n(c.fatPct, 1), n(c.fatKg, 1), n(c.ffm, 1), n(c.skeletalKg, 1), n(c.waterPct, 1), n(c.visceral, 0), n(c.bmr, 0), c.formula || '', n(e.ohm, 0), ...z.map(v => n(v, 1)), n(e.hr, 0), n(e.fatScale, 1), n(e.alg, 0), txt(e.dev), e.src || '', ''].join(',');
    });
    return COLS.join(',') + '\n' + rows.join('\n') + (rows.length ? '\n' : '');
  }
  function fromCSV(text) {
    const L = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/), h = L[0].split(','), at = k => h.indexOf(k);
    if (at('data_hora') < 0 || at('peso_kg') < 0) throw new Error('Este CSV não foi exportado por aqui.');
    const z0 = at('z20_tronco');
    return L.slice(1).filter(Boolean).map(l => {
      const c = l.split(','), v = k => { const x = c[at(k)]; return x === '' || x == null ? null : +x; };
      if (okCm(v('cintura_cm'))) return { ts: Date.parse(c[at('data_hora')]), cm: v('cintura_cm'), src: 'manual' };
      const seg = z0 >= 0 && c[z0] ? c.slice(z0, z0 + 10).map(Number) : null;
      return { ts: Date.parse(c[at('data_hora')]), kg: v('peso_kg'), ohm: v('impedancia_ohm'), seg, hr: v('fc_bpm'), fatScale: v('gordura_balanca_pct'), alg: v('algoritmo'), dev: txt(c[at('aparelho')]), src: (c[at('fonte')] || 'importado').replace(/[^\wà-ú -]/gi, '') };
    }).filter(e => isFinite(e.ts) && (e.cm || e.kg > 5 && e.kg < 400));
  }

  /** Procura um peso conhecido em qualquer posição dos quadros. */
  function findWeight(frames, kg) {
    const hits = new Map();
    frames.forEach(b => { for (let i = 0; i + 1 < b.length; i++) {
      const c = [['u16 BE', b[i] << 8 | b[i + 1]], ['u16 LE', b[i + 1] << 8 | b[i]]];
      if (i + 2 < b.length) c.push(['u24 BE (18 bits)', u24(b, i) & G18]);
      for (const [k, raw] of c) for (const div of [10, 100, 200, 1000]) if (Math.abs(raw / div - kg) <= 0.051) {
        const key = `byte ${i}, ${k}, dividido por ${div}, quadros de ${b.length} bytes`; const h = hits.get(key) || { n: 0, ex: hex(b) }; h.n++; hits.set(key, h);
      }
    } });
    return [...hits].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => `${v.n}x  ${k}\n    ${v.ex}`);
  }
  // ---- Planilha: uma linha por pesagem, id = instante em ms
  const SHEET = [...COLS, 'id'];
  const num = v => v == null || v === '' || !isFinite(v) ? '' : +v;
  const r1 = v => num(v) === '' ? '' : Math.round(v * 10) / 10;
  const serial = ts => (ts - new Date(ts).getTimezoneOffset() * 60000) / 864e5 + 25569;
  function toRow(e, p) {
    if (e.cm) return [serial(e.ts), ...Array(COLS.length - 3).fill(''), e.src || '', e.cm, e.ts];
    const c = compose(e, p) || {}, z = e.seg || Array(10).fill('');
    return [serial(e.ts), Math.round(e.kg * 100) / 100, r1(c.bmi), r1(c.fatPct), r1(c.fatKg), r1(c.ffm), r1(c.skeletalKg), r1(c.waterPct), num(c.visceral), num(c.bmr), c.formula || '', num(e.ohm), ...z, num(e.hr), num(e.fatScale), num(e.alg), txt(e.dev), e.src || '', '', e.ts];
  }
  function fromRow(r, head) {
    const at = k => { const v = r[head.indexOf(k)]; return v === '' || v == null || !isFinite(v) ? null : +v; };
    const ts = at('id'), kg = at('peso_kg'), cm = at('cintura_cm'); if (ts && okCm(cm)) return { ts, cm, src: 'manual', id: ts + '-c' };
    if (!ts || !(kg > 5 && kg < 400)) return null;
    const z0 = head.indexOf('z20_tronco'), seg = z0 >= 0 && r[z0] !== '' && r[z0] != null ? r.slice(z0, z0 + 10).map(Number) : null;
    return { ts, kg, ohm: at('impedancia_ohm'), seg: segOk(seg) ? seg : null, hr: at('fc_bpm'), fatScale: at('gordura_balanca_pct'), alg: at('algoritmo'), dev: txt(r[head.indexOf('aparelho')]), src: String(r[head.indexOf('fonte')] || 'planilha').slice(0, 40), id: ts + '-' + Math.round(kg * 1000) };
  }
  // ---- JSONL: uma linha por pesagem, com tudo que a balança mandou. "medido" vem da balança; "calculado" pode ser refeito.
  const isoLocal = ts => { const o = -new Date(ts).getTimezoneOffset(), a = Math.abs(o), z = n => String(n).padStart(2, '0'); return new Date(ts + o * 60000).toISOString().slice(0, -1) + (o < 0 ? '-' : '+') + z(Math.floor(a / 60)) + ':' + z(a % 60); };
  const nul = v => v === '' || v === undefined ? null : v;
  function toDoc(e, p, raw) {
    if (e.cm) return { formato: 'minha-balanca/1', tipo: 'cintura', id: e.ts, data_hora: isoLocal(e.ts), fonte: e.src || 'manual', cintura_cm: e.cm };
    const c = compose(e, p) || {}, k = v => nul(r1(v));
    return { formato: 'minha-balanca/1', tipo: 'pesagem', id: e.ts, data_hora: isoLocal(e.ts), aparelho: e.dev || null, fonte: e.src || null,
      perfil: p ? { altura_cm: p.h, idade: p.age, sexo: p.male ? 'm' : 'f' } : null,
      medido: { peso_kg: e.kg, impedancia_ohm: nul(e.ohm), segmentos_ohm: segOk(e.seg) ? e.seg : null, fc_bpm: nul(e.hr), gordura_pct: nul(e.fatScale), algoritmo: nul(e.alg) },
      calculado: { formula: c.formula || null, imc: k(c.bmi), gordura_pct: k(c.fatPct), gordura_kg: k(c.fatKg), massa_magra_kg: k(c.ffm), musculo_esqueletico_kg: k(c.skeletalKg), agua_pct: k(c.waterPct), gordura_visceral: nul(num(c.visceral)), tmb_kcal: nul(num(c.bmr)) },
      inicio_sessao: raw ? isoLocal(raw.t0) : null,
      mensagens: raw ? raw.rows.map(q => ({ ms: q[0], canal: q[1], tipo: q[2] || null, peso_kg: nul(q[3]), impedancia_ohm: nul(q[4]), hex: q[5] })) : [] };
  }
  function fromDoc(d) {
    if (d && d.tipo === 'cintura') return d.id > 1e12 && okCm(+d.cintura_cm) ? { ts: +d.id, cm: +d.cintura_cm, src: 'manual', id: d.id + '-c' } : null;
    const m = d && d.medido, n = v => v == null || !isFinite(v) ? null : +v;
    if (!m || !(d.id > 1e12) || !(m.peso_kg > 5 && m.peso_kg < 400)) return null;
    return { ts: +d.id, kg: +m.peso_kg, ohm: n(m.impedancia_ohm), seg: segOk(m.segmentos_ohm) ? m.segmentos_ohm : null, hr: n(m.fc_bpm), fatScale: n(m.gordura_pct), alg: n(m.algoritmo), dev: txt(d.aparelho), src: String(d.fonte || 'json').slice(0, 40), id: d.id + '-' + Math.round(m.peso_kg * 1000) };
  }
  /** Média dos últimos 7 dias em cada ponto. pts: [{t, v}] em ordem. */
  const avg7 = pts => pts.map(p => { const w = pts.filter(q => q.t <= p.t && q.t > p.t - 7 * 864e5); return { t: p.t, v: w.reduce((a, q) => a + q.v, 0) / w.length }; });
  /** Inclinação por semana, mínimos quadrados. Precisa de 4 pontos e 10 dias. */
  function slope(pts) {
    if (pts.length < 4 || pts[pts.length - 1].t - pts[0].t < 10 * 864e5) return null;
    const m = k => pts.reduce((a, p) => a + p[k], 0) / pts.length, mt = m('t'), mv = m('v');
    return pts.reduce((a, p) => a + (p.t - mt) * (p.v - mv), 0) / pts.reduce((a, p) => a + (p.t - mt) ** 2, 0) * 7 * 864e5;
  }
  // ---- Análises. Referências em "Como é calculado", na aba Análise.
  const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };
  const mad = a => { const m = med(a); return 1.4826 * med(a.map(x => Math.abs(x - m))); };
  /** Primeira pesagem de cada dia. */
  function daily(items) {
    const M = new Map(); [...items].filter(e => e.kg).sort((a, b) => a.ts - b.ts).forEach(e => { const d = Math.floor((e.ts - new Date(e.ts).getTimezoneOffset() * 60000) / 864e5); if (!M.has(d)) M.set(d, { d, kg: e.kg, ts: e.ts, e }); });
    return [...M.values()];
  }
  /** Energia guardada: inclinação do peso em 28 dias x 7400 kcal/kg, com intervalo de 95%. */
  function balance(items) {
    const D = daily(items); if (!D.length) return { need: 20, n: 0 };
    const end = D[D.length - 1].d, W = D.filter(x => x.d > end - 28), n = W.length, span = end - W[0].d;
    if (n < 20 || span < 21) return { need: Math.max(20 - n, 22 - span - 1, 1), n };
    const mt = W.reduce((a, x) => a + x.d, 0) / n, my = W.reduce((a, x) => a + x.kg, 0) / n, S = W.reduce((a, x) => a + (x.d - mt) ** 2, 0), b = W.reduce((a, x) => a + (x.d - mt) * (x.kg - my), 0) / S;
    const s = Math.max(0.2, Math.sqrt(W.reduce((a, x) => a + (x.kg - my - b * (x.d - mt)) ** 2, 0) / (n - 2))), B = 7400 * b, ep = Math.hypot(7400 * 1.6 * s / Math.sqrt(S), 0.15 * B);
    return { n, B, lo: B - 1.96 * ep, hi: B + 1.96 * ep };
  }
  function theil(P) { const s = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) s.push((P[j].kg - P[i].kg) / (P[j].d - P[i].d)); const b = med(s); return { b, a: med(P.map(p => p.kg - b * p.d)) }; }
  /** Peso de hoje menos a tendência dos 28 dias anteriores, e o desvio da impedância dos braços e pernas. */
  function offTrend(items) {
    const D = daily(items), prev = i => D.filter((x, j) => j < i && x.d >= D[i].d - 28), F = i => { const P = prev(i); if (P.length < 14) return null; const t = theil(P); return D[i].kg - (t.a + t.b * D[i].d); }, last = D.length - 1;
    if (last < 0) return { need: 15 }; const f = F(last); if (f == null) return { need: 14 - prev(last).length };
    const H = []; for (let i = last - 1; i >= 0 && D[i].d >= D[last].d - 60; i--) { const q = F(i); if (q != null) H.push(q); }
    const kg = D[last].kg, sd = H.length >= 14 ? Math.max(mad(H), 0.005 * kg) : 0.007 * kg, imp = x => segOk(x.e.seg) ? x.e.seg.slice(1, 5).reduce((a, v) => a + Math.log(v), 0) / 4 : null;
    const I = prev(last).map(imp).filter(v => v != null), now = imp(D[last]); let zi = null; if (now != null && I.length >= 10) zi = (now - med(I)) / Math.max(mad(I), 0.01);
    return { f, z: f / sd, zi, ts: D[last].ts, kg };
  }
  /** A medida de cada manhã (4h às 12h): a primeira pesagem ou, se repetida em até 30 min, a última delas. */
  function mornings(items) {
    const M = new Map(); [...items].filter(e => e.kg).sort((a, b) => a.ts - b.ts).forEach(e => { const h = new Date(e.ts).getHours(); if (h < 4 || h >= 12) return; const d = Math.floor((e.ts - new Date(e.ts).getTimezoneOffset() * 60000) / 864e5), x = M.get(d); if (!x) M.set(d, { d, kg: e.kg, ts: e.ts, t0: e.ts }); else if (e.ts - x.t0 <= 18e5) { x.kg = e.kg; x.ts = e.ts; } });
    return [...M.values()];
  }
  const pctl = (a, p) => { const s = [...a].sort((x, y) => x - y), i = p * (s.length - 1), k = Math.floor(i); return s[k] + (i - k) * ((s[k + 1] ?? s[k]) - s[k]); };
  /** Mudança do dia. Tendência: média das manhãs com peso exp(-dias/7), em 42 dias. mt = tendência com o dia menos sem ele. lim = meia faixa entre os percentis 5 e 95 do desvio nas últimas 30 manhãs. */
  function dayShift(items, ts) {
    const D = mornings(items), d = Math.floor((ts - new Date(ts).getTimezoneOffset() * 60000) / 864e5), i = D.findIndex(x => x.d === d); if (i < 0) return D.some(x => x.d < d) ? { tarde: 1 } : null; if (!i) return null;
    const ant = (j, com) => D.filter((x, k) => (k < j || com && k === j) && x.d >= D[j].d - 42), tr = (j, com) => { let a = 0, b = 0; ant(j, com).forEach(x => { const w = Math.exp((x.d - D[j].d) / 7); a += w * x.kg; b += w; }); return a / b; };
    const o = { tot: D[i].kg - D[i - 1].kg, ts: D[i].ts, desde: D[i - 1].ts, ontem: D[i - 1].d === d - 1 }, n = ant(i).length; if (n < 4) return { ...o, falta: 4 - n };
    const R = []; for (let j = i - 1; j >= 0 && R.length < 30; j--) if (ant(j).length >= 4) R.push(D[j].kg - tr(j)); const t = tr(i);
    return { ...o, mt: tr(i, 1) - t, dev: D[i].kg - t, lim: R.length >= 10 ? (pctl(R, .95) - pctl(R, .05)) / 2 : null };
  }
  /** Suor medido: pesagem até 2 h antes e até 90 min depois do treino. 10% da perda é respiração e metabolismo. */
  function sweat(a, items) {
    const t0 = +new Date(a.inicio), t1 = t0 + a.min * 60000, W = items.filter(e => e.kg).sort((x, y) => x.ts - y.ts), pre = W.filter(e => e.ts <= t0 + 6e5 && e.ts >= t0 - 72e5).pop(), pos = W.find(e => e.ts >= t1 - 6e5 && e.ts <= t1 + 54e5 && e !== pre);
    if (!pre || !pos || pos.ts <= pre.ts) return null; const dm = pre.kg - pos.kg; return { l: 0.9 * dm, pct: 100 * dm / pre.kg };
  }
  return { med, mad, daily, balance, offTrend, mornings, dayShift, sweat, same, okCm, isoLocal, toDoc, fromDoc, SHEET, toRow, fromRow, avg7, slope, hex, unhex, Decoder, advert, seqFrame, b1, b2, ac02Hello, ac27Hello, wla25, sun, derive, compose, segOk, ohm1, toCSV, fromCSV, findWeight, okSeq, COLS };
})();
if (typeof module !== 'undefined') module.exports = Core;
