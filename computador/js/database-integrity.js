const WIL_DB_SCHEMA_VERSION=4;
const WIL_DB_META_KEY='databaseMeta';
const WIL_DB_SAFETY_BACKUP_KEY='backupSegurancaImportacao';

function objetoPlano(valor){
  return valor!==null&&typeof valor==='object'&&!Array.isArray(valor);
}

function clonarDados(valor){
  return JSON.parse(JSON.stringify(valor));
}

function validarDataISOEstrutural(valor){
  return valor===''||valor==null||/^\d{4}-\d{2}-\d{2}$/.test(String(valor));
}

function validarColecaoUnica(lista,nome){
  if(!Array.isArray(lista)) return [`${nome} não é uma lista.`];
  const problemas=[],ids=new Set();
  lista.forEach((item,index)=>{
    if(!objetoPlano(item)){
      problemas.push(`${nome}[${index}] não é um objeto válido.`);
      return;
    }
    if(!item.id){
      problemas.push(`${nome}[${index}] está sem ID.`);
    }else if(ids.has(String(item.id))){
      problemas.push(`${nome} possui ID duplicado: ${item.id}.`);
    }else{
      ids.add(String(item.id));
    }
  });
  return problemas;
}

function validarEventoEstrutural(ev,index){
  const problemas=[];
  if(!objetoPlano(ev)) return [`Evento ${index+1} não é um objeto.`];
  if(!String(ev.cliente||'').trim()) problemas.push(`Evento ${index+1} está sem cliente.`);
  if(!validarDataISOEstrutural(ev.data)||!ev.data) problemas.push(`Evento ${ev.cliente||index+1} possui data inválida.`);
  if(!Array.isArray(ev.pagamentos)) problemas.push(`Evento ${ev.cliente||index+1} não possui lista de pagamentos.`);
  if(!Array.isArray(ev.funcionarios)) problemas.push(`Evento ${ev.cliente||index+1} não possui lista de funcionários.`);
  if(!Array.isArray(ev.variadas)) problemas.push(`Evento ${ev.cliente||index+1} não possui lista de despesas variadas.`);
  if(!Array.isArray(ev.locacoes)) problemas.push(`Evento ${ev.cliente||index+1} não possui lista de locações.`);
  if(Number(ev.valorTotal||0)<0||Number(ev.valorLocacao||0)<0) problemas.push(`Evento ${ev.cliente||index+1} possui valor negativo.`);
  (ev.pagamentos||[]).forEach((p,i)=>{
    if(!objetoPlano(p)||!validarDataISOEstrutural(p.data)||Number(p.valor||0)<0){
      problemas.push(`Pagamento ${i+1} do evento ${ev.cliente||index+1} é inválido.`);
    }
  });
  return problemas;
}

function validarDespesaEstrutural(d,index){
  const problemas=[];
  if(!objetoPlano(d)) return [`Despesa ${index+1} não é um objeto.`];
  if(!String(d.descricao||'').trim()) problemas.push(`Despesa ${index+1} está sem descrição.`);
  if(!validarDataISOEstrutural(d.data)||!d.data) problemas.push(`Despesa ${d.descricao||index+1} possui data inválida.`);
  if(Number(d.valor||0)<0) problemas.push(`Despesa ${d.descricao||index+1} possui valor negativo.`);
  if(typeof d.pago!=='boolean') problemas.push(`Despesa ${d.descricao||index+1} possui situação de pagamento inválida.`);
  if(d.pago===true&&!validarDataISOEstrutural(d.dataPagamento)) problemas.push(`Despesa ${d.descricao||index+1} possui data de pagamento inválida.`);
  return problemas;
}

function diagnosticarIntegridadeDados(snapshot){
  const dados=snapshot||{};
  const problemas=[
    ...validarColecaoUnica(dados.events||[],'Eventos'),
    ...validarColecaoUnica(dados.despesas||[],'Despesas'),
    ...validarColecaoUnica(dados.funcionariosCadastrados||[],'Funcionários'),
    ...validarColecaoUnica(dados.fechamentosCaixa||[],'Fechamentos')
  ];
  (dados.events||[]).forEach((ev,i)=>problemas.push(...validarEventoEstrutural(ev,i)));
  (dados.despesas||[]).forEach((d,i)=>problemas.push(...validarDespesaEstrutural(d,i)));
  if(!Array.isArray(dados.categorias)) problemas.push('Categorias não é uma lista.');
  return {
    ok:problemas.length===0,
    schemaVersion:Number(dados.schemaVersion||dados.version||0),
    problemas,
    contagens:{
      eventos:Array.isArray(dados.events)?dados.events.length:0,
      despesas:Array.isArray(dados.despesas)?dados.despesas.length:0,
      categorias:Array.isArray(dados.categorias)?dados.categorias.length:0,
      funcionarios:Array.isArray(dados.funcionariosCadastrados)?dados.funcionariosCadastrados.length:0,
      fechamentos:Array.isArray(dados.fechamentosCaixa)?dados.fechamentosCaixa.length:0
    }
  };
}

