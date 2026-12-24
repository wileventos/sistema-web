// ---------- AGENDA ONLINE (wileventos.com.br) ----------
// Publica só a data de cada dia ocupado e os preços (Administração → Agenda online):
//   Confirmado / Realizado -> "reservado" (cinza, não pode ser escolhido)
//   Orçamento / Cancelado / sem evento -> livre (não é publicado)
// Orçamento vira Confirmado sozinho quando um pagamento é registrado (ou ao assinar o contrato).
// Nenhum nome, CPF, telefone ou valor sai do computador.

const AGENDA_MESES_A_FRENTE=13;
const AGENDA_ESPERA_MS=4000;          // junta vários salvamentos seguidos num envio só
const AGENDA_INTERVALO_MIN_MS=60000;  // no máximo um envio por minuto
const AGENDA_NOVA_TENTATIVA_MS=5*60000;
let agendaDadosCarregados=false;
let agendaTimer=null, agendaTimerRetry=null, agendaEnviando=false, agendaPendente=false, agendaUltimoEnvioLocal=0;
let agendaStatusAtual=null;

function agendaPonte(){ return window.wilEventosDesktop?.agendaPublicar ? window.wilEventosDesktop : null; }
function agendaNormalizarStatus(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase(); }
function agendaDataLocalISO(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }

function datasAgendaOnline(lista=events){
  const hoje=agendaDataLocalISO(new Date());
  const lim=new Date(); lim.setMonth(lim.getMonth()+AGENDA_MESES_A_FRENTE);
  const limite=agendaDataLocalISO(lim);
  const datas={};
  (Array.isArray(lista)?lista:[]).forEach(ev=>{
    const st=agendaNormalizarStatus(ev?.status);
    // Evento de mais de um dia ocupa todos os dias do período.
    diasOcupadosEvento(ev).forEach(d=>{
      if(d<hoje||d>limite) return;
      // Só quem pagou ocupa a data: Orçamento não aparece (a data continua livre para outros clientes).
      if(st==='confirmado'||st==='realizado') datas[d]='reservado';
    });
  });
  return datas;
}

function agendarPublicacaoAgenda(){
  if(!agendaPonte()||!agendaDadosCarregados) return;
  agendaPendente=true;
  clearTimeout(agendaTimer);
  const espera=Math.max(AGENDA_ESPERA_MS,agendaUltimoEnvioLocal+AGENDA_INTERVALO_MIN_MS-Date.now());
  agendaTimer=setTimeout(()=>publicarAgendaOnline({automatico:true}),espera);
}

async function publicarAgendaOnline({forcar=false,automatico=false}={}){
  const ponte=agendaPonte();
  if(!ponte) return {ok:false,erro:'Disponível somente no aplicativo instalado.'};
  // Segurança: nunca publica antes de os eventos terem sido carregados com sucesso.
  if(!agendaDadosCarregados||!appStorageReady) return {ok:false,erro:'Os dados ainda não foram carregados.'};
  if(agendaEnviando){ agendaPendente=true; return {ok:false,ocupado:true}; }
  if(automatico){
    try{ agendaStatusAtual=await ponte.agendaStatus(); }catch(_e){ agendaStatusAtual=null; }
    if(!agendaStatusAtual?.configurado||agendaStatusAtual.automatico===false){ agendaPendente=false; return {ok:false,ignorado:true}; }
  }
  agendaEnviando=true; agendaPendente=false; clearTimeout(agendaTimerRetry);
  let r;
  try{ r=await ponte.agendaPublicar({datas:datasAgendaOnline(),forcar}); }
  catch(erro){ r={ok:false,erro:erro?.message||String(erro)}; }
  finally{ agendaEnviando=false; }
  if(r?.publicado) agendaUltimoEnvioLocal=Date.now();
  if(r?.status) agendaStatusAtual=r.status;
  if(!r?.ok&&!r?.naoConfigurado) agendaTimerRetry=setTimeout(()=>publicarAgendaOnline({automatico:true}),AGENDA_NOVA_TENTATIVA_MS);
  if(agendaPendente) agendarPublicacaoAgenda();
  if(typeof adminSectionAtual!=='undefined'&&adminSectionAtual==='agenda') atualizarPainelAgendaOnline();
  return r;
}

// Regra: só quem paga garante a data. Orçamento com qualquer pagamento registrado passa a Confirmado.
function confirmarOrcamentosPagos(){
  const confirmados=[];
  (Array.isArray(events)?events:[]).forEach(ev=>{
    if(agendaNormalizarStatus(ev?.status)!=='orcamento') return;
    const pago=typeof valorPago==='function'?Number(valorPago(ev)||0):0;
    if(!(pago>0)) return;
    ev.status='Confirmado';
    if(typeof registrarHistorico==='function') registrarHistorico(ev,'Status alterado de Orçamento para Confirmado: pagamento do sinal registrado.');
    confirmados.push(ev);
  });
  if(confirmados.length&&typeof registrarAuditoria==='function'){
    confirmados.forEach(ev=>registrarAuditoria('Evento confirmado pelo pagamento do sinal','Evento',`${ev.cliente||''} — ${formatDateBR(ev.data)}`));
  }
  return confirmados.length;
}

