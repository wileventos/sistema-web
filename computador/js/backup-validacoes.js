// ---------- BACKUP (JSON) ----------
function exportBackup(){
  const d=new Date(),stamp=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}_${String(d.getHours()).padStart(2,'0')}-${String(d.getMinutes()).padStart(2,'0')}`;
  baixarJson(`backup_wil_eventos_${stamp}.json`,snapshotAtual());
  window.storage.set('ultimoBackup',JSON.stringify({data:new Date().toISOString()})).catch(()=>{});
  setTimeout(()=>{if(typeof renderBackupGestao==='function')renderBackupGestao();},100);
}

async function importBackup(e){
  const file=e.target.files[0];
  if(!file) return;

  const estadoAnterior=snapshotAtual();
  let backupSeguranca=null;

  try{
    const bruto=JSON.parse(await file.text());
    const erro=validarBackupEstrutural(bruto);
    if(erro){
      alert(`Backup inválido: ${erro}`);
      e.target.value='';
      return;
    }

    const migracao=migrarSnapshotControlado(bruto,Number(bruto.schemaVersion||bruto.version||0));
    const diagnostico=diagnosticarIntegridadeDados(migracao.dados);
    if(!diagnostico.ok){
      alert(`Backup inválido: ${diagnostico.problemas.slice(0,8).join(' | ')}`);
      e.target.value='';
      return;
    }

    if(!confirm(
      `O backup possui ${migracao.dados.events.length} evento(s) e ${migracao.dados.despesas.length} despesa(s).\n\n`+
      `Versão de origem: ${migracao.versaoOrigem || 'legada'}.\n`+
      `Versão de destino: ${WIL_DB_SCHEMA_VERSION}.\n\n`+
      `O sistema criará duas cópias dos dados atuais antes da restauração: uma para download e outra dentro da pasta de dados.\n\nContinuar?`
    )){
      e.target.value='';
      return;
    }

    backupSeguranca=await criarBackupSegurancaPersistente('Antes da importação de backup');

    const d=new Date();
    const stamp=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}_${String(d.getHours()).padStart(2,'0')}-${String(d.getMinutes()).padStart(2,'0')}`;
    baixarJson(`backup_antes_da_restauracao_${stamp}.json`,estadoAnterior);

    await aplicarSnapshotMigrado(migracao.dados,{versaoOrigem:migracao.versaoDestino});

    populateCategoriaDatalist();
    renderCategoriaChips();
    renderFuncionarioChips();
    renderEventos();
    renderDespesas();
    renderCalendario();
    renderFinanceiroProfissional();

    const diagnosticoFinal=diagnosticarIntegridadeDados(snapshotAtual());
    if(!diagnosticoFinal.ok){
      throw new Error(`A verificação posterior à importação encontrou problemas: ${diagnosticoFinal.problemas.slice(0,5).join(' | ')}`);
    }

    await salvarMetaBanco({
      ultimaImportacao:new Date().toISOString(),
      backupSegurancaCriadoEm:backupSeguranca?.criadoEm||'',
      ultimoDiagnostico:diagnosticoFinal
    });

    alert('Backup importado e validado com sucesso!');
  }catch(err){
    console.error(err);

    try{
      const restauracao=migrarSnapshotControlado(
        estadoAnterior,
        Number(estadoAnterior.schemaVersion||estadoAnterior.version||WIL_DB_SCHEMA_VERSION)
      );
      const diagnosticoRestauracao=diagnosticarIntegridadeDados(restauracao.dados);
      if(!diagnosticoRestauracao.ok){
        throw new Error(diagnosticoRestauracao.problemas.slice(0,5).join(' | '));
      }

      events=restauracao.dados.events;
      despesas=restauracao.dados.despesas;
      categorias=restauracao.dados.categorias;
      funcionariosCadastrados=restauracao.dados.funcionariosCadastrados;
      fechamentosCaixa=restauracao.dados.fechamentosCaixa;
      events.forEach(normalizarPagamentosEvento);

      await window.storage.set('eventos',JSON.stringify(events));
      await window.storage.set('despesasMensais',JSON.stringify(despesas));
      await window.storage.set('categoriasDespesas',JSON.stringify(categorias));
      await window.storage.set('funcionariosCadastrados',JSON.stringify(funcionariosCadastrados));
      await window.storage.set('fechamentosCaixa',JSON.stringify(fechamentosCaixa));
      await salvarMetaBanco({
        recuperadoAutomaticamenteEm:new Date().toISOString(),
        ultimoDiagnostico:diagnosticoRestauracao
      });

      populateCategoriaDatalist();
      renderCategoriaChips();
      renderFuncionarioChips();
      renderEventos();
      renderDespesas();
      renderCalendario();
      renderFinanceiroProfissional();
      alert(`Não foi possível restaurar o backup. Os dados anteriores foram recuperados automaticamente.\n\n${err.message||err}`);
    }catch(rollbackError){
      console.error('Falha também ao restaurar os dados anteriores:',rollbackError);
      alert('A importação falhou e a recuperação automática também não foi concluída. Use o backup de segurança criado antes da operação.');
    }
  }

  e.target.value='';
}


