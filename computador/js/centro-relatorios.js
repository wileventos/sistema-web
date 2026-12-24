const CENTRO_RELATORIOS = [
  {id:'financeiro',icone:'📊',titulo:'Financeiro',descricao:'Relatório financeiro gerencial completo.',pdf:true,excel:true},
  {id:'agenda',icone:'📅',titulo:'Agenda de Eventos',descricao:'Eventos agendados no período selecionado.',pdf:true,excel:true},
  {id:'funcionarios',icone:'👥',titulo:'Funcionários',descricao:'Escalas, funções, eventos e valores.',pdf:true,excel:true},
  {id:'receber',icone:'💰',titulo:'Contas a Receber',descricao:'Saldos pendentes e vencimentos do período.',pdf:true,excel:true},
  {id:'pagar',icone:'🧾',titulo:'Contas a Pagar',descricao:'Despesas mensais e custos de eventos.',pdf:true,excel:true},
  {id:'despesas',icone:'📦',titulo:'Despesas Mensais',descricao:'Despesas por data, categoria e situação.',pdf:true,excel:true},
  {id:'contratos',icone:'📄',titulo:'Contratos',descricao:'Contratos marcados como concluídos e conferidos.',pdf:true,excel:false},
  {id:'recibos',icone:'🧾',titulo:'Recibos',descricao:'Pagamentos recebidos no período, um por recibo.',pdf:true,excel:false},
  {id:'fechamento',icone:'📈',titulo:'Fechamento Mensal',descricao:'Meses fechados e respectivos resultados.',pdf:true,excel:true},
  {id:'auditoria',icone:'📜',titulo:'Auditoria',descricao:'Ações registradas no sistema.',pdf:true,excel:true}
];

function centroRelatoriosPeriodo(){
  const inicio=document.getElementById('relatorioDataInicio')?.value||`${dataHojeISO().slice(0,7)}-01`;
  const fim=document.getElementById('relatorioDataFim')?.value||dataHojeISO();
  return {inicio,fim};
}
function abrirCentroRelatorios(){
  const hoje=new Date(),primeiro=`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}-01`;
  const fim=`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}-${String(new Date(hoje.getFullYear(),hoje.getMonth()+1,0).getDate()).padStart(2,'0')}`;
  const ini=document.getElementById('relatorioDataInicio'),end=document.getElementById('relatorioDataFim');
  if(ini&&!ini.value)ini.value=primeiro;
  if(end&&!end.value)end.value=fim;
  renderCentroRelatorios();
  document.getElementById('overlayCentroRelatorios')?.classList.add('open');
}
function fecharCentroRelatorios(){document.getElementById('overlayCentroRelatorios')?.classList.remove('open')}
function definirMesAtualRelatorios(){
  const hoje=new Date(),mes=String(hoje.getMonth()+1).padStart(2,'0'),ano=hoje.getFullYear();
  document.getElementById('relatorioDataInicio').value=`${ano}-${mes}-01`;
  document.getElementById('relatorioDataFim').value=`${ano}-${mes}-${String(new Date(ano,hoje.getMonth()+1,0).getDate()).padStart(2,'0')}`;
}
function renderCentroRelatorios(){
  const box=document.getElementById('centroRelatoriosGrid');
  if(!box)return;
  // Achado 13: Auditoria só aparece para administradores.
  box.innerHTML=CENTRO_RELATORIOS.filter(r=>r.id!=='auditoria'||(typeof usuarioEhAdmin==='function'&&usuarioEhAdmin())).map(r=>`
    <article class="report-card">
      <div class="report-card-icon">${r.icone}</div>
      <div class="report-card-content">
        <h3>${escHtml(r.titulo)}</h3><p>${escHtml(r.descricao)}</p>
      </div>
      <div class="report-card-actions">
        ${r.pdf?`<button type="button" class="btn btn-primary" onclick="gerarRelatorioCentro('${r.id}','pdf')">PDF</button>`:''}
        ${r.excel?`<button type="button" class="btn btn-ghost" onclick="gerarRelatorioCentro('${r.id}','excel')">Excel</button>`:''}
      </div>
    </article>`).join('');
}