// Liga a agenda aos pontos do sistema: carregamento e gravação dos eventos.
(function instalarAgendaOnline(){
  if(typeof loadAll==='function'){
    const loadAllOriginal=loadAll;
    loadAll=async function(...args){
      const r=await loadAllOriginal.apply(this,args);
      if(appStorageReady&&Array.isArray(events)){
        agendaDadosCarregados=true;
        // Ao abrir o sistema, envia o que mudou enquanto ele estava fechado ou sem internet.
        setTimeout(()=>publicarAgendaOnline({automatico:true}),8000);
      }
      return r;
    };
  }
  if(typeof persistEventos==='function'){
    const persistOriginal=persistEventos;
    persistEventos=async function(...args){
      try{ confirmarOrcamentosPagos(); }catch(erro){ console.error(erro); }
      const r=await persistOriginal.apply(this,args);
      try{ agendarPublicacaoAgenda(); }catch(_e){}
      return r;
    };
  }
})();

// ---------- Administração → Agenda online ----------
function renderAdminAgendaInline(){
  return `${adminCabecalho('Agenda online','Calendário público em wileventos.com.br com as datas ocupadas. Só a data e a situação são publicadas: nenhum nome, CPF, telefone ou valor.')}
  <div class="admin-inline-card" id="agendaOnlineStatus"><p>Carregando…</p></div>
  <div class="admin-inline-card" id="agendaOnlinePrecos"></div>
  <div class="admin-inline-card" id="agendaOnlineConfig"></div>`;
}

function agendaResumoDatas(){
  const d=datasAgendaOnline();
  const v=Object.values(d);
  return {reservadas:v.filter(x=>x==='reservado').length,negociacao:0};
}
function agendaDataHora(iso){ if(!iso) return '—'; const d=new Date(iso); return Number.isNaN(d.getTime())?'—':d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(',',' às'); }

async function atualizarPainelAgendaOnline(){
  const caixaStatus=document.getElementById('agendaOnlineStatus');
  const caixaConfig=document.getElementById('agendaOnlineConfig');
  if(!caixaStatus||!caixaConfig) return;
  const ponte=agendaPonte();
  if(!ponte){ caixaStatus.innerHTML='<p>A agenda online funciona somente no aplicativo instalado.</p>'; caixaConfig.innerHTML=''; return; }
  let st;
  try{ st=await ponte.agendaStatus(); agendaStatusAtual=st; }catch(erro){ caixaStatus.innerHTML=`<p>Não foi possível ler a configuração: ${escHtml(erro.message||erro)}</p>`; return; }
  renderizarPrecosAgenda(st);
  const resumo=agendaResumoDatas();
  const master=typeof usuarioEhMaster==='function'?usuarioEhMaster():true;
  const situacao=!st.configurado
    ? '<span class="badge badge-pendente">Não configurada</span>'
    : st.ultimoErro
      ? '<span class="badge badge-pendente">Com problema</span>'
      : '<span class="badge badge-pago">Funcionando</span>';
  caixaStatus.innerHTML=`
    <div class="agenda-online-grid">
      <div><span>Situação</span><strong>${situacao}</strong></div>
      <div><span>Endereço público</span><strong>wileventos.com.br</strong></div>
      <div><span>Último envio</span><strong>${escHtml(agendaDataHora(st.ultimoEnvio))}</strong></div>
      <div><span>Datas reservadas publicadas</span><strong>${resumo.reservadas} data(s)</strong></div>
    </div>
    ${st.ultimoErro?`<div class="agenda-online-erro" role="alert"><b>Último problema:</b> ${escHtml(st.ultimoErro)}<br><small>Tentativa em ${escHtml(agendaDataHora(st.ultimaTentativa))}. O sistema tenta de novo sozinho a cada 5 minutos.</small></div>`:''}
    <div class="admin-actions-row" style="margin-top:12px">
      <button type="button" class="btn btn-ghost" onclick="window.wilEventosDesktop.agendaAbrir()">Abrir a agenda online</button>
      <button type="button" class="btn btn-ghost" onclick="copiarLinkAgendaOnline(this)">Copiar link para WhatsApp</button>
      ${st.configurado?'<button type="button" class="btn btn-primary" id="btnAgendaAtualizar" onclick="atualizarAgendaOnlineAgora()">Atualizar agora</button>':''}
    </div>`;

  if(!st.criptografiaDisponivel){
    caixaConfig.innerHTML='<p>O Windows não liberou a proteção de dados neste computador, por isso a chave do GitHub não pode ser guardada com segurança.</p>';
    return;
  }
  if(!master){
    caixaConfig.innerHTML='<p>Somente o Administrador Master pode configurar a chave do GitHub.</p>';
    return;
  }
  if(st.configurado){
    caixaConfig.innerHTML=`
      <h3 style="margin:0 0 8px">Configuração</h3>
      <label class="agenda-online-check"><input type="checkbox" id="agendaAutomatico" ${st.automatico?'checked':''} onchange="alternarAgendaAutomatica(this.checked)"> Atualizar a agenda online automaticamente sempre que um evento for salvo</label>
      <p style="margin:8px 0 12px;color:#5b6b63;font-size:13px">Chave configurada em ${escHtml(agendaDataHora(st.configuradoEm))}. Ela fica criptografada neste computador.</p>
      <div class="admin-actions-row">
        <button type="button" class="btn btn-ghost" onclick="mostrarFormularioChaveAgenda()">Trocar chave</button>
        <button type="button" class="btn btn-ghost" onclick="removerChaveAgendaOnline()">Remover chave</button>
      </div>
      <div id="agendaFormChave" style="display:none;margin-top:14px">${formularioChaveAgendaHtml()}</div>`;
  }else{
    caixaConfig.innerHTML=`<h3 style="margin:0 0 8px">Configurar (uma vez só)</h3>${formularioChaveAgendaHtml()}`;
  }
}

