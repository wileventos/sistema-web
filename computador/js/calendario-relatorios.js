// ---------- CALENDÁRIO ----------
let calYear, calMonth; // calMonth: 0-11
function initCalendarState(){
  const now = new Date();
  calYear = now.getFullYear();
  calMonth = now.getMonth();
}
function calMonthShift(delta){
  calMonth += delta;
  if(calMonth < 0){ calMonth = 11; calYear--; }
  if(calMonth > 11){ calMonth = 0; calYear++; }
  renderCalendario();
}
function calGoToday(){ initCalendarState(); renderCalendario(); }
function pad2(n){ return String(n).padStart(2,'0'); }
function dateStrFor(y, mZeroIdx, d){ return `${y}-${pad2(mZeroIdx+1)}-${pad2(d)}`; }

function renderCalendario(){
  if(calYear === undefined) initCalendarState();
  document.getElementById('calMonthLabel').textContent = `${MONTH_NAMES_PT[calMonth]} ${calYear}`;
  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';
  ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(w=>{
    const el = document.createElement('div');
    el.className = 'cal-weekday';
    el.textContent = w;
    grid.appendChild(el);
  });

  const firstWeekday = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth+1, 0).getDate();
  const now = new Date();
  const todayStr = dateStrFor(now.getFullYear(), now.getMonth(), now.getDate());

  for(let i=0;i<firstWeekday;i++){
    const blank = document.createElement('div');
    blank.className = 'cal-day cal-day-empty';
    grid.appendChild(blank);
  }
  for(let d=1; d<=daysInMonth; d++){
    const dateStr = dateStrFor(calYear, calMonth, d);
    const dayEvents = events.filter(e=>eventoOcupaData(e,dateStr));
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dayEvents.length ? ' has-event' : '') + (dateStr===todayStr ? ' is-today' : '');
    cell.onclick = () => openDiaModal(dateStr);

    const chipsHtml = dayEvents.slice(0,2).map(ev=>
      `<div class="cal-event-chip ${badgeClass(ev.status)} ${typeof classePagamentoAgenda==='function'?classePagamentoAgenda(ev):''}" title="${escHtml(ev.cliente)}${ev.data!==dateStr?' (continuação)':''}" ${window.wilTelas?`onclick="event.stopPropagation();wilTelas.abrirEvento('${ev.id}')"`:''}>${ev.data!==dateStr?'↳ ':''}${escHtml(ev.cliente)}</div>`
    ).join('');
    const maisHtml = dayEvents.length > 2
      ? `<div class="cal-event-more">+${dayEvents.length-2}</div>`
      : '';

    cell.innerHTML = `<span class="cal-day-num">${d}</span><div class="cal-events">${chipsHtml}${maisHtml}</div>`;
    grid.appendChild(cell);
  }

  const totalCells = firstWeekday + daysInMonth;
  for(let i=0; i<Math.max(0,42-totalCells); i++){
    const blank = document.createElement('div');
    blank.className = 'cal-day cal-day-empty';
    grid.appendChild(blank);
  }
}

