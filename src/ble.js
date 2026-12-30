// ---- Registro
const lines = [], frames = [], t0 = Date.now();
let drawT = null;
function log(s) { lines.push(((Date.now() - t0) / 1000).toFixed(2).padStart(7) + ' ' + s); if (lines.length > 4000) lines.splice(0, 1000); if (!drawT) drawT = setTimeout(() => { drawT = null; const el = $('log'); el.textContent = lines.slice(-300).join('\n'); el.scrollTop = el.scrollHeight; }, 200); }
const say = s => { $('state').textContent = s; };
const showKg = v => { $('kg').textContent = v == null ? '0,0' : br(v); $('kg').parentNode.classList.toggle('off', v == null); };

// ---- Bluetooth
const full = s => typeof s === 'string' && s.length > 8 ? s : `0000${(+s).toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;
const short = u => /^0000....-0000-1000-8000-00805f9b34fb$/i.test(u) ? u.slice(4, 8) : u;
const SVC = [0xffb0, 0x180a, 0x180f, 0x181b, 0x181d, 0xfff0, 0xffe0, 0xffd0, 0xfee0, 0x1530, 0x1a10, 0xae00, 0xfd50, '00001530-1212-efde-1523-785feabcd123'].map(full);
const NAMES = ['Liti', 'LITI', 'MY_SCALE', 'SWAN', 'swan', 'icomon', 'ICOMON', 'AAA', 'YG', 'Welland', 'WELLAND', 'Smart', 'Body', 'Fitdays', 'FI20', 'F4', 'Lescale'];
let sess = null, chain = Promise.resolve();
const gatt = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; }; // uma operação por vez
const wait = ms => new Promise(r => setTimeout(r, ms));
const bytes = v => new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));

function ingest(s, r, b, from) {
  if (!r) return;
  if (r.t === 'live') { if (r.kg > 0) { if (r.kg > 5 && !s.saved && !anel && s.fez) abreAnel(s); showKg(r.kg); if (!s.saved && s.kg == null) etapa('peso'); } if (r.kg < 5 && s.saved) { s.saved = false; s.kg = s.ohm = null; } return; }
  if (r.t === 'settled') { if (!(r.kg > 5)) return; if (!s.saved && s.kg == null) { if (!anel && s.fez) abreAnel(s); s.kg = r.kg; s.lockAt = Date.now(); showKg(r.kg); etapa('trava'); clearTimeout(s.timer); s.timer = setTimeout(() => finish(s), 40000); } else if (!s.saved) s.kg = r.kg; if (s.ohm != null) finish(s); return; }
  if (r.t === 'imp') { if (r.ohm > 0 && !s.saved) { s.ohm = r.ohm; if (s.kg != null) finish(s); } return; }
  if (r.t === 'stored') { if (r.kg > 5 && r.ts > 1577836800 && r.ts * 1000 < Date.now() + 864e5) add({ ts: r.ts * 1000, kg: r.kg, ohm: Core.ohm1(r.ohm), seg: Core.segOk(r.seg) ? r.seg : null, hr: r.hr || null, alg: r.alg, dev: s.dev.name, src: 'memoria da balanca' }, true) && keepRaw(r.ts * 1000, s, s.raw.filter(q => q[5].slice(0, 2) === s.raw[s.raw.length - 1][5].slice(0, 2)).slice(-3), 0); return; }
  if (r.t === 'result') {
    if (r.resend) { log('resultado repetido de uma pesagem anterior, sem horário: ignorado'); return; }
    if (s.saved) return;
    if (r.kg > 5) s.kg = r.kg; if (s.kg == null) return;
    s.ohm = r.ohm || s.ohm; s.seg = r.seg; s.hr = r.hr; s.alg = r.alg; s.fatScale = r.fatScale; finish(s);
  }
}
function finish(s) {
  clearTimeout(s.timer); if (s.saved || s.kg == null) return; s.saved = s.fez = true;
  const e = { ts: Date.now(), kg: s.kg, ohm: Core.ohm1(s.ohm), seg: Core.segOk(s.seg) ? s.seg : null, hr: s.hr || null, alg: s.alg, dev: s.dev.name, fatScale: s.fatScale || null, src: 'ao vivo' };
  log(`PESAGEM ${JSON.stringify(e)}`); add(e, false); keepRaw(e.ts, s, s.raw, 4000); showKg(e.kg);
  pronto(s, e); s.kg = s.ohm = s.seg = s.hr = s.fatScale = null;
}
const raw = (s, ch, r, b) => { s.raw.push([Date.now() - s.t0, ch, r ? r.t : '', r && r.kg != null ? r.kg : '', r && r.ohm != null ? r.ohm : '', Core.hex(b)]); if (s.raw.length > 3000) s.raw.shift(); };
/** Guarda as mensagens da sessão junto da pesagem. Espera um pouco para pegar as que chegam depois do resultado. */
function keepRaw(ts, s, rows, ms) {
  setTimeout(() => { (db.raw = db.raw || []).push({ ts, t0: s.t0, rows: rows.slice() }); if (rows === s.raw) s.raw = []; while (db.raw.length > 400) db.raw.shift(); save(); Drive.push(); }, ms);
}
function add(e, quiet) {
  const same = x => Core.same(x, e);
  if (db.items.some(same) || (db.gone || []).some(same)) return false;
  e.id = e.ts + '-' + (e.cm ? 'c' : Math.round(e.kg * 1000)); db.items.push(e); save(); render(); Drive.push();
  if (quiet) { recado = 'Também recuperei uma pesagem que estava na memória da balança.'; }
  return true;
}

async function writeTo(ch, f, tag) {
  try { await gatt(() => ch.writeValueWithResponse && ch.properties.write ? ch.writeValueWithResponse(f) : ch.writeValueWithoutResponse && !ch.properties.write ? ch.writeValueWithoutResponse(f) : ch.writeValue(f)); log(`tx ${short(ch.uuid)} ${Core.hex(f)} ${tag}`); return true; }
  catch (e) { log(`tx ${short(ch.uuid)} falhou: ${e.message} ${tag}`); return false; }
}
const now = () => Math.floor(Date.now() / 1000), off = () => -new Date().getTimezoneOffset();
async function hello(s, kind) {
  if (s.hello || !s.w) return; s.hello = kind;
  const p = profAt(); if (!p) return;
  if (kind === 'FFB3') {
    const fl = s.flags || 0;
    for (const [pl, tag] of [[() => Core.b1(p, now(), off(), true), 'B1 perfil'], [() => Core.b2(p), 'B2 usuario'], [() => Core.b1(p, now(), off(), false), 'B1 perfil']])
      if (!await writeTo(s.w, Core.seqFrame(s.seq++, Uint8Array.from(pl()), fl), tag)) return;
  } else for (const f of kind === 'AC27' ? Core.ac27Hello(p, now(), off()) : Core.ac02Hello(p, new Date())) if (!await writeTo(s.w, f, kind + ' perfil')) return;
}
function onFrame(s, ch, b) {
  if (s.cancel) return; s.rxAt = Date.now(); const r = s.dec.feed(b); frames.push(b); if (frames.length > 3000) frames.shift();
  raw(s, short(ch), r, b);
  log(`rx ${short(ch)} ${Core.hex(b)}${r ? ' ' + r.t + (r.kg ? ' ' + r.kg + 'kg' : '') + (r.ohm ? ' ' + r.ohm + 'ohm' : '') + (r.seg ? ' ' + r.seg.join('/') : '') : ''}`);
  s.got = true;
  if (r) {
    if (r.t === 'info') { s.flags = r.flags; if (s.w) writeTo(s.w, Core.seqFrame(s.seq++, Uint8Array.from([0xb0, r.seq, 0]), r.flags), 'B0 ok').then(() => hello(s, 'FFB3')); }
    else if (s.dec.family === 'FFB3' && r.t === 'live') hello(s, 'FFB3');
    else if (s.dec.family === 'AC27') hello(s, 'AC27');
    else if (s.dec.family === 'AC02') hello(s, 'AC02');
    // Resultados e pesagens guardadas NÃO são confirmados: assim a balança ainda os entrega ao app da Liti.
  }
  ingest(s, r, b, ch);
}
async function service(s, svc) {
  const chs = await gatt(() => svc.getCharacteristics());
  log(`serviço ${short(svc.uuid)}: ${chs.map(c => short(c.uuid) + '[' + ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(k => c.properties[k]).join(',') + ']').join(' ')}`);
  chs.forEach(c => { if (short(c.uuid) === 'ffb1') s.w = c; if (short(c.uuid) === 'ffb3') s.third = true; });
  chs.sort((a, b) => (short(b.uuid) === 'ffb3') - (short(a.uuid) === 'ffb3')); // ffb3 primeiro
  for (const c of chs) {
    if (c.properties.notify || c.properties.indicate) {
      c.addEventListener('characteristicvaluechanged', ev => onFrame(s, c.uuid, bytes(ev.target.value)));
      try { await gatt(() => c.startNotifications()); log(`ouvindo ${short(c.uuid)}`); } catch (e) { log(`ouvir ${short(c.uuid)} falhou: ${e.message}`); }
    }
  }
  return chs;
}
async function connect(all) {
  if (!navigator.bluetooth) { pediuBt = true; tab('pesar'); return; }
  if (!db.profile) { tab('pesar'); $('perfil').hidden = false; $('p-h').focus(); recado = 'Preencha o perfil primeiro.'; say(recado); return; }
  if (sess) solta(sess); // cada pesagem começa numa conexão nova
  let dev;
  try {
    const opt = all ? { acceptAllDevices: true, optionalServices: SVC } : { filters: [{ services: [SVC[0]] }, ...NAMES.map(namePrefix => ({ namePrefix }))], optionalServices: SVC };
    if (/Chrome\//.test(navigator.userAgent)) opt.optionalManufacturerData = [0xa0ac, 0x28ac, 0x27ac, 0x02ac, 0x20ca, 0x11ca];
    recado = ''; say('Escolha a balança na lista.'); dev = await navigator.bluetooth.requestDevice(opt);
  } catch (e) { log(`escolha: ${e.name} ${e.message}`); fechaAnel(e.name === 'NotFoundError' ? 'Nenhuma balança escolhida. Se ela não apareceu, use "Mostrar todos os aparelhos" em Ajustes.' : `O Bluetooth respondeu: ${e.name}: ${e.message}`); return; }
  const s = sess = { dev, dec: new Core.Decoder(), seq: 0, kg: null, ohm: null, saved: false, raw: [], t0: Date.now() };
  log(`==== aparelho "${dev.name || 'sem nome'}" | ${navigator.userAgent}`); demo = null; $('perfil').hidden = true; abreAnel(s);
  dev.addEventListener('gattserverdisconnected', () => { log('desconectou'); if (s.cancel) return; if (s.kg != null) finish(s); else if (anel && anel.s === s && !s.saved) fechaAnel(s.fez ? '' : 'A balança desligou antes de travar o peso. Toque nela com o pé e tente de novo.'); });
  try {
    dev.addEventListener('advertisementreceived', ev => { try { ev.manufacturerData && ev.manufacturerData.forEach((v, id) => { const b = bytes(v), k = id + Core.hex(b); if (k === s.lastAdv || s.cancel) return; s.lastAdv = k; frames.push(b); const r = Core.advert(id, b); raw(s, 'anuncio ' + id.toString(16).padStart(4, '0'), r, b); log(`anuncio id=${id.toString(16).padStart(4, '0')} ${Core.hex(b)}${r ? ' ' + JSON.stringify(r) : ''}`); ingest(s, r, b, 'adv'); }); } catch (e) { log('anuncio: ' + e.message); } });
    if (dev.watchAdvertisements) dev.watchAdvertisements().then(() => log('ouvindo anúncios'), e => log('anúncios indisponíveis: ' + e.message));
  } catch (e) { log('anúncios: ' + e.message); }
  let srv = null, why = '';
  for (let i = 0; i < 3 && !srv && !s.cancel; i++) try { srv = await dev.gatt.connect(); } catch (e) { why = `${e.name}: ${e.message}`; log(`conexão ${i + 1}: ${why}`); await wait(600); }
  if (s.cancel) { try { dev.gatt.disconnect(); } catch (_) {} return; }
  if (!srv) { s.cancel = true; fechaAnel(`Não consegui conectar. Outro app pode estar usando a balança: feche o da Liti e o beacio, acorde a balança com o pé e tente de novo. (${why})`); return; }
  s.rxAt = Date.now(); log('conectado');
  let main = null;
  try { main = await gatt(() => srv.getPrimaryService(SVC[0])); await service(s, main); if (anel && anel.k === 'conectando') etapa('conectada'); } catch (e) { log('FFB0: ' + e.message); s.why = e.message; }
  if (main && s.w) { // sem quadros, tenta os cumprimentos das famílias antigas
    setTimeout(() => { if (!s.got && dev.gatt.connected) hello(s, s.third ? 'FFB3' : 'AC02'); }, 4000);
    if (!s.third) setTimeout(() => { if (!s.got && dev.gatt.connected) { s.hello = null; hello(s, 'AC27'); } }, 9000);
  }
  let others = [];
  try { others = await gatt(() => srv.getPrimaryServices()); } catch (e) { log('lista de serviços: ' + e.message); for (const u of SVC.slice(1)) try { others.push(await gatt(() => srv.getPrimaryService(u))); } catch (_) {} }
  for (const o of others) if (o.uuid !== SVC[0]) try {
    const chs = await service(s, o);
    if (short(o.uuid) === '180a') for (const c of chs) if (['2a24', '2a26', '2a27', '2a28', '2a29'].includes(short(c.uuid)) && c.properties.read) try { const b = bytes(await gatt(() => c.readValue())); log(`info ${short(c.uuid)} "${new TextDecoder().decode(b)}"`); } catch (_) {}
  } catch (e) { log(`serviço ${short(o.uuid)}: ${e.message}`); }
  if (!main && !s.cancel && !s.got) desiste(s.w || others.length ? 'Conectei, mas não li os dados da balança. Copie o registro em Ajustes.' : 'Este aparelho não parece ser a balança.');
}