function formularioChaveAgendaHtml(){
  return `
    <ol class="agenda-online-passos">
      <li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> (logado na sua conta).</li>
      <li><b>Token name:</b> WIL EVENTOS agenda · <b>Expiration:</b> o maior prazo disponível.</li>
      <li><b>Resource owner:</b> escolha <b>wileventos</b> (a organização, não a sua conta pessoal).</li>
      <li><b>Repository access:</b> <i>Only select repositories</i> → <b>wileventos.github.io</b>.</li>
      <li><b>Permissions → Repository permissions → Contents:</b> <i>Read and write</i>.</li>
      <li>Clique em <b>Generate token</b>, copie a chave (começa com <code>github_pat_</code>) e cole abaixo.</li>
    </ol>
    <p style="margin:0 0 10px;color:#5b6b63;font-size:13px">Se o GitHub disser que a chave aguarda aprovação, aprove em <a href="https://github.com/organizations/wileventos/settings/personal-access-token-requests" target="_blank" rel="noopener">configurações da organização → Personal access tokens</a>.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="password" id="agendaToken" autocomplete="off" spellcheck="false" placeholder="github_pat_…" style="flex:1 1 320px;min-width:0">
      <button type="button" class="btn btn-primary" id="btnAgendaSalvarChave" onclick="salvarChaveAgendaOnline()">Salvar e testar</button>
    </div>
    <p id="agendaChaveMsg" style="margin:8px 0 0;font-size:13px" aria-live="polite"></p>`;
}
function mostrarFormularioChaveAgenda(){ const f=document.getElementById('agendaFormChave'); if(f) f.style.display='block'; document.getElementById('agendaToken')?.focus(); }

async function salvarChaveAgendaOnline(){
  if(typeof usuarioEhMaster==='function'&&!usuarioEhMaster()){ alert('Somente o Administrador Master pode configurar a agenda online.'); return; }
  const campo=document.getElementById('agendaToken');
  const msg=document.getElementById('agendaChaveMsg');
  const botao=document.getElementById('btnAgendaSalvarChave');
  const token=String(campo?.value||'').trim();
  if(!token){ if(msg) msg.textContent='Cole a chave do GitHub.'; return; }
  if(botao){ botao.disabled=true; botao.textContent='Testando…'; }
  if(msg){ msg.style.color='#5b6b63'; msg.textContent='Conferindo a chave com o GitHub…'; }
  try{
    const r=await window.wilEventosDesktop.agendaConfigurar({token});
    if(!r?.ok) throw new Error(r?.erro||'Não foi possível salvar a chave.');
    if(campo) campo.value='';
    if(typeof registrarAuditoria==='function') await registrarAuditoria('Agenda online configurada','Agenda online','Chave do GitHub salva');
    if(msg) msg.textContent='Chave aceita. Publicando a agenda…';
    const p=await publicarAgendaOnline({forcar:true});
    if(!p?.ok) throw new Error(`A chave foi salva, mas a publicação falhou: ${p?.erro||'erro desconhecido'}`);
    alert('Agenda online configurada e publicada. Em 1 a 2 minutos as datas aparecem em wileventos.com.br.');
  }catch(erro){
    if(msg){ msg.style.color='#a12a1c'; msg.textContent=erro.message||String(erro); }
    if(botao){ botao.disabled=false; botao.textContent='Salvar e testar'; }
    return;
  }
  atualizarPainelAgendaOnline();
}