function openDiaModal(dateStr){
  const evs = events.filter(e=>eventoOcupaData(e,dateStr));
  document.getElementById('diaModalTitle').textContent = `Eventos - ${fmtDate(dateStr)}`;
  const content = document.getElementById('diaModalContent');

  if(!evs.length){
    content.innerHTML = `<p style="color:var(--ink-soft);font-size:14px;margin:4px 0 6px;">Nenhum evento cadastrado nesta data ainda.</p>`;
  } else {
    content.innerHTML = evs.map(ev=>{
      const {receitaTotal, saldo, despesaTotal, lucro} = calc(ev);
      const pago = Math.max(0, receitaTotal - saldo);
      const entradaPrevista = Math.min(receitaTotal, entradaInicialContrato(ev));
      const situacao = saldo <= 0.009 ? 'PAGO' : (pago > 0 ? 'PARCIAL' : 'PENDENTE');
      const situacaoClass = saldo <= 0.009 ? 'paid' : (pago > 0 ? 'partial' : 'pending');
      const hora = textoHorarioEvento(ev);
      const locacao = descricaoLocacoes(ev) || 'Espaço';
      const tipo = ev.tipo || 'Tipo de evento não informado';

      return `<div class="calendar-event-summary">
        <div class="calendar-event-head">
          <div>
            <div class="calendar-event-name">${escHtml(ev.cliente || 'Cliente não informado')}</div>
            <div class="calendar-event-date">📅 ${escHtml(periodoEventoBR(ev))} — ${escHtml(hora)}</div>
            <div class="calendar-event-type">🎉 ${escHtml(tipo)}</div>
            <div class="calendar-event-location">🏠 ${escHtml(locacao)}</div>
          </div>
          <span class="calendar-status-badge ${situacaoClass}">${situacao}</span>
        </div>

        <div class="calendar-finance-title">Financeiro</div>
        <div class="calendar-finance-grid">
          <div><span>Total</span><strong>${fmtMoney(receitaTotal)}</strong></div>
          <div><span>Entrada do contrato</span><strong>${fmtMoney(entradaPrevista)}</strong></div>
          <div><span>Pago</span><strong>${fmtMoney(pago)}</strong></div>
          <div><span>Saldo</span><strong>${fmtMoney(saldo)}</strong></div>
        </div>

        <div class="calendar-payment-status ${situacaoClass}">
          ${situacao === 'PAGO' ? '🟢 PAGO' : situacao === 'PARCIAL' ? '🟡 PARCIAL' : '🔴 PENDENTE'}
        </div>

        <div class="calendar-event-actions">
          <button type="button" class="btn btn-ghost" onclick="editFromDia('${ev.id}')">Editar</button>
          <button type="button" class="btn btn-ghost" onclick="abrirPagamento('${ev.id}')">Registrar pagamento</button>
          <button type="button" class="btn btn-ghost" onclick="closeDiaModal();openContract('${ev.id}')">Contrato</button>
          <button type="button" class="btn btn-ghost" onclick="imprimirReciboEvento('${ev.id}')">Recibo</button>
          <button type="button" class="btn btn-ghost" onclick="imprimirQuitacaoEvento('${ev.id}')">Quitação</button>
          <button type="button" class="btn btn-ghost" onclick="openHistorico('${ev.id}')">Histórico</button>
          <button type="button" class="btn btn-ghost danger-action" onclick="deleteEvent('${ev.id}');closeDiaModal()">Excluir</button>
        </div>
      </div>`;
    }).join('');
  }

  document.getElementById('diaAddBtn').onclick = () => addEventFromDia(dateStr);
  document.getElementById('overlayDia').classList.add('open');
}

function closeDiaModal(){ document.getElementById('overlayDia').classList.remove('open'); }
function editFromDia(id){ closeDiaModal(); switchTab('eventos'); editEvent(id); }
function addEventFromDia(dateStr){
  closeDiaModal();
  switchTab('eventos');
  openEventModal();
  if(dateStr){ document.getElementById('fData').value=dateStr; sincronizarDataVisivel('fData'); }
}

// ---------- RELATÓRIO / DASHBOARD ----------
let relatorioChart = null;
let chartYearSelected = String(new Date().getFullYear());

function anosDisponiveisNoSistema(){
  const anos = new Set();
  events.forEach(ev=>{
    const ano = String(ev.data||'').slice(0,4);
    if(/^\d{4}$/.test(ano)) anos.add(ano);
  });
  despesas.forEach(d=>{
    const ano = String(d.data||'').slice(0,4);
    if(/^\d{4}$/.test(ano)) anos.add(ano);
  });
  return [...anos].sort((a,b)=>Number(a)-Number(b));
}