// ---------- MÁSCARAS DE CPF E TELEFONE ----------


function somenteNumerosData(valor){
  return String(valor||'').replace(/\D/g,'').slice(0,8);
}

function formatarDataDigitada(valor){
  const n=somenteNumerosData(valor);
  if(n.length<=2) return n;
  if(n.length<=4) return n.slice(0,2)+'/'+n.slice(2);
  return n.slice(0,2)+'/'+n.slice(2,4)+'/'+n.slice(4);
}

function dataBRParaISO(valor){
  const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(valor||''));
  if(!m) return '';
  const dia=Number(m[1]), mes=Number(m[2]), ano=Number(m[3]);
  const d=new Date(ano,mes-1,dia);
  const valida=
    ano>=1900 && ano<=9999 &&
    d.getFullYear()===ano &&
    d.getMonth()===mes-1 &&
    d.getDate()===dia;
  if(!valida) return '';
  return `${String(ano).padStart(4,'0')}-${String(mes).padStart(2,'0')}-${String(dia).padStart(2,'0')}`;
}

function dataISOParaBR(valor){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor||''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function sincronizarDataVisivel(id){
  const iso=document.getElementById(id);
  const br=document.getElementById(id+'BR');
  if(!iso || !br) return;
  br.value=dataISOParaBR(iso.value);

  // Ao carregar um evento existente, a data visível recebe o valor por código.
  // Nesse caso o evento "input" não acontece, então é necessário limpar
  // a mensagem de validação antiga deixada pelo campo inicialmente vazio.
  if(br.value){
    br.setCustomValidity('');
  }else if(id!=='fData'&&id!=='dData'){
    br.setCustomValidity('');
  }
}

function aplicarMascaraData(id, obrigatorio=false){
  const iso=document.getElementById(id);
  const br=document.getElementById(id+'BR');
  if(!iso || !br) return;
  if(br.dataset.mascaraDataAplicada==='1') return;
  br.dataset.mascaraDataAplicada='1';

  const atualizar=()=>{
    br.value=formatarDataDigitada(br.value);
    const numeros=somenteNumerosData(br.value);

    if(!numeros.length){
      iso.value='';
      br.setCustomValidity(obrigatorio ? 'Informe a data no formato DD/MM/AAAA.' : '');
      return;
    }

    if(numeros.length<8){
      iso.value='';
      br.setCustomValidity('A data deve possuir 8 números: DD/MM/AAAA.');
      return;
    }

    const convertido=dataBRParaISO(br.value);
    if(!convertido){
      iso.value='';
      br.setCustomValidity('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }

    br.setCustomValidity('');
    const mudou=iso.value!==convertido;
    iso.value=convertido;
    if(mudou){
      iso.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };

  br.addEventListener('beforeinput',(e)=>{
    if(e.inputType && e.inputType.startsWith('delete')) return;
    if(e.data && /\D/.test(e.data)) e.preventDefault();
  });
  br.addEventListener('input',atualizar);
  br.addEventListener('blur',atualizar);
  br.addEventListener('paste',()=>setTimeout(atualizar,0));
  atualizar();
}

function validarCampoData(id, obrigatorio=false){
  const br=document.getElementById(id+'BR');
  const iso=document.getElementById(id);
  if(!br || !iso) return true;

  br.value=formatarDataDigitada(br.value);
  const numeros=somenteNumerosData(br.value);

  if(!numeros.length && !obrigatorio){
    br.setCustomValidity('');
    iso.value='';
    return true;
  }

  if(numeros.length!==8){
    br.setCustomValidity('A data deve possuir 8 números: DD/MM/AAAA.');
    br.reportValidity();
    br.focus();
    return false;
  }

  const convertido=dataBRParaISO(br.value);
  if(!convertido){
    br.setCustomValidity('Informe uma data válida no formato DD/MM/AAAA.');
    br.reportValidity();
    br.focus();
    return false;
  }

  br.setCustomValidity('');
  iso.value=convertido;
  return true;
}

function validarDatasEvento(){
  return validarCampoData('fData',true) &&
         validarCampoData('fDataFim',false) &&
         validarCampoData('fDataPagamento',false) &&
         validarCampoData('fVencimentoSaldo',false);
}


function dataAnteriorISO(dataISO){
  const partes=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dataISO||''));
  if(!partes) return '';
  const data=new Date(Number(partes[1]),Number(partes[2])-1,Number(partes[3]));
  data.setDate(data.getDate()-1);
  return `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,'0')}-${String(data.getDate()).padStart(2,'0')}`;
}
function atualizarVencimentoSaldoAutomatico(){
  const dataEvento=document.getElementById('fData')?.value||'';
  const vencimento=document.getElementById('fVencimentoSaldo');
  if(!vencimento) return;
  vencimento.value=dataAnteriorISO(dataEvento);
  sincronizarDataVisivel('fVencimentoSaldo');
}

function configurarDatas(){
  aplicarMascaraData('fData',true);
  aplicarMascaraData('fDataFim',false);
  aplicarMascaraData('fDataPagamento',false);
  aplicarMascaraData('fVencimentoSaldo',false);
  aplicarMascaraData('dData',true);
  aplicarMascaraData('dDataPagamento',false);

  const dataEvento=document.getElementById('fData');
  if(dataEvento && dataEvento.dataset.vencimentoAutomatico!=='1'){
    dataEvento.dataset.vencimentoAutomatico='1';
    dataEvento.addEventListener('change',atualizarVencimentoSaldoAutomatico);
  }
}

function mascaraCPF(input){
  let v = String(input.value || '').replace(/\D/g,'').slice(0,11);
  if(v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/,'$1.$2.$3-$4');
  else if(v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{0,3})/,'$1.$2.$3');
  else if(v.length > 3) v = v.replace(/(\d{3})(\d{0,3})/,'$1.$2');
  input.value = v;
}
function formatarCEPValor(valor){
  const numeros=String(valor||'').replace(/\D/g,'').slice(0,8);
  return numeros.length>5
    ? numeros.slice(0,5)+'-'+numeros.slice(5)
    : numeros;
}

function mascaraCEP(el){
  if(!el) return;

  const aplicar=()=>{
    el.value=formatarCEPValor(el.value);
    const quantidade=el.value.replace(/\D/g,'').length;
    el.setCustomValidity(
      quantidade===0 || quantidade===8
        ? ''
        : 'O CEP deve possuir exatamente 8 números.'
    );
  };

  // Impede caracteres não numéricos antes mesmo de entrarem no campo.
  el.addEventListener('beforeinput',(e)=>{
    if(e.inputType && e.inputType.startsWith('delete')) return;
    if(e.data && /\D/.test(e.data)) e.preventDefault();
  });

  // Garante o limite também em colagem, preenchimento automático e celular.
  el.addEventListener('input',aplicar);
  el.addEventListener('change',aplicar);
  el.addEventListener('blur',aplicar);
  el.addEventListener('paste',()=>{
    setTimeout(aplicar,0);
  });

  aplicar();
}
function mascaraTelefone(input){
  let v = String(input.value || '').replace(/\D/g,'').slice(0,11);
  if(v.length >= 11) v = v.replace(/(\d{2})(\d)(\d{4})(\d{0,4})/,'($1) $2 $3-$4');
  else if(v.length >= 7) v = v.replace(/(\d{2})(\d)(\d{0,4})(\d{0,4})/,'($1) $2 $3-$4');
  else if(v.length >= 3) v = v.replace(/(\d{2})(\d{0,5})/,'($1) $2');
  input.value = v;
}
function configurarMascaras(){
  const cpf = document.getElementById('fCpf');
  const tel = document.getElementById('fTelefone');
  if(cpf) cpf.addEventListener('input', () => mascaraCPF(cpf));
  if(tel) tel.addEventListener('input', () => mascaraTelefone(tel));
  const sinal=document.getElementById('fSinal');
  if(sinal) sinal.addEventListener('input',()=>{sinal.dataset.entradaManual='1';});
  configurarCamposMonetariosFixos();
}


function parseValorMonetario(valor){
  let texto=String(valor??'').trim();
  if(!texto) return 0;
  texto=texto.replace(/\s/g,'').replace(/R\$/gi,'');
  if(texto.includes(',')){
    texto=texto.replace(/\./g,'').replace(',','.');
  }else if(/^-?\d{1,3}(\.\d{3})+$/.test(texto)){
    // Achado 12: "1.500" (milhar com ponto, sem vírgula) vale R$ 1.500,00, não R$ 1,50.
    texto=texto.replace(/\./g,'');
  }else{
    texto=texto.replace(/[^0-9.-]/g,'');
  }
  const n=Number(texto);
  return Number.isFinite(n)?n:0;
}
function numValue(id){
  const el = document.getElementById(id);
  return el ? parseValorMonetario(el.value) : 0;
}
function fmtBRL(v){
  return Number(v || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
}
function configurarCampoMonetario(el,onChange){
  if(!el||el.dataset.moedaAplicada==='1') return;
  el.dataset.moedaAplicada='1';
  const normalizar=()=>{
    if(String(el.value||'').trim()==='') return;
    el.value=fmtBRL(parseValorMonetario(el.value));
    if(typeof onChange==='function') onChange();
  };
  el.addEventListener('focus',()=>{
    const valor=parseValorMonetario(el.value);
    el.value=valor?valor.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
    setTimeout(()=>el.select(),0);
  });
  el.addEventListener('blur',normalizar);
  el.addEventListener('change',normalizar);
}
function configurarCamposMonetariosFixos(){
  [['fTotal',atualizarValoresContrato],['fSinal',null],['fPago',null],['dValor',null]].forEach(([id,cb])=>{
    const el=document.getElementById(id);
    configurarCampoMonetario(el,typeof cb==='function'?cb:null);
  });
}
function atualizarValoresContrato(){
  const aluguel=numValue('fTotal'), adicional=totalLocacoes(), total=aluguel+adicional;
  const totalEl=document.getElementById('fTotalContrato'), sinalEl=document.getElementById('fSinal');
  if(totalEl) totalEl.value=fmtBRL(total);
  // Para evento novo, 50% continua apenas como sugestão inicial.
  // Depois que o usuário altera a entrada, mudanças no total não sobrescrevem o valor negociado.
  if(sinalEl && sinalEl.dataset.entradaManual!=='1') sinalEl.value=fmtBRL(total/2);
  const b=document.getElementById('totalBreakdown');
  if(b) b.textContent=`Aluguel do espaço: ${fmtBRL(aluguel)} · Adicionais: ${fmtBRL(adicional)} · Total: ${fmtBRL(total)}`;
}

function initEnderecoMasks(){
  mascaraCEP(document.getElementById('fCep'));
}

function initLocacaoCalculations(){
  const total=document.getElementById('fTotal');
  if(total) total.addEventListener('input',atualizarValoresContrato);
}

// ---------- BACKUP AUTOMÁTICO INTERNO (PRODUÇÃO - 24 HORAS) ----------
let backupAutomaticoTimer=null;
let backupAutomaticoEmExecucao=false;

function formatarDataHoraBackupAutomatico(valor){
  if(!valor)return 'Ainda não realizado';
  const d=new Date(valor);
  if(Number.isNaN(d.getTime()))return 'Data indisponível';
  return d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'medium'});
}

