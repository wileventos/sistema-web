document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('.overlay .modal').forEach(modal=>{
    modal.addEventListener('click',evento=>evento.stopPropagation());
  });
});

function atualizarModoResponsivo(){
  const w=window.innerWidth;
  const h=window.innerHeight;
  document.documentElement.classList.toggle('viewport-compacto',h<=820);
  document.documentElement.classList.toggle('viewport-estreito',w<=1120);
}
window.addEventListener('resize',()=>{
  atualizarModoResponsivo();
  clearTimeout(window.__wilResizeTimer);
  window.__wilResizeTimer=setTimeout(()=>{
    const active=document.querySelector('.pane-active');
    if(active?.id==='paneEventos') renderEventos();
    if(active?.id==='paneFinanceiro') renderFinanceiroProfissional();
    if(active?.id==='paneCalendario') renderCalendario();
    if(active?.id==='paneGestao') renderGestaoProfissional();
  },120);
});
document.addEventListener('DOMContentLoaded',atualizarModoResponsivo);