function renderBotoesAnoGrafico(){
  const box = document.getElementById('chartYearButtons');
  if(!box) return;

  const anos = anosDisponiveisNoSistema();
  const anoAtual = String(new Date().getFullYear());

  if(!anos.includes(chartYearSelected) && chartYearSelected!=='todos'){
    chartYearSelected = anos.includes(anoAtual)
      ? anoAtual
      : (anos.length ? anos[anos.length-1] : anoAtual);
  }

  const opcoes = [...anos.map(ano=>({valor:ano,rotulo:ano})), {valor:'todos',rotulo:'Todos'}];
  box.innerHTML = opcoes.map(op=>`
    <button type="button"
      class="chart-year-btn ${chartYearSelected===op.valor?'active':''}"
      onclick="selecionarAnoGrafico('${op.valor}')">
      ${op.rotulo}
    </button>
  `).join('');
}

function selecionarAnoGrafico(valor){
  chartYearSelected = String(valor);
  renderRelatorio();
}

function renderRelatorio(){
  const rows = buildResumoMensal();
  const monthRows = rows.slice(0, -1);
  const totalRow = rows[rows.length - 1];

  const totalRecebido = events.reduce((s,ev)=>s+Number(ev.valorPago||0),0);
  const lucroClass = totalRow['Saldo Disponível (R$)'] >= 0 ? 'pos' : 'neg';
  const kpis = document.getElementById('relatorioKpis');
  kpis.innerHTML = `
    <div class="stat"><p class="label">Eventos cadastrados</p><p class="value">${events.length}</p></div>
    <div class="stat"><p class="label">Receita contratada</p><p class="value">${fmtMoney(totalRow['Receita Contratada (R$)'])}</p></div>
    <div class="stat"><p class="label">Valor já recebido</p><p class="value">${fmtMoney(totalRecebido)}</p></div>
    <div class="stat"><p class="label">Despesas pagas</p><p class="value">${fmtMoney(totalRow['Despesas Pagas (R$)'])}</p></div>
    <div class="stat"><p class="label">Despesas previstas</p><p class="value" style="color:var(--amber);">${fmtMoney(totalRow['Desp. Fixas Pendentes (R$)'])}</p></div>
    <div class="stat"><p class="label">Saldo disponível</p><p class="value ${lucroClass}">${fmtMoney(totalRow['Saldo Disponível (R$)'])}</p></div>
  `;

  const tbody = document.getElementById('tbodyRelatorio');
  if(!monthRows.length){
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--ink-soft);padding:24px;">Nenhum dado cadastrado ainda.</td></tr>`;
  } else {
    tbody.innerHTML = monthRows.map(r=>{
      const cls = r['Saldo Disponível (R$)'] >= 0 ? 'lucro-pos' : 'lucro-neg';
      const badge = r['Saldo Disponível (R$)']>=0 ? 'b-realizado' : 'b-cancelado';
      return `<tr class="month-clickable" onclick="openMesDetalhes('${r['Chave do Mês']}')" title="Clique para ver os detalhes do mês">
        <td data-label="Mês">${r['Mês']}</td>
        <td class="num" data-label="Eventos">${r['Nº de Eventos']}</td>
        <td class="num" data-label="Valor recebido">${fmtMoney(r['Valor Recebido (R$)'])}</td>
        <td class="num" data-label="Despesas pagas">${fmtMoney(r['Despesas Pagas (R$)'])}</td>
        <td class="num ${cls}" data-label="Saldo disponível">${fmtMoney(r['Saldo Disponível (R$)'])}</td>
        <td data-label="Situação"><span class="badge ${badge}">${r['Situação']}</span></td>
      </tr>`;
    }).join('');
  }

  renderBotoesAnoGrafico();

  let annual = [];
  let labelsGrafico = [];

  if(chartYearSelected==='todos'){
    annual = monthRows
      .filter(r=>r['Chave do Mês'])
      .sort((a,b)=>a['Chave do Mês'].localeCompare(b['Chave do Mês']));
    labelsGrafico = annual.map(r=>{
      const [ano,mes] = r['Chave do Mês'].split('-');
      return `${MONTH_NAMES_PT[Number(mes)-1].slice(0,3)}/${ano}`;
    });
    document.getElementById('chartYearNote').textContent =
      annual.length
        ? 'Resultados de todos os meses com movimentação.'
        : 'Nenhum resultado cadastrado.';
  }else{
    const ano = Number(chartYearSelected);
    annual = Array.from({length:12},(_,i)=>{
      const key = `${ano}-${String(i+1).padStart(2,'0')}`;
      const row = monthRows.find(r=>r['Chave do Mês']===key);
      return row || {
        'Chave do Mês':key,
        'Mês':MONTH_NAMES_PT[i],
        'Nº de Eventos':0,
        'Valor Recebido (R$)':0,
        'Despesas Pagas (R$)':0,
        'Saldo Disponível (R$)':0
      };
    });
    labelsGrafico = MONTH_NAMES_PT.map(m=>m.slice(0,3));
    document.getElementById('chartYearNote').textContent =
      `Resultados de janeiro a dezembro de ${ano}.`;
  }

  desenharGraficoAnualOffline(annual, labelsGrafico);

  const catMap = {};
  despesas.forEach(d=>{
    const key = d.categoria || 'Sem categoria';
    catMap[key] = (catMap[key]||0) + (d.valor||0);
  });
  const catEntries = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);
  const catBox = document.getElementById('categoriaBreakdown');
  if(!catEntries.length){
    catBox.innerHTML = `<p style="color:var(--ink-soft);font-size:13px;margin:0;">Nenhuma despesa mensal cadastrada ainda.</p>`;
  } else {
    const max = catEntries[0][1] || 1;
    catBox.innerHTML = catEntries.map(([cat, val])=>`
      <div class="bar-row">
        <span class="bar-label" title="${escHtml(cat)}">${escHtml(cat)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (val/max)*100)}%"></div></div>
        <span class="bar-value">${fmtMoney(val)}</span>
      </div>
    `).join('');
  }
}