function formatarIntervaloBackupAutomatico(ms){
  const minutos=Math.round(Number(ms||0)/60000);
  if(minutos<60)return `${minutos} minuto${minutos===1?'':'s'}`;
  const horas=Math.round(minutos/60);
  return `${horas} hora${horas===1?'':'s'}`;
}

async function obterStatusBackupAutomatico(){
  if(!window.wilEventosDesktop?.automaticBackupStatus){
    return {ok:false,valid:false,error:'Recurso de backup automático indisponível nesta instalação.'};
  }
  try{return await window.wilEventosDesktop.automaticBackupStatus()}
  catch(err){return {ok:false,valid:false,error:err?.message||String(err)}}
}

async function atualizarBackupAutomaticoUI(){
  const box=document.getElementById('adminBackupAutomaticoStatus');
  if(!box)return;
  const status=await obterStatusBackupAutomatico();
  if(!document.getElementById('adminBackupAutomaticoStatus'))return;

  if(!status.ok&&status.exists){
    box.innerHTML=`<div class="admin-backup-state admin-backup-error"><strong>⚠ Backup automático precisa de atenção</strong><span>${escHtml(status.error||'Não foi possível validar o backup atual.')}</span></div>`;
    return;
  }

  const protegido=status.exists&&status.valid;
  const estado=protegido?'✓ Protegido':'Aguardando primeiro backup';
  const ultimo=protegido?formatarDataHoraBackupAutomatico(status.createdAt):'Ainda não realizado';
  const proximo=protegido&&status.nextAt?formatarDataHoraBackupAutomatico(status.nextAt):'Será criado automaticamente';
  const intervalo=formatarIntervaloBackupAutomatico(status.intervalMs);
  box.innerHTML=`
    <div class="admin-backup-state ${protegido?'admin-backup-ok':''}">
      <div><strong>${estado}</strong><span>Backup automático interno ativo.</span></div>
      <div class="admin-backup-meta"><span><b>Último backup</b>${escHtml(ultimo)}</span><span><b>Próximo backup</b>${escHtml(proximo)}</span><span><b>Intervalo</b>${escHtml(intervalo)}</span></div>
    </div>`;
}

