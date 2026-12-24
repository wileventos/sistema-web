
/* ===== Paginação da aba Despesas Mensais ===== */
let paginaCategorias=1;
let paginaFuncionarios=1;
let paginaResumoFuncionarios=1;
let paginaDespesas=1;

const TAM_PAGINA_CATEGORIAS=2;
const TAM_PAGINA_FUNCIONARIOS=2;
const TAM_PAGINA_RESUMO_FUNCIONARIOS=2;
const TAM_PAGINA_DESPESAS=4;

function montarPaginador(total,pagina,tamanho,onChange,rotuloSingular,rotuloPlural){
  const paginas=Math.max(1,Math.ceil(total/tamanho));
  const atual=Math.min(Math.max(1,pagina),paginas);
  const inicio=total?((atual-1)*tamanho)+1:0;
  const fim=Math.min(total,atual*tamanho);
  const rotulo=total===1?rotuloSingular:rotuloPlural;
  return `<span>Mostrando ${inicio} a ${fim} de ${total} ${rotulo}</span>
    <span class="lista-paginacao-controles">
      <button type="button" onclick="${onChange}(-1)" ${atual<=1?'disabled':''} aria-label="Página anterior">‹</button>
      <button type="button" class="pagina-atual" disabled>${atual}</button>
      <button type="button" onclick="${onChange}(1)" ${atual>=paginas?'disabled':''} aria-label="Próxima página">›</button>
    </span>`;
}
function mudarPaginaCategorias(delta){paginaCategorias=Math.max(1,paginaCategorias+delta);renderCategoriaChips()}
function mudarPaginaFuncionarios(delta){paginaFuncionarios=Math.max(1,paginaFuncionarios+delta);renderFuncionarioChips()}
function mudarPaginaResumoFuncionarios(delta){paginaResumoFuncionarios=Math.max(1,paginaResumoFuncionarios+delta);renderFuncionariosGestao()}
function mudarPaginaDespesas(delta){paginaDespesas=Math.max(1,paginaDespesas+delta);renderDespesas()}

async function loadAll(){
  try{
    appStorageReady=true;
    const [eventosLidos,despesasLidas,categoriasLidas,funcionariosLidos,fechamentosLidos,metaBanco]=await Promise.all([
      lerStorageSeguro('eventos',[]),
      lerStorageSeguro('despesasMensais',[]),
      lerStorageSeguro('categoriasDespesas',[]),
      lerStorageSeguro('funcionariosCadastrados',[]),
      lerStorageSeguro('fechamentosCaixa',[]),
      lerMetaBanco()
    ]);

    const snapshotOriginal={
      events:eventosLidos,
      despesas:despesasLidas,
      categorias:categoriasLidas,
      funcionariosCadastrados:funcionariosLidos,
      fechamentosCaixa:fechamentosLidos,
      schemaVersion:Number(metaBanco.schemaVersion||0)
    };

    const migracao=migrarSnapshotControlado(snapshotOriginal,snapshotOriginal.schemaVersion);
    const diagnostico=diagnosticarIntegridadeDados(migracao.dados);
    if(!diagnostico.ok){
      throw new Error(`Falha de integridade dos dados locais: ${diagnostico.problemas.slice(0,8).join(' | ')}`);
    }

    events=migracao.dados.events;
    despesas=migracao.dados.despesas;
    categorias=migracao.dados.categorias;
    funcionariosCadastrados=migracao.dados.funcionariosCadastrados;
    fechamentosCaixa=migracao.dados.fechamentosCaixa;

    events.forEach(ev=>{
      ev.funcionarios.forEach(item=>{
        if(!item.funcao){
          const cadastro=funcionariosCadastrados.find(f=>f.nome.toLowerCase()===String(item.desc||'').toLowerCase());
          item.funcao=cadastro?.funcao||'Não informada';
        }
      });
      normalizarPagamentosEvento(ev);
    });

    const mudouDados=
      JSON.stringify(snapshotOriginal.events)!==JSON.stringify(events)||
      JSON.stringify(snapshotOriginal.despesas)!==JSON.stringify(despesas)||
      JSON.stringify(snapshotOriginal.categorias)!==JSON.stringify(categorias)||
      JSON.stringify(snapshotOriginal.funcionariosCadastrados)!==JSON.stringify(funcionariosCadastrados)||
      JSON.stringify(snapshotOriginal.fechamentosCaixa)!==JSON.stringify(fechamentosCaixa);

    if(mudouDados||Number(metaBanco.schemaVersion||0)!==WIL_DB_SCHEMA_VERSION){
      await persistEventos();
      await persistDespesas();
      await persistCategorias();
      await persistFuncionariosCadastrados();
      await persistFechamentosCaixa();
    }

    await salvarMetaBanco({
      migradoDe:migracao.versaoOrigem,
      migracoes:migracao.registro,
      ultimoDiagnostico:diagnostico,
      dadosAlteradosNaMigracao:mudouDados
    });

    populateCategoriaDatalist();
    renderCategoriaChips();
    renderFuncionarioChips();
    renderEventos();
    renderDespesas();
    renderCalendario();
    renderFinanceiroProfissional();

    const banner=document.getElementById('storageErrorBanner');
    if(banner) banner.style.display='none';
  }catch(erro){
    exibirErroArmazenamento(erro);
  }
}

