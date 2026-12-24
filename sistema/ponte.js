// Fase 4 — ponte entre as telas do sistema (feitas para o programa instalado) e o navegador.
// 1) window.wilEventosStorage: espera o login e a frase-chave; depois guarda tudo na nuvem.
// 2) window.wilEventosDesktop: as funções que o programa fazia no computador, feitas no navegador.
(function () {
  'use strict';
  let liberar, falhar;
  const pronto = new Promise((ok, erro) => { liberar = ok; falhar = erro; });
  window.__wilOnline = { pronto, liberar: (a) => liberar(a), falhar: (e) => falhar(e), armazenamento: null };
  const arm = () => window.__wilOnline.armazenamento;

  window.wilEventosStorage = {
    async get(k) { await pronto; return arm().storage.get(k); },
    async set(k, v) { await pronto; return arm().storage.set(k, v); },
    async remove(k) { await pronto; return arm().storage.remove(k); }
  };

  const limparNome = (n, ext) => { let s = String(n || 'Documento').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_'); if (ext && !s.toLowerCase().endsWith(ext)) s += ext; return s; };
  function baixar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  // PDF pelo navegador: abre a janela de impressão já com o documento; "Salvar como PDF" guarda o arquivo.
  function imprimir(html, nome) {
    return new Promise((ok) => {
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f);
      const d = f.contentDocument; d.open(); d.write(String(html || '')); d.close();
      const titulo = limparNome(nome, '').replace(/\.pdf$/i, '');
      const ir = () => {
        try { d.title = titulo; const t = document.title; document.title = titulo; f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => { document.title = t; }, 1000); } catch (e) { }
        setTimeout(() => { f.remove(); ok({ ok: true, path: titulo + '.pdf', viaImpressao: true }); }, 1500);
      };
      if (d.readyState === 'complete') setTimeout(ir, 300); else f.onload = () => setTimeout(ir, 300);
    });
  }
  const naoNoOnline = (o) => async () => ({ ok: false, erro: 'Isso é do programa instalado. No sistema on-line não é preciso.', naoConfigurado: true, ...(o || {}) });

  window.wilEventosDesktop = {
    online: true,
    dataPath: async () => 'Nuvem (sistema.wileventos.com.br)',
    openDataFolder: async () => ({ ok: false }),
    copyText: async (t) => { try { await navigator.clipboard.writeText(String(t || '')); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } },
    saveTextFile: async (p) => { baixar(limparNome(p && p.fileName, ''), String((p && p.content) || '')); return { ok: true, path: limparNome(p && p.fileName, '') }; },
    generatePdf: async (p) => imprimir(p && p.html, p && p.fileName),
    generateContractPdf: async (p) => imprimir(p && p.html, p && p.fileName),
    // sem previewContractPdf: o contrato mostra a prévia em texto (no navegador o PDF sai pela impressão)
    // senhas: o cálculo forte (PBKDF2) é feito pelo próprio navegador (storage-core.js)
    automaticBackupStatus: async () => ({ ativo: true, online: true, descricao: 'Backup automático na nuvem, todo dia' }),
    createAutomaticBackup: async () => ({ ok: true, online: true }),
    createSafetyBackup: async () => ({ ok: true, online: true }),
    backupListar: async () => ({ ok: true, lista: [] }),
    backupPrevia: naoNoOnline(), backupRestaurar: naoNoOnline(),
    historicoStatus: async () => ({ disponivel: false }), historicoListar: async () => ({ ok: true, lista: [] }), historicoRestaurar: naoNoOnline(),
    nuvemStatus: async () => ({ configurado: true, online: true }), nuvemConfigurar: naoNoOnline(), nuvemEnviar: async () => ({ ok: true }), nuvemVersoes: async () => ({ ok: true, lista: [] }), nuvemRestaurar: naoNoOnline(),
    atualizacaoVerificar: async () => ({ ok: true, atualizado: true, online: true }), atualizacaoBaixar: naoNoOnline(), atualizacaoAplicar: naoNoOnline(),
    // No on-line os eventos já estão na nuvem: não há o que mandar para o celular.
    syncStatus: async () => ({ configurado: false, online: true }), syncConfigurar: naoNoOnline(), syncEnviar: async () => ({ ok: true, enviados: 0 }),
    syncPendentes: async () => ({ ok: true, lancamentos: [], pedidos: [] }), syncConfirmar: async () => ({ ok: true }), syncDesconectar: async () => ({ ok: true }),
    syncBuscarOrcamentoSite: async (c) => (window.__wilOnline.site ? window.__wilOnline.site.buscar(c) : { ok: false, erro: 'Aguarde a conexão com a nuvem.' }),
    syncListarOrcamentosSite: async () => (window.__wilOnline.site ? window.__wilOnline.site.listar() : { ok: true, lista: [] }),
    syncMarcarStatusSite: async (c, e) => (window.__wilOnline.site ? window.__wilOnline.site.marcar(c, e) : { ok: false }),
    agendaStatus: async () => (window.__wilOnline.agenda ? window.__wilOnline.agenda.status() : { configurado: true, online: true, automatico: true }), agendaConfigurar: naoNoOnline(), agendaRemover: naoNoOnline(),
    agendaAutomatico: async () => ({ ok: true }),
    agendaPublicar: async (p) => (window.__wilOnline.agenda ? window.__wilOnline.agenda.publicar(p) : { ok: false, erro: 'Aguarde a conexão com a nuvem.' }),
    agendaDefinirPrecos: async (p) => (window.__wilOnline.agenda ? window.__wilOnline.agenda.precos(p) : { ok: false }),
    agendaAbrir: async () => { window.open('https://wileventos.com.br/agenda/', '_blank', 'noopener'); return { ok: true }; },
    onCredentialsUpdated: () => () => {}
  };
  window.__wilBaixar = baixar;
})();