function desenharGraficoAnualOffline(annual, labelsPersonalizados){
  const canvas = document.getElementById('chartMensal');
  const wrap = document.getElementById('chartOfflineWrap');
  const tooltip = document.getElementById('chartOfflineTooltip');
  if(!canvas || !wrap) return;

  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const cssWidth = Math.max(700, wrap.clientWidth || 900);
  const cssHeight = Math.max(260, wrap.clientHeight || 310);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,cssWidth,cssHeight);

  const values = annual.flatMap(r=>[
    Number(r['Valor Recebido (R$)'])||0,
    Number(r['Despesas Pagas (R$)'])||0,
    Number(r['Saldo Disponível (R$)'])||0
  ]);
  const maxPositive = Math.max(0,...values);
  const minNegative = Math.min(0,...values);
  const span = Math.max(1, maxPositive - minNegative);
  const top = 20, bottom = 48, left = 68, right = 20;
  const plotW = cssWidth-left-right;
  const plotH = cssHeight-top-bottom;
  const yFor = value => top + ((maxPositive-value)/span)*plotH;
  const zeroY = yFor(0);

  ctx.font = '11px Inter, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#E4E0D6';
  ctx.fillStyle = '#6B6862';
  ctx.lineWidth = 1;

  const steps = 5;
  for(let i=0;i<=steps;i++){
    const value = maxPositive - (span/steps)*i;
    const y = top + (plotH/steps)*i;
    ctx.beginPath();
    ctx.moveTo(left,y);
    ctx.lineTo(cssWidth-right,y);
    ctx.stroke();
    ctx.fillText('R$ '+Math.round(value).toLocaleString('pt-BR'),left-8,y);
  }

  ctx.strokeStyle = '#9D9991';
  ctx.beginPath();
  ctx.moveTo(left,zeroY);
  ctx.lineTo(cssWidth-right,zeroY);
  ctx.stroke();

  const totalPontos = Math.max(1, annual.length);
  const groupW = plotW/totalPontos;
  const barW = Math.min(18,groupW*0.24);
  const hitAreas = [];
  const lucroPoints = [];

  annual.forEach((r,i)=>{
    const center = left + groupW*(i+.5);
    const receita = Number(r['Valor Recebido (R$)'])||0;
    const despesa = Number(r['Despesas Pagas (R$)'])||0;
    const lucro = Number(r['Saldo Disponível (R$)'])||0;

    const drawBar = (value,x,color)=>{
      const y = yFor(value);
      const height = Math.abs(zeroY-y);
      ctx.fillStyle = color;
      ctx.fillRect(x,Math.min(y,zeroY),barW,Math.max(1,height));
    };
    drawBar(receita,center-barW-2,'#1D9E75');
    drawBar(despesa,center+2,'#E24B4A');
    lucroPoints.push({x:center,y:yFor(lucro),value:lucro});

    ctx.fillStyle='#6B6862';
    ctx.textAlign='center';
    ctx.textBaseline='top';
    const rotulo = Array.isArray(labelsPersonalizados) && labelsPersonalizados[i]
      ? labelsPersonalizados[i]
      : (MONTH_NAMES_PT[i] ? MONTH_NAMES_PT[i].slice(0,3) : String(i+1));
    ctx.fillText(rotulo,center,cssHeight-bottom+12);

    hitAreas.push({
      x:center-groupW/2,
      width:groupW,
      index:i,
      receita,
      despesa,
      lucro,
      eventos:Number(r['Nº de Eventos']||0)
    });
  });

  ctx.strokeStyle='#185FA5';
  ctx.lineWidth=2.5;
  ctx.beginPath();
  lucroPoints.forEach((p,i)=>{
    if(i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y);
  });
  ctx.stroke();
  lucroPoints.forEach(p=>{
    ctx.fillStyle='#185FA5';
    ctx.beginPath();
    ctx.arc(p.x,p.y,3.5,0,Math.PI*2);
    ctx.fill();
  });

  canvas.onmousemove = event=>{
    const rect=canvas.getBoundingClientRect();
    const x=event.clientX-rect.left;
    const area=hitAreas.find(a=>x>=a.x && x<=a.x+a.width);
    if(!area){
      tooltip.style.display='none';
      return;
    }
    const month = Array.isArray(labelsPersonalizados) && labelsPersonalizados[area.index]
      ? labelsPersonalizados[area.index]
      : (MONTH_NAMES_PT[area.index] || `Período ${area.index+1}`);
    tooltip.innerHTML=`
      <strong>${month}</strong><br>
      Receita: ${fmtMoney(area.receita)}<br>
      Despesa: ${fmtMoney(area.despesa)}<br>
      Lucro / Prejuízo: ${fmtMoney(area.lucro)}<br>
      Eventos: ${area.eventos}
    `;
    tooltip.style.display='block';
    const desiredLeft=Math.min(wrap.clientWidth-tooltip.offsetWidth-8,Math.max(8,x+12));
    tooltip.style.left=desiredLeft+'px';
    tooltip.style.top='12px';
  };
  canvas.onmouseleave=()=>{tooltip.style.display='none';};
}