async function persistEventos(){
  if(!appStorageReady) throw new Error('Armazenamento indisponível.');
  try{await window.storage.set('eventos',JSON.stringify(events));}
  catch(err){
    appStorageReady=false;
    const banner=document.getElementById('storageErrorBanner');
    if(banner) banner.style.display='block';
    throw err;
  }
}
async function persistDespesas(){
  if(!appStorageReady) throw new Error('Armazenamento indisponível.');
  try{await window.storage.set('despesasMensais',JSON.stringify(despesas));}
  catch(err){
    appStorageReady=false;
    const banner=document.getElementById('storageErrorBanner');
    if(banner) banner.style.display='block';
    throw err;
  }
}
async function persistCategorias(){
  if(!appStorageReady) throw new Error('Armazenamento indisponível.');
  try{await window.storage.set('categoriasDespesas',JSON.stringify(categorias));}
  catch(err){
    appStorageReady=false;
    const banner=document.getElementById('storageErrorBanner');
    if(banner) banner.style.display='block';
    throw err;
  }
}

async function persistFuncionariosCadastrados(){
  if(!appStorageReady) throw new Error('Armazenamento indisponível.');
  try{await window.storage.set('funcionariosCadastrados',JSON.stringify(funcionariosCadastrados));}
  catch(err){
    appStorageReady=false;
    const banner=document.getElementById('storageErrorBanner');
    if(banner) banner.style.display='block';
    throw err;
  }
}
async function persistFechamentosCaixa(){
  if(!appStorageReady) throw new Error('Armazenamento indisponível.');
  try{await window.storage.set('fechamentosCaixa',JSON.stringify(fechamentosCaixa));}
  catch(err){appStorageReady=false;const banner=document.getElementById('storageErrorBanner');if(banner)banner.style.display='block';throw err;}
}


