let adminSectionAtual='usuarios';
let adminUsuarioEdicaoInline='';
let adminRenderSequence=0;

function abrirSecaoAdministracao(secao='usuarios'){
  if(!exigirAdmin('acessar a Administração'))return;
  adminSectionAtual=secao;
  document.querySelectorAll('.admin-nav-item').forEach(b=>b.classList.toggle('active',b.dataset.adminSection===secao));
  const nome=document.getElementById('adminSidebarUsuario');
  if(nome)nome.textContent=`${usuarioAtual?.nome||''} · ${usuarioEhMaster()?'Master':'Administrador'}`;
  renderAdminWorkspace();
}

function renderAdminWorkspace(){
  const box=document.getElementById('adminWorkspace');
  if(!box)return;
  const renderSequence=++adminRenderSequence;
  const renders={
    usuarios:renderAdminUsuariosInline,
    auditoria:renderAdminAuditoriaInline,
    permissoes:renderAdminPermissoesInline,
    backups:renderAdminBackupsInline,
    banco:renderAdminBancoInline,
    recovery:renderAdminRecoveryInline,
    agenda:typeof renderAdminAgendaInline==='function'?renderAdminAgendaInline:renderAdminSobreInline,
    celular:typeof renderAdminCelularInline==='function'?renderAdminCelularInline:renderAdminSobreInline,
    sobre:renderAdminSobreInline
  };
  box.innerHTML=(renders[adminSectionAtual]||renders.usuarios)();
  if(adminSectionAtual==='auditoria')popularFiltrosAuditoriaInline();
  if(adminSectionAtual==='recovery')setTimeout(()=>carregarEstadoRecoveryAdmin(),0);
  if(adminSectionAtual==='agenda'&&typeof atualizarPainelAgendaOnline==='function')setTimeout(()=>atualizarPainelAgendaOnline(),0);
  if(adminSectionAtual==='celular'&&typeof atualizarPainelCelular==='function')setTimeout(()=>atualizarPainelCelular(),0);
}

function adminCabecalho(titulo,descricao,acoes=''){
  return `<div class="admin-page-head"><div><h2>${titulo}</h2><p>${descricao}</p></div><div class="admin-actions-row">${acoes}</div></div>`;
}

