// ---------- DESPESAS ----------
function openDespesaModal(){
  document.getElementById('despesaForm').reset();
  const dataDesp=document.getElementById('dData'); if(dataDesp)dataDesp.value=''; sincronizarDataVisivel('dData');
  document.getElementById('despesaId').value = '';
  document.getElementById('modalDespesaTitle').textContent = 'Nova despesa do mês';
  document.getElementById('dPago').value='false';
  atualizarDataPagamentoDespesa();
  document.getElementById('overlayDespesa').classList.add('open');
}
function closeDespesaModal(){ document.getElementById('overlayDespesa').classList.remove('open'); }
function editDespesa(id){
  const d = despesas.find(x=>x.id===id);
  if(!d) return;
  document.getElementById('despesaId').value = d.id;
  document.getElementById('dData').value = d.data;
  sincronizarDataVisivel('dData');
  document.getElementById('dTipo').value = d.tipo;
  document.getElementById('dDescricao').value = d.descricao;
  document.getElementById('dCategoria').value = d.categoria||'';
  document.getElementById('dValor').value = fmtBRL(d.valor||0);
  document.getElementById('dPago').value=String(d.pago===true);
  document.getElementById('dDataPagamento').value=d.dataPagamento||'';
  sincronizarDataVisivel('dDataPagamento');
  atualizarDataPagamentoDespesa();
  document.getElementById('modalDespesaTitle').textContent = 'Editar despesa';
  document.getElementById('overlayDespesa').classList.add('open');
}
async function deleteDespesa(id){
  const d=despesas.find(x=>x.id===id);
  if(d&&bloquearAlteracaoMesFechado(d.dataPagamento||d.data,'excluir esta despesa')) return;
  const label = d ? `a despesa "${d.descricao}" (${fmtDate(d.data)})` : 'esta despesa';
  if(!confirm(`Tem certeza que quer excluir ${label}? Essa ação não pode ser desfeita.`)) return;
  despesas = despesas.filter(d=>d.id!==id);
  await persistDespesas();
  renderDespesas();
}
async function saveDespesa(e){
  e.preventDefault();
  if(!validarCampoData('dData',true)) return;
  const paga=document.getElementById('dPago').value==='true';
  if(paga&&!validarCampoData('dDataPagamento',true)) return;
  const valor=parseValorMonetario(document.getElementById('dValor').value);
  if(valor<=0){alert('Informe um valor de despesa maior que zero.');return;}

  const id=document.getElementById('despesaId').value||('desp_'+Date.now());
  const categoriaVal=document.getElementById('dCategoria').value.trim();
  const dataDespesa=document.getElementById('dData').value;
  const dataEfetiva=paga?document.getElementById('dDataPagamento').value:dataDespesa;
  const anteriorDespesa=despesas.find(x=>x.id===id);
  if(anteriorDespesa&&bloquearAlteracaoMesFechado(anteriorDespesa.dataPagamento||anteriorDespesa.data,'editar esta despesa')) return;
  if(bloquearAlteracaoMesFechado(dataEfetiva,'salvar esta despesa')) return;

  const d={
    id,
    data:dataDespesa,
    tipo:document.getElementById('dTipo').value,
    descricao:document.getElementById('dDescricao').value.trim(),
    categoria:categoriaVal,
    valor:round2(valor),
    pago:paga,
    dataPagamento:paga?document.getElementById('dDataPagamento').value:''
  };
  const idx=despesas.findIndex(x=>x.id===id);
  if(idx>=0) despesas[idx]=d; else despesas.push(d);
  await persistDespesas();
  await ensureCategoria(categoriaVal);
  renderDespesas();
  closeDespesaModal();
}

async function baixarJson(nome,payload,subfolder='Backups'){
  const content=JSON.stringify(payload,null,2);
  if(window.wilEventosDesktop?.saveTextFile){
    const r=await window.wilEventosDesktop.saveTextFile({content,fileName:nome,subfolder,showInFolder:true});
    if(r?.ok&&typeof adminToast==='function')adminToast(`✓ Arquivo salvo em ${subfolder.replace('/', ' → ')}`);
    return r;
  }
  const blob=new Blob([content],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=nome;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);return {ok:true};
}
function snapshotAtual(){
  return{
    version:WIL_DB_SCHEMA_VERSION,
    schemaVersion:WIL_DB_SCHEMA_VERSION,
    exportedAt:new Date().toISOString(),
    app:'WIL EVENTOS',
    events:clonarDados(events),
    despesas:clonarDados(despesas),
    categorias:clonarDados(categorias),
    funcionariosCadastrados:clonarDados(funcionariosCadastrados),
    fechamentosCaixa:clonarDados(fechamentosCaixa)
  };
}
function validarBackupEstrutural(data){
  if(!objetoPlano(data)) return 'O arquivo não contém um objeto de backup válido.';
  if(!Array.isArray(data.events)) return 'A lista de eventos está ausente ou inválida.';
  if(!Array.isArray(data.despesas)) return 'A lista de despesas está ausente ou inválida.';
  if(data.categorias!=null&&!Array.isArray(data.categorias)) return 'A lista de categorias é inválida.';
  if(data.funcionariosCadastrados!=null&&!Array.isArray(data.funcionariosCadastrados)) return 'A lista de funcionários é inválida.';
  if(data.fechamentosCaixa!=null&&!Array.isArray(data.fechamentosCaixa)) return 'A lista de fechamentos é inválida.';

  const migracao=migrarSnapshotControlado(data,Number(data.schemaVersion||data.version||0));
  const diagnostico=diagnosticarIntegridadeDados(migracao.dados);
  if(!diagnostico.ok){
    return diagnostico.problemas.slice(0,8).join(' | ');
  }
  return '';
}
