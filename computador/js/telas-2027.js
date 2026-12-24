// WIL EVENTOS · Fase 3: telas Entradas, Saídas e Financeiro (resumo), conforme os modelos aprovados.
// Usa só os cálculos que o sistema já tem (movimentosFinanceiros, saldoPagamento, etc.): os números batem com o resto.
(function(){
  const NOVAS={
    entradas:{pane:'paneEntradas',btn:'tabEntradasBtn',nome:'Entradas',sub:'Todo dinheiro que entra na empresa e o que ainda vai entrar'},
    saidas:{pane:'paneSaidas',btn:'tabSaidasBtn',nome:'Saídas',sub:'Água, luz, internet, funcionários: tudo o que sai da empresa'},
    resumo:{pane:'paneResumo',btn:'tabResumoBtn',nome:'Financeiro',sub:'Resumo do mês: entrou − saiu = sobrou. Clique em um número para ver o detalhe.'},
    hoje:{pane:'paneHoje',btn:'tabHojeBtn',nome:'Hoje',sub:''},
    resultados:{pane:'paneResultados',btn:'tabResultadosBtn',nome:'Resultados',sub:'Como a empresa está indo no ano'},
    documentos:{pane:'paneDocumentos',btn:'tabDocumentosBtn',nome:'Documentos',sub:'Contratos, recibos, orçamentos e relatórios num lugar só'},
    evento:{pane:'paneEvento',btn:null,nome:'Evento',sub:''}
  };
  let ano=null, eventoAberto=null, abaEvento='resumo', voltarPara='hoje', filtroDocs='todos';
  const ANTIGOS=['paneEventos','paneDespesas','paneFinanceiro','paneCalendario','paneGestao'];
  const BOTOES_ANTIGOS=['tabEventosBtn','tabDespesasBtn','tabFinanceiroBtn','tabCalendarioBtn','tabGestaoBtn'];
  let mes=null; let atual=null;
  const $=(id)=>document.getElementById(id);
  const R=(v)=>fmtMoney(Math.round((Number(v)||0)*100)/100);
  const E=(s)=>typeof escHtml==='function'?escHtml(s):String(s==null?'':s);
  const hoje=()=>dataHojeISO();
  const dm=(iso)=>iso?iso.slice(8,10)+'/'+iso.slice(5,7):'';
  const dmy=(iso)=>iso?formatDateBR(iso):'';
  const festa=(iso)=>!iso?'':(iso.slice(0,4)===String(new Date().getFullYear())?dm(iso):dmy(iso));
  const nomeMes=(k)=>{const [y,m]=k.split('-');const n=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+m-1];return {curto:n,longo:n.charAt(0).toUpperCase()+n.slice(1)+' de '+y};};
  const limites=(k)=>{const [y,m]=k.split('-').map(Number);const fim=new Date(y,m,0).getDate();return {ini:`${k}-01`,fim:`${k}-${String(fim).padStart(2,'0')}`};};
  const venc=(ev)=>ev.vencimentoSaldo||ev.data||'';
  const dias=(iso)=>{if(!iso)return null;const a=new Date(hoje()+'T00:00:00'),b=new Date(iso+'T00:00:00');return Math.round((b-a)/86400000);};
  const tag=(t,k)=>`<span class="w-tag ${k||''}">${E(t)}</span>`;
  const linha=(t,s,v,op={})=>`<div class="w-linha${op.clique?' clicavel':''}" ${op.clique?`role="button" tabindex="0" onclick="${op.clique}"`:''}><div class="w-linha-txt"><b>${t}</b>${s?`<small>${s}</small>`:''}</div>${op.extra||''}<span class="w-valor ${op.cor||''}">${v}</span></div>`;
  const nota=(t,v,cor)=>`<div class="w-linha w-nota"><div class="w-linha-txt"><span class="${cor||''}">${t}</span></div><span class="w-valor ${cor||''}">${v}</span></div>`;
  const total=(t,v,cor)=>`<div class="w-total"><span>${t}</span><b class="${cor||''}">${v}</b></div>`;
  const kpi=(r,v,s,k)=>`<div class="w-kpi ${k||''}"><span>${r}</span><b data-wil-numero>${v}</b><small>${s}</small></div>`;
  const quadro=(t,s,corpo,rod,op={})=>`<section class="w-quadro"${op.id?` id="${op.id}"`:''}><div class="w-cab"><h2>${t}</h2>${s?`<p>${s}</p>`:''}</div><div class="w-corpo">${corpo||'<div class="w-vazio">Nada por aqui neste mês.</div>'}</div>${rod||''}</section>`;
  function barraMes(acoes){
    return `<div class="w-barra"><div class="w-mes"><button type="button" aria-label="Mês anterior" onclick="wilTelas.mudarMes(-1)">‹</button><span>${nomeMes(mes).longo}</span><button type="button" aria-label="Próximo mês" onclick="wilTelas.mudarMes(1)">›</button></div><div class="w-acoes">${acoes||''}</div></div>`;
  }
  // ---------- dados ----------
  function dadosEntradas(){
    const {ini,fim}=limites(mes); const lista=[];
    events.forEach(ev=>{ pagamentosEvento(ev).forEach(p=>{ if(p.data>=ini&&p.data<=fim) lista.push({ev,p}); }); });
    lista.sort((a,b)=>a.p.data.localeCompare(b.p.data));
    const entrou=lista.reduce((s,x)=>s+Number(x.p.valor||0),0);
    const doMes=lista.filter(x=>(x.ev.data||'').slice(0,7)===mes).reduce((s,x)=>s+Number(x.p.valor||0),0);
    const devem=events.filter(e=>eventoAtivo(e)&&e.status!=='Orçamento'&&saldoPagamento(e)>0.009).sort((a,b)=>venc(a).localeCompare(venc(b)));
    const falta=devem.reduce((s,e)=>s+saldoPagamento(e),0);
    const atrasados=devem.filter(e=>venc(e)&&venc(e)<hoje());
    const atrasado=atrasados.reduce((s,e)=>s+saldoPagamento(e),0);
    const prox=devem.filter(e=>{const d=dias(venc(e));return d!==null&&d>=0&&d<=7;});
    return {lista,entrou,doMes,outros:entrou-doMes,devem,falta,atrasados,atrasado,prox,proxV:prox.reduce((s,e)=>s+saldoPagamento(e),0)};
  }
  function dadosSaidas(){
    const {ini,fim}=limites(mes); const h=hoje(); const itens=[];
    movimentosFinanceiros().filter(m=>m.tipo==='Saída'&&m.data>=ini&&m.data<=fim).forEach(m=>{
      const d=despesas.find(x=>x.id===m.referencia);
      itens.push({desc:m.descricao,cat:m.categoria||'Saída',data:m.data,valor:m.valor,estado:'pago',id:d?d.id:null,evento:!d});
    });
    despesas.filter(d=>d.pago!==true&&(d.data||'').slice(0,7)===mes).forEach(d=>itens.push({desc:d.descricao,cat:d.categoria||d.tipo||'Saída',data:d.data,valor:Number(d.valor||0),estado:d.data<h?'atrasado':'apagar',id:d.id}));
    (typeof itensDespesasEventosFuturas==='function'?itensDespesasEventosFuturas():[]).filter(x=>(x.data||'').slice(0,7)===mes).forEach(x=>itens.push({desc:x.descricao,cat:'Evento',data:x.data,valor:x.valor,estado:'apagar',evento:true,eventoId:x.eventoId}));
    itens.sort((a,b)=>(a.data||'').localeCompare(b.data||''));
    const pendentes=[...despesas.filter(d=>d.pago!==true).map(d=>({desc:d.descricao,cat:d.categoria||'Saída',data:d.data,valor:Number(d.valor||0),id:d.id})),
      ...(typeof itensDespesasEventosFuturas==='function'?itensDespesasEventosFuturas():[]).map(x=>({desc:x.descricao,cat:'Evento',data:x.data,valor:x.valor,eventoId:x.eventoId}))].sort((a,b)=>(a.data||'').localeCompare(b.data||''));
    const soma=(arr)=>arr.reduce((s,x)=>s+Number(x.valor||0),0);
    const porTipo={}; itens.forEach(i=>{porTipo[i.cat]=(porTipo[i.cat]||0)+i.valor;});
    return {itens,total:soma(itens),pago:soma(itens.filter(i=>i.estado==='pago')),pendentes,falta:soma(pendentes),atrasados:pendentes.filter(p=>p.data&&p.data<h),porTipo};
  }
  // ---------- telas ----------
  function renderEntradas(){
    const d=dadosEntradas(), m=nomeMes(mes);
    const pg=d.lista.map(({ev,p})=>{const quit=saldoPagamento(ev)<=0.009;
      return linha(`${E(ev.cliente||'Cliente')} · ${E(/sinal|inicial/i.test(p.tipo||'')?'sinal':(quit?'restante':'pagamento'))}`,`${dm(p.data)} · ${E(p.forma||'forma não informada')} · ${E((ev.tipo||'festa').toLowerCase())} em ${festa(ev.data)}${quit?' · quitado':''}`,R(p.valor),{cor:'verde',clique:`abrirEventoDoPainel('${ev.id}')`});}).join('');
    const notas=d.lista.length?nota(`Desse total: festas de ${m.curto}`,R(d.doMes))+(d.outros>0.009?nota('Desse total: festas de outros meses',R(d.outros)):''):'';
    const dv=d.devem.map(ev=>{const v=venc(ev),n=dias(v);const atr=v&&v<hoje();
      return linha(`${E(ev.cliente||'Cliente')} · ${E((ev.tipo||'evento').toLowerCase())} ${festa(ev.data)}`,atr?`venceu em ${dm(v)}`:(n===null?'sem prazo':`vence em ${festa(v)}${n<=30?` · ${n===0?'hoje':n===1?'falta 1 dia':`faltam ${n} dias`}`:''}`),R(saldoPagamento(ev)),{cor:atr?'verm':'',extra:atr?tag('atrasado','mal'):'',clique:`abrirPagamento('${ev.id}')`});}).join('');
    $('paneEntradas').innerHTML=barraMes(`<button type="button" class="btn btn-primary" onclick="abrirPagamentoRapido()">+ Registrar pagamento</button>`)+
      `<div class="w-kpis">${kpi(`Entrou em ${m.curto}`,R(d.entrou),`${d.lista.length} ${d.lista.length===1?'pagamento recebido':'pagamentos recebidos'}`)}${kpi('Falta receber',R(d.falta),`${d.devem.length} ${d.devem.length===1?'cliente':'clientes'}`)}${kpi('Vai entrar nos próximos 7 dias',R(d.proxV),d.prox.map(e=>String(e.cliente||'').split(' ')[0]).join(' · ')||'nenhum vencimento','dest')}${kpi('Atrasado',R(d.atrasado),d.atrasados.length?d.atrasados.map(e=>String(e.cliente||'').split(' ')[0]).join(' · '):'ninguém atrasado',d.atrasado>0?'mal':'')}</div>`+
      `<div class="w-grade">${quadro(`Pagamentos recebidos em ${m.curto}`,'Cada pagamento no dia em que o dinheiro entrou',pg+notas,total(`Total recebido em ${m.curto}`,R(d.entrou),'verde'))}${quadro('Falta receber','Do prazo mais antigo para o mais novo',dv+(d.atrasado>0?nota('Desse total, já atrasado',R(d.atrasado),'verm'):''),total('Total a receber',R(d.falta),'verm'))}</div>`;
  }
  function renderSaidas(){
    const d=dadosSaidas(), m=nomeMes(mes);
    const est={pago:['pago','ok'],apagar:['a pagar','neutro'],atrasado:['atrasado','mal']};
    const it=d.itens.map(i=>{const acao=i.id&&i.estado!=='pago'?`<button type="button" class="w-mini" onclick="event.stopPropagation();marcarDespesaPaga('${i.id}')">Paguei</button>`:'';
      const apagar=i.id?`<button type="button" class="w-mini fraco" title="Excluir" onclick="event.stopPropagation();deleteDespesa('${i.id}')">Excluir</button>`:'';
      return linha(E(i.desc),`${E(i.cat)} · ${i.estado==='pago'?'pago em '+dm(i.data):(i.estado==='atrasado'?'venceu '+dm(i.data):'vence '+dm(i.data))}`,R(i.valor),{extra:`${tag(est[i.estado][0],est[i.estado][1])}${acao}${apagar}`,clique:i.id?`editDespesa('${i.id}')`:(i.eventoId?`abrirEventoDoPainel('${i.eventoId}')`:'')});}).join('');
    const pend=d.pendentes.map(p=>{const atr=p.data&&p.data<hoje();const n=dias(p.data);
      return linha(E(p.desc),atr?`venceu ${dm(p.data)}`:`vence ${festa(p.data)}${n!==null&&n<=30?` · ${n===0?'hoje':n===1?'falta 1 dia':`faltam ${n} dias`}`:''}`,R(p.valor),{cor:atr?'verm':'',extra:atr?tag('atrasado','mal'):''});}).join('');
    const tipos=Object.entries(d.porTipo).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([n,v])=>`<div class="w-tipo"><span>${E(n)}</span><b>${R(v)}</b></div>`).join('')||'<div class="w-vazio">Sem saídas neste mês.</div>';
    const atr=d.atrasados.reduce((s,x)=>s+x.valor,0);
    $('paneSaidas').innerHTML=barraMes(`<button type="button" class="btn btn-ghost" onclick="switchTab('despesas')">Categorias e funcionários</button><button type="button" class="btn btn-primary" onclick="openDespesaModal()">+ Lançar saída</button>`)+
      `<div class="w-kpis">${kpi(`Saídas de ${m.curto}`,R(d.total),`${d.itens.length} ${d.itens.length===1?'conta':'contas'}`)}${kpi('Já saiu (pago)',R(d.pago),`${d.itens.filter(i=>i.estado==='pago').length} pagas em ${m.curto}`)}${kpi('Falta pagar',R(d.falta),`${d.pendentes.length} ${d.pendentes.length===1?'conta':'contas'} no total`,'dest')}${kpi('Atrasado',R(atr),d.atrasados.length?d.atrasados.map(x=>x.desc).slice(0,2).join(' · '):'nada atrasado',atr>0?'mal':'')}</div>`+
      `<div class="w-grade w-grade-32">${quadro(`Saídas de ${m.curto}`,'Pagas no dia em que saíram; as que faltam pagar pelo vencimento',it,total(`Total de ${m.curto}`,R(d.total)))}<div class="w-coluna">${quadro('Falta pagar','Da mais urgente para a menos urgente',pend,total('Total a pagar',R(d.falta),'verm'))}<section class="w-quadro w-tipos"><div class="w-cab"><h2>Por tipo</h2></div><div class="w-tipos-grade">${tipos}</div></section></div></div>`;
  }
  function renderResumo(){
    const {ini,fim}=limites(mes), m=nomeMes(mes);
    const p=calcularPeriodoFinanceiro(ini,fim);
    // orçamento ainda não é dinheiro a receber: só contratos confirmados entram aqui
    p.receber=events.filter(e=>eventoAtivo(e)&&e.status!=='Orçamento').reduce((s,e)=>s+saldoPagamento(e),0);
    const nE=p.movimentos.filter(x=>x.tipo==='Entrada').length, nS=p.movimentos.filter(x=>x.tipo==='Saída').length;
    const festas=events.filter(e=>eventoAtivo(e)&&(e.data||'').slice(0,7)===mes);
    let antes=0,noMes=0,falta=0; festas.forEach(ev=>{pagamentosEvento(ev).forEach(pg=>{ if(pg.data<ini) antes+=pg.valor; else if(pg.data<=fim) noMes+=pg.valor; }); falta+=saldoPagamento(ev);});
    const contratos=festas.reduce((s,e)=>s+totalContrato(e),0);
    const outrosMeses=p.entradas-noMes;
    const seg=(v,cls,rot,quem)=>v>0.009?`<div class="w-seg ${cls}" style="flex:${v} 1 0"><b>${R(v)}</b></div>`:'';
    const leg=(v,rot,quem)=>v>0.009?`<div style="flex:${v} 1 0"><b>${rot}</b><small>${E(quem)}</small></div>`:'';
    const quem=(f)=>festas.map(ev=>[String(ev.cliente||'').split(' ')[0],f(ev)]).filter(x=>x[1]>0.009).map(x=>`${x[0]} ${Math.round(x[1])}`).join(' · ');
    const qa=quem(ev=>pagamentosEvento(ev).filter(pg=>pg.data<ini).reduce((s,pg)=>s+pg.valor,0));
    const qm=quem(ev=>pagamentosEvento(ev).filter(pg=>pg.data>=ini&&pg.data<=fim).reduce((s,pg)=>s+pg.valor,0));
    const qf=quem(ev=>saldoPagamento(ev));
    const barra=festas.length?`<div class="w-barra-festas">${seg(antes,'a')}${seg(noMes,'b')}${seg(falta,'c')}</div><div class="w-leg">${leg(antes,`Pago antes de ${m.curto}`,qa)}${leg(noMes,`Pago em ${m.curto}`,qm)}${leg(falta,'Falta receber',qf)}</div>
      <p class="w-explica">${Math.abs(outrosMeses)>0.009?`Dos <b>${R(p.entradas)}</b> que entraram em ${m.curto}, <b>${R(noMes)}</b> são de festas de ${m.curto} e <b>${R(outrosMeses)}</b> são de festas de outros meses.`:`Tudo o que entrou em ${m.curto} (<b>${R(p.entradas)}</b>) é de festas do próprio mês.`}</p>`:'<div class="w-vazio">Nenhuma festa neste mês.</div>';
    const caixa=(rot,v,link,cls)=>`<button type="button" class="w-caixa ${cls||''}" onclick="${link}"><span>${rot}</span><b data-wil-numero>${v}</b><small>${cls==='dest'?'como chegamos aqui':(rot==='Entrou'?`ver as ${nE} entradas`:`ver as ${nS} saídas pagas`)} →</small></button>`;
    $('paneResumo').innerHTML=barraMes(`<button type="button" class="btn btn-ghost" onclick="switchTab('financeiro')">Relatório completo e fechamento</button>`)+
      `<section class="w-quadro w-conta"><div class="w-cab"><h2>${m.longo}</h2><p>O que entrou e saiu de verdade no caixa</p></div><div class="w-equacao">${caixa('Entrou',R(p.entradas),"switchTab('entradas')",'verde')}<span class="w-sinal">−</span>${caixa('Saiu',R(p.saidas),"switchTab('saidas')",'verm')}<span class="w-sinal">=</span>${caixa('Sobrou no caixa',R(p.saldo),"switchTab('entradas')",'dest')}</div></section>`+
      `<div class="w-kpis w-kpis-3">${kpi('Ainda falta receber',R(p.receber),'de todos os clientes',p.receber>0?'mal':'')}${kpi('Ainda falta pagar',R(p.pagar),'de todas as contas')}${kpi('Se tudo for pago, fica',R(p.saldo+p.receber-p.pagar),`${R(p.saldo)} + ${R(p.receber)} − ${R(p.pagar)}`)}</div>`+
      `<section class="w-quadro w-festas"><div class="w-cab"><h2>Festas de ${m.curto}: contratos somam ${R(contratos)}</h2><p>Onde está cada parte desse valor${festas.length?` (${festas.length} ${festas.length===1?'evento':'eventos'})`:''}</p></div><div class="w-corpo-livre">${barra}</div></section>`;
  }

  // ---------- utilidades extras ----------
  const primeiro=(n)=>String(n||'').trim().split(/\s+/)[0]||'';
  const ativoConfirmado=(e)=>eventoAtivo(e)&&e.status!=='Orçamento';
  const somaDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
  const diaSemana=(iso)=>['dom','seg','ter','qua','qui','sex','sáb'][new Date(iso+'T12:00:00').getDay()];
  const fone=(ev)=>{let d=String(ev.telefone||'').replace(/\D/g,'');if(d.length>=10&&d.length<=11)d='55'+d;return d;};
  function abrirWhats(ev,texto,tipo){
    const url=`https://wa.me/${fone(ev)}?text=${encodeURIComponent(texto)}`;
    try{window.open(url,'_blank');}catch(e){}
    if(ev&&tipo){ if(!Array.isArray(ev.mensagensEnviadas))ev.mensagensEnviadas=[]; ev.mensagensEnviadas.push({tipo,data:hoje(),em:new Date().toISOString()}); try{persistEventos();}catch(e){} }
    if(typeof wilAviso==='function') wilAviso('WhatsApp aberto',{detalhe:`${ev?ev.cliente:''} · mensagem pronta para enviar`});
    render();
  }
  // Orçamentos do site que não chegaram no WhatsApp (busca na nuvem a cada 5 min e ao abrir a tela Hoje)
  let siteUltima=0; window.__wilSite=window.__wilSite||[];
  async function atualizarSite(forcar){
    if(!window.wilEventosDesktop?.syncListarOrcamentosSite) return;
    if(!forcar&&Date.now()-siteUltima<60000) return; siteUltima=Date.now();
    try{ const r=await window.wilEventosDesktop.syncListarOrcamentosSite(); if(r&&r.ok){ const antes=JSON.stringify(window.__wilSite); window.__wilSite=r.lista||[]; if(antes!==JSON.stringify(window.__wilSite)&&atual==='hoje') render(); } }catch(e){}
  }
  setInterval(()=>atualizarSite(true),5*60000);
  const haQuanto=(iso)=>{const m=Math.max(0,Math.round((Date.now()-Date.parse(iso))/60000)); if(m<60) return `há ${m} min`; const h=Math.round(m/60); if(h<24) return `há ${h} h`; const d=Math.round(h/24); return d===1?'ontem':`há ${d} dias`;};
  function mensagensDoDia(){
    const h=hoje(), amanha=somaDias(h,1), ontem=somaDias(h,-1), lista=[];
    const jaFoi=(ev,tipo)=>(ev.mensagensEnviadas||[]).some(m=>m.tipo===tipo&&m.data===h);
    events.filter(ativoConfirmado).forEach(ev=>{
      const saldo=saldoPagamento(ev), v=venc(ev), n=dias(v);
      if(saldo>0.009&&v&&v<h&&!jaFoi(ev,'atraso')) lista.push({ev,tipo:'atraso',titulo:`Saldo atrasado · ${primeiro(ev.cliente)}`,sub:`venceu ${dm(v)} · falta ${R(saldo)}`,texto:`Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nO saldo de ${R(saldo)} do seu evento (${dmy(ev.data)}) venceu em ${dmy(v)}. Pode me confirmar o pagamento, por favor?\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS`});
      else if(saldo>0.009&&n!==null&&n>=0&&n<=7&&!jaFoi(ev,'lembrete')) lista.push({ev,tipo:'lembrete',titulo:`Lembrete de saldo · ${primeiro(ev.cliente)}`,sub:`vence ${n===0?'hoje':dm(v)} · falta ${R(saldo)}`,texto:`Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nPassando para lembrar que o saldo de ${R(saldo)} do seu evento em ${dmy(ev.data)} vence ${n===0?'hoje':'em '+dmy(v)}.\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS`});
      if(ev.data===amanha&&!jaFoi(ev,'vespera')) lista.push({ev,tipo:'vespera',titulo:`Véspera · ${primeiro(ev.cliente)}`,sub:'horário, regras e entrega da chave',texto:`Olá, ${primeiro(ev.cliente)}! Amanhã é o grande dia! 🎉\n\nSeu evento no WIL EVENTOS será das ${ev.horaInicio||'(início)'} às ${ev.horaFim||'(fim)'}. O espaço fica liberado 3 horas antes para a montagem.\n\nLembretes: o lixo deve ficar ensacado dentro do salão e não é permitido fita dupla face, cola quente ou pregos nas paredes.\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS`});
      if(ev.data===ontem&&!jaFoi(ev,'pos')) lista.push({ev,tipo:'pos',titulo:`Pós-evento · ${primeiro(ev.cliente)}`,sub:'agradecimento e avaliação',texto:`Olá, ${primeiro(ev.cliente)}! Obrigada por escolher o WIL EVENTOS. 💚\n\nEsperamos que a festa tenha sido incrível! Se puder, deixe sua avaliação no Google: ajuda muito o nosso trabalho.\n\nAté a próxima!\nWIL EVENTOS`});
    });
    return lista;
  }
  // ---------- HOJE ----------
  function renderHoje(){
    const h=hoje(), fimSemana=somaDias(h,6), em30=somaDias(h,30);
    const semana=events.filter(e=>ativoConfirmado(e)&&e.data>=h&&e.data<=fimSemana).sort((a,b)=>a.data.localeCompare(b.data));
    const devem=events.filter(e=>ativoConfirmado(e)&&saldoPagamento(e)>0.009);
    const rec30=devem.filter(e=>venc(e)&&venc(e)>=h&&venc(e)<=em30), atras=devem.filter(e=>venc(e)&&venc(e)<h);
    const orc=events.filter(e=>e.status==='Orçamento'&&(e.data||'')>=h);
    const prox=events.filter(e=>ativoConfirmado(e)&&(typeof dataFimEvento==='function'?dataFimEvento(e):e.data)>=h).sort((a,b)=>a.data.localeCompare(b.data)).slice(0,8);
    const evLinha=(ev)=>{const s=saldoPagamento(ev);return `<div class="w-linha clicavel" role="button" tabindex="0" onclick="wilTelas.abrirEvento('${ev.id}')"><div class="w-data"><b>${ev.data.slice(8,10)}</b><small>${diaSemana(ev.data)}</small></div><div class="w-linha-txt"><b>${E(ev.cliente||'Cliente')} · ${E(ev.tipo||'Evento')}</b><small>${E(ev.horaInicio||'')}${ev.horaFim?'–'+E(ev.horaFim):''}${typeof contratoEstaConcluido==='function'&&contratoEstaConcluido(ev)?' · contrato assinado':''}</small></div>${s>0.009?tag('falta '+R(s),'mal'):tag('pago','ok')}</div>`;};
    const msgs=mensagensDoDia();
    window.__wilMsgs=msgs;
    window.__wilResumoHoje={semana:semana.length,tarefas:msgs.length+(typeof celularPedidosPendentes!=='undefined'?celularPedidosPendentes.length:0)+(window.__wilSite||[]).length};
    const cel=(typeof celularPedidosPendentes!=='undefined'?celularPedidosPendentes:[]);
    const celHtml=cel.map(p=>`<div class="w-linha"><div class="w-linha-txt"><b>${p.tipo==='orcamento'?'Orçamento':'Reserva'} pelo celular · ${E(primeiro(p.cliente)||'Cliente')}</b><small>${dm(p.data)} · ${R(p.total)}${p.tipo==='orcamento'?' · confira e salve':''}</small></div><button type="button" class="w-acao" onclick="wilTelas.abrirPedido('${p.id}')">Abrir</button></div>`).join('');
    atualizarSite(false);
    const site=window.__wilSite||[];
    const siteHtml=site.map((o,i)=>`<div class="w-linha w-linha-site"><div class="w-linha-txt"><b>Site, não chegou · ${E(primeiro(o.cliente)||'Cliente')}</b><small>${dm(o.data)} · ${R(o.total)} · feito ${E(haQuanto(o.criadoEm))}</small></div><div class="w-acoes-linha"><button type="button" class="w-acao" onclick="wilTelas.chamarSite(${i})">Chamar</button><button type="button" class="w-acao w-acao-claro" onclick="wilTelas.faleiSite(${i})">Já falei</button></div></div>`).join('');
    const msgHtml=siteHtml+celHtml+'§ORC§'+msgs.map((m,i)=>`<div class="w-linha"><div class="w-linha-txt"><b>${E(m.titulo)}</b><small>${E(m.sub)}</small></div><button type="button" class="w-acao" onclick="wilTelas.enviarMsg(${i})">Enviar</button></div>`).join('');
    const orcA=window.wilOrc?window.wilOrc.abertos(h):orc.map(e=>({ev:e,s:{texto:'sem resposta',classe:'neutro'}}));
    const orcHtml=orcA.slice(0,6).map(({ev,s})=>`<div class="w-linha w-linha-orc"><div class="w-linha-txt clicavel" role="button" tabindex="0" onclick="wilTelas.abrirEvento('${ev.id}')"><b>Orçamento · ${E(primeiro(ev.cliente)||'Cliente')} · ${dm(ev.data)}</b><small>${R(totalContrato(ev))} · <span class="w-orc-${s.classe}">${E(s.texto)}</span></small></div><div class="w-acoes-linha"><button type="button" class="w-acao" onclick="wilOrc.fechou('${ev.id}')">Fechou</button><button type="button" class="w-acao w-acao-claro" onclick="wilOrc.naoFechou('${ev.id}')">Não fechou</button></div></div>`).join('');
    const orcVencidos=orcA.filter(o=>o.s.vencido).length;
    const atalho=(t,f,pri)=>`<button type="button" class="w-atalho${pri?' pri':''}" onclick="${f}">${t}</button>`;
    $('paneHoje').innerHTML=`<div class="w-barra"><button type="button" class="w-busca" onclick="abrirPesquisaEventos()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Buscar cliente, CPF, telefone ou data</span><kbd>Ctrl+F</kbd></button><div class="w-acoes"><form class="w-codigo" onsubmit="event.preventDefault();wilTelas.buscarCodigo(this.codigo.value)"><input name="codigo" maxlength="12" placeholder="Orçamento WIL-…" aria-label="Número do orçamento do site" autocomplete="off"><button type="submit" class="btn btn-ghost">Buscar</button></form><button type="button" class="btn btn-primary" onclick="openEventModal()">+ Novo evento</button></div></div>`+
      `<div class="w-kpis">${kpi('Eventos nesta semana',String(semana.length),semana.map(e=>diaSemana(e.data)).join(', ')||'semana livre','dest')}${kpi('A receber em 30 dias',R(rec30.reduce((s,e)=>s+saldoPagamento(e),0)),`${rec30.length} ${rec30.length===1?'evento':'eventos'}`)}${kpi('Saldos atrasados',R(atras.reduce((s,e)=>s+saldoPagamento(e),0)),`${atras.length} ${atras.length===1?'evento':'eventos'}`,atras.length?'mal':'')}${kpi('Orçamentos abertos',String(orcA.length),orcA.length?(orcVencidos?`${orcVencidos} ${orcVencidos===1?'vencido':'vencidos'} · valem 7 dias`:'valem 7 dias'):'nenhum aberto',orcVencidos?'mal':'')}</div>`+
      `<div class="w-grade">${quadro('Próximos eventos',`Os próximos ${prox.length}, por data`,prox.map(evLinha).join(''),`<div class="w-rodape"><button type="button" class="w-link" onclick="switchTab('calendario')">Ver agenda completa →</button></div>`)}<div class="w-coluna">${quadro(site.length||orcA.length?'Orçamentos e mensagens de hoje':cel.length?'Do celular e mensagens de hoje':'Mensagens de hoje',orcA.length?'Orçamento vale 7 dias e não segura a data':'Um toque abre o WhatsApp com o texto pronto',msgHtml.replace('§ORC§',orcHtml)||'<div class="w-vazio">Nenhuma mensagem para hoje.</div>')}<section class="w-quadro"><div class="w-cab"><h2>Atalhos</h2></div><div class="w-atalhos">${atalho('Registrar pagamento','abrirPagamentoRapido()')}${atalho('Lançar saída','openDespesaModal()')}${atalho('Gerar contrato','abrirContratoRapido()')}${atalho('Colar solicitação','abrirColarSolicitacao()')}</div></section></div></div>`;
  }
  // ---------- EVENTO ----------
  const CHECK_PADRAO=['Vistoria antes da entrega','Chave e adicionais entregues','Vistoria depois e chave devolvida'];
  function renderEvento(){
    const ev=events.find(e=>e.id===eventoAberto); const p=$('paneEvento'); if(!ev){p.innerHTML='<div class="w-vazio">Evento não encontrado.</div>';return;}
    if(!Array.isArray(ev.checklist)) ev.checklist=CHECK_PADRAO.map(t=>({texto:t,feito:false}));
    const pagos=pagamentosEvento(ev), tot=totalContrato(ev), pago=valorPago(ev), falta=saldoPagamento(ev), v=venc(ev);
    const h1=document.querySelector('header .wil-brand-text h1'), sub=document.querySelector('header .wil-brand-text .sub');
    if(h1) h1.textContent=ev.cliente||'Evento'; if(sub) sub.textContent=`${ev.tipo||'Evento'} · ${typeof periodoEventoBR==='function'?periodoEventoBR(ev):dmy(ev.data)}${ev.horaInicio?' · '+ev.horaInicio+(ev.horaFim?'–'+ev.horaFim:''):''} · ${ev.status||''}`;
    const abas=[['resumo','Resumo'],['pagamentos','Pagamentos'],['contrato','Contrato'],['checklist','Checklist'],['historico','Histórico']];
    const pgLista=pagos.map(pg=>linha(dmy(pg.data),`${E(pg.forma||'forma não informada')}${pg.tipo&&!/^pagamento$/i.test(pg.tipo)?' · '+E(pg.tipo):''}`,R(pg.valor))).join('');
    const assinado=typeof contratoEstaConcluido==='function'&&contratoEstaConcluido(ev);
    const contratoCorpo=linha(assinado?`Assinado em ${dmy(String(ev.contratoConcluidoEm).slice(0,10))}`:'Ainda não assinado',assinado?'Contrato concluído':'Gere o contrato e envie para o cliente','',{extra:`<button type="button" class="w-acao" onclick="openContract('${ev.id}')">Abrir contrato</button>`});
    const chk=ev.checklist.map((c,i)=>`<label class="w-linha w-check"><input type="checkbox" ${c.feito?'checked':''} onchange="wilTelas.marcarCheck(${i},this.checked)"><span>${E(c.texto)}</span></label>`).join('');
    const msgs=(ev.mensagensEnviadas||[]).slice().reverse().map(m=>linha({atraso:'Cobrança de saldo atrasado',lembrete:'Lembrete de saldo',vespera:'Mensagem de véspera',pos:'Agradecimento pós-evento',cobranca:'Cobrança'}[m.tipo]||'Mensagem',`enviada em ${dmy(m.data)}`,'',{extra:tag('enviada','ok')})).join('');
    const hist=(ev.historico||[]).slice().reverse().map(x=>linha(E(x.texto),`${new Date(x.data).toLocaleString('pt-BR')} · ${E(x.usuarioNome||'')}`,'')).join('');
    let corpo='';
    if(abaEvento==='resumo') corpo=`<div class="w-kpis w-kpis-3">${kpi('Total do contrato',R(tot),E(ev.tipo||'Evento'))}${kpi('Pago',R(pago),`${pagos.length} ${pagos.length===1?'pagamento':'pagamentos'}`)}${kpi(falta>0.009?'Falta pagar':'Situação',falta>0.009?R(falta):'Quitado',falta>0.009?(v?(v<hoje()?'venceu ':'vence ')+dm(v):'sem prazo definido'):'nada pendente',falta>0.009?'mal':'')}</div><div class="w-grade">${quadro('Pagamentos','Corrigir ou estornar sempre guarda o original no histórico',pgLista)}<div class="w-coluna w-coluna-auto">${quadro('Checklist do evento',`${ev.checklist.filter(c=>c.feito).length} de ${ev.checklist.length} feito`,chk)}${quadro('Contrato','',contratoCorpo)}</div></div>`;
    if(abaEvento==='pagamentos') corpo=`<div class="w-grade w-grade-1">${quadro('Pagamentos',`Contrato ${R(tot)} − pago ${R(pago)} = ${falta>0.009?'falta '+R(falta):'quitado'}`,pgLista,total('Total pago',R(pago),'verde'))}</div>`;
    if(abaEvento==='contrato') corpo=`<div class="w-grade w-grade-1">${quadro('Contrato','',contratoCorpo+(msgs?'':''))}</div>`;
    if(abaEvento==='checklist') corpo=`<div class="w-grade w-grade-1">${quadro('Checklist do evento','Marque conforme for fazendo: fica salvo no evento',chk)}</div>`;
    if(abaEvento==='historico') corpo=`<div class="w-grade">${quadro('Histórico','Tudo o que mudou neste evento',hist)}${quadro('Mensagens enviadas','Pelo WhatsApp, a partir do sistema',msgs)}</div>`;
    p.innerHTML=`<div class="w-barra"><button type="button" class="w-link" onclick="switchTab('${voltarPara}')">‹ Voltar</button><div class="w-mes"></div><div class="w-acoes">${falta>0.009?`<button type="button" class="btn btn-primary" onclick="abrirPagamento('${ev.id}')">Registrar pagamento</button>`:''}<button type="button" class="btn btn-ghost" onclick="gerarPdfRecibo('${ev.id}')">Recibo</button><button type="button" class="btn btn-ghost" onclick="wilTelas.whatsEvento()">WhatsApp</button><button type="button" class="btn btn-ghost" onclick="editEvent('${ev.id}')">Editar</button></div></div>`+
      `<div class="w-abas" role="tablist">${abas.map(([k,t])=>`<button type="button" role="tab" aria-selected="${k===abaEvento}" class="${k===abaEvento?'on':''}" onclick="wilTelas.aba('${k}')">${t}</button>`).join('')}</div>`+corpo;
  }
  // ---------- RESULTADOS ----------
  function renderResultados(){
    const Y=ano, ant=String(+Y-1); const mesesN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
    const mov=movimentosFinanceiros();
    const porMes=(y,tipo)=>mesesN.map((_,i)=>{const k=`${y}-${String(i+1).padStart(2,'0')}`;return mov.filter(m=>m.tipo===tipo&&m.data.slice(0,7)===k).reduce((s,m)=>s+m.valor,0);});
    const eA=porMes(Y,'Entrada'), eB=porMes(ant,'Entrada'), sA=porMes(Y,'Saída');
    const fat=eA.reduce((a,b)=>a+b,0), fatAnt=eB.reduce((a,b)=>a+b,0), saidas=sA.reduce((a,b)=>a+b,0);
    const evAno=events.filter(e=>(e.data||'').slice(0,4)===Y);
    const fechados=evAno.filter(ativoConfirmado), pedidos=evAno.length;
    const medio=fechados.length?fechados.reduce((s,e)=>s+totalContrato(e),0)/fechados.length:0;
    const var_=fatAnt>0?Math.round((fat-fatAnt)/fatAnt*100):null;
    // gráfico de colunas
    const W=640,H=300,L=52,Rr=8,T=16,B=28,pw=W-L-Rr,ph=H-T-B; const mx=Math.max(1000,...eA,...eB); const passo=Math.pow(10,Math.floor(Math.log10(mx)))*(mx/Math.pow(10,Math.floor(Math.log10(mx)))>5?2:1); const topo=Math.ceil(mx/passo)*passo;
    let g=''; for(let v=0;v<=topo+0.1;v+=passo){const y=T+ph-ph*v/topo;g+=`<line x1="${L}" x2="${W-Rr}" y1="${y}" y2="${y}" stroke="#eee3c6"/><text x="${L-8}" y="${y+4}" text-anchor="end" font-size="11" fill="#4d6158">${v>=1000?(v/1000)+'k':v}</text>`;}
    const bw=pw/12, w=(bw-10)/2;
    eA.forEach((va,i)=>{const x=L+i*bw+5;[[eB[i],'#b9c9c0',ant],[va,'#005335',Y]].forEach(([v,c,rot],j)=>{const hh=ph*v/topo,xx=x+j*(w+2),y=T+ph-hh;if(hh>0)g+=`<path d="M${xx},${T+ph} V${y+Math.min(4,hh)} Q${xx},${y} ${xx+Math.min(4,w/2)},${y} H${xx+w-Math.min(4,w/2)} Q${xx+w},${y} ${xx+w},${y+Math.min(4,hh)} V${T+ph} Z" fill="${c}"><title>${mesesN[i]} ${rot}: ${R(v)}</title></path>`;});g+=`<text x="${x+w+1}" y="${H-8}" text-anchor="middle" font-size="11" fill="#4d6158">${mesesN[i]}</text>`;});
    const grafico=`<div class="w-leg-g"><span><i style="background:#005335"></i>${Y}</span><span><i style="background:#b9c9c0"></i>${ant}</span></div><svg class="w-grafico" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Faturamento por mês">${g}</svg>`;
    // tipos
    const tipos={}; fechados.forEach(e=>{const t=e.tipo||'Outros';tipos[t]=(tipos[t]||0)+1;}); let lt=Object.entries(tipos).sort((a,b)=>b[1]-a[1]); if(lt.length>3){const resto=lt.slice(2).reduce((s,x)=>s+x[1],0);lt=[...lt.slice(0,2),['Outros tipos',resto]];}
    const mxT=Math.max(1,...lt.map(x=>x[1]));
    const tiposHtml=lt.map(([n,v])=>`<div class="w-linha"><div class="w-linha-txt" style="flex:0 1 128px"><b style="font-weight:400">${E(n)}</b></div><div class="w-barrinha"><i style="width:${v/mxT*100}%"></i></div><span class="w-valor">${v}</span></div>`).join('');
    // fins de semana
    const fds=mesesN.map((nm,i)=>{const y=+Y,m=i;const n=new Date(y,m+1,0).getDate();let tot=0,ok=0;for(let d=1;d<=n;d++){const dt=new Date(y,m,d);const wd=dt.getDay();if(wd===0||wd===6){tot++;const iso=`${Y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(events.some(e=>ativoConfirmado(e)&&eventoOcupaData(e,iso)))ok++;}}return {nm,p:tot?ok/tot:0,ok,tot};});
    const tom=(p)=>p<.25?'#efe5c8':p<.5?'#d8e6de':p<.75?'#7fa894':p<1?'#2f7356':'#005335';
    const fdsHtml=fds.map(f=>`<div class="w-fds" title="${f.nm}: ${f.ok} de ${f.tot} dias de fim de semana com evento" style="background:${tom(f.p)};color:${f.p>=.5?'#fff':'#13261f'}"><small>${f.nm}</small><b>${Math.round(f.p*100)}%</b></div>`).join('');
    const mediaFds=Math.round(fds.reduce((s,f)=>s+f.p,0)/12*100);
    const anos=[...new Set([String(new Date().getFullYear()),...events.map(e=>(e.data||'').slice(0,4)).filter(x=>/^\d{4}$/.test(x))])].sort().slice(-3);
    $('paneResultados').innerHTML=`<div class="w-barra"><div class="w-seletor">${anos.map(a=>`<button type="button" class="${a===Y?'on':''}" onclick="wilTelas.ano('${a}')">${a}</button>`).join('')}</div><div class="w-mes"></div><div class="w-acoes"><button type="button" class="btn btn-ghost" onclick="gerarRelatorioFinanceiroGerencial()">Baixar PDF</button></div></div>`+
      `<div class="w-kpis">${kpi('Faturamento do ano',R(fat),var_===null?'sem comparação com '+ant:(var_>=0?'+':'')+var_+'% sobre '+ant,'dest')}${kpi('Lucro do ano',R(fat-saidas),R(saidas)+' em saídas')}${kpi('Valor médio por evento',R(medio),`${fechados.length} ${fechados.length===1?'evento':'eventos'}`)}${kpi('Pedidos que viraram evento',pedidos?Math.round(fechados.length/pedidos*100)+'%':'—',`${fechados.length} de ${pedidos} pedidos`)}</div>`+
      `<div class="w-grade w-grade-32">${quadro('Faturamento por mês',`Recebido pela data do pagamento · total ${Y}: ${R(fat)}`,'')}<div class="w-coluna w-coluna-auto">${quadro('Eventos por tipo',`${fechados.length} em ${Y}`,tiposHtml)}<section class="w-quadro"><div class="w-cab"><h2>Fins de semana vendidos</h2><p>Média do ano: ${mediaFds}%</p></div><div class="w-fds-grade">${fdsHtml}</div></section></div></div>`;
    const c=$('paneResultados').querySelector('.w-grade .w-quadro .w-corpo'); if(c){c.classList.add('w-corpo-grafico');c.innerHTML=grafico;}
  }
  // ---------- DOCUMENTOS ----------
  function renderDocumentos(){
    const {ini,fim}=limites(mes), m=nomeMes(mes), h=hoje(); const docs=[];
    events.forEach(ev=>{
      pagamentosEvento(ev).forEach(pg=>{ if(pg.data>=ini&&pg.data<=fim) docs.push({tipo:'Recibo',data:pg.data,nome:ev.cliente,info:`${R(pg.valor)} · ${dm(pg.data)}`,estado:['emitido','ok'],abrir:`gerarPdfRecibo('${ev.id}')`}); });
      const ass=ev.contratoConcluidoEm?String(ev.contratoConcluidoEm).slice(0,10):'';
      if(ass>=ini&&ass<=fim) docs.push({tipo:'Contrato',data:ass,nome:ev.cliente,info:`${E((ev.tipo||'evento').toLowerCase())} ${festa(ev.data)} · assinado ${dm(ass)}`,estado:['assinado','ok'],abrir:`openContract('${ev.id}')`});
      if(ativoConfirmado(ev)&&!ass&&(ev.data||'')>=h&&(ev.data||'').slice(0,7)>=mes&&(ev.data||'').slice(0,7)<=mes) docs.push({tipo:'Contrato',data:ev.data,nome:ev.cliente,info:`${E((ev.tipo||'evento').toLowerCase())} ${festa(ev.data)}`,estado:['sem assinatura','neutro'],abrir:`openContract('${ev.id}')`});
      if(ev.status==='Orçamento'&&(ev.data||'').slice(0,7)===mes) docs.push({tipo:'Orçamento',data:ev.data,nome:ev.cliente,info:`${R(totalContrato(ev))} · festa ${festa(ev.data)}`,estado:['aberto','neutro'],abrir:`wilTelas.abrirEvento('${ev.id}')`});
    });
    docs.sort((a,b)=>(b.data||'').localeCompare(a.data||''));
    const filtrados=docs.filter(d=>filtroDocs==='todos'||d.tipo.toLowerCase()===filtroDocs);
    const linhaDoc=(d)=>`<div class="w-linha"><span class="w-doc-tipo t-${d.tipo.normalize('NFD').replace(/[^a-z]/gi,'').toLowerCase()}">${d.tipo}</span><div class="w-linha-txt"><b>${E(d.nome||'Cliente')}</b><small>${d.info}</small></div><span class="w-doc-est">${tag(d.estado[0],d.estado[1])}</span><button type="button" class="w-acao" onclick="${d.abrir}">Abrir</button></div>`;
    const semAss=events.filter(e=>ativoConfirmado(e)&&!e.contratoConcluidoEm&&(e.data||'')>=h).sort((a,b)=>a.data.localeCompare(b.data));
    const orcs=events.filter(e=>e.status==='Orçamento'&&(e.data||'')>=h);
    const nRec=docs.filter(d=>d.tipo==='Recibo'), somaRec=events.reduce((s,ev)=>s+pagamentosEvento(ev).filter(pg=>pg.data>=ini&&pg.data<=fim).reduce((a,b)=>a+b.valor,0),0);
    const aten=[...semAss.slice(0,4).map(ev=>linha(`Contrato de ${E(primeiro(ev.cliente))}`,`sem assinatura · festa ${festa(ev.data)}`,'',{extra:`<button type="button" class="w-acao" onclick="openContract('${ev.id}')">Abrir</button>`})),
      ...orcs.slice(0,3).map(ev=>linha(`Orçamento de ${E(primeiro(ev.cliente))}`,`festa ${festa(ev.data)} · ${window.wilOrc?window.wilOrc.situacao(ev,h).texto:'sem resposta'}`,'',{extra:`<button type="button" class="w-acao" onclick="wilTelas.perguntarOrcamento('${ev.id}')">Perguntar</button>`}))].join('');
    const filtros=['todos','contrato','recibo','orçamento'].map(f=>`<button type="button" class="${f===filtroDocs?'on':''}" onclick="wilTelas.filtroDocs('${f}')">${f==='todos'?'Todos':f.charAt(0).toUpperCase()+f.slice(1)+'s'}</button>`).join('');
    const novo=(t,f)=>`<button type="button" class="w-atalho" onclick="${f}">+ ${t}</button>`;
    $('paneDocumentos').innerHTML=barraMes(`<button type="button" class="btn btn-ghost" onclick="abrirCentroRelatorios()">Relatórios</button>`)+
      `<div class="w-kpis">${kpi('Esperando assinatura',String(semAss.length),semAss.length?semAss.map(e=>primeiro(e.cliente)).slice(0,3).join(' · '):'tudo assinado',semAss.length?'dest':'')}${kpi('Contratos assinados',String(docs.filter(d=>d.tipo==='Contrato'&&d.estado[0]==='assinado').length),'em '+m.curto)}${kpi('Recibos emitidos',String(nRec.length),`em ${m.curto} · ${R(somaRec)}`)}${kpi('Orçamentos abertos',String(orcs.length),orcs.length?orcs.map(e=>primeiro(e.cliente)).slice(0,3).join(' · '):'nenhum')}</div>`+
      `<div class="w-grade w-grade-32"><section class="w-quadro"><div class="w-cab w-cab-linha"><h2>${m.longo}</h2><div class="w-seletor">${filtros}</div></div><div class="w-corpo">${filtrados.map(linhaDoc).join('')||'<div class="w-vazio">Nenhum documento neste mês.</div>'}</div></section><div class="w-coluna">${quadro('Precisa de atenção','O que está parado esperando alguém',aten||'<div class="w-vazio">Nada parado.</div>')}<section class="w-quadro"><div class="w-cab"><h2>Gerar documento</h2></div><div class="w-atalhos">${novo('Contrato','abrirContratoRapido()')}${novo('Recibo',"wilTelas.reciboRapido()")}${novo('Orçamento',"wilTelas.novoOrcamento()")}${novo('Relatório do mês','gerarRelatorioFinanceiroGerencial()')}</div></section></div></div>`;
  }
  const RENDER={entradas:renderEntradas,saidas:renderSaidas,resumo:renderResumo,hoje:renderHoje,evento:renderEvento,resultados:renderResultados,documentos:renderDocumentos};
  function render(){ if(atual&&RENDER[atual]){ try{RENDER[atual]();}catch(e){console.error('telas-2027',e);} } }
  // ---------- navegação ----------
  function montar(){
    const wrap=document.querySelector('.wrap'); if(!wrap||$('paneEntradas'))return;
    const ref=$('paneGestao');
    Object.values(NOVAS).forEach(n=>{const d=document.createElement('div');d.id=n.pane;d.className='w-tela';d.style.display='none';wrap.insertBefore(d,ref);});
    mes=hoje().slice(0,7); ano=hoje().slice(0,4);
  }
  function botoesMenu(){
    const menu=$('wilMenu'); if(!menu||$('tabEntradasBtn'))return;
    const mk=(k,ico)=>{const b=document.createElement('button');b.type='button';b.className='tab';b.id=NOVAS[k].btn;b.innerHTML=`<span class="modern-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ico}</svg></span>${NOVAS[k].nome}`;b.addEventListener('click',()=>switchTab(k));return b;};
    const e=mk('entradas','<path d="M12 19V5M6 11l6-6 6 6"/>'), s=mk('saidas','<path d="M12 5v14M6 13l6 6 6-6"/>'), r=mk('resumo','<path d="M4 19h16M7 15v-4M12 15V7M17 15v-6"/>');
    const fin=$('tabFinanceiroBtn'), desp=$('tabDespesasBtn'), antigoHoje=$('tabEventosBtn'), adm=$('tabGestaoBtn'), agenda=$('tabCalendarioBtn');
    const hj=mk('hoje','<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'), rs=mk('resultados','<path d="M4 19h16M7 15l4-4 3 3 5-6"/>'), dc=mk('documentos','<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>');
    menu.insertBefore(hj,antigoHoje); menu.insertBefore(rs,agenda);
    menu.insertBefore(e,fin); menu.insertBefore(s,fin); menu.insertBefore(r,fin); menu.insertBefore(dc,adm);
    [fin,desp,antigoHoje].forEach(b=>{ if(b) b.classList.add('w-oculto'); });
  }
  const original=window.switchTab;
  window.switchTab=function(t){
    if(t==='eventos') t='hoje';
    document.body.classList.toggle('w-na-hoje',t==='hoje');
    if(t!=='evento'&&NOVAS[t]) voltarPara=t; else if(!NOVAS[t]) voltarPara=t;
    if(NOVAS[t]){
      ANTIGOS.forEach(id=>{const p=$(id); if(p){p.style.display='none';p.classList.remove('pane-active');}});
      BOTOES_ANTIGOS.forEach(id=>{const b=$(id); if(b) b.classList.remove('active');});
      Object.entries(NOVAS).forEach(([k,n])=>{const p=$(n.pane),b=$(n.btn); if(p){p.style.display=k===t?'flex':'none';p.classList.toggle('pane-active',k===t);} if(b) b.classList.toggle('active',k===t);});
      atual=t; if(t!=='evento') tituloNovo(t); render(); if(t==='hoje') window.wilInterface2027&&wilInterface2027.atualizarTitulo&&tituloHoje(); return;
    }
    Object.values(NOVAS).forEach(n=>{const p=$(n.pane),b=$(n.btn); if(p){p.style.display='none';p.classList.remove('pane-active');} if(b) b.classList.remove('active');});
    atual=null;
    const r=original.apply(this,arguments);
    // "Despesas" e "Financeiro" antigos continuam acessíveis pelos botões das telas novas: o menu marca a tela nova correspondente
    if(t==='despesas') {$('tabSaidasBtn')?.classList.add('active');}
    if(t==='financeiro') {$('tabResumoBtn')?.classList.add('active');}
    return r;
  };
  // Topo da tela Hoje: a data e o que tem para fazer (no lugar do "Boa noite, fulano").
  function resumoHoje(){ const r=window.__wilResumoHoje||{semana:0,tarefas:0}; const p=[r.semana?`${r.semana} ${r.semana===1?'evento':'eventos'} nesta semana`:'Semana sem eventos']; p.push(r.tarefas?`${r.tarefas} ${r.tarefas===1?'mensagem para mandar':'mensagens para mandar'}`:'nada pendente para hoje'); return p.join(' · '); }
  function tituloHoje(){ const h1=document.querySelector('header .wil-brand-text h1'), sub=document.querySelector('header .wil-brand-text .sub'); if(h1){const d=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}); h1.textContent=d.charAt(0).toUpperCase()+d.slice(1);} if(sub) sub.textContent=resumoHoje(); }
  window.wilResumoHoje=resumoHoje;
  function tituloNovo(t){ if(t==='hoje'){tituloHoje();return;} const h1=document.querySelector('header .wil-brand-text h1'), sub=document.querySelector('header .wil-brand-text .sub'); if(h1) h1.textContent=NOVAS[t].nome; if(sub) sub.textContent=NOVAS[t].sub; }
  // redesenha a tela nova aberta sempre que o sistema atualizar os números
  ['renderFinanceiroProfissional','renderDespesas','renderEventos'].forEach(nome=>{ const f=window[nome]; if(typeof f!=='function'||f.__telas)return; const g=function(){const r=f.apply(this,arguments); render(); return r;}; g.__telas=true; window[nome]=g; });
  window.wilTelas={
    abrirEvento(id){ eventoAberto=id; abaEvento='resumo'; const volta=atual&&atual!=='evento'?atual:voltarPara; window.switchTab('evento'); voltarPara=volta; },
    aba(k){ abaEvento=k; render(); },
    marcarCheck(i,v){ const ev=events.find(e=>e.id===eventoAberto); if(!ev||!ev.checklist||!ev.checklist[i])return; ev.checklist[i].feito=!!v; if(typeof registrarHistorico==='function') registrarHistorico(ev,`Checklist: "${ev.checklist[i].texto}" ${v?'feito':'desmarcado'}.`); persistEventos(); if(v&&typeof wilAviso==='function') wilAviso('Checklist atualizado',{detalhe:ev.checklist[i].texto}); render(); },
    abrirPedido(id){ const p=(typeof celularPedidosPendentes!=='undefined'?celularPedidosPendentes:[]).find(x=>x.id===id); if(!p)return;
      if(p.tipo==='orcamento'&&p.resumo&&typeof analisarSolicitacaoColada==='function'){ const c=document.getElementById('solicitacaoTexto'); c.value=p.resumo; analisarSolicitacaoColada(); if(solicitacaoLida){ criarOrcamentoDaSolicitacao(); celularPedidoEmAberto=id; return; } }
      abrirPedidoCelular(id); },
    async buscarCodigo(texto){
      const cod=String(texto||'').trim(); if(!cod) return;
      if(!window.wilEventosDesktop?.syncBuscarOrcamentoSite){ if(typeof wilAviso==='function') wilAviso('Atualize o sistema para buscar pelo número',{tipo:'erro'}); return; }
      const botao=document.querySelector('#paneHoje .w-codigo button');
      const r=typeof window.wilProgresso==='function'?await window.wilProgresso(botao,()=>window.wilEventosDesktop.syncBuscarOrcamentoSite(cod),'Achei'):await window.wilEventosDesktop.syncBuscarOrcamentoSite(cod);
      if(!r?.ok){ if(typeof wilAviso==='function') wilAviso('Orçamento não encontrado',{tipo:'erro',detalhe:r?.erro||''}); return; }
      const ja=events.find(e=>String(e.obs||'').includes(r.codigo)); if(ja){ if(typeof wilAviso==='function') wilAviso('Esse orçamento já está no sistema',{detalhe:ja.cliente}); window.wilTelas.abrirEvento(ja.id); return; }
      window.wilEventosDesktop?.syncMarcarStatusSite?.(r.codigo,'recebido').catch?.(()=>{}); window.__wilSite=(window.__wilSite||[]).filter(x=>x.codigo!==r.codigo);
      const c=document.getElementById('solicitacaoTexto'); c.value=r.dados.resumo||''; analisarSolicitacaoColada();
      if(!solicitacaoLida){ abrirColarSolicitacao(); c.value=r.dados.resumo||''; analisarSolicitacaoColada(); return; }
      criarOrcamentoDaSolicitacao();
      if(typeof wilAviso==='function') wilAviso(`Orçamento ${r.codigo} carregado`,{detalhe:'Confira e toque em Salvar'});
    },
    chamarSite(i){ const o=(window.__wilSite||[])[i]; if(!o) return; const nome=primeiro(o.cliente); abrirWhats({telefone:o.telefone,cliente:o.cliente},`Oi, ${nome}! Aqui é a Wil, do WIL EVENTOS. Vi que você montou um orçamento no nosso site para o dia ${dm(o.data)} (nº ${o.codigo}). Posso te ajudar a garantir a data?`); },
    async faleiSite(i){ const o=(window.__wilSite||[])[i]; if(!o) return; window.__wilSite=window.__wilSite.filter(x=>x!==o); render(); const r=await window.wilEventosDesktop?.syncMarcarStatusSite?.(o.codigo,'falado'); if(typeof wilAviso==='function') wilAviso(r&&r.ok?'Anotado: os avisos desse orçamento param':'Não foi possível anotar agora',{tipo:r&&r.ok?'ok':'erro',detalhe:o.codigo}); },
    enviarMsg(i){ const m=(window.__wilMsgs||[])[i]; if(m) abrirWhats(m.ev,m.texto,m.tipo); },
    whatsEvento(){ const ev=events.find(e=>e.id===eventoAberto); if(!ev)return; const f=saldoPagamento(ev); abrirWhats(ev,f>0.009?`Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nSegue o resumo do seu evento no WIL EVENTOS (${dmy(ev.data)}):\nContrato: ${R(totalContrato(ev))}\nPago: ${R(valorPago(ev))}\nFalta: ${R(f)}${venc(ev)?' · vence '+dmy(venc(ev)):''}\n\nQualquer dúvida estou à disposição.\nWIL EVENTOS`:`Olá, ${primeiro(ev.cliente)}! Tudo certo com o seu evento no WIL EVENTOS (${dmy(ev.data)}). Qualquer dúvida estou à disposição. 💚`,f>0.009?'cobranca':null); },
    perguntarOrcamento(id){ const ev=events.find(e=>e.id===id); if(ev) abrirWhats(ev,`Olá, ${primeiro(ev.cliente)}! Tudo bem? 😊\n\nPassando para saber se você conseguiu ver o orçamento para o dia ${dmy(ev.data)}. A data ainda está disponível, posso reservar para você?\n\nWIL EVENTOS`,'orcamento'); },
    reciboRapido(){ const lista=events.filter(e=>valorPago(e)>0.009).sort((a,b)=>(b.dataUltimoPagamento||'').localeCompare(a.dataUltimoPagamento||'')); if(typeof abrirSelecaoEventoRapida==='function'){ abrirSelecaoEventoRapida('recibo',lista); const t=document.querySelector('#overlaySelecaoEventoRapida h2, #overlaySelecaoEventoRapida .modal-title'); if(t) t.textContent='Gerar recibo'; } },
    novoOrcamento(){ openEventModal(); const st=document.getElementById('fStatus'); if(st){ st.value='Orçamento'; st.dispatchEvent(new Event('change',{bubbles:true})); } },
    filtroDocs(f){ filtroDocs=f; render(); },
    ano(a){ ano=a; render(); },
    mudarMes(n){const [y,m]=mes.split('-').map(Number);const d=new Date(y,m-1+n,1);mes=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;render();}, render, get mes(){return mes;}, set mes(v){mes=v;render();} };
  window.classePagamentoAgenda=function(ev){ if(!ev) return ''; if(ev.status==='Cancelado') return 'ag-canc'; if(ev.status==='Orçamento') return 'ag-orc'; return saldoPagamento(ev)>0.009?'ag-falta':'ag-pago'; };
  const execSel=window.executarSelecaoEventoRapida; if(typeof execSel==='function'){ window.executarSelecaoEventoRapida=function(acao,id){ if(acao==='recibo'){ if(typeof fecharSelecaoEventoRapida==='function') fecharSelecaoEventoRapida(); return gerarPdfRecibo(id);} return execSel.apply(this,arguments); }; }
  const abrirPainel=window.abrirEventoDoPainel; window.abrirEventoDoPainel=function(id){ if(events.some(e=>e.id===id)) return window.wilTelas.abrirEvento(id); return abrirPainel&&abrirPainel.apply(this,arguments); };
  function iniciar(){ montar(); botoesMenu(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