async function executarBackupAutomatico({manual=false,silencioso=false}={}){
  if(backupAutomaticoEmExecucao)return null;
  backupAutomaticoEmExecucao=true;
  const botao=document.getElementById('btnBackupAutomaticoAgora');
  if(botao){botao.disabled=true;botao.textContent='Criando backup...'}
  try{
    const motivo=manual?'Solicitação manual na Administração':'Agendamento automático';
    const resultado=await window.wilEventosDesktop.createAutomaticBackup({reason:motivo});
    if(typeof registrarAuditoria==='function'){
      await registrarAuditoria(
        manual?'Backup automático solicitado manualmente':'Backup automático realizado',
        'Backup',
        `Backup interno validado em ${resultado.createdAt}.`
      );
    }
    if(!silencioso&&typeof adminToast==='function')adminToast('✓ Backup automático realizado e validado.');
    await atualizarBackupAutomaticoUI();
    return resultado;
  }catch(err){
    console.error('Falha no backup automático:',err);
    if(typeof registrarAuditoria==='function'){
      await registrarAuditoria('Falha no backup automático','Backup',String(err?.message||err).slice(0,500));
    }
    if(!silencioso){
      if(typeof adminToast==='function')adminToast('⚠ Não foi possível realizar o backup automático. O backup anterior foi preservado.');
      else alert('Não foi possível realizar o backup automático. O backup anterior foi preservado.');
    }
    await atualizarBackupAutomaticoUI();
    return null;
  }finally{
    backupAutomaticoEmExecucao=false;
    if(botao){botao.disabled=false;botao.textContent='Fazer backup agora'}
  }
}