let resizeGraficoTimer=null;
window.addEventListener('resize',()=>{
  clearTimeout(resizeGraficoTimer);
  resizeGraficoTimer=setTimeout(()=>{
    const painel=document.getElementById('paneRelatorio');
    if(painel && painel.style.display!=='none') renderRelatorio();
  },180);
});

function openMesDetalhes(key){
  const eventosMes = events.filter(ev=>monthKey(ev.data)===key).sort((a,b)=>a.data.localeCompare(b.data));
  const despesasMes = despesas.filter(d=>monthKey(d.data)===key).sort((a,b)=>a.data.localeCompare(b.data));
  const row = buildResumoMensal().find(r=>r['Chave do Mês']===key);
  if(!row) return;

  document.getElementById('mesDetalhesTitulo').textContent = `Detalhes — ${row['Mês']}`;
  const eventosHtml = eventosMes.length ? eventosMes.map(ev=>`
    <div class="month-detail-item">
      <span>${fmtDate(ev.data)}</span>
      <span><strong>${escHtml(ev.cliente)}</strong><br>${escHtml(ev.tipo||'Evento')}</span>
      <span>${fmtMoney(totalContrato(ev))}</span>
      <span>${pagamentoLabel(ev)}</span>
    </div>`).join('') : '<p style="color:var(--ink-soft);">Nenhum evento neste mês.</p>';

  const despesasHtml = despesasMes.length ? despesasMes.map(d=>`
    <div class="month-detail-item">
      <span>${fmtDate(d.data)}</span>
      <span><strong>${escHtml(d.descricao)}</strong><br>${escHtml(d.categoria||'Sem categoria')}</span>
      <span>${fmtMoney(d.valor)}</span>
      <span class="badge ${d.pago?'badge-pago':'badge-pendente'}">${d.pago?'Pago':'Pendente'}</span>
    </div>`).join('') : '<p style="color:var(--ink-soft);">Nenhuma despesa mensal neste mês.</p>';

  document.getElementById('mesDetalhesConteudo').innerHTML = `
    <div class="month-detail-summary">
      <div><span>Receita</span><strong>${fmtMoney(row['Valor Recebido (R$)'])}</strong></div>
      <div><span>Despesas pagas</span><strong>${fmtMoney(row['Despesas Pagas (R$)'])}</strong></div>
      <div><span>Despesas previstas</span><strong>${fmtMoney(row['Desp. Fixas Pendentes (R$)'])}</strong></div>
      <div><span>Resultado projetado</span><strong>${fmtMoney(row['Saldo Disponível (R$)'])}</strong></div>
    </div>
    <div class="month-detail-section"><h3>Eventos</h3>${eventosHtml}</div>
    <div class="month-detail-section"><h3>Despesas mensais</h3>${despesasHtml}</div>
  `;
  document.getElementById('overlayMesDetalhes').classList.add('open');
}
function closeMesDetalhes(){
  document.getElementById('overlayMesDetalhes').classList.remove('open');
}

