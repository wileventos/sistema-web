// Fase 4 — entrada do sistema on-line: login (e-mail e senha), frase-chave e ligação com a nuvem.
// Só depois disso as telas do sistema recebem os dados (a ponte segura tudo até aqui).
import { firebaseConfig } from '../config.js';
import { derivarChaves, cifrar, decifrar, guardarChave, lerChave, apagarChave } from '../cripto.js';
import { criarArmazenamento } from './armazenamento-nuvem.js';

const RAIZ = 'empresas/wil';
const ITERACOES = 600000;
const W = window.__wilOnline;

// ---------- tela de entrada (fica por cima até liberar) ----------
const css = `#wilEntrada{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;background:#FFF8E5;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif;color:#13261f}
#wilEntrada .c{width:min(420px,100%);background:#fff;border:1px solid #efe2bd;border-radius:20px;padding:32px;display:flex;flex-direction:column;gap:16px;box-shadow:0 20px 60px rgba(0,60,40,.08)}
#wilEntrada .topo{display:flex;align-items:center;gap:12px}#wilEntrada .topo img{width:48px;height:48px;border-radius:12px}#wilEntrada .topo b{font-size:20px;color:#005335}
#wilEntrada h1{margin:0;font-size:24px;line-height:30px}#wilEntrada p{margin:0;font-size:14px;line-height:21px;color:#4d6158}
#wilEntrada label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
#wilEntrada input{height:48px;border:1.5px solid #d9cfae;border-radius:12px;padding:0 14px;font:inherit;font-size:16px}#wilEntrada input:focus{outline:none;border-color:#005335;box-shadow:0 0 0 3px rgba(0,83,53,.15)}
#wilEntrada button{height:52px;border:0;border-radius:12px;background:#005335;color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer}#wilEntrada button:disabled{opacity:.6;cursor:default}
#wilEntrada .sec{background:transparent;color:#005335;height:40px;font-size:14px}
#wilEntrada .erro{background:#fbe9e7;color:#a3231d;border-radius:10px;padding:10px 12px;font-size:14px}#wilEntrada .erro:empty{display:none}`;
let caixa;
function tela(html) {
  if (!caixa) {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    caixa = document.createElement('div'); caixa.id = 'wilEntrada'; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true');
    (document.body || document.documentElement).appendChild(caixa);
  }
  caixa.innerHTML = `<form class="c" novalidate><div class="topo"><img src="logo-wil-eventos.png" alt=""><b>WIL EVENTOS</b></div>${html}<div class="erro" role="alert"></div></form>`;
  const f = caixa.querySelector('form'); setTimeout(() => f.querySelector('input')?.focus(), 30); return f;
}
const erro = (f, t) => { f.querySelector('.erro').textContent = t || ''; };
function fechar() { caixa?.remove(); caixa = null; }

