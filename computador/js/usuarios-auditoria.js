const LOGIN_MAX_TENTATIVAS=5;
const LOGIN_BLOQUEIO_MS=5*60*1000;
const SESSAO_INATIVIDADE_MS=30*60*1000;
// Achado 19: o bloqueio por tentativas vale mesmo depois de reiniciar o programa.
const tentativasLogin=(()=>{
  const m=new Map();
  try{const salvo=JSON.parse(localStorage.getItem('wilLoginBloqueios')||'{}');Object.entries(salvo).forEach(([k,v])=>{if(v&&Number(v.bloqueadoAte)>Date.now()||Number(v?.tentativas)>0)m.set(k,{tentativas:Number(v.tentativas)||0,bloqueadoAte:Number(v.bloqueadoAte)||0});});}catch(_e){}
  const gravar=()=>{try{localStorage.setItem('wilLoginBloqueios',JSON.stringify(Object.fromEntries(m)));}catch(_e){}};
  return {get:k=>m.get(k),set:(k,v)=>{m.set(k,v);gravar();},delete:k=>{m.delete(k);gravar();},clear:()=>{m.clear();gravar();}};
})();
let temporizadorSessao=null;
function registrarAtividadeSessao(){
  if(!usuarioAtual)return;
  clearTimeout(temporizadorSessao);
  temporizadorSessao=setTimeout(()=>encerrarSessaoPorInatividade(),SESSAO_INATIVIDADE_MS);
}
async function encerrarSessaoPorInatividade(){
  if(!usuarioAtual)return;
  await registrarAuditoria('Sessão encerrada por inatividade','Sessão',usuarioAtual.login);
  usuarioAtual=null;
  loginSenha.value='';
  aplicarPermissoesUsuario();
  mostrarAuthGate();
  loginForm.style.display='grid';
  primeiroAcessoForm.style.display='none';
}
['pointerdown','keydown','mousemove','touchstart'].forEach(tipo=>document.addEventListener(tipo,registrarAtividadeSessao,{passive:true}));

async function persistUsuariosSistema(){await window.storage.set(AUTH_USERS_KEY,JSON.stringify(usuariosSistema))}
async function persistAuditoriaSistema(){await window.storage.set(AUTH_AUDIT_KEY,JSON.stringify(auditoriaSistema.slice(-5000)))}
async function carregarSeguranca(){
  usuariosSistema=await lerStorageSeguro(AUTH_USERS_KEY,[]);
  auditoriaSistema=await lerStorageSeguro(AUTH_AUDIT_KEY,[]);
  if(!Array.isArray(usuariosSistema))usuariosSistema=[];
  if(!Array.isArray(auditoriaSistema))auditoriaSistema=[];

  if(usuariosSistema.length&&!usuariosSistema.some(u=>u.perfil==='master')){
    const primeiroAdmin=usuariosSistema
      .filter(u=>u.perfil==='administrador')
      .sort((a,b)=>String(a.criadoEm||'').localeCompare(String(b.criadoEm||'')))[0];
    if(primeiroAdmin){
      primeiroAdmin.perfil='master';
      await persistUsuariosSistema();
    }
  }
}

if(window.wilAuthEvents?.onCredentialsUpdated){
  window.wilAuthEvents.onCredentialsUpdated(async()=>{
    try{
      await carregarSeguranca();
      tentativasLogin.clear();
      loginSenha.value='';
      loginErro.textContent='';
    }catch(error){
      console.error('Falha ao recarregar credenciais após recuperação:',error);
      loginErro.textContent='A senha foi alterada, mas foi necessário atualizar as credenciais. Reinicie o aplicativo.';
    }
  });
}

