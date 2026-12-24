// WIL EVENTOS · Interface 2027 (Fase 3): monta o menu lateral com os botões que já existem.
// Não muda nenhuma regra do sistema: só reorganiza a tela. Para voltar ao visual antigo,
// basta tirar a classe ui2027 do <body>.
(function(){
  const ITENS=[
    {id:'tabEventosBtn',   nome:'Hoje',          sub:'O que precisa de atenção hoje'},
    {id:'tabCalendarioBtn',nome:'Agenda',        sub:'Datas ocupadas e livres'},
    {id:'tabFinanceiroBtn',nome:'Financeiro',    sub:'Entradas, saídas e contas a receber'},
    {id:'tabDespesasBtn',  nome:'Despesas',      sub:'Despesas mensais da empresa'},
    {id:'tabGestaoBtn',    nome:'Administração', sub:'Usuários, backups e configurações'}
  ];
  function textoDoBotao(btn,nome){
    const ico=btn.querySelector('.modern-ico');
    btn.textContent='';
    if(ico) btn.appendChild(ico);
    btn.appendChild(document.createTextNode(nome));
  }
  function atualizarTitulo(){
    if(document.querySelector('.w-tela.pane-active')) return;
    const ativo=ITENS.find(i=>{const b=document.getElementById(i.id);return b&&b.classList.contains('active');})||ITENS[0];
    const h1=document.querySelector('header .wil-brand-text h1');
    const sub=document.querySelector('header .wil-brand-text .sub');
    const t=ativo.nome==='Hoje'?dataExtenso():ativo.nome, st=ativo.nome==='Hoje'?(typeof window.wilResumoHoje==='function'?window.wilResumoHoje():''):ativo.sub;
    if(h1&&h1.textContent!==t) h1.textContent=t;
    if(sub&&sub.textContent!==st) sub.textContent=st;
  }
  function dataExtenso(){
    try{const s=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});return s.charAt(0).toUpperCase()+s.slice(1);}catch(e){return '';}
  }
  function montar(){
    if(document.getElementById('wilMenu')) return;
    const wrap=document.querySelector('.wrap'); const tabs=document.querySelector('.tabs');
    if(!wrap||!tabs) return;
    const menu=document.createElement('nav');
    menu.id='wilMenu'; menu.setAttribute('aria-label','Menu principal');
    const marca=document.createElement('div'); marca.className='wil-menu-marca';
    const logo=document.querySelector('.wil-brand-logo');
    if(logo){const img=document.createElement('img');img.src=logo.getAttribute('src');img.alt='';marca.appendChild(img);}
    marca.appendChild(document.createTextNode('WIL EVENTOS'));
    menu.appendChild(marca);
    ITENS.forEach(i=>{const b=document.getElementById(i.id); if(b){textoDoBotao(b,i.nome); menu.appendChild(b);}});
    const rod=document.createElement('div'); rod.className='wil-menu-rodape';
    const quem=document.createElement('div'); quem.id='wilMenuUsuario';
    const sair=document.createElement('button'); sair.type='button'; sair.className='btn'; sair.textContent='Sair';
    sair.addEventListener('click',()=>{ if(typeof encerrarSessao==='function') encerrarSessao(); });
    rod.appendChild(quem); rod.appendChild(sair); menu.appendChild(rod);
    wrap.insertBefore(menu,wrap.firstChild);
    document.body.classList.add('ui2027');
    atualizarTitulo(); atualizarUsuario();
  }
  function atualizarUsuario(){
    const q=document.getElementById('wilMenuUsuario'); if(!q) return;
    const n=document.getElementById('usuarioSessaoNome'), p=document.getElementById('usuarioSessaoPerfil');
    const t=[n&&n.textContent,p&&p.textContent].filter(Boolean).join(' · ');
    if(q.textContent!==t) q.textContent=t;
  }
  // acompanha a troca de tela sem mexer na função original
  const original=window.switchTab;
  if(typeof original==='function'){
    window.switchTab=function(t){ const r=original.apply(this,arguments); try{atualizarTitulo();}catch(e){} return r; };
  }
  document.addEventListener('DOMContentLoaded',montar);
  if(document.readyState!=='loading') montar();
  // nome do usuário muda depois do login
  function vigiar(){
    const box=document.getElementById('usuarioSessaoBox'); const menu=document.getElementById('wilMenu');
    const obs=new MutationObserver(()=>{atualizarUsuario();atualizarTitulo();});
    if(box) obs.observe(box,{subtree:true,childList:true,characterData:true});
    if(menu) obs.observe(menu,{subtree:true,attributes:true,attributeFilter:['class']});
  }
  document.addEventListener('DOMContentLoaded',vigiar);
  if(document.readyState!=='loading') vigiar();
  window.wilInterface2027={atualizarTitulo,atualizarUsuario};
})();