function telaLogin(nuvem) {
  const f = tela(`<h1>Entrar no sistema</h1><p>Use o mesmo e-mail e senha do app do celular.</p>
    <label>E-mail<input name="email" type="email" autocomplete="username" required></label>
    <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label><button type="submit">Entrar</button>`);
  f.onsubmit = async (e) => {
    e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; erro(f, '');
    try { await nuvem.entrar(f.email.value.trim(), f.senha.value); }
    catch (x) { b.disabled = false; const c = String(x.code || x.message || ''); console.warn('login', c);
      erro(f, /invalid|wrong|not-found|credential/i.test(c) ? 'E-mail ou senha não conferem.' : /too-many/i.test(c) ? 'Muitas tentativas. Espere alguns minutos e tente de novo.' : /network/i.test(c) ? 'Sem conexão com a nuvem. Confira a internet e tente de novo.' : `Não foi possível entrar (${c.replace(/^auth\//, '')}).`); }
  };
}
function telaFrase(nuvem, cfg, criar) {
  return new Promise((ok) => {
    const f = tela(criar
      ? `<h1>Criar a frase-chave</h1><p>Ela tranca nomes, CPFs e telefones na nuvem. Escreva no papel e guarde: sem ela os dados não abrem. Use pelo menos 4 palavras.</p>
        <label>Frase-chave<input name="frase" type="password" autocomplete="new-password"></label><label>Repita a frase-chave<input name="frase2" type="password" autocomplete="new-password"></label><button type="submit">Criar</button>`
      : `<h1>Frase-chave</h1><p>Digite a frase-chave da empresa uma vez neste aparelho. É a mesma do app do celular.</p>
        <label>Frase-chave<input name="frase" type="password" autocomplete="off"></label><button type="submit">Abrir</button>`);
    f.insertAdjacentHTML('beforeend', '<button type="button" class="sec">Sair</button>');
    f.querySelector('.sec').onclick = () => nuvem.sair();
    f.onsubmit = async (e) => {
      e.preventDefault(); erro(f, ''); const frase = f.frase.value;
      if (String(frase).trim().split(/\s+/).length < 4) return erro(f, 'A frase-chave tem pelo menos 4 palavras.');
      if (criar && frase !== f.frase2.value) return erro(f, 'As duas frases não são iguais.');
      const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Conferindo…';
      try {
        if (criar) {
          const salt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
          const k = await derivarChaves(frase, salt, ITERACOES);
          await nuvem.gravarConfig('cripto', { salt, iteracoes: ITERACOES, verificador: k.verificador, criadoEm: new Date().toISOString() });
          await guardarChave(k.aes); return ok(k.aes);
        }
        const k = await derivarChaves(frase, cfg.salt, cfg.iteracoes || ITERACOES);
        if (k.verificador !== cfg.verificador) { b.disabled = false; b.textContent = 'Abrir'; return erro(f, 'Frase-chave errada.'); }
        await guardarChave(k.aes); ok(k.aes);
      } catch (x) { b.disabled = false; b.textContent = criar ? 'Criar' : 'Abrir'; erro(f, 'Não foi possível conferir agora. Confira a internet e tente de novo.'); }
    };
  });
}

function cpfValido(c) {
  c = String(c || '').replace(/\D/g, ''); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}
function telaEmpresa() {
  return new Promise((ok) => {
    const f = tela(`<h1>CPF de quem assina os contratos</h1><p>Vai nos contratos e recibos, como no sistema de hoje. Fica trancado com a frase-chave e é pedido só uma vez.</p>
      <label>CPF da responsável<input name="cpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00"></label><button type="submit">Salvar</button>`);
    f.cpf.addEventListener('input', () => { const d = f.cpf.value.replace(/\D/g, '').slice(0, 11); f.cpf.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); });
    f.onsubmit = (e) => { e.preventDefault(); if (!cpfValido(f.cpf.value)) return erro(f, 'Confira o CPF.'); ok({ cpfResponsavel: f.cpf.value, salvoEm: new Date().toISOString() }); };
  });
}

// ---------- ligação com o Firebase ----------
async function criarNuvem() {
  if (window.__WIL_NUVEM_FALSA__) return window.__WIL_NUVEM_FALSA__;
  const fb = await import('../vendor/firebase-wil.js');
  const app = fb.initializeApp(firebaseConfig, 'sistema');
  const auth = fb.getAuth(app);
  await fb.setPersistence(auth, fb.browserLocalPersistence);
  const db = fb.initializeFirestore(app, {});
  const col = (c) => fb.collection(db, `${RAIZ}/${c}`);
  const lista = (s) => s.docs.map(d => ({ id: d.id, dados: d.data() }));
  return {
    entrar: (e, s) => fb.signInWithEmailAndPassword(auth, e, s),
    sair: () => fb.signOut(auth),
    aoMudarUsuario: (cb) => fb.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email } : null)),
    lerConfig: async (n) => { const s = await fb.getDoc(fb.doc(db, `${RAIZ}/config/${n}`)); return s.exists() ? s.data() : null; },
    gravarConfig: (n, d) => fb.setDoc(fb.doc(db, `${RAIZ}/config/${n}`), d),
    publicarAgenda: (json) => fb.setDoc(fb.doc(db, 'publico/agenda'), { json, atualizadoEm: new Date().toISOString() }),
    banco: {
      lerTudo: (c) => new Promise((ok, erroL) => { const parar = fb.onSnapshot(col(c), s => { parar(); ok(lista(s)); }, erroL); }),
      gravar: (c, id, d) => fb.setDoc(fb.doc(db, `${RAIZ}/${c}/${id}`), d),
      apagar: (c, id) => fb.setDoc(fb.doc(db, `${RAIZ}/${c}/${id}`), { apagado: true, atualizadoEm: new Date().toISOString() }),
      ouvir: (c, cb) => fb.onSnapshot(col(c), s => cb(s.docChanges().filter(m => !m.doc.metadata.hasPendingWrites).map(m => ({ id: m.doc.id, dados: m.doc.data() }))))
    }
  };
}

