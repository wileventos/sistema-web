// Sistema no celular de ponta a ponta (telas aprovadas em 24/12/2026)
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
  const ctx = await b.newContext(quem.startsWith('pc') ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); const erros = [];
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
  const A = await abrir(b, 'cel'); const p = A.p;
  const foto = async (n) => { if (FOTOS) { await p.waitForTimeout(350); await p.screenshot({ path: FOTOS + '/cel-' + n + '.png' }); } };
  const toque = async (sel) => { await p.locator(sel).first().tap(); await p.waitForTimeout(250); };
  p.on('dialog', d => d.accept());
  await p.waitForSelector('#wilEntrada input[name=email]', { timeout: 15000 });
  await p.fill('#wilEntrada input[name=email]', 'weligton@teste'); await p.fill('#wilEntrada input[name=senha]', 'senha-certa'); await p.tap('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada input[name=frase2]', { timeout: 15000 });
  await p.fill('#wilEntrada input[name=frase]', 'casa verde festa boa'); await p.fill('#wilEntrada input[name=frase2]', 'casa verde festa boa'); await p.tap('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada input[name=cpf]', { timeout: 60000 });
  await p.fill('#wilEntrada input[name=cpf]', '52998224725'); await p.tap('#wilEntrada button[type=submit]');
  await p.waitForSelector('#wilEntrada', { state: 'detached', timeout: 60000 });
  await p.waitForSelector('#primeiroAcessoForm', { state: 'visible', timeout: 20000 });
  t('No celular, o primeiro acesso do sistema aparece (não fica escondido)', await p.isVisible('#adminInicialNome'));
  await foto('00-primeiro-acesso');
  await p.fill('#adminInicialNome', 'Wilstefania Araujo'); await p.fill('#adminInicialUsuario', 'master'); await p.fill('#adminInicialSenha', 'senha123'); await p.fill('#adminInicialConfirmar', 'senha123');
  await p.tap('#primeiroAcessoForm button[type=submit]');
  await p.waitForSelector('#wilCel .c-nav', { state: 'visible', timeout: 30000 });
  t('Depois do login abre a tela do celular (não a do computador)', await p.evaluate(() => [[195, 200], [195, 500], [60, 820]].every(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#wilCel'))));
  // dados de exemplo, relativos a hoje
  await p.evaluate(async () => {
    const h = dataHojeISO(), d = (n) => { const x = new Date(h + 'T12:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const ev = (id, cliente, data, status, total, pago, extra = {}) => ({ id, cliente, data, dataFim: '', status, tipo: extra.tipo || 'Aniversário', horaInicio: extra.ini || '19:00', horaFim: extra.fim || '02:00', telefone: '(86) 98888-1111', valorTotal: total, valorLocacao: extra.loc || 0, locacoes: extra.loc ? [{ desc: 'Pula-pula', valor: extra.loc }] : [], vencimentoSaldo: extra.venc || d(-1 + (data > h ? 0 : 0)), pagamentos: pago ? [{ id: 'p_' + id, data: d(-14), valor: pago, forma: 'Pix', tipo: 'Pagamento inicial' }] : [], funcionarios: [], variadas: [], historico: [{ data: extra.criado || new Date().toISOString(), texto: 'Evento criado.' }] });
    events.push(ev('e1', 'Renata Gomes', d(2), 'Confirmado', 925, 425, { loc: 150, tipo: 'Chá de bebê', venc: d(1) }));
    events.push(ev('e2', 'Ana Beatriz Lima', d(3), 'Confirmado', 700, 700, { ini: '09:00', fim: '19:00' }));
    events.push(ev('e3', 'Paulo Henrique', d(8), 'Orçamento', 850, 0, { tipo: 'Casamento', criado: new Date(Date.now() - 5 * 864e5).toISOString() }));
    events.push(ev('e4', 'Marcos Souza', d(-1), 'Confirmado', 700, 300, { venc: d(-3) }));
    events.forEach(e => normalizarPagamentosEvento(e));
    despesas.push({ id: 'dp1', data: h.slice(0, 8) + '10', tipo: 'Mensal', descricao: 'Energia', categoria: 'Casa', valor: 280, pago: true, dataPagamento: h.slice(0, 8) + '10' });
    despesas.push({ id: 'dp2', data: d(-1), tipo: 'Mensal', descricao: 'Limpeza pós-evento', categoria: 'Funcionários', valor: 150, pago: false, dataPagamento: '' });
    despesas.push({ id: 'dp3', data: d(4), tipo: 'Mensal', descricao: 'Internet', categoria: 'Casa', valor: 99, pago: false, dataPagamento: '' });
    await persistEventos(); await persistDespesas(); renderEventos();
  });
  await p.waitForTimeout(600);
  const hojeTxt = await p.textContent('#wilCel');
  t('Hoje: festas da semana, orçamento aberto e mensagens', /Renata Gomes/.test(hojeTxt) && /Orçamentos abertos/.test(hojeTxt) && /Paulo/.test(hojeTxt) && /Mensagens de hoje/.test(hojeTxt));
  t('Hoje: cumprimenta pelo primeiro nome', /(Bom dia|Boa tarde|Boa noite), Wilstefania/.test(hojeTxt));
  await foto('01-hoje');
  await p.evaluate(() => document.querySelector('#wilCelTela').scrollTo(0, 9999)); await foto('01b-hoje-baixo');
  // agenda
  await toque('.c-nav [data-v=agenda]'); await foto('02-agenda');
  t('Agenda mostra o mês com as bolinhas das festas', (await p.$$('#wilCel .c-dia-cal i.ok, #wilCel .c-dia-cal i.mal, #wilCel .c-dia-cal i.at')).length >= 3);
  // evento
  await toque('.c-nav [data-v=hoje]'); await toque('#wilCel [data-a=evento][data-id=e1]'); await foto('03-evento');
  const evTxt = await p.textContent('#wilCel');
  t('Evento: total, pago e falta batem com o sistema', /R\$\s?1\.075/.test(evTxt) && /R\$\s?425/.test(evTxt) && /R\$\s?650/.test(evTxt), evTxt.match(/Total.{0,40}/)?.[0]);
  // registrar pagamento a partir do evento
  await toque('#wilCel [data-a=pagarEv]'); await toque('#wilCel [data-a=pagMetade]'); await foto('04-pagamento');
  await toque('#wilCel [data-a=salvarPag]');
  await p.waitForSelector('#wilCelJanela .c-jan', { timeout: 5000 });
  t('Pagamento salvo: soma no evento e abre o recibo', await p.evaluate(() => { const e = events.find(x => x.id === 'e1'); return valorPago(e) === 750 && e.pagamentos.length === 2; }));
  await foto('05-pagamento-salvo');
  await toque('#wilCelJanela [data-a=jFechar]');
  // cadastro passo a passo
  await toque('.c-nav [data-v=hoje]'); await toque('#wilCel [data-a=novo]');
  t('+ Novo evento abre a janela flutuante no passo 1', await p.isVisible('#wilCelJanela .c-jan') && /passo 1 de 5/.test(await p.textContent('#wilCelJanela')));
  const caixa = await p.locator('#wilCelJanela .c-jan').boundingBox();
  t('A janela tem o mesmo espaço em cima e embaixo', Math.abs(caixa.y - (844 - caixa.y - caixa.height)) <= 2, `${Math.round(caixa.y)} em cima · ${Math.round(844 - caixa.y - caixa.height)} embaixo`);
  await foto('06-novo-1-data');
  await toque('#wilCelJanela [data-a=jMes][data-v="1"]');
  await toque('#wilCelJanela [data-a=jDia]:not([disabled]) >> nth=15');
  t('Tocou na data: pulou sozinho para o horário', /passo 2 de 5/.test(await p.textContent('#wilCelJanela')));
  await foto('07-novo-2-horario');
  await toque('#wilCelJanela [data-a=jAtalho] >> nth=1');
  t('Tocou no horário: pulou para os extras', /passo 3 de 5/.test(await p.textContent('#wilCelJanela')));
  await toque('#wilCelJanela [data-a=jOutroMais]');
  await p.fill('#wilCelJanela [data-c=jOutroDesc0]', 'Pula-pula'); await p.fill('#wilCelJanela [data-c=jOutroValor0]', '150'); await p.locator('#wilCelJanela [data-c=jOutroValor0]').dispatchEvent('change');
  await foto('08-novo-3-extras');
  await toque('#wilCelJanela [data-a=jProximo]');
  await p.fill('#wilCelJanela [data-c=jNome]', 'Larissa Moura'); await p.fill('#wilCelJanela [data-c=jTel]', '86988882222');
  await foto('09-novo-4-cliente');
  await toque('#wilCelJanela [data-a=jTipo][data-v="Aniversário"]');
  t('Escolheu o tipo: pulou para o pagamento', /passo 5 de 5/.test(await p.textContent('#wilCelJanela')));
  await foto('10-novo-5-pagamento');
  await toque('#wilCelJanela [data-a=jSalvar]');
  await p.waitForSelector('#wilCelJanela .c-pronto', { timeout: 5000 });
  const novo = await p.evaluate(() => { const e = events.find(x => x.cliente === 'Larissa Moura'); return e && { status: e.status, total: totalContrato(e), pago: valorPago(e), tel: e.telefone, ini: e.horaInicio, fim: e.horaFim, loc: e.locacoes }; });
  t('Evento salvo com os valores certos (tabela + extra, sinal = metade)', novo && novo.status === 'Confirmado' && novo.total === 850 && novo.pago === 425 && novo.tel === '(86) 98888-2222' && novo.ini === '19:00' && novo.fim === '02:00', JSON.stringify(novo));
  await foto('11-novo-pronto');
  await toque('#wilCelJanela [data-a=jVerEvento]');
  // editar: funcionários
  await toque('#wilCel [data-a=editSec][data-v=custos]');
  await toque('#wilCelJanela [data-a=fMais][data-v=funcionarios]');
  await p.fill('#wilCelJanela [data-c=f_funcionarios_0_desc]', 'Maria · limpeza'); await p.fill('#wilCelJanela [data-c=f_funcionarios_0_valor]', '120');
  await foto('12-editar-custos');
  await toque('#wilCelJanela [data-a=fSalvar]');
  t('Funcionário lançado na festa pelo celular', await p.evaluate(() => { const e = events.find(x => x.cliente === 'Larissa Moura'); return e.funcionarios.length === 1 && e.funcionarios[0].valor === 120; }));
  await foto('13-evento-novo');
  // não fechou (orçamento)
  await toque('.c-nav [data-v=hoje]'); await toque('#wilCel [data-a=naoFechou][data-id=e3]');
  await p.waitForSelector('.w-segurar-fundo .w-motivo-btn', { timeout: 4000 }).catch(() => {});
  await foto('14-nao-fechou');
  if (await p.$('.w-segurar-fundo .w-motivo-btn')) await p.locator('.w-segurar-fundo .w-motivo-btn').first().tap();
  await p.waitForTimeout(500);
  t('"Não fechou" pede o motivo e encerra o orçamento', await p.evaluate(() => events.find(x => x.id === 'e3').status === 'Cancelado'));
  // saídas
  await toque('.c-nav [data-v=saidas]'); await foto('15-saidas');
  await toque('#wilCel [data-a=paguei][data-id=dp2]');
  t('"Paguei" marca a conta como paga', await p.evaluate(() => despesas.find(x => x.id === 'dp2').pago === true));
  await toque('#wilCel [data-a=novaSaida]');
  await p.fill('#wilCelJanela [data-c=sDesc]', 'Gás'); await p.fill('#wilCelJanela [data-c=sValor]', '120,50');
  await foto('16-nova-saida');
  await toque('#wilCelJanela [data-a=sSalvar]');
  t('Saída lançada pelo celular', await p.evaluate(() => despesas.some(x => x.descricao === 'Gás' && x.valor === 120.5)));
  // financeiro, documentos, mais
  await toque('.c-nav [data-v=mais]'); await foto('17-mais');
  await toque('#wilCel [data-a=mais][data-v=financeiro]'); await foto('18-financeiro');
  t('Financeiro bate com a conta do computador', await p.evaluate(() => { const k = dataHojeISO().slice(0, 7); const [y, m] = k.split('-').map(Number); const pf = calcularPeriodoFinanceiro(k + '-01', `${k}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`); return document.querySelector('#wilCel .c-sobrou b').textContent.replace(/\s/g, '') === fmtMoney(pf.saldo).replace(',00', '').replace(/\s/g, ''); }));
  await toque('#wilCel [data-a=voltar]'); await toque('#wilCel [data-a=mais][data-v=documentos]'); await foto('19-documentos');
  // busca
  await toque('.c-nav [data-v=hoje]'); await toque('#wilCel [data-a=busca]'); await p.fill('#wilCelJanela [data-c=buscaTexto]', 'rena'); await p.waitForTimeout(300); await foto('20-busca');
  t('Busca acha o cliente', /Renata Gomes/.test(await p.textContent('#wilCelJanela')));
  await toque('#wilCelJanela [data-a=jFechar]');
  // contrato abre por cima
  await toque('#wilCel [data-a=evento][data-id=e1]'); await toque('#wilCel [data-a=contrato]'); await p.waitForTimeout(1500); await foto('21-contrato');
  t('Contrato abre em tela cheia no celular', await p.isVisible('#overlayContrato'));
  await p.evaluate(() => closeContract());
  t('Fechou o contrato, volta para o celular', await p.isVisible('#wilCel .c-nav'));
  // nuvem: dados trancados
  t('Na nuvem tudo continua trancado', !JSON.stringify(nuvem.cols).includes('Larissa') && !JSON.stringify(nuvem.cols).includes('Gás'));
  // versão do computador
  await toque('.c-nav [data-v=mais]'); await toque('#wilCel [data-a=pc]');
  t('"Versão do computador" mostra o sistema completo', await p.isVisible('.wrap') && !(await p.isVisible('#wilCel .c-nav')));
  await foto('22-versao-pc');
  await toque('#wilCelVolta');
  t('E o botão volta para o celular', await p.isVisible('#wilCel .c-nav'));
  // no computador nada muda
  const C = await abrir(b, 'pc1'); const q = C.p;
  await q.waitForSelector('#wilEntrada input[name=email]'); await q.fill('#wilEntrada input[name=email]', 'wil@teste'); await q.fill('#wilEntrada input[name=senha]', 'senha-certa'); await q.click('#wilEntrada button[type=submit]');
  await q.waitForSelector('#wilEntrada input[name=frase]'); await q.fill('#wilEntrada input[name=frase]', 'casa verde festa boa'); await q.click('#wilEntrada button[type=submit]');
  await q.waitForSelector('#wilEntrada', { state: 'detached', timeout: 60000 });
  await q.waitForSelector('#loginForm', { state: 'visible', timeout: 20000 });
  await q.fill('#loginUsuario', 'master'); await q.fill('#loginSenha', 'senha123'); await q.click('#loginForm button[type=submit]');
  await q.waitForFunction(() => typeof usuarioAtual !== 'undefined' && usuarioAtual, null, { timeout: 20000 });
  await q.waitForTimeout(800);
  t('No computador continua a tela aprovada (sem a do celular)', await q.isVisible('.wrap') && !(await q.isVisible('#wilCel .c-nav')) && !(await q.isVisible('#wilCelVolta')));
  t('O computador vê o que foi feito no celular', await q.evaluate(() => events.some(e => e.cliente === 'Larissa Moura') && despesas.some(d => d.descricao === 'Gás')));
  const errs = [...A.erros, ...C.erros].filter(e => !/Failed to load resource/.test(e));
  t('Sem erros de JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(`RESUMO sistema no celular: ${ok}/${total}`);
  await b.close(); srv.close(); process.exit(ok === total ? 0 : 1);
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
