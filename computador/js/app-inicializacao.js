let erroGlobalEmRegistro=false;
async function registrarErroGlobal(tipo,mensagem,origem=''){
  if(erroGlobalEmRegistro)return;
  erroGlobalEmRegistro=true;
  try{
    console.error(tipo,mensagem,origem);
    if(typeof registrarAuditoria==='function'){
      await registrarAuditoria(tipo,'Erro do aplicativo',`${String(mensagem||'Erro desconhecido').slice(0,500)} ${String(origem||'').slice(0,200)}`);
    }
  }catch(_erro){}finally{erroGlobalEmRegistro=false;}
}
window.addEventListener('error',evento=>registrarErroGlobal('Erro JavaScript',evento.message,`${evento.filename||''}:${evento.lineno||''}`));
window.addEventListener('unhandledrejection',evento=>registrarErroGlobal('Promessa rejeitada',evento.reason?.message||evento.reason||'Erro assíncrono'));

// Fechamento ao clicar fora desativado.
// Fechamento ao clicar fora desativado.
// Fechamento ao clicar fora desativado.
// Fechamento ao clicar fora desativado.
// Fechamento ao clicar fora desativado.


function instalarAuditoriaOperacional(){
  const originalSaveEvent=saveEvent;
  saveEvent=async function(event){
    // Achado 10: só audita quando o salvamento realmente aconteceu (sem "Evento criado" falso).
    const idAntes=document.getElementById('eventId')?.value||'',agora=new Date().toISOString();
    const idsAntes=new Set(events.map(e=>e.id));
    const antesJson=idAntes?JSON.stringify(events.find(e=>e.id===idAntes)||null):'';
    await originalSaveEvent.call(this,event);
    const ev=idAntes?events.find(e=>e.id===idAntes):events.find(e=>!idsAntes.has(e.id));
    const salvou=ev&&(idAntes?JSON.stringify(ev)!==antesJson:true);
    if(salvou){
      ev.criadoPorId=ev.criadoPorId||usuarioAtual?.id||'sistema';ev.criadoPorNome=ev.criadoPorNome||usuarioAtual?.nome||'Sistema';ev.criadoEm=ev.criadoEm||agora;
      ev.alteradoPorId=usuarioAtual?.id||'sistema';ev.alteradoPorNome=usuarioAtual?.nome||'Sistema';ev.alteradoEm=agora;await persistEventos();
      await registrarAuditoria(idAntes?'Evento editado':'Evento criado','Evento',`${ev.cliente} — ${formatDateBR(ev.data)}`)
    }
  };
  const originalDeleteEvent=deleteEvent;
  deleteEvent=async function(id){if(!exigirAdmin('excluir eventos'))return;const ev=events.find(e=>e.id===id);await originalDeleteEvent.call(this,id);if(ev&&!events.some(e=>e.id===id))await registrarAuditoria('Evento excluído','Evento',`${ev.cliente} — ${formatDateBR(ev.data)}`)};
  const originalSaveDespesa=saveDespesa;
  saveDespesa=async function(event){
    const idAntes=document.getElementById('despesaId')?.value||'',agora=new Date().toISOString();
    const idsAntes=new Set(despesas.map(x=>x.id));
    const antesJson=idAntes?JSON.stringify(despesas.find(x=>x.id===idAntes)||null):'';
    await originalSaveDespesa.call(this,event);
    const d=idAntes?despesas.find(x=>x.id===idAntes):despesas.find(x=>!idsAntes.has(x.id));
    if(d&&(idAntes?JSON.stringify(d)!==antesJson:true)){d.criadoPorId=d.criadoPorId||usuarioAtual?.id||'sistema';d.criadoPorNome=d.criadoPorNome||usuarioAtual?.nome||'Sistema';d.criadoEm=d.criadoEm||agora;d.alteradoPorId=usuarioAtual?.id||'sistema';d.alteradoPorNome=usuarioAtual?.nome||'Sistema';d.alteradoEm=agora;await persistDespesas();await registrarAuditoria(idAntes?'Despesa editada':'Despesa criada','Despesa',`${d.descricao} — ${fmtMoney(d.valor)}`)}
  };
  const originalDeleteDespesa=deleteDespesa;
  deleteDespesa=async function(id){if(!exigirAdmin('excluir despesas'))return;const d=despesas.find(x=>x.id===id);await originalDeleteDespesa.call(this,id);if(d&&!despesas.some(x=>x.id===id))await registrarAuditoria('Despesa excluída','Despesa',`${d.descricao} — ${fmtMoney(d.valor)}`)};
  const originalAlternar=alternarPagamentoDespesa;
  alternarPagamentoDespesa=async function(id){const antes=despesas.find(d=>d.id===id)?.pago;await originalAlternar.call(this,id);const d=despesas.find(x=>x.id===id);if(d&&d.pago!==antes)await registrarAuditoria(d.pago?'Despesa paga':'Despesa marcada pendente','Despesa',`${d.descricao} — ${fmtMoney(d.valor)}`)};
  // Achado 8: a auditoria do pagamento é gravada quando o pagamento é salvo, não ao abrir a tela.
  const originalSalvarPagamento=salvarPagamentoRapido;
  salvarPagamentoRapido=async function(event){const id=pagamentoEventoSelecionado,ev=events.find(e=>e.id===id),antes=ev?valorPago(ev):0;const r=await originalSalvarPagamento.call(this,event);const atual=events.find(e=>e.id===id),depois=atual?valorPago(atual):antes;if(depois>antes+0.009)await registrarAuditoria('Pagamento registrado','Evento',`${atual.cliente} — ${fmtMoney(depois-antes)}`);return r};
  const originalFechar=salvarFechamentoCaixa;
  salvarFechamentoCaixa=async function(event){const mes=document.getElementById('fcMes')?.value||'',antes=!!fechamentoDoMes(mes);await originalFechar.call(this,event);if(!antes&&fechamentoDoMes(mes))await registrarAuditoria('Mês fechado','Fechamento',monthLabel(mes))};
  const originalReabrir=reabrirFechamentoSelecionado;
  reabrirFechamentoSelecionado=async function(){if(!exigirAdmin('reabrir um mês fechado'))return;const f=fechamentosCaixa.find(x=>x.id===fechamentoSelecionadoId),antes=f?.fechado;await originalReabrir.call(this);if(f&&antes&&!f.fechado)await registrarAuditoria('Mês reaberto','Fechamento',monthLabel(f.mes))};
  const originalImportar=importBackup;
  importBackup=async function(event){if(!exigirAdmin('importar backups')){event.target.value='';return}await originalImportar.call(this,event);await registrarAuditoria('Backup importado','Backup',`${events.length} eventos`)};
  const originalAddFuncionario=addFuncionarioManual;
  addFuncionarioManual=async function(){const nome=document.getElementById('novoFuncionarioInput')?.value||'',antes=funcionariosCadastrados.length;await originalAddFuncionario.call(this);if(funcionariosCadastrados.length>antes)await registrarAuditoria('Funcionário cadastrado','Funcionário',nome)};
  const originalRemoveFuncionario=removeFuncionarioManual;
  removeFuncionarioManual=async function(id){if(!exigirAdmin('excluir funcionários'))return;const f=funcionariosCadastrados.find(x=>x.id===id);await originalRemoveFuncionario.call(this,id);if(f&&!funcionariosCadastrados.some(x=>x.id===id))await registrarAuditoria('Funcionário excluído','Funcionário',f.nome)};
  const originalAddCategoria=addCategoriaManual;
  addCategoriaManual=async function(){const nome=document.getElementById('novaCategoriaInput')?.value||'',antes=categorias.length;await originalAddCategoria.call(this);if(categorias.length>antes)await registrarAuditoria('Categoria cadastrada','Categoria',nome)};
  const originalRemoveCategoria=removeCategoria;
  removeCategoria=async function(cat){if(!exigirAdmin('excluir categorias'))return;const existia=categorias.includes(cat);await originalRemoveCategoria.call(this,cat);if(existia&&!categorias.includes(cat))await registrarAuditoria('Categoria excluída','Categoria',cat)};
}