async function registrarAuditoria(acao,registro='',detalhes=''){
  const u=usuarioAtual||{id:'sistema',nome:'Sistema',login:'sistema',perfil:'sistema'};
  auditoriaSistema.push({id:gerarId('audit'),data:new Date().toISOString(),usuarioId:u.id,usuarioNome:u.nome,usuarioLogin:u.login,perfil:u.perfil,acao:String(acao),registro:String(registro),detalhes:String(detalhes)});
  if(auditoriaSistema.length>5000)auditoriaSistema=auditoriaSistema.slice(-5000);
  try{await persistAuditoriaSistema()}catch(e){console.error(e)}
}
function usuarioEhMaster(){return usuarioAtual?.perfil==='master'}
function usuarioEhAdmin(){return ['administrador','master'].includes(usuarioAtual?.perfil)}
function exigirAdmin(acao='realizar esta operação'){if(usuarioEhAdmin())return true;alert(`Somente um administrador pode ${acao}.`);return false}
function aplicarPermissoesUsuario(){
  document.querySelectorAll('.admin-only').forEach(el=>el.style.display=usuarioEhAdmin()?'':'none');
  document.getElementById('usuarioSessaoNome').textContent=usuarioAtual?.nome||'';
  document.getElementById('usuarioSessaoPerfil').textContent=usuarioEhMaster()?'Administrador Master':usuarioEhAdmin()?'Administrador':'Operador';
  document.getElementById('usuarioSessaoBox').style.display=usuarioAtual?'flex':'none';atualizarCabecalhoAdmin();
}
function mostrarAuthGate(){document.getElementById('authGate').classList.add('open');document.documentElement.classList.add('auth-bloqueado')}
function ocultarAuthGate(){document.getElementById('authGate').classList.remove('open');document.documentElement.classList.remove('auth-bloqueado')}
async function iniciarAutenticacao(){
  await carregarSeguranca();mostrarAuthGate();
  const primeiro=usuariosSistema.length===0;
  document.getElementById('loginForm').style.display=primeiro?'none':'grid';
  document.getElementById('primeiroAcessoForm').style.display=primeiro?'grid':'none';
  document.getElementById('authSubtitulo').textContent=primeiro?'Configuração do primeiro acesso':'Acesso ao sistema';
}
async function criarAdministradorInicial(event){
  event.preventDefault();
  const nome=adminInicialNome.value.trim(),login=adminInicialUsuario.value.trim().toLowerCase(),senha=adminInicialSenha.value,confirmar=adminInicialConfirmar.value;
  primeiroAcessoErro.textContent='';
  if(nome.length<3||login.length<3){primeiroAcessoErro.textContent='Informe nome e usuário válidos.';return}
  if(senha.length<6){primeiroAcessoErro.textContent='A senha deve possuir pelo menos 6 caracteres.';return}
  if(senha!==confirmar){primeiroAcessoErro.textContent='As senhas não coincidem.';adminInicialSenha.value='';adminInicialConfirmar.value='';adminInicialSenha.focus();return}
  try{
    const salt=gerarSalt();
    const senhaHash=await hashSenha(senha,salt);
    const u={id:gerarId('usr'),nome,login,perfil:'master',ativo:true,salt,senhaHash,hashAlg:PASSWORD_HASH_ALGORITHM,hashIterations:PASSWORD_HASH_ITERATIONS,criadoEm:new Date().toISOString(),ultimoAcesso:''};
    usuariosSistema=[u];
    await persistUsuariosSistema();
    // Releitura imediata: só conclui o primeiro acesso se a credencial realmente foi gravada e puder ser validada.
    const usuariosGravados=await lerStorageSeguro(AUTH_USERS_KEY,[]);
    const salvo=Array.isArray(usuariosGravados)?usuariosGravados.find(x=>String(x.login||'').toLowerCase()===login):null;
    if(!salvo||!await verificarSenhaUsuario(salvo,senha)) throw new Error('A credencial criada não pôde ser validada após o salvamento.');
    usuariosSistema=usuariosGravados;
    usuarioAtual=salvo;
    adminInicialSenha.value='';adminInicialConfirmar.value='';
    await registrarAuditoria('Administrador inicial criado','Usuário',login);
    await concluirLogin();
  }catch(error){
    console.error('Falha ao criar administrador inicial:',error);
    usuarioAtual=null;
    adminInicialSenha.value='';adminInicialConfirmar.value='';adminInicialSenha.focus();
    primeiroAcessoErro.textContent='Não foi possível salvar e validar a senha. Tente novamente.';
  }
}

async function abrirRecuperacaoSenha(){
  loginErro.textContent='';
  try{
    if(!window.wilRecovery?.openWindow) throw new Error('Recuperação indisponível.');
    await window.wilRecovery.openWindow();
  }catch(error){
    console.error(error);
    loginErro.textContent='Não foi possível abrir a recuperação de senha.';
  }
}