function cancelarAgendamentoBackupAutomatico(){
  if(backupAutomaticoTimer){clearTimeout(backupAutomaticoTimer);backupAutomaticoTimer=null;}
}

async function agendarProximoBackupAutomatico(){
  cancelarAgendamentoBackupAutomatico();
  const status=await obterStatusBackupAutomatico();
  if(!status.ok||!status.exists||!status.valid||status.due){
    await executarBackupAutomatico({manual:false,silencioso:true});
  }
  const atualizado=await obterStatusBackupAutomatico();
  const intervalo=Math.max(10000,Number(atualizado.intervalMs||(24*60*60*1000)));
  const proximoMs=atualizado.nextAt?Date.parse(atualizado.nextAt):Date.now()+intervalo;
  const espera=Math.max(1000,Math.min(intervalo,proximoMs-Date.now()));
  backupAutomaticoTimer=setTimeout(async()=>{
    await executarBackupAutomatico({manual:false,silencioso:false});
    agendarProximoBackupAutomatico();
  },espera);
}

async function iniciarBackupAutomatico(){
  try{
    await agendarProximoBackupAutomatico();
  }catch(err){
    console.error('Não foi possível iniciar a rotina de backup automático:',err);
  }
}

async function fazerBackupAutomaticoAgora(){
  await executarBackupAutomatico({manual:true,silencioso:false});
  await agendarProximoBackupAutomatico();
}
