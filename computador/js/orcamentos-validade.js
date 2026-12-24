// Orçamentos: valem 7 dias, não seguram a data e terminam em "Fechou" ou "Não fechou".
// Regras decididas com o Weligton em 24/12/2026.
(function(){
  'use strict';
  const VALIDADE_DIAS=7;
  const MOTIVOS=['Achou caro','Fechou em outro lugar','Desistiu da festa','Não respondeu mais'];
  const ehOrcamento=(ev)=>String(ev?.status||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()==='orcamento';
  const diaISO=(d)=>{const x=new Date(d);return isNaN(x)?'':`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;};
  const diasEntre=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000);

  // Quando o orçamento foi feito: o primeiro registro do histórico (ou o campo próprio, se houver).
  function criadoEm(ev){
    if(ev?.orcamentoCriadoEm) return diaISO(ev.orcamentoCriadoEm);
    const datas=(Array.isArray(ev?.historico)?ev.historico:[]).map(h=>h&&h.data).filter(Boolean).sort();
    return datas.length?diaISO(datas[0]):'';
  }
  // Outro evento já fechado (não orçamento, não cancelado) ocupando o mesmo período.
  function dataOcupadaPor(ev){
    const lista=typeof events!=='undefined'&&Array.isArray(events)?events:[];
    const sobrepoe=typeof eventosSobrepoem==='function'?eventosSobrepoem:(a,b)=>a.data===b.data;
    return lista.find(x=>x&&x.id!==ev.id&&x.status!=='Cancelado'&&!ehOrcamento(x)&&sobrepoe(x,ev))||null;
  }
  // Situação do orçamento hoje: quantos dias faltam para vencer, ou há quanto venceu.
  function situacao(ev,hoje){
    hoje=hoje||diaISO(new Date());
    const feito=criadoEm(ev);
    const ocupada=dataOcupadaPor(ev);
    if(ocupada) return {vencido:false,ocupada:true,texto:'data já fechada por outro cliente',classe:'mal',feito};
    if(!feito) return {vencido:false,ocupada:false,texto:`vale ${VALIDADE_DIAS} dias`,classe:'neutro',feito};
    const vence=diaISO(new Date(new Date(feito+'T12:00:00').getTime()+VALIDADE_DIAS*86400000));
    const falta=diasEntre(hoje,vence);
    if(falta<0){const ha=-falta;return {vencido:true,ocupada:false,texto:`vencido há ${ha} ${ha===1?'dia':'dias'}`,classe:'mal',feito,vence};}
    if(falta===0) return {vencido:false,ocupada:false,texto:'vence hoje',classe:'atencao',feito,vence};
    return {vencido:false,ocupada:false,texto:`vence em ${falta} ${falta===1?'dia':'dias'}`,classe:falta<=2?'atencao':'neutro',feito,vence};
  }
  function abertos(hoje){
    hoje=hoje||diaISO(new Date());
    const lista=typeof events!=='undefined'&&Array.isArray(events)?events:[];
    return lista.filter(e=>ehOrcamento(e)&&(e.data||'')>=hoje).map(e=>({ev:e,s:situacao(e,hoje)}))
      .sort((a,b)=>(b.s.vencido-a.s.vencido)||(b.s.ocupada-a.s.ocupada)||String(a.s.vence||'9').localeCompare(String(b.s.vence||'9'))||String(a.ev.data).localeCompare(String(b.ev.data)));
  }
  function redesenhar(){
    ['renderEventos','renderCalendario','renderFinanceiroProfissional'].forEach(n=>{try{if(typeof window[n]==='function')window[n]();}catch(e){}});
    try{window.wilTelas?.render?.();}catch(e){}
  }

  // Janela com os 4 motivos (mesmo visual da janela de confirmação).
  function perguntarMotivo(ev){
    return new Promise(resolve=>{
      const fundo=document.createElement('div'); fundo.className='w-segurar-fundo';
      fundo.innerHTML=`<div class="w-segurar w-motivo" role="dialog" aria-modal="true" aria-labelledby="wMotT"><h3 id="wMotT">Por que não fechou?</h3><p></p><div class="w-motivos"></div><button type="button" class="w-segurar-nao">Voltar</button></div>`;
      fundo.querySelector('p').textContent=`${ev.cliente||'Cliente'} · festa ${typeof fmtDate==='function'?fmtDate(ev.data):ev.data}. O orçamento sai da lista e a data continua livre.`;
      const caixa=fundo.querySelector('.w-motivos');
      let fim=false;
      const fechar=(v)=>{if(fim)return;fim=true;document.removeEventListener('keydown',tecla);fundo.classList.add('saindo');setTimeout(()=>fundo.remove(),160);resolve(v);};
      MOTIVOS.forEach(m=>{const b=document.createElement('button');b.type='button';b.className='w-motivo-btn';b.textContent=m;b.addEventListener('click',()=>fechar(m));caixa.appendChild(b);});
      const tecla=e=>{if(e.key==='Escape')fechar(null);};
      document.addEventListener('keydown',tecla);
      fundo.querySelector('.w-segurar-nao').addEventListener('click',()=>fechar(null));
      fundo.addEventListener('click',e=>{if(e.target===fundo)fechar(null);});
      document.body.appendChild(fundo);
      setTimeout(()=>caixa.firstElementChild?.focus(),30);
    });
  }

  async function naoFechou(id){
    const ev=(typeof events!=='undefined'?events:[]).find(e=>e.id===id); if(!ev||!ehOrcamento(ev)) return false;
    const motivo=await perguntarMotivo(ev); if(!motivo) return false;
    const antes={status:ev.status,naoFechou:ev.naoFechou};
    ev.status='Cancelado';
    ev.naoFechou={motivo,em:new Date().toISOString()};
    if(typeof registrarHistorico==='function') registrarHistorico(ev,`Orçamento não fechou: ${motivo}.`);
    if(typeof registrarAuditoria==='function') registrarAuditoria('Orçamento não fechou','Evento',`${ev.cliente||''} — ${motivo}`);
    if(typeof persistEventos==='function') await persistEventos();
    redesenhar();
    if(typeof window.wilAviso==='function') window.wilAviso('Orçamento encerrado',{detalhe:`${ev.cliente||''} · ${motivo}`,desfeitoTexto:ev.cliente||'',desfazer:async()=>{
      ev.status=antes.status; if(antes.naoFechou) ev.naoFechou=antes.naoFechou; else delete ev.naoFechou;
      if(typeof registrarHistorico==='function') registrarHistorico(ev,'Orçamento reaberto (desfeito).');
      if(typeof persistEventos==='function') await persistEventos(); redesenhar();
    }});
    return true;
  }
  // "Fechou": abre o pagamento. Só o sinal garante a data; ao registrar, o orçamento vira Confirmado sozinho.
  function fechou(id){
    const ev=(typeof events!=='undefined'?events:[]).find(e=>e.id===id); if(!ev) return false;
    const outro=dataOcupadaPor(ev);
    if(outro&&!window.confirm(`Atenção: ${outro.cliente||'outro cliente'} já fechou esse período (${outro.status}).\n\nQuer registrar o sinal mesmo assim?`)) return false;
    if(typeof abrirPagamento==='function') abrirPagamento(id);
    if(typeof window.wilAviso==='function') window.wilAviso('Registre o sinal',{detalhe:'Só o sinal garante a data. Ao salvar, o orçamento vira Confirmado.',segundos:6});
    return true;
  }
  // Resumo dos que não fecharam num mês (para a tela de documentos/relatórios).
  function motivosDoMes(mes){
    const lista=typeof events!=='undefined'&&Array.isArray(events)?events:[];
    const c={}; MOTIVOS.forEach(m=>c[m]=0);
    lista.forEach(e=>{if(e?.naoFechou?.motivo&&String(e.naoFechou.em||'').slice(0,7)===mes) c[e.naoFechou.motivo]=(c[e.naoFechou.motivo]||0)+1;});
    return c;
  }

  window.wilOrc={VALIDADE_DIAS,MOTIVOS,ehOrcamento,criadoEm,situacao,abertos,dataOcupadaPor,naoFechou,fechou,motivosDoMes};
})();