async function realizarLogin(event){
  event.preventDefault();
  const login=loginUsuario.value.trim().toLowerCase(),senha=loginSenha.value;
  loginErro.textContent='';
  const agora=Date.now();
  const controle=tentativasLogin.get(login)||{tentativas:0,bloqueadoAte:0};
  if(controle.bloqueadoAte>agora){
    const minutos=Math.ceil((controle.bloqueadoAte-agora)/60000);
    loginErro.textContent=`Muitas tentativas. Aguarde ${minutos} minuto(s).`;
    loginSenha.value='';loginSenha.focus();
    return;
  }
  const u=usuariosSistema.find(x=>x.login.toLowerCase()===login);
  const valido=!!u&&u.ativo&&await verificarSenhaUsuario(u,senha);
  if(!valido){
    controle.tentativas+=1;
    if(controle.tentativas>=LOGIN_MAX_TENTATIVAS){
      controle.tentativas=0;
      controle.bloqueadoAte=agora+LOGIN_BLOQUEIO_MS;
      await registrarAuditoria('Login temporariamente bloqueado','Segurança',login);
    }
    tentativasLogin.set(login,controle);
    loginErro.textContent='Usuário ou senha inválidos.';
    loginSenha.value='';loginSenha.focus();
    return;
  }
  tentativasLogin.delete(login);
  if((u.hashAlg||'SHA256-LEGACY')==='SHA256-LEGACY'){
    u.salt=gerarSalt();
    u.senhaHash=await hashSenha(senha,u.salt);u.hashAlg=PASSWORD_HASH_ALGORITHM;u.hashIterations=PASSWORD_HASH_ITERATIONS;
    u.hashAlg=PASSWORD_HASH_ALGORITHM;
    u.hashIterations=PASSWORD_HASH_ITERATIONS;
  }
  usuarioAtual=u;
  u.ultimoAcesso=new Date().toISOString();
  await persistUsuariosSistema();
  await registrarAuditoria('Login realizado','Sessão',u.login);
  await concluirLogin();
  registrarAtividadeSessao();
}
async function concluirLogin(){ocultarAuthGate();aplicarPermissoesUsuario();inicializarAplicativo();registrarAtividadeSessao()}
async function encerrarSessao(){
  if(usuarioAtual)await registrarAuditoria('Logout realizado','Sessão',usuarioAtual.login);
  usuarioAtual=null;clearTimeout(temporizadorSessao);loginSenha.value='';aplicarPermissoesUsuario();mostrarAuthGate();loginForm.style.display='grid';primeiroAcessoForm.style.display='none'
}