function renderAdminUsuariosInline(){
  const rows=usuariosSistema.slice().sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')).map(u=>`
    <tr><td><strong>${escHtml(u.nome)}</strong></td><td>${escHtml(u.login)}</td><td>${u.perfil==='master'?'Administrador Master':u.perfil==='administrador'?'Administrador':'Operador'}</td>
    <td><span class="badge ${u.ativo?'badge-pago':'badge-pendente'}">${u.ativo?'Ativo':'Inativo'}</span></td>
    <td>${u.ultimoAcesso?new Date(u.ultimoAcesso).toLocaleString('pt-BR'):'Nunca'}</td>
    <td><div class="admin-actions-row"><button class="icon-btn" onclick="editarAdminUsuarioInline('${u.id}')">Editar</button>
    ${u.perfil!=='master'?`<button class="icon-btn" onclick="alternarAdminUsuarioInline('${u.id}')">${u.ativo?'Desativar':'Ativar'}</button>`:''}
    ${u.perfil!=='master'&&u.id!==usuarioAtual?.id?`<button class="icon-btn danger-text" onclick="excluirAdminUsuarioInline('${u.id}')">Excluir</button>`:''}</div></td></tr>`).join('');
  return `${adminCabecalho('Usuários','Cadastre, edite e controle o acesso ao sistema.')}
  <div class="admin-inline-card">
    <form class="admin-inline-form" onsubmit="salvarAdminUsuarioInline(event)">
      <label>Nome completo<input id="adminInlineNome" required></label>
      <label>Usuário<input id="adminInlineLogin" required autocomplete="off"></label>
      <label>Perfil<select id="adminInlinePerfil"><option value="operador">Operador</option><option value="administrador">Administrador</option></select></label>
      <label>Senha<input id="adminInlineSenha" type="password" minlength="6" placeholder="Mínimo 6 caracteres"></label>
      <div class="admin-actions-row"><button class="btn btn-primary" type="submit">Salvar</button><button class="btn btn-ghost" type="button" onclick="limparAdminUsuarioInline()">Limpar</button></div>
    </form>
  </div>
  <div class="admin-inline-card admin-table-scroll"><table class="admin-users-table"><thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Status</th><th>Último acesso</th><th>Ações</th></tr></thead><tbody>${rows||'<tr><td colspan="6">Nenhum usuário cadastrado.</td></tr>'}</tbody></table></div>`;
}

function limparAdminUsuarioInline(){
  adminUsuarioEdicaoInline='';
  ['adminInlineNome','adminInlineLogin','adminInlineSenha'].forEach(id=>{const e=document.getElementById(id);if(e)e.value=''});
  const p=document.getElementById('adminInlinePerfil');if(p)p.value='operador';
}

function editarAdminUsuarioInline(id){
  const u=usuariosSistema.find(x=>x.id===id);if(!u)return;
  // Achado 1: só o próprio Administrador Master edita o cadastro Master.
  if(u.perfil==='master'&&!usuarioEhMaster()){alert('Somente o Administrador Master pode editar o cadastro Master.');return;}
  if(!usuarioEhAdmin()){alert('Somente administradores podem editar usuários.');return;}
  adminUsuarioEdicaoInline=id;
  document.getElementById('adminInlineNome').value=u.nome;
  document.getElementById('adminInlineLogin').value=u.login;
  const perfil=document.getElementById('adminInlinePerfil');
  if(u.perfil==='master'){
    if(!perfil.querySelector('option[value="master"]'))perfil.insertAdjacentHTML('beforeend','<option value="master">Administrador Master</option>');
  }
  perfil.value=u.perfil;
  document.getElementById('adminInlineSenha').value='';
}

async function salvarAdminUsuarioInline(event){
  event.preventDefault();
  const nome=document.getElementById('adminInlineNome').value.trim();
  const login=document.getElementById('adminInlineLogin').value.trim().toLowerCase();
  const perfil=document.getElementById('adminInlinePerfil').value;
  const senha=document.getElementById('adminInlineSenha').value;
  const existente=usuariosSistema.find(u=>u.id===adminUsuarioEdicaoInline);
  if(nome.length<3||login.length<3){alert('Informe nome e usuário válidos.');return}
  if(usuariosSistema.some(u=>u.id!==adminUsuarioEdicaoInline&&u.login.toLowerCase()===login)){alert('Este usuário já existe.');return}
  if(!existente&&senha.length<6){alert('A senha deve possuir pelo menos 6 caracteres.');return}
  if(existente?.perfil==='master'&&perfil!=='master'){alert('O perfil Master não pode ser alterado.');return}
  // Achado 1: administrador comum não altera o Master nem cria outro Master.
  if(!usuarioEhAdmin()){alert('Somente administradores podem salvar usuários.');return}
  if(existente?.perfil==='master'&&!usuarioEhMaster()){alert('Somente o Administrador Master pode editar o cadastro Master.');return}
  if(perfil==='master'&&existente?.perfil!=='master'){alert('Já existe um Administrador Master. Escolha Administrador ou Operador.');return}
  let u=existente;
  if(!u){
    const salt=gerarSalt();
    u={id:gerarId('usr'),nome,login,perfil,ativo:true,salt,senhaHash:await hashSenha(senha,salt),hashAlg:PASSWORD_HASH_ALGORITHM,hashIterations:PASSWORD_HASH_ITERATIONS,criadoEm:new Date().toISOString(),ultimoAcesso:''};
    usuariosSistema.push(u);
    await registrarAuditoria('Usuário criado','Usuário',`${login} — ${perfil}`);
  }else{
    u.nome=nome;u.login=login;u.perfil=perfil;
    if(senha){
      if(senha.length<6){alert('A senha deve possuir pelo menos 6 caracteres.');return}
      u.salt=gerarSalt();u.senhaHash=await hashSenha(senha,u.salt);u.hashAlg=PASSWORD_HASH_ALGORITHM;u.hashIterations=PASSWORD_HASH_ITERATIONS;
    }
    await registrarAuditoria('Usuário editado','Usuário',login);
  }
  await persistUsuariosSistema();
  if(u.id===usuarioAtual?.id)usuarioAtual=u;
  aplicarPermissoesUsuario();
  adminUsuarioEdicaoInline='';
  renderAdminWorkspace();
}

async function alternarAdminUsuarioInline(id){
  const u=usuariosSistema.find(x=>x.id===id);if(!u||u.perfil==='master'||u.id===usuarioAtual?.id)return;
  u.ativo=!u.ativo;
  await persistUsuariosSistema();
  await registrarAuditoria(u.ativo?'Usuário ativado':'Usuário desativado','Usuário',u.login);
  renderAdminWorkspace();
}

async function excluirAdminUsuarioInline(id){
  if(!usuarioEhMaster()){alert('Somente o Master pode excluir usuários.');return}
  const u=usuariosSistema.find(x=>x.id===id);if(!u||u.perfil==='master'||u.id===usuarioAtual?.id)return;
  if(!confirm(`Excluir o usuário ${u.nome}?`))return;
  usuariosSistema=usuariosSistema.filter(x=>x.id!==id);
  await persistUsuariosSistema();
  await registrarAuditoria('Usuário excluído','Usuário',u.login);
  renderAdminWorkspace();
}

function renderAdminAuditoriaInline(){
  return `${adminCabecalho('Auditoria','Consulte e exporte as operações realizadas.',
    '<button class="btn btn-ghost" onclick="exportarAuditoriaExcel()">Excel</button><button class="btn btn-ghost" onclick="exportarAuditoriaPdf()">PDF</button><button class="btn btn-ghost" onclick="exportarAuditoria()">JSON</button>')}
  <div class="admin-filter-grid">
    <input id="adminAuditBusca" placeholder="Pesquisar..." oninput="renderTabelaAuditoriaInline()">
    <select id="adminAuditAcao" onchange="renderTabelaAuditoriaInline()"><option value="">Todas as ações</option></select>
    <select id="adminAuditUsuario" onchange="renderTabelaAuditoriaInline()"><option value="">Todos os usuários</option></select>
    <input id="adminAuditInicio" type="date" onchange="renderTabelaAuditoriaInline()">
    <input id="adminAuditFim" type="date" onchange="renderTabelaAuditoriaInline()">
    <button class="btn btn-ghost" onclick="limparAuditoriaInline()">Limpar</button>
  </div>
  <div class="admin-inline-card admin-table-scroll"><table class="admin-audit-table"><thead><tr><th>Data/Hora</th><th>Usuário</th><th>Ação</th><th>Registro</th><th>Detalhes</th></tr></thead><tbody id="adminAuditBody"></tbody></table></div>`;
}

function popularFiltrosAuditoriaInline(){
  const acao=document.getElementById('adminAuditAcao'),usuario=document.getElementById('adminAuditUsuario');
  if(acao)acao.innerHTML='<option value="">Todas as ações</option>'+[...new Set(auditoriaSistema.map(a=>a.acao).filter(Boolean))].sort().map(a=>`<option>${escHtml(a)}</option>`).join('');
  if(usuario)usuario.innerHTML='<option value="">Todos os usuários</option>'+[...new Set(auditoriaSistema.map(a=>a.usuarioLogin).filter(Boolean))].sort().map(a=>`<option>${escHtml(a)}</option>`).join('');
  renderTabelaAuditoriaInline();
}

function auditoriaInlineFiltrada(){
  const busca=(document.getElementById('adminAuditBusca')?.value||'').toLowerCase();
  const acao=document.getElementById('adminAuditAcao')?.value||'',usuario=document.getElementById('adminAuditUsuario')?.value||'';
  const ini=document.getElementById('adminAuditInicio')?.value||'',fim=document.getElementById('adminAuditFim')?.value||'';
  return auditoriaSistema.slice().reverse().filter(a=>{
    const data=String(a.data||'').slice(0,10);
    return (!acao||a.acao===acao)&&(!usuario||a.usuarioLogin===usuario)&&(!ini||data>=ini)&&(!fim||data<=fim)&&
      (!busca||[a.usuarioNome,a.usuarioLogin,a.acao,a.registro,a.detalhes].some(v=>String(v||'').toLowerCase().includes(busca)));
  });
}

function renderTabelaAuditoriaInline(){
  const body=document.getElementById('adminAuditBody');if(!body)return;
  const lista=auditoriaInlineFiltrada().slice(0,2000);
  body.innerHTML=lista.length?lista.map(a=>`<tr><td>${new Date(a.data).toLocaleString('pt-BR')}</td><td><strong>${escHtml(a.usuarioNome||'Sistema')}</strong><br><small>${escHtml(a.usuarioLogin||'')}</small></td><td>${escHtml(a.acao||'-')}</td><td>${escHtml(a.registro||'-')}</td><td>${escHtml(a.detalhes||'-')}</td></tr>`).join(''):'<tr><td colspan="5">Nenhum registro encontrado.</td></tr>';
}
function limparAuditoriaInline(){['adminAuditBusca','adminAuditAcao','adminAuditUsuario','adminAuditInicio','adminAuditFim'].forEach(id=>{const e=document.getElementById(id);if(e)e.value=''});renderTabelaAuditoriaInline()}

function renderAdminPermissoesInline(){
  return `${adminCabecalho('Permissões','Regras atuais de acesso por perfil.')}
  <div class="admin-module-grid">
    <div class="admin-module-card"><h3>👑 Administrador Master</h3><p>Acesso integral, incluindo recuperação de acesso, usuários e manutenção.</p><ul><li>Gerenciar todos os usuários</li><li>Excluir e restaurar dados</li><li>Consultar auditoria</li><li>Gerenciar segurança e manutenção</li></ul></div>
    <div class="admin-module-card"><h3>🛡 Administrador</h3><p>Acesso administrativo, sem alterar o Master.</p><ul><li>Gerenciar operadores</li><li>Backups e auditoria</li><li>Operações administrativas permitidas</li></ul></div>
    <div class="admin-module-card"><h3>👤 Operador</h3><p>Rotinas diárias, sem comandos críticos.</p><ul><li>Eventos e despesas</li><li>Pagamentos</li><li>Contratos e recibos</li><li>Consultas financeiras</li></ul></div>
  </div>`;
}

function renderAdminBackupsInline(){
  setTimeout(()=>{if(typeof atualizarBackupAutomaticoUI==='function')atualizarBackupAutomaticoUI();atualizarNuvemUI();},0);
  return `${adminCabecalho('Backups','Central de proteção, exportação e restauração dos dados.')}
  <div class="admin-inline-card admin-auto-backup-card">
    <div class="admin-auto-backup-head">
      <div><h3>Backup automático interno</h3><p>Protege os dados automaticamente a cada 24 horas. Guarda os 30 últimos backups diários e 12 mensais. Se o aplicativo ficar fechado por mais de 24 horas, um novo backup será feito na próxima abertura.</p></div>
      <button id="btnBackupAutomaticoAgora" class="btn btn-primary" onclick="fazerBackupAutomaticoAgora()">Fazer backup agora</button>
    </div>
    <div id="adminBackupAutomaticoStatus" class="admin-status-box">Verificando backup automático...</div>
  </div>
  <div class="admin-inline-card" id="adminRestaurarCard">
    <div class="admin-auto-backup-head">
      <div><h3>Restaurar um backup</h3><p>Volta todos os dados para um backup diário, mensal, preventivo ou para a cópia feita antes de uma atualização. Antes de restaurar, o sistema guarda os dados atuais.</p></div>
      <button class="btn btn-ghost" onclick="carregarListaRestauracao()">Ver backups</button>
    </div>
    <div id="adminRestaurarLista" class="admin-status-box" style="display:none"></div>
  </div>
  <div class="admin-inline-card" id="adminNuvemCard">
    <div class="admin-auto-backup-head">
      <div><h3>Backup na nuvem (criptografado)</h3><p>Todo dia, uma cópia cifrada dos dados vai para o repositório privado wileventos/backups. Só abre com a frase-chave da empresa, que não fica guardada em lugar nenhum.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" id="btnNuvemPrincipal" onclick="acaoNuvemPrincipal()">Ativar</button><button class="btn btn-ghost" onclick="abrirRestaurarNuvem()">Restaurar da nuvem</button></div>
    </div>
    <div id="adminNuvemStatus" class="admin-status-box">Verificando...</div>
  </div>
  <div class="admin-inline-card" id="adminAtualizacaoCard">
    <div class="admin-auto-backup-head">
      <div><h3>Atualização do sistema</h3><p>Procura uma versão nova no repositório privado do WIL EVENTOS. Antes de trocar, o sistema faz backup e guarda a versão atual para voltar atrás.</p></div>
      <button class="btn btn-ghost" onclick="verificarAtualizacaoSistema()">Procurar atualização</button>
    </div>
    <div id="adminAtualizacaoStatus" class="admin-status-box" style="display:none"></div>
  </div>
  <div class="admin-module-grid">
    <div class="admin-module-card"><h3>Exportar backup manual</h3><p>Cria uma cópia completa dos dados atuais para guardar fora da área interna do aplicativo.</p><button class="btn btn-primary" onclick="exportBackup()">Exportar backup</button></div>
    <div class="admin-module-card"><h3>Importar backup</h3><p>Restaura os dados a partir de um arquivo de backup exportado anteriormente.</p><button class="btn btn-ghost" onclick="document.getElementById('importFile').click()">Selecionar arquivo</button></div>
    <div class="admin-module-card"><h3>Local dos dados</h3><p>Abre a pasta interna onde o WIL EVENTOS mantém os dados operacionais neste computador.</p><button class="btn btn-ghost" onclick="abrirPastaDadosAdmin()">Abrir pasta de dados</button></div>
  </div>`;
}

function renderAdminBancoInline(){
  return `${adminCabecalho('Manutenção','Integridade dos dados e operações críticas.')}
  <div class="admin-module-grid">
    <div class="admin-module-card"><h3>Diagnóstico</h3><p>Analisa os registros e identifica inconsistências.</p><button class="btn btn-ghost" onclick="executarDiagnostico()">Executar</button></div>
    <div class="admin-module-card admin-danger-zone"><h3>Novo Ciclo</h3><p>Remove eventos, pagamentos, despesas e fechamentos, preservando cadastros.</p><button class="btn btn-ghost" onclick="prepararOperacaoBancoInline('novo')">Executar Novo Ciclo</button></div>
    <div class="admin-module-card admin-danger-zone"><h3>Limpar Financeiro</h3><p>Zera pagamentos, despesas e fechamentos, mantendo os eventos.</p><button class="btn btn-ghost" onclick="prepararOperacaoBancoInline('financeiro')">Limpar Financeiro</button></div>
    <div class="admin-module-card admin-danger-zone"><h3>Padrão de Fábrica</h3><p>Preserva somente o Master, a recuperação de acesso e a estrutura do sistema.</p><button class="btn btn-danger" onclick="prepararOperacaoBancoInline('fabrica')">Restaurar Padrão</button></div>
  </div>
  <div id="adminBancoOperacaoInline"></div>`;
}

function prepararOperacaoBancoInline(tipo){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode executar esta operação.');return}
  const box=document.getElementById('adminBancoOperacaoInline');if(!box)return;
  const r=typeof resumoGerenciamentoBase==='function'?resumoGerenciamentoBase():{};
  const cfg={
    novo:{
      titulo:'Novo Ciclo',
      frase:'NOVO CICLO',
      texto:`Serão removidos ${r.eventos||events.length} evento(s), ${(r.pagamentos||0)} pagamento(s), ${r.despesas||despesas.length} despesa(s) e ${r.fechamentos||fechamentosCaixa.length} fechamento(s). Usuários, funcionários, categorias, auditoria e recuperação de acesso serão preservados.`
    },
    financeiro:{
      titulo:'Limpar Financeiro',
      frase:'LIMPAR FINANCEIRO',
      texto:`Serão removidos ${(r.pagamentos||0)} pagamento(s), ${r.despesas||despesas.length} despesa(s) e ${r.fechamentos||fechamentosCaixa.length} fechamento(s). Os eventos, contratos, calendário, usuários, funcionários e categorias serão preservados.`
    },
    fabrica:{
      titulo:'Restaurar Padrão de Fábrica',
      frase:'RESTAURAR PADRÃO',
      texto:`Todos os dados operacionais, funcionários, categorias, usuários comuns e auditoria anterior serão removidos. O Administrador Master, a recuperação de acesso e a estrutura do aplicativo serão preservados.`
    }
  }[tipo];
  if(!cfg)return;
  box.innerHTML=`<div class="admin-inline-card admin-db-operation-panel">
    <div class="admin-db-operation-head"><div><h3>${cfg.titulo}</h3><p>${cfg.texto}</p></div><button class="icon-btn" onclick="cancelarOperacaoBancoInline()" aria-label="Cancelar">×</button></div>
    <div class="admin-db-warning">Um backup preventivo de segurança será criado e validado <strong>antes</strong> de qualquer exclusão. Se o backup falhar, nada será apagado.</div>
    <div class="admin-db-confirm-grid">
      <label>Digite <strong>${cfg.frase}</strong><input id="adminDbConfirmacao" autocomplete="off" placeholder="${cfg.frase}"></label>
      <label>Senha do Administrador Master<input id="adminDbSenha" type="password" autocomplete="current-password" placeholder="Sua senha Master"></label>
    </div>
    <div id="adminDbOperacaoStatus" class="admin-status-box"></div>
    <div class="admin-actions-row">
      <button class="btn ${tipo==='fabrica'?'btn-danger':'btn-primary'}" onclick="executarOperacaoBancoInline('${tipo}')">Confirmar operação</button>
      <button class="btn btn-ghost" onclick="cancelarOperacaoBancoInline()">Cancelar</button>
    </div>
  </div>`;
  setTimeout(()=>document.getElementById('adminDbConfirmacao')?.focus(),0);
}

function cancelarOperacaoBancoInline(){
  const box=document.getElementById('adminBancoOperacaoInline');if(box)box.innerHTML='';
}

async function executarOperacaoBancoInline(tipo){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode executar esta operação.');return}
  const frases={novo:'NOVO CICLO',financeiro:'LIMPAR FINANCEIRO',fabrica:'RESTAURAR PADRÃO'};
  const frase=frases[tipo];
  const confirmacao=(document.getElementById('adminDbConfirmacao')?.value||'').trim();
  const senha=document.getElementById('adminDbSenha')?.value||'';
  const status=document.getElementById('adminDbOperacaoStatus');
  if(confirmacao!==frase){
    if(status)status.innerHTML='<strong>Confirmação incorreta.</strong> Digite exatamente o texto solicitado.';
    return;
  }
  if(!senha){
    if(status)status.innerHTML='<strong>Informe a senha do Administrador Master.</strong>';
    return;
  }
  const senhaOk=await verificarSenhaUsuario(usuarioAtual,senha);
  if(!senhaOk){
    if(status)status.innerHTML='<strong>Senha Master incorreta.</strong> Nenhum dado foi alterado.';
    return;
  }
  const r=resumoGerenciamentoBase();
  if(status)status.innerHTML='<strong>Criando e validando backup de segurança...</strong>';
  try{
    const motivos={novo:'Antes do Novo Ciclo',financeiro:'Antes da Limpeza Financeira',fabrica:'Antes da Restauração de Fábrica'};
    const backup=await criarEValidarBackupAdministrativo(motivos[tipo]);

    if(tipo==='novo'){
      events=[];despesas=[];fechamentosCaixa=[];
      await persistEventos();await persistDespesas();await persistFechamentosCaixa();
      await registrarAuditoria('Novo Ciclo executado','Banco de Dados',`${r.eventos} evento(s), ${r.despesas} despesa(s) e ${r.fechamentos} fechamento(s) removidos. Backup: ${backup.criadoEm}`);
    }else if(tipo==='financeiro'){
      events.forEach(ev=>{
        ev.pagamentos=[];ev.valorPago=0;ev.dataUltimoPagamento='';ev.formaPagamento='';
        if(typeof registrarHistorico==='function')registrarHistorico(ev,'Dados financeiros do evento zerados pelo Administrador Master.');
      });
      despesas=[];fechamentosCaixa=[];
      await persistEventos();await persistDespesas();await persistFechamentosCaixa();
      await registrarAuditoria('Dados financeiros zerados','Banco de Dados',`${r.pagamentos} pagamento(s), ${r.despesas} despesa(s) e ${r.fechamentos} fechamento(s) removidos. Eventos preservados. Backup: ${backup.criadoEm}`);
    }else if(tipo==='fabrica'){
      const master=clonarDados(usuarioAtual);
      events=[];despesas=[];categorias=[];funcionariosCadastrados=[];fechamentosCaixa=[];
      usuariosSistema=[master];auditoriaSistema=[];
      await persistirDadosOperacionaisCompletos();
      await persistUsuariosSistema();
      await persistAuditoriaSistema();
      usuarioAtual=usuariosSistema[0];
      await registrarAuditoria('Padrão de fábrica restaurado','Banco de Dados',`${r.eventos} evento(s), ${r.despesas} despesa(s), ${Math.max(0,r.usuarios-1)} usuário(s) comum(ns), ${r.funcionarios} funcionário(s) e ${r.categorias} categoria(s) removidos. Backup: ${backup.criadoEm}`);
      aplicarPermissoesUsuario();
    }

    if(typeof atualizarAplicacaoAposLimpeza==='function')atualizarAplicacaoAposLimpeza();
    adminSectionAtual='banco';
    renderAdminWorkspace();
    setTimeout(()=>{
      const box=document.getElementById('adminBancoOperacaoInline');
      if(box)box.innerHTML='<div class="admin-inline-card admin-db-success"><strong>Operação concluída com sucesso.</strong><br>O backup de segurança foi criado antes da limpeza. Use a área Backups para restaurar dados quando necessário.</div>';
    },0);
  }catch(err){
    console.error(err);
    if(status)status.innerHTML=`<strong>Operação cancelada.</strong> Nenhum dado foi apagado.<br>${escHtml(err?.message||String(err))}`;
  }
}

function renderAdminRecoveryInline(){
  if(!usuarioEhMaster()){
    return `${adminCabecalho('Recuperação de acesso','Recuperação segura da conta do Administrador Master.')}
    <div class="admin-inline-card"><p><strong>Somente o Administrador Master pode configurar a recuperação de senha.</strong></p></div>`;
  }
  return `${adminCabecalho('Recuperação de acesso','Cadastre um código secreto para redefinir a senha do Administrador Master caso ela seja esquecida.')}
  <div class="admin-inline-card">
    <div id="recoveryAdminState" class="admin-status-box">Verificando configuração...</div>
    <form class="admin-inline-form" onsubmit="salvarCodigoRecuperacao(event)" style="margin-top:14px">
      <label>Senha atual do Master<input id="recoveryMasterPassword" type="password" autocomplete="current-password" required></label>
      <label>Novo código de recuperação<input id="recoveryNewCode" type="password" minlength="12" maxlength="80" autocomplete="off" placeholder="Mínimo 12 letras/números" required></label>
      <label>Confirmar código<input id="recoveryConfirmCode" type="password" minlength="12" maxlength="80" autocomplete="off" required></label>
      <div class="admin-actions-row"><button class="btn btn-primary" type="submit">Salvar código de recuperação</button></div>
    </form>
    <p class="gestao-sub" style="margin-top:14px"><strong>Importante:</strong> anote esse código e guarde-o fora do computador. Depois de salvo, o sistema não mostra o código novamente e não cria arquivo com ele.</p>
  </div>`;
}

async function carregarEstadoRecoveryAdmin(){
  const box=document.getElementById('recoveryAdminState');
  if(!box||!usuarioEhMaster())return;
  try{
    const info=await window.wilRecovery.configStatus();
    box.className='admin-status-box '+(info.configured?'ok':'warn');
    box.innerHTML=info.configured
      ? '<strong>✓ Recuperação de acesso configurada.</strong> Seu código de recuperação está ativo. Para substituí-lo, preencha o formulário abaixo.'
      : '<strong>Recuperação de acesso não configurada.</strong> Cadastre um código de recuperação para poder redefinir sua senha caso seja esquecida.';
  }catch(error){
    box.className='admin-status-box error';
    box.textContent=error.message||String(error);
  }
}

async function salvarCodigoRecuperacao(event){
  event.preventDefault();
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode alterar o código de recuperação.');return}
  const currentPassword=document.getElementById('recoveryMasterPassword').value;
  const newCode=document.getElementById('recoveryNewCode').value;
  const confirmCode=document.getElementById('recoveryConfirmCode').value;
  if(newCode!==confirmCode){alert('Os códigos não coincidem.');return}
  try{
    const result=await window.wilRecovery.setCode({currentPassword,newCode,confirmCode});
    document.getElementById('recoveryMasterPassword').value='';
    document.getElementById('recoveryNewCode').value='';
    document.getElementById('recoveryConfirmCode').value='';
    alert(result.message||'Código de recuperação salvo.');
    carregarEstadoRecoveryAdmin();
  }catch(error){
    alert(error.message||String(error));
  }
}

function renderAdminSobreInline(){
  return `${adminCabecalho('Sobre o sistema','Informações da instalação atual.')}
  <div class="admin-inline-card">
    <p><strong>Aplicativo:</strong> WIL EVENTOS</p>
    <p><strong>Versão:</strong> 1.0</p>
    <p><strong>Banco:</strong> versão ${typeof WIL_DB_SCHEMA_VERSION!=='undefined'?WIL_DB_SCHEMA_VERSION:'4'}</p>
    <p><strong>Armazenamento:</strong> local e protegido no usuário do Windows.</p>
    <p><strong>Usuário:</strong> ${escHtml(usuarioAtual?.nome||'')} — ${usuarioEhMaster()?'Administrador Master':'Administrador'}</p>
  </div>`;
}

const _switchTabAdminAnterior=typeof switchTab==='function'?switchTab:null;
if(_switchTabAdminAnterior){
  switchTab=function(tab){
    _switchTabAdminAnterior(tab);
    if(tab==='gestao')setTimeout(()=>abrirSecaoAdministracao(adminSectionAtual||'usuarios'),0);
  };
}

document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{
  if(document.getElementById('paneGestao')?.style.display!=='none')abrirSecaoAdministracao('usuarios');
},300));


// ===== Restauração de backups pela tela (Fase 1) =====
function formatarTamanhoBackup(b){if(!b)return '';return b>1048576?`${(b/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(b/1024))} KB`;}
async function carregarListaRestauracao(){
  const box=document.getElementById('adminRestaurarLista');if(!box)return;
  if(!usuarioEhAdmin()){alert('Somente administradores podem restaurar backups.');return;}
  if(!window.wilEventosDesktop?.backupListar){box.style.display='block';box.textContent='Recurso indisponível nesta instalação.';return;}
  box.style.display='block';box.textContent='Carregando backups...';
  const lista=await window.wilEventosDesktop.backupListar();
  if(!lista.length){box.textContent='Nenhum backup encontrado ainda. Use "Fazer backup agora".';return;}
  box.innerHTML=`<div style="max-height:340px;overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
    <thead><tr><th style="text-align:left;padding:6px">Data</th><th style="text-align:left;padding:6px">Tipo</th><th style="text-align:left;padding:6px">Motivo</th><th></th></tr></thead>
    <tbody>${lista.map(b=>`<tr style="border-top:1px solid #e3ebe6">
      <td style="padding:6px;white-space:nowrap">${escHtml(new Date(b.createdAt).toLocaleString('pt-BR'))}</td>
      <td style="padding:6px">${escHtml(b.nomeTipo||b.tipo)}</td>
      <td style="padding:6px;color:#5b6b64">${escHtml(b.reason||formatarTamanhoBackup(b.tamanho))}</td>
      <td style="padding:6px;text-align:right"><button class="btn btn-ghost" style="padding:4px 10px" onclick="previaRestauracao('${b.id}')">Ver e restaurar</button></td>
    </tr>`).join('')}</tbody></table></div>`;
}
async function previaRestauracao(id){
  const p=await window.wilEventosDesktop.backupPrevia(id);
  if(!p||p.ok===false){alert(`Não foi possível abrir este backup.\n\n${p?.erro||''}`);return;}
  const quando=new Date(p.createdAt).toLocaleString('pt-BR');
  const texto=`Backup de ${quando} (${p.nomeTipo||p.tipo})\n\nEventos: ${p.eventos}\nDespesas: ${p.despesas}\nUsuários: ${p.usuarios}\nFuncionários: ${p.funcionarios}\nFechamentos: ${p.fechamentos}\n\nOs dados atuais serão substituídos por este backup. Antes disso, o sistema guarda uma cópia dos dados de agora.\n\nRestaurar este backup?`;
  if(!confirm(texto))return;
  if(typeof solicitarSenhaMasterModal==='function'){
    const autorizado=await solicitarSenhaMasterModal('Restaurar backup',`Para restaurar o backup de ${quando}, informe a senha do Administrador Master.`,async senha=>{const m=usuariosSistema.find(u=>u.perfil==='master');return !!m&&await verificarSenhaUsuario(m,senha);});
    if(!autorizado)return;
  }
  const r=await window.wilEventosDesktop.backupRestaurar(id);
  if(!r||r.ok===false){alert(`A restauração não foi feita. Os dados atuais foram mantidos.\n\n${r?.erro||''}`);return;}
  try{await registrarAuditoria('Backup restaurado','Backup',`Backup de ${quando}; cópia anterior guardada.`);}catch(_e){}
  alert(`Backup de ${quando} restaurado. O sistema vai recarregar os dados agora.`);
  location.reload();
}


// ===== Backup na nuvem (Fase 1) =====
function pedirTextoSeguro(titulo,descricao,{duasVezes=false,botao='Confirmar'}={}){
  return new Promise(resolve=>{
    document.getElementById('overlayTextoSeguro')?.remove();
    const o=document.createElement('div');o.id='overlayTextoSeguro';o.className='overlay open';
    o.innerHTML=`<div class="modal" style="max-width:520px"><div class="modal-head"><h2>${escHtml(titulo)}</h2></div>
      <div style="padding:16px 20px;display:grid;gap:10px"><p style="margin:0;color:#41524b;line-height:1.45">${descricao}</p>
      <input id="txtSeguro1" type="password" autocomplete="off" placeholder="Frase-chave">
      ${duasVezes?'<input id="txtSeguro2" type="password" autocomplete="off" placeholder="Repita a frase-chave">':''}
      <div id="txtSeguroErro" class="admin-status-box" style="display:none"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" data-c>Cancelar</button><button class="btn btn-primary" data-ok>${escHtml(botao)}</button></div></div></div>`;
    document.body.appendChild(o);
    const fim=v=>{o.remove();resolve(v)};
    o.querySelector('[data-c]').onclick=()=>fim(null);
    o.querySelector('[data-ok]').onclick=()=>{
      const a=o.querySelector('#txtSeguro1').value,b=duasVezes?o.querySelector('#txtSeguro2').value:a,e=o.querySelector('#txtSeguroErro');
      if(!a.trim()){e.style.display='block';e.textContent='Digite a frase-chave.';return;}
      if(a!==b){e.style.display='block';e.textContent='As duas frases não são iguais.';return;}
      fim(a);
    };
    setTimeout(()=>o.querySelector('#txtSeguro1').focus(),50);
  });
}
async function atualizarNuvemUI(){
  const box=document.getElementById('adminNuvemStatus');if(!box||!window.wilEventosDesktop?.nuvemStatus)return;
  const st=await window.wilEventosDesktop.nuvemStatus();
  const btn=document.getElementById('btnNuvemPrincipal');if(btn)btn.textContent=st.configurado?'Enviar agora':'Ativar';
  if(!st.configurado){box.innerHTML='<strong>Desativado.</strong> Clique em "Ativar" e crie a frase-chave da empresa.';return;}
  box.innerHTML=st.ultimoErro
    ?`<div class="admin-backup-state admin-backup-error"><strong>⚠ O último envio falhou</strong><span>${escHtml(st.ultimoErro)}</span></div>`
    :`<div class="admin-backup-state admin-backup-ok"><div><strong>✓ Ativo</strong><span>Repositório ${escHtml(st.repositorio)}</span></div><div class="admin-backup-meta"><span><b>Último envio</b>${st.ultimoEnvio?escHtml(new Date(st.ultimoEnvio).toLocaleString('pt-BR')):'Ainda não enviado'}</span><span><b>Último mensal</b>${escHtml(st.ultimoMensal||'—')}</span></div></div>`;
}
async function acaoNuvemPrincipal(){
  if(!usuarioEhAdmin()){alert('Somente administradores podem configurar o backup na nuvem.');return;}
  const st=await window.wilEventosDesktop.nuvemStatus();
  if(!st.configurado){
    const frase=await pedirTextoSeguro('Ativar backup na nuvem','Crie a <b>frase-chave da empresa</b>: pelo menos 4 palavras e 20 letras. <b>Anote em papel e guarde.</b> Sem ela, o backup da nuvem não abre. Os dados deste computador continuam abertos mesmo que a frase se perca.',{duasVezes:true,botao:'Ativar'});
    if(!frase)return;
    const r=await window.wilEventosDesktop.nuvemConfigurar(frase);
    if(!r.ok){alert(`Não foi possível ativar.\n\n${r.erro||''}`);return;}
    try{await registrarAuditoria('Backup na nuvem ativado','Backup',st.repositorio);}catch(_e){}
  }
  const box=document.getElementById('adminNuvemStatus');if(box)box.textContent='Enviando backup cifrado...';
  const e=await window.wilEventosDesktop.nuvemEnviar();
  if(e.ok&&typeof adminToast==='function')adminToast('✓ Backup cifrado enviado para a nuvem.');
  if(!e.ok)alert(`O envio falhou.\n\n${e.erro||''}`);
  atualizarNuvemUI();
}
async function abrirRestaurarNuvem(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode restaurar da nuvem.');return;}
  const box=document.getElementById('adminNuvemStatus');if(box)box.textContent='Buscando backups na nuvem...';
  const v=await window.wilEventosDesktop.nuvemVersoes();
  if(!v.ok){if(box)box.textContent=v.erro||'Falha ao buscar.';return;}
  if(!v.itens.length){if(box)box.textContent='Nenhum backup na nuvem ainda.';return;}
  box.innerHTML=`<div style="max-height:300px;overflow:auto"><table style="width:100%;font-size:13px;border-collapse:collapse">${v.itens.map((x,i)=>`<tr style="border-top:1px solid #e3ebe6"><td style="padding:6px">${x.tipo==='mensal'?'Mensal '+escHtml(x.data):escHtml(new Date(x.data).toLocaleString('pt-BR'))}</td><td style="padding:6px">${x.tipo==='mensal'?'Mensal':'Diário'}</td><td style="padding:6px;text-align:right"><button class="btn btn-ghost" style="padding:4px 10px" onclick='restaurarDaNuvem(${JSON.stringify({caminho:x.caminho,ref:x.ref,data:x.data})})'>Restaurar</button></td></tr>`).join('')}</table></div>`;
}
async function restaurarDaNuvem(item){
  const frase=await pedirTextoSeguro('Restaurar da nuvem','Digite a frase-chave da empresa. Os dados atuais deste computador serão substituídos por este backup; antes, o sistema guarda uma cópia deles.',{botao:'Restaurar'});
  if(!frase)return;
  const r=await window.wilEventosDesktop.nuvemRestaurar({caminho:item.caminho,ref:item.ref,frase});
  if(!r||r.ok===false){alert(`A restauração não foi feita. Os dados atuais foram mantidos.\n\n${r?.erro||''}`);return;}
  try{await registrarAuditoria('Backup da nuvem restaurado','Backup',item.caminho);}catch(_e){}
  alert('Backup da nuvem restaurado. O sistema vai recarregar os dados agora.');
  location.reload();
}