const MONTH_NAMES_PT = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
function monthKey(dateStr){ return dateStr.slice(0,7); }
function monthLabel(key){ const [y,m]=key.split('-'); return `${MONTH_NAMES_PT[parseInt(m,10)-1]}/${y}`; }

function buildResumoMensal(){
  const map={};
  const hoje=dataHojeISO();
  const ensure=key=>{
    if(!key)return null;
    if(!map[key])map[key]={
      eventos:0,contratado:0,recebido:0,
      funcionarioPago:0,variadaPaga:0,
      fixaPaga:0,fixaPendente:0,
      funcionarioFuturo:0,variadaFutura:0
    };
    return map[key];
  };

  events.forEach(ev=>{
    normalizarPagamentosEvento(ev);
    const chaveEvento=monthKey(ev.data);

    if(eventoAtivo(ev)){
      const m=ensure(chaveEvento);
      if(m){
        m.eventos++;
        m.contratado+=totalContrato(ev);
        if(ev.data<=hoje){
          m.funcionarioPago+=sumRows(ev.funcionarios);
          m.variadaPaga+=sumRows(ev.variadas);
        }else{
          m.funcionarioFuturo+=sumRows(ev.funcionarios);
          m.variadaFutura+=sumRows(ev.variadas);
        }
      }
    }

    pagamentosEvento(ev).forEach(p=>{
      const m=ensure(monthKey(p.data));
      if(m)m.recebido+=Number(p.valor||0);
    });
  });

  despesas.forEach(d=>{
    if(d.pago===true){
      const m=ensure(monthKey(d.dataPagamento||d.data));
      if(m)m.fixaPaga+=Number(d.valor||0);
    }else{
      const m=ensure(monthKey(d.data));
      if(m)m.fixaPendente+=Number(d.valor||0);
    }
  });

  const rows=Object.keys(map).sort().map(key=>{
    const m=map[key];
    const despesasPagas=m.funcionarioPago+m.variadaPaga+m.fixaPaga;
    const despesasPendentes=m.funcionarioFuturo+m.variadaFutura+m.fixaPendente;
    const saldoDisponivel=m.recebido-despesasPagas;
    const resultadoPrevisto=m.contratado-despesasPagas-despesasPendentes;

    return{
      'Chave do Mês':key,
      'Mês':monthLabel(key),
      'Nº de Eventos':m.eventos,
      'Receita Contratada (R$)':round2(m.contratado),
      'Valor Recebido (R$)':round2(m.recebido),
      'A Receber (R$)':round2(Math.max(0,m.contratado-m.recebido)),
      'Desp. Funcionários Pagas (R$)':round2(m.funcionarioPago),
      'Desp. Variadas Pagas (R$)':round2(m.variadaPaga),
      'Desp. Fixas Pagas (R$)':round2(m.fixaPaga),
      'Despesas Pendentes (R$)':round2(despesasPendentes),
      'Despesas Pagas (R$)':round2(despesasPagas),
      'Saldo Disponível (R$)':round2(saldoDisponivel),
      'Resultado Previsto (R$)':round2(resultadoPrevisto),
      'Situação':saldoDisponivel>=0?'Saldo positivo':'Saldo negativo'
    };
  });

  const numeric=rows.length?Object.keys(rows[0]).filter(k=>typeof rows[0][k]==='number'):[];
  const total=Object.fromEntries([
    ['Chave do Mês',''],
    ['Mês','TOTAL GERAL'],
    ...numeric.map(k=>[k,0]),
    ['Situação','']
  ]);
  rows.forEach(r=>numeric.forEach(k=>total[k]+=Number(r[k]||0)));
  numeric.forEach(k=>total[k]=round2(total[k]));
  total['Situação']=(total['Saldo Disponível (R$)']||0)>=0?'Saldo positivo':'Saldo negativo';
  rows.push(total);
  return rows;
}
function round2(n){ return Math.round((n||0)*100)/100; }