function atualizarCabecalhoAdmin(){
  const nome=document.getElementById('adminHeroNome');
  const perfil=document.getElementById('adminHeroPerfil');
  if(nome)nome.textContent=usuarioAtual?.nome||'—';
  if(perfil)perfil.textContent=usuarioEhMaster()?'Administrador Master':usuarioEhAdmin()?'Administrador':'Operador';
}
async function atualizarPainelBancoDados(){
  const kpis=document.getElementById('adminDatabaseKpis');
  if(kpis)kpis.innerHTML=[
    ['Eventos',events.length],['Despesas',despesas.length],['Funcionários',funcionariosCadastrados.length],
    ['Categorias',categorias.length],['Usuários',usuariosSistema.length],['Auditoria',auditoriaSistema.length]
  ].map(([nome,valor])=>`<div><span>${nome}</span><strong>${valor}</strong></div>`).join('');
  let caminho='Pasta protegida do usuário do Windows';
  try{if(window.wilEventosDesktop?.dataPath)caminho=await window.wilEventosDesktop.dataPath()||caminho}catch(e){}
  const path=document.getElementById('adminDatabasePath');
  if(path)path.innerHTML=`<strong>Local dos dados:</strong><br>${escHtml(String(caminho))}`;
}
function solicitarSenhaMasterModal(titulo='Confirmação do Administrador Master',descricao='Informe a senha atual do Administrador Master para continuar.',validarSenha=null){
  return new Promise(resolve=>{
    const existente=document.getElementById('overlaySenhaMasterAdmin');
    if(existente)existente.remove();
    const overlay=document.createElement('div');
    overlay.id='overlaySenhaMasterAdmin';
    overlay.className='overlay open';
    overlay.innerHTML=`<div class="modal" style="width:min(460px,92vw);max-height:92vh;overflow:auto">
      <div class="modal-header"><div><h3 style="margin:0">${escHtml(titulo)}</h3><p style="margin:6px 0 0;color:var(--ink-soft);font-size:12px">${escHtml(descricao)}</p></div><button class="close" type="button" aria-label="Fechar">×</button></div>
      <div style="padding:18px 20px 8px"><label style="display:grid;gap:7px;font-size:12px;color:var(--ink-soft)">Senha do Administrador Master<input id="senhaMasterAdminInput" type="password" autocomplete="current-password" placeholder="Digite sua senha Master"></label><div id="senhaMasterAdminErro" class="admin-status-box" style="display:none;margin-top:10px"></div></div>
      <div class="modal-actions" style="padding:12px 20px 20px"><button class="btn btn-ghost" type="button" data-cancelar>Cancelar</button><button class="btn btn-primary" type="button" data-confirmar>Confirmar acesso</button></div>
    </div>`;
    document.body.appendChild(overlay);
    const input=overlay.querySelector('#senhaMasterAdminInput');
    const erro=overlay.querySelector('#senhaMasterAdminErro');
    const btnConfirmar=overlay.querySelector('[data-confirmar]');
    const finalizar=(valor)=>{overlay.remove();resolve(valor)};
    const mostrarErro=(html)=>{if(erro){erro.style.display='block';erro.innerHTML=html;}input?.focus();input?.select();};
    overlay.querySelector('.close')?.addEventListener('click',()=>finalizar(null));
    overlay.querySelector('[data-cancelar]')?.addEventListener('click',()=>finalizar(null));
    overlay.addEventListener('click',e=>{if(e.target===overlay)finalizar(null)});
    btnConfirmar?.addEventListener('click',async()=>{
      const senha=input?.value||'';
      if(!senha){mostrarErro('<strong>Informe a senha do Administrador Master.</strong>');return;}
      if(typeof validarSenha==='function'){
        btnConfirmar.disabled=true;
        try{
          const valido=await validarSenha(senha);
          if(!valido){mostrarErro('<strong>Senha Master incorreta.</strong> Tente novamente ou clique em Cancelar.');return;}
        }catch(_){mostrarErro('<strong>Não foi possível validar a senha.</strong> Tente novamente.');return;}
        finally{btnConfirmar.disabled=false;}
      }
      finalizar(senha);
    });
    input?.addEventListener('input',()=>{if(erro)erro.style.display='none'});
    input?.addEventListener('keydown',e=>{if(e.key==='Enter')btnConfirmar?.click();if(e.key==='Escape')finalizar(null)});
    setTimeout(()=>input?.focus(),0);
  });
}

async function abrirPastaDadosAdmin(){
  if(!usuarioEhMaster()){
    alert('Somente o Administrador Master pode abrir a pasta interna de dados.');
    return;
  }
  const senha=await solicitarSenhaMasterModal(
    'Acesso à pasta de dados',
    'Esta área contém arquivos internos do WIL EVENTOS. Alterações ou exclusões podem comprometer o funcionamento do sistema.',
    async senhaDigitada=>{
      const valido=await verificarSenhaUsuario(usuarioAtual,senhaDigitada);
      if(!valido){try{await registrarAuditoria('Acesso negado à pasta de dados','Segurança','Senha Master incorreta.')}catch(_){ }}
      return valido;
    }
  );
  if(senha===null)return;
  try{
    if(window.wilEventosDesktop?.openDataFolder){
      const r=await window.wilEventosDesktop.openDataFolder();
      if(r?.ok===false){alert(r.error||'Não foi possível abrir a pasta.');return;}
      try{await registrarAuditoria('Pasta de dados aberta','Segurança','Acesso autorizado pelo Administrador Master.')}catch(_){ }
    }else alert('A abertura da pasta está disponível somente na versão instalada.');
  }catch(e){alert('Não foi possível abrir a pasta de dados.')}
}