let aplicativoInicializado=false;
function inicializarAplicativo(){
  if(aplicativoInicializado){aplicarPermissoesUsuario();switchTab('eventos');return;}
  aplicativoInicializado=true;
  configurarDatas();
  switchTab('eventos');
  ['fData','fDataFim','fDataPagamento','fVencimentoSaldo','dData','dDataPagamento'].forEach(sincronizarDataVisivel);
  configurarMascaras();
  initEnderecoMasks();
  initLocacaoCalculations();

  const dataEventoEl=document.getElementById('fData');
  if(dataEventoEl){
    dataEventoEl.addEventListener('change',()=>{
      const vencimento=document.getElementById('fVencimentoSaldo');
      if(vencimento && !vencimento.value){
        vencimento.value=dataUtilAnterior(dataEventoEl.value);
      }
    });
  }

  atualizarValoresContrato();
  executarAutotestes();

  Promise.resolve(loadAll()).then(()=>{
    if(typeof iniciarBackupAutomatico==='function')iniciarBackupAutomatico();
    if(typeof iniciarCicloCelular==='function')iniciarCicloCelular();
  }).catch(err=>{
    console.error('Erro ao carregar dados:',err);
  });
}

function executarAutotestes(){
  const casos=[
    ['12345789','12345-789'],
    ['12345-789','12345-789'],
    ['123456789999','12345-678'],
    ['12a34b5678','12345-678'],
    ['12345','12345']
  ];

  const cepOk=casos.every(([entrada,esperado])=>formatarCEPValor(entrada)===esperado);
  const dataOk=
    typeof validarCampoData==='function' &&
    document.getElementById('fData') &&
    document.getElementById('fDataPagamento');

  document.documentElement.dataset.autoteste=
    cepOk && dataOk ? 'ok' : 'falhou';

  if(!cepOk || !dataOk){
    console.error('Falha nos autotestes internos.',{cepOk,dataOk});
  }
}

instalarAuditoriaOperacional();
iniciarAutenticacao();