// ===== Atualização do sistema (Fase 1) =====
async function verificarAtualizacaoSistema(){
  const box=document.getElementById('adminAtualizacaoStatus');if(!box)return;
  if(!usuarioEhAdmin()){alert('Somente administradores podem atualizar o sistema.');return;}
  box.style.display='block';box.textContent='Procurando atualização...';
  const v=await window.wilEventosDesktop.atualizacaoVerificar();
  if(!v.ok){box.textContent=v.erro||'Não foi possível verificar.';return;}
  if(!v.temNova){box.innerHTML=`<strong>✓ O sistema está atualizado</strong> (versão ${escHtml(v.atual)}).`;return;}
  if(v.precisaZip){box.innerHTML=`Versão <b>${escHtml(v.disponivel)}</b> disponível, mas ela troca o motor do programa. Instale pelo ZIP enviado na conversa.`;return;}
  box.innerHTML=`<div><b>Versão ${escHtml(v.disponivel)} disponível</b> (atual: ${escHtml(v.atual)}).</div><div style="margin:6px 0;color:#5b6b64">${escHtml(v.notas||'')}</div><button class="btn btn-primary" onclick="instalarAtualizacaoSistema()">Baixar e instalar</button>`;
}
async function instalarAtualizacaoSistema(){
  const box=document.getElementById('adminAtualizacaoStatus');
  box.textContent='Fazendo backup antes de atualizar...';
  try{await window.wilEventosDesktop.createSafetyBackup({reason:'Antes de atualizar o sistema'});}catch(e){alert('Não foi possível fazer o backup. A atualização foi cancelada.');return;}
  box.textContent='Baixando e conferindo os arquivos...';
  const b=await window.wilEventosDesktop.atualizacaoBaixar();
  if(!b.ok){box.textContent=b.erro||'Falha ao baixar.';return;}
  try{await registrarAuditoria('Sistema atualizado','Sistema',`Versão ${b.versao}`);}catch(_e){}
  if(!confirm(`Versão ${b.versao} pronta. O WIL EVENTOS vai fechar e abrir de novo já atualizado. Continuar?`)){box.textContent='Atualização baixada. Ela será aplicada quando você clicar de novo em "Baixar e instalar".';return;}
  const a=await window.wilEventosDesktop.atualizacaoAplicar();
  if(!a.ok)box.textContent=a.erro||'Não foi possível aplicar.';
}