function funcionarioPorNome(nome){
  return funcionariosCadastrados.find(
    funcionario=>funcionario.nome.toLowerCase()===String(nome||'').toLowerCase()
  )||null;
}
function rotuloFuncionario(funcionario){
  if(!funcionario) return '';
  return funcionario.funcao&&funcionario.funcao!=='Não informada'
    ? `${funcionario.nome} — ${funcionario.funcao}`
    : funcionario.nome;
}
function renderFuncionarioChips(){
  const box=document.getElementById('funcionarioChips');
  const pager=document.getElementById('funcionarioPager');
  if(!box) return;

  const termo=(document.getElementById('pesquisaFuncionario')?.value||'').trim().toLowerCase();
  const lista=funcionariosCadastrados
    .filter(f=>!termo||f.nome.toLowerCase().includes(termo)||f.funcao.toLowerCase().includes(termo))
    .slice()
    .sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));

  const totalPaginas=Math.max(1,Math.ceil(lista.length/TAM_PAGINA_FUNCIONARIOS));
  paginaFuncionarios=Math.min(Math.max(1,paginaFuncionarios),totalPaginas);
  const inicio=(paginaFuncionarios-1)*TAM_PAGINA_FUNCIONARIOS;
  const pagina=lista.slice(inicio,inicio+TAM_PAGINA_FUNCIONARIOS);

  if(!lista.length){
    box.innerHTML=`<div class="cadastro-lista-vazia">${funcionariosCadastrados.length?'Nenhum funcionário encontrado.':'Nenhum funcionário cadastrado ainda.'}</div>`;
    if(pager)pager.innerHTML=montarPaginador(0,1,TAM_PAGINA_FUNCIONARIOS,'mudarPaginaFuncionarios','funcionário','funcionários');
    return;
  }

  box.innerHTML=pagina.map(funcionario=>`
    <div class="cadastro-lista-item funcionario-lista-item" id="funcionarioItem_${funcionario.id}">
      <span>${escHtml(funcionario.nome)}</span>
      <span class="funcionario-funcao">${escHtml(funcionario.funcao)}</span>
      <div class="cadastro-lista-acoes">
        <button type="button" class="editar" onclick="editarFuncionarioManual('${funcionario.id}')">Editar</button>
        <button type="button" onclick="removeFuncionarioManual('${funcionario.id}')">Excluir</button>
      </div>
    </div>`).join('');
  if(pager)pager.innerHTML=montarPaginador(lista.length,paginaFuncionarios,TAM_PAGINA_FUNCIONARIOS,'mudarPaginaFuncionarios','funcionário','funcionários');
}

function editarFuncionarioManual(id){
  const funcionario=funcionariosCadastrados.find(f=>f.id===id);
  const item=document.getElementById('funcionarioItem_'+id);
  if(!funcionario||!item) return;

  item.innerHTML=`
    <div class="cadastro-edicao funcionario-edicao" style="grid-column:1/-1;">
      <input type="text" value="${escHtml(funcionario.nome)}" aria-label="Editar nome do funcionário">
      <input type="text" value="${escHtml(funcionario.funcao)}" aria-label="Editar função do funcionário">
      <button type="button" class="salvar">Salvar</button>
      <button type="button">Cancelar</button>
    </div>`;

  const inputs=item.querySelectorAll('input');
  const botoes=item.querySelectorAll('button');
  inputs[0].focus();
  inputs[0].select();
  botoes[0].onclick=()=>salvarEdicaoFuncionario(id,inputs[0].value,inputs[1].value);
  botoes[1].onclick=()=>renderFuncionarioChips();
}

async function salvarEdicaoFuncionario(id,novoNome,novaFuncao){
  const funcionario=funcionariosCadastrados.find(f=>f.id===id);
  if(!funcionario) return;

  const nome=String(novoNome||'').trim();
  const funcao=String(novaFuncao||'').trim();
  if(!nome){alert('Informe o nome do funcionário.');return;}
  if(!funcao){alert('Informe a função do funcionário.');return;}

  if(funcionariosCadastrados.some(f=>f.id!==id&&f.nome.toLowerCase()===nome.toLowerCase())){
    alert('Já existe um funcionário com esse nome.');
    return;
  }

  const nomeAntigo=funcionario.nome;
  funcionario.nome=nome;
  funcionario.funcao=funcao;

  events.forEach(ev=>{
    (ev.funcionarios||[]).forEach(item=>{
      if(item.desc===nomeAntigo){
        item.desc=nome;
        item.funcao=funcao;
      }
    });
  });

  await persistFuncionariosCadastrados();
  await persistEventos();
  renderFuncionarioChips();
  atualizarSelectsFuncionariosAbertos();
  renderEventos();
  if(document.getElementById('paneGestao')?.classList.contains('pane-active')) renderFuncionariosGestao();
}

