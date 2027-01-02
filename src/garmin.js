// ---- Garmin: os dados ficam num repositório privado. O token vem do Drive de quem entrou; nada disso está no código do site.
const Garmin = (() => {
  const G = () => db.gm || {}, H = 36e5; let msg = '', busy = null;
  const guess = () => location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/garmin-dados' : '';
  async function gh(path, opt = {}) {
    let r; try { r = await fetch(`https://api.github.com/repos/${G().repo}/${path}`, { cache: 'no-store', ...opt, headers: { Authorization: 'Bearer ' + G().tok, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }); } catch (_) { throw new Error('Sem conexão com o GitHub agora.'); }
    if (r.status === 401) throw new Error('O GitHub recusou o token. Ele pode ter vencido.');
    if (r.status === 403 || r.status === 404) throw new Error(opt.method ? 'O token não pode pedir a atualização. Falta a permissão Actions, leitura e escrita.' : 'O token não alcança esse repositório. Confira o nome e a permissão Contents.');
    if (!r.ok) throw new Error(`O GitHub respondeu ${r.status}.`);
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  async function read() {
    const j = await gh('contents/dados/resumo.json', { raw: 1 });
    if (!j || j.formato !== 'garmin-resumo/1' || !Array.isArray(j.dias) || !Array.isArray(j.atividades) || !Array.isArray(j.efeitos)) throw new Error('O arquivo do Garmin veio num formato que não conheço.');
    if (db.gm) { db.gm.d = j; save(); }
  }
  /** Histórico da Liti, lido da gravação de tela: entra uma vez, sem repetir dia que a balança já tem. A lista da Liti não traz a hora. */
  async function liti() {
    if (db.liti || demo) return; let j; try { j = await gh('contents/dados/liti.json', { raw: 1 }); } catch (_) { return; } if (!j || !Array.isArray(j.pesagens)) return;
    const vista = {}, tem = new Map(); db.items.filter(e => e.kg && !/Liti/.test(e.src || '')).forEach(e => { const d = day(e.ts); tem.set(d, [...(tem.get(d) || []), e.kg]); }); let n = 0;
    for (const [d, kg, gor] of j.pesagens) { if ((tem.get(d) || []).some(x => Math.abs(x - kg) < 0.3)) continue; vista[d] = (vista[d] || 0) + 1; const ts = +new Date(d + 'T07:00:00') + (vista[d] - 1) * 6e5, e = { ts, kg, fatScale: gor, src: 'historico da Liti - hora estimada', id: ts + '-' + Math.round(kg * 1000) }; if (db.items.some(x => Core.same(x, e)) || (db.gone || []).some(x => Core.same(x, e))) continue; db.items.push(e); n++; }
    db.liti = 1; save(); if (n) { log(`liti: ${n} pesagens importadas`); Drive.push(); }
  }
  /** Pede uma leitura nova na Garmin e espera terminar. */
  async function fresh() {
    const t0 = Date.now(), d = await gh('actions/workflows/ler.yml/dispatches', { method: 'POST', body: '{"ref":"main"}' }); let id = d && d.workflow_run_id;
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, STEP));
      if (!id) { const l = await gh('actions/runs?event=workflow_dispatch&per_page=1'), w = l && l.workflow_runs && l.workflow_runs[0]; if (w && +new Date(w.created_at) > t0 - 6e4) id = w.id; continue; }
      const w = await gh('actions/runs/' + id); if (w && w.status === 'completed') { if (w.conclusion !== 'success') throw new Error('A leitura na Garmin falhou agora. Estes são os últimos dados.'); return; }
    }
    throw new Error('A leitura na Garmin demorou demais. Tente de novo daqui a pouco.');
  }
  const STEP = window.__step || 4000;
  /** Ao abrir: mostra o que já existe e, se passou mais de 15 minutos, busca de novo. */
  function pull(force) {
    if (!db.on || !G().tok) return Promise.resolve(); if (busy) return busy;
    const old = Date.now() - (G().at || 0) > H / 4; if (!force && G().d && !old && db.liti) return Promise.resolve();
    msg = 'Buscando na Garmin.';
    busy = (async () => { await read(); await liti(); redraw(); await fresh(); await read(); if (db.gm) { db.gm.at = Date.now(); save(); } msg = ''; })().catch(e => { msg = e.message; log('garmin: ' + e.message); if (db.gm && G().d) { db.gm.at = Date.now() - H / 6; save(); } }).finally(() => { busy = null; redraw(); Drive.relogio(); });
    redraw(); return busy;
  }
  const when = () => G().at ? `Atualizado ${Core.isoLocal(G().at).slice(0, 10) === Core.isoLocal(Date.now()).slice(0, 10) ? '' : dshort(G().at) + ', '}às ${Core.isoLocal(G().at).slice(11, 16)}.` : '';
  const status = () => msg || when();
  function redraw() { show(); render(); }
  function show() {
    const g = G(), on = !!db.on; $('gm-in').hidden = !on || !!g.tok; $('gm-out').hidden = !g.tok; $('gm-save').hidden = !on; $('gm-save').disabled = !!busy; $('gm-save').textContent = g.tok ? 'Atualizar agora' : 'Ligar o Garmin';
    $('gm-state').textContent = !on ? 'Entre com o Google primeiro. O Garmin só aparece para a sua conta.' : msg || (g.tok ? 'Ligado. ' + when() : 'Ligue para ver VO2, corrida, bike e recuperação junto do seu peso.');
    if (!$('gm-repo').value) $('gm-repo').value = g.repo || guess();
  }
  async function link() {
    const repo = $('gm-repo').value.trim(), tok = $('gm-tok').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^(github_pat_|ghp_)\w{20,}$/.test(tok)) { msg = 'Confira o repositório (usuario/nome) e o token, que começa com github_pat_.'; return show(); }
    db.gm = { repo, tok }; try { await read(); await liti(); } catch (e) { delete db.gm; save(); msg = e.message; return show(); }
    $('gm-tok').value = ''; msg = ''; save(); Drive.login(); pull(true);
  }
  function wire() {
    $('gform').onsubmit = ev => { ev.preventDefault(); if (G().tok) pull(true); else link(); };
    $('gm-out').onclick = async () => { if (!Drive.live()) { msg = 'Toque em Entrar e sincronizar, e depois em Desligar.'; return show(); } try { await Drive.forget(); delete db.gm; save(); msg = 'Desligado. O token saiu deste aparelho e do Drive.'; } catch (e) { msg = e.message; } show(); };
  }
  return { pull, show, wire, status, busy: () => !!busy, data: () => demo ? demo.gm : db.on && G().d || null };
})();