async function removerChaveAgendaOnline(){
  if(typeof usuarioEhMaster==='function'&&!usuarioEhMaster()){ alert('Somente o Administrador Master pode alterar a agenda online.'); return; }
  if(!confirm('Remover a chave do GitHub deste computador?\n\nA página continua no ar com as últimas datas enviadas, mas deixa de ser atualizada.')) return;
  await window.wilEventosDesktop.agendaRemover();
  if(typeof registrarAuditoria==='function') await registrarAuditoria('Chave da agenda online removida','Agenda online','');
  atualizarPainelAgendaOnline();
}
async function alternarAgendaAutomatica(ativo){
  await window.wilEventosDesktop.agendaAutomatico(!!ativo);
  if(typeof registrarAuditoria==='function') await registrarAuditoria(ativo?'Agenda online automática ligada':'Agenda online automática desligada','Agenda online','');
  if(ativo) publicarAgendaOnline({automatico:true});
  atualizarPainelAgendaOnline();
}
async function atualizarAgendaOnlineAgora(){
  const botao=document.getElementById('btnAgendaAtualizar');
  if(botao){ botao.disabled=true; botao.textContent='Enviando…'; }
  const r=await publicarAgendaOnline({forcar:true});
  if(r?.ok) alert('Agenda enviada. Em 1 a 2 minutos a página mostra as datas atualizadas.');
  else if(!r?.ocupado) alert(`Não foi possível atualizar a agenda online.\n\n${r?.erro||''}`);
  atualizarPainelAgendaOnline();
}
async function copiarLinkAgendaOnline(botao){
  const texto='Confira as datas disponíveis do WIL EVENTOS e solicite seu orçamento: https://wileventos.com.br';
  const ok=typeof copiarTextoWhatsappDireto==='function'?await copiarTextoWhatsappDireto(texto,null):false;
  if(ok&&botao){ const t=botao.textContent; botao.textContent='✓ Link copiado'; setTimeout(()=>{botao.textContent=t;},2000); }
}

