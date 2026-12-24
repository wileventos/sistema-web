(function(){
  'use strict';

  const COPYABLE_SELECTOR = [
    'input:not([type="password"])',
    'textarea',
    '[contenteditable="true"]',
    '.allow-copy',
    '.wil-msg-body',
    '.wil-rec-msg-body',
    '#contractPreview',
    '#historicoConteudo',
    '#mesDetalhesConteudo'
  ].join(',');

  function isCopyableTarget(target){
    return !!(target && target.closest && target.closest(COPYABLE_SELECTOR));
  }

  function selectedTextFor(target){
    const field = target?.closest?.('input:not([type="password"]), textarea');
    if(field && typeof field.selectionStart === 'number' && typeof field.selectionEnd === 'number'){
      return String(field.value || '').slice(field.selectionStart, field.selectionEnd);
    }
    const selection = window.getSelection?.();
    return selection ? String(selection.toString() || '') : '';
  }

  async function writeClipboard(text){
    const value = String(text || '');
    if(!value) return false;
    try{
      if(window.wilEventosDesktop?.copyText){
        const result = await window.wilEventosDesktop.copyText(value);
        if(result === true || result?.ok === true) return true;
      }
    }catch(_error){}
    try{
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(value);
        return true;
      }
    }catch(_error){}
    try{
      const helper = document.createElement('textarea');
      helper.value = value;
      helper.setAttribute('readonly','');
      helper.style.position = 'fixed';
      helper.style.left = '-9999px';
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand('copy');
      helper.remove();
      return !!ok;
    }catch(_error){
      return false;
    }
  }

  let menu = null;
  let pendingText = '';

  function closeMenu(){
    if(menu){ menu.remove(); menu = null; }
    pendingText = '';
  }

  function showCopyMenu(event, text){
    closeMenu();
    pendingText = String(text || '');
    menu = document.createElement('div');
    menu.className = 'wil-copy-context-menu';
    menu.setAttribute('role','menu');

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'wil-copy-context-item';
    copyButton.textContent = 'Copiar';
    copyButton.disabled = !pendingText;
    copyButton.title = pendingText ? 'Copiar texto selecionado' : 'Selecione um texto para copiar';
    copyButton.addEventListener('click', async () => {
      const textToCopy = pendingText;
      closeMenu();
      if(textToCopy) await writeClipboard(textToCopy);
    });
    menu.appendChild(copyButton);
    document.body.appendChild(menu);

    const width = menu.offsetWidth || 116;
    const height = menu.offsetHeight || 42;
    const left = Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8));
    const top = Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  document.addEventListener('dragstart', event => {
    event.preventDefault();
  }, true);

  document.addEventListener('contextmenu', event => {
    const target = event.target;
    if(!isCopyableTarget(target)) return;
    event.preventDefault();
    showCopyMenu(event, selectedTextFor(target));
  }, true);

  document.addEventListener('pointerdown', event => {
    if(menu && !menu.contains(event.target)) closeMenu();
  }, true);
  document.addEventListener('keydown', event => {
    if(event.key === 'Escape') closeMenu();
  }, true);
  window.addEventListener('blur', closeMenu);
  window.addEventListener('resize', closeMenu);
})();
