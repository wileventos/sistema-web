// WIL EVENTOS · sistema no celular (telas aprovadas em 24/12/2026).
// É uma camada por cima do mesmo sistema do computador: mesmos dados (events, despesas),
// mesmas contas (totalContrato, saldoPagamento, calcularPeriodoFinanceiro...) e o mesmo salvar
// (persistEventos / persistDespesas). Só a tela é outra, feita para o dedo.
(function () {
  'use strict';
  const LS = 'wilModoTela';
  const url = new URL(location.href);
  const pedido = url.searchParams.get('modo');
  try { if (pedido === 'computador' || pedido === 'celular') localStorage.setItem(LS, pedido); } catch (e) { }
  let escolhido = null; try { escolhido = localStorage.getItem(LS); } catch (e) { }
  const telaPequena = () => window.matchMedia('(max-width: 760px)').matches;
  const modoCelular = () => escolhido ? escolhido === 'celular' : telaPequena();
  const html = document.documentElement;
  if (modoCelular()) html.classList.add('wil-cel');

  // ---------- utilidades ----------
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = (v) => fmtMoney(Math.round((Number(v) || 0) * 100) / 100);
  const R0 = (v) => R(v).replace(',00', '');
  const hojeISO = () => dataHojeISO();
  const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDe(d); };
  const dias = (iso) => iso ? Math.round((new Date(iso + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 86400000) : null;
  const dm = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
  const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const SEMLONGO = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const sem = (iso) => SEM[new Date(iso + 'T12:00:00').getDay()];
  const nomeMes = (k) => { const [y, m] = k.split('-'); const n = MESES[+m - 1]; return n.charAt(0).toUpperCase() + n.slice(1) + ' de ' + y; };
  const limites = (k) => { const [y, m] = k.split('-').map(Number); return { ini: `${k}-01`, fim: `${k}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` }; };
  const mudaMes = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const primeiro = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const venc = (ev) => ev.vencimentoSaldo || ev.data || '';
  const ehOrc = (ev) => window.wilOrc ? wilOrc.ehOrcamento(ev) : ev.status === 'Orçamento';
  const ativo = (ev) => ev && ev.status !== 'Cancelado';
  const confirmado = (ev) => ativo(ev) && !ehOrc(ev);
  const lista = () => (typeof events !== 'undefined' && Array.isArray(events)) ? events : [];
  const achar = (id) => lista().find(e => e.id === id);
  const aviso = (t, op) => { try { window.wilAviso ? wilAviso(t, op || {}) : null; } catch (e) { } };
  const num = (v) => { if (typeof parseValorMonetario === 'function') { const n = parseValorMonetario(v); return Number.isFinite(n) ? n : 0; } const n = Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const hora = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
  const hhmm = (h) => { const x = ((h % 24) + 24) % 24; return String(Math.floor(x)).padStart(2, '0') + ':' + String(Math.round((x % 1) * 60)).padStart(2, '0'); };
  const hTxt = (h) => { const x = ((h % 24) + 24) % 24; const mm = Math.round((x % 1) * 60); return Math.floor(x) + 'h' + (mm ? String(mm).padStart(2, '0') : ''); };
  const horarioEv = (ev) => (ev.horaInicio || ev.horaFim) ? `${ev.horaInicio ? hTxt(hora(ev.horaInicio)) : '?'} às ${ev.horaFim ? hTxt(hora(ev.horaFim)) : '?'}` : 'horário a combinar';
  const fone = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.length >= 10 && d.length <= 11) d = '55' + d; return d; };
  const mascaraFone = (v) => { const d = String(v || '').replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
  const precos = () => { let p = null; try { p = window.__wilCelPrecos; } catch (e) { } return window.WilPrecos ? WilPrecos.normalizar(p) : null; };
  async function lerPrecos() { try { const r = await window.storage.get('agendaPrecos'); window.__wilCelPrecos = r ? JSON.parse(r.value) : null; } catch (e) { window.__wilCelPrecos = null; } }
  const ICO = {
    hoje: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    entradas: '<path d="M12 19V5M5 12l7-7 7 7"/>', saidas: '<path d="M12 5v14M5 12l7 7 7-7"/>', mais: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    voltar: '<path d="M15 6l-6 6 6 6"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', seta: '<path d="M9 6l6 6-6 6"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', fechar: '<path d="M6 6l12 12M18 6L6 18"/>', prox: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  const svg = (k, w) => `<svg width="${w || 22}" height="${w || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
  const tag = (t, k) => `<span class="c-tag ${k || ''}">${E(t)}</span>`;
  const statusTag = (ev) => { if (ev.status === 'Cancelado') return tag('cancelado', 'n'); if (ehOrc(ev)) return tag('orçamento', 'at'); const s = saldoPagamento(ev); return s > 0.009 ? tag('falta ' + R0(s), 'mal') : tag('pago', 'ok'); };

  // ---------- estado ----------
  const S = { tela: 'hoje', pilha: [], mesAgenda: hojeISO().slice(0, 7), diaSel: hojeISO(), evento: null, mesFin: hojeISO().slice(0, 7), mesSaidas: hojeISO().slice(0, 7), docAba: 'contratos', pagEvento: null, pag: { valor: '', forma: 'Pix', data: hojeISO() } };
  let raiz, corpo, nav, janelaEl, ligado = false;

  // ---------- esqueleto ----------
  function montar() {
    if (raiz) return;
    raiz = document.createElement('div'); raiz.id = 'wilCel';
    raiz.innerHTML = `<main class="c-tela" id="wilCelTela"></main><nav class="c-nav" aria-label="Menu">${[['hoje', 'Hoje'], ['agenda', 'Agenda'], ['entradas', 'Entradas'], ['saidas', 'Saídas'], ['mais', 'Mais']].map(([k, t]) => `<button type="button" data-a="nav" data-v="${k}">${svg(k)}<span>${t}</span></button>`).join('')}</nav>`;
    document.body.appendChild(raiz); html.classList.add('c-ligado');
    corpo = raiz.querySelector('#wilCelTela'); nav = raiz.querySelector('.c-nav');
    raiz.addEventListener('click', clique);
    raiz.addEventListener('input', digitou);
    raiz.addEventListener('change', digitou);
    if (window.visualViewport) { const vv = () => { html.style.setProperty('--c-vv-h', visualViewport.height + 'px'); html.style.setProperty('--c-vv-top', visualViewport.offsetTop + 'px'); }; visualViewport.addEventListener('resize', vv); visualViewport.addEventListener('scroll', vv); vv(); }
  }
  function ir(tela, op) {
    if (op && op.empilhar) S.pilha.push(S.tela); else if (!op || !op.manter) S.pilha = [];
    S.tela = tela; render(); corpo.scrollTop = 0; window.scrollTo(0, 0);
  }
  function voltar() { const t = S.pilha.pop() || 'hoje'; S.tela = t; render(); }
  function render() {
    if (!raiz || !html.classList.contains('wil-cel')) return; html.classList.add('c-ligado');
    const f = TELAS[S.tela] || TELAS.hoje;
    try { corpo.innerHTML = f(); } catch (e) { console.error('celular', e); corpo.innerHTML = `<div class="c-pad"><div class="c-card c-vazio">Algo deu errado nesta tela. Volte e tente de novo.</div></div>`; }
    const ativoNav = { hoje: 'hoje', agenda: 'agenda', evento: 'agenda', pagamento: 'entradas', saidas: 'saidas', financeiro: 'mais', documentos: 'mais', mais: 'mais' }[S.tela] || 'hoje';
    nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === ativoNav));
  }
  let renderPendente = null;
  function renderLogo() { clearTimeout(renderPendente); renderPendente = setTimeout(() => { render(); if (janelaEl && J.passo) desenharJanela(); }, 60); }

  const topo = (titulo, sub, op = {}) => `<div class="c-topo">${op.voltar ? `<button type="button" class="c-qbtn" data-a="voltar" aria-label="Voltar">${svg('voltar', 20)}</button>` : `<img src="logo-wil-eventos.png" alt="" class="c-logo">`}<div class="c-topo-txt">${sub ? `<small>${E(sub)}</small>` : ''}<div class="c-h1">${E(titulo)}</div></div>${op.acao || ''}</div>`;
  const mesNav = (k, a) => `<div class="c-mesnav"><button type="button" class="c-qbtn p" data-a="${a}" data-v="-1" aria-label="Mês anterior">‹</button><button type="button" class="c-qbtn p" data-a="${a}" data-v="1" aria-label="Próximo mês">›</button></div>`;
  const card = (titulo, conteudo, op = {}) => `<section class="c-card${op.cls ? ' ' + op.cls : ''}">${titulo ? `<div class="c-card-cab"><b>${titulo}</b>${op.direita || ''}</div>` : ''}${conteudo}</section>`;
  const vazio = (t) => `<div class="c-vazio">${E(t)}</div>`;

  // ---------- HOJE ----------
  function mensagensDoDia() {
    const h = hojeISO(), amanha = somaDias(h, 1), ontem = somaDias(h, -1), out = [];
    const jaFoi = (ev, tipo) => (ev.mensagensEnviadas || []).some(m => m.tipo === tipo && m.data === h);
    lista().filter(confirmado).forEach(ev => {
      const saldo = saldoPagamento(ev), v = venc(ev), n = dias(v);
      if (saldo > 0.009 && v && v < h && !jaFoi(ev, 'atraso')) out.push({ ev, tipo: 'atraso', titulo: `Saldo atrasado · ${primeiro(ev.cliente)}`, sub: `venceu ${dm(v)} · falta ${R(saldo)}`, texto: `Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nO saldo de ${R(saldo)} do seu evento (${formatDateBR(ev.data)}) venceu em ${formatDateBR(v)}. Pode me confirmar o pagamento, por favor?\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS` });
      else if (saldo > 0.009 && n !== null && n >= 0 && n <= 7 && !jaFoi(ev, 'lembrete')) out.push({ ev, tipo: 'lembrete', titulo: `Lembrete de saldo · ${primeiro(ev.cliente)}`, sub: `vence ${n === 0 ? 'hoje' : dm(v)} · falta ${R(saldo)}`, texto: `Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nPassando para lembrar que o saldo de ${R(saldo)} do seu evento em ${formatDateBR(ev.data)} vence ${n === 0 ? 'hoje' : 'em ' + formatDateBR(v)}.\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS` });
      if (ev.data === amanha && !jaFoi(ev, 'vespera')) out.push({ ev, tipo: 'vespera', titulo: `Véspera · ${primeiro(ev.cliente)}`, sub: 'horário, regras e entrega da chave', texto: `Olá, ${primeiro(ev.cliente)}! Amanhã é o grande dia! 🎉\n\nSeu evento no WIL EVENTOS será das ${ev.horaInicio || '(início)'} às ${ev.horaFim || '(fim)'}. O espaço fica liberado 3 horas antes para a montagem.\n\nLembretes: o lixo deve ficar ensacado dentro do salão e não é permitido fita dupla face, cola quente ou pregos nas paredes.\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS` });
      if (ev.data === ontem && !jaFoi(ev, 'pos')) out.push({ ev, tipo: 'pos', titulo: `Pós-evento · ${primeiro(ev.cliente)}`, sub: 'agradecimento e avaliação', texto: `Olá, ${primeiro(ev.cliente)}! Obrigada por escolher o WIL EVENTOS. 💚\n\nEsperamos que a festa tenha sido incrível! Se puder, deixe sua avaliação no Google: ajuda muito o nosso trabalho.\n\nAté a próxima!\nWIL EVENTOS` });
    });
    return out;
  }
  function abrirWhats(ev, texto, tipo) {
    const d = fone(ev && ev.telefone);
    const link = d ? `https://wa.me/${d}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    try { window.open(link, '_blank'); } catch (e) { location.href = link; }
    if (ev && tipo) { if (!Array.isArray(ev.mensagensEnviadas)) ev.mensagensEnviadas = []; ev.mensagensEnviadas.push({ tipo, data: hojeISO(), em: new Date().toISOString() }); salvarEventos(); }
  }
  function linhaEvento(ev, op = {}) {
    return `<button type="button" class="c-linha" data-a="evento" data-id="${E(ev.id)}"><span class="c-dia"><b>${ev.data.slice(8, 10)}</b><small>${sem(ev.data)}</small></span><span class="c-linha-txt"><b>${E(ev.cliente || 'Cliente')}</b><small>${E(ev.tipo || 'Evento')} · ${E(horarioEv(ev))}</small></span>${op.semTag ? '' : statusTag(ev)}</button>`;
  }
  function telaHoje() {
    const h = hojeISO(), fimSemana = somaDias(h, 6), em30 = somaDias(h, 30);
    const semana = lista().filter(e => confirmado(e) && e.data >= h && e.data <= fimSemana).sort((a, b) => a.data.localeCompare(b.data));
    const devem = lista().filter(e => confirmado(e) && saldoPagamento(e) > 0.009);
    const rec30 = devem.filter(e => venc(e) <= em30);
    const prox = lista().filter(e => confirmado(e) && (typeof dataFimEvento === 'function' ? dataFimEvento(e) : e.data) >= h).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 5);
    const orc = window.wilOrc ? wilOrc.abertos(h) : [];
    const msgs = mensagensDoDia(); S.msgs = msgs;
    const nome = primeiro((typeof usuarioAtual !== 'undefined' && usuarioAtual && usuarioAtual.nome) || '');
    const hr = new Date().getHours(); const saud = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
    const d = new Date();
    const dataLonga = `${SEMLONGO[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
    const orcHtml = orc.slice(0, 5).map(({ ev, s }) => `<div class="c-orc"><button type="button" class="c-orc-txt" data-a="evento" data-id="${E(ev.id)}"><b>${E(primeiro(ev.cliente) || 'Cliente')} · ${dm(ev.data)}</b><small>${R0(totalContrato(ev))} · <span class="c-sit ${s.classe}">${E(s.texto)}</span></small></button><div class="c-tres"><button type="button" class="c-btn s" data-a="orcWhats" data-id="${E(ev.id)}">WhatsApp</button><button type="button" class="c-btn s am" data-a="fechou" data-id="${E(ev.id)}">Fechou</button><button type="button" class="c-btn s" data-a="naoFechou" data-id="${E(ev.id)}">Não fechou</button></div></div>`).join('');
    const msgHtml = msgs.map((m, i) => `<div class="c-linha c-linha-msg"><span class="c-linha-txt"><b>${E(m.titulo)}</b><small>${E(m.sub)}</small></span><button type="button" class="c-btn s" data-a="msg" data-v="${i}">Enviar</button></div>`).join('');
    return topo(`${saud}${nome ? ', ' + nome : ''}`, dataLonga, { acao: `<button type="button" class="c-qbtn" data-a="busca" aria-label="Buscar cliente">${svg('busca', 20)}</button>` }) +
      `<div class="c-pad">
      <div class="c-kpis"><button type="button" class="c-kpi am" data-a="nav" data-v="agenda"><span>Esta semana</span><b>${semana.length} ${semana.length === 1 ? 'festa' : 'festas'}</b><small>${E(semana.map(e => sem(e.data) + ' ' + e.data.slice(8, 10)).join(' · ') || 'semana livre')}</small></button><button type="button" class="c-kpi" data-a="nav" data-v="financeiro"><span>A receber · 30 dias</span><b>${R0(rec30.reduce((s, e) => s + saldoPagamento(e), 0))}</b><small>${rec30.length} ${rec30.length === 1 ? 'cliente' : 'clientes'}</small></button></div>
      ${card('Próximas festas', prox.map(e => linhaEvento(e)).join('') || vazio('Nenhuma festa marcada.'), { direita: `<button type="button" class="c-link" data-a="nav" data-v="agenda">Ver agenda</button>` })}
      ${orc.length ? card('Orçamentos abertos', orcHtml, { direita: `<small class="c-cinza">valem 7 dias</small>` }) : ''}
      ${msgs.length ? card('Mensagens de hoje', msgHtml) : ''}
      <div class="c-dois"><button type="button" class="c-btn p" data-a="pagar">Registrar pagamento</button><button type="button" class="c-btn" data-a="novo">+ Novo evento</button></div>
      </div>`;
  }

  // ---------- AGENDA ----------
  function eventosDoDia(iso) { return lista().filter(e => ativo(e) && (typeof eventoOcupaData === 'function' ? eventoOcupaData(e, iso) : e.data === iso)); }
  function corDia(iso) {
    const evs = eventosDoDia(iso); if (!evs.length) return '';
    const conf = evs.filter(e => !ehOrc(e));
    if (!conf.length) return 'at';
    return conf.some(e => saldoPagamento(e) > 0.009) ? 'mal' : 'ok';
  }
  function calendario(k, sel, op = {}) {
    const [y, m] = k.split('-').map(Number); const n = new Date(y, m, 0).getDate(); const ini = new Date(y, m - 1, 1).getDay(); const h = hojeISO();
    let cel = '<span></span>'.repeat(ini);
    for (let d = 1; d <= n; d++) {
      const iso = `${k}-${String(d).padStart(2, '0')}`;
      if (op.escolher) {
        const evs = eventosDoDia(iso); const conf = evs.some(e => !ehOrc(e)); const orc = evs.some(e => ehOrc(e));
        const passado = iso < h;
        const cls = [iso === sel ? 'sel' : '', conf ? 'ocup' : (orc ? 'orc' : ''), passado ? 'passou' : '', iso === h ? 'hoje' : ''].filter(Boolean).join(' ');
        cel += `<button type="button" class="c-dia-cal ${cls}" data-a="jDia" data-v="${iso}" ${passado ? 'disabled' : ''} aria-label="${d}${conf ? ', ocupado' : orc ? ', só orçamento' : ', livre'}">${d}</button>`;
      } else {
        const c = corDia(iso);
        cel += `<button type="button" class="c-dia-cal ${iso === sel ? 'sel' : ''} ${iso === h ? 'hoje' : ''}" data-a="dia" data-v="${iso}">${d}<i class="${c}"></i></button>`;
      }
    }
    return `<div class="c-cal-cab">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div class="c-cal">${cel}</div>`;
  }
  function telaAgenda() {
    const k = S.mesAgenda, sel = S.diaSel;
    const evs = eventosDoDia(sel).sort((a, b) => String(a.horaInicio || '').localeCompare(String(b.horaInicio || '')));
    const dt = new Date(sel + 'T12:00:00');
    const tituloDia = `${SEMLONGO[dt.getDay()]}, ${dt.getDate()} de ${MESES[dt.getMonth()]}`;
    const livre = !evs.some(e => !ehOrc(e));
    return topo('Agenda', nomeMes(k), { acao: mesNav(k, 'mesAgenda') }) + `<div class="c-pad">
      ${card('', calendario(k, sel) + `<div class="c-leg"><span><i class="ok"></i>pago</span><span><i class="mal"></i>falta pagar</span><span><i class="at"></i>orçamento</span></div>`, { cls: 'c-card-cal' })}
      ${card(E(tituloDia), evs.map(e => `<button type="button" class="c-linha" data-a="evento" data-id="${E(e.id)}"><span class="c-linha-txt"><b>${E(e.cliente || 'Cliente')}</b><small>${E(e.tipo || 'Evento')} · ${E(horarioEv(e))}</small></span>${statusTag(e)}</button>`).join('') || vazio(sel < hojeISO() ? 'Nenhuma festa neste dia.' : 'Dia livre.'))}
      ${sel >= hojeISO() && livre ? `<button type="button" class="c-btn p" data-a="novoDia" data-v="${sel}">+ Novo evento neste dia</button>` : ''}
    </div>`;
  }

  // ---------- EVENTO ----------
  function telaEvento() {
    const ev = achar(S.evento); if (!ev) return topo('Evento', '', { voltar: true }) + `<div class="c-pad">${card('', vazio('Evento não encontrado.'))}</div>`;
    const tot = totalContrato(ev), pago = valorPago(ev), falta = saldoPagamento(ev);
    const pags = (typeof pagamentosEvento === 'function' ? pagamentosEvento(ev) : ev.pagamentos || []);
    const sit = ev.status === 'Cancelado' ? tag('Cancelado', 'n') : ehOrc(ev) ? tag('Orçamento', 'at') : tag(ev.status || 'Confirmado', 'ok');
    const extras = (ev.locacoes || []).filter(l => l.desc).map(l => l.desc).join(' + ');
    const custos = [...(ev.funcionarios || []), ...(ev.variadas || [])].filter(x => x.desc && Number(x.valor) > 0);
    return topo(ev.cliente || 'Evento', ev.tipo || 'Evento', { voltar: true, acao: `<button type="button" class="c-btn s" data-a="editar">Editar</button>` }) + `<div class="c-pad">
      ${card('', `<div class="c-info"><div class="c-info-l"><b>${sem(ev.data).charAt(0).toUpperCase() + sem(ev.data).slice(1)}, ${typeof periodoEventoBR === 'function' ? E(periodoEventoBR(ev)) : formatDateBR(ev.data)} · ${E(horarioEv(ev))}</b>${sit}</div><small>${E(extras ? 'Locação + ' + extras : 'Locação do espaço')}</small>${ev.telefone ? `<small>WhatsApp ${E(ev.telefone)}</small>` : ''}${ev.obs ? `<small class="c-obs">${E(ev.obs)}</small>` : ''}</div>`)}
      <div class="c-tresk"><div class="c-mini"><span>Total</span><b>${R0(tot)}</b></div><div class="c-mini"><span>Pago</span><b class="verde">${R0(pago)}</b></div><div class="c-mini ${falta > 0.009 ? 'mal' : 'okf'}"><span>${falta > 0.009 ? 'Falta' : 'Situação'}</span><b>${falta > 0.009 ? R0(falta) : 'Quitado'}</b></div></div>
      ${card('Pagamentos', pags.map(p => `<div class="c-par"><span>${E(/inicial|sinal/i.test(p.tipo || '') ? 'Sinal' : 'Pagamento')} · ${E(p.forma || '—')} · ${dm(p.data)}</span><b>${R(p.valor)}</b></div>`).join('') || vazio('Nenhum pagamento ainda.'))}
      ${falta > 0.009 && ev.status !== 'Cancelado' ? `<button type="button" class="c-btn p" data-a="pagarEv" data-id="${E(ev.id)}">${ehOrc(ev) ? 'Fechou: registrar o sinal' : 'Registrar pagamento'}</button>` : ''}
      <div class="c-dois"><button type="button" class="c-btn" data-a="contrato" data-id="${E(ev.id)}">Contrato</button><button type="button" class="c-btn" data-a="recibo" data-id="${E(ev.id)}">Recibo</button><button type="button" class="c-btn" data-a="whatsEv" data-id="${E(ev.id)}">WhatsApp</button><button type="button" class="c-btn" data-a="historico" data-id="${E(ev.id)}">Histórico</button></div>
      ${card('Equipe e despesas da festa', custos.map(x => `<div class="c-par"><span>${E(x.desc)}</span><b>${R(x.valor)}</b></div>`).join('') || vazio('Nada lançado.'), { direita: `<button type="button" class="c-link" data-a="editSec" data-v="custos">Lançar</button>` })}
    </div>`;
  }

  // ---------- REGISTRAR PAGAMENTO ----------
  function telaPagamento() {
    const ev = achar(S.pagEvento);
    const devem = lista().filter(e => ativo(e) && saldoPagamento(e) > 0.009).sort((a, b) => venc(a).localeCompare(venc(b)));
    if (!ev) {
      return topo('Registrar pagamento', 'De quem é o pagamento?', { voltar: S.pilha.length > 0 }) + `<div class="c-pad">${card('', devem.map(e => `<button type="button" class="c-linha" data-a="escolherPag" data-id="${E(e.id)}"><span class="c-dia"><b>${e.data.slice(8, 10)}</b><small>${dm(e.data).slice(3)}</small></span><span class="c-linha-txt"><b>${E(e.cliente || 'Cliente')}</b><small>${E(e.tipo || 'Evento')}${ehOrc(e) ? ' · orçamento' : ''}</small></span>${tag('falta ' + R0(saldoPagamento(e)), ehOrc(e) ? 'at' : 'mal')}</button>`).join('') || vazio('Ninguém está devendo. 🎉'))}</div>`;
    }
    const falta = saldoPagamento(ev), P = S.pag;
    const valor = P.valor === '' ? '' : P.valor;
    const v = num(valor);
    const quita = v > 0 && Math.abs(v - falta) < 0.009;
    const formas = ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'];
    return topo('Registrar pagamento', '', { voltar: true }) + `<div class="c-pad">
      ${card('', `<div class="c-escolhido"><span class="c-linha-txt"><b>${E(ev.cliente || 'Cliente')}</b><small>${E(ev.tipo || 'Evento')} · ${dm(ev.data)} · falta ${R(falta)}</small></span><button type="button" class="c-btn s" data-a="trocarPag">Trocar</button></div>`)}
      ${card('', `<label class="c-valor-rot" for="cPagValor">Valor recebido</label><input id="cPagValor" class="c-valor" inputmode="decimal" placeholder="${R(falta)}" value="${E(valor)}" data-c="pagValor" autocomplete="off"><div class="c-dois"><button type="button" class="c-btn" data-a="pagMetade">Metade (${R0(r2(falta / 2))})</button><button type="button" class="c-btn am" data-a="pagTudo">Tudo (${R0(falta)})</button></div>`, { cls: 'c-card-valor' })}
      <div class="c-rot">Forma</div>
      <div class="c-grade6">${formas.map((f, i) => `<button type="button" class="c-chip ${P.forma === f ? 'on' : ''}" style="grid-column: span ${i < 3 ? 2 : 3}" data-a="pagForma" data-v="${f}">${f}</button>`).join('')}</div>
      <label class="c-campo"><span>Data do pagamento</span><input type="date" value="${E(P.data)}" data-c="pagData"></label>
      <p class="c-nota">${v > falta + 0.009 ? `<span class="verm">O valor passa do que falta (${R(falta)}).</span>` : quita ? 'Com este pagamento a festa fica quitada.' : ehOrc(ev) ? 'Ao salvar, o orçamento vira festa confirmada: o sinal garante a data.' : 'O recibo sai pronto para mandar no WhatsApp.'}</p>
      <button type="button" class="c-btn p" data-a="salvarPag" ${!(v > 0 && v <= falta + 0.009) ? 'disabled' : ''}>Salvar pagamento</button>
    </div>`;
  }

  // ---------- SAÍDAS ----------
  function dadosSaidas(k) {
    const { ini, fim } = limites(k), h = hojeISO(), itens = [];
    movimentosFinanceiros().filter(m => m.tipo === 'Saída' && m.data >= ini && m.data <= fim).forEach(m => { const d = despesas.find(x => x.id === m.referencia); itens.push({ desc: m.descricao, cat: m.categoria || 'Saída', data: m.data, valor: m.valor, estado: 'pago', id: d ? d.id : null }); });
    despesas.filter(d => d.pago !== true && (d.data || '').slice(0, 7) === k).forEach(d => itens.push({ desc: d.descricao, cat: d.categoria || d.tipo || 'Saída', data: d.data, valor: Number(d.valor || 0), estado: d.data < h ? 'atrasado' : 'apagar', id: d.id }));
    (typeof itensDespesasEventosFuturas === 'function' ? itensDespesasEventosFuturas() : []).filter(x => (x.data || '').slice(0, 7) === k).forEach(x => itens.push({ desc: x.descricao, cat: x.categoria || 'Evento', data: x.data, valor: x.valor, estado: 'apagar', evento: x.eventoId }));
    itens.sort((a, b) => (a.data || '').localeCompare(b.data || ''));
    const soma = (a) => a.reduce((s, x) => s + Number(x.valor || 0), 0);
    return { itens, pago: soma(itens.filter(i => i.estado === 'pago')), falta: soma(itens.filter(i => i.estado === 'apagar')), atrasado: soma(itens.filter(i => i.estado === 'atrasado')) };
  }
  function telaSaidas() {
    const k = S.mesSaidas, d = dadosSaidas(k);
    const it = d.itens.map(i => `<div class="c-linha"><span class="c-linha-txt"><b>${E(i.desc)}</b><small>${E(i.cat)} · ${i.estado === 'pago' ? 'pago ' + dm(i.data) : i.estado === 'atrasado' ? 'venceu ' + dm(i.data) : 'vence ' + dm(i.data)}</small></span><span class="c-dir"><b>${R(i.valor)}</b>${i.estado === 'pago' ? tag('pago', 'ok') : i.id ? `<button type="button" class="c-btn xs" data-a="paguei" data-id="${E(i.id)}">Paguei</button>` : tag('da festa', 'n')}</span></div>`).join('');
    return topo('Saídas', nomeMes(k), { acao: mesNav(k, 'mesSaidas') }) + `<div class="c-pad">
      <div class="c-tresk"><div class="c-mini"><span>Já pago</span><b>${R0(d.pago)}</b></div><div class="c-mini amf"><span>Falta pagar</span><b>${R0(d.falta)}</b></div><div class="c-mini ${d.atrasado > 0.009 ? 'mal' : ''}"><span>Atrasado</span><b>${R0(d.atrasado)}</b></div></div>
      ${card('Contas do mês', it || vazio('Nenhuma saída neste mês.'))}
      <button type="button" class="c-btn p" data-a="novaSaida">+ Lançar saída</button>
    </div>`;
  }

  // ---------- FINANCEIRO ----------
  function telaFinanceiro() {
    const k = S.mesFin, { ini, fim } = limites(k);
    const p = calcularPeriodoFinanceiro(ini, fim);
    const semanas = [[1, 7], [8, 14], [15, 21], [22, 31]].map(([a, b]) => { const i = `${k}-${String(a).padStart(2, '0')}`, f = `${k}-${String(Math.min(b, Number(fim.slice(8)))).padStart(2, '0')}`; const m = p.movimentos.filter(x => x.data >= i && x.data <= f); return { e: m.filter(x => x.tipo === 'Entrada').reduce((s, x) => s + x.valor, 0), s: m.filter(x => x.tipo === 'Saída').reduce((s, x) => s + x.valor, 0) }; });
    const max = Math.max(1, ...semanas.map(x => Math.max(x.e, x.s)));
    const barras = semanas.map((x, i) => `<div class="c-bar"><div class="c-bar-par"><i style="height:${Math.round(x.e / max * 100)}%" class="e" title="Entrou ${R(x.e)}"></i><i style="height:${Math.round(x.s / max * 100)}%" class="s" title="Saiu ${R(x.s)}"></i></div><small>sem ${i + 1}</small></div>`).join('');
    const devem = lista().filter(e => confirmado(e) && saldoPagamento(e) > 0.009).sort((a, b) => venc(a).localeCompare(venc(b)));
    return topo('Financeiro', nomeMes(k), { voltar: S.pilha.length > 0, acao: mesNav(k, 'mesFin') }) + `<div class="c-pad">
      <div class="c-dois"><div class="c-kpi"><span>Entrou</span><b class="verde">${R0(p.entradas)}</b></div><div class="c-kpi"><span>Saiu</span><b class="verm">${R0(p.saidas)}</b></div></div>
      <div class="c-sobrou"><span>Sobrou no mês</span><b>${R0(p.saldo)}</b></div>
      ${card('Semana a semana', `<div class="c-leg"><span><i class="e"></i>entrou</span><span><i class="s"></i>saiu</span></div><div class="c-barras">${barras}</div>`)}
      ${card('A receber', devem.map(e => `<button type="button" class="c-par c-par-btn" data-a="evento" data-id="${E(e.id)}"><span>${E(primeiro(e.cliente))} · ${dm(e.data)}${venc(e) < hojeISO() ? ' · <span class="verm">atrasado</span>' : ''}</span><b>${R(saldoPagamento(e))}</b></button>`).join('') || vazio('Ninguém devendo.'), { direita: `<small class="c-cinza">${R0(devem.reduce((s, e) => s + saldoPagamento(e), 0))}</small>` })}
    </div>`;
  }

  // ---------- DOCUMENTOS ----------
  function telaDocumentos() {
    const a = S.docAba, h = hojeISO();
    let itens = [];
    if (a === 'contratos') itens = lista().filter(confirmado).sort((x, y) => (y.data >= h) - (x.data >= h) || (x.data >= h ? x.data.localeCompare(y.data) : y.data.localeCompare(x.data))).slice(0, 30).map(ev => { const ass = typeof contratoEstaConcluido === 'function' && contratoEstaConcluido(ev); return { ev, tag: ass ? tag('assinado', 'ok') : tag('falta assinar', 'at'), botao: `<button type="button" class="c-btn" data-a="contrato" data-id="${E(ev.id)}">${ass ? 'Ver contrato' : 'Gerar contrato'}</button>` }; });
    if (a === 'recibos') itens = lista().filter(e => valorPago(e) > 0).sort((x, y) => String(y.dataUltimoPagamento || y.data).localeCompare(String(x.dataUltimoPagamento || x.data))).slice(0, 30).map(ev => ({ ev, tag: saldoPagamento(ev) > 0.009 ? tag('pago ' + R0(valorPago(ev)), 'n') : tag('quitado', 'ok'), botao: `<div class="c-dois"><button type="button" class="c-btn" data-a="recibo" data-id="${E(ev.id)}">Baixar PDF</button><button type="button" class="c-btn" data-a="whatsRecibo" data-id="${E(ev.id)}">WhatsApp</button></div>` }));
    if (a === 'orcamentos') itens = (window.wilOrc ? wilOrc.abertos(h) : []).map(({ ev, s }) => ({ ev, tag: `<span class="c-sit ${s.classe}">${E(s.texto)}</span>`, botao: `<div class="c-dois"><button type="button" class="c-btn" data-a="orcWhats" data-id="${E(ev.id)}">Mandar no WhatsApp</button><button type="button" class="c-btn am" data-a="fechou" data-id="${E(ev.id)}">Fechou</button></div>` }));
    const abas = [['contratos', 'Contratos'], ['recibos', 'Recibos'], ['orcamentos', 'Orçamentos']].map(([k, t]) => `<button type="button" class="${k === a ? 'on' : ''}" data-a="docAba" data-v="${k}">${t}</button>`).join('');
    return topo('Documentos', 'Contratos, recibos e orçamentos', { voltar: S.pilha.length > 0 }) + `<div class="c-pad"><div class="c-abas">${abas}</div>
      ${card('', itens.map(i => `<div class="c-doc"><div class="c-doc-cab"><button type="button" class="c-linha-txt" data-a="evento" data-id="${E(i.ev.id)}"><b>${E(i.ev.cliente || 'Cliente')}</b><small>${E(i.ev.tipo || 'Evento')} · ${dm(i.ev.data)}</small></button>${i.tag}</div>${i.botao}</div>`).join('') || vazio(a === 'orcamentos' ? 'Nenhum orçamento aberto.' : 'Nada por aqui ainda.'))}</div>`;
  }

  // ---------- MAIS ----------
  function telaMais() {
    const u = (typeof usuarioAtual !== 'undefined' && usuarioAtual) || {};
    const itens = [['financeiro', 'Financeiro', 'Entrou, saiu e o que falta receber'], ['documentos', 'Documentos', 'Contratos, recibos e orçamentos'], ['pc:resultados', 'Resultados do ano', 'Faturamento mês a mês · abre a versão do computador'], ['pc:admin', 'Preços da agenda, usuários e backup', 'Administração · abre a versão do computador']];
    return topo('Mais', `${u.nome || ''}${u.perfil ? ' · ' + u.perfil : ''}`) + `<div class="c-pad">
      ${card('', itens.map(([k, t, s]) => `<button type="button" class="c-item" data-a="mais" data-v="${k}"><span class="c-linha-txt"><b>${t}</b><small>${s}</small></span>${svg('seta', 18)}</button>`).join(''), { cls: 'c-card-lista' })}
      <div class="c-dois"><button type="button" class="c-btn" data-a="pc">Ver no computador</button><button type="button" class="c-btn verm" data-a="sair">Sair</button></div>
    </div>`;
  }

  const TELAS = { hoje: telaHoje, agenda: telaAgenda, evento: telaEvento, pagamento: telaPagamento, saidas: telaSaidas, financeiro: telaFinanceiro, documentos: telaDocumentos, mais: telaMais };

  // ---------- salvar ----------
  async function salvarEventos() {
    try { await persistEventos(); } catch (e) { alert('Não foi possível salvar. Confira a internet e tente de novo.'); throw e; }
    try { if (typeof agendarPublicacaoAgenda === 'function') agendarPublicacaoAgenda(); } catch (e) { }
    ['renderEventos', 'renderCalendario', 'renderFinanceiroProfissional', 'renderDespesas'].forEach(n => { try { if (typeof window[n] === 'function') window[n](); } catch (e) { } });
    renderLogo();
  }
  async function salvarDespesas() {
    try { await persistDespesas(); } catch (e) { alert('Não foi possível salvar. Confira a internet e tente de novo.'); throw e; }
    ['renderDespesas', 'renderFinanceiroProfissional'].forEach(n => { try { if (typeof window[n] === 'function') window[n](); } catch (e) { } });
    renderLogo();
  }
  function auditar(a, b, c) { try { if (typeof registrarAuditoria === 'function') registrarAuditoria(a, b, c); } catch (e) { } }

  async function salvarPagamento() {
    const ev = achar(S.pagEvento); if (!ev) return;
    normalizarPagamentosEvento(ev);
    const falta = saldoPagamento(ev), v = r2(num(S.pag.valor)), data = S.pag.data;
    if (!(v > 0) || v > falta + 0.009) { alert(`Informe um valor maior que zero e de no máximo ${R(falta)}.`); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) { alert('Informe a data do pagamento.'); return; }
    if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(data, 'registrar um pagamento com essa data')) return;
    const eraOrc = ehOrc(ev);
    ev.pagamentos.push({ id: `pag_${Date.now()}`, data, valor: v, forma: S.pag.forma, tipo: valorPago(ev) > 0 ? 'Pagamento' : 'Pagamento inicial', usuarioNome: (typeof usuarioAtual !== 'undefined' && usuarioAtual && usuarioAtual.nome) || '' });
    normalizarPagamentosEvento(ev);
    if (ev.entradaContrato == null || (eraOrc && !Number(ev.entradaContrato))) ev.entradaContrato = r2(ev.valorEntradaInicial || v);
    ev.dataUltimoPagamento = data; ev.formaPagamento = S.pag.forma || ev.formaPagamento || '';
    registrarHistorico(ev, `Pagamento registrado em ${formatDateBR(data)}: ${R(v)}. Total pago: ${R(valorPago(ev))}. (celular)`);
    if (eraOrc) { ev.status = 'Confirmado'; registrarHistorico(ev, 'Status alterado de Orçamento para Confirmado: pagamento do sinal registrado.'); auditar('Evento confirmado pelo pagamento do sinal', 'Evento', `${ev.cliente || ''} — ${formatDateBR(ev.data)}`); }
    await salvarEventos();
    S.pag = { valor: '', forma: 'Pix', data: hojeISO() };
    janelaRecibo(ev, v, eraOrc);
  }

  // ---------- JANELA FLUTUANTE ----------
  let J = {};
  function abrirJanela(estado) {
    J = estado;
    if (!janelaEl) {
      janelaEl = document.createElement('div'); janelaEl.id = 'wilCelJanela';
      janelaEl.addEventListener('click', (e) => { if (e.target === janelaEl) fecharJanela(); else clique(e); });
      janelaEl.addEventListener('input', digitou); janelaEl.addEventListener('change', digitou);
      document.body.appendChild(janelaEl);
    }
    html.classList.add('c-janela-aberta');
    desenharJanela();
  }
  function fecharJanela() {
    if (J.tipo === 'novo' && J.passo > 1 && J.passo < 6 && !confirm('Desistir deste cadastro? O que foi preenchido será perdido.')) return;
    J = {}; if (janelaEl) janelaEl.innerHTML = ''; html.classList.remove('c-janela-aberta');
  }
  function janelaHtml({ titulo, sub, barras, feitos, voltar, conteudo, dica, rodape, fechar = true }) {
    return `<div class="c-jan" role="dialog" aria-modal="true" aria-label="${E(titulo)}">
      <div class="c-jan-cab"><div class="c-jan-l1">${voltar ? `<button type="button" class="c-qbtn" data-a="jVoltar" aria-label="Voltar">${svg('voltar', 18)}</button>` : ''}<div class="c-topo-txt">${sub ? `<small>${E(sub)}</small>` : ''}<div class="c-h1 c-h2">${E(titulo)}</div></div>${fechar ? `<button type="button" class="c-qbtn x" data-a="jFechar" aria-label="Fechar">${svg('fechar', 18)}</button>` : ''}</div>
      ${barras ? `<div class="c-barras-passo">${barras}</div>` : ''}${feitos || ''}</div>
      <div class="c-jan-corpo">${conteudo}${dica ? `<div class="c-dica">${svg('prox', 14)}${E(dica)}</div>` : ''}</div>
      ${rodape ? `<div class="c-jan-rod">${rodape}</div>` : ''}</div>`;
  }
  let desenhando = false;
  function desenharJanela() {
    if (!janelaEl || !J.tipo || desenhando) return;
    desenhando = true; try { desenharJanelaAgora(); } finally { desenhando = false; }
  }
  function desenharJanelaAgora() {
    const fn = JANELAS[J.tipo]; if (!fn) return;
    const foco = document.activeElement && janelaEl.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.c : null;
    janelaEl.innerHTML = fn();
    if (foco) { const el = janelaEl.querySelector(`[data-c="${foco}"]`); if (el) { el.focus(); try { const n = el.value.length; el.setSelectionRange(n, n); } catch (e) { } } }
  }

  // ----- cadastro passo a passo -----
  const TIPOS = ['Aniversário', 'Casamento', 'Chá de bebê', 'Confraternização', 'Formatura', 'Outro'];
  function novoCadastro(data) {
    const cfg = precos();
    abrirJanela({ tipo: 'novo', passo: data ? 2 : 1, mes: (data || hojeISO()).slice(0, 7), data: data || '', ini: null, fim: null, outroHorario: false, qtd: {}, outros: [], nome: '', tel: '', tipoFesta: '', obs: '', situacao: 'sinal', sinal: '', resto: '', forma: 'Pix', cfg, colar: false });
  }
  function aluguelJ() { if (J.ini == null || !J.cfg) return 0; return WilPrecos.calcular(J.cfg, J.ini, J.fim).total; }
  function extrasJ() { const ad = (J.cfg && J.cfg.adicionais) || []; const a = ad.filter(x => J.qtd[x.nome] > 0).map(x => ({ desc: J.qtd[x.nome] > 1 ? `${x.nome} (${J.qtd[x.nome]}×)` : x.nome, valor: r2(J.qtd[x.nome] * x.valor) })); return a.concat(J.outros.filter(o => o.desc && num(o.valor) > 0).map(o => ({ desc: o.desc, valor: r2(num(o.valor)) }))); }
  function totalJ() { return r2(aluguelJ() + extrasJ().reduce((s, x) => s + x.valor, 0)); }
  function feitosJ() {
    const f = [];
    if (J.data && J.passo > 1) f.push([1, `${sem(J.data).charAt(0).toUpperCase() + sem(J.data).slice(1)} ${dm(J.data)}`]);
    if (J.ini != null && J.passo > 2) f.push([2, `${hTxt(J.ini)}–${hTxt(J.fim)}`]);
    if (J.passo > 3) f.push([3, R0(totalJ())]);
    if (J.passo > 4 && J.nome) f.push([4, primeiro(J.nome)]);
    return f.length ? `<div class="c-feitos">${f.map(([p, t]) => `<button type="button" data-a="jPasso" data-v="${p}">${svg('ok', 12)} ${E(t)}</button>`).join('')}</div>` : '';
  }
  const barrasJ = (n) => Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  const JANELAS = {
    novo() {
      const p = J.passo, base = { barras: barrasJ(Math.min(p, 5)), feitos: feitosJ(), voltar: p > 1 && p < 6, sub: p < 6 ? `Novo evento · passo ${p} de 5` : 'Novo evento · concluído' };
      if (p === 1) return janelaHtml({ ...base, titulo: 'Qual a data?', dica: 'Tocou na data, já vai para o horário',
        conteudo: `<div class="c-card c-card-cal"><div class="c-cal-mes"><button type="button" class="c-qbtn p" data-a="jMes" data-v="-1" aria-label="Mês anterior">‹</button><b>${nomeMes(J.mes)}</b><button type="button" class="c-qbtn p" data-a="jMes" data-v="1" aria-label="Próximo mês">›</button></div>${calendario(J.mes, J.data, { escolher: true })}<div class="c-leg c-leg-q"><span><i class="q livre"></i>Livre</span><span><i class="q orc"></i>Só orçamento</span><span><i class="q ocup"></i>Festa marcada</span></div></div>
        <button type="button" class="c-btn tr" data-a="jColar">Cliente mandou o pedido do site? Colar aqui</button>` });
      if (p === 2) {
        const cfg = J.cfg; const at = cfg.atalhos.map(a => { const v = WilPrecos.calcular(cfg, a.ini, a.fim).total; const on = J.ini === a.ini && J.fim === a.fim && !J.outroHorario; return `<button type="button" class="c-atalho ${on ? 'on' : ''}" data-a="jAtalho" data-v="${a.ini}-${a.fim}"><span><b>${E(a.nome)}</b><small>${hTxt(a.ini)} às ${hTxt(a.fim)}</small></span><b>${R0(v)}</b></button>`; }).join('');
        if (J.outroHorario) {
          const ini = J.ini == null ? 19 : J.ini, fim = J.fim == null ? ini + cfg.duracaoMinima : J.fim;
          const c = WilPrecos.calcular(cfg, ini, fim);
          const st = (rot, v, a, sub) => `<div class="c-step"><span>${rot}</span><div><button type="button" class="c-qbtn" data-a="${a}" data-v="-1" aria-label="Menos">–</button><span class="c-step-v"><b>${hhmm(v)}</b><small>${sub}</small></span><button type="button" class="c-qbtn" data-a="${a}" data-v="1" aria-label="Mais">+</button></div></div>`;
          const d1 = J.data, d2 = fim >= 24 ? somaDias(J.data, 1) : J.data;
          return janelaHtml({ ...base, titulo: 'Qual o horário?', dica: `${c.horas} horas · ${c.conta}`,
            conteudo: `<div class="c-dois">${st('Início', ini, 'jIni', sem(d1) + ' ' + dm(d1))}${st('Término', fim, 'jFim', sem(d2) + ' ' + dm(d2))}</div>${c.regra ? `<p class="c-nota">${E(c.regra)}</p>` : ''}<button type="button" class="c-btn tr" data-a="jHorarioPadrao">Voltar aos horários mais pedidos</button>`,
            rodape: `<div class="c-rod-total"><small>Aluguel</small><b>${R0(c.total)}</b></div><button type="button" class="c-btn p" data-a="jHorarioOk">Continuar</button>` });
        }
        return janelaHtml({ ...base, titulo: 'Qual o horário?', dica: 'Tocou no horário, já vai para os extras',
          conteudo: `<div class="c-rot">Horários mais pedidos</div><div class="c-col">${at}</div><button type="button" class="c-btn tr" data-a="jOutroHorario">Outro horário (escolher início e término)</button>` });
      }
      if (p === 3) {
        const ad = (J.cfg && J.cfg.adicionais) || [];
        const linhas = ad.map(x => `<div class="c-extra"><span class="c-linha-txt"><b>${E(x.nome)}</b><small>${R0(x.valor)} cada</small></span><button type="button" class="c-qbtn" data-a="jQtd" data-n="${E(x.nome)}" data-v="-1" aria-label="Menos">–</button><b class="c-qtd">${J.qtd[x.nome] || 0}</b><button type="button" class="c-qbtn" data-a="jQtd" data-n="${E(x.nome)}" data-v="1" aria-label="Mais">+</button></div>`).join('');
        const outros = J.outros.map((o, i) => `<div class="c-outro"><input placeholder="O quê?" value="${E(o.desc)}" data-c="jOutroDesc${i}" data-i="${i}" data-campo="desc"><input placeholder="R$" inputmode="decimal" value="${E(o.valor)}" data-c="jOutroValor${i}" data-i="${i}" data-campo="valor"><button type="button" class="c-qbtn x" data-a="jOutroTirar" data-v="${i}" aria-label="Tirar">${svg('fechar', 16)}</button></div>`).join('');
        return janelaHtml({ ...base, titulo: 'Brinquedos e extras?', dica: 'Aqui é opcional: toque em Pronto ou Sem extras',
          conteudo: `${linhas || outros ? `<div class="c-card c-card-lista">${linhas}${outros}</div>` : ''}<button type="button" class="c-btn tr" data-a="jOutroMais">+ Outro extra (nome e valor)</button><div class="c-sobrou"><span>Total até agora</span><b data-total>${R0(totalJ())}</b></div>`,
          rodape: `<div class="c-dois"><button type="button" class="c-btn" data-a="jSemExtras">Sem extras</button><button type="button" class="c-btn p" data-a="jProximo">Pronto</button></div>` });
      }
      if (p === 4) return janelaHtml({ ...base, titulo: 'Quem é o cliente?', dica: 'Escolheu o tipo de festa, já vai para o pagamento',
        conteudo: `<label class="c-campo"><span>Nome e sobrenome <i class="verm">*</i></span><input value="${E(J.nome)}" data-c="jNome" autocomplete="off" autocapitalize="words" enterkeyhint="next"></label><label class="c-campo"><span>WhatsApp <i class="verm">*</i></span><input value="${E(J.tel)}" data-c="jTel" inputmode="tel" autocomplete="off" enterkeyhint="next"></label><div class="c-rot">Tipo de festa</div><div class="c-grade2">${TIPOS.map(t => `<button type="button" class="c-chip ${J.tipoFesta === t ? 'on' : ''}" data-a="jTipo" data-v="${t}">${t}</button>`).join('')}</div>${J.erro ? `<p class="c-nota verm">${E(J.erro)}</p>` : ''}` });
      if (p === 5) {
        const tot = totalJ(); const sinal = J.sinal === '' ? String(r2(tot / 2)).replace('.', ',') : J.sinal;
        const opc = (k, t, s) => `<button type="button" class="c-opc ${J.situacao === k ? 'on' : ''}" data-a="jSit" data-v="${k}"><i></i><span><b>${t}</b><small>${s}</small></span></button>`;
        const formas = ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'];
        return janelaHtml({ ...base, titulo: 'E o pagamento?', dica: J.situacao === 'sinal' ? 'Confira os dados acima e salve' : 'O orçamento fica na tela Hoje por 7 dias',
          conteudo: `${opc('orcamento', 'Só orçamento', 'Não segura a data. Vale 7 dias.')}${opc('sinal', 'Recebeu o sinal', 'Confirma a festa e segura a data.')}
            ${J.situacao === 'sinal' ? `<div class="c-dois"><label class="c-campo"><span>Valor do sinal</span><input value="${E(sinal)}" data-c="jSinal" inputmode="decimal"></label><label class="c-campo"><span>Resto até</span><input type="date" value="${E(J.resto || dataAnteriorISO(J.data))}" data-c="jResto"></label></div><div class="c-grade6">${formas.map((f, i) => `<button type="button" class="c-chip ${J.forma === f ? 'on' : ''}" style="grid-column: span ${i < 3 ? 2 : 3}" data-a="jForma" data-v="${f}">${f}</button>`).join('')}</div>` : ''}`,
          rodape: `<button type="button" class="c-btn p" data-a="jSalvar">${J.situacao === 'sinal' ? 'Salvar evento' : 'Salvar orçamento'} · ${R0(tot)}</button>` });
      }
      const ev = achar(J.salvo) || {};
      return janelaHtml({ ...base, titulo: 'Tudo certo', voltar: false, barras: barrasJ(5), feitos: '',
        conteudo: `<div class="c-pronto"><span class="c-check">${svg('ok', 34)}</span><div class="c-h3">${ehOrc(ev) ? 'Orçamento salvo!' : 'Evento salvo!'}</div><p>${E(primeiro(ev.cliente))} · ${ev.data ? sem(ev.data) + ', ' + dm(ev.data) : ''} · ${E(horarioEv(ev))}<br>${ehOrc(ev) ? 'Não segura a data · vale 7 dias' : valorPago(ev) > 0 ? 'Data garantida com o sinal de ' + R0(valorPago(ev)) : 'Festa confirmada'}</p></div>
          ${ehOrc(ev) ? `<button type="button" class="c-btn p" data-a="orcWhats" data-id="${E(ev.id)}">Mandar orçamento no WhatsApp</button>` : `<button type="button" class="c-btn p" data-a="whatsRecibo" data-id="${E(ev.id)}">Mandar recibo no WhatsApp</button>`}
          <div class="c-dois"><button type="button" class="c-btn" data-a="contrato" data-id="${E(ev.id)}">Gerar contrato</button><button type="button" class="c-btn" data-a="jVerEvento" data-id="${E(ev.id)}">Ver evento</button></div>
          <button type="button" class="c-btn tr" data-a="jOutroCadastro">+ Cadastrar outro evento</button>`,
        dica: 'Funcionários e despesas ficam na tela do evento' });
    },
    colar() {
      return janelaHtml({ titulo: 'Colar pedido', sub: 'Pedido do site ou do WhatsApp', voltar: false,
        conteudo: `<p class="c-nota">Copie a mensagem inteira que o cliente mandou no WhatsApp e cole aqui embaixo.</p><textarea class="c-texto" data-c="colarTexto" placeholder="Cole aqui a mensagem do pedido">${E(J.texto || '')}</textarea>${J.erro ? `<p class="c-nota verm">${E(J.erro)}</p>` : ''}`,
        rodape: `<button type="button" class="c-btn p" data-a="colarLer">Ler o pedido</button>` });
    },
    recibo() {
      const ev = achar(J.id) || {};
      return janelaHtml({ titulo: 'Pagamento salvo', sub: ev.cliente || '', fechar: true,
        conteudo: `<div class="c-pronto"><span class="c-check">${svg('ok', 34)}</span><div class="c-h3">${R(J.valor)} recebido</div><p>${saldoPagamento(ev) > 0.009 ? 'Falta ' + R(saldoPagamento(ev)) : 'Festa quitada!'}${J.confirmou ? '<br>O orçamento virou festa confirmada.' : ''}</p></div>
          <button type="button" class="c-btn p" data-a="whatsRecibo" data-id="${E(ev.id)}">Mandar recibo no WhatsApp</button><button type="button" class="c-btn" data-a="recibo" data-id="${E(ev.id)}">Baixar recibo em PDF</button><button type="button" class="c-btn tr" data-a="jVerEvento" data-id="${E(ev.id)}">Ver evento</button>` });
    },
    busca() {
      const t = String(J.texto || '').trim().toLowerCase(), dig = t.replace(/\D/g, '');
      const res = t.length < 2 ? [] : lista().filter(e => String(e.cliente || '').toLowerCase().includes(t) || (dig.length >= 3 && (String(e.telefone || '').replace(/\D/g, '').includes(dig) || String(e.cpf || '').replace(/\D/g, '').includes(dig))) || formatDateBR(e.data).includes(t)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 20);
      return janelaHtml({ titulo: 'Buscar', sub: 'Nome, telefone, CPF ou data', conteudo: `<input class="c-busca" type="search" placeholder="Ex.: Renata ou 26/12" value="${E(J.texto || '')}" data-c="buscaTexto" autocomplete="off" enterkeyhint="search">${t.length < 2 ? '' : res.length ? `<div class="c-card c-card-lista">${res.map(e => linhaEvento(e)).join('')}</div>` : '<div class="c-vazio">Ninguém encontrado.</div>'}` });
    },
    saida() {
      const cats = (typeof categorias !== 'undefined' && Array.isArray(categorias) ? categorias : []).map(c => typeof c === 'string' ? c : c && (c.nome || c.descricao)).filter(Boolean).slice(0, 8);
      return janelaHtml({ titulo: 'Lançar saída', sub: 'Conta, compra ou pagamento', conteudo: `<label class="c-campo"><span>O que é? <i class="verm">*</i></span><input value="${E(J.desc || '')}" data-c="sDesc" placeholder="Ex.: conta de luz" autocomplete="off"></label>
        <div class="c-dois"><label class="c-campo"><span>Valor <i class="verm">*</i></span><input value="${E(J.valor || '')}" data-c="sValor" inputmode="decimal" placeholder="R$ 0,00"></label><label class="c-campo"><span>Vence em</span><input type="date" value="${E(J.data || hojeISO())}" data-c="sData"></label></div>
        ${cats.length ? `<div class="c-rot">Categoria</div><div class="c-chips">${cats.map(c => `<button type="button" class="c-chip ${J.cat === c ? 'on' : ''}" data-a="sCat" data-v="${E(c)}">${E(c)}</button>`).join('')}</div>` : `<label class="c-campo"><span>Categoria</span><input value="${E(J.cat || '')}" data-c="sCatTxt" placeholder="Ex.: Casa"></label>`}
        <div class="c-dois"><button type="button" class="c-chip ${!J.pago ? 'on' : ''}" data-a="sPago" data-v="0">Ainda vou pagar</button><button type="button" class="c-chip ${J.pago ? 'on' : ''}" data-a="sPago" data-v="1">Já paguei</button></div>${J.erro ? `<p class="c-nota verm">${E(J.erro)}</p>` : ''}`,
        rodape: `<button type="button" class="c-btn p" data-a="sSalvar">Salvar saída</button>` });
    },
    historico() {
      const ev = achar(J.id) || {};
      const h = (ev.historico || []).slice().reverse();
      return janelaHtml({ titulo: 'Histórico', sub: ev.cliente || '', conteudo: h.length ? `<div class="c-card c-card-lista">${h.map(x => `<div class="c-hist"><b>${E(x.texto)}</b><small>${E(new Date(x.data).toLocaleString('pt-BR'))}${x.usuarioNome ? ' · ' + E(x.usuarioNome) : ''}</small></div>`).join('')}</div>` : '<div class="c-vazio">Nada registrado.</div>' });
    },
    editar() {
      const ev = achar(J.id) || {};
      const sec = [['cliente', 'Dados do cliente', [ev.cliente, ev.telefone, ev.cpf ? 'CPF ok' : 'sem CPF'].filter(Boolean).join(' · ')], ['data', 'Data e horário', `${formatDateBR(ev.data)} · ${horarioEv(ev)}`], ['valores', 'Valores e extras', `Total ${R0(totalContrato(ev))}`], ['custos', 'Funcionários e despesas', `${[...(ev.funcionarios || []), ...(ev.variadas || [])].filter(x => x.desc).length} lançados`], ['obs', 'Observações', ev.obs ? String(ev.obs).slice(0, 40) : 'nenhuma'], ['situacao', 'Situação', ev.status || '']];
      return janelaHtml({ titulo: 'Editar evento', sub: ev.cliente || '', conteudo: `<div class="c-card c-card-lista">${sec.map(([k, t, s]) => `<button type="button" class="c-item" data-a="editSec" data-v="${k}"><span class="c-linha-txt"><b>${t}</b><small>${E(s)}</small></span>${svg('seta', 18)}</button>`).join('')}</div><button type="button" class="c-btn tr verm" data-a="excluirEv">Excluir evento</button>` });
    },
    editSec() {
      const ev = achar(J.id) || {}, F = J.f;
      const campo = (k, rot, op = {}) => `<label class="c-campo"><span>${rot}</span><input ${op.tipo ? `type="${op.tipo}"` : ''} value="${E(F[k] == null ? '' : F[k])}" data-c="f_${k}" ${op.modo ? `inputmode="${op.modo}"` : ''} autocomplete="off"></label>`;
      const listaEd = (k, rotDesc) => `${(F[k] || []).map((x, i) => `<div class="c-outro"><input placeholder="${rotDesc}" value="${E(x.desc)}" data-c="f_${k}_${i}_desc" data-lista="${k}" data-i="${i}" data-campo="desc"><input placeholder="R$" inputmode="decimal" value="${E(x.valor)}" data-c="f_${k}_${i}_valor" data-lista="${k}" data-i="${i}" data-campo="valor"><button type="button" class="c-qbtn x" data-a="fTirar" data-l="${k}" data-v="${i}" aria-label="Tirar">${svg('fechar', 16)}</button></div>`).join('')}<button type="button" class="c-btn tr" data-a="fMais" data-v="${k}">+ Adicionar</button>`;
      let c = '', t = '';
      if (J.sec === 'cliente') { t = 'Dados do cliente'; c = campo('cliente', 'Nome') + campo('telefone', 'WhatsApp', { modo: 'tel' }) + campo('cpf', 'CPF', { modo: 'numeric' }) + `<div class="c-dois c-dois-end">${campo('endereco', 'Endereço')}${campo('numero', 'Número')}</div><div class="c-dois">${campo('bairro', 'Bairro')}${campo('cep', 'CEP', { modo: 'numeric' })}</div>`; }
      if (J.sec === 'data') { t = 'Data e horário'; c = campo('data', 'Data', { tipo: 'date' }) + `<div class="c-dois">${campo('horaInicio', 'Início', { tipo: 'time' })}${campo('horaFim', 'Término', { tipo: 'time' })}</div><div class="c-col" data-tabela>${sugestaoTabela()}</div>`; }
      if (J.sec === 'valores') { t = 'Valores e extras'; c = campo('valorTotal', 'Aluguel do espaço', { modo: 'decimal' }) + `<div class="c-rot">Extras (brinquedos, mesas…)</div>` + listaEd('locacoes', 'O quê?') + `<div class="c-sobrou"><span>Total do contrato</span><b data-total>${R0(totalEdicao())}</b></div>`; }
      if (J.sec === 'custos') { t = 'Funcionários e despesas'; c = `<div class="c-rot">Funcionários</div>` + listaEd('funcionarios', 'Nome · função') + `<div class="c-rot">Outras despesas da festa</div>` + listaEd('variadas', 'O quê?'); }
      if (J.sec === 'obs') { t = 'Observações'; c = `<textarea class="c-texto" data-c="f_obs" placeholder="Ex.: decoração chega às 15h">${E(F.obs || '')}</textarea>`; }
      if (J.sec === 'situacao') { t = 'Situação'; c = `<div class="c-grade2">${['Orçamento', 'Confirmado', 'Realizado', 'Cancelado'].map(s => `<button type="button" class="c-chip ${F.status === s ? 'on' : ''}" data-a="fStatus" data-v="${s}">${s}</button>`).join('')}</div><p class="c-nota">Cancelado tira a festa da agenda e das contas a receber.</p>`; }
      return janelaHtml({ titulo: t, sub: ev.cliente || '', voltar: !J.direto, conteudo: c + (J.erro ? `<p class="c-nota verm">${E(J.erro)}</p>` : ''), rodape: `<button type="button" class="c-btn p" data-a="fSalvar">Salvar</button>` });
    }
  };
  function totalEdicao() { const F = J.f || {}; return num(F.valorTotal) + (F.locacoes || []).reduce((s, x) => s + num(x.valor), 0); }
  function sugestaoTabela() {
    const F = J.f || {}; if (!J.cfg || hora(F.horaInicio) == null || hora(F.horaFim) == null) return '';
    const i = hora(F.horaInicio); let f = hora(F.horaFim); if (f <= i) f += 24;
    const tab = WilPrecos.calcular(J.cfg, Math.floor(i), Math.ceil(f)).total;
    return Math.abs(tab - num(F.valorTotal)) > 0.009 ? `<p class="c-nota">Pela tabela, esse horário sai ${R(tab)} (hoje está ${R(num(F.valorTotal))}).</p><button type="button" class="c-btn tr" data-a="fTabela" data-v="${tab}">Usar o valor da tabela</button>` : '';
  }
  function atualizarTotais() {
    if (!janelaEl) return; const b = janelaEl.querySelector('[data-total]');
    if (b) b.textContent = R0(J.tipo === 'editSec' ? totalEdicao() : totalJ());
    const t = janelaEl.querySelector('[data-tabela]'); if (t) t.innerHTML = sugestaoTabela();
  }
  function janelaRecibo(ev, valor, confirmou) { abrirJanela({ tipo: 'recibo', id: ev.id, valor, confirmou }); }

  async function salvarCadastro() {
    const tot = totalJ(), aluguel = aluguelJ(), ex = extrasJ();
    if (!J.data || J.ini == null || !String(J.nome).trim()) { alert('Faltam dados: confira a data, o horário e o nome.'); return; }
    if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(J.data, 'salvar um evento neste mês')) return;
    const id = 'ev_' + Date.now(), agora = new Date().toISOString(), h = hojeISO();
    const sinalVal = J.situacao === 'sinal' ? r2(num(J.sinal === '' ? String(r2(tot / 2)) : J.sinal)) : 0;
    if (J.situacao === 'sinal' && (!(sinalVal > 0) || sinalVal > tot + 0.009)) { alert(`O sinal precisa ser maior que zero e no máximo ${R(tot)}.`); return; }
    const ev = {
      id, data: J.data, dataFim: '', cliente: String(J.nome).trim(), telefone: J.tel, tipo: J.tipoFesta || 'Outro',
      horaInicio: hhmm(J.ini), horaFim: hhmm(J.fim), status: J.situacao === 'sinal' ? 'Confirmado' : 'Orçamento',
      cpf: '', endereco: '', numero: '', bairro: '', cep: '', bairroCep: '',
      valorTotal: r2(aluguel), locacoes: ex, locacao: ex.map(x => x.desc).join(', '), descLocacao: ex.map(x => x.desc).join(', '), valorLocacao: r2(ex.reduce((s, x) => s + x.valor, 0)),
      sinal: J.situacao === 'sinal' ? sinalVal : r2(tot / 2), valorPago: sinalVal, dataPagamento: sinalVal ? h : '', formaPagamento: sinalVal ? J.forma : '',
      vencimentoSaldo: J.resto || dataAnteriorISO(J.data), funcionarios: [], variadas: [], obs: J.obs || '', pagamentos: []
    };
    if (ev.status === 'Orçamento') ev.orcamentoCriadoEm = agora;
    if (sinalVal) ev.pagamentos.push({ id: `pag_inicial_${Date.now()}`, data: h, valor: sinalVal, forma: J.forma, tipo: 'Pagamento inicial' });
    normalizarPagamentosEvento(ev);
    ev.entradaContrato = r2(ev.valorEntradaInicial || 0);
    const conflitos = lista().filter(x => x.id !== id && x.status !== 'Cancelado' && eventosSobrepoem(x, ev));
    if (conflitos.length) {
      const nomes = conflitos.map(x => `${x.cliente} (${x.status})`).join(', ');
      const soOrc = conflitos.every(x => ehOrc(x));
      if (!confirm(soOrc ? `Tem orçamento para essa data: ${nomes}.\n\nOrçamento não segura a data: fica com ela quem pagar o sinal primeiro.\n\nSalvar mesmo assim?` : `Já tem festa nessa data: ${nomes}.\n\nSalvar mesmo assim?`)) return;
    }
    registrarHistorico(ev, J.origem ? `Evento criado pelo celular a partir do pedido ${J.origem}.` : 'Evento criado pelo celular.');
    events.push(ev);
    await salvarEventos();
    auditar(ev.status === 'Orçamento' ? 'Orçamento criado (celular)' : 'Evento criado (celular)', 'Evento', `${ev.cliente} — ${formatDateBR(ev.data)}`);
    J.salvo = id; J.passo = 6; desenharJanela();
  }
  function abrirEdicao(sec, direto) {
    const ev = achar(S.evento); if (!ev) return;
    const f = { cliente: ev.cliente || '', telefone: ev.telefone || '', cpf: ev.cpf || '', endereco: ev.endereco || '', numero: ev.numero || '', bairro: ev.bairro || '', cep: ev.cep || '', data: ev.data, horaInicio: ev.horaInicio || '', horaFim: ev.horaFim || '', valorTotal: String(ev.valorTotal || 0).replace('.', ','), locacoes: (ev.locacoes || []).filter(x => x.desc || x.valor).map(x => ({ desc: x.desc || '', valor: String(x.valor || '').replace('.', ',') })), funcionarios: (ev.funcionarios || []).filter(x => x.desc || x.valor).map(x => ({ desc: x.desc || '', valor: String(x.valor || '').replace('.', ',') })), variadas: (ev.variadas || []).filter(x => x.desc || x.valor).map(x => ({ desc: x.desc || '', valor: String(x.valor || '').replace('.', ',') })), obs: ev.obs || '', status: ev.status || 'Confirmado' };
    abrirJanela({ tipo: 'editSec', id: ev.id, sec, f, direto, cfg: precos() });
  }
  async function salvarEdicao() {
    const ev = achar(J.id); if (!ev) return fecharJanela();
    const F = J.f, s = J.sec; J.erro = '';
    if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(ev.data, 'editar este evento')) return;
    const lim = (arr) => (arr || []).filter(x => String(x.desc).trim() || num(x.valor) > 0).map(x => ({ desc: String(x.desc).trim(), valor: r2(num(x.valor)) }));
    if (s === 'cliente') { if (!String(F.cliente).trim()) { J.erro = 'O nome não pode ficar vazio.'; return desenharJanela(); } const cep = String(F.cep).replace(/\D/g, ''); if (cep && cep.length !== 8) { J.erro = 'O CEP tem 8 números (ou deixe vazio).'; return desenharJanela(); } Object.assign(ev, { cliente: String(F.cliente).trim(), telefone: F.telefone, cpf: String(F.cpf).trim(), endereco: String(F.endereco).trim(), numero: String(F.numero).trim(), bairro: String(F.bairro).trim(), cep: cep ? cep.slice(0, 5) + '-' + cep.slice(5) : '' }); ev.bairroCep = [ev.bairro, ev.cep].filter(Boolean).join(' - '); }
    if (s === 'data') { if (!/^\d{4}-\d{2}-\d{2}$/.test(F.data)) { J.erro = 'Escolha a data.'; return desenharJanela(); } if (F.data !== ev.data && typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(F.data, 'mudar o evento para este mês')) return; const novo = { ...ev, data: F.data }; const conf = lista().filter(x => x.id !== ev.id && x.status !== 'Cancelado' && eventosSobrepoem(x, novo)); if (conf.length && !confirm(`Já tem ${conf.map(x => `${x.cliente} (${x.status})`).join(', ')} nessa data.\n\nMudar mesmo assim?`)) return; Object.assign(ev, { data: F.data, horaInicio: F.horaInicio, horaFim: F.horaFim }); if (ev.dataFim && ev.dataFim <= ev.data) ev.dataFim = ''; }
    if (s === 'valores') { const loc = lim(F.locacoes); const novoTot = r2(num(F.valorTotal) + loc.reduce((a, x) => a + x.valor, 0)); if (novoTot + 0.009 < valorPago(ev)) { J.erro = `O total não pode ficar menor que o já pago (${R(valorPago(ev))}).`; return desenharJanela(); } Object.assign(ev, { valorTotal: r2(num(F.valorTotal)), locacoes: loc, locacao: loc.map(x => x.desc).join(', '), descLocacao: loc.map(x => x.desc).join(', '), valorLocacao: r2(loc.reduce((a, x) => a + x.valor, 0)) }); }
    if (s === 'custos') { ev.funcionarios = lim(F.funcionarios); ev.variadas = lim(F.variadas); }
    if (s === 'obs') ev.obs = F.obs;
    if (s === 'situacao') { if (F.status === 'Cancelado' && ev.status !== 'Cancelado' && !confirm(`Cancelar a festa de ${ev.cliente}? Ela sai da agenda e das contas a receber.`)) return; ev.status = F.status; }
    registrarHistorico(ev, `Dados do evento atualizados pelo celular (${{ cliente: 'cliente', data: 'data e horário', valores: 'valores', custos: 'funcionários e despesas', obs: 'observações', situacao: 'situação: ' + ev.status }[s]}).`);
    await salvarEventos();
    aviso('Salvo', { detalhe: ev.cliente || '' });
    if (J.direto) fecharJanela(); else abrirJanela({ tipo: 'editar', id: ev.id });
  }

  // ---------- cliques ----------
  async function clique(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a, v = b.dataset.v, id = b.dataset.id;
    const A = {
      nav: () => ir(v), voltar: () => voltar(),
      busca: () => abrirJanela({ tipo: 'busca', texto: '' }),
      evento: () => { S.evento = id; if (J.tipo) { J = {}; janelaEl.innerHTML = ''; html.classList.remove('c-janela-aberta'); } ir('evento', { empilhar: S.tela !== 'evento' }); },
      novo: () => novoCadastro(), novoDia: () => novoCadastro(v),
      pagar: () => { S.pagEvento = null; ir('pagamento', { empilhar: true }); },
      pagarEv: () => { S.pagEvento = id; S.pag = { valor: '', forma: 'Pix', data: hojeISO() }; ir('pagamento', { empilhar: true }); },
      escolherPag: () => { S.pagEvento = id; S.pag = { valor: '', forma: 'Pix', data: hojeISO() }; render(); },
      trocarPag: () => { S.pagEvento = null; render(); },
      pagMetade: () => { const ev = achar(S.pagEvento); S.pag.valor = String(r2(saldoPagamento(ev) / 2)).replace('.', ','); render(); },
      pagTudo: () => { const ev = achar(S.pagEvento); S.pag.valor = String(r2(saldoPagamento(ev))).replace('.', ','); render(); },
      pagForma: () => { S.pag.forma = v; render(); },
      salvarPag: () => salvarPagamento(),
      mesAgenda: () => { S.mesAgenda = mudaMes(S.mesAgenda, +v); const h = hojeISO(); S.diaSel = S.mesAgenda === h.slice(0, 7) ? h : S.mesAgenda + '-01'; render(); },
      dia: () => { if (S.diaSel === v && v >= hojeISO() && !eventosDoDia(v).some(x => !ehOrc(x))) return novoCadastro(v); S.diaSel = v; render(); },
      mesFin: () => { S.mesFin = mudaMes(S.mesFin, +v); render(); },
      mesSaidas: () => { S.mesSaidas = mudaMes(S.mesSaidas, +v); render(); },
      docAba: () => { S.docAba = v; render(); },
      mais: () => { if (v.startsWith('pc:')) return irComputador(v.slice(3)); ir(v, { empilhar: true }); },
      pc: () => irComputador(), sair: () => { if (typeof encerrarSessao === 'function') encerrarSessao(); },
      msg: () => { const m = S.msgs && S.msgs[+v]; if (m) abrirWhats(m.ev, m.texto, m.tipo); },
      orcWhats: () => { const ev = achar(id); if (!ev) return; abrirWhats(ev, `Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nSegue o seu orçamento no WIL EVENTOS:\n\n📅 ${sem(ev.data)}, ${formatDateBR(ev.data)}\n⏰ ${horarioEv(ev)}\n${(ev.locacoes || []).filter(x => x.desc).length ? '🎈 ' + (ev.locacoes || []).filter(x => x.desc).map(x => x.desc).join(', ') + '\n' : ''}💰 Total: ${R(totalContrato(ev))}\n\nO orçamento vale 7 dias e não segura a data: ela fica garantida com o pagamento do sinal.\n\nQualquer dúvida estou à disposição!\nWIL EVENTOS`, 'orcamento'); },
      fechou: () => { const ev = achar(id); if (!ev) return; const outro = window.wilOrc && wilOrc.dataOcupadaPor(ev); if (outro && !confirm(`Atenção: ${outro.cliente || 'outro cliente'} já fechou essa data.\n\nRegistrar o sinal mesmo assim?`)) return; S.pagEvento = id; S.pag = { valor: String(r2(Number(ev.sinal) || totalContrato(ev) / 2)).replace('.', ','), forma: 'Pix', data: hojeISO() }; if (J.tipo) fecharJanela(); ir('pagamento', { empilhar: true }); aviso('Registre o sinal', { detalhe: 'Só o sinal garante a data. Ao salvar, vira festa confirmada.' }); },
      naoFechou: async () => { if (window.wilOrc) { await wilOrc.naoFechou(id); renderLogo(); } },
      contrato: () => { const ev = achar(id); if (!ev) return; if (typeof openContract === 'function') { html.classList.add('c-doc-aberto'); openContract(id); } },
      recibo: () => { if (valorPago(achar(id) || {}) <= 0) return alert('Ainda não tem pagamento para fazer recibo.'); if (typeof gerarPdfRecibo === 'function') gerarPdfRecibo(id); },
      whatsRecibo: () => { const ev = achar(id); if (!ev) return; abrirWhats(ev, typeof mensagemWhatsappDocumento === 'function' ? mensagemWhatsappDocumento(ev, 'recibo') : `Olá, ${primeiro(ev.cliente)}! Recebemos ${R(valorPago(ev))}. Obrigada! WIL EVENTOS`, 'recibo'); },
      whatsEv: () => { const ev = achar(id); if (!ev) return; abrirWhats(ev, `Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\n`, null); },
      historico: () => abrirJanela({ tipo: 'historico', id }),
      editar: () => abrirJanela({ tipo: 'editar', id: S.evento }),
      editSec: () => abrirEdicao(v, !J.tipo),
      excluirEv: async () => { const ev = achar(J.id); if (!ev) return; if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(ev.data, 'excluir este evento')) return; if (!confirm(`Excluir o evento de ${ev.cliente} (${formatDateBR(ev.data)})? Não dá para desfazer.`)) return; events = events.filter(x => x.id !== ev.id); await salvarEventos(); auditar('Evento excluído (celular)', 'Evento', `${ev.cliente} — ${formatDateBR(ev.data)}`); J = {}; fecharJanela(); voltar(); },
      fStatus: () => { J.f.status = v; desenharJanela(); }, fMais: () => { (J.f[v] = J.f[v] || []).push({ desc: '', valor: '' }); desenharJanela(); }, fTirar: () => { J.f[b.dataset.l].splice(+v, 1); desenharJanela(); }, fTabela: () => { J.f.valorTotal = String(v).replace('.', ','); desenharJanela(); }, fSalvar: () => salvarEdicao(),
      paguei: async () => { const d = despesas.find(x => x.id === id); if (!d) return; const h = hojeISO(); if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(h, 'pagar esta conta')) return; d.pago = true; d.dataPagamento = h; await salvarDespesas(); aviso('Conta paga', { detalhe: d.descricao, desfazer: async () => { d.pago = false; d.dataPagamento = ''; await salvarDespesas(); } }); },
      novaSaida: () => abrirJanela({ tipo: 'saida', desc: '', valor: '', data: hojeISO(), cat: '', pago: false }),
      sCat: () => { J.cat = J.cat === v ? '' : v; desenharJanela(); }, sPago: () => { J.pago = v === '1'; desenharJanela(); },
      sSalvar: async () => { const valor = r2(num(J.valor)); if (!String(J.desc).trim()) { J.erro = 'Diga o que é a saída.'; return desenharJanela(); } if (!(valor > 0)) { J.erro = 'Informe o valor.'; return desenharJanela(); } const data = J.data || hojeISO(); const efetiva = J.pago ? hojeISO() : data; if (typeof bloquearAlteracaoMesFechado === 'function' && bloquearAlteracaoMesFechado(efetiva, 'salvar esta despesa')) return; despesas.push({ id: 'desp_' + Date.now(), data, tipo: 'Mensal', descricao: String(J.desc).trim(), categoria: J.cat || '', valor, pago: !!J.pago, dataPagamento: J.pago ? hojeISO() : '' }); await salvarDespesas(); try { if (J.cat && typeof ensureCategoria === 'function') await ensureCategoria(J.cat); } catch (x) { } aviso('Saída lançada', { detalhe: `${J.desc} · ${R(valor)}` }); fecharJanela(); },
      // cadastro
      jFechar: () => fecharJanela(),
      jVoltar: () => { if (J.tipo === 'editSec') return abrirJanela({ tipo: 'editar', id: J.id }); if (J.tipo === 'novo') { J.passo = Math.max(1, J.passo - 1); J.erro = ''; desenharJanela(); } },
      jPasso: () => { J.passo = +v; J.erro = ''; desenharJanela(); },
      jMes: () => { J.mes = mudaMes(J.mes, +v); desenharJanela(); },
      jDia: () => { const conf = eventosDoDia(v).filter(x => !ehOrc(x)); if (conf.length && !confirm(`${v.slice(8)}/${v.slice(5, 7)} já tem festa marcada (${conf.map(x => x.cliente).join(', ')}).\n\nUsar esta data mesmo assim?`)) return; J.data = v; J.passo = 2; desenharJanela(); },
      jAtalho: () => { const [i, f] = v.split('-').map(Number); J.ini = i; J.fim = f; J.outroHorario = false; J.passo = 3; desenharJanela(); },
      jOutroHorario: () => { J.outroHorario = true; if (J.ini == null) { J.ini = 19; J.fim = 19 + J.cfg.duracaoMinima; } desenharJanela(); },
      jHorarioPadrao: () => { J.outroHorario = false; desenharJanela(); },
      jIni: () => { const c = J.cfg; const n = Math.min(Math.max(c.limiteInicio, J.ini + +v), c.limiteFim - c.duracaoMinima); J.ini = n; if (J.fim - J.ini < c.duracaoMinima) J.fim = J.ini + c.duracaoMinima; desenharJanela(); },
      jFim: () => { const c = J.cfg; J.fim = Math.min(Math.max(J.ini + c.duracaoMinima, J.fim + +v), c.limiteFim); desenharJanela(); },
      jHorarioOk: () => { J.passo = 3; desenharJanela(); },
      jQtd: () => { const n = b.dataset.n; J.qtd[n] = Math.max(0, Math.min(20, (J.qtd[n] || 0) + +v)); desenharJanela(); },
      jOutroMais: () => { J.outros.push({ desc: '', valor: '' }); desenharJanela(); const el = janelaEl.querySelector(`[data-c="jOutroDesc${J.outros.length - 1}"]`); if (el) el.focus(); },
      jOutroTirar: () => { J.outros.splice(+v, 1); desenharJanela(); },
      jSemExtras: () => { J.qtd = {}; J.outros = []; J.passo = 4; desenharJanela(); },
      jProximo: () => { J.passo = 4; desenharJanela(); },
      jTipo: () => { J.tipoFesta = v; if (!String(J.nome).trim()) { J.erro = 'Falta o nome do cliente.'; return desenharJanela(); } if (String(J.tel).replace(/\D/g, '').length < 10) { J.erro = 'Confira o WhatsApp (com DDD).'; return desenharJanela(); } J.erro = ''; J.passo = 5; desenharJanela(); },
      jSit: () => { J.situacao = v; desenharJanela(); }, jForma: () => { J.forma = v; desenharJanela(); },
      jSalvar: () => salvarCadastro(),
      jVerEvento: () => { const i = id; J = {}; fecharJanela(); S.evento = i; ir('evento', { empilhar: true }); },
      jOutroCadastro: () => { J = {}; novoCadastro(); },
      jColar: () => abrirJanela({ tipo: 'colar', texto: '', volta: { ...J } }),
      colarLer: () => {
        if (typeof lerSolicitacaoWhatsapp !== 'function') return;
        const s = lerSolicitacaoWhatsapp(J.texto || ''); const erros = typeof validarSolicitacao === 'function' ? validarSolicitacao(s) : {};
        if (!s || !s.reconhecida || Object.keys(erros).length) { J.erro = 'Não consegui ler esse pedido. Copie a mensagem inteira do cliente e tente de novo.'; return desenharJanela(); }
        const d = s.dados, cfg = precos(); const i = hora(d.inicio), f0 = hora(d.fim); let f = f0; if (f != null && i != null && f <= i) f += 24;
        const extrasPedido = (s.adicionais || []).map(x => ({ desc: x.qtd > 1 ? `${x.desc} (${x.qtd}×)` : x.desc, valor: String(r2(x.qtd * x.valor)).replace('.', ',') }));
        const obs = [d.obs, s.orcamento ? `Orçamento Nº ${s.orcamento} feito pelo cliente no site.` : ''].filter(Boolean).join('\n');
        abrirJanela({ tipo: 'novo', passo: 4, mes: s.dataISO.slice(0, 7), data: s.dataISO, ini: i == null ? 19 : Math.floor(i), fim: f == null ? 26 : Math.ceil(f), outroHorario: true, qtd: {}, outros: extrasPedido, nome: d.nome || '', tel: mascaraFone(d.telefone || ''), tipoFesta: TIPOS.includes(d.tipo) ? d.tipo : '', obs, situacao: 'orcamento', sinal: '', resto: '', forma: 'Pix', cfg, origem: s.orcamento || 'do site' });
        aviso('Pedido lido', { detalhe: 'Confira os passos e salve' });
      }
    };
    if (A[a]) { e.preventDefault(); try { await A[a](); } catch (x) { console.error('celular', a, x); } }
  }
  function digitou(e) {
    const el = e.target, c = el.dataset && el.dataset.c; if (!c) return;
    const v = el.value;
    if (c === 'pagValor') { S.pag.valor = v; const ev = achar(S.pagEvento); const n = num(v); const btn = corpo.querySelector('[data-a="salvarPag"]'); if (btn && ev) btn.disabled = !(n > 0 && n <= saldoPagamento(ev) + 0.009); return; }
    if (c === 'pagData') { S.pag.data = v; return; }
    if (!J.tipo) return;
    if (c === 'jNome') J.nome = v;
    else if (c === 'jTel') { const m = mascaraFone(v); if (m !== v) el.value = m; J.tel = m; }
    else if (c === 'jSinal') J.sinal = v;
    else if (c === 'jResto') J.resto = v;
    else if (c.startsWith('jOutro')) { J.outros[+el.dataset.i][el.dataset.campo] = v; atualizarTotais(); }
    else if (c === 'colarTexto') J.texto = v;
    else if (c === 'buscaTexto') { J.texto = v; if (e.type === 'input') desenharJanela(); }
    else if (c === 'sDesc') J.desc = v; else if (c === 'sValor') J.valor = v; else if (c === 'sData') J.data = v; else if (c === 'sCatTxt') J.cat = v;
    else if (c.startsWith('f_')) {
      if (el.dataset.lista) J.f[el.dataset.lista][+el.dataset.i][el.dataset.campo] = v;
      else { const k = c.slice(2); J.f[k] = k === 'telefone' ? mascaraFone(v) : v; if (k === 'telefone' && el.value !== J.f[k]) el.value = J.f[k]; }
      atualizarTotais();
    }
  }
  // ---------- trocar de versão ----------
  function irComputador(aba) {
    try { localStorage.setItem(LS, 'computador'); } catch (e) { } escolhido = 'computador';
    html.classList.remove('wil-cel'); if (J.tipo) fecharJanela();
    try { if (aba === 'resultados') switchTab('resultados'); else if (aba === 'admin') switchTab('gestao'); else if (typeof switchTab === 'function') switchTab('hoje'); } catch (e) { }
    botaoVoltarCelular();
  }
  function irCelular() { try { localStorage.setItem(LS, 'celular'); } catch (e) { } escolhido = 'celular'; html.classList.add('wil-cel'); document.getElementById('wilCelVolta')?.remove(); montar(); ir('hoje'); }
  function botaoVoltarCelular() {
    if (!telaPequena() || document.getElementById('wilCelVolta')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'wilCelVolta'; b.textContent = 'Versão do celular'; b.addEventListener('click', irCelular); document.body.appendChild(b);
  }
  window.wilCelular = { irCelular, irComputador, render };

  // ---------- ligar depois do login ----------
  async function ligar() {
    if (ligado) return; ligado = true;
    await lerPrecos();
    // quem fecha o contrato no celular volta para o celular
    const fecharContratoOrig = window.closeContract;
    if (typeof fecharContratoOrig === 'function') window.closeContract = function () { html.classList.remove('c-doc-aberto'); return fecharContratoOrig.apply(this, arguments); };
    const renderOrig = window.renderEventos;
    if (typeof renderOrig === 'function') window.renderEventos = function () { const r = renderOrig.apply(this, arguments); renderLogo(); return r; };
    if (modoCelular()) { montar(); render(); } else botaoVoltarCelular();
    setInterval(() => { if (S.tela === 'hoje' && !J.tipo) render(); }, 5 * 60 * 1000);
  }
  const concluirOrig = window.concluirLogin;
  if (typeof concluirOrig === 'function') {
    window.concluirLogin = async function () { const r = await concluirOrig.apply(this, arguments); setTimeout(ligar, 50); return r; };
  }
  // recarregou já logado (porta única) ou o concluirLogin já rodou
  const espiar = setInterval(() => { if (typeof usuarioAtual !== 'undefined' && usuarioAtual && document.documentElement.classList.contains('wil-liberado') && !document.getElementById('authGate')?.classList.contains('open') && typeof appStorageReady !== 'undefined' && appStorageReady) { clearInterval(espiar); setTimeout(ligar, 200); } }, 400);
})();
