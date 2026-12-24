// Sistema on-line de ponta a ponta, com uma nuvem falsa (mesmo formato do Firebase):
// entra, cria a frase-chave, usa as telas de sempre, salva, e um segundo aparelho vê a mudança.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..'); const FOTOS = process.env.FOTOS || '';
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': tipos[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(8767);
let ok = 0, total = 0; const t = (n, c, x) => { total++; if (c) { ok++; console.log('OK  ', n, x ? '— ' + x : ''); } else console.log('FALHA', n, x || ''); };
// a "nuvem" fica aqui no Node e os dois navegadores falam com ela
const nuvem = { cols: {}, config: {}, ouvintes: [] };
async function abrir(b, quem) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) erros.push(m.text()); });
  await p.exposeFunction('__nuvemOp', async (op, a, b2, c) => {
    if (op === 'lerTudo') return Object.entries(nuvem.cols[a] || {}).map(([id, dados]) => ({ id, dados }));
    if (op === 'gravar') { (nuvem.cols[a] = nuvem.cols[a] || {})[b2] = c; for (const o of nuvem.ouvintes) if (o.quem !== quem && o.col === a) o.p.evaluate(([col, id, d]) => window.__nuvemMudou(col, id, d), [a, b2, c]).catch(() => {}); return true; }
    if (op === 'lerConfig') return nuvem.config[a] || null;
    if (op === 'gravarConfig') { nuvem.config[a] = b2; return true; }
    if (op === 'agenda') { nuvem.agenda = JSON.parse(a); return true; }
  });
  nuvem.ouvintes.push({ quem, col: 'sistemaEventos', p }, { quem, col: 'sistema', p });
  await p.addInitScript((quem) => {
    const cbs = {}; window.__nuvemMudou = (col, id, d) => (cbs[col] || []).forEach(cb => cb([{ id, dados: d }]));
    let usuario = JSON.parse(localStorage.getItem('__usuarioFalso') || 'null'), ouvinteUsuario = null;
    window.__WIL_NUVEM_FALSA__ = {
      entrar: async (e, s) => { if (s !== 'senha-certa') { const x = new Error('x'); x.code = 'auth/invalid-credential'; throw x; } usuario = { uid: quem, email: e }; localStorage.setItem('__usuarioFalso', JSON.stringify(usuario)); ouvinteUsuario && ouvinteUsuario(usuario); },
      sair: async () => { usuario = null; localStorage.removeItem('__usuarioFalso'); ouvinteUsuario && ouvinteUsuario(null); },
      aoMudarUsuario: (cb) => { ouvinteUsuario = cb; setTimeout(() => cb(usuario), 10); },
      lerConfig: (n) => window.__nuvemOp('lerConfig', n), gravarConfig: (n, d) => window.__nuvemOp('gravarConfig', n, d), publicarAgenda: (j) => window.__nuvemOp('agenda', j),
      banco: { lerTudo: (c) => window.__nuvemOp('lerTudo', c), gravar: (c, id, d) => window.__nuvemOp('gravar', c, id, d), apagar: (c, id) => window.__nuvemOp('gravar', c, id, { apagado: true }), ouvir: (c, cb) => { (cbs[c] = cbs[c] || []).push(cb); return () => {}; } }
    };
  }, quem);
  await p.goto('http://localhost:8767/computador/');
  return { p, erros };
}
(async () => {
  const b = await chromium.launch();
  const A = await abrir(b, 'weligton'); const p = A.p;
  await p.waitForSelector('#wilEntrada input[name=email]', { timeout: 15000 });
  const csp = await p.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '');
  t('A trava de segurança deixa falar com o login e o banco do Google', /identitytoolkit\.googleapis\.com/.test(csp) && /firestore\.googleapis\.com/.test(csp) && /securetoken\.googleapis\.com/.test(csp));
  t('Abre pedindo o login (as telas esperam)', await p.isVisible('#wilEntrada'));
  t('Antes do login nada do sistema aparece na tela', await p.evaluate(() => { const vis = [...document.body.children].filter(e => e.id !== 'wilEntrada' && getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().height > 0); return vis.length === 0; }));
  if (FOTOS) await p.screenshot({ path: FOTOS + '/online-login.png' });
  await p.fill('#wilEntrada input[name=email]', 'weligton@teste'); await p.fill('#wilEntrada input[name=senha]', 'errada'); await p.click('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada .erro:not(:empty)'); t('Senha errada avisa', /não conferem/.test(await p.textContent('#wilEntrada .erro')));
  await p.fill('#wilEntrada input[name=senha]', 'senha-certa'); await p.click('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada input[name=frase2]', { timeout: 15000 });
  t('Primeira vez: pede para criar a frase-chave', true);
  if (FOTOS) await p.screenshot({ path: FOTOS + '/online-frase.png' });
  await p.fill('#wilEntrada input[name=frase]', 'casa verde festa boa'); await p.fill('#wilEntrada input[name=frase2]', 'casa verde festa boa'); await p.click('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada input[name=cpf]', { timeout: 60000 });
  await p.fill('#wilEntrada input[name=cpf]', '111.111.111-11'); await p.click('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada .erro:not(:empty)'); t('CPF inválido é recusado', /Confira o CPF/.test(await p.textContent('#wilEntrada .erro')));
  await p.fill('#wilEntrada input[name=cpf]', '52998224725'); await p.click('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada', { state: 'detached', timeout: 60000 });
  t('CPF da responsável fica trancado na nuvem e entra nos contratos', !JSON.stringify(nuvem.cols).includes('529.982.247') && await p.evaluate(() => window.__wilEmpresaCpf === '529.982.247-25'));
  t('Frase criada e guardada na nuvem (sal e verificador, sem a frase)', nuvem.config.cripto && nuvem.config.cripto.verificador && !JSON.stringify(nuvem.config.cripto).includes('casa verde'));
  // agora o sistema de sempre: primeiro acesso local
  await p.waitForSelector('#primeiroAcessoForm', { state: 'visible', timeout: 20000 });
  await p.fill('#adminInicialNome', 'Wilstefania'); await p.fill('#adminInicialUsuario', 'master'); await p.fill('#adminInicialSenha', 'senha123'); await p.fill('#adminInicialConfirmar', 'senha123');
  await p.click('#primeiroAcessoForm button[type=submit]');
  await p.waitForFunction(() => typeof usuarioAtual !== 'undefined' && usuarioAtual, null, { timeout: 30000 });
  t('As telas de sempre abrem depois da entrada', await p.evaluate(() => document.documentElement.classList.contains('wil-liberado')));
  t('O usuário master fica ligado ao e-mail da nuvem', await p.evaluate(() => usuariosSistema[0].emailNuvem === 'weligton@teste'));
  // recarregar não desloga: entra direto no usuário do sistema
  await p.reload();
  await p.waitForFunction(() => typeof usuarioAtual !== 'undefined' && usuarioAtual && document.documentElement.classList.contains('wil-liberado'), null, { timeout: 30000 }).catch(() => {});
  t('Recarregar a página não desloga (porta única)', await p.evaluate(() => typeof usuarioAtual !== 'undefined' && !!usuarioAtual && !document.getElementById('authGate').classList.contains('open')));
  // cria um evento pela tela
  await p.evaluate(async () => {
    openEventModal(); const set = (id, v) => { const el = document.getElementById(id); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    set('fCliente', 'Larissa Moura'); set('fCpf', '529.982.247-25'); set('fTelefone', '(86) 98888-1111'); set('fData', '2027-01-16'); set('fDataBR', '16/01/2027'); set('fHoraInicio', '19:00'); set('fHoraFim', '02:00'); set('fTipo', 'Aniversário'); set('fStatus', 'Orçamento');
    if (typeof addLocacaoRow === 'function') { document.querySelectorAll('#locacoesList .dyn-row, #locacoesContainer .dyn-row').forEach(r => r.remove()); addLocacaoRow('Locação do espaço', '850'); }
    set('fTotal', '850,00'); await saveEvent({ preventDefault() {} });
  });
  await p.waitForTimeout(1500);
  const docs = Object.values(nuvem.cols.sistemaEventos || {});
  t('O evento foi para a nuvem, um documento só dele', docs.length === 1 && !!docs[0].pacote, `${docs.length} documento`);
  t('Na nuvem o nome e o CPF estão trancados', !JSON.stringify(nuvem.cols).includes('Larissa') && !JSON.stringify(nuvem.cols).includes('529.982'));
  t('Usuários do sistema também ficam na nuvem (trancados)', !!(nuvem.cols.sistema || {}).usuariosSistema);
  // reserva paga: a data aparece na agenda pública do site, sem nome de cliente
  await p.evaluate(async () => { const ev = events.find(e => e.cliente === 'Larissa Moura'); ev.status = 'Confirmado'; ev.pagamentos = [{ id: 'p1', data: '2026-12-24', valor: 425, forma: 'Pix', tipo: 'Sinal' }]; await persistEventos(); if (typeof publicarAgendaOnline === 'function') await publicarAgendaOnline({ forcar: true }); });
  await p.waitForTimeout(800);
  t('Agenda do site sai direto da nuvem com a data reservada', !!(nuvem.agenda && nuvem.agenda.datas && nuvem.agenda.datas['2027-01-16'] === 'reservado' && nuvem.agenda.precos), JSON.stringify(nuvem.agenda && nuvem.agenda.datas));
  t('Agenda pública não leva nada do cliente', nuvem.agenda && !JSON.stringify(nuvem.agenda).includes('Larissa'));
  // 01/01: trazer os dados do sistema instalado (arquivo de backup exportado lá)
  const backup = await p.evaluate(() => { const s = snapshotAtual(); const base = s.events[0]; s.events = [1, 2, 3].map(i => ({ ...JSON.parse(JSON.stringify(base)), id: 'bk' + i, cliente: 'Cliente do backup ' + i, data: '2027-03-0' + i, status: 'Confirmado' })); s.despesas = [{ id: 'dp1', tipo: 'Mensal', descricao: 'Energia', categoria: 'Casa', data: '2026-12-10', valor: 280, pago: true, dataPagamento: '2026-12-10' }]; return JSON.stringify(s); });
  require('fs').writeFileSync('/tmp/backup-teste.json', backup);
  p.on('dialog', d => d.accept());
  await p.setInputFiles('#importFile', '/tmp/backup-teste.json');
  await p.waitForFunction(() => events.length === 3 && events.every(e => /backup/.test(e.cliente)), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const vivos = Object.values(nuvem.cols.sistemaEventos || {}).filter(d => !d.apagado).length;
  t('Backup do sistema instalado entra e vai para a nuvem', vivos === 3 && !!(nuvem.cols.sistema || {}).despesasMensais, `${vivos} eventos na nuvem`);
  t('Dados do backup ficam trancados na nuvem', !JSON.stringify(nuvem.cols).includes('Cliente do backup'));
  await p.evaluate(async () => { const ev = events.find(e => e.id === 'bk1'); ev.cliente = 'Larissa Moura'; await persistEventos(); });
  if (FOTOS) { await p.evaluate(() => switchTab('hoje')); await p.waitForTimeout(600); await p.screenshot({ path: FOTOS + '/online-hoje.png' }); }
  // segundo aparelho: a Wil entra com a mesma frase
  const B = await abrir(b, 'wil'); const q = B.p;
  await q.waitForSelector('#wilEntrada input[name=email]'); await q.fill('#wilEntrada input[name=email]', 'wil@teste'); await q.fill('#wilEntrada input[name=senha]', 'senha-certa'); await q.click('#wilEntrada button[type=submit]');
  await q.waitForSelector('#wilEntrada input[name=frase]'); t('Outro aparelho: pede só a frase (sem criar de novo)', !(await q.$('#wilEntrada input[name=frase2]')));
  await q.fill('#wilEntrada input[name=frase]', 'frase errada de teste'); await q.click('#wilEntrada button[type=submit]');
  await q.waitForSelector('#wilEntrada .erro:not(:empty)'); t('Frase errada não abre', /errada/.test(await q.textContent('#wilEntrada .erro')));
  await q.fill('#wilEntrada input[name=frase]', 'casa verde festa boa'); await q.click('#wilEntrada button[type=submit]');
  await q.waitForSelector('#wilEntrada', { state: 'detached', timeout: 60000 });
  await q.waitForSelector('#loginForm, #telaLogin, input#loginUsuario', { timeout: 20000 }).catch(() => {});
  const viu = await q.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); const r = await window.storage.get('eventos'); return JSON.parse(r.value).map(e => e.cliente).join(); });
  t('A Wil vê os eventos criados pelo Weligton', viu.split(',').length === 3 && viu.includes('Larissa Moura'), viu);
  t('Ela cai no login do sistema com os usuários já existentes (sem primeiro acesso)', await q.evaluate(() => !document.querySelector('#primeiroAcessoForm') || getComputedStyle(document.querySelector('#primeiroAcessoForm')).display === 'none' || !document.querySelector('#primeiroAcessoForm').offsetParent));
  // o Weligton muda o evento e a Wil recebe sem recarregar
  await p.evaluate(async () => { const ev = events.find(e => e.cliente === 'Larissa Moura'); ev.cliente = 'Larissa Moura Lima'; await persistEventos(); });
  await q.waitForFunction(() => typeof events !== 'undefined' && events.some(e => e.cliente === 'Larissa Moura Lima'), null, { timeout: 8000 }).catch(() => {});
  t('Mudança do Weligton aparece para a Wil sozinha', await q.evaluate(() => typeof events !== 'undefined' && events.some(e => e.cliente === 'Larissa Moura Lima')));
  // a Wil entra uma vez com o usuário dela e depois fica ligada ao e-mail dela
  await p.evaluate(async () => { const salt = gerarSalt(); usuariosSistema.push({ id: 'usrWil', nome: 'Wilstefania', login: 'wil', perfil: 'admin', ativo: true, salt, senhaHash: await hashSenha('senha456', salt), hashAlg: PASSWORD_HASH_ALGORITHM, hashIterations: PASSWORD_HASH_ITERATIONS, criadoEm: new Date().toISOString(), ultimoAcesso: '' }); await persistUsuariosSistema(); });
  await p.waitForTimeout(1200);
  await q.reload();
  await q.waitForSelector('#loginForm', { state: 'visible', timeout: 30000 });
  t('Primeira vez da Wil: o sistema explica que é só uma vez', /Primeira vez nesta conta/.test(await q.textContent('#authSubtitulo')));
  await q.fill('#loginUsuario', 'wil'); await q.fill('#loginSenha', 'senha456'); await q.click('#loginForm button[type=submit]');
  await q.waitForFunction(() => typeof usuarioAtual !== 'undefined' && usuarioAtual && usuarioAtual.login === 'wil', null, { timeout: 20000 });
  await q.waitForTimeout(800); await q.reload();
  await q.waitForFunction(() => typeof usuarioAtual !== 'undefined' && usuarioAtual && usuarioAtual.login === 'wil' && document.documentElement.classList.contains('wil-liberado'), null, { timeout: 30000 }).catch(() => {});
  t('Depois disso a Wil entra direto no usuário dela', await q.evaluate(() => typeof usuarioAtual !== 'undefined' && !!usuarioAtual && usuarioAtual.login === 'wil'));
  // Sair desliga tudo
  q.on('dialog', d => d.accept());
  await q.evaluate(() => encerrarSessao());
  await q.waitForSelector('#wilEntrada input[name=email]', { timeout: 30000 }).catch(() => {});
  t('"Sair" volta para a entrada com e-mail e senha', await q.isVisible('#wilEntrada input[name=email]').catch(() => false));
  const avisosA = await p.evaluate(() => document.querySelectorAll('.wil-aviso').length);
  t('Entrar e sair em outro aparelho não enche a tela de avisos', avisosA <= 1, `${avisosA} aviso(s) na tela`);
  const errs = [...A.erros, ...B.erros].filter(e => !/Failed to load resource/.test(e));
  t('Sem erros de JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(`RESUMO sistema on-line: ${ok}/${total}`);
  await b.close(); srv.close(); process.exit(ok === total ? 0 : 1);
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