function limparFormularioUsuario(){usuarioEdicaoId.value='';usuarioNome.value='';usuarioLogin.value='';const masterOpt=usuarioPerfil.querySelector('option[value="master"]');if(masterOpt)masterOpt.disabled=true;usuarioPerfil.value='operador';usuarioSenha.value='';usuarioSenha.required=true;usuarioSenhaAjuda.textContent='(mínimo 6 caracteres)'}
function editarUsuarioSistema(id){
  const u=usuariosSistema.find(x=>x.id===id);if(!u)return;
  if(u.perfil==='master'&&!usuarioEhMaster()){alert('Somente o Administrador Master pode editar o próprio cadastro.');return;}
  usuarioEdicaoId.value=u.id;usuarioNome.value=u.nome;usuarioLogin.value=u.login;usuarioPerfil.querySelector('option[value="master"]').disabled=u.perfil!=='master';usuarioPerfil.value=u.perfil;usuarioSenha.value='';usuarioSenha.required=false;usuarioSenhaAjuda.textContent='(deixe vazio para manter)'
}
async function salvarUsuarioSistema(event){
  event.preventDefault();if(!exigirAdmin('salvar usuários'))return;
  const id=usuarioEdicaoId.value,nome=usuarioNome.value.trim(),login=usuarioLogin.value.trim().toLowerCase(),perfil=usuarioPerfil.value,senha=usuarioSenha.value;
  if(nome.length<3||login.length<3){alert('Informe nome e usuário válidos.');return}
  if(usuariosSistema.some(u=>u.id!==id&&u.login.toLowerCase()===login)){alert('Este usuário já existe.');return}
  let u=usuariosSistema.find(x=>x.id===id);
  if(u?.perfil==='master'&&perfil!=='master'){alert('O perfil do Administrador Master não pode ser alterado.');return}
  if(!u){
    if(senha.length<6){alert('A senha deve possuir pelo menos 6 caracteres.');return}
    const salt=gerarSalt();u={id:gerarId('usr'),nome,login,perfil,ativo:true,salt,senhaHash:await hashSenha(senha,salt),hashAlg:PASSWORD_HASH_ALGORITHM,hashIterations:PASSWORD_HASH_ITERATIONS,criadoEm:new Date().toISOString(),ultimoAcesso:''};usuariosSistema.push(u);await registrarAuditoria('Usuário criado','Usuário',`${login} — ${perfil}`)
  }else{
    if(u.id===usuarioAtual.id&&perfil!=='administrador'&&!usuariosSistema.some(x=>x.id!==u.id&&x.ativo&&x.perfil==='administrador')){alert('Deve existir ao menos um administrador ativo.');return}
    u.nome=nome;u.login=login;u.perfil=perfil;
    if(senha){if(senha.length<6){alert('A senha deve possuir pelo menos 6 caracteres.');return}u.salt=gerarSalt();u.senhaHash=await hashSenha(senha,u.salt);u.hashAlg=PASSWORD_HASH_ALGORITHM;u.hashIterations=PASSWORD_HASH_ITERATIONS}
    await registrarAuditoria('Usuário editado','Usuário',login)
  }
  await persistUsuariosSistema();if(u.id===usuarioAtual.id)usuarioAtual=u;aplicarPermissoesUsuario();limparFormularioUsuario();renderUsuariosSistema()
}
async function alternarUsuarioSistema(id){
  if(!exigirAdmin('ativar ou desativar usuários'))return;
  const u=usuariosSistema.find(x=>x.id===id);if(!u)return;
  if(u.perfil==='master'){alert('O Administrador Master não pode ser desativado.');return}
  if(u.id===usuarioAtual.id){alert('Não é possível desativar o usuário conectado.');return}
  if(u.ativo&&u.perfil==='administrador'&&usuariosSistema.filter(x=>x.ativo&&x.perfil==='administrador').length<=1){alert('Deve existir ao menos um administrador ativo.');return}
  u.ativo=!u.ativo;await persistUsuariosSistema();await registrarAuditoria(u.ativo?'Usuário ativado':'Usuário desativado','Usuário',u.login);renderUsuariosSistema()
}
function preencherFiltroAuditoria(){const atual=auditAcaoFiltro.value,acoes=[...new Set(auditoriaSistema.map(a=>a.acao))].sort();auditAcaoFiltro.innerHTML='<option value="">Todas as ações</option>'+acoes.map(a=>`<option value="${escHtml(a)}">${escHtml(a)}</option>`).join('');auditAcaoFiltro.value=atual}
function exportarAuditoria(){if(!exigirAdmin('exportar a auditoria'))return;baixarJson(`auditoria_wil_eventos_${dataHojeISO()}.json`,{exportadoEm:new Date().toISOString(),auditoria:auditoriaSistema},'Relatórios/Auditoria');registrarAuditoria('Auditoria exportada','Auditoria',`${auditoriaSistema.length} registros`)}
