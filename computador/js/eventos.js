// ---------- LOCAÇÕES DO CLIENTE ----------
function makeLocacaoRow(desc='', valor=''){
  const row=document.createElement('div');
  row.className='locacao-row';
  row.innerHTML=`<div><label>O que será locado?</label><input type="text" class="locacao-desc" placeholder="Ex.: Pula-pula, som, brinquedo..." value="${escHtml(desc)}"></div>
    <div><label>Valor cobrado</label><input type="text" inputmode="decimal" class="locacao-valor money-input" placeholder="R$ 0,00" value="${valor!==''&&valor!=null?fmtBRL(valor):''}"></div>
    <button type="button" class="locacao-remove" title="Remover locação" onclick="this.parentElement.remove(); atualizarValoresContrato();">×</button>`;
  const campoValor=row.querySelector('.locacao-valor');
  campoValor.addEventListener('input',atualizarValoresContrato);
  configurarCampoMonetario(campoValor,atualizarValoresContrato);
  return row;
}
function addLocacaoRow(desc='', valor=''){
  document.getElementById('locacoesContainer').appendChild(makeLocacaoRow(desc,valor));
  atualizarValoresContrato();
}
function collectLocacoes(){
  const rows=[];
  document.querySelectorAll('#locacoesContainer .locacao-row').forEach(r=>{
    const desc=r.querySelector('.locacao-desc').value.trim();
    const valor=parseValorMonetario(r.querySelector('.locacao-valor').value);
    if(desc || valor) rows.push({desc:desc || 'Locação adicional',valor});
  });
  return rows;
}
function totalLocacoes(){return collectLocacoes().reduce((s,r)=>s+(Number(r.valor)||0),0);}
function descricaoLocacoes(ev){
  if(Array.isArray(ev.locacoes)&&ev.locacoes.length) return ev.locacoes.map(x=>x.desc).filter(Boolean).join(', ');
  return ev.locacao||ev.descLocacao||'';
}

// ---------- LINHAS DINÂMICAS ----------
function makeDynRow(desc, valor, placeholder){
  const row = document.createElement('div');
  row.className = 'dyn-row';
  row.innerHTML = `
    <input type="text" class="dyn-desc" placeholder="${placeholder}" value="${desc||''}">
    <input type="text" inputmode="decimal" class="dyn-valor money-input" placeholder="R$ 0,00" value="${valor!==''&&valor!=null?fmtBRL(valor):''}">
    <button type="button" class="dyn-remove" onclick="this.parentElement.remove()">&times;</button>`;
  configurarCampoMonetario(row.querySelector('.dyn-valor'));
  return row;
}
let selectFuncionarioPendente=null;

function makeFuncionarioRow(desc='',valor=''){
  const selecionado=!!desc;
  const row=document.createElement('div');
  row.className=`funcionario-list-row${selecionado?' funcionario-preenchido':' funcionario-vazio'}`;
  row.innerHTML=`
    <select class="dyn-desc funcionario-select" aria-label="Funcionário" onchange="tratarSelecaoFuncionarioEvento(this)">
      ${opcoesFuncionarios(desc)}
    </select>
    <input type="text" inputmode="decimal" class="dyn-valor money-input" placeholder="R$ 0,00" value="${valor!==''&&valor!=null?fmtBRL(valor):''}" ${selecionado?'':'disabled'}>
    <button type="button" class="dyn-remove" onclick="removerFuncionarioEvento(this)" aria-label="Remover funcionário" ${selecionado?'':'hidden'}>&times;</button>`;
  configurarCampoMonetario(row.querySelector('.dyn-valor'));
  return row;
}

function addFuncionarioRow(desc='',valor=''){
  const container=document.getElementById('funcionariosContainer');
  if(!container) return;
  container.appendChild(makeFuncionarioRow(desc,valor));
}

function garantirLinhaVaziaFuncionario(){
  const container=document.getElementById('funcionariosContainer');
  if(!container) return;

  const vazias=[...container.querySelectorAll('.funcionario-list-row')]
    .filter(row=>!row.querySelector('.funcionario-select')?.value);

  vazias.slice(1).forEach(row=>row.remove());

  if(!vazias.length){
    addFuncionarioRow();
  }
}

function atualizarFuncionariosDisponiveis(){
  const selects=[...document.querySelectorAll('#funcionariosContainer .funcionario-select')];
  const escolhidos=selects.map(s=>s.value).filter(v=>v && v!=='__cadastrar_novo__');

  selects.forEach(select=>{
    const atual=select.value;
    select.innerHTML=opcoesFuncionarios(atual);

    [...select.options].forEach(option=>{
      if(!option.value || option.value==='__cadastrar_novo__' || option.value===atual) return;
      option.disabled=escolhidos.includes(option.value);
    });

    select.value=atual;
  });
}

