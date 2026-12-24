// Fase 2 — Celular: envia o resumo dos eventos para a nuvem e importa o que o celular lançou.
// Pagamentos do celular entram sozinhos (mesmas regras do sistema). Reservas pedidas pelo
// celular ficam na lista "Reservas do celular" para você conferir e salvar como Orçamento.
let celularPedidosPendentes=[];
let celularEnvioTimer=null, celularCicloTimer=null, celularEmCiclo=false;
const CELULAR_EMPRESA={nome:'WIL EVENTOS',cnpj:'50.135.850/0001-75',endereco:'Avenida Giovane Prado, 4066, Bairro Satélite',cidade:'CEP: 64059-250 — Teresina-PI',responsavel:'WILSTEFANIA DE OLIVEIRA SANTOS',cpfResponsavel:(window.__wilEmpresaCpf||''),contato:'61 9 9248-8447',pix:'wilstefaniaoliveira@gmail.com'};

function resumoEventoNuvem(ev){
  if(typeof normalizarPagamentosEvento==='function') normalizarPagamentosEvento(ev);
  const pag=(ev.pagamentos||[]).map(p=>({id:String(p.id||''),valor:Number(p.valor||0),data:String(p.data||''),forma:String(p.forma||''),tipo:String(p.tipo||'Pagamento')}));
  return {
    id:ev.id,
    publico:{data:ev.data||'',dataFim:ev.dataFim||'',horaInicio:ev.horaInicio||'',horaFim:ev.horaFim||'',tipo:ev.tipo||'',status:ev.status||'',
      total:Number(totalContrato(ev)||0),pago:Number(valorPago(ev)||0),saldo:Number(saldoPagamento(ev)||0),
      vencimentoSaldo:(typeof vencimentoSaldo==='function'?vencimentoSaldo(ev):ev.vencimentoSaldo)||'',
      contratoAssinado:!!ev.contratoAssinaturaEletronica?.assinadoEm,pagamentos:pag},
    pessoal:{cliente:ev.cliente||'',cpf:ev.cpf||'',telefone:ev.telefone||'',endereco:ev.endereco||'',numero:ev.numero||'',bairro:ev.bairro||'',cep:ev.cep||'',obs:String(ev.obs||'').slice(0,500)}
  };
}
async function enviarEventosNuvem(){
  if(!window.wilEventosDesktop?.syncEnviar)return null;
  const st=await window.wilEventosDesktop.syncStatus(); if(!st.configurado)return null;
  const lista=(events||[]).filter(ev=>ev&&ev.id&&ev.data).map(resumoEventoNuvem);
  return await window.wilEventosDesktop.syncEnviar(lista);
}
function agendarEnvioNuvem(){ clearTimeout(celularEnvioTimer); celularEnvioTimer=setTimeout(()=>enviarEventosNuvem().catch(()=>{}),5000); }