function normalizarEventoMigracao(ev,index){
  const item=objetoPlano(ev)?{...ev}:{};
  item.id=item.id||`evt_migrado_${Date.now()}_${index}_${Math.random().toString(16).slice(2)}`;
  item.cliente=String(item.cliente||'Cliente não informado').trim()||'Cliente não informado';
  item.data=String(item.data||'');
  item.status=item.status||'Confirmado';
  item.valorTotal=Math.max(0,Number(item.valorTotal||0));
  item.valorLocacao=Math.max(0,Number(item.valorLocacao||0));
  item.locacoes=Array.isArray(item.locacoes)?item.locacoes.map(x=>({
    desc:String(x?.desc||'Locação adicional').trim()||'Locação adicional',
    valor:Math.max(0,Number(x?.valor||0))
  })):[];
  item.funcionarios=Array.isArray(item.funcionarios)?item.funcionarios.map(x=>({
    desc:String(x?.desc||'Funcionário').trim()||'Funcionário',
    funcao:String(x?.funcao||'Não informada').trim()||'Não informada',
    valor:Math.max(0,Number(x?.valor||0))
  })):(item.funcionario?[{desc:'Funcionário',funcao:'Não informada',valor:Math.max(0,Number(item.funcionario||0))}]:[]);
  item.variadas=Array.isArray(item.variadas)?item.variadas.map(x=>({
    desc:String(x?.desc||'Despesa variada').trim()||'Despesa variada',
    valor:Math.max(0,Number(x?.valor||0))
  })):(item.valorVaria?[{desc:String(item.descVaria||'Despesa variada'),valor:Math.max(0,Number(item.valorVaria||0))}]:[]);
  item.historico=Array.isArray(item.historico)?item.historico:[{
    data:item.dataPagamento||item.data||new Date().toISOString(),
    texto:'Evento migrado automaticamente para o esquema atual.'
  }];
  item.pagamentos=Array.isArray(item.pagamentos)
    ? item.pagamentos.map((p,i)=>({
        id:p?.id||`pag_migrado_${Date.now()}_${index}_${i}`,
        data:String(p?.data||item.dataPagamento||''),
        valor:Math.max(0,Number(p?.valor||0)),
        forma:String(p?.forma||item.formaPagamento||''),
        tipo:String(p?.tipo||'Pagamento')
      }))
    : [];
  if(!item.pagamentos.length&&Number(item.valorPago||0)>0){
    item.pagamentos.push({
      id:`pag_migrado_${Date.now()}_${index}_0`,
      data:String(item.dataPagamento||item.data||''),
      valor:Math.max(0,Number(item.valorPago||0)),
      forma:String(item.formaPagamento||''),
      tipo:'Pagamento migrado'
    });
  }
  return item;
}

function normalizarDespesaMigracao(d,index){
  const item=objetoPlano(d)?{...d}:{};
  item.id=item.id||`desp_migrada_${Date.now()}_${index}_${Math.random().toString(16).slice(2)}`;
  item.descricao=String(item.descricao||'Despesa sem descrição').trim()||'Despesa sem descrição';
  item.data=String(item.data||'');
  item.valor=Math.max(0,Number(item.valor||0));
  item.pago=item.pago===true;
  if(item.pago&&!item.dataPagamento) item.dataPagamento=item.data||dataHojeISO();
  if(!item.pago) item.dataPagamento='';
  return item;
}