function transformarLinhaFuncionario(select){
  const row=select.closest('.funcionario-list-row');
  if(!row) return;

  const valor=row.querySelector('.dyn-valor');
  const remover=row.querySelector('.dyn-remove');
  const selecionado=!!select.value && select.value!=='__cadastrar_novo__';

  row.classList.toggle('funcionario-preenchido',selecionado);
  row.classList.toggle('funcionario-vazio',!selecionado);

  if(valor){
    valor.disabled=!selecionado;
    if(!selecionado) valor.value='';
  }

  if(remover) remover.hidden=!selecionado;
}

function tratarSelecaoFuncionarioEvento(select){
  if(select.value==='__cadastrar_novo__'){
    selectFuncionarioPendente=select;
    select.value='';
    transformarLinhaFuncionario(select);

    const overlay=document.getElementById('overlayNovoFuncionarioEvento');
    const input=document.getElementById('novoFuncionarioEventoNome');
    const funcaoInput=document.getElementById('novoFuncionarioEventoFuncao');

    if(!overlay||!input||!funcaoInput){
      alert('Não foi possível abrir o cadastro de funcionário.');
      return;
    }

    input.value='';
    funcaoInput.value='';
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden','false');
    setTimeout(()=>input.focus(),50);
    return;
  }

  transformarLinhaFuncionario(select);
  garantirLinhaVaziaFuncionario();
  atualizarFuncionariosDisponiveis();

  if(select.value){
    requestAnimationFrame(()=>{
      select.closest('.funcionario-list-row')?.querySelector('.dyn-valor')?.focus();
    });
  }
}

function removerFuncionarioEvento(botao){
  const row=botao.closest('.funcionario-list-row');
  if(row) row.remove();
  garantirLinhaVaziaFuncionario();
  atualizarFuncionariosDisponiveis();
}

function fecharFuncionarioRapidoEvento(){
  const overlay=document.getElementById('overlayNovoFuncionarioEvento');
  if(overlay){
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden','true');
  }
  selectFuncionarioPendente=null;
}

async function salvarFuncionarioRapidoEvento(event){
  event.preventDefault();

  const nomeInput=document.getElementById('novoFuncionarioEventoNome');
  const funcaoInput=document.getElementById('novoFuncionarioEventoFuncao');
  const nome=nomeInput.value.trim();
  const funcao=funcaoInput.value.trim();

  if(!nome||!funcao) return;

  let funcionario=funcionarioPorNome(nome);
  if(!funcionario){
    funcionario={
      id:`func_${Date.now()}`,
      nome,
      funcao
    };
    funcionariosCadastrados.push(funcionario);
    funcionariosCadastrados.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
    await persistFuncionariosCadastrados();
    renderFuncionarioChips();
  }

  if(selectFuncionarioPendente){
    selectFuncionarioPendente.innerHTML=opcoesFuncionarios(funcionario.nome);
    selectFuncionarioPendente.value=funcionario.nome;
    transformarLinhaFuncionario(selectFuncionarioPendente);
  }

  garantirLinhaVaziaFuncionario();
  atualizarFuncionariosDisponiveis();

  const overlay=document.getElementById('overlayNovoFuncionarioEvento');
  if(overlay){
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden','true');
  }

  const valor=selectFuncionarioPendente
    ?.closest('.funcionario-list-row')
    ?.querySelector('.dyn-valor');

  selectFuncionarioPendente=null;
  nomeInput.value='';
  funcaoInput.value='';
  requestAnimationFrame(()=>valor?.focus());
}
function addVariadaRow(desc='', valor=''){
  document.getElementById('variadasContainer').appendChild(makeDynRow(desc, valor, 'Descrição da despesa'));
}
function collectRows(containerId){
  const rows=[];
  document.querySelectorAll(
    `#${containerId} .dyn-row, #${containerId} .funcionario-list-row`
  ).forEach(row=>{
    const campoDescricao=row.querySelector('.dyn-desc');
    const campoValor=row.querySelector('.dyn-valor');
    if(!campoDescricao||!campoValor) return;

    const desc=String(campoDescricao.value||'').trim();
    const valor=parseValorMonetario(campoValor.value);

    if(desc){
      const item={desc,valor};
      if(containerId==='funcionariosContainer'){
        const option=campoDescricao.options?.[campoDescricao.selectedIndex];
        item.funcao=option?.dataset?.funcao||funcionarioPorNome(desc)?.funcao||'Não informada';
      }
      rows.push(item);
    }
  });
  return rows;
}

