function fmtMoney(v){ return (v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function fmtDate(iso){ const [y,m,d]=iso.split('-'); return `${d}/${m}/${y}`; }
function sumRows(rows){ return (rows||[]).reduce((s,r)=>s+(r.valor||0),0); }

function eventoAtivo(ev){
  return ev && ev.status!=='Cancelado';
}
function pagamentosEvento(ev){
  return normalizarPagamentosEvento(ev);
}
function valorRecebidoAte(dataLimite=dataHojeISO()){
  return round2(events.reduce((total,ev)=>{
    return total+pagamentosEvento(ev)
      .filter(p=>p.data&&p.data<=dataLimite)
      .reduce((s,p)=>s+Number(p.valor||0),0);
  },0));
}
function valorRecebidoNoPeriodo(inicio,fim){
  return round2(events.reduce((total,ev)=>{
    return total+pagamentosEvento(ev)
      .filter(p=>p.data&&p.data>=inicio&&p.data<=fim)
      .reduce((s,p)=>s+Number(p.valor||0),0);
  },0));
}
function valorContratadoAtivo(){
  return round2(events
    .filter(eventoAtivo)
    .reduce((s,ev)=>s+totalContrato(ev),0));
}
function valorAReceberAtivo(){
  return round2(events
    .filter(eventoAtivo)
    .reduce((s,ev)=>s+Math.max(0,saldoPagamento(ev)),0));
}
function despesasEventosRealizadasAte(dataLimite=dataHojeISO()){
  return round2(events.reduce((total,ev)=>{
    if(!eventoAtivo(ev)||!ev.data||ev.data>dataLimite) return total;
    return total+sumRows(ev.funcionarios)+sumRows(ev.variadas);
  },0));
}
function despesasEventosRealizadasNoPeriodo(inicio,fim){
  return round2(events.reduce((total,ev)=>{
    if(!eventoAtivo(ev)||!ev.data||ev.data<inicio||ev.data>fim) return total;
    return total+sumRows(ev.funcionarios)+sumRows(ev.variadas);
  },0));
}
function despesasEventosFuturas(dataLimite=dataHojeISO()){
  return round2(events.reduce((total,ev)=>{
    if(!eventoAtivo(ev)||!ev.data||ev.data<=dataLimite) return total;
    return total+sumRows(ev.funcionarios)+sumRows(ev.variadas);
  },0));
}
function despesasEventosFuturasNoPeriodo(inicio,fim){
  return round2(events.reduce((total,ev)=>{
    if(!eventoAtivo(ev)||!ev.data||ev.data<inicio||ev.data>fim||ev.data<=dataHojeISO()) return total;
    return total+sumRows(ev.funcionarios)+sumRows(ev.variadas);
  },0));
}
function itensDespesasEventosFuturas(){
  const hoje=dataHojeISO();
  const itens=[];
  events.forEach(ev=>{
    if(!eventoAtivo(ev)||!ev.data||ev.data<=hoje) return;
    (ev.funcionarios||[])
      .filter(item=>item.desc&&Number(item.valor||0)>0)
      .forEach(item=>itens.push({
        id:`${ev.id}_func_${item.desc}`,
        data:ev.data,
        descricao:`Funcionário — ${item.desc}`,
        categoria:`Evento de ${ev.cliente||'cliente não informado'}`,
        valor:Number(item.valor||0),
        eventoId:ev.id,
        origem:'evento'
      }));
    (ev.variadas||[])
      .filter(item=>item.desc&&Number(item.valor||0)>0)
      .forEach(item=>itens.push({
        id:`${ev.id}_var_${item.desc}`,
        data:ev.data,
        descricao:item.desc,
        categoria:`Evento de ${ev.cliente||'cliente não informado'}`,
        valor:Number(item.valor||0),
        eventoId:ev.id,
        origem:'evento'
      }));
  });
  return itens.sort((a,b)=>a.data.localeCompare(b.data));
}
function despesasMensaisPagasAte(dataLimite=dataHojeISO()){
  return round2(despesas
    .filter(d=>d.pago===true && (d.dataPagamento||d.data) && (d.dataPagamento||d.data)<=dataLimite)
    .reduce((s,d)=>s+Number(d.valor||0),0));
}
function despesasMensaisPagasNoPeriodo(inicio,fim){
  return round2(despesas
    .filter(d=>{
      const data=d.dataPagamento||d.data;
      return d.pago===true&&data&&data>=inicio&&data<=fim;
    })
    .reduce((s,d)=>s+Number(d.valor||0),0));
}
function despesasMensaisPendentes(){
  return round2(despesas
    .filter(d=>d.pago!==true)
    .reduce((s,d)=>s+Number(d.valor||0),0));
}
function despesasPagasAte(dataLimite=dataHojeISO()){
  return round2(
    despesasMensaisPagasAte(dataLimite)+
    despesasEventosRealizadasAte(dataLimite)
  );
}
function despesasPendentesTotais(){
  return round2(
    despesasMensaisPendentes()+
    despesasEventosFuturas()
  );
}
function saldoDisponivelReal(dataLimite=dataHojeISO()){
  return round2(valorRecebidoAte(dataLimite)-despesasPagasAte(dataLimite));
}
function resumoFinanceiroUnico(){
  const hoje=dataHojeISO();
  const mes=hoje.slice(0,7);
  const inicioMes=`${mes}-01`;
  return{
    hoje,
    mes,
    contratado:valorContratadoAtivo(),
    recebido:valorRecebidoAte(hoje),
    receber:valorAReceberAtivo(),
    despesasPagas:despesasPagasAte(hoje),
    despesasPendentes:despesasPendentesTotais(),
    saldo:saldoDisponivelReal(hoje),
    contratosAtivos:events.filter(eventoAtivo).length,
    recebidoMes:valorRecebidoNoPeriodo(inicioMes,hoje),
    despesasMes:round2(
      despesasMensaisPagasNoPeriodo(inicioMes,hoje)+
      despesasEventosRealizadasNoPeriodo(inicioMes,hoje)
    )
  };
}

function pagamentosRecebidosNoPeriodo(inicio,fim){
  return valorRecebidoNoPeriodo(inicio,fim);
}

function despesasEventoRealizadasNoPeriodo(inicio,fim){
  return despesasEventosRealizadasNoPeriodo(inicio,fim);
}

function despesasEventoRealizadasAte(dataLimite){
  return despesasEventosRealizadasAte(dataLimite);
}

function calc(ev){
  const receitaTotal = (ev.valorTotal||0) + (ev.valorLocacao||0);
  const saldo = Math.max(0, receitaTotal - Number(ev.valorPago||0));
  const funcionarioTotal = sumRows(ev.funcionarios);
  const variadaTotal = sumRows(ev.variadas);
  const despesaTotal = funcionarioTotal + variadaTotal;
  const lucro = receitaTotal - despesaTotal;
  return {receitaTotal, saldo, funcionarioTotal, variadaTotal, despesaTotal, lucro};
}
function badgeClass(status){
  const map = {'Orçamento':'b-orcamento','Confirmado':'b-confirmado','Realizado':'b-realizado','Cancelado':'b-cancelado'};
  return map[status] || 'b-orcamento';
}

function switchTab(tab){
  const map={
    eventos:{pane:'paneEventos',button:'tabEventosBtn'},
    despesas:{pane:'paneDespesas',button:'tabDespesasBtn'},
    financeiro:{pane:'paneFinanceiro',button:'tabFinanceiroBtn'},
    calendario:{pane:'paneCalendario',button:'tabCalendarioBtn'},
    gestao:{pane:'paneGestao',button:'tabGestaoBtn'}
  };

  Object.values(map).forEach(item=>{
    const pane=document.getElementById(item.pane);
    const button=document.getElementById(item.button);
    if(pane){
      pane.style.display='none';
      pane.classList.remove('pane-active');
      pane.scrollTop=0;
    }
    if(button) button.classList.remove('active');
  });

  const current=map[tab]||map.eventos;
  const pane=document.getElementById(current.pane);
  const button=document.getElementById(current.button);

  if(pane){
    pane.style.display='grid';
    pane.classList.add('pane-active');
    pane.scrollTop=0;
  }
  if(button) button.classList.add('active');

  requestAnimationFrame(()=>{
    if(tab==='eventos'){
      renderEventos();
      const actions=document.querySelector('#paneEventos .home-quick-actions');
      if(actions) actions.style.display='grid';
    }
    if(tab==='despesas') renderDespesas();
    if(tab==='financeiro') renderFinanceiroProfissional();
    if(tab==='calendario') renderCalendario();
    if(tab==='gestao') renderGestaoProfissional();
  });
}


function horarioInicioEvento(ev){
  return ev.horaInicio || ev.inicio || ev.horarioInicio || '';
}
function horarioFimEvento(ev){
  return ev.horaFim || ev.termino || ev.horarioFim || '';
}
// ---- Evento de mais de um dia (data de término opcional, até EVENTO_MAX_DIAS) ----
// Sem data de término, o evento ocupa só a data de início, mesmo passando da meia-noite.
const EVENTO_MAX_DIAS=3;
function isoValido(v){ return /^\d{4}-\d{2}-\d{2}$/.test(String(v||'')); }
function somarDiasISO(iso,n){ const d=new Date(`${iso}T12:00:00`); d.setDate(d.getDate()+n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function diasEntreISO(a,b){ return Math.round((new Date(`${b}T12:00:00`)-new Date(`${a}T12:00:00`))/86400000); }
function dataFimEvento(ev){
  const ini=String(ev?.data||'').slice(0,10), fim=String(ev?.dataFim||'').slice(0,10);
  if(!isoValido(ini)) return ini;
  if(!isoValido(fim)||fim<=ini) return ini;
  return diasEntreISO(ini,fim)>EVENTO_MAX_DIAS-1 ? somarDiasISO(ini,EVENTO_MAX_DIAS-1) : fim;
}
function eventoMultiDia(ev){ return dataFimEvento(ev)>String(ev?.data||''); }
function diasOcupadosEvento(ev){
  const ini=String(ev?.data||'').slice(0,10); if(!isoValido(ini)) return [];
  const dias=[ini]; const fim=dataFimEvento(ev);
  while(dias[dias.length-1]<fim) dias.push(somarDiasISO(dias[dias.length-1],1));
  return dias;
}
function eventoOcupaData(ev,iso){ const ini=String(ev?.data||'').slice(0,10); return !!iso&&iso>=ini&&iso<=dataFimEvento(ev); }
function eventosSobrepoem(a,b){ return !(dataFimEvento(a)<String(b?.data||'')||dataFimEvento(b)<String(a?.data||'')); }
function periodoEventoBR(ev){ return eventoMultiDia(ev)?`${formatDateBR(ev.data)} a ${formatDateBR(dataFimEvento(ev))}`:formatDateBR(ev?.data); }

function textoHorarioEvento(ev){
  const inicio = horarioInicioEvento(ev);
  const fim = horarioFimEvento(ev);
  if(eventoMultiDia(ev)){
    const dm=iso=>formatDateBR(iso).slice(0,5);
    return `${inicio||'--:--'} de ${dm(ev.data)} até ${fim||'--:--'} de ${dm(dataFimEvento(ev))}`;
  }
  if(!inicio && !fim) return 'Horário não informado';
  return `${inicio || '--:--'} às ${fim || '--:--'}`;
}
function entradaInicialContrato(ev){
  // Fonte contratual imutável: valor efetivamente recebido no fechamento.
  // Pagamentos posteriores não alteram o contrato.
  const valor = Number(
    ev.entradaContrato != null
      ? ev.entradaContrato
      : (ev.valorEntradaInicial != null
          ? ev.valorEntradaInicial
          : (ev.valorPagoInicial != null ? ev.valorPagoInicial : (ev.sinal != null ? ev.sinal : 0)))
  );
  return Number.isFinite(valor) ? Math.max(0, valor) : 0;
}
function totalContrato(ev){
  return Number(ev.valorTotal||0) + Number(ev.valorLocacao||0);
}
function normalizarPagamentosEvento(ev){
  if(!Array.isArray(ev.pagamentos)) ev.pagamentos=[];

  ev.pagamentos=ev.pagamentos.map((p,i)=>({
    id:p.id||`pag_${ev.id||'evento'}_${i}`,
    data:String(p.data||'').slice(0,10),
    valor:Math.max(0,Number(p.valor||0)),
    forma:String(p.forma||p.formaPagamento||'').trim(),
    tipo:String(p.tipo||'Pagamento').trim()
  })).filter(p=>p.valor>0);

  const dataInicialInformada=String(
    ev.dataPagamentoInicial||ev.dataPagamento||''
  ).slice(0,10);

  if(!ev.pagamentos.length && Number(ev.valorPago||0)>0){
    ev.pagamentos.push({
      id:`pag_migrado_${ev.id||Date.now()}`,
      data:dataInicialInformada||ev.data||dataHojeISO(),
      valor:Number(ev.valorPago||0),
      forma:ev.formaPagamento||'',
      tipo:'Pagamento inicial migrado'
    });
  }

  // Corrige registros antigos que haviam lançado o sinal no mês do evento.
  if(ev.pagamentos.length && dataInicialInformada){
    const ordenados=ev.pagamentos
      .map((p,index)=>({...p,_index:index}))
      .sort((a,b)=>(a.data||'').localeCompare(b.data||''));
    const primeiro=ordenados[0];
    const parecePagamentoInicial=
      ev.pagamentos.length===1 ||
      /inicial|migrado|sinal/i.test(primeiro.tipo||'') ||
      Math.abs(Number(primeiro.valor||0)-Number(ev.valorEntradaInicial||primeiro.valor||0))<0.009;

    if(parecePagamentoInicial && primeiro.data!==dataInicialInformada){
      ev.pagamentos[primeiro._index].data=dataInicialInformada;
    }
  }

  ev.pagamentos.sort((a,b)=>(a.data||'').localeCompare(b.data||''));
  ev.valorPago=round2(ev.pagamentos.reduce((s,p)=>s+Number(p.valor||0),0));

  const primeiro=ev.pagamentos[0];
  if(primeiro){
    ev.valorEntradaInicial=Number(primeiro.valor||0);
    ev.dataPagamentoInicial=primeiro.data||'';
    ev.dataPagamento=primeiro.data||ev.dataPagamento||'';
  }
  const ultimo=ev.pagamentos[ev.pagamentos.length-1];
  ev.dataUltimoPagamento=ultimo?.data||'';

  return ev.pagamentos;
}
function valorPago(ev){
  if(Array.isArray(ev.pagamentos)) return round2(ev.pagamentos.reduce((s,p)=>s+Number(p.valor||0),0));
  return Number(ev.valorPago != null ? ev.valorPago : 0);
}
function pagamentosPorMes(ev){
  return normalizarPagamentosEvento(ev);
}
function saldoPagamento(ev){
  return Math.max(0, totalContrato(ev) - valorPago(ev));
}
function statusPagamento(ev){
  const total = totalContrato(ev), pago = valorPago(ev);
  if(ev.status === 'Cancelado') return 'CANCELADO';
  if(total <= 0) return 'PENDENTE';
  if(pago >= total) return 'PAGO';
  if(pago > 0) return 'PARCIAL';
  return 'PENDENTE';
}
function pagamentoLabel(ev){
  const s = statusPagamento(ev);
  return s === 'PAGO' ? '🟢 PAGO' : s === 'PARCIAL' ? '🟡 PARCIAL' : s === 'CANCELADO' ? '⚫ CANCELADO' : '🔴 PENDENTE';
}
function vencimentoSaldo(ev){
  return ev.vencimentoSaldo || '';
}
function alertaPagamento(ev){
  if(ev.status === 'Cancelado' || saldoPagamento(ev) <= 0) return '';
  const limite = vencimentoSaldo(ev);
  if(!limite) return '⚠️ Saldo pendente';
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  const d = new Date(limite + 'T00:00:00');
  const diff = Math.ceil((d-hoje)/86400000);
  if(diff < 0) return '🔴 Saldo vencido';
  if(diff <= 1) return '🔴 Saldo vence em breve';
  if(diff <= 3) return '🟡 Saldo próximo do vencimento';
  return '';
}
function dataUtilAnterior(dataISO){
  if(!dataISO) return '';
  const d = new Date(dataISO+'T00:00:00');
  d.setDate(d.getDate()-1);
  while(d.getDay()===0 || d.getDay()===6) d.setDate(d.getDate()-1);
  return d.toISOString().slice(0,10);
}
function formatDateBR(s){
  if(!s) return '-';
  const p=s.split('-'); return p.length===3 ? `${p[2]}/${p[1]}/${p[0]}` : s;
}
let pagamentoEventoSelecionado='';

function abrirPagamento(id){
  const ev=events.find(x=>x.id===id);
  if(!ev) return;
  // Achado 7: a trava de mês fechado é conferida pela data do pagamento, ao salvar.

  normalizarPagamentosEvento(ev);
  const total=totalContrato(ev), pagoAtual=valorPago(ev), saldoAtual=saldoPagamento(ev);
  if(saldoAtual<=0.009){alert('Este contrato já está totalmente pago.');return;}

  pagamentoEventoSelecionado=id;
  const titulo=document.getElementById('pagamentoRapidoTitulo');
  const resumo=document.getElementById('pagamentoRapidoResumo');
  const valor=document.getElementById('pagamentoRapidoValor');
  const data=document.getElementById('pagamentoRapidoData');
  const forma=document.getElementById('pagamentoRapidoForma');
  const overlay=document.getElementById('overlayPagamentoRapido');

  if(!overlay||!valor||!data||!forma||!resumo){
    alert('Não foi possível abrir a tela de pagamento.');
    return;
  }

  if(titulo) titulo.textContent=`Registrar pagamento — ${ev.cliente||'Cliente'}`;
  resumo.innerHTML=`<strong>Total:</strong> ${fmtMoney(total)} &nbsp; · &nbsp; <strong>Já pago:</strong> ${fmtMoney(pagoAtual)} &nbsp; · &nbsp; <strong>Saldo:</strong> ${fmtMoney(saldoAtual)}`;
  valor.value='';
  valor.placeholder=fmtMoney(saldoAtual);
  configurarCampoMonetario(valor);
  valor.max=String(saldoAtual);
  data.value=dataISOParaBR(dataHojeISO());
  forma.value=ev.formaPagamento||'Pix';
  overlay.classList.add('open');
  setTimeout(()=>valor.focus(),0);
}

function fecharPagamentoRapido(){
  const overlay=document.getElementById('overlayPagamentoRapido');
  if(overlay) overlay.classList.remove('open');
  pagamentoEventoSelecionado='';
}

async function salvarPagamentoRapido(event){
  event.preventDefault();
  const ev=events.find(x=>x.id===pagamentoEventoSelecionado);
  if(!ev){fecharPagamentoRapido();return;}

  normalizarPagamentosEvento(ev);
  const saldoAtual=saldoPagamento(ev);
  const campoValor=document.getElementById('pagamentoRapidoValor');
  const campoData=document.getElementById('pagamentoRapidoData');
  const campoForma=document.getElementById('pagamentoRapidoForma');

  const adicional=parseValorMonetario(campoValor.value);
  if(!Number.isFinite(adicional)||adicional<=0||adicional>saldoAtual){
    alert(`Informe um valor maior que zero e de no máximo ${fmtMoney(saldoAtual)}.`);
    campoValor.focus();
    return;
  }

  const dataISO=dataBRParaISO(formatarDataDigitada(campoData.value));
  if(!dataISO){
    alert('Informe uma data válida no formato DD/MM/AAAA.');
    campoData.focus();
    return;
  }

  if(bloquearAlteracaoMesFechado(dataISO,'registrar um pagamento com essa data')){campoData.focus();return;}

  const forma=(campoForma.value||'').trim();
  ev.pagamentos.push({id:`pag_${Date.now()}`,data:dataISO,valor:round2(adicional),forma,tipo:'Pagamento',usuarioNome:(typeof usuarioAtual!=='undefined'&&usuarioAtual?.nome)||''});
  normalizarPagamentosEvento(ev);
  ev.dataUltimoPagamento=dataISO;
  ev.formaPagamento=forma||ev.formaPagamento||'';
  registrarHistorico(ev,`Pagamento registrado em ${formatDateBR(dataISO)}: ${fmtMoney(adicional)}. Total pago: ${fmtMoney(valorPago(ev))}.`);

  try{
    await persistEventos();
    fecharPagamentoRapido();
    renderEventos();
    renderCalendario();
    renderFinanceiroProfissional();
    renderDespesas();
    if(document.getElementById('overlayDia')?.classList.contains('open')&&selectedDia) openDiaModal(selectedDia);
  }catch(e){
    alert('O pagamento não pôde ser salvo.');
  }
}





function registrarHistorico(ev,texto){
  if(!ev)return;
  if(!Array.isArray(ev.historico))ev.historico=[];
  ev.historico.push({data:new Date().toISOString(),texto:String(texto),usuarioId:usuarioAtual?.id||'sistema',usuarioNome:usuarioAtual?.nome||'Sistema'});
}
function openHistorico(id){
  const ev=events.find(x=>x.id===id);if(!ev)return;
  document.getElementById('historicoTitulo').textContent=`Histórico — ${ev.cliente}`;
  const itens=(ev.historico||[]).slice().reverse();
  document.getElementById('historicoConteudo').innerHTML=itens.length?`<div class="timeline">${itens.map(i=>`<div class="timeline-item"><div class="timeline-date">${new Date(i.data).toLocaleString('pt-BR')}${i.usuarioNome?` · ${escHtml(i.usuarioNome)}`:''}</div><div class="timeline-text">${escHtml(i.texto)}</div></div>`).join('')}</div>`:'<p>Nenhum histórico registrado.</p>';
  document.getElementById('overlayHistorico').classList.add('open');
}
function closeHistorico(){document.getElementById('overlayHistorico').classList.remove('open')}
function renderGestaoProfissional(){renderPesquisaGestao();renderFuncionariosGestao();renderBackupGestao()}
function abrirPesquisaEventos(){
  const overlay=document.getElementById('overlayPesquisaEventos');
  const campo=document.getElementById('gestaoBusca');
  if(!overlay||!campo) return;
  overlay.classList.add('open');
  campo.value='';
  const box=document.getElementById('gestaoResultados');
  if(box) box.innerHTML='<div class="pesquisa-eventos-inicial">Digite alguma informação para localizar um evento.</div>';
  setTimeout(()=>campo.focus(),80);
}

function fecharPesquisaEventos(){
  const overlay=document.getElementById('overlayPesquisaEventos');
  if(overlay) overlay.classList.remove('open');
}

function abrirEventoDaPesquisa(id){
  fecharPesquisaEventos();
  editEvent(id);
}

function renderPesquisaGestao(){
  const campo=document.getElementById('gestaoBusca');
  const box=document.getElementById('gestaoResultados');
  if(!campo||!box) return;

  const termo=campo.value.trim().toLowerCase();
  if(!termo){
    box.innerHTML='<div class="pesquisa-eventos-inicial">Digite alguma informação para localizar um evento.</div>';
    return;
  }

  const lista=events
    .filter(ev=>[
      ev.cliente,ev.cpf,ev.telefone,ev.tipo,ev.data,ev.obs,
      ev.endereco,ev.bairro,descricaoLocacoes(ev)
    ].some(v=>String(v||'').toLowerCase().includes(termo)))
    .slice(0,100);

  box.innerHTML=lista.length
    ? lista.map(ev=>{
        const total=totalContrato(ev);
        const pago=valorPago(ev);
        const saldo=Math.max(0,total-pago);
        const situacao=saldo<=0.009?'PAGO':pago>0?'PARCIAL':'PENDENTE';
        const classe=saldo<=0.009?'paid':pago>0?'partial':'pending';

        return `<button type="button" class="pesquisa-evento-card" onclick="abrirEventoDaPesquisa('${ev.id}')">
          <span class="pesquisa-evento-principal">
            <strong>${escHtml(ev.cliente||'Cliente não informado')}</strong>
            <small>📅 ${formatDateBR(ev.data)} · ${escHtml(textoHorarioEvento(ev))}</small>
            <small>🎉 ${escHtml(ev.tipo||'Evento')} · 📱 ${escHtml(ev.telefone||'Sem telefone')}</small>
          </span>
          <span class="pesquisa-evento-financeiro">
            <span class="calendar-status-badge ${classe}">${situacao}</span>
            <small>Saldo</small>
            <strong>${fmtMoney(saldo)}</strong>
          </span>
        </button>`;
      }).join('')
    : '<div class="home-empty pesquisa-sem-resultado">Nenhum evento encontrado.</div>';
}

document.addEventListener('keydown',evento=>{
  if((evento.ctrlKey||evento.metaKey)&&evento.key.toLowerCase()==='f'){
    evento.preventDefault();
    abrirPesquisaEventos();
  }
  if(evento.key==='Escape'&&document.getElementById('overlayPesquisaEventos')?.classList.contains('open')){
    fecharPesquisaEventos();
  }
});

function renderFuncionariosGestao(){
  const box=document.getElementById('gestaoFuncionarios');
  const pager=document.getElementById('gestaoFuncionariosPager');
  if(!box) return;

  const mapa={};

  funcionariosCadastrados.forEach(funcionario=>{
    const nome=String(funcionario.nome||'').trim();
    if(!nome) return;
    const funcao=String(funcionario.funcao||'Não informada').trim()||'Não informada';
    mapa[nome.toLowerCase()]={
      nome,
      funcao,
      eventos:0,
      previsto:0,
      pago:0,
      saldo:0,
      proximoEvento:''
    };
  });

  const hoje=dataHojeISO();

  events
    .filter(eventoAtivo)
    .forEach(ev=>{
      (ev.funcionarios||[])
        .filter(item=>item.desc)
        .forEach(item=>{
          const nome=String(item.desc).trim();
          const chave=nome.toLowerCase();
          const funcao=String(
            item.funcao||
            funcionarioPorNome(nome)?.funcao||
            'Não informada'
          ).trim()||'Não informada';

          if(!mapa[chave]){
            mapa[chave]={
              nome,
              funcao,
              eventos:0,
              previsto:0,
              pago:0,
              saldo:0,
              proximoEvento:''
            };
          }

          const registro=mapa[chave];
          const valor=Number(item.valor||0);
          registro.eventos++;
          registro.previsto+=valor;

          const eventoRealizado=ev.data<hoje;
          if(eventoRealizado){
            registro.pago+=valor;
          }else{
            registro.saldo+=valor;
            if(!registro.proximoEvento||ev.data<registro.proximoEvento){
              registro.proximoEvento=ev.data;
            }
          }
        });
    });

  const rows=Object.values(mapa).sort((a,b)=>
    b.saldo-a.saldo||
    b.previsto-a.previsto||
    a.nome.localeCompare(b.nome,'pt-BR')
  );

  const totalPaginas=Math.max(1,Math.ceil(rows.length/TAM_PAGINA_RESUMO_FUNCIONARIOS));
  paginaResumoFuncionarios=Math.min(Math.max(1,paginaResumoFuncionarios),totalPaginas);
  const inicio=(paginaResumoFuncionarios-1)*TAM_PAGINA_RESUMO_FUNCIONARIOS;
  const pagina=rows.slice(inicio,inicio+TAM_PAGINA_RESUMO_FUNCIONARIOS);

  if(rows.length){
    box.innerHTML=`<table class="gestao-table gestao-funcionarios-table resumo-funcionarios-table">
      <thead>
        <tr>
          <th>Funcionário</th>
          <th>Função</th>
          <th>Eventos</th>
          <th>Previsto</th>
          <th>Pago</th>
          <th>Saldo</th>
          <th>Próximo evento</th>
        </tr>
      </thead>
      <tbody>
        ${pagina.map(item=>`
          <tr>
            <td>${escHtml(item.nome)}</td>
            <td>${escHtml(item.funcao)}</td>
            <td>${item.eventos}</td>
            <td>${fmtMoney(item.previsto)}</td>
            <td>${fmtMoney(item.pago)}</td>
            <td>${fmtMoney(item.saldo)}</td>
            <td>${item.proximoEvento?formatDateBR(item.proximoEvento):'-'}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
  }else{
    box.innerHTML=`<p class="resumo-funcionarios-vazio">Nenhum funcionário cadastrado ou vinculado a eventos.</p>`;
  }

  if(pager){
    pager.innerHTML=montarPaginador(
      rows.length,
      paginaResumoFuncionarios,
      TAM_PAGINA_RESUMO_FUNCIONARIOS,
      'mudarPaginaResumoFuncionarios',
      'funcionário',
      'funcionários'
    );
  }
}

async function renderBackupGestao(){
  const box=document.getElementById('gestaoBackupStatus');if(!box)return;
  try{const r=await window.storage.get('ultimoBackup');const d=r?JSON.parse(r.value):null;box.innerHTML=`<div class="gestao-kpi"><span>Último backup exportado</span><strong>${d?new Date(d.data).toLocaleString('pt-BR'):'Nenhum backup registrado'}</strong></div>`}catch(e){box.innerHTML='<p>Não foi possível consultar.</p>'}
}
function renderPrevisaoGestao(){
  const box=document.getElementById('gestaoPrevisao');if(!box)return;const hoje=new Date(),linhas=[];
  for(let o=0;o<6;o++){const d=new Date(hoje.getFullYear(),hoje.getMonth()+o,1),key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,evs=events.filter(e=>monthKey(e.data)===key&&e.status!=='Cancelado'),ds=despesas.filter(x=>monthKey(x.data)===key),receita=evs.reduce((s,e)=>s+totalContrato(e),0),despesa=evs.reduce((s,e)=>s+calc(e).despesaTotal,0)+ds.reduce((s,x)=>s+Number(x.valor||0),0);linhas.push({mes:d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),eventos:evs.length,receita,despesa,resultado:receita-despesa})}
  box.innerHTML=`<table class="gestao-table"><thead><tr><th>Mês</th><th>Eventos</th><th>Receita prevista</th><th>Despesas previstas</th><th>Resultado</th></tr></thead><tbody>${linhas.map(l=>`<tr><td style="text-transform:capitalize">${l.mes}</td><td>${l.eventos}</td><td>${fmtMoney(l.receita)}</td><td>${fmtMoney(l.despesa)}</td><td class="${l.resultado>=0?'lucro-pos':'lucro-neg'}">${fmtMoney(l.resultado)}</td></tr>`).join('')}</tbody></table>`;
}
function dadosRelatorioFinanceiro(){
  const hoje=dataHojeISO();
  const contratado=events
    .filter(eventoAtivo)
    .reduce((s,e)=>s+totalContrato(e),0);
  const recebido=events.reduce((s,e)=>s+valorPago(e),0);
  const aReceber=events
    .filter(eventoAtivo)
    .reduce((s,e)=>s+saldoPagamento(e),0);

  const despesasEventosPagas=despesasEventosRealizadasAte(hoje);
  const despesasEventosProjetadas=despesasEventosFuturas(hoje);
  const fixasPagas=despesas
    .filter(d=>d.pago===true)
    .reduce((s,d)=>s+Number(d.valor||0),0);
  const fixasPendentes=despesas
    .filter(d=>d.pago!==true)
    .reduce((s,d)=>s+Number(d.valor||0),0);

  const despesasPagas=round2(despesasEventosPagas+fixasPagas);
  const despesasPendentes=round2(despesasEventosProjetadas+fixasPendentes);
  const despesasPrevistas=round2(despesasPagas+despesasPendentes);

  return{
    contratado,
    recebido,
    aReceber,
    despesasPagas,
    despesasPendentes,
    saldoDisponivel:round2(recebido-despesasPagas),
    resultadoPrevisto:round2(contratado-despesasPrevistas)
  };
}
function renderRelatorioFinanceiroGestao(){
  const box=document.getElementById('gestaoRelatorioPreview');
  if(!box)return;
  const d=dadosRelatorioFinanceiro();
  box.innerHTML=`<div class="report-print-area">
    <div style="text-align:center;margin-bottom:18px">
      <h2 style="margin:0;color:var(--teal-dark)">WIL EVENTOS</h2>
      <p>Relatório financeiro — ${new Date().toLocaleDateString('pt-BR')}</p>
    </div>
    <div class="gestao-kpis">
      ${[
        ['Receita contratada',d.contratado],
        ['Valor recebido',d.recebido],
        ['A receber',d.aReceber],
        ['Despesas pagas',d.despesasPagas],
        ['Despesas previstas',d.despesasPendentes],
        ['Saldo disponível',d.saldoDisponivel],
        ['Resultado projetado',d.resultadoPrevisto]
      ].map(x=>`<div class="gestao-kpi"><span>${x[0]}</span><strong>${fmtMoney(x[1])}</strong></div>`).join('')}
    </div>
    <p style="font-size:12px;color:var(--ink-soft);margin-top:12px">
      O saldo disponível considera somente valores já recebidos e despesas já pagas.
      Valores futuros permanecem separados.
    </p>
  </div>`;
}
function imprimirRelatorioFinanceiro(){renderRelatorioFinanceiroGestao();document.body.classList.add('printing-financial-report');window.print();setTimeout(()=>document.body.classList.remove('printing-financial-report'),500)}


function periodoFinanceiro(){const ini=document.getElementById('finDataInicio')?.value||`${new Date().getFullYear()}-01-01`;const fim=document.getElementById('finDataFim')?.value||dataHojeISO();return{ini,fim};}
function dentroPeriodo(data,ini,fim){return!!data&&data>=ini&&data<=fim;}
function definirPeriodoFinanceiroMesAtual(){const h=new Date(),y=h.getFullYear(),m=String(h.getMonth()+1).padStart(2,'0');document.getElementById('finDataInicio').value=`${y}-${m}-01`;document.getElementById('finDataFim').value=`${y}-${m}-${String(new Date(y,h.getMonth()+1,0).getDate()).padStart(2,'0')}`;renderFinanceiroProfissional();}
function movimentosFinanceiros(){
  const mov=[];
  const hoje=dataHojeISO();

  events.forEach(ev=>{
    pagamentosEvento(ev).forEach(p=>{
      if(p.data){
        mov.push({
          data:p.data,
          tipo:'Entrada',
          descricao:`Pagamento — ${ev.cliente}`,
          categoria:'Evento',
          valor:Number(p.valor||0),
          referencia:ev.id
        });
      }
    });

    if(eventoAtivo(ev)&&ev.data&&ev.data<=hoje){
      (ev.funcionarios||[]).filter(f=>f.desc&&Number(f.valor||0)>0).forEach(f=>{
        mov.push({
          data:ev.data,
          tipo:'Saída',
          descricao:`Funcionário — ${f.desc} (${ev.cliente})`,
          categoria:'Funcionários',
          valor:Number(f.valor||0),
          referencia:ev.id
        });
      });
      (ev.variadas||[]).filter(v=>v.desc&&Number(v.valor||0)>0).forEach(v=>{
        mov.push({
          data:ev.data,
          tipo:'Saída',
          descricao:`${v.desc} — ${ev.cliente}`,
          categoria:'Despesa do evento',
          valor:Number(v.valor||0),
          referencia:ev.id
        });
      });
    }
  });

  despesas.filter(d=>d.pago===true).forEach(d=>{
    const data=d.dataPagamento||d.data;
    if(data&&data<=hoje){
      mov.push({
        data,
        tipo:'Saída',
        descricao:d.descricao,
        categoria:d.categoria||d.tipo||'Despesa',
        valor:Number(d.valor||0),
        referencia:d.id
      });
    }
  });

  return mov.sort((a,b)=>a.data.localeCompare(b.data));
}
function calcularPeriodoFinanceiro(ini,fim){
  const m=movimentosFinanceiros().filter(x=>dentroPeriodo(x.data,ini,fim));
  const entradas=m.filter(x=>x.tipo==='Entrada').reduce((s,x)=>s+x.valor,0);
  const saidas=m.filter(x=>x.tipo==='Saída').reduce((s,x)=>s+x.valor,0);
  const contasMensaisPendentes=despesas.filter(d=>d.pago!==true).reduce((s,d)=>s+Number(d.valor||0),0);
  const despesasEventosProjetadas=despesasEventosFuturas();
  return{
    movimentos:m,
    entradas,
    saidas,
    saldo:entradas-saidas,
    receber:events.filter(e=>e.status!=='Cancelado').reduce((s,e)=>s+saldoPagamento(e),0),
    pagar:round2(contasMensaisPendentes+despesasEventosProjetadas)
  };
}
function renderFinanceiroProfissional(){
  const iniEl=document.getElementById('finDataInicio'),fimEl=document.getElementById('finDataFim');if(!iniEl||!fimEl)return;
  if(!iniEl.value||!fimEl.value){const h=new Date(),y=h.getFullYear(),m=String(h.getMonth()+1).padStart(2,'0');iniEl.value=`${y}-${m}-01`;fimEl.value=`${y}-${m}-${String(new Date(y,h.getMonth()+1,0).getDate()).padStart(2,'0')}`;}
  const{ini,fim}=periodoFinanceiro(),d=calcularPeriodoFinanceiro(ini,fim);
  document.getElementById('financeKpis').innerHTML=[['Entradas realizadas',d.entradas],['Saídas realizadas',d.saidas],['Saldo do período',d.saldo],['Contas a receber',d.receber],['Contas a pagar',d.pagar]].map(x=>`<div class="stat"><p class="label">${x[0]}</p><p class="value ${x[1]<0?'neg':''}">${fmtMoney(x[1])}</p></div>`).join('');
  let acumulado=0;
  document.getElementById('financeFluxo').innerHTML=d.movimentos.length?`<table class="finance-table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Entrada</th><th>Saída</th><th>Saldo</th></tr></thead><tbody>${d.movimentos.map(x=>{acumulado+=x.tipo==='Entrada'?x.valor:-x.valor;return`<tr><td>${formatDateBR(x.data)}</td><td>${escHtml(x.descricao)}</td><td>${escHtml(x.categoria)}</td><td>${x.tipo==='Entrada'?fmtMoney(x.valor):''}</td><td>${x.tipo==='Saída'?fmtMoney(x.valor):''}</td><td>${fmtMoney(acumulado)}</td></tr>`}).join('')}</tbody></table>`:'<div class="home-empty">Nenhuma movimentação no período.</div>';
  const receber=events.filter(e=>e.status!=='Cancelado'&&saldoPagamento(e)>0.009).sort((a,b)=>(a.vencimentoSaldo||a.data).localeCompare(b.vencimentoSaldo||b.data));
  document.getElementById('financeReceber').innerHTML=receber.length?receber.map(ev=>{
    const vencimento=ev.vencimentoSaldo||ev.data;
    const saldo=Math.max(0,saldoPagamento(ev));
    const pago=valorPago(ev);
    const total=totalContrato(ev);
    const situacao=vencimento<dataHojeISO()?'Vencido':vencimento===dataHojeISO()?'Vence hoje':pago>0?'Parcial':'Pendente';
    const classe=vencimento<dataHojeISO()?'overdue':vencimento===dataHojeISO()?'today':pago>0?'partial':'pending';
    return `<div class="finance-item finance-item-static">
      <div class="finance-item-info">
        <div class="finance-item-title-row">
          <strong>${escHtml(ev.cliente)}</strong>
          <span class="finance-status ${classe}">${situacao}</span>
        </div>
        <small>Evento ${formatDateBR(ev.data)} · Vencimento ${formatDateBR(vencimento)}</small>
        <div class="finance-item-breakdown">
          <span>Contratado <b>${fmtMoney(total)}</b></span>
          <span>Recebido <b>${fmtMoney(pago)}</b></span>
        </div>
      </div>
      <div class="finance-item-total">
        <small>Saldo</small>
        <strong>${fmtMoney(saldo)}</strong>
      </div>
    </div>`;
  }).join(''):'<div class="home-empty">Nenhuma conta a receber.</div>';
  const pagarMensal=despesas.filter(d=>d.pago!==true).map(d=>({...d,origem:'mensal'}));
  const pagarEvento=itensDespesasEventosFuturas();
  const pagar=[...pagarMensal,...pagarEvento].sort((a,b)=>a.data.localeCompare(b.data));
  document.getElementById('financePagar').innerHTML=pagar.length?pagar.map(d=>{
    const data=d.data||'';
    const situacao=data<dataHojeISO()?'Vencido':data===dataHojeISO()?'Vence hoje':'Pendente';
    const classe=data<dataHojeISO()?'overdue':data===dataHojeISO()?'today':'pending';
    const ehFuncionario=d.origem==='evento'&&String(d.descricao||'').startsWith('Funcionário —');
    const origem=d.origem==='evento'
      ? (ehFuncionario?'Funcionário':'Despesa de evento')
      : 'Despesa mensal';
    const referencia=`${escHtml(d.categoria||d.tipo||'Despesa')} · Referência ${formatDateBR(data)}`;
    return `<div class="finance-item finance-item-static">
      <div class="finance-item-info">
        <div class="finance-item-title-row">
          <strong>${escHtml(d.descricao)}</strong>
          <span class="finance-status ${classe}">${situacao}</span>
        </div>
        <small>${origem} · ${referencia}</small>
      </div>
      <div class="finance-item-total">
        <small>Valor</small>
        <strong>${fmtMoney(d.valor)}</strong>
      </div>
    </div>`;
  }).join(''):'<div class="home-empty">Nenhuma conta a pagar.</div>';
  const h=new Date(),proj=[];
  for(let i=0;i<6;i++){
    const dt=new Date(h.getFullYear(),h.getMonth()+i,1);
    const key=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`;
    const primeiroDia=`${key}-01`;
    const ultimoDia=`${key}-${String(new Date(dt.getFullYear(),dt.getMonth()+1,0).getDate()).padStart(2,'0')}`;
    const entradas=events
      .filter(e=>e.status!=='Cancelado'&&monthKey(e.data)===key)
      .reduce((s,e)=>s+saldoPagamento(e),0);
    const despesasMensais=despesas
      .filter(d=>d.pago!==true&&monthKey(d.data)===key)
      .reduce((s,d)=>s+Number(d.valor||0),0);
    const despesasEventos=despesasEventosFuturasNoPeriodo(primeiroDia,ultimoDia);
    const saidas=round2(despesasMensais+despesasEventos);
    proj.push({
      mes:dt.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),
      entradas,
      saidas,
      resultado:entradas-saidas
    });
  }
  document.getElementById('financeProjecao').innerHTML=`<table class="finance-table"><thead><tr><th>Mês</th><th>A receber</th><th>A pagar</th><th>Projeção</th></tr></thead><tbody>${proj.map(p=>`<tr><td style="text-transform:capitalize">${p.mes}</td><td>${fmtMoney(p.entradas)}</td><td>${fmtMoney(p.saidas)}</td><td class="${p.resultado>=0?'lucro-pos':'lucro-neg'}">${fmtMoney(p.resultado)}</td></tr>`).join('')}</tbody></table>`;
  renderFechamentosCaixa();
}
async function marcarDespesaPaga(id){const d=despesas.find(x=>x.id===id);if(!d)return;const data=prompt('Data do pagamento (DD/MM/AAAA):',dataISOParaBR(dataHojeISO()));if(data===null)return;const iso=dataBRParaISO(formatarDataDigitada(data));if(!iso){alert('Data inválida.');return;}d.pago=true;d.dataPagamento=iso;await persistDespesas();renderDespesas();renderFinanceiroProfissional();}
function saldoMesReferencia(mes){const ini=`${mes}-01`,dt=new Date(Number(mes.slice(0,4)),Number(mes.slice(5,7)),0),fim=`${mes}-${String(dt.getDate()).padStart(2,'0')}`;return calcularPeriodoFinanceiro(ini,fim).saldo;}
function fimDoMesISO(mes){
  const [ano,numero]=mes.split('-').map(Number);
  const ultimo=new Date(ano,numero,0);
  return `${ano}-${String(numero).padStart(2,'0')}-${String(ultimo.getDate()).padStart(2,'0')}`;
}
function inicioDoMesISO(mes){
  return `${mes}-01`;
}
function fechamentoDoMes(mes){
  return fechamentosCaixa.find(f=>f.mes===mes&&f.fechado!==false)||null;
}
function mesFechadoPorData(data){
  return !!data&&!!fechamentoDoMes(String(data).slice(0,7));
}
function bloquearAlteracaoMesFechado(data,acao='alterar este registro'){
  const mes=String(data||'').slice(0,7);
  if(!mes||!fechamentoDoMes(mes)) return false;
  alert(`O mês ${monthLabel(mes)} está fechado. Reabra o fechamento antes de ${acao}.`);
  return true;
}
function resumoMesParaFechamento(mes){
  const inicio=inicioDoMesISO(mes);
  const fim=fimDoMesISO(mes);

  const receitas=valorRecebidoNoPeriodo(inicio,fim);
  const despesasMensaisPagas=despesasMensaisPagasNoPeriodo(inicio,fim);
  const despesasEventos=despesasEventosRealizadasNoPeriodo(inicio,fim);
  const despesasPagas=round2(despesasMensaisPagas+despesasEventos);
  const lucro=round2(receitas-despesasPagas);

  const pendenciasPosteriores=round2(events
    .filter(ev=>eventoAtivo(ev)&&saldoPagamento(ev)>0.009)
    .filter(ev=>(vencimentoSaldo(ev)||ev.data)>fim)
    .reduce((s,ev)=>s+saldoPagamento(ev),0));

  return{
    mes,
    inicio,
    fim,
    receitas,
    despesasMensaisPagas,
    despesasEventos,
    despesasPagas,
    lucro,
    pendenciasPosteriores
  };
}
function resumoFechamentoHtml(r){
  return `
    <div class="fc-kpis">
      <div class="fc-kpi"><span>Receitas recebidas</span><strong>${fmtMoney(r.receitas)}</strong></div>
      <div class="fc-kpi"><span>Despesas pagas</span><strong>${fmtMoney(r.despesasPagas)}</strong></div>
      <div class="fc-kpi"><span>Lucro do mês</span><strong class="${r.lucro>=0?'lucro-pos':'lucro-neg'}">${fmtMoney(r.lucro)}</strong></div>
      <div class="fc-kpi"><span>Contas pendentes para os próximos meses</span><strong>${fmtMoney(r.pendenciasPosteriores)}</strong></div>
    </div>
    <p class="fc-detalhe">Despesas mensais pagas: ${fmtMoney(r.despesasMensaisPagas)} · Despesas dos eventos: ${fmtMoney(r.despesasEventos)}</p>`;
}
function abrirFechamentoCaixa(){
  const hoje=new Date();
  const mes=`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}`;
  document.getElementById('fcMes').value=mes;
  document.getElementById('fcObs').value='';
  atualizarResumoFechamento();
  document.getElementById('overlayFechamento').classList.add('open');
}
function atualizarResumoFechamento(){
  const mes=document.getElementById('fcMes').value;
  if(!mes) return;
  document.getElementById('fcTitulo').textContent=`Fechamento de ${monthLabel(mes)}`;
  document.getElementById('fcResumo').innerHTML=resumoFechamentoHtml(resumoMesParaFechamento(mes));
}
function fecharFechamentoCaixa(){
  document.getElementById('overlayFechamento').classList.remove('open');
}
function fechamentoDocumentoHtml(f){
  return `
    <h1>FECHAMENTO MENSAL — ${escHtml(monthLabel(f.mes))}</h1>
    ${resumoFechamentoHtml(f)}
    <p><strong>Observações:</strong> ${escHtml(f.obs||'Nenhuma observação.')}</p>
    <p><strong>Fechado em:</strong> ${new Date(f.dataFechamento||f.data).toLocaleString('pt-BR')}</p>
    <div class="recibo-empresa">
      <strong>WIL EVENTOS</strong>
      CNPJ: 50.135.850/0001-75<br>
      Avenida Giovane Prado, 4066, Bairro Satélite<br>
      CEP: 64059-250 — Teresina-PI<br>
      Responsável: WILSTEFANIA DE OLIVEIRA SANTOS<br>
      CPF: ${window.__wilEmpresaCpf||''}
    </div>`;
}
async function gerarPdfFechamento(f){
  if(!window.wilEventosDesktop?.generatePdf) return null;
  return window.wilEventosDesktop.generatePdf({
    html:documentoHtmlCompleto(`Fechamento ${monthLabel(f.mes)}`,fechamentoDocumentoHtml(f)),
    fileName:`Fechamento_${f.mes}.pdf`,
    subfolder:'Relatórios/Fechamento Mensal'
  });
}
async function salvarFechamentoCaixa(e){
  e.preventDefault();
  const mes=document.getElementById('fcMes').value;
  if(!mes) return;
  if(fechamentoDoMes(mes)){
    alert(`O mês ${monthLabel(mes)} já está fechado.`);
    return;
  }

  const resumo=resumoMesParaFechamento(mes);
  const registro={
    id:`fc_${Date.now()}`,
    ...resumo,
    obs:document.getElementById('fcObs').value.trim(),
    dataFechamento:new Date().toISOString(),
    fechadoPorNome:(typeof usuarioAtual!=='undefined'&&usuarioAtual?.nome)||'',
    fechado:true,
    snapshot:{
      eventos:JSON.parse(JSON.stringify(events.filter(ev=>monthKey(ev.data)===mes))),
      despesas:JSON.parse(JSON.stringify(despesas.filter(d=>monthKey(d.data)===mes||monthKey(d.dataPagamento||'')===mes)))
    }
  };

  fechamentosCaixa.push(registro);
  await persistFechamentosCaixa();
  fecharFechamentoCaixa();
  renderFechamentosCaixa();

  const pdf=await gerarPdfFechamento(registro);
  alert(pdf?.ok
    ? `Mês fechado com sucesso.\n\nRelatório salvo em:\n${pdf.path}`
    : 'Mês fechado com sucesso. O relatório pode ser impresso pelo histórico de fechamentos.');
}
let fechamentoSelecionadoId='';
function renderFechamentosCaixa(){
  const box=document.getElementById('financeFechamentos');
  if(!box) return;
  const rows=fechamentosCaixa
    .filter(f=>f.fechado!==false)
    .slice()
    .sort((a,b)=>b.mes.localeCompare(a.mes));

  box.innerHTML=rows.length
    ? rows.map(f=>`
      <div class="finance-item fechamento-item" onclick="abrirDetalhesFechamento('${f.id}')">
        <div>
          <strong>✔ ${monthLabel(f.mes)}</strong>
          <small>Receitas ${fmtMoney(f.receitas??f.calculado??0)} · Despesas ${fmtMoney(f.despesasPagas??0)}</small>
        </div>
        <div><strong class="${Number(f.lucro??f.calculado??0)>=0?'lucro-pos':'lucro-neg'}">${fmtMoney(f.lucro??f.calculado??0)}</strong><button class="btn btn-ghost">Visualizar</button></div>
      </div>`).join('')
    : '<div class="home-empty">Nenhum fechamento registrado.</div>';
}
function abrirDetalhesFechamento(id){
  const f=fechamentosCaixa.find(x=>x.id===id);
  if(!f) return;
  fechamentoSelecionadoId=id;
  document.getElementById('fechamentoDetalhesTitulo').textContent=`Fechamento de ${monthLabel(f.mes)}`;
  document.getElementById('fechamentoDetalhesConteudo').innerHTML=fechamentoDocumentoHtml(f);
  document.getElementById('overlayFechamentoDetalhes').classList.add('open');
}
function fecharDetalhesFechamento(){
  document.getElementById('overlayFechamentoDetalhes').classList.remove('open');
}
async function reabrirFechamentoSelecionado(){
  const f=fechamentosCaixa.find(x=>x.id===fechamentoSelecionadoId);
  if(!f) return;
  if(!confirm(`Reabrir ${monthLabel(f.mes)}? Os registros desse mês poderão ser alterados novamente.`)) return;
  f.fechado=false;
  f.dataReabertura=new Date().toISOString();
  await persistFechamentosCaixa();
  fecharDetalhesFechamento();
  renderFechamentosCaixa();
}
function imprimirFechamentoSelecionado(){
  const f=fechamentosCaixa.find(x=>x.id===fechamentoSelecionadoId);
  if(!f) return;
  abrirDocumentoImpressao(`Fechamento ${monthLabel(f.mes)}`,fechamentoDocumentoHtml(f),'<div class="recibo-actions"><button onclick="window.print()">Imprimir / Salvar PDF</button></div>');
}
function imprimirFluxoCaixa(){document.body.classList.add('printing-finance-flow');window.print();setTimeout(()=>document.body.classList.remove('printing-finance-flow'),500)}
let reciboEventoAtualId='';

function documentoHtmlCompleto(titulo,conteudo){
  return `<!doctype html>
  <html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <title>${escHtml(titulo)}</title>
    <style>
      @page{size:A4 portrait;margin:18mm}
      *{box-sizing:border-box}
      body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#222;font-size:14px;line-height:1.5;background:#fff}
      h1{text-align:center;font-size:21px;margin:0 0 22px}
      .linha{margin:14px 0}
      .recibo-empresa{margin-top:42px;border-top:1px solid #222;padding-top:12px}
      .recibo-empresa strong{display:block;font-size:15px}
      .recibo-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:24px}
      .recibo-actions button{padding:9px 14px;border:1px solid #ccc;border-radius:7px;background:#fff;cursor:pointer}
      .recibo-actions .principal{background:#0d745f;color:#fff;border-color:#0d745f}
      @media print{.recibo-actions{display:none!important}}
    </style>
  </head>
  <body>${conteudo}</body>
  </html>`;
}

function abrirDocumentoImpressao(titulo,conteudo,acoes=''){
  const w=window.open('','_blank','width=850,height=700');
  if(!w){
    alert('Permita janelas pop-up para abrir o documento.');
    return;
  }
  w.document.write(documentoHtmlCompleto(titulo,`${conteudo}${acoes}`));
  w.document.close();
}

function reciboHtmlEvento(ev){
  normalizarPagamentosEvento(ev);
  const pagamentos=(ev.pagamentos||[])
    .map(p=>`<li>${formatDateBR(p.data)} — ${fmtMoney(p.valor)} ${p.forma?`(${escHtml(p.forma)})`:''}</li>`)
    .join('');

  return `
    <h1>RECIBO DE PAGAMENTO</h1>

    <p class="linha">
      Recebemos de <strong>${escHtml(ev.cliente)}</strong>,
      CPF ${escHtml(ev.cpf||'não informado')}, o valor total de
      <strong>${fmtMoney(valorPago(ev))}</strong>, referente ao evento
      marcado para ${formatDateBR(ev.data)}.
    </p>

    <p><strong>Pagamentos registrados:</strong></p>
    <ul>${pagamentos||'<li>Nenhum pagamento registrado.</li>'}</ul>

    <p>Saldo restante: <strong>${fmtMoney(saldoPagamento(ev))}</strong>.</p>

    <div class="recibo-empresa">
      <strong>WIL EVENTOS</strong>
      CNPJ: 50.135.850/0001-75<br>
      Avenida Giovane Prado, 4066, Bairro Satélite<br>
      CEP: 64059-250 — Teresina-PI<br>
      Responsável: WILSTEFANIA DE OLIVEIRA SANTOS<br>
      CPF: ${window.__wilEmpresaCpf||''}<br>
      Contato: 61 9 9248-8447
    </div>
  `;
}

function imprimirReciboEvento(id){
  const ev=events.find(e=>e.id===id);
  if(!ev) return;

  reciboEventoAtualId=id;
  const msg=(window.mensagemWhatsappDocumento?window.mensagemWhatsappDocumento(ev,'recibo'):'');
  const msgEnc=encodeURIComponent(msg);
  const acoes=`
    <style>
      .wil-rec-msg{position:fixed;right:20px;bottom:20px;width:min(420px,calc(100vw - 40px));max-height:54vh;background:#fff;border:1px solid #d8e2dc;border-radius:15px;box-shadow:0 14px 36px rgba(0,0,0,.2);overflow:hidden;z-index:9999;text-align:left}
      .wil-rec-msg-head{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 9px 16px;border-bottom:1px solid #edf1ef;color:#174f3c;font-weight:800}.wil-rec-msg-actions{display:flex;gap:5px}.wil-rec-msg button.msgicon{border:0;background:transparent;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:18px}.wil-rec-msg button.msgicon:hover{background:#eef5f1}.wil-rec-msg-body{white-space:pre-wrap;overflow:auto;max-height:38vh;padding:13px 16px;font-size:13px;line-height:1.5;color:#26332e}.wil-rec-msg-ok{display:block;text-align:right;padding:0 16px 10px;font-size:12px;font-weight:700;color:#087f5b;opacity:0;transition:opacity .2s}
      @media print{.wil-rec-msg{display:none!important}}
    </style>
    <div class="wil-rec-msg" id="wilRecMsg">
      <div class="wil-rec-msg-head"><span>Mensagem pronta para WhatsApp</span><span class="wil-rec-msg-actions"><button class="msgicon" title="Copiar mensagem" onclick="(async()=>{const ok=await window.opener.copiarTextoWhatsappDireto(decodeURIComponent('${msgEnc}'));if(ok){const a=document.getElementById('wilRecMsgOk');a.style.opacity='1';setTimeout(()=>a.style.opacity='0',2200)}})()">⧉</button><button class="msgicon" title="Fechar" onclick="document.getElementById('wilRecMsg').remove()">×</button></span></div>
      <div class="wil-rec-msg-body"></div><span class="wil-rec-msg-ok" id="wilRecMsgOk">✓ Mensagem copiada!</span>
    </div>
    <script>document.querySelector('.wil-rec-msg-body').textContent=decodeURIComponent('${msgEnc}');<\/script>
    <div class="recibo-actions">
      <button onclick="window.close()">Fechar</button>
      <button class="principal" onclick="window.opener.gerarPdfRecibo('${ev.id}')">Gerar PDF</button>
    </div>`;

  abrirDocumentoImpressao('Recibo',reciboHtmlEvento(ev),acoes);
}

async function gerarPdfRecibo(id){
  const ev=events.find(e=>e.id===id);
  if(!ev) return;

  if(!window.wilEventosDesktop?.generateContractPdf){
    alert('Esta função está disponível somente no aplicativo Desktop.');
    return;
  }

  try{
    const resultado=await window.wilEventosDesktop.generateContractPdf({
      html:documentoHtmlCompleto('Recibo',reciboHtmlEvento(ev)),
      fileName:`Recibo - ${nomeArquivoDocumento(ev.cliente)} - Evento ${dataArquivoDocumento(ev.data||dataHojeISO())}.pdf`,
      subfolder:'Recibos',
    });

    if(!resultado?.ok) throw new Error(resultado?.error||'Não foi possível gerar o PDF.');

  }catch(erro){
    console.error(erro);
    alert(`Não foi possível gerar o PDF do recibo.\n\n${erro.message||erro}`);
  }
}

function imprimirQuitacaoEvento(id){const ev=events.find(e=>e.id===id);if(!ev)return;if(saldoPagamento(ev)>.009){alert(`O contrato ainda possui saldo de ${fmtMoney(saldoPagamento(ev))}.`);return;}abrirDocumentoImpressao('Declaração de quitação',`<h1>DECLARAÇÃO DE QUITAÇÃO</h1><p class="linha">Declaramos que <strong>${escHtml(ev.cliente)}</strong>, CPF ${escHtml(ev.cpf||'não informado')}, quitou integralmente o valor de <strong>${fmtMoney(totalContrato(ev))}</strong>, referente ao evento de ${formatDateBR(ev.data)}.</p><p>Não há saldo financeiro pendente relacionado a este contrato.</p><div class="assinaturas"><div>WIL EVENTOS</div><div>Cliente</div></div>`);}
async function executarDiagnostico(){
  const snapshot=snapshotAtual();
  const diagnostico=diagnosticarIntegridadeDados(snapshot);

  const alertasFinanceiros=[];
  events.forEach(ev=>{
    if(valorPago(ev)>totalContrato(ev)+0.009){
      alertasFinanceiros.push(`Pagamento maior que o contrato: ${ev.cliente||'sem nome'}`);
    }
    if(saldoPagamento(ev)<-0.009){
      alertasFinanceiros.push(`Saldo negativo: ${ev.cliente||'sem nome'}`);
    }
  });

  despesas.forEach(d=>{
    if(d.pago===true&&!d.dataPagamento){
      alertasFinanceiros.push(`Despesa paga sem data: ${d.descricao||'sem descrição'}`);
    }
  });

  const problemas=[...diagnostico.problemas,...alertasFinanceiros];
  const resultado={
    data:new Date().toISOString(),
    schemaVersion:WIL_DB_SCHEMA_VERSION,
    ok:problemas.length===0,
    problemas,
    contagens:diagnostico.contagens
  };

  try{
    await window.storage.set('diagnosticoUltimo',JSON.stringify(resultado));
    await salvarMetaBanco({ultimoDiagnostico:resultado});
  }catch(e){
    console.error('Não foi possível salvar o diagnóstico:',e);
  }

  alert(
    problemas.length
      ? `Diagnóstico concluído com ${problemas.length} alerta(s):\n\n${problemas.slice(0,15).join('\n')}`
      : `Diagnóstico concluído: nenhum problema estrutural encontrado.\n\nBanco versão ${WIL_DB_SCHEMA_VERSION}.\nEventos: ${resultado.contagens.eventos}\nDespesas: ${resultado.contagens.despesas}\nFuncionários: ${resultado.contagens.funcionarios}`
  );

  return resultado;
}

function dataHojeISO(){
  const agora = new Date();
  const y = agora.getFullYear();
  const m = String(agora.getMonth()+1).padStart(2,'0');
  const d = String(agora.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}

function diasAteData(dataISO){
  if(!dataISO) return null;
  const hoje = new Date(dataHojeISO()+'T00:00:00');
  const alvo = new Date(dataISO+'T00:00:00');
  return Math.round((alvo-hoje)/86400000);
}

function corStatusFinanceiroEvento(ev){
  const status = statusPagamento(ev);
  if(status==='PAGO') return '#1D9E75';
  if(status==='PARCIAL') return '#E0A11B';
  if(status==='CANCELADO') return '#777';
  return '#E24B4A';
}

function abrirEventoDoPainel(id){
  const ev = events.find(x=>x.id===id);
  if(!ev) return;
  editEvent(id);
}


let acaoSelecaoEventoRapida='';

function abrirSelecaoEventoRapida(acao,lista){
  acaoSelecaoEventoRapida=acao;
  lista=(Array.isArray(lista)?lista.slice():[]).sort((a,b)=>String(a.data||'').localeCompare(String(b.data||'')));

  const titulo=document.getElementById('selecaoEventoRapidaTitulo');
  const ajuda=document.getElementById('selecaoEventoRapidaAjuda');
  const box=document.getElementById('selecaoEventoRapidaLista');
  const overlay=document.getElementById('overlaySelecaoEventoRapida');

  if(!titulo||!ajuda||!box||!overlay){
    alert('Não foi possível abrir a seleção de eventos.');
    return;
  }

  titulo.textContent=acao==='pagamento'?'Registrar pagamento':'Gerar contrato';
  ajuda.textContent=acao==='pagamento'
    ? 'Selecione o evento que receberá o pagamento.'
    : 'Selecione o evento para gerar o contrato.';

  box.innerHTML=lista.map(ev=>`
    <button type="button" class="selecao-evento-rapida-item"
      onclick="executarSelecaoEventoRapida('${acao}','${ev.id}')">
      <span class="selecao-evento-rapida-info">
        <strong>${escHtml(ev.cliente||'Cliente não informado')}</strong>
        <small>${formatDateBR(ev.data)} · ${escHtml(ev.tipo||'Evento')}</small>
      </span>
      <span class="selecao-evento-rapida-valor">
        <small>${acao==='pagamento'?'Saldo':'Total'}</small>
        <strong>${acao==='pagamento'
          ?fmtMoney(saldoPagamento(ev))
          :fmtMoney(totalContrato(ev))}</strong>
      </span>
    </button>`).join('');

  overlay.classList.add('open');
}

function fecharSelecaoEventoRapida(){
  const overlay=document.getElementById('overlaySelecaoEventoRapida');
  if(overlay) overlay.classList.remove('open');
  acaoSelecaoEventoRapida='';
}

function executarSelecaoEventoRapida(acao,id){
  const acaoExecutar=acao;
  const eventoId=id;

  fecharSelecaoEventoRapida();

  if(acaoExecutar==='pagamento'){
    abrirPagamento(eventoId);
    return;
  }

  if(acaoExecutar==='contrato'){
    openContract(eventoId);
  }
}

function abrirPagamentoRapido(){
  const pendentes=events
    .filter(ev=>eventoAtivo(ev)&&saldoPagamento(ev)>0.009)
    .slice()
    .sort((a,b)=>a.data.localeCompare(b.data));

  if(!pendentes.length){
    alert('Não há eventos com saldo pendente para registrar pagamento.');
    return;
  }

  if(pendentes.length===1){
    abrirPagamento(pendentes[0].id);
    return;
  }

  abrirSelecaoEventoRapida('pagamento',pendentes);
}

function abrirContratoRapido(){
  const disponiveis=events
    .filter(eventoAtivo)
    .slice()
    .sort((a,b)=>a.data.localeCompare(b.data));

  if(!disponiveis.length){
    alert('Não há eventos cadastrados para gerar contrato.');
    return;
  }

  if(disponiveis.length===1){
    openContract(disponiveis[0].id);
    return;
  }

  abrirSelecaoEventoRapida('contrato',disponiveis);
}

function renderPainelInicial(){
  const r=resumoFinanceiroUnico();
  const hoje=r.hoje;

  const elContratado=document.getElementById('homeRecebido');
  const elContratos=document.getElementById('homeDespesasPagas');
  const elPendentes=document.getElementById('homeDespesasPendentes');
  const elLucro=document.getElementById('homeLucroReal');

  if(elContratado) elContratado.textContent=fmtMoney(r.contratado);
  if(elContratos) elContratos.textContent=r.contratosAtivos;
  if(elPendentes) elPendentes.textContent=fmtMoney(r.despesasPendentes);
  if(elLucro){
    elLucro.textContent=fmtMoney(r.saldo);
    elLucro.style.color=r.saldo>=0?'var(--teal-dark)':'var(--red)';
  }

  const proximos=events
    .filter(ev=>eventoAtivo(ev)&&ev.data>=hoje)
    .sort((a,b)=>{
      const dataA=`${a.data||''} ${horarioInicioEvento(a)||'00:00'}`;
      const dataB=`${b.data||''} ${horarioInicioEvento(b)||'00:00'}`;
      return dataA.localeCompare(dataB);
    })
    .slice(0,3);

  const boxProximos=document.getElementById('homeProximosEventos');
  if(boxProximos){
    boxProximos.innerHTML=proximos.length?proximos.map(ev=>{
      const saldo=saldoPagamento(ev);
      const dias=diasAteData(ev.data);
      const prazo=dias===0?'Hoje':dias===1?'Amanhã':`${dias===1?'Falta 1 dia':`Faltam ${dias} dias`}`;
      return `<div class="home-item" onclick="abrirEventoDoPainel('${ev.id}')">
        <div class="home-item-head">
          <div>
            <div class="home-item-name">${escHtml(ev.cliente||'Cliente não informado')}</div>
            <div class="home-item-meta">📅 ${formatDateBR(ev.data)} · ${textoHorarioEvento(ev)}<br>🎉 ${escHtml(ev.tipo||'Evento')} · ${prazo}</div>
          </div>
          <div class="home-item-value" style="color:${corStatusFinanceiroEvento(ev)}">${saldo>0?fmtMoney(saldo):'Pago'}</div>
        </div>
        <div class="home-item-meta">${pagamentoLabel(ev)}</div>
      </div>`;
    }).join(''):'<div class="home-empty">Nenhum próximo evento cadastrado.</div>';
  }

  const contas=events
    .filter(ev=>eventoAtivo(ev)&&saldoPagamento(ev)>0.009)
    .sort((a,b)=>(vencimentoSaldo(a)||a.data).localeCompare(vencimentoSaldo(b)||b.data))
    .slice(0,5);

  const boxContas=document.getElementById('homeContasReceber');
  if(boxContas){
    boxContas.innerHTML=contas.length?contas.map(ev=>{
      const limite=vencimentoSaldo(ev)||ev.data;
      const diff=diasAteData(limite);
      const texto=diff===null?'Sem vencimento':diff<0?`${Math.abs(diff)===1?'Atrasado há 1 dia':`Atrasado há ${Math.abs(diff)} dias`}`:diff===0?'Vence hoje':`${diff===1?'Vence em 1 dia':`Vence em ${diff} dias`}`;
      return `<div class="home-item" onclick="abrirPagamento('${ev.id}')">
        <div class="home-item-head">
          <div>
            <div class="home-item-name">${escHtml(ev.cliente||'Cliente')}</div>
            <div class="home-item-meta">${texto}<br>${formatDateBR(limite)}</div>
          </div>
          <div class="home-item-value" style="color:var(--amber);">${fmtMoney(saldoPagamento(ev))}</div>
        </div>
      </div>`;
    }).join(''):'<div class="home-empty">Nenhuma conta a receber.</div>';
  }

  const lucroMes=round2(r.recebidoMes-r.despesasMes);
  const maxMes=Math.max(1,r.recebidoMes,r.despesasMes,Math.abs(lucroMes));
  const boxFinanceiro=document.getElementById('homeFinanceiroMes');
  if(boxFinanceiro){
    const linhas=[
      ['Recebido',r.recebidoMes,'#1D9E75'],
      ['Despesas',r.despesasMes,'#E24B4A'],
      ['Saldo disponível',lucroMes,lucroMes>=0?'#185FA5':'#A32D2D']
    ];
    boxFinanceiro.innerHTML=linhas.map(([label,valor,cor])=>`
      <div class="home-finance-row">
        <span>${label}</span>
        <div class="home-finance-track"><div class="home-finance-fill" style="width:${valor===0?0:Math.max(2,Math.abs(valor)/maxMes*100)}%;background:${cor};"></div></div>
        <span class="home-finance-value">${fmtMoney(valor)}</span>
      </div>`).join('');
  }

  renderMiniCalendarioInicial();
  renderAlertasIniciais();
}

function renderMiniCalendarioInicial(){
  const hojeDate = new Date();
  const ano = hojeDate.getFullYear();
  const mes = hojeDate.getMonth();
  const primeiro = new Date(ano,mes,1).getDay();
  const dias = new Date(ano,mes+1,0).getDate();
  const hojeISO = dataHojeISO();
  const title = document.getElementById('homeMiniCalendarTitle');
  const grid = document.getElementById('homeMiniCalendar');
  if(!title || !grid) return;

  title.textContent = new Date(ano,mes,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  let html = ['D','S','T','Q','Q','S','S'].map(d=>`<div class="home-mini-weekday">${d}</div>`).join('');
  for(let i=0;i<primeiro;i++) html+='<div class="home-mini-day"></div>';

  for(let dia=1;dia<=dias;dia++){
    const data=`${ano}-${String(mes+1).padStart(2,'0')}-${String(dia).padStart(2,'0')}`;
    const evs=events.filter(ev=>eventoOcupaData(ev,data) && ev.status!=='Cancelado');
    const principal=evs[0];
    const classes=['home-mini-day'];
    if(evs.length) classes.push('has-event');
    if(data===hojeISO) classes.push('today');
    const nomes=evs.map(ev=>ev.cliente||'Evento').join(' • ');
    const titulo=nomes?`title="${escHtml(nomes)}"`:'';
    const dot=principal?`<span class="home-mini-dot" style="background:${corStatusFinanceiroEvento(principal)}"></span>`:'';
    html+=`<div class="${classes.join(' ')}" ${titulo}>${dia}${dot}</div>`;
  }
  grid.innerHTML=html;
}

function renderAlertasIniciais(){
  const hoje=dataHojeISO();
  const alertas=[];

  const ativos=events.filter(eventoAtivo);
  const futuros=ativos.filter(ev=>ev.data>=hoje).sort((a,b)=>a.data.localeCompare(b.data));
  const hojeEventos=ativos.filter(ev=>eventoOcupaData(ev,hoje));
  const amanhaDate=new Date(hoje+'T00:00:00');
  amanhaDate.setDate(amanhaDate.getDate()+1);
  const amanha=`${amanhaDate.getFullYear()}-${String(amanhaDate.getMonth()+1).padStart(2,'0')}-${String(amanhaDate.getDate()).padStart(2,'0')}`;

  const eventosAmanha=ativos.filter(ev=>ev.data===amanha);
  const saldosVencidos=ativos.filter(ev=>{
    const limite=vencimentoSaldo(ev);
    return saldoPagamento(ev)>0.009&&limite&&limite<hoje;
  });
  const despesasVencidas=despesas.filter(d=>d.pago!==true&&d.data&&d.data<hoje);
  const semEntrada=ativos.filter(ev=>totalContrato(ev)>0&&valorPago(ev)<=0);
  const semHorario=futuros.filter(ev=>!horarioInicioEvento(ev));
  const semFuncionario=futuros.filter(ev=>!(ev.funcionarios||[]).some(f=>f.desc&&Number(f.valor||0)>0));

  if(hojeEventos.length){
    alertas.push({nivel:'critico',icone:'🔴',texto:`${hojeEventos.length} evento(s) marcado(s) para hoje.`});
  }
  if(eventosAmanha.length){
    alertas.push({nivel:'atencao',icone:'🟡',texto:`${eventosAmanha.length} evento(s) marcado(s) para amanhã.`});
  }
  if(saldosVencidos.length){
    const total=saldosVencidos.reduce((s,ev)=>s+saldoPagamento(ev),0);
    alertas.push({nivel:'critico',icone:'🔴',texto:`${saldosVencidos.length} saldo(s) vencido(s), totalizando ${fmtMoney(total)}.`});
  }
  if(despesasVencidas.length){
    const total=despesasVencidas.reduce((s,d)=>s+Number(d.valor||0),0);
    alertas.push({nivel:'critico',icone:'🔴',texto:`${despesasVencidas.length} despesa(s) vencida(s), totalizando ${fmtMoney(total)}.`});
  }
  if(semEntrada.length){
    alertas.push({nivel:'atencao',icone:'🟡',texto:`${semEntrada.length} evento(s) ativo(s) ainda sem entrada registrada.`});
  }

  const proximo=futuros[0];
  if(proximo){
    const dias=diasAteData(proximo.data);
    const quando=dias===0?'hoje':dias===1?'amanhã':`em ${dias} dia(s)`;
    alertas.push({
      nivel:'info',
      icone:'🔵',
      texto:`Próximo evento: ${escHtml(proximo.cliente||'Cliente')} — ${formatDateBR(proximo.data)} (${quando}).`
    });
  }

  const totalReceber=valorAReceberAtivo();
  if(totalReceber>0.009){
    alertas.push({nivel:'info',icone:'🔵',texto:`Há ${fmtMoney(totalReceber)} em contas a receber.`});
  }

  const proximosSete=futuros.filter(ev=>{
    const dias=diasAteData(ev.data);
    return dias!==null&&dias>=0&&dias<=7;
  });
  if(proximosSete.length){
    const semHoraSete=proximosSete.filter(ev=>!horarioInicioEvento(ev)).length;
    const semFuncSete=proximosSete.filter(ev=>!(ev.funcionarios||[]).some(f=>f.desc)).length;
    if(semHoraSete) alertas.push({nivel:'atencao',icone:'🟡',texto:`${semHoraSete} evento(s) nos próximos 7 dias sem horário informado.`});
    if(semFuncSete) alertas.push({nivel:'atencao',icone:'🟡',texto:`${semFuncSete} evento(s) nos próximos 7 dias sem funcionário selecionado.`});
  }

  if(!alertas.length){
    alertas.push({nivel:'ok',icone:'✅',texto:'Tudo em dia: não há eventos, saldos ou despesas que exijam atenção.'});
  }

  const box=document.getElementById('homeAlertas');
  if(box){
    box.innerHTML=alertas.slice(0,8).map(a=>`
      <div class="home-alert alert-${a.nivel}">
        <span class="alert-icon">${a.icone}</span>
        <span>${a.texto}</span>
      </div>`).join('');
  }
}

function renderEventos(){
  events.sort((a,b)=>a.data.localeCompare(b.data));
  events.forEach(normalizarPagamentosEvento);

  const r=resumoFinanceiroUnico();

  const campos={
    statCount:events.length,
    statReceita:fmtMoney(r.recebido),
    statAReceber:fmtMoney(r.receber),
    statDespFixa:fmtMoney(r.despesasPagas),
    statLucro:fmtMoney(r.saldo)
  };
  Object.entries(campos).forEach(([id,valor])=>{
    const elemento=document.getElementById(id);
    if(elemento) elemento.textContent=valor;
  });
  const lucro=document.getElementById('statLucro');
  if(lucro) lucro.style.color=r.saldo>=0?'var(--teal-dark)':'var(--red)';

  renderPainelInicial();
}

function renderDespesas(){
  despesas.sort((a,b)=> a.data.localeCompare(b.data));
  const tbody = document.getElementById('tbodyDespesas');
  const empty = document.getElementById('emptyDespesas');
  const pager = document.getElementById('despesasPager');
  tbody.innerHTML = '';
  empty.style.display = despesas.length ? 'none' : 'block';

  let totalPagas=0, totalPendentes=0;
  const mesAtualDespesas = dataHojeISO().slice(0,7);
  let totalMesAtual=0;

  despesas.forEach(d=>{
    if(d.pago===true) totalPagas += (d.valor||0); else totalPendentes += (d.valor||0);
    if(monthKey(d.data)===mesAtualDespesas) totalMesAtual += (d.valor||0);
  });

  // Despesas mensais usam rolagem interna, sem paginação.
  const itensPagina=despesas;

  itensPagina.forEach(d=>{
    const tr = document.createElement('tr');
    const bClass = d.tipo==='Diária' ? 'b-diaria' : 'b-mensal';
    const pago = d.pago === true;
    tr.innerHTML = `
      <td data-label="Data">${fmtDate(d.data)}</td>
      <td data-label="Descrição">${escHtml(d.descricao)}</td>
      <td data-label="Categoria">${escHtml(d.categoria||'-')}</td>
      <td data-label="Tipo"><span class="badge ${bClass}">${d.tipo}</span></td>
      <td data-label="Pagamento"><span class="badge ${pago?'badge-pago':'badge-pendente'}">${pago?'Pago':'Pendente'}</span></td>
      <td class="num" data-label="Valor">${fmtMoney(d.valor)}</td>
      <td>
        <div class="row-actions">
          <button class="icon-btn" onclick="alternarPagamentoDespesa('${d.id}')">${pago?'Marcar como pendente':'Registrar pagamento'}</button>
          <button class="icon-btn" onclick="editDespesa('${d.id}')">Editar</button>
          <button class="icon-btn" onclick="deleteDespesa('${d.id}')">Excluir</button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });

  if(pager){
    pager.innerHTML='';
    pager.style.display='none';
  }

  document.getElementById('statDespCount').textContent = despesas.length;
  document.getElementById('statDiarias').textContent = fmtMoney(totalPagas);
  document.getElementById('statMensais').textContent = fmtMoney(totalPendentes);
  document.getElementById('statDespTotal').textContent = fmtMoney(totalMesAtual);

  renderEventos();
  renderFuncionariosGestao();
}

async function alternarPagamentoDespesa(id){
  const d=despesas.find(x=>x.id===id);
  if(!d) return;
  if(bloquearAlteracaoMesFechado(d.dataPagamento||d.data,'alterar o pagamento desta despesa')) return;
  d.pago = !d.pago;
  // Achado 11: despesa marcada como paga pelo botão recebe a data do pagamento (hoje).
  if(d.pago){
    if(!d.dataPagamento) d.dataPagamento=dataHojeISO();
    if(bloquearAlteracaoMesFechado(d.dataPagamento,'marcar esta despesa como paga')){d.pago=false;d.dataPagamento='';return;}
  }else d.dataPagamento='';
  await persistDespesas();
  renderDespesas();
}
