
function adminToast(mensagem){
  document.querySelector('.admin-operation-feedback')?.remove();
  const el=document.createElement('div');
  el.className='admin-operation-feedback';
  el.textContent=mensagem;
  document.body.appendChild(el);
  setTimeout(()=>el.remove(),2600);
}

function elementoSeguro(id){return document.getElementById(id)}

function abrirOverlayAdmin(id,titulo){
  const overlay=elementoSeguro(id);
  if(!overlay){
    alert(`Não foi possível abrir ${titulo}. O componente não foi encontrado.`);
    return false;
  }
  [
    'overlayUsuarios','overlayAuditoria','overlayAdminBackups',
    'overlayAdminPermissoes',
    'overlayAdminBanco','overlayGerenciamentoBase'
  ].filter(outro=>outro!==id).forEach(fecharOverlayAdmin);
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  adminToast(`${titulo} aberto.`);
  return true;
}

function fecharOverlayAdmin(id){
  const overlay=elementoSeguro(id);
  if(overlay){
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden','true');
  }
}

/* USUÁRIOS */
function abrirGestaoUsuarios(){
  if(!exigirAdmin('gerenciar usuários'))return;
  limparFormularioUsuario();
  renderUsuariosSistema();
  abrirOverlayAdmin('overlayUsuarios','Usuários');
}
function fecharGestaoUsuarios(){fecharOverlayAdmin('overlayUsuarios')}

function renderUsuariosSistema(){
  const lista=elementoSeguro('usuariosLista');
  if(!lista)return;
  const usuarios=usuariosSistema.slice().sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  lista.innerHTML=usuarios.length?usuarios.map(u=>`
    <div class="usuario-lista-item">
      <span><strong>${escHtml(u.nome)}</strong></span>
      <span>${escHtml(u.login)}</span>
      <span>${u.perfil==='master'?'Administrador Master':u.perfil==='administrador'?'Administrador':'Operador'}</span>
      <span><span class="badge ${u.ativo?'badge-pago':'badge-pendente'}">${u.ativo?'Ativo':'Inativo'}</span></span>
      <span class="usuario-lista-acoes">
        <button type="button" class="icon-btn" onclick="editarUsuarioSistema('${u.id}')">Editar</button>
        ${u.perfil!=='master'?`<button type="button" class="icon-btn" onclick="alternarUsuarioSistema('${u.id}')">${u.ativo?'Desativar':'Ativar'}</button>`:''}
        ${u.perfil!=='master'&&u.id!==usuarioAtual?.id?`<button type="button" class="icon-btn danger-text" onclick="excluirUsuarioSistema('${u.id}')">Excluir</button>`:''}
      </span>
    </div>`).join(''):'<div class="home-empty">Nenhum usuário cadastrado.</div>';
}

async function excluirUsuarioSistema(id){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode excluir usuários.');return}
  const u=usuariosSistema.find(x=>x.id===id);
  if(!u)return;
  if(u.perfil==='master'||u.id===usuarioAtual?.id){alert('Esse usuário não pode ser excluído.');return}
  if(!confirm(`Excluir permanentemente o usuário "${u.nome}" (${u.login})?`))return;
  usuariosSistema=usuariosSistema.filter(x=>x.id!==id);
  await persistUsuariosSistema();
  await registrarAuditoria('Usuário excluído','Usuário',`${u.login} — ${u.perfil}`);
  renderUsuariosSistema();
  adminToast('Usuário excluído.');
}