// Agenda do site: as datas ocupadas e os preços vão para um documento público (só datas e preços,
// nada de cliente). O site lê dali; o arquivo agenda.json antigo fica como reserva.
function criarAgenda(A, nuvem, cfgCripto) {
  let ultimo = '';
  async function lerPrecos() { try { const r = await A.storage.get('agendaPrecos'); return r ? JSON.parse(r.value) : null; } catch (e) { return null; } }
  const normalizar = (p) => (window.WilPrecos && window.WilPrecos.normalizar) ? window.WilPrecos.normalizar(p) : p;
  return {
    async status() { return { configurado: true, automatico: true, online: true, precos: normalizar(await lerPrecos()) }; },
    async precos(p) { const n = normalizar(p); await A.storage.set('agendaPrecos', JSON.stringify(n)); await this.publicar({ forcar: true, datas: window.datasAgendaOnline ? window.datasAgendaOnline() : null }); return { ok: true, precos: n, status: { configurado: true, automatico: true, precos: n } }; },
    async publicar({ datas, forcar } = {}) {
      try {
        const precos = normalizar(await lerPrecos());
        const chaveSite = cfgCripto && cfgCripto.publicaSite ? cfgCripto.publicaSite : null;
        const base = JSON.stringify({ datas: datas || {}, precos, chaveSite });
        if (!forcar && base === ultimo) return { ok: true, publicado: false, semMudanca: true, status: { configurado: true, automatico: true } };
        const conteudo = { versao: 2, atualizadoEm: new Date().toISOString(), datas: datas || {}, precos, ...(chaveSite ? { chaveSite } : {}) };
        await nuvem.publicarAgenda(JSON.stringify(conteudo));
        ultimo = base;
        return { ok: true, publicado: true, status: { configurado: true, automatico: true, ultimoEnvio: conteudo.atualizadoEm } };
      } catch (e) { return { ok: false, erro: 'Não foi possível atualizar a agenda do site agora.' }; }
    }
  };
}

// Quando outro aparelho muda algo: relê os dados e redesenha a tela aberta.
// Só dados do negócio contam (eventos, saídas, cadastros). Login, histórico de acessos e controles
// internos mudam a toda hora e não precisam redesenhar nem avisar ninguém.
const CHAVES_DO_NEGOCIO = new Set(['eventos', 'despesasMensais', 'categoriasDespesas', 'funcionariosCadastrados', 'fechamentosCaixa', 'agendaPrecos']);
let recarga = null, ultimoAviso = 0;
function recarregarTelas(chave) {
  if (!CHAVES_DO_NEGOCIO.has(String(chave))) return;
  clearTimeout(recarga);
  recarga = setTimeout(async () => {
    try {
      if (typeof window.loadAll === 'function') await window.loadAll();
      ['renderEventos', 'renderCalendario', 'renderFinanceiroProfissional', 'renderDespesas'].forEach(n => { try { if (typeof window[n] === 'function') window[n](); } catch (e) { } });
      if (Date.now() - ultimoAviso > 60000) { ultimoAviso = Date.now(); window.wilAviso?.('Atualizado', { detalhe: 'Mudança feita em outro aparelho' }); }
    } catch (e) { console.error(e); }
  }, 1200);
}