async function addFuncionarioManual(){
  const nomeInput=document.getElementById('novoFuncionarioInput');
  const funcaoInput=document.getElementById('novaFuncaoFuncionarioInput');
  const nome=nomeInput.value.trim();
  const funcao=funcaoInput.value.trim();

  if(!nome){alert('Informe o nome do funcionário.');return;}
  if(!funcao){alert('Informe a função do funcionário.');return;}

  if(funcionarioPorNome(nome)){
    alert('Já existe um funcionário com esse nome.');
    return;
  }

  funcionariosCadastrados.push({
    id:`func_${Date.now()}`,
    nome,
    funcao
  });
  funcionariosCadastrados.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));

  await persistFuncionariosCadastrados();
  renderFuncionarioChips();
  atualizarSelectsFuncionariosAbertos();

  nomeInput.value='';
  funcaoInput.value='';
  nomeInput.focus();
}

async function removeFuncionarioManual(id){
  const funcionario=funcionariosCadastrados.find(f=>f.id===id);
  if(!funcionario) return;

  const usos=events.reduce(
    (total,ev)=>total+(ev.funcionarios||[]).filter(item=>item.desc===funcionario.nome).length,
    0
  );

  const aviso=usos
    ? `O funcionário "${funcionario.nome}" está vinculado a ${usos} evento(s). Deseja removê-lo da lista?\n\nOs eventos antigos permanecerão com os dados salvos.`
    : `Remover "${funcionario.nome}" da lista de funcionários?`;

  if(!confirm(aviso)) return;

  funcionariosCadastrados=funcionariosCadastrados.filter(f=>f.id!==id);
  await persistFuncionariosCadastrados();
  renderFuncionarioChips();
  atualizarSelectsFuncionariosAbertos();
}

function opcoesFuncionarios(valorAtual=''){
  const funcionarios=[...funcionariosCadastrados];
  if(valorAtual&&!funcionarios.some(f=>f.nome.toLowerCase()===valorAtual.toLowerCase())){
    funcionarios.push({
      id:`temporario_${valorAtual}`,
      nome:valorAtual,
      funcao:'Não informada'
    });
  }

  funcionarios.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));

  return `<option value="">Selecione o funcionário</option>`+
    funcionarios.map(funcionario=>`
      <option value="${escHtml(funcionario.nome)}"
        data-funcao="${escHtml(funcionario.funcao)}"
        ${funcionario.nome===valorAtual?'selected':''}>
        ${escHtml(rotuloFuncionario(funcionario))}
      </option>`).join('')+
    `<option value="__cadastrar_novo__">+ Cadastrar novo funcionário</option>`;
}

function atualizarSelectsFuncionariosAbertos(){
  atualizarFuncionariosDisponiveis();
}