// Importa pagamentos lançados no celular; guarda reservas para conferência.
async function cicloCelular(){
  if(celularEmCiclo||!window.wilEventosDesktop?.syncPendentes||typeof usuarioAtual==='undefined'||!usuarioAtual)return;
  celularEmCiclo=true;
  try{
    const st=await window.wilEventosDesktop.syncStatus(); if(!st.configurado)return;
    const p=await window.wilEventosDesktop.syncPendentes(); if(!p.ok)return;
    const confirmados=[];let alterou=false;
    for(const l of p.lancamentos||[]){
      const ev=events.find(e=>e.id===l.eventoId); if(!ev)continue;
      const idPag=`cel_${l.id}`;
      if(typeof normalizarPagamentosEvento==='function') normalizarPagamentosEvento(ev);
      if(!(ev.pagamentos||[]).some(x=>x.id===idPag)){
        const valor=Math.round(Number(l.valor||0)*100)/100;
        if(!(valor>0)||!/^\d{4}-\d{2}-\d{2}$/.test(String(l.data||'')))continue;
        ev.pagamentos.push({id:idPag,data:l.data,valor,forma:String(l.forma||''),tipo:'Pagamento (celular)',usuarioNome:'Celular'});
        normalizarPagamentosEvento(ev);
        ev.dataUltimoPagamento=l.data; if(l.forma)ev.formaPagamento=l.forma;
        if(typeof registrarHistorico==='function')registrarHistorico(ev,`Pagamento lançado pelo celular em ${formatDateBR(l.data)}: ${fmtMoney(valor)}. Total pago: ${fmtMoney(valorPago(ev))}.`);
        try{await registrarAuditoria('Pagamento registrado','Evento',`${ev.cliente} — ${fmtMoney(valor)} (celular)`);}catch(_e){}
        alterou=true;
      }
      confirmados.push(l.id);
    }
    if(alterou){await persistEventos();if(typeof renderAll==='function')renderAll();else if(typeof renderEventos==='function')renderEventos();}
    if(confirmados.length)await window.wilEventosDesktop.syncConfirmar({lancamentos:confirmados});
    const antes=celularPedidosPendentes.length;
    celularPedidosPendentes=(p.pedidos||[]).filter(x=>x&&x.id&&x.data);
    await importarOrcamentosCelular();
    const reservas=celularPedidosPendentes.filter(x=>x.tipo!=='orcamento');
    if(reservas.length&&celularPedidosPendentes.length>antes&&typeof adminToast==='function')adminToast(`📱 ${reservas.length} reserva(s) pedida(s) pelo celular. Veja em Hoje.`);
    if(alterou&&typeof adminToast==='function')adminToast('📱 Pagamento lançado pelo celular importado.');
    if(typeof adminSectionAtual!=='undefined'&&adminSectionAtual==='celular')atualizarPainelCelular();
  }catch(e){console.error('Celular:',e);}
  finally{celularEmCiclo=false;}
}
// Orçamento feito no celular (app ou link de orçamento com a conta logada): entra sozinho como Orçamento,
// pelo mesmo caminho do "Colar solicitação". Se algo não fechar, fica em Hoje para abrir na mão.
const celularOrcamentosComProblema=new Set();
async function importarOrcamentosCelular(){
  const lista=celularPedidosPendentes.filter(p=>p.tipo==='orcamento'&&p.resumo&&!celularOrcamentosComProblema.has(p.id));
  if(!lista.length)return;
  if(document.getElementById('overlayEvento')?.classList.contains('open'))return; // não atrapalha quem está digitando
  for(const p of lista){
    const campo=document.getElementById('solicitacaoTexto'); if(!campo||typeof analisarSolicitacaoColada!=='function')return;
    campo.value=p.resumo; analisarSolicitacaoColada();
    if(typeof solicitacaoLida==='undefined'||!solicitacaoLida){celularOrcamentosComProblema.add(p.id);continue;}
    const confirmar=window.confirm, alertar=window.alert; let recusa='';
    window.confirm=()=>true; window.alert=(m)=>{recusa=String(m||'');};
    const antes=events.length;
    try{ criarOrcamentoDaSolicitacao(); await saveEvent({preventDefault(){}}); }catch(e){recusa=e.message||String(e);}
    finally{ window.confirm=confirmar; window.alert=alertar; }
    if(events.length>antes&&!recusa){
      const r=await window.wilEventosDesktop.syncConfirmar({pedidos:[p.id]});
      if(r.ok)celularPedidosPendentes=celularPedidosPendentes.filter(x=>x.id!==p.id);
      const ev=events[events.length-1]; if(ev&&typeof registrarHistorico==='function'){registrarHistorico(ev,`Orçamento Nº ${p.numeroOrcamento||''} feito pelo celular e importado sozinho.`);if(/^WIL-/.test(String(p.numeroOrcamento||'')))window.wilEventosDesktop?.syncMarcarStatusSite?.(p.numeroOrcamento,'recebido')?.catch?.(()=>{});await persistEventos();}
      if(typeof wilAviso==='function')wilAviso('Orçamento do celular adicionado',{detalhe:`${p.cliente||'Cliente'} · ${formatDateBR(p.data)} · ${fmtMoney(Number(p.total||0))}`});
    }else{
      celularOrcamentosComProblema.add(p.id);
      if(typeof closeEventModal==='function')closeEventModal();
    }
  }
  if(typeof renderAll==='function')renderAll(); else if(typeof renderEventos==='function')renderEventos();
}
function iniciarCicloCelular(){ clearInterval(celularCicloTimer); celularCicloTimer=setInterval(()=>cicloCelular(),120000); setTimeout(()=>{cicloCelular();agendarEnvioNuvem();},4000); }