function xmlEscape(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function sheetXml(nome,rows){
  const cols=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const h=`<Row>${cols.map(c=>`<Cell><Data ss:Type="String">${xmlEscape(c)}</Data></Cell>`).join('')}</Row>`;
  const b=rows.map(r=>`<Row>${cols.map(c=>{const v=r[c],n=typeof v==='number'&&Number.isFinite(v);return`<Cell><Data ss:Type="${n?'Number':'String'}">${xmlEscape(v)}</Data></Cell>`;}).join('')}</Row>`).join('');
  return`<Worksheet ss:Name="${xmlEscape(nome.slice(0,31))}"><Table>${h}${b}</Table></Worksheet>`;
}
function exportExcel(){
  const resumo=buildResumoMensal();
  const eventos=events.map(ev=>({'Data do evento':ev.data,'Cliente':ev.cliente,'CPF':ev.cpf||'','Telefone':ev.telefone||'','Tipo':ev.tipo||'','Total contratado (R$)':totalContrato(ev),'Total pago (R$)':valorPago(ev),'Saldo (R$)':saldoPagamento(ev),'Status':ev.status||'','Pagamentos':(ev.pagamentos||[]).map(p=>`${p.data} - ${fmtMoney(p.valor)} - ${p.forma||''}`).join(' | ')}));
  const gastos=despesas.map(d=>({'Data de referência':d.data,'Data do pagamento':d.dataPagamento||'','Descrição':d.descricao,'Categoria':d.categoria||'','Tipo':d.tipo,'Valor (R$)':Number(d.valor||0),'Pagamento':d.pago?'Pago':'Pendente'}));
  const xml=`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheetXml('Resumo Mensal',resumo)}${sheetXml('Eventos',eventos)}${sheetXml('Despesas',gastos)}</Workbook>`;
  const blob=new Blob([xml],{type:'application/vnd.ms-excel'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='controle_eventos_exportado.xls';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