// Versão nova publicada? O navegador guarda a página por até 10 minutos; aqui o sistema confere sozinho
// (ao voltar para a aba e a cada 5 minutos) e recarrega quando não há nada esperando para salvar.
function vigiarVersao(A) {
  const minha = (new URL(import.meta.url).searchParams.get('v')) || '';
  if (!minha) return;
  let conferindo = false;
  async function conferir() {
    if (conferindo || document.hidden) return; conferindo = true;
    try {
      const r = await fetch(location.pathname + '?nv=' + Date.now(), { cache: 'no-store' });
      const t = await r.text(); const nova = (t.match(/entrada\.js\?v=(\d+)/) || [])[1];
      if (nova && nova !== minha && A.pendentes === 0) {
        window.wilAviso?.('Versão nova do sistema', { detalhe: 'Atualizando a tela…' });
        setTimeout(() => location.replace(location.pathname + '?v=' + nova + location.hash), 1500);
      }
    } catch (e) { } finally { conferindo = false; }
  }
  document.addEventListener('visibilitychange', conferir);
  setInterval(conferir, 5 * 60 * 1000);
  setTimeout(conferir, 20000);
}

function avisoSaida(A) {
  window.addEventListener('beforeunload', (e) => { if (A.pendentes > 0) { e.preventDefault(); e.returnValue = ''; } });
}

async function iniciar() {
  let nuvem;
  try { nuvem = await criarNuvem(); }
  catch (e) { tela('<h1>Sem conexão</h1><p>Não foi possível falar com a nuvem. Confira a internet e recarregue a página.</p>'); return; }
  let jaLigou = false;
  nuvem.aoMudarUsuario(async (u) => {
    if (!u) { if (jaLigou) location.reload(); return telaLogin(nuvem); }
    if (jaLigou) return;
    tela('<h1>Abrindo…</h1><p>Buscando os dados na nuvem.</p>');
    try {
      let chave = await lerChave();
      const cfg = await nuvem.lerConfig('cripto');
      if (!chave || !cfg) chave = await telaFrase(nuvem, cfg, !cfg);
      tela('<h1>Abrindo…</h1><p>Buscando os dados na nuvem.</p>');
      const A = criarArmazenamento({
        banco: nuvem.banco, autor: u.email || u.uid,
        cifra: { cifrar: (o) => cifrar(o, chave), decifrar: (p) => decifrar(p, chave) },
        aoMudarDeFora: recarregarTelas,
        aoErro: (e) => { console.error('nuvem', e); window.wilAviso?.('Não foi possível salvar na nuvem', { tipo: 'erro', detalhe: 'Confira a internet. O sistema tenta de novo ao salvar.' }); }
      });
      try { await A.carregar(); }
      catch (e) { await apagarChave(); throw new Error('frase'); }
      // CPF da responsável (vai nos contratos e recibos): fica trancado na nuvem, nunca nos arquivos do site.
      let emp = null; try { const r = await A.storage.get('empresaPrivado'); emp = r ? JSON.parse(r.value) : null; } catch (e) { }
      if (!emp || !emp.cpfResponsavel) { emp = await telaEmpresa(); await A.storage.set('empresaPrivado', JSON.stringify(emp)); }
      window.__wilEmpresaCpf = emp.cpfResponsavel;
      A.ouvirOutros(); avisoSaida(A); vigiarVersao(A);
      W.agenda = criarAgenda(A, nuvem, cfg);
      W.armazenamento = A; W.nuvem = nuvem; W.usuario = u; jaLigou = true;
      W.sairTudo = async () => { try { await A.esperar(); } catch (e) { } await apagarChave(); await nuvem.sair(); };
      document.documentElement.classList.add('wil-liberado');
      fechar(); W.liberar(A);
    } catch (e) {
      const f = tela(`<h1>Não abriu</h1><p>${e.message === 'frase' ? 'A frase-chave guardada neste aparelho não abre os dados. Digite de novo.' : 'Não foi possível buscar os dados. Confira a internet.'}</p><button type="button">Tentar de novo</button>`);
      f.querySelector('button').onclick = () => location.reload();
    }
  });
}
iniciar();