// Abre o cadastro já preenchido como Orçamento; a importação é confirmada quando o evento é salvo.
let celularPedidoEmAberto=null;
function abrirPedidoCelular(id){
  const p=celularPedidosPendentes.find(x=>x.id===id);if(!p)return;
  celularPedidoEmAberto=id;
  openEventModal();
  const definir=(i,v)=>{const el=document.getElementById(i);if(el){el.value=v||'';el.dispatchEvent(new Event('input',{bubbles:true}));}return el;};
  definir('fData',p.data); if(typeof sincronizarDataVisivel==='function')sincronizarDataVisivel('fData');
  definir('fCliente',p.cliente); definir('fCpf',p.cpf); definir('fTelefone',p.telefone);
  definir('fHoraInicio',p.horaInicio); definir('fHoraFim',p.horaFim); definir('fStatus','Orçamento');
  if(Number(p.total)>0){const c=definir('fTotal',fmtMoney(Number(p.total)));c?.dispatchEvent(new Event('blur',{bubbles:true}));}
  definir('fObs',[p.obs,'Reserva pedida pelo celular.'].filter(Boolean).join('\n'));
  if(typeof atualizarValoresContrato==='function')atualizarValoresContrato();
}
async function confirmarPedidoCelularSalvo(){
  if(!celularPedidoEmAberto)return;
  const id=celularPedidoEmAberto;celularPedidoEmAberto=null;
  const r=await window.wilEventosDesktop.syncConfirmar({pedidos:[id]});
  if(r.ok)celularPedidosPendentes=celularPedidosPendentes.filter(x=>x.id!==id);
}

(function instalarCelular(){
  if(typeof persistEventos==='function'){
    const original=persistEventos;
    persistEventos=async function(...a){const r=await original.apply(this,a);try{agendarEnvioNuvem();}catch(_e){}return r;};
  }
  if(typeof saveEvent==='function'){
    const original=saveEvent;
    saveEvent=async function(e){const idsAntes=new Set(events.map(x=>x.id));const r=await original.call(this,e);
      if(celularPedidoEmAberto&&events.some(x=>!idsAntes.has(x.id)))await confirmarPedidoCelularSalvo();return r;};
  }
})();