function populateCategoriaDatalist(){
  const dl = document.getElementById('categoriasDatalist');
  dl.innerHTML = categorias.map(c=>`<option value="${c}">`).join('');
}
function renderCategoriaChips(){
  const box=document.getElementById('categoriaChips');
  const pager=document.getElementById('categoriaPager');
  if(!box) return;

  const termo=(document.getElementById('pesquisaCategoria')?.value||'').trim().toLowerCase();
  const lista=categorias
    .filter(c=>!termo||c.toLowerCase().includes(termo))
    .slice()
    .sort((a,b)=>a.localeCompare(b,'pt-BR'));

  const totalPaginas=Math.max(1,Math.ceil(lista.length/TAM_PAGINA_CATEGORIAS));
  paginaCategorias=Math.min(Math.max(1,paginaCategorias),totalPaginas);
  const inicio=(paginaCategorias-1)*TAM_PAGINA_CATEGORIAS;
  const pagina=lista.slice(inicio,inicio+TAM_PAGINA_CATEGORIAS);

  if(!lista.length){
    box.innerHTML=`<div class="cadastro-lista-vazia">${categorias.length?'Nenhuma categoria encontrada.':'Nenhuma categoria cadastrada ainda.'}</div>`;
    if(pager)pager.innerHTML=montarPaginador(0,1,TAM_PAGINA_CATEGORIAS,'mudarPaginaCategorias','categoria','categorias');
    return;
  }
  box.innerHTML=pagina.map(c=>`
    <div class="cadastro-lista-item" id="categoriaItem_${encodeURIComponent(c)}">
      <span>${escHtml(c)}</span>
      <div class="cadastro-lista-acoes">
        <button type="button" class="editar" onclick="editarCategoria('${c.replace(/'/g,"\\'")}')">Editar</button>
        <button type="button" onclick="removeCategoria('${c.replace(/'/g,"\\'")}')">Excluir</button>
      </div>
    </div>`).join('');
  if(pager)pager.innerHTML=montarPaginador(lista.length,paginaCategorias,TAM_PAGINA_CATEGORIAS,'mudarPaginaCategorias','categoria','categorias');
}

function editarCategoria(categoria){
  const item=document.getElementById('categoriaItem_'+encodeURIComponent(categoria));
  if(!item) return;
  item.innerHTML=`
    <div class="cadastro-edicao" style="grid-column:1/-1;">
      <input type="text" value="${escHtml(categoria)}" aria-label="Editar categoria">
      <button type="button" class="salvar">Salvar</button>
      <button type="button">Cancelar</button>
    </div>`;
  const input=item.querySelector('input');
  const botoes=item.querySelectorAll('button');
  input.focus();
  input.select();
  botoes[0].onclick=()=>salvarEdicaoCategoria(categoria,input.value);
  botoes[1].onclick=()=>renderCategoriaChips();
}

async function salvarEdicaoCategoria(categoriaAntiga,novaCategoria){
  const categoria=String(novaCategoria||'').trim();
  if(!categoria){alert('Informe o nome da categoria.');return;}
  if(categorias.some(c=>c!==categoriaAntiga&&c.toLowerCase()===categoria.toLowerCase())){
    alert('Já existe uma categoria com esse nome.');
    return;
  }
  categorias=categorias.map(c=>c===categoriaAntiga?categoria:c);
  despesas.forEach(d=>{
    if(d.categoria===categoriaAntiga) d.categoria=categoria;
  });
  await persistCategorias();
  await persistDespesas();
  populateCategoriaDatalist();
  renderCategoriaChips();
  renderDespesas();
}
async function addCategoriaManual(){
  const input = document.getElementById('novaCategoriaInput');
  const val = input.value.trim();
  if(!val) return;
  if(!categorias.some(c=>c.toLowerCase()===val.toLowerCase())){
    categorias.push(val);
    await persistCategorias();
    populateCategoriaDatalist();
    renderCategoriaChips();
  }
  input.value = '';
}
async function removeCategoria(cat){
  const usos=despesas.filter(d=>d.categoria===cat).length;
  const aviso=usos
    ? `A categoria "${cat}" está vinculada a ${usos} despesa(s). Deseja removê-la da lista?

As despesas antigas permanecerão com a categoria salva.`
    : `Remover a categoria "${cat}"?`;
  if(!confirm(aviso)) return;
  categorias=categorias.filter(c=>c!==cat);
  await persistCategorias();
  populateCategoriaDatalist();
  renderCategoriaChips();
}
async function ensureCategoria(val){
  if(!val) return;
  if(!categorias.some(c=>c.toLowerCase()===val.toLowerCase())){
    categorias.push(val);
    await persistCategorias();
    populateCategoriaDatalist();
    renderCategoriaChips();
  }
}
