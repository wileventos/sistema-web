function resumoGerenciamentoBase(){
  const pagamentos=events.reduce((s,e)=>s+(Array.isArray(e.pagamentos)?e.pagamentos.length:0),0);
  return {
    eventos:events.length,
    pagamentos,
    despesas:despesas.length,
    fechamentos:fechamentosCaixa.length,
    funcionarios:funcionariosCadastrados.length,
    categorias:categorias.length,
    usuarios:usuariosSistema.length,
    auditoria:auditoriaSistema.length
  };
}

function snapshotCompletoAdministrativo(){
  return {
    app:'WIL EVENTOS',
    schemaVersion:WIL_DB_SCHEMA_VERSION,
    criadoEm:new Date().toISOString(),
    events:clonarDados(events),
    despesas:clonarDados(despesas),
    categorias:clonarDados(categorias),
    funcionariosCadastrados:clonarDados(funcionariosCadastrados),
    fechamentosCaixa:clonarDados(fechamentosCaixa),
    usuariosSistema:clonarDados(usuariosSistema),
    auditoriaSistema:clonarDados(auditoriaSistema),
    databaseMeta:typeof databaseMeta!=='undefined'?clonarDados(databaseMeta):{}
  };
}

async function criarEValidarBackupAdministrativo(motivo){
  // V12: o backup preventivo é gravado em pasta interna separada e validado
  // pelo processo principal antes que qualquer dado operacional seja alterado.
  try{
    if(!window.wilEventosDesktop?.createSafetyBackup){
      throw new Error('Módulo de backup preventivo indisponível.');
    }
    const resultado=await window.wilEventosDesktop.createSafetyBackup({reason:motivo});
    if(!resultado?.ok||!resultado?.createdAt||!resultado?.hash||!resultado?.path){
      throw new Error('O backup preventivo não retornou uma validação completa.');
    }
    if(typeof registrarAuditoria==='function'){
      await registrarAuditoria('Backup preventivo criado e validado','Segurança',`${motivo}. Integridade SHA-256 confirmada.`);
    }
    return {...resultado,criadoEm:resultado.createdAt};
  }catch(err){
    try{
      if(typeof registrarAuditoria==='function'){
        await registrarAuditoria('Falha no backup preventivo','Segurança',`${motivo}. Operação destrutiva cancelada antes de alterar dados.`);
      }
    }catch(_){ }
    throw err;
  }
}

async function confirmarSenhaMasterAdministrativa(){
  if(!usuarioEhMaster()){
    alert('Somente o Administrador Master pode executar esta operação.');
    return false;
  }
  const senha=await solicitarSenhaMasterModal(
    'Confirmação do Administrador Master',
    'Informe a senha atual do Administrador Master para autorizar esta operação crítica.',
    senhaDigitada=>verificarSenhaUsuario(usuarioAtual,senhaDigitada)
  );
  return senha!==null;
}

function atualizarResumoGerenciamentoBase(){
  const r=resumoGerenciamentoBase();
  const box=document.getElementById('baseManagementCounts');
  if(box)box.innerHTML=[
    ['Eventos',r.eventos],['Pagamentos',r.pagamentos],['Despesas',r.despesas],['Fechamentos',r.fechamentos],
    ['Funcionários',r.funcionarios],['Categorias',r.categorias],['Usuários',r.usuarios],['Auditoria',r.auditoria]
  ].map(([n,v])=>`<div><span>${n}</span><strong>${v}</strong></div>`).join('');
}

function abrirGerenciamentoBase(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode gerenciar a base.');return}
  atualizarResumoGerenciamentoBase();
  document.getElementById('overlayGerenciamentoBase')?.classList.add('open');
}
function fecharGerenciamentoBase(){document.getElementById('overlayGerenciamentoBase')?.classList.remove('open')}

async function persistirDadosOperacionaisCompletos(){
  await persistEventos();
  await persistDespesas();
  await persistCategorias();
  await persistFuncionariosCadastrados();
  await persistFechamentosCaixa();
}

function atualizarAplicacaoAposLimpeza(){
  populateCategoriaDatalist();
  renderCategoriaChips();
  renderFuncionarioChips();
  renderEventos();
  renderDespesas();
  renderCalendario();
  renderFinanceiroProfissional();
  if(typeof renderCentroRelatorios==='function')renderCentroRelatorios();
  atualizarPainelBancoDados();
  atualizarResumoGerenciamentoBase();
}

function oferecerImportacaoBackup(){
  if(confirm('Base limpa com sucesso.\n\nDeseja importar um backup agora?')){
    document.getElementById('importFile')?.click();
  }
}