function relatorioBaseHtml(titulo,subtitulo,conteudo,inicio,fim){
  const emitido=new Date(),usuario=usuarioAtual?.nome||'Não identificado';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHtml(titulo)}</title><style>
  @page{size:A4;margin:15mm 11mm 17mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17231d;font-size:9.4px;line-height:1.35;margin:0}
  header{display:flex;justify-content:space-between;border-bottom:3px solid #176246;padding-bottom:9px;margin-bottom:13px}h1{margin:0;color:#174f3a;font-size:21px}header p{margin:2px 0;color:#66736d}.meta{text-align:right;font-size:8.5px}
  h2{font-size:13px;color:#174f3a;margin:17px 0 6px;border-bottom:1px solid #cfd9d3;padding-bottom:4px}
  table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}th{background:#edf2ef;text-align:left;font-size:7.5px;text-transform:uppercase;padding:5px;border-bottom:1px solid #cfd9d3}td{padding:5px;border-bottom:1px solid #e3e9e5;vertical-align:top;word-break:break-word}tr{break-inside:avoid}.num{text-align:right;white-space:nowrap}.empty{text-align:center;color:#718078;padding:16px}.subtotal td{font-weight:700;background:#f5f8f6}
  .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:12px}.summary div{border:1px solid #d8e1dc;border-radius:7px;padding:8px;background:#f8faf9}.summary span{display:block;font-size:7.5px;color:#6b7871;text-transform:uppercase}.summary strong{font-size:13px;color:#174f3a}.note{font-size:8px;color:#68766f}
  footer{margin-top:15px;border-top:1px solid #d6dfda;padding-top:6px;color:#68766f;font-size:7.5px}
  </style></head><body>
  <header><div><h1>WIL EVENTOS</h1><p>${escHtml(titulo)}</p></div><div class="meta"><b>${escHtml(subtitulo||'')}</b><br>Período: ${formatDateBR(inicio)} a ${formatDateBR(fim)}<br>Emitido em ${emitido.toLocaleString('pt-BR')}<br>Responsável: ${escHtml(usuario)}</div></header>
  ${conteudo}
  <footer>Documento gerado pelo Centro de Relatórios do WIL EVENTOS.</footer></body></html>`;
}
function tabelaRelatorio(headers,rows,widths=[]){
  const head=headers.map((h,i)=>`<th${widths[i]?` style="width:${widths[i]}"`:''}>${escHtml(h)}</th>`).join('');
  const body=rows.length?rows.map(row=>`<tr>${row.map((v,i)=>`<td class="${typeof v==='object'&&v?.num?'num':''}">${typeof v==='object'?v.html:escHtml(v)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="empty">Nenhum registro encontrado.</td></tr>`;
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
const numRelatorio=v=>({num:true,html:fmtMoney(Number(v||0))});

function dadosAgenda(inicio,fim){
  return events.filter(e=>eventoAtivo(e)&&e.data>=inicio&&e.data<=fim).sort((a,b)=>`${a.data}${a.horaInicio||''}`.localeCompare(`${b.data}${b.horaInicio||''}`));
}
function dadosFuncionarios(inicio,fim){
  const rows=[];
  dadosAgenda(inicio,fim).forEach(ev=>(ev.funcionarios||[]).filter(f=>f.desc).forEach(f=>rows.push({nome:f.desc,funcao:f.funcao||'',evento:ev.cliente,data:ev.data,valor:Number(f.valor||0)})));
  return rows;
}
function dadosReceber(inicio,fim){
  return events.filter(e=>{
    const v=vencimentoSaldo(e)||e.data;
    return eventoAtivo(e)&&saldoPagamento(e)>0.009&&v>=inicio&&v<=fim;
  }).sort((a,b)=>(vencimentoSaldo(a)||a.data).localeCompare(vencimentoSaldo(b)||b.data));
}
function dadosPagar(inicio,fim){
  const rows=[];
  despesas.filter(d=>d.pago!==true&&d.data>=inicio&&d.data<=fim).forEach(d=>rows.push({grupo:'Despesa mensal',descricao:d.descricao,origem:d.categoria||'',data:d.data,valor:Number(d.valor||0)}));
  dadosAgenda(inicio,fim).forEach(ev=>{
    (ev.funcionarios||[]).filter(f=>f.desc&&Number(f.valor||0)>0).forEach(f=>rows.push({grupo:'Funcionário',descricao:f.desc,origem:ev.cliente,data:ev.data,valor:Number(f.valor||0)}));
    (ev.variadas||[]).filter(v=>v.desc&&Number(v.valor||0)>0).forEach(v=>rows.push({grupo:'Despesa de evento',descricao:v.desc,origem:ev.cliente,data:ev.data,valor:Number(v.valor||0)}));
  });
  return rows.sort((a,b)=>a.data.localeCompare(b.data));
}
function fechamentosRelatorio(inicio,fim){
  return (fechamentosCaixa||[])
    .filter(f=>f.fechado!==false&&String(f.mes||'')>=inicio.slice(0,7)&&String(f.mes||'')<=fim.slice(0,7))
    .sort((a,b)=>String(a.mes).localeCompare(String(b.mes)))
    .map(x=>({mes:x.mes,
      receitas:Number(x.receitas??x.resumo?.receitas??0),
      despesas:Number(x.despesasPagas??x.despesas??x.resumo?.despesasPagas??0),
      lucro:Number(x.lucro??x.resumo?.lucro??0),
      fechadoEm:x.dataFechamento||x.fechadoEm||x.data||'',
      responsavel:x.fechadoPorNome||x.usuarioNome||''}));
}
function dadosContratosRecibos(inicio,fim,tipo){
  const rows=[];
  if(tipo==='contratos'){
    events.forEach(ev=>{
      const data=String(ev.contratoConcluidoEm||'').slice(0,10);
      if(data&&data>=inicio&&data<=fim){
        rows.push({data,cliente:ev.cliente,evento:ev.data,registro:'Contrato concluído',usuario:ev.contratoConcluidoPorNome||''});
      }
      // Contratos assinados eletronicamente (versão atual e versões substituídas).
      const assinaturas=[ev.contratoAssinaturaEletronica,...(ev.contratoAssinaturasHistorico||[])].filter(a=>a&&a.assinadoEm);
      assinaturas.forEach(a=>{
        const dia=typeof dataLocalISO==='function'?dataLocalISO(new Date(a.assinadoEm)):String(a.assinadoEm).slice(0,10);
        if(dia>=inicio&&dia<=fim)rows.push({data:dia,cliente:ev.cliente,evento:ev.data,registro:`Contrato assinado${a.versao?' — versão '+a.versao:''}${a.status==='SUBSTITUIDO'?' (substituído)':''}`,usuario:a.assinadoPorNome||a.usuarioNome||''});
      });
    });
  }else{
    // Achado 6: o relatório de recibos lista cada pagamento recebido no período (cada um tem recibo).
    events.forEach(ev=>{
      if(typeof normalizarPagamentosEvento==='function') normalizarPagamentosEvento(ev);
      (ev.pagamentos||[]).forEach(p=>{
        const data=String(p.data||'').slice(0,10);
        if(data&&data>=inicio&&data<=fim)rows.push({data,cliente:ev.cliente,evento:ev.data,registro:`${p.tipo||'Pagamento'} — ${fmtMoney(Number(p.valor||0))}${p.forma?' ('+p.forma+')':''}`,usuario:p.usuarioNome||'',valor:Number(p.valor||0)});
      });
    });
  }
  return rows.sort((a,b)=>a.data.localeCompare(b.data));
}

function conteudoRelatorioCentro(id,inicio,fim){
  if(id==='agenda'){
    const d=dadosAgenda(inicio,fim),total=d.reduce((s,e)=>s+totalContrato(e),0);
    return `<div class="summary"><div><span>Eventos</span><strong>${d.length}</strong></div><div><span>Contratado</span><strong>${fmtMoney(total)}</strong></div></div><h2>Agenda de eventos</h2>`+
      tabelaRelatorio(['Data','Horário','Cliente','Tipo','Telefone','Status','Contratado'],d.map(e=>[formatDateBR(e.data),textoHorarioEvento(e),e.cliente,e.tipo||'',e.telefone||'',statusPagamento(e),numRelatorio(totalContrato(e))]));
  }
  if(id==='funcionarios'){
    const d=dadosFuncionarios(inicio,fim),total=d.reduce((s,x)=>s+x.valor,0);
    return `<div class="summary"><div><span>Escalas</span><strong>${d.length}</strong></div><div><span>Total previsto</span><strong>${fmtMoney(total)}</strong></div></div><h2>Funcionários</h2>`+
      tabelaRelatorio(['Funcionário','Função','Evento','Data','Valor'],d.map(x=>[x.nome,x.funcao,x.evento,formatDateBR(x.data),numRelatorio(x.valor)]));
  }
  if(id==='receber'){
    const d=dadosReceber(inicio,fim),total=d.reduce((s,e)=>s+saldoPagamento(e),0);
    return `<div class="summary"><div><span>Contas</span><strong>${d.length}</strong></div><div><span>Saldo pendente</span><strong>${fmtMoney(total)}</strong></div></div><h2>Contas a receber</h2>`+
      tabelaRelatorio(['Cliente','Evento','Vencimento','Contratado','Recebido','Saldo'],d.map(e=>[e.cliente,formatDateBR(e.data),formatDateBR(vencimentoSaldo(e)||e.data),numRelatorio(totalContrato(e)),numRelatorio(valorPago(e)),numRelatorio(saldoPagamento(e))]));
  }
  if(id==='pagar'){
    const d=dadosPagar(inicio,fim),total=d.reduce((s,x)=>s+x.valor,0);
    return `<div class="summary"><div><span>Contas</span><strong>${d.length}</strong></div><div><span>Total previsto</span><strong>${fmtMoney(total)}</strong></div></div><h2>Contas a pagar</h2>`+
      tabelaRelatorio(['Grupo','Descrição','Evento/Categoria','Data','Valor'],d.map(x=>[x.grupo,x.descricao,x.origem,formatDateBR(x.data),numRelatorio(x.valor)]));
  }
  if(id==='despesas'){
    const d=despesas.filter(x=>x.data>=inicio&&x.data<=fim).sort((a,b)=>a.data.localeCompare(b.data)),total=d.reduce((s,x)=>s+Number(x.valor||0),0);
    return `<div class="summary"><div><span>Despesas</span><strong>${d.length}</strong></div><div><span>Total</span><strong>${fmtMoney(total)}</strong></div></div><h2>Despesas mensais</h2>`+
      tabelaRelatorio(['Referência','Descrição','Categoria','Pagamento','Situação','Valor'],d.map(x=>[formatDateBR(x.data),x.descricao,x.categoria||'',formatDateBR(x.dataPagamento||''),x.pago?'Paga':'Pendente',numRelatorio(x.valor)]));
  }
  if(id==='contratos'||id==='recibos'){
    const d=dadosContratosRecibos(inicio,fim,id),titulo=id==='contratos'?'Contratos':'Recibos';
    return `<div class="summary"><div><span>Registros</span><strong>${d.length}</strong></div></div><h2>${titulo} registrados</h2><p class="note">${id==='contratos'?'Contratos assinados e contratos marcados como concluídos.':'Cada pagamento recebido no período.'}</p>`+
      tabelaRelatorio(['Data','Cliente','Evento','Registro','Usuário'],d.map(x=>[formatDateBR(x.data),x.cliente,formatDateBR(x.evento),x.registro,x.usuario]));
  }
  if(id==='fechamento'){
    const d=fechamentosRelatorio(inicio,fim);
    return `<div class="summary"><div><span>Fechamentos</span><strong>${d.length}</strong></div></div><h2>Fechamento mensal</h2><p class="note">Somente meses fechados; meses reabertos não entram.</p>`+
      tabelaRelatorio(['Mês','Receitas','Despesas','Resultado','Fechado em','Responsável'],d.map(x=>[monthLabel(x.mes),numRelatorio(x.receitas),numRelatorio(x.despesas),numRelatorio(x.lucro),x.fechadoEm?new Date(x.fechadoEm).toLocaleString('pt-BR'):'',x.responsavel]));
  }
  if(id==='auditoria'){
    const d=(auditoriaSistema||[]).filter(a=>{const data=String(a.data||'').slice(0,10);return data>=inicio&&data<=fim}).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
    return `<div class="summary"><div><span>Registros</span><strong>${d.length}</strong></div></div><h2>Auditoria</h2>`+
      tabelaRelatorio(['Data/Hora','Usuário','Perfil','Ação','Registro','Detalhes'],d.map(x=>[new Date(x.data).toLocaleString('pt-BR'),x.usuarioNome||x.usuarioLogin||'',x.perfil||'',x.acao||'',x.registro||'',x.detalhes||'']));
  }
  return '';
}

function linhasExcelCentro(id,inicio,fim){
  if(id==='agenda')return dadosAgenda(inicio,fim).map(e=>({'Data':e.data,'Horário':textoHorarioEvento(e),'Cliente':e.cliente,'Tipo':e.tipo||'','Telefone':e.telefone||'','Status':statusPagamento(e),'Contratado (R$)':totalContrato(e),'Recebido (R$)':valorPago(e),'Saldo (R$)':saldoPagamento(e)}));
  if(id==='funcionarios')return dadosFuncionarios(inicio,fim).map(x=>({'Funcionário':x.nome,'Função':x.funcao,'Evento':x.evento,'Data':x.data,'Valor (R$)':x.valor}));
  if(id==='receber')return dadosReceber(inicio,fim).map(e=>({'Cliente':e.cliente,'Evento':e.data,'Vencimento':vencimentoSaldo(e)||e.data,'Contratado (R$)':totalContrato(e),'Recebido (R$)':valorPago(e),'Saldo (R$)':saldoPagamento(e)}));
  if(id==='pagar')return dadosPagar(inicio,fim).map(x=>({'Grupo':x.grupo,'Descrição':x.descricao,'Evento/Categoria':x.origem,'Data':x.data,'Valor (R$)':x.valor}));
  if(id==='despesas')return despesas.filter(x=>x.data>=inicio&&x.data<=fim).map(x=>({'Referência':x.data,'Descrição':x.descricao,'Categoria':x.categoria||'','Data do pagamento':x.dataPagamento||'','Situação':x.pago?'Paga':'Pendente','Valor (R$)':Number(x.valor||0)}));
  if(id==='fechamento')return fechamentosRelatorio(inicio,fim).map(x=>({'Mês':x.mes,'Receitas (R$)':x.receitas,'Despesas (R$)':x.despesas,'Resultado (R$)':x.lucro,'Fechado em':x.fechadoEm,'Responsável':x.responsavel}));
  if(id==='auditoria')return (auditoriaSistema||[]).filter(a=>String(a.data||'').slice(0,10)>=inicio&&String(a.data||'').slice(0,10)<=fim).map(x=>({'Data/Hora':x.data,'Usuário':x.usuarioNome||x.usuarioLogin||'','Perfil':x.perfil||'','Ação':x.acao||'','Registro':x.registro||'','Detalhes':x.detalhes||''}));
  if(id==='financeiro')return buildResumoMensal().filter(x=>String(x['Chave do Mês']||'')>=inicio.slice(0,7)&&String(x['Chave do Mês']||'')<=fim.slice(0,7));
  return [];
}
function pastaRelatorioCentro(id){
  const titulo=CENTRO_RELATORIOS.find(r=>r.id===id)?.titulo||'Outros';
  return `Relatórios/${titulo}`;
}
function notificarRelatorioSalvo(mensagem='Arquivo salvo em WIL EVENTOS - DOCUMENTOS'){
  if(typeof adminToast==='function'){adminToast(mensagem);return;}
  document.querySelector('.report-save-feedback')?.remove();
  const el=document.createElement('div');el.className='report-save-feedback';
  Object.assign(el.style,{position:'fixed',right:'24px',bottom:'24px',zIndex:'99999',background:'#174f3a',color:'#fff',padding:'12px 16px',borderRadius:'10px',boxShadow:'0 8px 24px rgba(0,0,0,.18)',fontSize:'13px',fontWeight:'700'});
  el.textContent=mensagem;document.body.appendChild(el);setTimeout(()=>el.remove(),3000);
}
async function exportarExcelCentro(id,inicio,fim){
  if(id==='auditoria'&&!(typeof usuarioEhAdmin==='function'&&usuarioEhAdmin())){alert('Somente administradores podem exportar a Auditoria.');return;}
  const rows=linhasExcelCentro(id,inicio,fim),titulo=CENTRO_RELATORIOS.find(r=>r.id===id)?.titulo||'Relatório';
  const xml=`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheetXml(titulo,rows.length?rows:[{'Informação':'Nenhum registro encontrado.'}])}</Workbook>`;
  const fileName=`${titulo.replace(/\s+/g,'_')}_${inicio}_a_${fim}.xls`;
  if(window.wilEventosDesktop?.saveTextFile){
    return window.wilEventosDesktop.saveTextFile({content:xml,fileName,subfolder:pastaRelatorioCentro(id),showInFolder:true});
  }
  const blob=new Blob([xml],{type:'application/vnd.ms-excel'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);return {ok:true};
}
async function gerarRelatorioCentro(id,formato){
  if(id==='auditoria'&&!(typeof usuarioEhAdmin==='function'&&usuarioEhAdmin())){alert('Somente administradores podem gerar o relatório de Auditoria.');return;}
  const {inicio,fim}=centroRelatoriosPeriodo();
  if(!inicio||!fim||inicio>fim){alert('Informe um período válido.');return}
  if(formato==='excel'){
    const excelResultado=await exportarExcelCentro(id,inicio,fim);
    if(excelResultado?.ok)notificarRelatorioSalvo(`✓ Excel salvo em Relatórios → ${CENTRO_RELATORIOS.find(r=>r.id===id)?.titulo||'Relatório'}`);
    if(typeof registrarAuditoria==='function')await registrarAuditoria('Relatório Excel exportado','Centro de Relatórios',`${id}: ${formatDateBR(inicio)} a ${formatDateBR(fim)}`);
    return;
  }
  if(id==='financeiro'){
    const finIni=document.getElementById('finDataInicio'),finFim=document.getElementById('finDataFim');
    const relIni=document.getElementById('relatorioDataInicio'),relFim=document.getElementById('relatorioDataFim');
    try{
      if(finIni)finIni.value=inicio;
      if(finFim)finFim.value=fim;
      await gerarRelatorioFinanceiroGerencial(pastaRelatorioCentro('financeiro')); 
    }finally{
      // Garante que os filtros continuem editáveis após qualquer geração/erro do PDF.
      [relIni,relFim].forEach(campo=>{if(campo){campo.disabled=false;campo.readOnly=false;campo.style.pointerEvents='auto';}});
    }
    return;
  }
  const cfg=CENTRO_RELATORIOS.find(r=>r.id===id),conteudo=conteudoRelatorioCentro(id,inicio,fim);
  const resultado=await window.wilEventosDesktop.generatePdf({
    html:relatorioBaseHtml(cfg?.titulo||'Relatório','Centro de Relatórios',conteudo,inicio,fim),
    fileName:`${(cfg?.titulo||id).replace(/\s+/g,'_')}_${inicio}_a_${fim}.pdf`,
    subfolder:pastaRelatorioCentro(id),
    pageNumbers:true,
    footerTitle:cfg?.titulo||'Relatório'
  });
  if(resultado?.ok){
    if(typeof registrarAuditoria==='function')await registrarAuditoria('Relatório PDF gerado','Centro de Relatórios',`${cfg?.titulo||id}: ${formatDateBR(inicio)} a ${formatDateBR(fim)}. ${resultado.path}`);
    notificarRelatorioSalvo(`✓ PDF salvo em Relatórios → ${cfg?.titulo||'Relatório'}`);
  }else alert(`Não foi possível gerar o relatório.\n\n${resultado?.error||''}`);
}