// ---------- Administração → Celular ----------
function renderAdminCelularInline(){
  return `${adminCabecalho('Celular','App do celular para a Wil e o Weligton: agenda, eventos, pagamentos, reservas e recibos. Nome, CPF, telefone e endereço vão cifrados com a frase-chave da empresa.')}
  <div class="admin-inline-card" id="celularStatus"><p>Carregando…</p></div>
  <div class="admin-inline-card" id="celularPedidos"></div>`;
}
async function atualizarPainelCelular(){
  const box=document.getElementById('celularStatus');if(!box)return;
  const st=await window.wilEventosDesktop.syncStatus();
  if(!st.configurado){
    box.innerHTML=`<h3>Ligar o sistema à nuvem</h3><p>O projeto e o e-mail já vêm preenchidos. Digite a senha do seu login do app e a frase-chave da empresa (a mesma do backup na nuvem).</p>
      <div style="display:grid;gap:8px;max-width:520px">
      <input id="celApiKey" placeholder="Chave da API (começa com AIza)" autocomplete="off" value="AIzaSyB8XrRPAdCFMSlKkxDQNfeXkkFGY5QXD-g">
      <input id="celProjeto" placeholder="ID do projeto (ex.: wil-eventos)" autocomplete="off" value="wil-eventos">
      <input id="celEmail" placeholder="E-mail do login" autocomplete="off" value="weligtonpiresaraujo@gmail.com">
      <input id="celSenha" type="password" placeholder="Senha do login" autocomplete="off">
      <input id="celFrase" type="password" placeholder="Frase-chave da empresa" autocomplete="off">
      <button class="btn btn-primary" onclick="configurarCelular()">Ligar</button>
      <div id="celErro" class="admin-status-box" style="display:none"></div></div>`;
  }else{
    box.innerHTML=`<div class="admin-backup-state ${st.ultimoErro?'admin-backup-error':'admin-backup-ok'}"><div><strong>${st.ultimoErro?'⚠ '+escHtml(st.ultimoErro):'✓ Ligado à nuvem'}</strong><span>Projeto ${escHtml(st.projeto)} · ${escHtml(st.email)}</span></div>
      <div class="admin-backup-meta"><span><b>Último envio</b>${st.ultimoEnvio?escHtml(new Date(st.ultimoEnvio).toLocaleString('pt-BR')):'—'}</span><span><b>Última busca</b>${st.ultimoRecebimento?escHtml(new Date(st.ultimoRecebimento).toLocaleString('pt-BR')):'—'}</span><span><b>Eventos na nuvem</b>${st.eventosEnviados}</span></div></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-primary" onclick="sincronizarCelularAgora()">Sincronizar agora</button><button class="btn btn-ghost" onclick="desligarCelular()">Desligar</button></div>`;
  }
  const pb=document.getElementById('celularPedidos');
  if(pb)pb.innerHTML=`<h3>Reservas pedidas pelo celular</h3>`+(celularPedidosPendentes.length?celularPedidosPendentes.map(p=>`<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e3ebe6;padding:8px 0"><span><b>${escHtml(formatDateBR(p.data))}</b> ${escHtml(p.horaInicio||'')}–${escHtml(p.horaFim||'')} · ${escHtml(p.cliente||'')} ${Number(p.total)>0?'· '+fmtMoney(Number(p.total)):''}</span><button class="btn btn-ghost" onclick="abrirPedidoCelular('${escHtml(p.id)}')">Abrir como Orçamento</button></div>`).join(''):'<p>Nenhuma reserva esperando.</p>');
}
async function configurarCelular(){
  if(!usuarioEhMaster()){alert('Somente o Administrador Master pode ligar o celular.');return;}
  const v=i=>document.getElementById(i)?.value||'';const erro=document.getElementById('celErro');
  erro.style.display='block';erro.textContent='Ligando…';
  const r=await window.wilEventosDesktop.syncConfigurar({apiKey:v('celApiKey'),projectId:v('celProjeto'),email:v('celEmail'),senha:v('celSenha'),frase:v('celFrase'),empresa:CELULAR_EMPRESA});
  if(!r.ok){erro.textContent=r.erro||'Não foi possível ligar.';return;}
  try{await registrarAuditoria('Celular ligado à nuvem','Sistema',v('celProjeto'));}catch(_e){}
  await enviarEventosNuvem();iniciarCicloCelular();atualizarPainelCelular();
}
async function sincronizarCelularAgora(){const e=await enviarEventosNuvem();await cicloCelular();if(e&&!e.ok)alert(e.erro||'Falha ao enviar.');atualizarPainelCelular();}
async function desligarCelular(){if(!usuarioEhMaster()){alert('Somente o Administrador Master pode desligar.');return;}if(!confirm('Desligar este computador da nuvem? O app do celular para de receber atualizações deste PC.'))return;await window.wilEventosDesktop.syncDesconectar();atualizarPainelCelular();}