function migrarSnapshotControlado(snapshot,versaoOrigem=0){
  const origem=objetoPlano(snapshot)?clonarDados(snapshot):{};
  let versao=Number(versaoOrigem||origem.schemaVersion||origem.version||0);
  const registro=[];

  let dados={
    events:Array.isArray(origem.events)?origem.events:[],
    despesas:Array.isArray(origem.despesas)?origem.despesas:[],
    categorias:Array.isArray(origem.categorias)?origem.categorias:[],
    funcionariosCadastrados:Array.isArray(origem.funcionariosCadastrados)?origem.funcionariosCadastrados:[],
    fechamentosCaixa:Array.isArray(origem.fechamentosCaixa)?origem.fechamentosCaixa:[]
  };

  if(versao<1){
    registro.push('Migração 0→1: coleções básicas normalizadas.');
    versao=1;
  }
  if(versao<2){
    dados.funcionariosCadastrados=dados.funcionariosCadastrados.map((f,i)=>
      typeof f==='string'
        ? {id:`func_migrado_${Date.now()}_${i}`,nome:f.trim(),funcao:'Não informada'}
        : {
            id:f?.id||`func_migrado_${Date.now()}_${i}`,
            nome:String(f?.nome||f?.desc||'').trim(),
            funcao:String(f?.funcao||'Não informada').trim()||'Não informada'
          }
    ).filter(f=>f.nome);
    registro.push('Migração 1→2: cadastro de funcionários estruturado.');
    versao=2;
  }
  if(versao<3){
    dados.events=dados.events.map(normalizarEventoMigracao);
    dados.despesas=dados.despesas.map(normalizarDespesaMigracao);
    registro.push('Migração 2→3: eventos, pagamentos e despesas normalizados.');
    versao=3;
  }
  if(versao<4){
    dados.events=dados.events.map(normalizarEventoMigracao);
    dados.despesas=dados.despesas.map(normalizarDespesaMigracao);
    dados.categorias=[...new Set([
      ...dados.categorias.map(x=>String(x||'').trim()).filter(Boolean),
      ...dados.despesas.map(x=>String(x.categoria||'').trim()).filter(Boolean)
    ])];
    registro.push('Migração 3→4: integridade, categorias e metadados consolidados.');
    versao=4;
  }

  return {
    dados:{...dados,schemaVersion:WIL_DB_SCHEMA_VERSION},
    versaoOrigem:Number(versaoOrigem||origem.schemaVersion||origem.version||0),
    versaoDestino:WIL_DB_SCHEMA_VERSION,
    registro
  };
}

async function lerMetaBanco(){
  const meta=await lerStorageSeguro(WIL_DB_META_KEY,{});
  return objetoPlano(meta)?meta:{};
}

async function salvarMetaBanco(metaExtra={}){
  const meta={
    schemaVersion:WIL_DB_SCHEMA_VERSION,
    atualizadoEm:new Date().toISOString(),
    ...metaExtra
  };
  await window.storage.set(WIL_DB_META_KEY,JSON.stringify(meta));
  return meta;
}

async function criarBackupSegurancaPersistente(motivo='Operação crítica'){
  const snapshot=typeof snapshotAtual==='function'
    ? snapshotAtual()
    : {events,despesas,categorias,funcionariosCadastrados,fechamentosCaixa};
  const backup={
    schemaVersion:WIL_DB_SCHEMA_VERSION,
    criadoEm:new Date().toISOString(),
    motivo,
    dados:clonarDados(snapshot)
  };
  await window.storage.set(WIL_DB_SAFETY_BACKUP_KEY,JSON.stringify(backup));
  return backup;
}

async function aplicarSnapshotMigrado(snapshot,opcoes={}){
  const migracao=migrarSnapshotControlado(snapshot,opcoes.versaoOrigem);
  const diagnostico=diagnosticarIntegridadeDados(migracao.dados);
  if(!diagnostico.ok){
    throw new Error(`Os dados não passaram na validação: ${diagnostico.problemas.slice(0,5).join(' | ')}`);
  }

  events=migracao.dados.events;
  despesas=migracao.dados.despesas;
  categorias=migracao.dados.categorias;
  funcionariosCadastrados=migracao.dados.funcionariosCadastrados;
  fechamentosCaixa=migracao.dados.fechamentosCaixa;

  events.forEach(normalizarPagamentosEvento);
  await persistEventos();
  await persistDespesas();
  await persistCategorias();
  await persistFuncionariosCadastrados();
  await persistFechamentosCaixa();
  await salvarMetaBanco({
    migradoDe:migracao.versaoOrigem,
    migracoes:migracao.registro,
    ultimoDiagnostico:diagnostico
  });
  return {migracao,diagnostico};
}