// ---------- EVENTOS ----------
function openEventModal(){
  document.getElementById('eventForm').reset();
  ['fData','fDataFim','fDataPagamento','fVencimentoSaldo'].forEach(id=>{const x=document.getElementById(id);if(x)x.value='';sincronizarDataVisivel(id);});
  document.getElementById('eventId').value='';
  document.getElementById('modalEventoTitle').textContent='Novo evento';
  document.getElementById('fStatus').value='Confirmado';
  const campoSinalNovo=document.getElementById('fSinal');
  if(campoSinalNovo){ campoSinalNovo.dataset.entradaManual='0'; campoSinalNovo.value='R$ 0,00'; }
  document.getElementById('locacoesContainer').innerHTML='';
  document.getElementById('funcionariosContainer').innerHTML='';
  document.getElementById('variadasContainer').innerHTML='';
  addLocacaoRow();
  addFuncionarioRow();
  garantirLinhaVaziaFuncionario();
  addVariadaRow();
  atualizarValoresContrato();
  atualizarVencimentoSaldoAutomatico();
  document.getElementById('overlayEvento').classList.add('open');
}
function closeEventModal(){ document.getElementById('overlayEvento').classList.remove('open'); }
function editEvent(id){
  const ev = events.find(e=>e.id===id);
  if(!ev) return;

  const formulario=document.getElementById('eventForm');
  if(formulario){
    formulario.querySelectorAll('input,select,textarea,button').forEach(campo=>{
      if(campo.type!=='hidden'&&campo.id!=='fTotalContrato'&&campo.id!=='fSinal'){
        campo.disabled=false;
      }
    });
  }
  document.getElementById('eventId').value = ev.id;
  document.getElementById('fData').value = ev.data;
  sincronizarDataVisivel('fData');
  document.getElementById('fDataFim').value = eventoMultiDia(ev) ? dataFimEvento(ev) : '';
  sincronizarDataVisivel('fDataFim');
  document.getElementById('fCliente').value = ev.cliente;
  document.getElementById('fCpf').value = ev.cpf||'';
  document.getElementById('fEndereco').value = ev.endereco||'';
  document.getElementById('fNumero').value = ev.numero||'';
  document.getElementById('fBairro').value = ev.bairro || (ev.bairroCep||'').split(' - ')[0] || '';
  document.getElementById('fCep').value = ev.cep || (ev.bairroCep||'').split(' - ').slice(1).join(' - ') || '';
  mascaraCPF(document.getElementById('fCpf'));
  mascaraCEP(document.getElementById('fCep'));
  document.getElementById('fTelefone').value = ev.telefone||'';
  mascaraTelefone(document.getElementById('fTelefone'));
  document.getElementById('fTipo').value = ev.tipo||'';
  document.getElementById('fHoraInicio').value = horarioInicioEvento(ev);
  document.getElementById('fHoraFim').value = horarioFimEvento(ev);
  document.getElementById('fPago').value = fmtBRL(ev.valorPago||0);
  document.getElementById('fDataPagamento').value = ev.dataPagamento||'';
  sincronizarDataVisivel('fDataPagamento');
  document.getElementById('fFormaPagamento').value = ev.formaPagamento||'';
  document.getElementById('fVencimentoSaldo').value = ev.vencimentoSaldo||dataAnteriorISO(ev.data)||'';
  sincronizarDataVisivel('fVencimentoSaldo');
  document.getElementById('fStatus').value = ev.status;
  document.getElementById('fTotal').value = fmtBRL(ev.valorTotal||0);
  document.getElementById('fSinal').value = fmtBRL(ev.sinal != null ? ev.sinal : entradaInicialContrato(ev));
  document.getElementById('fSinal').dataset.entradaManual='1';
  document.getElementById('fObs').value = ev.obs||'';

  const locContainer=document.getElementById('locacoesContainer');
  locContainer.innerHTML='';
  if(Array.isArray(ev.locacoes)&&ev.locacoes.length){
    ev.locacoes.forEach(r=>addLocacaoRow(r.desc,r.valor));
  }else if(ev.locacao||ev.descLocacao||ev.valorLocacao){
    addLocacaoRow(ev.locacao||ev.descLocacao||'Locação adicional',ev.valorLocacao||0);
  }else{
    addLocacaoRow();
  }
  atualizarValoresContrato();

  const funcContainer = document.getElementById('funcionariosContainer');
  funcContainer.innerHTML = '';
  (ev.funcionarios&&ev.funcionarios.length ? ev.funcionarios : [{desc:'',funcao:'',valor:''}]).forEach(r=> addFuncionarioRow(r.desc, r.valor));

  const variaContainer = document.getElementById('variadasContainer');
  variaContainer.innerHTML = '';
  (ev.variadas&&ev.variadas.length ? ev.variadas : [{desc:'',valor:''}]).forEach(r=> addVariadaRow(r.desc, r.valor));

  document.getElementById('modalEventoTitle').textContent = 'Editar evento';
  document.getElementById('overlayEvento').classList.add('open');
}
async function deleteEvent(id){
  const ev=events.find(e=>e.id===id);
  if(ev&&bloquearAlteracaoMesFechado(ev.data,'excluir este evento')) return;
  const label = ev ? `o evento de ${ev.cliente} (${fmtDate(ev.data)})` : 'este evento';
  if(!confirm(`Tem certeza que quer excluir ${label}? Essa ação não pode ser desfeita.`)) return;
  events = events.filter(e=>e.id!==id);
  await persistEventos();
  renderEventos();
  renderCalendario();
  renderFinanceiroProfissional();
  renderDespesas();
}
async function saveEvent(e){
  e.preventDefault();

  if(typeof validarDatasEvento==='function' && !validarDatasEvento()) return;

  const campoCep=document.getElementById('fCep');
  mascaraCEP(campoCep);
  const numerosCep=String(campoCep.value||'').replace(/\D/g,'');
  if(numerosCep.length!==0&&numerosCep.length!==8){
    campoCep.setCustomValidity('Digite exatamente 8 números no CEP ou deixe o campo em branco.');
    campoCep.reportValidity();
    campoCep.focus();
    return;
  }
  campoCep.setCustomValidity('');

  const id = document.getElementById('eventId').value || ('ev_'+Date.now());
  const dataEvento=document.getElementById('fData').value;
  // Data de término: opcional, só quando o evento termina em outro dia (máximo de 3 dias).
  const campoDataFim=document.getElementById('fDataFimBR');
  const dataFimDigitada=document.getElementById('fDataFim')?.value||'';
  if(campoDataFim) campoDataFim.setCustomValidity('');
  if(dataFimDigitada){
    let erroDataFim='';
    if(dataFimDigitada<dataEvento) erroDataFim='A data de término não pode ser antes da data do evento.';
    else if(diasEntreISO(dataEvento,dataFimDigitada)>EVENTO_MAX_DIAS-1) erroDataFim=`Um evento pode ocupar no máximo ${EVENTO_MAX_DIAS} dias seguidos.`;
    if(erroDataFim){
      if(campoDataFim){ campoDataFim.setCustomValidity(erroDataFim); campoDataFim.reportValidity(); campoDataFim.focus(); }
      else alert(erroDataFim);
      return;
    }
  }
  const anteriorExistente=events.find(x=>x.id===id);
  if(anteriorExistente&&bloquearAlteracaoMesFechado(anteriorExistente.data,'editar este evento')) return;
  if(bloquearAlteracaoMesFechado(dataEvento,'salvar um evento neste mês')) return;

  const idx=events.findIndex(x=>x.id===id);
  const anterior=idx>=0?events[idx]:null;

  const ev = {
    ...(anterior||{}),
    id,
    data:dataEvento,
    dataFim: dataFimDigitada&&dataFimDigitada>dataEvento ? dataFimDigitada : '',
    cliente: document.getElementById('fCliente').value,
    locacao: collectLocacoes().map(r=>r.desc).filter(Boolean).join(', '),
    cpf: document.getElementById('fCpf').value.trim(),
    endereco: document.getElementById('fEndereco').value.trim(),
    numero: document.getElementById('fNumero').value.trim(),
    bairro: document.getElementById('fBairro').value.trim(),
    cep: formatarCEPValor(campoCep.value),
    bairroCep: [document.getElementById('fBairro').value.trim(), formatarCEPValor(campoCep.value)].filter(Boolean).join(' - '),
    telefone: document.getElementById('fTelefone').value.trim(),
    tipo: document.getElementById('fTipo').value,
    horaInicio: document.getElementById('fHoraInicio').value,
    horaFim: document.getElementById('fHoraFim').value,
    valorPago: numValue('fPago'),
    dataPagamento: document.getElementById('fDataPagamento').value,
    formaPagamento: document.getElementById('fFormaPagamento').value,
    vencimentoSaldo: document.getElementById('fVencimentoSaldo').value,
    status: document.getElementById('fStatus').value,
    valorTotal: numValue('fTotal'),
    locacoes: collectLocacoes(),
    sinal: numValue('fSinal'),
    descLocacao: collectLocacoes().map(r=>r.desc).filter(Boolean).join(', '),
    valorLocacao: totalLocacoes(),
    funcionarios: collectRows('funcionariosContainer'),
    variadas: collectRows('variadasContainer'),
    obs: document.getElementById('fObs').value
  };
  const totalAtual=totalContrato(ev);
  const pagoDigitado=Number(ev.valorPago||0);
  const sinalNegociado=Number(ev.sinal||0);
  if(totalAtual<0||pagoDigitado<0||sinalNegociado<0){alert('Os valores não podem ser negativos.');return;}
  if(sinalNegociado>totalAtual+0.009){alert(`A entrada negociada não pode ser maior que o total contratado (${fmtMoney(totalAtual)}).`);document.getElementById('fSinal').focus();return;}
  if(pagoDigitado>totalAtual+0.009){alert(`O valor pago não pode ser maior que o total contratado (${fmtMoney(totalAtual)}).`);return;}
  if(pagoDigitado>0&&!ev.dataPagamento){
    const campoDataPagamento=document.getElementById('fDataPagamentoBR');
    if(campoDataPagamento){
      campoDataPagamento.setCustomValidity('Informe a data do primeiro pagamento.');
      campoDataPagamento.reportValidity();
      requestAnimationFrame(()=>campoDataPagamento.focus());
    }
    return;
  }
  const campoDataPagamento=document.getElementById('fDataPagamentoBR');
  if(campoDataPagamento) campoDataPagamento.setCustomValidity('');

  if(anterior){
    normalizarPagamentosEvento(anterior);
    if(Math.abs(pagoDigitado-valorPago(anterior))>0.009){
      alert('O total pago não pode ser alterado diretamente. Use o botão "Registrar pagamento".');
      return;
    }
    ev.pagamentos=anterior.pagamentos.map(p=>({...p}));
  }else{
    ev.pagamentos=[];
    if(pagoDigitado>0) ev.pagamentos.push({id:`pag_inicial_${Date.now()}`,data:ev.dataPagamento,valor:round2(pagoDigitado),forma:ev.formaPagamento||'',tipo:'Pagamento inicial'});
  }
  normalizarPagamentosEvento(ev);

  const ordenados=ev.pagamentos.slice().sort((a,b)=>(a.data||'').localeCompare(b.data||''));
  ev.valorEntradaInicial=ordenados[0]?Number(ordenados[0].valor||0):0;
  // O contrato registra somente a entrada efetivamente recebida no fechamento.
  // Este valor fica congelado e pagamentos posteriores pertencem apenas ao financeiro.
  if(!anterior || ev.entradaContrato == null){
    ev.entradaContrato=round2(ev.valorEntradaInicial);
  }
  ev.dataPagamentoInicial=ordenados[0]?.data||'';
  ev.dataUltimoPagamento=ordenados.length?ordenados[ordenados.length-1].data:'';

  const conflitos = events.filter(x=> x.id!==id && x.status!=='Cancelado' && ev.status!=='Cancelado' && eventosSobrepoem(x,ev));
  if(conflitos.length){
    const nomes = conflitos.map(x=>`${x.cliente} (${x.status}, ${periodoEventoBR(x)})`).join(', ');
    const soOrcamentos = conflitos.every(x=>x.status==='Orçamento');
    const ok = confirm(soOrcamentos
      ? `Tem orçamento para esse período: ${nomes}.\n\nOrçamento não segura a data: fica com ela quem pagar o sinal primeiro.\n\nQuer salvar mesmo assim?`
      : `Já existe evento ocupando esse período: ${nomes}.\n\nQuer salvar mesmo assim?`);
    if(!ok) return;
  }

  if(idx>=0){registrarHistorico(ev,'Dados do evento atualizados.');events[idx]=ev;}else{registrarHistorico(ev,'Evento criado.');events.push(ev);}
  await persistEventos();
  renderEventos();
  renderCalendario();
  renderFinanceiroProfissional();
  renderDespesas();
  closeEventModal();
}


function atualizarDataPagamentoDespesa(){
  const pago=document.getElementById('dPago')?.value==='true';
  const grupo=document.getElementById('grupoDataPagamentoDespesa');
  const campo=document.getElementById('dDataPagamentoBR');
  if(grupo) grupo.style.display=pago?'block':'none';
  if(campo) campo.required=pago;
  if(!pago){
    const iso=document.getElementById('dDataPagamento');
    if(iso) iso.value='';
    if(campo) campo.value='';
  }else if(campo&&!campo.value){
    campo.value=dataISOParaBR(dataHojeISO());
    document.getElementById('dDataPagamento').value=dataHojeISO();
  }
}
