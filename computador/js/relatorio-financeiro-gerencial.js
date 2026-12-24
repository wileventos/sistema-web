function relatorioLinhaVazia(colunas,texto){
  return `<tr><td colspan="${colunas}" class="empty">${escHtml(texto)}</td></tr>`;
}

function relatorioSomar(lista,seletor){
  return round2(lista.reduce((s,item)=>s+Number(seletor(item)||0),0));
}

function relatorioStatusRecebimento(ev,hoje){
  const total=totalContrato(ev);
  const pago=valorPago(ev);
  const saldo=Math.max(0,total-pago);
  const vencimento=vencimentoSaldo(ev)||ev.data;
  if(saldo<=0.009)return 'Pago';
  if(vencimento<hoje)return pago>0?'Parcial vencido':'Vencido';
  if(vencimento===hoje)return pago>0?'Parcial — vence hoje':'Vence hoje';
  return pago>0?'Parcial':'Pendente';
}

function relatorioStatusDespesa(d,hoje){
  if(d.pago===true)return 'Paga';
  if(d.data<hoje)return 'Vencida';
  if(d.data===hoje)return 'Vence hoje';
  return 'Pendente';
}

function relatorioCustosEvento(ev){
  const funcionarios=relatorioSomar(ev.funcionarios||[],item=>item.valor);
  const variadas=relatorioSomar(ev.variadas||[],item=>item.valor);
  return {funcionarios,variadas,total:round2(funcionarios+variadas)};
}

function relatorioDadosFinanceirosCompletos(ini,fim){
  const hoje=dataHojeISO();
  const movimentos=movimentosFinanceiros().filter(m=>dentroPeriodo(m.data,ini,fim));
  const recebimentos=[];

  events.filter(eventoAtivo).forEach(ev=>{
    pagamentosEvento(ev).forEach(p=>{
      if(dentroPeriodo(p.data,ini,fim)){
        recebimentos.push({
          data:p.data,
          cliente:ev.cliente||'',
          evento:ev.data||'',
          tipo:ev.tipo||'Evento',
          forma:p.forma||ev.formaPagamento||'Não informada',
          observacao:p.tipo||'Pagamento',
          valor:Number(p.valor||0)
        });
      }
    });
  });
  recebimentos.sort((a,b)=>String(a.data).localeCompare(String(b.data))||String(a.cliente).localeCompare(String(b.cliente)));

  const eventosPeriodo=events.filter(ev=>eventoAtivo(ev)&&dentroPeriodo(ev.data,ini,fim))
    .sort((a,b)=>String(a.data).localeCompare(String(b.data))||String(a.cliente).localeCompare(String(b.cliente)));

  const eventosDetalhados=eventosPeriodo.map(ev=>{
    const custos=relatorioCustosEvento(ev);
    const contratado=totalContrato(ev);
    const recebido=valorPago(ev);
    return {
      ev,custos,contratado,recebido,
      saldo:Math.max(0,contratado-recebido),
      lucroProjetado:round2(contratado-custos.total)
    };
  });

  const vencimentosPeriodo=events.filter(ev=>{
    if(!eventoAtivo(ev))return false;
    const vencimento=vencimentoSaldo(ev)||ev.data;
    return dentroPeriodo(vencimento,ini,fim);
  }).sort((a,b)=>String(vencimentoSaldo(a)||a.data).localeCompare(String(vencimentoSaldo(b)||b.data)));

  const despesasMensaisPeriodo=despesas.filter(d=>dentroPeriodo(d.data,ini,fim))
    .sort((a,b)=>String(a.data).localeCompare(String(b.data))||String(a.descricao).localeCompare(String(b.descricao)));

  const funcionariosPeriodo=[];
  const variadasPeriodo=[];
  eventosPeriodo.forEach(ev=>{
    (ev.funcionarios||[]).filter(f=>f.desc&&Number(f.valor||0)>0).forEach(f=>funcionariosPeriodo.push({
      nome:f.desc,funcao:f.funcao||'Não informada',evento:ev.cliente||'',data:ev.data,valor:Number(f.valor||0),
      situacao:ev.data<=hoje?'Realizada':'Prevista'
    }));
    (ev.variadas||[]).filter(v=>v.desc&&Number(v.valor||0)>0).forEach(v=>variadasPeriodo.push({
      descricao:v.desc,evento:ev.cliente||'',data:ev.data,valor:Number(v.valor||0),
      situacao:ev.data<=hoje?'Realizada':'Prevista'
    }));
  });

  const receberFuturo=events.filter(ev=>{
    if(!eventoAtivo(ev)||saldoPagamento(ev)<=0.009)return false;
    return (vencimentoSaldo(ev)||ev.data)>fim;
  }).sort((a,b)=>String(vencimentoSaldo(a)||a.data).localeCompare(String(vencimentoSaldo(b)||b.data)));

  const despesasMensaisFuturas=despesas.filter(d=>d.pago!==true&&d.data>fim)
    .sort((a,b)=>String(a.data).localeCompare(String(b.data)));

  const funcionariosFuturos=[];
  const variadasFuturas=[];
  events.filter(ev=>eventoAtivo(ev)&&ev.data>fim).forEach(ev=>{
    (ev.funcionarios||[]).filter(f=>f.desc&&Number(f.valor||0)>0).forEach(f=>funcionariosFuturos.push({
      descricao:`${f.desc} — ${f.funcao||'Função não informada'}`,evento:ev.cliente||'',data:ev.data,valor:Number(f.valor||0)
    }));
    (ev.variadas||[]).filter(v=>v.desc&&Number(v.valor||0)>0).forEach(v=>variadasFuturas.push({
      descricao:v.desc,evento:ev.cliente||'',data:ev.data,valor:Number(v.valor||0)
    }));
  });

  const entradasRealizadas=relatorioSomar(movimentos.filter(m=>m.tipo==='Entrada'),m=>m.valor);
  const saidasRealizadas=relatorioSomar(movimentos.filter(m=>m.tipo==='Saída'),m=>m.valor);
  const receitaContratada=relatorioSomar(eventosDetalhados,item=>item.contratado);
  const saldoEventosPeriodo=relatorioSomar(eventosDetalhados,item=>item.saldo);
  const despesasMensaisPrevistas=relatorioSomar(despesasMensaisPeriodo,d=>d.valor);
  const funcionariosPrevistos=relatorioSomar(funcionariosPeriodo,item=>item.valor);
  const despesasEventosPrevistas=relatorioSomar(variadasPeriodo,item=>item.valor);
  const despesasPrevistasPeriodo=round2(despesasMensaisPrevistas+funcionariosPrevistos+despesasEventosPrevistas);
  const resultadoRealizado=round2(entradasRealizadas-saidasRealizadas);
  const resultadoProjetadoPeriodo=round2(receitaContratada-despesasPrevistasPeriodo);
  const totalReceberFuturo=relatorioSomar(receberFuturo,ev=>saldoPagamento(ev));
  const totalPagarFuturo=round2(
    relatorioSomar(despesasMensaisFuturas,d=>d.valor)+
    relatorioSomar(funcionariosFuturos,item=>item.valor)+
    relatorioSomar(variadasFuturas,item=>item.valor)
  );

  return {
    hoje,movimentos,recebimentos,eventosPeriodo,eventosDetalhados,vencimentosPeriodo,
    despesasMensaisPeriodo,funcionariosPeriodo,variadasPeriodo,
    receberFuturo,despesasMensaisFuturas,funcionariosFuturos,variadasFuturas,
    totais:{
      receitaContratada,entradasRealizadas,saidasRealizadas,saldoEventosPeriodo,
      despesasMensaisPrevistas,funcionariosPrevistos,despesasEventosPrevistas,despesasPrevistasPeriodo,
      resultadoRealizado,resultadoProjetadoPeriodo,totalReceberFuturo,totalPagarFuturo,
      saldoFuturo:round2(totalReceberFuturo-totalPagarFuturo)
    }
  };
}