// ===== Animações aprovadas: 2) número que gira · 6) pilha de avisos · 8) certinho · 10) apagar que fecha =====
(function(){
  const reduzir=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt=(v)=>{try{return v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}catch(e){return 'R$ '+v.toFixed(2);}};
  const esc=(s)=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // ---- 6 + 8: pilha de avisos com certinho que se desenha
  function caixa(){let c=document.getElementById('wilAvisos');if(!c){c=document.createElement('div');c.id='wilAvisos';c.setAttribute('role','status');c.setAttribute('aria-live','polite');document.body.appendChild(c);}return c;}
  function wilAviso(texto,op={}){
    const c=caixa(); const el=document.createElement('div');
    el.className='wil-aviso'+(op.tipo==='erro'?' erro':'');
    const ico=op.tipo==='erro'?'<path class="traco" d="M7 7l10 10M17 7L7 17"/>':'<path class="traco" d="M5 12.5l4.5 4.5L19 7.5"/>';
    el.innerHTML=`<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ico}</svg></span><span class="txt">${esc(texto)}${op.detalhe?`<small>${esc(op.detalhe)}</small>`:''}</span>`;
    let feito=false;
    const fechar=()=>{if(feito)return;feito=true;el.classList.add('sai');setTimeout(()=>el.remove(),reduzir()?0:230);};
    if(typeof op.desfazer==='function'){const b=document.createElement('button');b.type='button';b.textContent='Desfazer';b.addEventListener('click',async()=>{fechar();try{await op.desfazer();wilAviso('Desfeito',{detalhe:op.desfeitoTexto||''});}catch(e){wilAviso('Não foi possível desfazer',{tipo:'erro'});}});el.appendChild(b);}
    c.appendChild(el);
    while(c.children.length>4) c.firstElementChild.remove();
    setTimeout(fechar,(op.segundos||(op.desfazer?7:4))*1000);
    return el;
  }
  window.wilAviso=wilAviso;
  // ---- 2: número que gira (valores em R$ dos quadros de resumo)
  const lerBRL=(t)=>{const m=String(t).match(/-?R\$\s*-?[\d.]+,\d{2}/);if(!m)return null;return Number(m[0].replace(/[^\d,-]/g,'').replace(',','.'));};
  function girar(el,de,para){
    if(reduzir()||de===para||!Number.isFinite(de)||!Number.isFinite(para))return;
    el.dataset.wilGirando='1'; const ini=performance.now(), dur=450, final=el.textContent;
    const passo=(t)=>{const p=Math.min(1,(t-ini)/dur), e=1-Math.pow(1-p,3);
      if(p<1){el.textContent=fmt(de+(para-de)*e);requestAnimationFrame(passo);} else {el.textContent=final;delete el.dataset.wilGirando;}};
    requestAnimationFrame(passo);
  }
  const ALVOS='.stat .value, .finance-kpi strong, .finance-kpi .value, [data-wil-numero]';
  const memoria=new WeakMap();
  function vigiarNumeros(){
    document.querySelectorAll(ALVOS).forEach(el=>{ if(!memoria.has(el)) memoria.set(el,lerBRL(el.textContent)); });
  }
  const obs=new MutationObserver(muts=>{
    const vistos=new Set();
    muts.forEach(m=>{let n=m.target.nodeType===1?m.target:m.target.parentElement; if(!n)return;
      (n.matches&&n.matches(ALVOS)?[n]:[...(n.querySelectorAll?n.querySelectorAll(ALVOS):[])]).forEach(el=>vistos.add(el));
      const p=n.closest&&n.closest(ALVOS); if(p) vistos.add(p);});
    vistos.forEach(el=>{ if(el.dataset.wilGirando)return; const novo=lerBRL(el.textContent); const velho=memoria.get(el); memoria.set(el,novo); if(velho!=null&&novo!=null&&velho!==novo) girar(el,velho,novo); });
  });
  function iniciarNumeros(){ vigiarNumeros(); ['financeKpis','paneDespesas','paneEventos','paneFinanceiro'].forEach(id=>{const c=document.getElementById(id); if(c) obs.observe(c,{subtree:true,childList:true,characterData:true});}); }
  // ---- avisos depois das ações que já existem (sem mudar as regras)
  function embrulhar(nome,depois){
    const orig=window[nome]; if(typeof orig!=='function'||orig.__wil)return;
    const f=async function(){ const antes=depois.antes?depois.antes.apply(this,arguments):null; const r=await orig.apply(this,arguments); try{depois.fim(antes,arguments);}catch(e){} return r; };
    f.__wil=true; window[nome]=f;
  }
  function instalarAvisos(){
    embrulhar('salvarPagamentoRapido',{
      antes(){const ev=(typeof events!=='undefined'?events:[]).find(x=>x.id===(typeof pagamentoEventoSelecionado!=='undefined'?pagamentoEventoSelecionado:null));return ev?{ev,n:(ev.pagamentos||[]).length}:null;},
      fim(a){ if(!a)return; const p=(a.ev.pagamentos||[]); if(p.length>a.n){const ult=p[p.length-1]; const falta=typeof saldoPagamento==='function'?saldoPagamento(a.ev):null;
        wilAviso(`Pagamento de ${fmt(Number(ult.valor)||0)} salvo`,{detalhe:`${a.ev.cliente||'Cliente'} · ${falta!=null&&falta<=0.009?'quitado':'falta '+fmt(falta||0)}`});} }
    });
    embrulhar('saveEvent',{ antes(){return {n:(typeof events!=='undefined'?events:[]).length, id:(document.getElementById('eventId')||{}).value||''};},
      fim(a){ const n=(typeof events!=='undefined'?events:[]).length; const aberto=document.querySelector('.overlay.open #fCliente, .modal.show #fCliente'); if(n>a.n) wilAviso('Evento salvo',{detalhe:(document.getElementById('fCliente')||{}).value||''}); else if(!aberto&&a.id) wilAviso('Evento atualizado'); } });
    embrulhar('saveDespesa',{ antes(){return (typeof despesas!=='undefined'?despesas:[]).length;}, fim(n){ const aberto=document.getElementById('overlayDespesa')?.classList.contains('open'); if(!aberto) wilAviso((typeof despesas!=='undefined'?despesas:[]).length>n?'Saída lançada':'Saída atualizada'); } });
    embrulhar('marcarDespesaPaga',{ antes(id){const d=(typeof despesas!=='undefined'?despesas:[]).find(x=>x.id===id);return d?{d,pago:d.pago}:null;}, fim(a){ if(a&&a.d.pago&&!a.pago) wilAviso('Marcada como paga',{detalhe:`${a.d.descricao||'Saída'} · ${fmt(Number(a.d.valor)||0)}`}); } });
    // 10: excluir saída fecha a linha e oferece "Desfazer"
    if(typeof window.deleteDespesa==='function'&&!window.deleteDespesa.__wil){
      const nova=async function(id){
        const lista=despesas; const i=lista.findIndex(x=>x.id===id); const d=lista[i]; if(!d)return;
        if(typeof bloquearAlteracaoMesFechado==='function'&&bloquearAlteracaoMesFechado(d.dataPagamento||d.data,'excluir esta despesa'))return;
        const btn=document.querySelector(`[onclick*="deleteDespesa('${CSS.escape(id)}')"]`); const linha=btn&&btn.closest('tr, li, .despesa-item, .finance-row');
        if(linha&&!reduzir()){ linha.style.height=linha.offsetHeight+'px'; linha.offsetHeight; linha.classList.add('wil-fechando'); linha.style.height='0px'; await new Promise(r=>setTimeout(r,280)); }
        despesas=lista.filter(x=>x.id!==id); await persistDespesas(); renderDespesas(); if(typeof renderFinanceiroProfissional==='function')renderFinanceiroProfissional();
        wilAviso('Saída excluída',{detalhe:`${d.descricao||''} · ${fmt(Number(d.valor)||0)}`,desfeitoTexto:d.descricao||'',
          desfazer:async()=>{ if((typeof despesas!=='undefined'?despesas:[]).some(x=>x.id===d.id))return; const atual=despesas.slice(); atual.splice(Math.min(i,atual.length),0,d); despesas=atual; await persistDespesas(); renderDespesas(); if(typeof renderFinanceiroProfissional==='function')renderFinanceiroProfissional(); }});
      };
      nova.__wil=true; window.deleteDespesa=nova;
    }
  }
  // ---- 2: segurar para confirmar (ações que não têm volta)
  window.wilSegurar=function({titulo,texto,botao='Segure para excluir',segundos=1.2}){
    return new Promise(resolve=>{
      const fundo=document.createElement('div'); fundo.className='w-segurar-fundo';
      fundo.innerHTML=`<div class="w-segurar" role="alertdialog" aria-modal="true" aria-labelledby="wSegT"><h3 id="wSegT"></h3><p></p><button type="button" class="w-segurar-btn"><span class="w-segurar-txt"></span><span class="w-segurar-barra"><span class="w-segurar-txt w-segurar-txt2"></span></span></button><button type="button" class="w-segurar-nao">Não, voltar</button></div>`;
      fundo.querySelector('h3').textContent=titulo; fundo.querySelector('p').textContent=texto; const dizer=(t)=>fundo.querySelectorAll('.w-segurar-txt').forEach(x=>x.textContent=t); dizer(botao);
      document.body.appendChild(fundo);
      const b=fundo.querySelector('.w-segurar-btn'), barra=fundo.querySelector('.w-segurar-barra'); fundo.querySelector('.w-segurar-txt2').style.width=b.offsetWidth+'px';
      let t=null, ini=0, raf=0, fim=false;
      const fechar=(ok)=>{ if(fim)return; fim=true; cancelAnimationFrame(raf); document.removeEventListener('keydown',tecla); fundo.classList.add('saindo'); setTimeout(()=>fundo.remove(),160); resolve(ok); };
      const passo=(agora)=>{ const p=Math.min(1,(agora-ini)/(segundos*1000)); barra.style.width=(p*100)+'%'; if(p>=1){ b.classList.add('feito'); dizer('Excluído'); setTimeout(()=>fechar(true),260); } else raf=requestAnimationFrame(passo); };
      const comecar=(e)=>{ if(fim||t)return; e.preventDefault(); t=1; ini=performance.now(); b.classList.add('segurando'); raf=requestAnimationFrame(passo); };
      const soltar=()=>{ if(fim||!t)return; t=null; cancelAnimationFrame(raf); b.classList.remove('segurando'); barra.style.width='0%'; dizer('Continue segurando até encher'); setTimeout(()=>{ if(!fim&&!t) dizer(botao); },1400); };
      b.addEventListener('pointerdown',comecar); ['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,soltar));
      b.addEventListener('keydown',e=>{ if((e.key===' '||e.key==='Enter')&&!e.repeat) comecar(e); }); b.addEventListener('keyup',e=>{ if(e.key===' '||e.key==='Enter') soltar(); });
      const tecla=e=>{ if(e.key==='Escape') fechar(false); }; document.addEventListener('keydown',tecla);
      fundo.querySelector('.w-segurar-nao').addEventListener('click',()=>fechar(false));
      fundo.addEventListener('click',e=>{ if(e.target===fundo) fechar(false); });
      setTimeout(()=>b.focus(),30);
    });
  };
  function instalarSegurar(){
    const orig=window.deleteEvent; if(typeof orig!=='function'||orig.__wil)return;
    const nova=async function(id){
      const ev=(typeof events!=='undefined'?events:[]).find(e=>e.id===id);
      if(ev&&typeof bloquearAlteracaoMesFechado==='function'&&bloquearAlteracaoMesFechado(ev.data,'excluir este evento'))return;
      const ok=await window.wilSegurar({titulo:'Excluir este evento?',texto:ev?`${ev.cliente||'Cliente'} · ${typeof fmtDate==='function'?fmtDate(ev.data):ev.data}. O evento e os pagamentos dele somem do sistema.`:'Esta ação não pode ser desfeita.'});
      if(!ok)return;
      const c=window.confirm; window.confirm=()=>true;
      try{ await orig.apply(this,arguments); } finally{ window.confirm=c; }
      wilAviso('Evento excluído',{detalhe:ev?`${ev.cliente||''} · ${typeof fmtDate==='function'?fmtDate(ev.data):''}`:''});
    };
    nova.__wil=true; window.deleteEvent=nova;
  }
  // ---- 6: botão que vira barra de progresso (ações que demoram)
  window.wilProgresso=async function(botao,acao,pronto='Pronto'){
    if(!botao||botao.classList.contains('w-prog')) return acao();
    const largura=botao.offsetWidth; botao.style.minWidth=largura+'px'; const html=botao.innerHTML;
    botao.classList.add('w-prog'); botao.setAttribute('aria-busy','true'); botao.disabled=true;
    let r, erro=null; try{ r=await acao(); }catch(e){ erro=e; }
    botao.classList.remove('w-prog'); botao.removeAttribute('aria-busy');
    if(!erro&&r!==false&&!(r&&r.ok===false)){ botao.classList.add('w-prog-ok'); botao.innerHTML=`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="w-traco" d="M5 12.5l4.5 4.5L19 7.5"/></svg> ${pronto}`; await new Promise(x=>setTimeout(x,1100)); botao.classList.remove('w-prog-ok'); }
    botao.innerHTML=html; botao.disabled=false; botao.style.minWidth='';
    if(erro) throw erro; return r;
  };
  function instalarProgresso(){
    [['fazerBackupAutomaticoAgora','Backup feito'],['exportBackup','Arquivo pronto']].forEach(([nome,pronto])=>{
      const orig=window[nome]; if(typeof orig!=='function'||orig.__wilProg)return;
      const f=function(){ const b=document.activeElement&&document.activeElement.tagName==='BUTTON'?document.activeElement:null; const args=arguments, eu=this; return window.wilProgresso(b,()=>orig.apply(eu,args),pronto); };
      f.__wilProg=true; window[nome]=f;
    });
  }
  function iniciar(){ instalarAvisos(); iniciarNumeros(); instalarSegurar(); instalarProgresso(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