/* AUDITORIA */
function preencherFiltrosAuditoriaCompletos(){
  const acao=elementoSeguro('auditAcaoFiltro'),usuario=elementoSeguro('auditUsuarioFiltro');
  if(acao){
    const atual=acao.value;
    const acoes=[...new Set(auditoriaSistema.map(a=>a.acao).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    acao.innerHTML='<option value="">Todas as ações</option>'+acoes.map(v=>`<option value="${escHtml(v)}">${escHtml(v)}</option>`).join('');
    acao.value=atual;
  }
  if(usuario){
    const atual=usuario.value;
    const usuarios=[...new Map(auditoriaSistema.map(a=>[a.usuarioLogin||a.usuarioNome,{login:a.usuarioLogin||'',nome:a.usuarioNome||a.usuarioLogin||''}])).values()]
      .sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
    usuario.innerHTML='<option value="">Todos os usuários</option>'+usuarios.map(u=>`<option value="${escHtml(u.login||u.nome)}">${escHtml(u.nome)}${u.login?` (${escHtml(u.login)})`:''}</option>`).join('');
    usuario.value=atual;
  }
}

function auditoriaFiltrada(){
  const termo=(elementoSeguro('auditPesquisa')?.value||'').trim().toLowerCase();
  const acao=elementoSeguro('auditAcaoFiltro')?.value||'';
  const usuario=elementoSeguro('auditUsuarioFiltro')?.value||'';
  const inicio=elementoSeguro('auditDataInicio')?.value||'';
  const fim=elementoSeguro('auditDataFim')?.value||'';
  return auditoriaSistema.slice().reverse().filter(a=>{
    const data=String(a.data||'').slice(0,10);
    const correspondeTermo=!termo||[a.usuarioNome,a.usuarioLogin,a.acao,a.registro,a.detalhes,a.perfil]
      .some(v=>String(v||'').toLowerCase().includes(termo));
    return (!acao||a.acao===acao)&&
      (!usuario||(a.usuarioLogin||a.usuarioNome)===usuario)&&
      (!inicio||data>=inicio)&&(!fim||data<=fim)&&correspondeTermo;
  });
}

function abrirAuditoria(){
  if(!exigirAdmin('consultar a auditoria'))return;
  preencherFiltrosAuditoriaCompletos();
  renderAuditoria();
  abrirOverlayAdmin('overlayAuditoria','Auditoria');
}
function fecharAuditoria(){fecharOverlayAdmin('overlayAuditoria')}

function renderAuditoria(){
  const tabela=elementoSeguro('auditTabela');
  if(!tabela)return;
  const lista=auditoriaFiltrada().slice(0,2000);
  tabela.innerHTML=lista.length?lista.map(a=>`<tr>
    <td>${new Date(a.data).toLocaleString('pt-BR')}</td>
    <td><strong>${escHtml(a.usuarioNome||'Sistema')}</strong><br><small>${escHtml(a.usuarioLogin||'')}</small></td>
    <td>${escHtml(a.acao||'-')}</td>
    <td>${escHtml(a.registro||'-')}</td>
    <td>${escHtml(a.detalhes||'-')}</td>
  </tr>`).join(''):'<tr><td colspan="5">Nenhum registro encontrado.</td></tr>';
}

function limparFiltrosAuditoria(){
  ['auditPesquisa','auditAcaoFiltro','auditUsuarioFiltro','auditDataInicio','auditDataFim'].forEach(id=>{
    const el=elementoSeguro(id);if(el)el.value='';
  });
  renderAuditoria();
}

function linhasAuditoriaExportacao(){
  return auditoriaFiltrada().map(a=>({
    'Data/Hora':new Date(a.data).toLocaleString('pt-BR'),
    'Usuário':a.usuarioNome||'Sistema',
    'Login':a.usuarioLogin||'',
    'Perfil':a.perfil||'',
    'Ação':a.acao||'',
    'Registro':a.registro||'',
    'Detalhes':a.detalhes||''
  }));
}

async function exportarAuditoriaExcel(){
  if(!exigirAdmin('exportar a auditoria'))return;
  const rows=linhasAuditoriaExportacao();
  const xml=`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheetXml('Auditoria',rows.length?rows:[{'Informação':'Nenhum registro encontrado.'}])}</Workbook>`;
  const blob=new Blob([xml],{type:'application/vnd.ms-excel'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`auditoria_wil_eventos_${dataHojeISO()}.xls`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  await registrarAuditoria('Auditoria exportada em Excel','Auditoria',`${rows.length} registro(s)`);
}

async function exportarAuditoriaPdf(){
  if(!exigirAdmin('exportar a auditoria'))return;
  const rows=linhasAuditoriaExportacao();
  const corpo=rows.length?rows.map(r=>`<tr><td>${escHtml(r['Data/Hora'])}</td><td>${escHtml(r['Usuário'])}<br><small>${escHtml(r.Login)}</small></td><td>${escHtml(r.Ação)}</td><td>${escHtml(r.Registro)}</td><td>${escHtml(r.Detalhes)}</td></tr>`).join(''):'<tr><td colspan="5">Nenhum registro encontrado.</td></tr>';
  const html=`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:13mm}body{font:9px Arial;color:#17231d}h1{color:#174f3a}table{width:100%;border-collapse:collapse;table-layout:fixed}th{background:#edf2ef;text-align:left;padding:5px}td{padding:5px;border-bottom:1px solid #e0e7e3;vertical-align:top;word-break:break-word}thead{display:table-header-group}tr{break-inside:avoid}</style></head><body><h1>WIL EVENTOS — Auditoria</h1><p>Emitido em ${new Date().toLocaleString('pt-BR')} por ${escHtml(usuarioAtual?.nome||'')}</p><table><thead><tr><th>Data/Hora</th><th>Usuário</th><th>Ação</th><th>Registro</th><th>Detalhes</th></tr></thead><tbody>${corpo}</tbody></table></body></html>`;
  const resultado=await window.wilEventosDesktop.generatePdf({html,fileName:`Auditoria_${dataHojeISO()}.pdf`,subfolder:'Relatórios/Auditoria',pageNumbers:true,footerTitle:'Auditoria'});
  if(resultado?.ok){
    await registrarAuditoria('Auditoria exportada em PDF','Auditoria',`${rows.length} registro(s). ${resultado.path}`);
    adminToast('✓ Auditoria salva em Relatórios → Auditoria');
  }else alert(`Não foi possível gerar o PDF.\n\n${resultado?.error||''}`);
}

/* BACKUPS */
async function abrirPainelBackups(){
  if(!exigirAdmin('acessar backups administrativos'))return;
  const status=elementoSeguro('adminBackupStatus');
  let seguranca='Nenhum backup automático localizado.';
  try{
    const r=await window.storage.get('backupSegurancaImportacao');
    if(r?.value){
      const b=JSON.parse(r.value);
      seguranca=`Último backup automático: ${new Date(b.criadoEm).toLocaleString('pt-BR')} — ${escHtml(b.motivo||'Operação crítica')}.`;
    }
  }catch(e){}
  if(status)status.innerHTML=`<strong>Base atual:</strong> ${events.length} evento(s), ${despesas.length} despesa(s), ${usuariosSistema.length} usuário(s).<br><strong>Segurança:</strong> ${seguranca}`;
  abrirOverlayAdmin('overlayAdminBackups','Backups');
}
function fecharPainelBackups(){fecharOverlayAdmin('overlayAdminBackups')}

/* PERMISSÕES */
function abrirPainelPermissoes(){
  if(!exigirAdmin('consultar permissões'))return;
  abrirOverlayAdmin('overlayAdminPermissoes','Permissões');
  destacarPermissoesPerfil();
}
function fecharPainelPermissoes(){fecharOverlayAdmin('overlayAdminPermissoes')}
function destacarPermissoesPerfil(){
  const perfil=elementoSeguro('perfilPermissaoConsulta')?.value||'master';
  document.querySelectorAll('#permissionGrid .permission-card').forEach(card=>{
    const foco=card.dataset.perfil===perfil;
    card.classList.toggle('permission-focus',foco);
    card.classList.toggle('permission-dim',!foco);
  });
}

/* BANCO DE DADOS */
async function abrirPainelBancoDados(){
  if(!exigirAdmin('acessar o banco de dados'))return;
  await atualizarPainelBancoDados();
  abrirOverlayAdmin('overlayAdminBanco','Banco de Dados');
}
function fecharPainelBancoDados(){fecharOverlayAdmin('overlayAdminBanco')}

/* AUTOTESTE E LIGAÇÃO ROBUSTA */
function verificarPainelAdministrativo(){
  // Estrutura atual: Administração em workspace próprio, com navegação lateral/horizontal.
  const workspace=elementoSeguro('adminWorkspace');
  const pane=elementoSeguro('paneGestao');
  const navegacao=[...document.querySelectorAll('.admin-nav-item')];
  const secoesEsperadas=['usuarios','auditoria','permissoes','backups','banco','recovery','sobre'];
  const secoesPresentes=new Set(navegacao.map(item=>item.dataset.adminSection).filter(Boolean));
  const falhasNovas=secoesEsperadas.filter(secao=>!secoesPresentes.has(secao));

  if(workspace&&pane&&falhasNovas.length===0){
    return {ok:true,total:secoesEsperadas.length,falhas:[]};
  }

  // Compatibilidade com a estrutura administrativa antiga, caso uma base legada seja carregada.
  const itens=[
    ['Usuários','adminCardUsuarios','overlayUsuarios'],
    ['Auditoria','adminCardAuditoria','overlayAuditoria'],
    ['Backups','adminCardBackups','overlayAdminBackups'],
    ['Permissões','adminCardPermissoes','overlayAdminPermissoes'],
    ['Banco de Dados','adminCardBanco','overlayAdminBanco']
  ];
  const falhas=itens.filter(([,card,overlay])=>!elementoSeguro(card)||!elementoSeguro(overlay));
  if(falhas.length)console.error('Painel Administrativo incompleto:',falhas);
  return {ok:falhas.length===0,total:itens.length,falhas};
}

document.addEventListener('DOMContentLoaded',()=>{
  const estado=verificarPainelAdministrativo();
  document.querySelectorAll('.admin-action-card').forEach(card=>{
    card.setAttribute('aria-role','button');
    card.setAttribute('tabindex','0');
    card.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();card.click()}
    });
  });
  if(!estado.ok)console.error('Algumas ferramentas administrativas não foram carregadas.');
});
