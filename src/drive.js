// ---- Google Drive: login no navegador, escopo drive.file (só arquivos criados por este site)
const CLIENT_ID = ''; // ID público do cliente OAuth. Vem de client_id.txt no build.
const Drive = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.file', SH = 'https://sheets.googleapis.com/v4/spreadsheets', DR = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', TAB = 'Pesagens';
  let token = null, until = 0, last = 0, busy = null, msg = '';
  const cid = () => CLIENT_ID || db.cid || '', pending = () => db.items.filter(e => !e.up || !e.js).length + (db.gone || []).filter(g => !g.up).length;
  const colName = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const LAST = colName(Core.SHEET.length - 1);
  const loadG = () => window.google && google.accounts && google.accounts.oauth2 ? Promise.resolve() : loadG.p || (loadG.p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { loadG.p = null; no(new Error('Não consegui abrir o login do Google. Veja a conexão.')); }; document.head.append(s); }));
  async function api(url, method, body, asText) {
    const lim = new AbortController(), rl = setTimeout(() => lim.abort(), body instanceof Blob ? 9e4 : 3e4); // sem prazo, uma conexão que cai deixava a tela em "Salvando" para sempre
    try { return await pede(url, method, body, asText, lim.signal); } catch (e) { throw lim.signal.aborted ? new Error('O Google demorou a responder. Toque em Atualizar para tentar de novo.') : e; } finally { clearTimeout(rl); }
  }
  async function pede(url, method, body, asText, signal) {
    const r = await fetch(url, { signal, method: method || 'GET', headers: { Authorization: 'Bearer ' + token, ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}) }, body: body ? body instanceof Blob ? body : JSON.stringify(body) : undefined });
    if (r.ok) return r.status === 204 ? null : asText ? r.text() : r.json();
    let m = ''; try { m = (await r.json()).error.message; } catch (_) {}
    if (r.status === 401) token = null;
    throw Object.assign(new Error(r.status === 401 ? 'O login expirou. Toque para entrar de novo.' : r.status === 403 && /has not been used|disabled/i.test(m) ? 'Falta ativar a API do Google Sheets ou do Drive no seu projeto do Google.' : `O Google respondeu ${r.status}. ${m}`), { status: r.status });
  }
  function signIn() { // precisa vir de um toque
    return new Promise((ok, no) => {
      setTimeout(() => no(new Error('O login não terminou. Toque em Atualizar para tentar de novo.')), 18e4);
      const c = google.accounts.oauth2.initTokenClient({ client_id: cid(), scope: SCOPE, prompt: '',
        callback: r => { if (r.error) return no(new Error('O Google não liberou o acesso: ' + (r.error_description || r.error))); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(new Error('Faltou marcar a permissão do Drive no login.')); token = r.access_token; until = Date.now() + (r.expires_in - 60) * 1000; ok(); },
        error_callback: e => no(new Error(e.type === 'popup_closed' ? 'Login cancelado.' : e.type === 'popup_failed_to_open' ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site.' : 'O login do Google falhou.')) });
      c.requestAccessToken();
    });
  }
  const MARK = v => `appProperties has { key='minhaBalanca' and value='${v}' } and trashed=false`;
  const first = async v => { const l = await api(`${DR}?q=${encodeURIComponent(MARK(v))}&fields=files(id)&orderBy=createdTime`); return l.files && l.files[0] && l.files[0].id; };
  const alive = async id => { if (!id) return false; try { return !(await api(`${DR}/${id}?fields=id,trashed`)).trashed; } catch (e) { if (e.status !== 404) throw e; return false; } };
  async function folder(key, mark, name, parent) {
    if (await alive(db[key])) return db[key];
    const id = await first(mark) || (await api(`${DR}?fields=id`, 'POST', { name, mimeType: 'application/vnd.google-apps.folder', appProperties: { minhaBalanca: mark }, ...(parent ? { parents: [parent] } : {}) })).id;
    db[key] = id; save(); return id;
  }
  async function sheet(dir) {
    if (await alive(db.sheet)) return db.sheet;
    let id = await first('planilha');
    if (!id) {
      id = (await api(`${DR}?fields=id`, 'POST', { name: 'Resumo das pesagens', mimeType: 'application/vnd.google-apps.spreadsheet', parents: [dir], appProperties: { minhaBalanca: 'planilha' } })).id;
      db.fresh = id; save();
    }
    if (db.fresh === id) { // planilha nova, ou criação que parou no meio
      const g = await api(`${SH}/${id}?fields=sheets.properties(sheetId,title)`), s = g.sheets[0].properties, rg = (r0, r1, c0, c1) => ({ sheetId: s.sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 });
      const fmt = (range, f, what) => ({ repeatCell: { range, cell: { userEnteredFormat: f }, fields: 'userEnteredFormat.' + what } }), n = Core.SHEET.length;
      await api(`${SH}/${id}:batchUpdate`, 'POST', { requests: [
        { updateSpreadsheetProperties: { properties: { locale: 'pt_BR', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }, fields: 'locale,timeZone' } },
        { updateSheetProperties: { properties: { sheetId: s.sheetId, title: TAB, gridProperties: { frozenRowCount: 1, rowCount: 1000, columnCount: n } }, fields: 'title,gridProperties(frozenRowCount,rowCount,columnCount)' } },
        fmt(rg(1, undefined, 0, 1), { numberFormat: { type: 'DATE_TIME', pattern: 'dd/mm/yyyy hh:mm' } }, 'numberFormat'),
        fmt(rg(1, undefined, n - 1, n), { numberFormat: { type: 'NUMBER', pattern: '0' } }, 'numberFormat'),
        fmt(rg(0, 1, 0, n), { textFormat: { bold: true } }, 'textFormat')] });
      await api(`${SH}/${id}/values/${TAB}!A1:${LAST}1?valueInputOption=RAW`, 'PUT', { values: [Core.SHEET] });
      delete db.fresh;
    }
    if (db.sheet && db.sheet !== id) db.items.forEach(e => delete e.up);
    db.sheet = id; save(); return id;
  }
  // ---- JSONL: um arquivo por ano, uma linha por pesagem. É a fonte; a planilha é só um resumo refeito a partir dele.
  // O Drive não tem append: baixa, faz o backup, acrescenta e envia de novo. "js" = enviada, "ok" = conferida numa leitura posterior.
  const same = Core.same, year = e => String(new Date(e.ts).getFullYear());
  async function upload(meta, text, id) {
    const B = 'balanca' + Math.random().toString(36).slice(2), part = (t, s) => `--${B}\r\nContent-Type: ${t}; charset=UTF-8\r\n\r\n${s}\r\n`;
    const w = await api(`${UP}${id ? '/' + id : ''}?uploadType=multipart&fields=id,size`, id ? 'PATCH' : 'POST', new Blob([part('application/json', JSON.stringify(meta)), part('application/x-ndjson', text), `--${B}--`], { type: 'multipart/related; boundary=' + B }));
    if (+w.size !== new Blob([text]).size) throw new Error('O Drive gravou o arquivo ' + (meta.name || '') + ' incompleto. Nada foi descartado do celular; tente de novo.');
    return w;
  }
  const listed = async mark => { const l = await api(`${DR}?q=${encodeURIComponent(MARK(mark))}&fields=files(id,appProperties)&orderBy=createdTime&pageSize=100`), o = {}; (l.files || []).forEach(f => { const a = f.appProperties || {}; if (a.ano && !o[a.ano]) o[a.ano] = { id: f.id, dia: a.dia }; }); return o; };
  const parse = text => { const o = { lines: [], extra: [] }; for (const s of text.split('\n')) { if (!s.trim()) continue; let doc = null, e = null; try { doc = JSON.parse(s); e = Core.fromDoc(doc); } catch (_) {} if (!e) o.extra.push(s); else if (!o.lines.some(x => same(x.e, e))) o.lines.push({ s, e, raw: (doc.mensagens || []).length }); } return o; }; // linha que não entendo fica como está
  const text = id => api(`${DR}/${id}?alt=media`, 'GET', null, true);
  async function readYears() {
    const main = await listed('jsonl'), bak = await listed('backup'), day = await listed('d-1'), out = {};
    for (const y of new Set([...Object.keys(main), ...Object.keys(bak), ...Object.keys(day)])) {
      const o = { id: main[y] && main[y].id, bak: bak[y], day: day[y], was: '', lines: [], extra: [] };
      if (o.id) { o.was = await text(o.id); Object.assign(o, parse(o.was)); }
      if (!o.lines.length) for (const c of [bak[y], day[y]]) if (c && !o.lines.length) { const b = parse(await text(c.id)); if (b.lines.length) { o.lines = b.lines; o.fix = 1; log(`drive: ${y} recuperado do backup`); } }
      out[y] = o;
    }
    return out;
  }
  /** Grava as cópias de segurança e confere o tamanho. Só depois disso o arquivo principal é trocado. */
  async function backup(dir, y, f) {
    if (!f.was || !parse(f.was).lines.length) return; // não troca um backup bom por um arquivo vazio ou estragado
    const today = Core.isoLocal(Date.now()).slice(0, 10), put = (c, mark, name, extra) => upload({ name, mimeType: 'application/x-ndjson', appProperties: { minhaBalanca: mark, ano: y, ...extra }, ...(c ? {} : { parents: [dir] }) }, f.was, c && c.id);
    if (!f.day || f.day.dia !== today) await put(f.day, 'd-1', `pesagens-${y}.d-1.jsonl`, { dia: today });
    await put(f.bak, 'backup', `pesagens-${y}.backup.jsonl`, {});
  }
  async function docs(dir) {
    const files = await readYears(); if (!db.profile) db.profile = achaPerfil(files);
    const gone = db.gone || [], seen = Object.values(files).flatMap(f => f.lines), any = seen.length > 0, dirty = new Set();
    for (const y in files) { const f = files[y], n = f.lines.length; f.lines = f.lines.filter(x => !gone.some(g => same(g, x.e))); if (f.lines.length < n || f.fix) dirty.add(y); }
    // conferida antes e sumiu do arquivo: foi apagada em outro aparelho
    if (any) db.items = db.items.filter(e => !e.ok || seen.some(x => same(x.e, e))); else db.items.forEach(e => { delete e.ok; delete e.js; });
    const sent = [], check = [];
    for (const { e } of Object.values(files).flatMap(f => f.lines)) if (!db.items.some(x => same(x, e))) db.items.push({ ...e, js: 1, ok: 1 });
    for (const e of db.items) {
      const y = year(e), r = (db.raw || []).find(x => x.ts === e.ts), f = files[y], at = f && f.lines.find(x => same(x.e, e));
      if (at && (at.raw || !r)) { check.push([e, r]); continue; }
      if (e.kg && !r && Date.now() - e.ts < 8000) continue; // as últimas mensagens ainda estão chegando
      const o = f || (files[y] = { id: null, lines: [], extra: [] }), line = { s: JSON.stringify(Core.toDoc(e, profAt(e), r)), e, raw: r ? r.rows.length : 0 };
      if (at) o.lines[o.lines.indexOf(at)] = line; else o.lines.push(line);
      dirty.add(y); sent.push(e);
    }
    for (const y of dirty) {
      const f = files[y]; f.lines.sort((a, b) => a.e.ts - b.e.ts);
      await backup(dir, y, f);
      await upload({ name: `pesagens-${y}.jsonl`, mimeType: 'application/x-ndjson', ...(f.id ? {} : { parents: [dir], appProperties: { minhaBalanca: 'jsonl', ano: y } }) }, f.lines.map(x => x.s).concat(f.extra).join('\n') + '\n', f.id);
    }
    sent.forEach(e => { e.js = 1; }); gone.forEach(g => { g.up = 1; });
    const drop = new Set(check.map(([e, r]) => { e.js = e.ok = 1; return r; })); // o bruto só sai do celular depois de relido no Drive
    if (db.raw) db.raw = db.raw.filter(r => !drop.has(r) && db.items.some(e => e.ts === r.ts));
    save(); return any;
  }
  // ---- Perfil e metas: guardados na própria pasta, para outro aparelho (ou o app da tela inicial) não pedir de novo. Vale o mais recente.
  function achaPerfil(files) { // sem perfil salvo na pasta, usa o que foi gravado com a última pesagem
    let b = null; for (const { s, e } of Object.values(files).flatMap(f => f.lines)) if (e.kg && (!b || e.ts > b.ts)) { const p = JSON.parse(s).perfil; if (p && p.altura_cm && p.idade && p.sexo) b = { ts: e.ts, h: p.altura_cm, y: new Date(e.ts).getFullYear() - p.idade, s: p.sexo }; }
    return b && { h: b.h, y: b.y, s: b.s, g: null, gc: null, gv: null, der: 1 };
  }
  async function perfil(top) {
    const a = (await api(`${DR}/${top}?fields=appProperties`)).appProperties || {}; await semana(top, a); const v = (a.perfil || '').split('|'), r = v.length === 7 && +v[0] > 0 ? { h: +v[0], y: +v[1], s: v[2], g: +v[3] || null, gc: +v[4] || null, gv: +v[5] || null, at: +v[6] || 0 } : null, p = db.profile;
    if (r && (!p || p.der || r.at > (p.at || 0))) { db.profile = r; save(); return; }
    if (!p || p.der) return;
    const t = [p.h, p.y, p.s, p.g || '', p.gc || '', p.gv || '', p.at || 0].join('|');
    if (t !== a.perfil && (!r || (p.at || 0) > r.at)) await api(`${DR}/${top}`, 'PATCH', { appProperties: { perfil: t } });
  }
  /** Minutos planejados: vale o que foi mudado por último, em qualquer aparelho. "x" é a volta ao calendário. */
  async function semana(top, a) {
    const r = /^x\|/.test(a.semana || '') ? { x: 1, at: parseInt(a.semana.slice(2), 36) } : semLe(a.semana), at = db.sem ? db.sem.at : db.semx || 0;
    if (r && r.at > at) { if (r.x) { db.sem = null; db.semx = r.at; } else db.sem = r; save(); } else if (at && (!r || at > r.at)) await api(`${DR}/${top}`, 'PATCH', { appProperties: { semana: db.sem ? semTexto(db.sem) : 'x|' + at.toString(36) } });
  }
  // ---- Acesso ao Garmin: fica no Drive, então só aparece depois do login desta conta
  async function access(top) {
    const f = await first('garmin'), g = db.gm;
    if (g && g.tok && !g.kept) { await upload({ name: 'acesso-garmin.json', mimeType: 'application/json', ...(f ? {} : { parents: [top], appProperties: { minhaBalanca: 'garmin' } }) }, JSON.stringify({ repo: g.repo, tok: g.tok }), f); db.gm.kept = 1; save(); }
    else if (f && !(g && g.tok)) { let a = null; try { a = JSON.parse(await text(f)); } catch (_) {} if (a && a.repo && a.tok) { db.gm = { repo: a.repo, tok: a.tok, kept: 1 }; save(); } }
    else if (!f && g && g.kept) { delete db.gm; save(); } // desligado em outro aparelho
  }
  async function forget() { const f = await first('garmin'); if (f) await api(`${DR}/${f}`, 'PATCH', { trashed: true }); }
  // ---- Planilha de resumo
  async function sync() {
    const top = await folder('dir', 'pasta', 'Minha balança'), id = await sheet(top), any = await docs(top); await perfil(top); await access(top);
    const g = await api(`${SH}/${id}?fields=sheets.properties(sheetId,title)`), tb = g.sheets.find(x => x.properties.title === TAB); if (!tb) throw new Error('Não achei a aba "Pesagens" na planilha. Volte o nome original.');
    const got = await api(`${SH}/${id}/values/${TAB}!A1:ZZ?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`), rows = got.values || [], head = rows[0] || [];
    if (head.indexOf('id') < 0 || head.indexOf('peso_kg') < 0 || head.indexOf('cintura_cm') < 0) throw new Error('O cabeçalho da planilha mudou. Volte as colunas "peso_kg", "cintura_cm" e "id" ao nome original.');
    const remote = rows.map((r, i) => i ? Object.assign(Core.fromRow(r, head) || {}, { row: i }) : {}).filter(e => e.ts), wiped = db.gone || [];
    if (!any) for (const { row, ...e } of remote) if (!db.items.some(x => same(x, e)) && !wiped.some(x => same(x, e))) db.items.push(e); // JSONL sumiu: recupera do resumo
    const kept = remote.filter(r => db.items.some(e => same(e, r))), dead = remote.filter(r => !kept.includes(r));
    if (dead.length) await api(`${SH}/${id}:batchUpdate`, 'POST', { requests: dead.map(x => x.row).sort((a, b) => b - a).map(i => ({ deleteDimension: { range: { sheetId: tb.properties.sheetId, dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } })) });
    const send = db.items.filter(e => !kept.some(r => same(r, e))).sort((a, b) => a.ts - b.ts);
    if (send.length) { // respeita a ordem das colunas, mesmo se você reordenar ou acrescentar
      const values = send.map(e => { const v = Core.toRow(e, profAt(e)); return head.map(h => { const i = Core.SHEET.indexOf(h); return i < 0 ? null : v[i]; }); });
      await api(`${SH}/${id}/values/${TAB}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values });
    }
    if ((send.length || db.arr !== 1) && db.items.length) { // linhas novas herdam o formato do cabeçalho: devolve a data e a ordem
      const c = head.indexOf('data_hora'), i = head.indexOf('id'), sid = tb.properties.sheetId, col = (k, f, w) => ({ repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: k, endColumnIndex: k + 1 }, cell: { userEnteredFormat: f }, fields: 'userEnteredFormat.' + w } });
      if (c >= 0) await api(`${SH}/${id}:batchUpdate`, 'POST', { requests: [col(c, { numberFormat: { type: 'DATE_TIME', pattern: 'dd/mm/yyyy hh:mm' } }, 'numberFormat'), col(i, { numberFormat: { type: 'NUMBER', pattern: '0' } }, 'numberFormat'),
        ...(db.arr === 1 ? [] : [{ repeatCell: { range: { sheetId: sid, startRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: false } } }, fields: 'userEnteredFormat.textFormat.bold' } }]), { sortRange: { range: { sheetId: sid, startRowIndex: 1 }, sortSpecs: [{ dimensionIndex: c, sortOrder: 'ASCENDING' }] } }] });
      db.arr = 1;
    }
    db.items.forEach(e => { e.up = 1; }); save();
    try { await comer(top, id, g.sheets.map(x => x.properties.title)); delete db.nuterr; } catch (e) { db.nuterr = 'Não consegui ler a comida na planilha. ' + e.message; log('comida: ' + e.message); } save(); return send.length;
  }
  /** A comida vem antes de tudo: é o que ele abre para ver, e não depende de as pesagens terminarem. Só leitura; a gravação fica em comer(). */
  async function comidaJa() {
    const id = db.sheet || await first('planilha'), A = Object.values(Nut.TABS); if (!id) return;
    const r = await api(`${SH}/${id}/values:batchGet?${A.map(n => 'ranges=' + encodeURIComponent(`'${n}'`)).join('&')}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`), T = {}; A.forEach((n, i) => { T[n] = (r.valueRanges[i] || {}).values || []; });
    db.nut = { ...T, at: Date.now() }; db.on = 1; save(); render();
  }
  // ---- Comida: o Claude escreve nas abas da planilha; o site lê, acrescenta os toques em "Comi isso" e guarda cópia
  async function comer(top, id, abas) {
    const A = Object.values(Nut.TABS).filter(n => abas.includes(n)); if (!A.length) return; const R = Nut.TABS.ref, url = `${SH}/${id}/values`;
    const le = async () => { const r = await api(`${url}:batchGet?${A.map(n => 'ranges=' + encodeURIComponent(`'${n}'`)).join('&')}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`), o = {}; A.forEach((n, i) => { o[n] = (r.valueRanges[i] || {}).values || []; }); return o; };
    let T = await le(); const h = (T[R] && T[R][0] || []).map(Nut.sem), c = h.indexOf('id'), fila = db.nutq || [];
    if (fila.length && c >= 0) { // respeita a ordem das colunas e não repete o que já chegou
      const novos = fila.filter(r => !T[R].some(x => String(x[c]) === r[r.length - 1])); if (novos.length) { await api(`${url}/${encodeURIComponent(`'${R}'`)}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values: novos.map(r => h.map(k => { const i = Nut.COL.indexOf(k); return i < 0 ? null : r[i]; })) }); T = await le(); }
      const tem = new Set(T[R].map(x => String(x[c]))); db.nutq = (db.nutq || []).filter(r => !tem.has(r[r.length - 1]));
    }
    db.nut = { ...T, at: Date.now() }; save(); const t = (T[R] || []).map(r => JSON.stringify(r)).join('\n') + '\n', hj = Core.isoLocal(Date.now()).slice(0, 10); if ((T[R] || []).length < 2 || t === db.nutc) return;
    const b = await first('comida'), y = await first('comida-d1'), put = (f, m, name, s) => upload({ name, mimeType: 'application/x-ndjson', ...(f ? {} : { parents: [top], appProperties: { minhaBalanca: m } }) }, s, f);
    if (b && db.nutd !== hj) await put(y, 'comida-d1', 'refeicoes.d-1.jsonl', await text(b)); await put(b, 'comida', 'refeicoes.backup.jsonl', t); db.nutd = hj; db.nutc = t; save();
  }
  // ---- Resumo do relógio: a aba "Garmin" é só para o widget ler. Fica na planilha privada; se ela for compartilhada, nada é copiado
  let gq = Promise.resolve(); const ABAG = 'Garmin', resumoH = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; };
  const relogio = () => gq = gq.then(poeG).catch(e => log('garmin na planilha: ' + e.message));
  async function poeG() {
    const id = db.sheet, L = id && token && Date.now() < until ? resumoRelogio() : null; if (!L) return; const k = id + resumoH(JSON.stringify(L)); if (k === db.gmc) return;
    if ((await api(`${DR}/${id}?fields=shared`)).shared) throw new Error('a planilha está compartilhada, não copiei');
    const abas = async () => (await api(`${SH}/${id}?fields=sheets.properties(title)`)).sheets.some(x => x.properties.title === ABAG), url = `${SH}/${id}/values/${ABAG}!A1:${colName(L[0].length - 1)}`;
    if (!await abas()) { try { await api(`${SH}/${id}:batchUpdate`, 'POST', { requests: [{ addSheet: { properties: { title: ABAG, gridProperties: { rowCount: 100, columnCount: L[0].length, frozenRowCount: 1 } } } }] }); } catch (e) { if (!await abas()) throw e; } }
    const T = (await api(`${url}?valueRenderOption=UNFORMATTED_VALUE`)).values || [], c = L[0].indexOf('lido_em'), ult = R => Math.max(0, ...R.slice(1).map(r => +new Date(r[c]) || 0));
    if (T[0] && T[0][0] && T[0][0] !== L[0][0]) throw new Error('a aba Garmin tem outro conteúdo, não mexi'); if (ult(T) > ult(L)) return; // outro aparelho já gravou uma leitura mais nova
    while (L.length < T.length) L.push(L[0].map(() => '')); await api(`${url}${L.length}?valueInputOption=RAW`, 'PUT', { values: L }); db.gmc = k; save();
  }
  let denovo = 0; // mudança que chegou durante uma gravação vai na seguinte
  function run(login) {
    if (busy) { denovo = 1; return busy; }
    if (!cid()) { tab('ajustes'); show(); return Promise.resolve(); }
    busy = (async () => {
      try { if (!token || Date.now() > until) { if (!login) return; msg = 'Abrindo o login do Google.'; show(); await signIn(); } msg = 'Atualizando com o Drive.'; show(); await comidaJa().catch(e => log('comida antes: ' + e.message)); await sync(); db.on = 1; last = Date.now(); save(); msg = ''; fillP(); render(); Garmin.show(); relogio(); Garmin.pull(); }
      catch (e) { msg = e.message; log('drive: ' + e.message); }
    })().finally(() => { busy = null; show(); if (denovo) { denovo = 0; if (token && Date.now() < until && pending()) run(false); } });
    show(); return busy;
  }
  function show() {
    const live = token && Date.now() < until, n = pending(), st = busy ? 'busy' : !db.on ? 'off' : n || msg ? 'wait' : APP && !live ? 'old' : 'ok';
    $('chip').dataset.s = st; $('chip').lastElementChild.textContent = { busy: n || (db.nutq || []).length ? 'Salvando' : 'Atualizando', off: 'Conectar Drive', wait: n ? 'Salvar no Drive' : 'Ver Drive', old: 'Atualizar', ok: 'No Drive' }[st];
    $('g-state').textContent = msg || (!cid() ? 'O login do Google ainda não foi ligado neste site. As medidas ficam no aparelho.' : !db.on ? 'Entre com o Google para salvar cada medida no seu Drive.' : n ? 'As últimas mudanças estão guardadas neste aparelho e vão para o Drive ao sincronizar.' : 'Tudo salvo na pasta "Minha balança".');
    $('g-sync').textContent = !db.on ? 'Entrar com o Google' : live ? 'Sincronizar agora' : 'Entrar e sincronizar'; $('g-sync').disabled = !cid() || !!busy;
    $('g-open').hidden = !db.dir; if (db.dir) $('g-open').href = 'https://drive.google.com/drive/folders/' + encodeURIComponent(db.dir); $('g-out').hidden = !db.on;
  }
  function out() { if (token && window.google) google.accounts.oauth2.revoke(token, () => {}); token = null; delete db.on; delete db.gm; delete db.gmc; delete db.nut; delete db.nutc; delete db.nutq; delete db.troca; delete db.cmp; msg = 'Desconectado. Os arquivos continuam no seu Drive.'; save(); show(); Garmin.show(); }
  return { live: () => !!token && Date.now() < until, last: () => last, forget, relogio, push: () => db.on ? run(false) : show(), login: () => run(true), show, out, ready: () => { if (cid()) loadG().catch(e => { msg = e.message; show(); }); } };
})();