// ---------- Colar solicitação (mensagem enviada pela agenda online) ----------
const SOLICITACAO_CAMPOS={
  'data':'data','inicio':'inicio','termino':'fim','tipo de evento':'tipo','nome':'nome','cpf':'cpf',
  'telefone':'telefone','endereco':'endereco','numero':'numero','bairro':'bairro','cep':'cep','observacoes':'obs',
  'periodo':'periodo','valor estimado':'valorEstimado','valor da locacao':'valorLocacao','desconto':'desconto','total':'total'
};
function solValor(v){ let x=String(v||'').replace(/[^\d,.-]/g,''); if(x.includes(',')) x=x.replace(/\./g,'').replace(',','.'); const n=parseFloat(x); return Number.isFinite(n)&&n>=0?Math.round(n*100)/100:0; }
function solDigitos(v,max){ return String(v||'').replace(/\D/g,'').slice(0,max); }
function solTexto(v,max,proibido){ return String(v||'').replace(proibido,'').replace(/\s{2,}/g,' ').trim().slice(0,max); }
function solHora(v){ const d=solDigitos(v,4); return d.length>2?d.slice(0,2)+':'+d.slice(2):d; }
// Mesmas travas da página pública.
const SOLICITACAO_MASCARA={
  nome:v=>solTexto(v,80,/[^A-Za-zÀ-ÖØ-öø-ÿ' -]/g),
  cpf:v=>{ const d=solDigitos(v,11); return d.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/,'$1.$2.$3').replace(/\.(\d{3})(\d)/,'.$1-$2'); },
  telefone:v=>{ const d=solDigitos(v,11); if(d.length<=2) return d.length?'('+d:''; if(d.length<=6) return '('+d.slice(0,2)+') '+d.slice(2); if(d.length<=10) return '('+d.slice(0,2)+') '+d.slice(2,6)+'-'+d.slice(6); return '('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7); },
  endereco:v=>solTexto(v,100,/[^0-9A-Za-zÀ-ÖØ-öø-ÿ'.,º°ª\/ -]/g),
  numero:v=>String(v||'').toUpperCase().replace(/[^0-9A-Z\/ -]/g,'').trim().slice(0,8),
  cep:v=>{ const d=solDigitos(v,8); return d.length>5?d.slice(0,5)+'-'+d.slice(5):d; },
  bairro:v=>solTexto(v,60,/[^0-9A-Za-zÀ-ÖØ-öø-ÿ'. -]/g),
  tipo:v=>solTexto(v,60,/[^0-9A-Za-zÀ-ÖØ-öø-ÿ'.,&\/ -]/g),
  inicio:solHora, fim:solHora,
  obs:v=>String(v||'').replace(/[<>]/g,'').trim().slice(0,300)
};
function solCpfValido(c){
  const d=solDigitos(c,11); if(d.length!==11||/^(\d)\1{10}$/.test(d)) return false;
  const dv=t=>{ let s=0; for(let i=0;i<t;i++) s+=Number(d[i])*(t+1-i); const r=(s*10)%11; return r===10?0:r; };
  return dv(9)===Number(d[9])&&dv(10)===Number(d[10]);
}
function solHoraValida(h){ const m=/^(\d{2}):(\d{2})$/.exec(h||''); return !!m&&Number(m[1])<24&&Number(m[2])<60; }

function lerSolicitacaoWhatsapp(texto){
  const bruto={}, adicionais=[]; let orcamento='';
  String(texto||'').replace(/\r/g,'').split('\n').forEach(linha=>{
    const limpa=linha.replace(/[*_~]/g,'').trim();
    const mo=/ORÇAMENTO WIL EVENTOS N[ºo°]\s*([0-9A-Z-]{6,20})/i.exec(limpa);
    if(mo){ orcamento=mo[1].toUpperCase(); return; }
    const m=/^([^:]{2,30}):\s*(.*)$/.exec(limpa);
    if(!m) return;
    const nomeChave=agendaNormalizarStatus(m[1]).replace(/[^a-z ]/g,'').replace(/\s+/g,' ').trim();
    if(nomeChave==='adicional'){
      const partes=m[2].split('|').map(x=>x.trim());
      const desc=solTexto(partes[0],40,/[^0-9A-Za-zÀ-ÖØ-öø-ÿ'.,&\/()+ -]/g);
      if(desc&&adicionais.length<20) adicionais.push({desc,qtd:Math.max(1,Math.min(20,parseInt(partes[1],10)||1)),valor:solValor(partes[2])});
      return;
    }
    const chave=SOLICITACAO_CAMPOS[nomeChave];
    if(chave&&bruto[chave]===undefined) bruto[chave]=m[2].trim();
  });
  const d={};
  Object.keys(SOLICITACAO_MASCARA).forEach(k=>{ d[k]=SOLICITACAO_MASCARA[k](bruto[k]||''); });
  const md=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(bruto.data||'').trim());
  let dataISO='';
  if(md){
    const iso=`${md[3]}-${md[2]}-${md[1]}`, t=new Date(`${iso}T12:00:00`);
    if(!Number.isNaN(t.getTime())&&agendaDataLocalISO(t)===iso) dataISO=iso;
  }
  return {dados:d,dataISO,reconhecida:Object.keys(bruto).length>=6,orcamento,adicionais,
    periodo:solTexto(bruto.periodo||'',60,/[^0-9A-Za-zÀ-ÖØ-öø-ÿ()+ -]/g),
    valorEstimado:solValor(bruto.valorEstimado),valorLocacao:solValor(bruto.valorLocacao),desconto:solValor(bruto.desconto),total:solValor(bruto.total)};
}

function validarSolicitacao(s){
  const d=s.dados, e={};
  const opcional=!!s.orcamento;
  if(!s.dataISO) e.data='Data ausente ou incompleta.';
  else if(s.dataISO<agendaDataLocalISO(new Date())) e.data='Esta data já passou.';
  if(!d.nome) e.nome='Nome ausente.';
  else if(d.nome.split(/\s+/).filter(p=>p.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g,'').length>=2).length<2) e.nome='Falta o sobrenome.';
  // No orçamento feito pelo celular, CPF/endereço podem vir vazios (completados depois); se vierem, têm de estar completos.
  const cpf=solDigitos(d.cpf,11);
  if(!cpf){ if(!opcional) e.cpf='CPF ausente.'; } else if(cpf.length<11) e.cpf='CPF incompleto.'; else if(!solCpfValido(cpf)) e.cpf='CPF inválido.';
  const tel=solDigitos(d.telefone,11);
  if(!tel) e.telefone='Telefone ausente.'; else if(tel.length<10) e.telefone='Telefone incompleto.';
  if(!d.endereco){ if(!opcional) e.endereco='Endereço ausente.'; } else if(d.endereco.length<3) e.endereco='Endereço incompleto.';
  if(!d.numero&&!opcional) e.numero='Número ausente.';
  const cep=solDigitos(d.cep,8);
  if(!cep){ if(!opcional) e.cep='CEP ausente.'; } else if(cep.length<8) e.cep='CEP incompleto.';
  if(!d.bairro){ if(!opcional) e.bairro='Bairro ausente.'; } else if(d.bairro.length<2) e.bairro='Bairro incompleto.';
  if(!d.tipo){ if(!opcional) e.tipo='Tipo de evento ausente.'; } else if(d.tipo.length<3) e.tipo='Tipo de evento incompleto.';
  if(!solHoraValida(d.inicio)) e.inicio=d.inicio?'Horário de início incompleto ou inválido.':'Horário de início ausente.';
  if(!solHoraValida(d.fim)) e.fim=d.fim?'Horário de término incompleto ou inválido.':'Horário de término ausente.';
  return e;
}

let solicitacaoLida=null;
function abrirColarSolicitacao(){
  solicitacaoLida=null;
  const t=document.getElementById('solicitacaoTexto'); if(t) t.value='';
  const r=document.getElementById('solicitacaoResultado'); if(r) r.innerHTML='';
  const b=document.getElementById('btnCriarOrcamentoSolicitacao'); if(b) b.disabled=true;
  document.getElementById('overlaySolicitacao')?.classList.add('open');
  setTimeout(()=>t?.focus(),50);
}
function fecharColarSolicitacao(){ document.getElementById('overlaySolicitacao')?.classList.remove('open'); }

const SOLICITACAO_ROTULOS=[['data','Data'],['inicio','Início'],['fim','Término'],['tipo','Tipo de evento'],['nome','Nome'],['cpf','CPF'],['telefone','Telefone'],['endereco','Endereço'],['numero','Número'],['bairro','Bairro'],['cep','CEP'],['obs','Observações']];
function analisarSolicitacaoColada(){
  const texto=document.getElementById('solicitacaoTexto')?.value||'';
  const caixa=document.getElementById('solicitacaoResultado');
  const botao=document.getElementById('btnCriarOrcamentoSolicitacao');
  solicitacaoLida=null; if(botao) botao.disabled=true;
  if(!caixa) return;
  if(!texto.trim()){ caixa.innerHTML=''; return; }
  const s=lerSolicitacaoWhatsapp(texto);
  if(!s.reconhecida){ caixa.innerHTML='<div class="sol-erro-geral">Não reconheci uma solicitação da agenda online nem um orçamento neste texto. Copie a mensagem inteira.</div>'; return; }
  const erros=validarSolicitacao(s);
  const valor=k=>k==='data'?(s.dataISO?formatDateBR(s.dataISO):''):s.dados[k];
  const extras=[];
  if(s.orcamento) extras.push(['Orçamento',`Nº ${s.orcamento}`]);
  if(s.periodo) extras.push(['Período',s.periodo]);
  if(s.valorLocacao) extras.push(['Valor da locação',fmtMoney(s.valorLocacao)]);
  else if(s.valorEstimado) extras.push(['Valor estimado',fmtMoney(s.valorEstimado)]);
  s.adicionais.forEach(a=>extras.push(['Adicional',`${a.desc} — ${a.qtd} × ${fmtMoney(a.valor)}`]));
  if(s.desconto) extras.push(['Desconto',`– ${fmtMoney(s.desconto)}`]);
  if(s.total) extras.push(['Total',fmtMoney(s.total)]);
  const linhasExtras=extras.map(([r,v])=>`<tr><th>${escHtml(r)}</th><td>${escHtml(v)}</td></tr>`).join('');
  const linhas=SOLICITACAO_ROTULOS.map(([k,r])=>`<tr class="${erros[k]?'sol-linha-erro':''}"><th>${r}</th><td>${escHtml(valor(k)||'—')}${erros[k]?`<div class="sol-msg">${escHtml(erros[k])}</div>`:''}</td></tr>`).join('');
  const naData=s.dataISO?(events||[]).filter(ev=>eventoOcupaData(ev,s.dataISO)&&agendaNormalizarStatus(ev.status)!=='cancelado'):[];
  const avisoData=naData.length?`<div class="sol-aviso">Já existe ${naData.length===1?'um evento':naData.length+' eventos'} nesta data: ${naData.map(ev=>`${escHtml(ev.cliente||'Sem nome')} (${escHtml(ev.status||'')})`).join(', ')}.</div>`:'';
  const nErros=Object.keys(erros).length;
  caixa.innerHTML=`${avisoData}<table class="sol-tabela">${linhas}${linhasExtras}</table>${nErros?`<div class="sol-erro-geral">${nErros===1?'1 informação precisa':nErros+' informações precisam'} ser corrigida(s) com o cliente antes de criar o orçamento.</div>`:'<div class="sol-ok">Tudo certo. Clique em “Criar orçamento” e preencha os valores.</div>'}`;
  if(!nErros){ solicitacaoLida=s; if(botao) botao.disabled=false; }
}

function criarOrcamentoDaSolicitacao(){
  const s=solicitacaoLida;
  if(!s||Object.keys(validarSolicitacao(s)).length) return;
  fecharColarSolicitacao();
  openEventModal();
  const d=s.dados;
  const definir=(id,v)=>{ const el=document.getElementById(id); if(el) el.value=v; return el; };
  definir('fData',s.dataISO); sincronizarDataVisivel('fData');
  definir('fCliente',d.nome);
  const cpf=definir('fCpf',d.cpf); if(cpf&&typeof mascaraCPF==='function') mascaraCPF(cpf);
  const tel=definir('fTelefone',d.telefone); if(tel&&typeof mascaraTelefone==='function') mascaraTelefone(tel);
  definir('fEndereco',d.endereco);
  definir('fNumero',d.numero);
  definir('fBairro',d.bairro);
  const cep=definir('fCep',d.cep); if(cep&&typeof mascaraCEP==='function') mascaraCEP(cep);
  definir('fTipo',d.tipo);
  definir('fHoraInicio',d.inicio);
  definir('fHoraFim',d.fim);
  definir('fStatus','Orçamento');
  // Valores: locação (menos o desconto) e adicionais vindos do orçamento do celular; senão, o valor estimado da agenda.
  const locacao=s.valorLocacao||s.valorEstimado||0;
  const aluguel=Math.max(0,Math.round((locacao-(s.desconto||0))*100)/100);
  if(aluguel>0){ const campo=definir('fTotal',fmtMoney(aluguel)); campo?.dispatchEvent(new Event('input',{bubbles:true})); campo?.dispatchEvent(new Event('blur',{bubbles:true})); }
  if(s.adicionais.length){
    const caixa=document.getElementById('locacoesContainer');
    if(caixa) caixa.innerHTML='';
    s.adicionais.forEach(a=>addLocacaoRow(a.qtd>1?`${a.desc} (${a.qtd}×)`:a.desc,Math.round(a.qtd*a.valor*100)/100));
  }
  if(typeof atualizarValoresContrato==='function') atualizarValoresContrato();
  const notas=[d.obs];
  if(s.orcamento) notas.push(`Orçamento Nº ${s.orcamento} feito ${/^WIL-/.test(s.orcamento)?'pelo cliente no site':'pelo celular'}${s.desconto?` (locação ${fmtMoney(locacao)} com desconto de ${fmtMoney(s.desconto)})`:''}.`);
  else notas.push(`Solicitação recebida pela agenda online em ${formatDateBR(agendaDataLocalISO(new Date()))}${s.periodo?` — ${s.periodo}`:''}.`);
  definir('fObs',notas.filter(Boolean).join('\n'));
  if(typeof atualizarVencimentoSaldoAutomatico==='function') atualizarVencimentoSaldoAutomatico();
  const titulo=document.getElementById('modalEventoTitle'); if(titulo) titulo.textContent=s.orcamento?`Novo orçamento — Nº ${s.orcamento}`:'Novo orçamento — agenda online';
  if(typeof registrarAuditoria==='function') registrarAuditoria('Solicitação da agenda online lida','Evento',`${d.nome} — ${formatDateBR(s.dataISO)}`);
  setTimeout(()=>document.getElementById('fTotal')?.focus(),80);
  solicitacaoLida=null;
}

// ---------- Administração → Agenda online → Preços e horários ----------
function agendaOpcoesHora(sel,min=0,max=30){
  let h='';
  for(let x=min;x<=max;x++) h+=`<option value="${x}" ${x===sel?'selected':''}>${String(x%24).padStart(2,'0')}h${x>=24?' (dia seguinte)':''}</option>`;
  return h;
}
function agendaCampoDinheiro(id,valor){ return `<input type="text" inputmode="decimal" id="${id}" value="${Number(valor||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}" style="width:110px">`; }
function renderizarPrecosAgenda(st){
  const caixa=document.getElementById('agendaOnlinePrecos');
  if(!caixa||typeof WilPrecos==='undefined') return;
  const c=WilPrecos.normalizar(st?.precos);
  const ex=c.atalhos.map(a=>`${escHtml(a.nome)} ${WilPrecos.hh(a.ini)}–${WilPrecos.hh(a.fim)}: <b>${escHtml(WilPrecos.brl(WilPrecos.calcular(c,a.ini,a.fim).total))}</b>`).join(' · ');
  caixa.innerHTML=`
    <h3 style="margin:0 0 4px">Preços e horários</h3>
    <p style="margin:0 0 12px;color:#5b6b63;font-size:13px">Usados no calendário online e no link de orçamento. O cliente escolhe início e término; paga a soma das horas, nunca menos que o mínimo, e no máximo o valor do dia inteiro dentro da janela.</p>
    <div class="agenda-precos-grid">
      <label>Valor mínimo (R$)${agendaCampoDinheiro('apMinimo',c.valorMinimo)}</label>
      <label>Dia inteiro: valor máximo (R$)${agendaCampoDinheiro('apTeto',c.tetoDiaInteiro)}</label>
      <label>Dia inteiro: de <select id="apJanelaIni">${agendaOpcoesHora(c.janelaInicio)}</select></label>
      <label>até <select id="apJanelaFim">${agendaOpcoesHora(c.janelaFim)}</select></label>
      <label>Início mais cedo <select id="apLimIni">${agendaOpcoesHora(c.limiteInicio,0,23)}</select></label>
      <label>Término mais tarde <select id="apLimFim">${agendaOpcoesHora(c.limiteFim,1,30)}</select></label>
      <label>Duração mínima (horas)<input type="number" id="apDuracao" min="1" max="24" value="${c.duracaoMinima}" style="width:90px"></label>
    </div>
    <h4 style="margin:14px 0 6px">Valor da hora por faixa</h4>
    <div id="apFaixas">${c.faixas.map((f,i)=>`<div class="agenda-precos-linha"><span>Das</span><select data-fx="ini" data-i="${i}">${agendaOpcoesHora(f.ini)}</select><span>às</span><select data-fx="fim" data-i="${i}">${agendaOpcoesHora(f.fim)}</select><span>R$</span>${agendaCampoDinheiro('apFx'+i,f.valor)}<span>por hora</span></div>`).join('')}</div>
    <h4 style="margin:14px 0 6px">Atalhos (horários mais pedidos)</h4>
    <div id="apAtalhos">${c.atalhos.map((a,i)=>`<div class="agenda-precos-linha"><input type="text" maxlength="20" id="apAtNome${i}" value="${escHtml(a.nome)}" style="width:140px"><span>das</span><select id="apAtIni${i}">${agendaOpcoesHora(a.ini)}</select><span>às</span><select id="apAtFim${i}">${agendaOpcoesHora(a.fim)}</select></div>`).join('')}</div>
    <h4 style="margin:14px 0 6px">Adicionais que o cliente pode escolher no site</h4>
    <p style="margin:0 0 6px;color:#5b6b63;font-size:13px">Ex.: Pula-pula, Cama elástica, Freezer extra. O valor é por unidade. Deixe vazio para não oferecer.</p>
    <div id="apAdicionais">${[...c.adicionais,{nome:'',valor:0}].slice(0,8).map((a,i)=>`<div class="agenda-precos-linha"><input type="text" maxlength="30" id="apAdNome${i}" value="${escHtml(a.nome)}" placeholder="Nome do adicional" style="width:200px"><span>R$</span>${agendaCampoDinheiro('apAdValor'+i,a.valor)}</div>`).join('')}</div>
    <button type="button" class="btn btn-ghost" style="margin-top:6px" onclick="adicionarLinhaAdicionalAgenda()">+ Mais um adicional</button>
    <p style="margin:12px 0 8px;font-size:13px">Hoje: ${ex}</p>
    <p id="apMsg" style="margin:0 0 10px;font-size:13px" aria-live="polite"></p>
    <div class="admin-actions-row">
      <button type="button" class="btn btn-primary" onclick="salvarPrecosAgenda()">Salvar e publicar</button>
      <button type="button" class="btn btn-ghost" onclick="restaurarPrecosAgenda()">Voltar ao padrão</button>
    </div>`;
}
function adicionarLinhaAdicionalAgenda(){
  const box=document.getElementById('apAdicionais'); if(!box) return; const i=box.children.length; if(i>=8) return;
  box.insertAdjacentHTML('beforeend',`<div class="agenda-precos-linha"><input type="text" maxlength="30" id="apAdNome${i}" placeholder="Nome do adicional" style="width:200px"><span>R$</span>${agendaCampoDinheiro('apAdValor'+i,0)}</div>`);
}
function lerPrecosDaTela(){
  const num=id=>{ const v=String(document.getElementById(id)?.value||'').replace(/[^\d,.]/g,''); const x=v.includes(',')?v.replace(/\./g,'').replace(',','.'):v; return Number(x)||0; };
  const sel=id=>Number(document.getElementById(id)?.value);
  const faixas=[...document.querySelectorAll('#apFaixas .agenda-precos-linha')].map((l,i)=>({ini:Number(l.querySelector('[data-fx="ini"]').value),fim:Number(l.querySelector('[data-fx="fim"]').value),valor:num('apFx'+i)}));
  const atalhos=[...document.querySelectorAll('#apAtalhos .agenda-precos-linha')].map((_l,i)=>({nome:String(document.getElementById('apAtNome'+i)?.value||'').trim(),ini:sel('apAtIni'+i),fim:sel('apAtFim'+i)}));
  const adicionais=[...document.querySelectorAll('#apAdicionais .agenda-precos-linha')].map((_l,i)=>({nome:String(document.getElementById('apAdNome'+i)?.value||'').trim(),valor:num('apAdValor'+i)})).filter(x=>x.nome&&x.valor>0);
  return {valorMinimo:num('apMinimo'),tetoDiaInteiro:num('apTeto'),janelaInicio:sel('apJanelaIni'),janelaFim:sel('apJanelaFim'),limiteInicio:sel('apLimIni'),limiteFim:sel('apLimFim'),duracaoMinima:Number(document.getElementById('apDuracao')?.value),faixas,atalhos,adicionais};
}
async function salvarPrecosAgenda(){
  const msg=document.getElementById('apMsg');
  const p=lerPrecosDaTela();
  const n=WilPrecos.normalizar(p);
  // Se a normalização mudou algo, havia valor inválido: avisa em vez de salvar outra coisa.
  if(JSON.stringify(n)!==JSON.stringify(p)){
    if(msg){ msg.style.color='#a12a1c'; msg.textContent='Confira os valores: as faixas precisam ser seguidas (uma começa onde a outra termina) e cobrir do início mais cedo ao término mais tarde; os atalhos precisam de nome e de término depois do início; a duração mínima precisa caber entre os limites.'; }
    return;
  }
  const r=await window.wilEventosDesktop.agendaDefinirPrecos(n);
  if(!r?.ok){ if(msg){ msg.style.color='#a12a1c'; msg.textContent=r?.erro||'Não foi possível salvar.'; } return; }
  if(typeof registrarAuditoria==='function') await registrarAuditoria('Preços da agenda online alterados','Agenda online',`Mínimo ${WilPrecos.brl(n.valorMinimo)} · teto ${WilPrecos.brl(n.tetoDiaInteiro)}`);
  const pub=await publicarAgendaOnline({forcar:true});
  if(msg){ msg.style.color=pub?.ok?'#0f5a46':'#a12a1c'; msg.textContent=pub?.ok?'Preços salvos e publicados. Em 1 a 2 minutos a página e o link de orçamento usam os valores novos.':`Preços salvos neste computador, mas não publicados agora: ${pub?.erro||'agenda online não configurada'}. O sistema tenta de novo sozinho.`; }
  atualizarPainelAgendaOnline();
}
async function restaurarPrecosAgenda(){
  if(!confirm('Voltar os preços e horários para o padrão (mínimo R$ 700, dia inteiro R$ 1.200, horas a R$ 70/100/120)?')) return;
  await window.wilEventosDesktop.agendaDefinirPrecos(WilPrecos.PADRAO);
  await publicarAgendaOnline({forcar:true});
  atualizarPainelAgendaOnline();
}