async function executarNovoCicloSeguro(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode iniciar um novo ciclo.');return}
  const r=resumoGerenciamentoBase();
  const texto=prompt(
    `NOVO CICLO\n\nSerão removidos:\n• ${r.eventos} evento(s) e seus pagamentos\n• ${r.despesas} despesa(s)\n• ${r.fechamentos} fechamento(s)\n\nSerão preservados usuários, funcionários, categorias, auditoria e Recovery.\n\nDigite NOVO CICLO para continuar:`
  );
  if(texto!=='NOVO CICLO'){alert('Operação cancelada.');return}
  if(!await confirmarSenhaMasterAdministrativa())return;

  try{
    const backup=await criarEValidarBackupAdministrativo('Antes do Novo Ciclo');
    events=[];despesas=[];fechamentosCaixa=[];
    await persistEventos();await persistDespesas();await persistFechamentosCaixa();
    await registrarAuditoria('Novo Ciclo executado','Banco de Dados',`${r.eventos} evento(s), ${r.despesas} despesa(s) e ${r.fechamentos} fechamento(s) removidos. Backup: ${backup.criadoEm}`);
    atualizarAplicacaoAposLimpeza();
    fecharGerenciamentoBase();
    oferecerImportacaoBackup();
  }catch(err){
    console.error(err);
    alert(`O Novo Ciclo foi cancelado. Nenhum dado foi apagado.\n\n${err.message||err}`);
  }
}

async function executarLimpezaFinanceiraSegura(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode limpar os dados financeiros.');return}
  const r=resumoGerenciamentoBase();
  const texto=prompt(
    `LIMPAR FINANCEIRO\n\nSerão removidos:\n• ${r.pagamentos} pagamento(s) dos eventos\n• ${r.despesas} despesa(s)\n• ${r.fechamentos} fechamento(s)\n\nOs ${r.eventos} evento(s), contratos, calendário, usuários, funcionários e categorias serão mantidos.\n\nDigite LIMPAR FINANCEIRO para continuar:`
  );
  if(texto!=='LIMPAR FINANCEIRO'){alert('Operação cancelada.');return}
  if(!await confirmarSenhaMasterAdministrativa())return;

  try{
    const backup=await criarEValidarBackupAdministrativo('Antes da Limpeza Financeira');
    events.forEach(ev=>{
      ev.pagamentos=[];
      ev.valorPago=0;
      ev.dataUltimoPagamento='';
      ev.formaPagamento='';
      registrarHistorico(ev,'Dados financeiros do evento zerados pelo Administrador Master.');
    });
    despesas=[];fechamentosCaixa=[];
    await persistEventos();await persistDespesas();await persistFechamentosCaixa();
    await registrarAuditoria('Dados financeiros zerados','Banco de Dados',`${r.pagamentos} pagamento(s), ${r.despesas} despesa(s) e ${r.fechamentos} fechamento(s) removidos. Eventos preservados. Backup: ${backup.criadoEm}`);
    atualizarAplicacaoAposLimpeza();
    fecharGerenciamentoBase();
    oferecerImportacaoBackup();
  }catch(err){
    console.error(err);
    alert(`A limpeza financeira foi cancelada. Nenhum dado foi apagado.\n\n${err.message||err}`);
  }
}

async function executarRestauracaoFabricaSegura(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode restaurar o padrão de fábrica.');return}
  const r=resumoGerenciamentoBase();
  const texto=prompt(
    `RESTAURAR PADRÃO DE FÁBRICA\n\nSerão removidos todos os dados operacionais, funcionários, categorias, usuários comuns e auditoria anterior.\n\nSerá preservado apenas o Administrador Master, o Recovery, a versão do banco e os arquivos do aplicativo.\n\nDigite RESTAURAR PADRÃO para continuar:`
  );
  if(texto!=='RESTAURAR PADRÃO'){alert('Operação cancelada.');return}
  if(!await confirmarSenhaMasterAdministrativa())return;

  try{
    const backup=await criarEValidarBackupAdministrativo('Antes da Restauração de Fábrica');
    const master=clonarDados(usuarioAtual);
    events=[];despesas=[];categorias=[];funcionariosCadastrados=[];fechamentosCaixa=[];
    usuariosSistema=[master];
    auditoriaSistema=[];
    await persistirDadosOperacionaisCompletos();
    await persistUsuariosSistema();
    await persistAuditoriaSistema();
    usuarioAtual=usuariosSistema[0];
    await registrarAuditoria('Padrão de fábrica restaurado','Banco de Dados',`${r.eventos} evento(s), ${r.despesas} despesa(s), ${r.usuarios-1} usuário(s) comum(ns), ${r.funcionarios} funcionário(s) e ${r.categorias} categoria(s) removidos. Backup: ${backup.criadoEm}`);
    aplicarPermissoesUsuario();
    atualizarAplicacaoAposLimpeza();
    fecharGerenciamentoBase();
    oferecerImportacaoBackup();
  }catch(err){
    console.error(err);
    alert(`A restauração de fábrica foi cancelada. Nenhum dado foi apagado.\n\n${err.message||err}`);
  }
}
