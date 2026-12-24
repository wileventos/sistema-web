// Fase 4 — porta única: quem já entrou com o e-mail na nuvem cai direto no seu usuário do sistema.
// Na primeira vez de cada conta, o sistema pede o usuário dele uma única vez e fica "ligado" ao e-mail.
// Recarregar a página não desloga. "Sair" desliga tudo (sistema, nuvem e frase-chave deste aparelho).
// Carregado ANTES de js/app-inicializacao.js, que chama iniciarAutenticacao().
(function () {
  'use strict';
  const W = window.__wilOnline;
  if (!W || typeof window.iniciarAutenticacao !== 'function') return;
  const emailNuvem = () => String((W.usuario && W.usuario.email) || '').trim().toLowerCase();

  async function vincular(u) {
    const e = emailNuvem();
    if (!e || !u) return;
    let mudou = false;
    usuariosSistema.forEach(x => { if (x !== u && String(x.emailNuvem || '').toLowerCase() === e) { delete x.emailNuvem; mudou = true; } });
    if (String(u.emailNuvem || '').toLowerCase() !== e) { u.emailNuvem = e; mudou = true; }
    if (mudou) {
      await persistUsuariosSistema();
      await registrarAuditoria('Usuário ligado ao login da nuvem', 'Usuário', `${u.login} · ${e}`);
    }
  }

  const iniciarOriginal = window.iniciarAutenticacao;
  window.iniciarAutenticacao = async function () {
    await iniciarOriginal();
    const e = emailNuvem();
    const u = e && usuariosSistema.find(x => x.ativo && String(x.emailNuvem || '').toLowerCase() === e);
    if (u) {
      usuarioAtual = u;
      u.ultimoAcesso = new Date().toISOString();
      await persistUsuariosSistema();
      await registrarAuditoria('Entrada pela nuvem', 'Sessão', u.login);
      await concluirLogin();
      return;
    }
    if (usuariosSistema.length) {
      const s = document.getElementById('authSubtitulo');
      if (s) s.textContent = 'Primeira vez nesta conta: entre com o seu usuário do sistema. Depois ele lembra sozinho.';
    }
  };

  const criarOriginal = window.criarAdministradorInicial;
  window.criarAdministradorInicial = async function (ev) { await criarOriginal(ev); if (usuarioAtual) await vincular(usuarioAtual); };

  const loginOriginal = window.realizarLogin;
  window.realizarLogin = async function (ev) { await loginOriginal(ev); if (usuarioAtual) await vincular(usuarioAtual); };

  // No navegador quem protege o aparelho é a trava dele (senha do celular/computador): sem bloqueio por inatividade.
  window.encerrarSessaoPorInatividade = async function () {};

  const sairOriginal = window.encerrarSessao;
  window.encerrarSessao = async function () {
    if (!window.confirm('Sair do sistema neste aparelho?\n\nNa próxima vez será preciso o e-mail, a senha e a frase-chave.')) return;
    await sairOriginal();
    if (W.sairTudo) await W.sairTudo();
  };
})();