function htmlRelatorioFinanceiroGerencial(){
  const {ini,fim}=periodoFinanceiro();
  const dados=relatorioDadosFinanceirosCompletos(ini,fim);
  const t=dados.totais;
  const emitido=new Date();
  const quantidadeEventos=dados.eventosPeriodo.length;
  const ticketMedio=quantidadeEventos?t.receitaContratada/quantidadeEventos:0;
  const custoMedio=quantidadeEventos?t.despesasPrevistasPeriodo/quantidadeEventos:0;
  const margem=t.receitaContratada>0?(t.resultadoProjetadoPeriodo/t.receitaContratada)*100:0;
  const percentualRecebido=t.receitaContratada>0?(relatorioSomar(dados.eventosDetalhados,x=>x.recebido)/t.receitaContratada)*100:0;

  let saldoAcumulado=0;
  const fluxoRows=dados.movimentos.map(m=>{
    saldoAcumulado=round2(saldoAcumulado+(m.tipo==='Entrada'?Number(m.valor||0):-Number(m.valor||0)));
    return `<tr><td>${formatDateBR(m.data)}</td><td>${escHtml(m.descricao)}</td><td>${escHtml(m.categoria)}</td><td class="num">${m.tipo==='Entrada'?fmtMoney(m.valor):'—'}</td><td class="num">${m.tipo==='Saída'?fmtMoney(m.valor):'—'}</td><td class="num">${fmtMoney(saldoAcumulado)}</td></tr>`;
  }).join('');

  const eventoRows=dados.eventosDetalhados.map(item=>`<tr>
    <td>${formatDateBR(item.ev.data)}</td><td>${escHtml(item.ev.cliente||'')}</td><td>${escHtml(item.ev.tipo||'Evento')}</td>
    <td class="num">${fmtMoney(item.contratado)}</td><td class="num">${fmtMoney(item.recebido)}</td><td class="num">${fmtMoney(item.saldo)}</td>
    <td class="num">${fmtMoney(item.custos.funcionarios)}</td><td class="num">${fmtMoney(item.custos.variadas)}</td><td class="num">${fmtMoney(item.lucroProjetado)}</td>
  </tr>`).join('');

  const custosDiretosEventos=relatorioSomar(dados.eventosDetalhados,item=>item.custos.total);
  const resultadoEventos=round2(t.receitaContratada-custosDiretosEventos);
  const maiorBaseGrafico=Math.max(t.entradasRealizadas,t.saidasRealizadas,Math.abs(t.resultadoRealizado),1);
  const alturaEntradas=Math.max(18,Math.min(100,(t.entradasRealizadas/maiorBaseGrafico)*100));
  const alturaSaidas=Math.max(18,Math.min(100,(t.saidasRealizadas/maiorBaseGrafico)*100));
  const alturaResultado=Math.max(18,Math.min(100,(Math.abs(t.resultadoRealizado)/maiorBaseGrafico)*100));
  const despesasGeraisPagas=relatorioSomar(dados.movimentos.filter(m=>m.tipo==='Saída'&&m.categoria!=='Funcionários'),m=>m.valor);
  const funcionariosPagos=relatorioSomar(dados.movimentos.filter(m=>m.tipo==='Saída'&&m.categoria==='Funcionários'),m=>m.valor);
  const pctDespGerais=t.saidasRealizadas>0?(despesasGeraisPagas/t.saidasRealizadas)*100:0;
  const pctFuncionarios=t.saidasRealizadas>0?(funcionariosPagos/t.saidasRealizadas)*100:0;

  const margemRealizada=t.entradasRealizadas>0?(t.resultadoRealizado/t.entradasRealizadas)*100:0;
  const diagnostico=t.resultadoRealizado>0?'LUCRO DO PERÍODO':(t.resultadoRealizado<0?'PREJUÍZO DO PERÍODO':'RESULTADO DO PERÍODO');

  const recebimentoRows=dados.recebimentos.map(item=>`<tr><td>${formatDateBR(item.data)}</td><td>${escHtml(item.cliente)}</td><td>${formatDateBR(item.evento)}</td><td>${escHtml(item.forma)}</td><td>${escHtml(item.observacao)}</td><td class="num">${fmtMoney(item.valor)}</td></tr>`).join('');

  const receberRows=dados.vencimentosPeriodo.map(ev=>`<tr>
    <td>${escHtml(ev.cliente||'')}</td><td>${formatDateBR(ev.data)}</td><td>${formatDateBR(vencimentoSaldo(ev)||ev.data)}</td>
    <td class="num">${fmtMoney(totalContrato(ev))}</td><td class="num">${fmtMoney(valorPago(ev))}</td><td class="num">${fmtMoney(Math.max(0,saldoPagamento(ev)))}</td>
    <td>${escHtml(relatorioStatusRecebimento(ev,dados.hoje))}</td>
  </tr>`).join('');

  const despesasMensaisRows=dados.despesasMensaisPeriodo.map(d=>`<tr>
    <td>${formatDateBR(d.data)}</td><td>${escHtml(d.descricao||'')}</td><td>${escHtml(d.categoria||d.tipo||'')}</td>
    <td>${d.pago===true?formatDateBR(d.dataPagamento||d.data):'—'}</td><td>${escHtml(relatorioStatusDespesa(d,dados.hoje))}</td><td class="num">${fmtMoney(d.valor)}</td>
  </tr>`).join('');

  const funcionarioRows=dados.funcionariosPeriodo.map(item=>`<tr><td>${escHtml(item.nome)}</td><td>${escHtml(item.funcao)}</td><td>${escHtml(item.evento)}</td><td>${formatDateBR(item.data)}</td><td>${item.situacao}</td><td class="num">${fmtMoney(item.valor)}</td></tr>`).join('');
  const variadasRows=dados.variadasPeriodo.map(item=>`<tr><td>${escHtml(item.descricao)}</td><td>${escHtml(item.evento)}</td><td>${formatDateBR(item.data)}</td><td>${item.situacao}</td><td class="num">${fmtMoney(item.valor)}</td></tr>`).join('');

  const receberFuturoRows=dados.receberFuturo.map(ev=>`<tr><td>${escHtml(ev.cliente||'')}</td><td>${formatDateBR(ev.data)}</td><td>${formatDateBR(vencimentoSaldo(ev)||ev.data)}</td><td class="num">${fmtMoney(Math.max(0,saldoPagamento(ev)))}</td></tr>`).join('');
  const pagarFuturo=[
    ...dados.despesasMensaisFuturas.map(d=>({grupo:'Despesa mensal',descricao:d.descricao,origem:d.categoria||d.tipo||'',data:d.data,valor:Number(d.valor||0)})),
    ...dados.funcionariosFuturos.map(x=>({grupo:'Funcionário',descricao:x.descricao,origem:x.evento,data:x.data,valor:x.valor})),
    ...dados.variadasFuturas.map(x=>({grupo:'Despesa de evento',descricao:x.descricao,origem:x.evento,data:x.data,valor:x.valor}))
  ].sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  const pagarFuturoRows=pagarFuturo.map(item=>`<tr><td>${escHtml(item.grupo)}</td><td>${escHtml(item.descricao||'')}</td><td>${escHtml(item.origem||'')}</td><td>${formatDateBR(item.data)}</td><td class="num">${fmtMoney(item.valor)}</td></tr>`).join('');

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório Financeiro Gerencial</title><style>
  @page{size:A4;margin:15mm 11mm 17mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17231d;font-size:9.4px;line-height:1.34;margin:0}
  header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #176246;padding-bottom:9px;margin-bottom:12px}h1{margin:0;color:#174f3a;font-size:22px}header p{margin:2px 0;color:#66736d}.meta{text-align:right;font-size:8.7px;line-height:1.5}.meta strong{display:block;font-size:10px}
  h2{font-size:12.8px;color:#174f3a;margin:14px 0 6px;border-bottom:1px solid #cfd9d3;padding-bottom:4px;break-after:avoid}h3{font-size:11px;color:#31473c;margin:11px 0 5px;break-after:avoid}.note{color:#68766f;font-size:8.3px;margin:3px 0 7px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.kpi{border:1px solid #d6dfda;border-radius:7px;padding:7px;background:#f7faf8;break-inside:avoid}.kpi span{display:block;color:#68766f;font-size:7.5px;text-transform:uppercase}.kpi strong{font-size:12.5px;color:#173f2d}.kpi small{display:block;color:#7b8781;font-size:7.3px;margin-top:2px}
  .indicators{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:7px}.indicator{border:1px solid #dfe6e2;padding:6px;border-radius:6px;text-align:center}.indicator strong{display:block;font-size:11px}.indicator span{font-size:7.3px;color:#68766f;text-transform:uppercase}
  table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}th{background:#edf2ef;text-align:left;font-size:7.5px;text-transform:uppercase;padding:4.5px;border-bottom:1px solid #cfd9d3}td{padding:4.5px;border-bottom:1px solid #e3e9e5;vertical-align:top;word-break:break-word}.num{text-align:right;white-space:nowrap}.empty{text-align:center;color:#76847d;padding:11px}.subtotal td{font-weight:bold;background:#f4f7f5;border-top:1px solid #cfd9d3}.page{break-before:auto}.dashboard-page{break-after:page;min-height:255mm;display:flex;flex-direction:column}.avoid{break-inside:avoid}tr{break-inside:avoid}
  .totais{display:grid;grid-template-columns:1fr 1fr;gap:3px 18px}.totais div{display:flex;justify-content:space-between;border-bottom:1px solid #dbe3de;padding:4px 0}.positive{color:#176246}.negative{color:#a12626}.future-box{border:1px solid #d9e1dc;border-radius:7px;padding:8px;background:#fafcfb;margin-top:7px}
  footer{margin-top:15px;border-top:1px solid #d6dfda;padding-top:6px;color:#68766f;font-size:7.5px}
  .cover{min-height:255mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:18mm 12mm;break-after:page}
  .cover-brand{font-size:34px;font-weight:800;color:#174f3a;letter-spacing:.04em}
  .cover-title{font-size:25px;font-weight:700;margin-top:18px;color:#1c2c24}
  .cover-subtitle{font-size:12px;color:#66736d;margin-top:7px}
  .cover-period{font-size:18px;font-weight:700;color:#174f3a;margin-top:18px}
  .cover-divider{width:110px;height:3px;background:#176246;margin:22px 0}
  .cover-meta{width:100%;max-width:520px;display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:left}
  .cover-meta div{border:1px solid #dbe3de;border-radius:8px;padding:10px;background:#f8faf9}
  .cover-meta span{display:block;font-size:8px;color:#6d7a73;text-transform:uppercase;letter-spacing:.04em}
  .cover-meta strong{display:block;font-size:11px;margin-top:3px;color:#21352b}
  .cover-note{margin-top:28px;color:#718078;font-size:9px}
  .dashboard-page{break-after:page;min-height:255mm;display:flex;flex-direction:column;gap:9px}
  .executive-hero{background:linear-gradient(135deg,#103f30 0%,#176246 58%,#1c7454 100%);color:#fff;border-radius:14px;padding:15px 17px 14px;position:relative;overflow:hidden;min-height:72mm}
  .executive-hero:after{content:"";position:absolute;width:155px;height:155px;border:1px solid rgba(255,255,255,.12);border-radius:50%;right:-55px;top:-55px;box-shadow:0 0 0 25px rgba(255,255,255,.025),0 0 0 52px rgba(255,255,255,.018)}
  .hero-top{display:flex;justify-content:space-between;align-items:flex-start;position:relative;z-index:1}.brand-block .brand{font-size:23px;font-weight:800;letter-spacing:.08em}.brand-block .subtitle{font-size:9px;opacity:.78;margin-top:3px;text-transform:uppercase;letter-spacing:.12em}.hero-period{text-align:right;font-size:8px;opacity:.82;line-height:1.55}.hero-period strong{display:block;font-size:10px;color:#fff;opacity:1}
  .hero-main{display:grid;grid-template-columns:1.05fr .95fr;gap:16px;align-items:end;margin-top:17px;position:relative;z-index:1}.hero-result-label{font-size:9px;text-transform:uppercase;letter-spacing:.13em;opacity:.75}.hero-result-value{font-size:34px;font-weight:800;line-height:1.05;margin-top:5px;letter-spacing:-.035em}.hero-result-note{font-size:8px;opacity:.72;margin-top:6px}.hero-result.negative .hero-result-value{color:#ffd1d1}.hero-result.zero .hero-result-value{color:#f3f5f4}
  .hero-cash{display:grid;grid-template-columns:1fr 1fr;gap:8px}.hero-mini{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.18);border-radius:9px;padding:10px}.hero-mini span{display:block;font-size:7px;text-transform:uppercase;letter-spacing:.08em;opacity:.72}.hero-mini strong{display:block;font-size:14px;margin-top:4px}.hero-mini small{display:block;font-size:6.8px;opacity:.65;margin-top:3px}
  .executive-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.executive-kpi{border:1px solid #dbe4df;border-radius:9px;padding:9px 10px;background:#fff}.executive-kpi span{display:block;font-size:6.8px;text-transform:uppercase;letter-spacing:.065em;color:#6e7d75}.executive-kpi strong{display:block;font-size:13px;color:#173f2d;margin-top:3px}.executive-kpi small{display:block;font-size:6.5px;color:#87928d;margin-top:2px}
  .insight-grid{display:grid;grid-template-columns:1.28fr .72fr;gap:9px;min-height:73mm}.panel{border:1px solid #dbe4df;border-radius:11px;background:#fff;padding:10px 11px;break-inside:avoid}.panel-head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px}.panel-title{font-size:10px;font-weight:800;color:#174f3a;text-transform:uppercase;letter-spacing:.055em}.panel-sub{font-size:6.8px;color:#7a8780;text-align:right}
  .column-chart{height:52mm;display:flex;align-items:flex-end;justify-content:space-around;gap:13px;padding:8px 10px 0;border-top:1px solid #eef2f0;position:relative}.column-chart:before{content:"";position:absolute;left:9px;right:9px;bottom:25px;border-top:1px solid #cfd9d3}.column{height:100%;flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative;z-index:1}.column-value{font-size:9px;font-weight:800;color:#23382e;margin-bottom:5px;white-space:nowrap}.column-bar-wrap{height:34mm;width:66%;display:flex;align-items:flex-end;justify-content:center}.column-bar{width:100%;border-radius:7px 7px 2px 2px;background:linear-gradient(180deg,#2d8464,#176246);min-height:8px}.column-bar.out{background:linear-gradient(180deg,#8d9993,#68766f)}.column-bar.result{background:linear-gradient(180deg,#44a879,#238058)}.column-bar.result.negative{background:linear-gradient(180deg,#cf6868,#a12626)}.column-label{font-size:7px;text-transform:uppercase;letter-spacing:.06em;color:#6b7972;margin-top:5px;font-weight:700}
  .expense-panel{display:flex;flex-direction:column}.donut-wrap{display:flex;justify-content:center;align-items:center;margin:5px 0 9px}.donut{width:38mm;height:38mm;border-radius:50%;background:conic-gradient(#176246 0 ${pctDespGerais.toFixed(1)}%,#9aa79f ${pctDespGerais.toFixed(1)}% 100%);position:relative}.donut:after{content:"";position:absolute;inset:8mm;background:#fff;border-radius:50%}.donut-center{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center}.donut-center span{font-size:6.5px;text-transform:uppercase;color:#7a8780}.donut-center strong{font-size:10.5px;color:#173f2d;margin-top:2px}.legend-row{display:grid;grid-template-columns:9px 1fr auto;gap:6px;align-items:center;padding:5px 0;border-top:1px solid #edf1ef}.dot{width:7px;height:7px;border-radius:2px;background:#176246}.dot.staff{background:#9aa79f}.legend-row span{font-size:7.5px;color:#586860}.legend-row strong{font-size:8px}.expense-total{margin-top:auto;padding-top:7px;border-top:1px solid #d6dfda;display:flex;justify-content:space-between;align-items:center}.expense-total span{font-size:7px;text-transform:uppercase;color:#6f7c75}.expense-total strong{font-size:11px}
  .bottom-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;min-height:55mm}.event-exec{display:flex;flex-direction:column}.metric-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}.metric-box{background:#f6f9f7;border-radius:7px;padding:7px 8px}.metric-box span{display:block;font-size:6.5px;text-transform:uppercase;color:#728078}.metric-box strong{display:block;font-size:10.5px;color:#20382d;margin-top:2px}.event-callout{margin-top:7px;padding:7px 8px;border-radius:7px;background:#edf6f1;display:flex;justify-content:space-between;align-items:center}.event-callout span{font-size:7px;text-transform:uppercase;color:#5b6e64}.event-callout strong{font-size:13px;color:#176246}.event-foot{font-size:6.7px;color:#818d87;margin-top:auto;padding-top:6px}
  .projection-panel{background:linear-gradient(180deg,#f8faf9,#f2f7f4)}.projection-main{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:8px;border-bottom:1px solid #dbe4df}.projection-main span{font-size:7px;text-transform:uppercase;color:#708078}.projection-main strong{display:block;font-size:18px;margin-top:2px;color:#174f3a}.projection-main strong.negative{color:#a12626}.projection-list{margin-top:4px}.projection-row{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #e1e8e4}.projection-row:last-child{border-bottom:0}.projection-row span{font-size:7.4px;color:#596a61}.projection-row strong{font-size:8.4px}.projection-balance{margin-top:7px;border-radius:7px;background:#173f2d;color:#fff;padding:8px;display:flex;justify-content:space-between;align-items:center}.projection-balance span{font-size:7px;text-transform:uppercase;opacity:.75}.projection-balance strong{font-size:12px}.projection-balance.negative{background:#8d2b2b}
  .dashboard-foot{margin-top:auto;border-top:1px solid #dbe3de;padding-top:5px;display:flex;justify-content:space-between;font-size:6.5px;color:#839089}
  </style></head><body>
  <section class="dashboard-page">
  <div class="executive-hero">
    <div class="hero-top">
      <div class="brand-block"><div class="brand">WIL EVENTOS</div><div class="subtitle">Relatório Executivo Financeiro</div></div>
      <div class="hero-period"><strong>${formatDateBR(ini)} a ${formatDateBR(fim)}</strong>Emitido em ${emitido.toLocaleString('pt-BR')}</div>
    </div>
    <div class="hero-main">
      <div class="hero-result ${t.resultadoRealizado<0?'negative':(t.resultadoRealizado===0?'zero':'')}">
        <div class="hero-result-label">${diagnostico}</div>
        <div class="hero-result-value">${t.resultadoRealizado>0?'+ ':''}${fmtMoney(t.resultadoRealizado)}</div>
        <div class="hero-result-note">Resultado efetivamente realizado no caixa durante o período selecionado.</div>
      </div>
      <div class="hero-cash">
        <div class="hero-mini"><span>Entradas realizadas</span><strong>${fmtMoney(t.entradasRealizadas)}</strong><small>Dinheiro efetivamente recebido</small></div>
        <div class="hero-mini"><span>Saídas realizadas</span><strong>${fmtMoney(t.saidasRealizadas)}</strong><small>Pagamentos efetivamente realizados</small></div>
      </div>
    </div>
  </div>

  <div class="executive-kpis">
    <div class="executive-kpi"><span>Eventos no período</span><strong>${quantidadeEventos}</strong><small>eventos realizados/agendados</small></div>
    <div class="executive-kpi"><span>Valor contratado</span><strong>${fmtMoney(t.receitaContratada)}</strong><small>receita contratada dos eventos</small></div>
    <div class="executive-kpi"><span>Saldo a receber</span><strong>${fmtMoney(t.saldoEventosPeriodo)}</strong><small>dos eventos do período</small></div>
    <div class="executive-kpi"><span>Margem realizada</span><strong>${margemRealizada.toFixed(1)}%</strong><small>resultado ÷ entradas realizadas</small></div>
  </div>

  <div class="insight-grid">
    <div class="panel">
      <div class="panel-head"><div class="panel-title">Desempenho Financeiro Realizado</div><div class="panel-sub">Entradas × Saídas × Resultado</div></div>
      <div class="column-chart">
        <div class="column"><div class="column-value">${fmtMoney(t.entradasRealizadas)}</div><div class="column-bar-wrap"><div class="column-bar" style="height:${alturaEntradas.toFixed(1)}%"></div></div><div class="column-label">Entradas</div></div>
        <div class="column"><div class="column-value">${fmtMoney(t.saidasRealizadas)}</div><div class="column-bar-wrap"><div class="column-bar out" style="height:${alturaSaidas.toFixed(1)}%"></div></div><div class="column-label">Saídas</div></div>
        <div class="column"><div class="column-value ${t.resultadoRealizado>=0?'positive':'negative'}">${t.resultadoRealizado>0?'+ ':''}${fmtMoney(t.resultadoRealizado)}</div><div class="column-bar-wrap"><div class="column-bar result ${t.resultadoRealizado<0?'negative':''}" style="height:${alturaResultado.toFixed(1)}%"></div></div><div class="column-label">${t.resultadoRealizado<0?'Prejuízo':'Resultado'}</div></div>
      </div>
    </div>
    <div class="panel expense-panel">
      <div class="panel-head"><div class="panel-title">Composição das Saídas</div><div class="panel-sub">Valores efetivamente pagos</div></div>
      <div class="donut-wrap"><div class="donut"><div class="donut-center"><span>Total gasto</span><strong>${fmtMoney(t.saidasRealizadas)}</strong></div></div></div>
      <div class="legend-row"><i class="dot"></i><span>Contas e despesas</span><strong>${fmtMoney(despesasGeraisPagas)}</strong></div>
      <div class="legend-row"><i class="dot staff"></i><span>Funcionários pagos</span><strong>${fmtMoney(funcionariosPagos)}</strong></div>
      <div class="expense-total"><span>Total realizado</span><strong>${fmtMoney(t.saidasRealizadas)}</strong></div>
    </div>
  </div>

  <div class="bottom-grid">
    <div class="panel event-exec">
      <div class="panel-head"><div class="panel-title">Rentabilidade dos Eventos</div><div class="panel-sub">Resumo executivo</div></div>
      <div class="metric-grid">
        <div class="metric-box"><span>Eventos analisados</span><strong>${quantidadeEventos}</strong></div>
        <div class="metric-box"><span>Receita contratada</span><strong>${fmtMoney(t.receitaContratada)}</strong></div>
        <div class="metric-box"><span>Custos diretos previstos</span><strong>${fmtMoney(custosDiretosEventos)}</strong></div>
        <div class="metric-box"><span>Margem projetada dos eventos</span><strong>${t.receitaContratada>0?((resultadoEventos/t.receitaContratada)*100).toFixed(1):'0.0'}%</strong></div>
      </div>
      <div class="event-callout"><span>Resultado projetado dos eventos</span><strong class="${resultadoEventos>=0?'positive':'negative'}">${resultadoEventos>=0?'+ ':''}${fmtMoney(resultadoEventos)}</strong></div>
      <div class="event-foot">Detalhamento individual de cada evento nas páginas seguintes.</div>
    </div>

    <div class="panel projection-panel">
      <div class="panel-head"><div class="panel-title">Projeção Financeira</div><div class="panel-sub">Visão futura, sem misturar com o realizado</div></div>
      <div class="projection-main"><div><span>Resultado projetado do período</span><strong class="${t.resultadoProjetadoPeriodo>=0?'positive':'negative'}">${fmtMoney(t.resultadoProjetadoPeriodo)}</strong></div></div>
      <div class="projection-list">
        <div class="projection-row"><span>Receitas futuras pendentes</span><strong>${fmtMoney(t.totalReceberFuturo)}</strong></div>
        <div class="projection-row"><span>Despesas futuras previstas</span><strong>${fmtMoney(t.totalPagarFuturo)}</strong></div>
      </div>
      <div class="projection-balance ${t.saldoFuturo<0?'negative':''}"><span>Saldo líquido futuro</span><strong>${fmtMoney(t.saldoFuturo)}</strong></div>
    </div>
  </div>
  <div class="dashboard-foot"><span>WIL EVENTOS • Painel executivo do período</span><span>Detalhamentos e memória de cálculo nas páginas seguintes</span></div>
  </section>

  <section class="page">
  <h2>Fluxo de caixa realizado</h2><p class="note">Mostra somente entradas e saídas efetivamente realizadas entre as datas selecionadas.</p>
  <table><thead><tr><th style="width:11%">Data</th><th style="width:31%">Descrição</th><th style="width:18%">Categoria</th><th style="width:13%">Entrada</th><th style="width:13%">Saída</th><th style="width:14%">Saldo</th></tr></thead><tbody>${fluxoRows||relatorioLinhaVazia(6,'Nenhuma movimentação realizada no período.')}</tbody></table>
  </section>

  <section class="page"><h2>Rentabilidade dos Eventos — Detalhamento</h2><p class="note">Custos e resultado desta seção são projeções com base nos funcionários e despesas diretamente vinculados a cada evento.</p>
  <table><thead><tr><th>Data</th><th>Cliente</th><th>Tipo</th><th>Contratado</th><th>Recebido</th><th>Saldo</th><th>Funcionários</th><th>Outros custos</th><th>Lucro proj.</th></tr></thead><tbody>${eventoRows||relatorioLinhaVazia(9,'Nenhum evento no período.')}<tr class="subtotal"><td colspan="3">Totais</td><td class="num">${fmtMoney(t.receitaContratada)}</td><td class="num">${fmtMoney(relatorioSomar(dados.eventosDetalhados,x=>x.recebido))}</td><td class="num">${fmtMoney(t.saldoEventosPeriodo)}</td><td class="num">${fmtMoney(t.funcionariosPrevistos)}</td><td class="num">${fmtMoney(t.despesasEventosPrevistas)}</td><td class="num">${fmtMoney(t.receitaContratada-t.funcionariosPrevistos-t.despesasEventosPrevistas)}</td></tr></tbody></table>

  <h2>Recebimentos realizados</h2><table><thead><tr><th>Data</th><th>Cliente</th><th>Data do evento</th><th>Forma</th><th>Identificação</th><th>Valor</th></tr></thead><tbody>${recebimentoRows||relatorioLinhaVazia(6,'Nenhum recebimento no período.')}<tr class="subtotal"><td colspan="5">Total recebido no período</td><td class="num">${fmtMoney(t.entradasRealizadas)}</td></tr></tbody></table>

  <h2>Vencimentos do período</h2><p class="note">Inclui os eventos cujo vencimento do saldo está dentro do período, independentemente de estarem pagos, parciais ou pendentes.</p>
  <table><thead><tr><th>Cliente</th><th>Evento</th><th>Vencimento</th><th>Contratado</th><th>Recebido total</th><th>Saldo</th><th>Situação</th></tr></thead><tbody>${receberRows||relatorioLinhaVazia(7,'Nenhum vencimento no período.')}</tbody></table></section>

  <section class="page"><h2>Despesas mensais do período</h2><p class="note">Filtradas pela data de referência cadastrada. A data de pagamento é exibida separadamente.</p>
  <table><thead><tr><th>Referência</th><th>Descrição</th><th>Categoria</th><th>Pagamento</th><th>Situação</th><th>Valor</th></tr></thead><tbody>${despesasMensaisRows||relatorioLinhaVazia(6,'Nenhuma despesa mensal no período.')}<tr class="subtotal"><td colspan="5">Subtotal — despesas mensais</td><td class="num">${fmtMoney(t.despesasMensaisPrevistas)}</td></tr></tbody></table>

  <h2>Funcionários vinculados aos eventos do período</h2><table><thead><tr><th>Funcionário</th><th>Função</th><th>Evento</th><th>Data</th><th>Situação</th><th>Diária</th></tr></thead><tbody>${funcionarioRows||relatorioLinhaVazia(6,'Nenhum funcionário vinculado.')}<tr class="subtotal"><td colspan="5">Subtotal — funcionários</td><td class="num">${fmtMoney(t.funcionariosPrevistos)}</td></tr></tbody></table>

  <h2>Outras despesas dos eventos do período</h2><table><thead><tr><th>Descrição</th><th>Evento</th><th>Data</th><th>Situação</th><th>Valor</th></tr></thead><tbody>${variadasRows||relatorioLinhaVazia(5,'Nenhuma despesa de evento vinculada.')}<tr class="subtotal"><td colspan="4">Subtotal — despesas dos eventos</td><td class="num">${fmtMoney(t.despesasEventosPrevistas)}</td></tr></tbody></table></section>

  <section class="page"><h2>Projeções Futuras — Detalhamento — após ${formatDateBR(fim)}</h2><p class="note">Estes valores não foram misturados ao resultado do período selecionado.</p>
  <h3>Receitas futuras pendentes</h3><table><thead><tr><th>Cliente</th><th>Evento</th><th>Vencimento</th><th>Saldo futuro</th></tr></thead><tbody>${receberFuturoRows||relatorioLinhaVazia(4,'Nenhuma receita futura pendente.')}<tr class="subtotal"><td colspan="3">Total de receitas futuras</td><td class="num">${fmtMoney(t.totalReceberFuturo)}</td></tr></tbody></table>
  <h3>Despesas futuras previstas</h3><table><thead><tr><th>Grupo</th><th>Descrição</th><th>Evento/Categoria</th><th>Data</th><th>Valor</th></tr></thead><tbody>${pagarFuturoRows||relatorioLinhaVazia(5,'Nenhuma despesa futura prevista.')}<tr class="subtotal"><td colspan="4">Total de despesas futuras</td><td class="num">${fmtMoney(t.totalPagarFuturo)}</td></tr></tbody></table>
  <div class="future-box"><div class="totais"><div><span>Receitas futuras</span><strong>${fmtMoney(t.totalReceberFuturo)}</strong></div><div><span>Despesas futuras</span><strong>${fmtMoney(t.totalPagarFuturo)}</strong></div><div><span>Saldo líquido futuro</span><strong class="${t.saldoFuturo>=0?'positive':'negative'}">${fmtMoney(t.saldoFuturo)}</strong></div></div></div>

  <h2>Demonstrativo final do período</h2><div class="totais">
    <div><span>Receita contratada dos eventos</span><strong>${fmtMoney(t.receitaContratada)}</strong></div><div><span>Recebimentos efetivos no período</span><strong>${fmtMoney(t.entradasRealizadas)}</strong></div>
    <div><span>Despesas efetivamente realizadas</span><strong>${fmtMoney(t.saidasRealizadas)}</strong></div><div><span>Resultado realizado</span><strong class="${t.resultadoRealizado>=0?'positive':'negative'}">${fmtMoney(t.resultadoRealizado)}</strong></div>
    <div><span>Despesas previstas do período</span><strong>${fmtMoney(t.despesasPrevistasPeriodo)}</strong></div><div><span>Resultado projetado do período</span><strong class="${t.resultadoProjetadoPeriodo>=0?'positive':'negative'}">${fmtMoney(t.resultadoProjetadoPeriodo)}</strong></div>
  </div>
  <footer>Relatório gerado pelo WIL EVENTOS. Banco de dados versão ${typeof WIL_DB_SCHEMA_VERSION!=='undefined'?WIL_DB_SCHEMA_VERSION:'4'}. Foram considerados ${dados.eventosPeriodo.length} evento(s), ${dados.recebimentos.length} recebimento(s), ${dados.despesasMensaisPeriodo.length} despesa(s) mensal(is), ${dados.funcionariosPeriodo.length} diária(s) e ${dados.variadasPeriodo.length} despesa(s) de evento no período.</footer></section>
  </body></html>`;
}

async function gerarRelatorioFinanceiroGerencial(subfolder='Relatórios/Financeiro'){
  const {ini,fim}=periodoFinanceiro();
  const resultado=await window.wilEventosDesktop.generatePdf({
    html:htmlRelatorioFinanceiroGerencial(),
    fileName:`Relatorio_Financeiro_Completo_${ini}_a_${fim}.pdf`,
    subfolder,
    pageNumbers:true,
    footerTitle:'Relatório Financeiro'
  });
  if(resultado?.ok){
    if(typeof registrarAuditoria==='function'){
      await registrarAuditoria(
        'Relatório financeiro gerado',
        'Relatório Financeiro',
        `Período ${formatDateBR(ini)} a ${formatDateBR(fim)}. Arquivo: ${resultado.path}`
      );
    }
    if(typeof notificarRelatorioSalvo==='function')notificarRelatorioSalvo('✓ PDF salvo em Relatórios → Financeiro');
  }else{
    alert(`Não foi possível gerar o relatório.\n\n${resultado?.error||''}`);
  }
}
