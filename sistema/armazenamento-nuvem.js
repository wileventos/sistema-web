// Fase 4 — o "window.storage" do sistema, guardado na nuvem e trancado com a frase-chave.
// As telas do sistema instalado só conhecem storage.get/set/remove com textos JSON.
// Aqui cada chave vira um documento cifrado; os eventos vão um por documento (cabe muito mais
// e duas pessoas podem mexer em eventos diferentes ao mesmo tempo sem uma apagar a outra).
//
// banco (injetado, para os testes usarem um falso):
//   lerTudo(colecao) -> [{id, dados}]        gravar(colecao, id, dados)        apagar(colecao, id)
//   ouvir(colecao, cb([{id, dados}])) -> parar
// cifra: { cifrar(obj) -> texto, decifrar(texto) -> obj }

export const COLECAO_CHAVES = 'sistema';
export const COLECAO_EVENTOS = 'sistemaEventos';
const CHAVE_EVENTOS = 'eventos';
const idSeguro = (id) => String(id || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);

async function resumo(texto) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
}

export function criarArmazenamento({ banco, cifra, aoMudarDeFora = () => {}, aoErro = () => {}, agora = () => new Date().toISOString(), autor = '' }) {
  const chaves = new Map();        // chave -> texto JSON
  const eventos = new Map();       // id -> objeto evento
  const marcas = new Map();        // "colecao/id" -> resumo do que está na nuvem (evita regravar o igual)
  let fila = Promise.resolve();
  let pendentes = 0;

  async function abrir(doc) {
    if (!doc || !doc.dados || doc.dados.apagado || !doc.dados.pacote) return undefined;
    return cifra.decifrar(doc.dados.pacote);
  }
  async function carregar() {
    const [docsChaves, docsEventos] = await Promise.all([banco.lerTudo(COLECAO_CHAVES), banco.lerTudo(COLECAO_EVENTOS)]);
    for (const d of docsChaves) {
      const v = await abrir(d); if (v === undefined) continue;
      const texto = typeof v === 'string' ? v : JSON.stringify(v);
      chaves.set(d.id, texto); marcas.set(`${COLECAO_CHAVES}/${d.id}`, await resumo(texto));
    }
    for (const d of docsEventos) {
      const v = await abrir(d); if (!v || typeof v !== 'object') continue;
      eventos.set(d.id, v); marcas.set(`${COLECAO_EVENTOS}/${d.id}`, await resumo(JSON.stringify(v)));
    }
    return { chaves: chaves.size, eventos: eventos.size };
  }
  function listaEventos() {
    // mantém a ordem de chegada; o sistema reordena sozinho onde precisa
    return Array.from(eventos.values());
  }
  function enfileirar(tarefa) {
    pendentes++;
    fila = fila.then(tarefa).catch(e => aoErro(e)).finally(() => { pendentes--; });
    return fila;
  }
  async function gravarDoc(colecao, id, valor) {
    const texto = JSON.stringify(valor);
    const r = await resumo(texto), k = `${colecao}/${id}`;
    if (marcas.get(k) === r) return false;
    await banco.gravar(colecao, id, { pacote: await cifra.cifrar(valor), atualizadoEm: agora(), por: autor });
    marcas.set(k, r);
    return true;
  }
  async function salvarEventos(lista) {
    const novos = new Map();
    for (const ev of Array.isArray(lista) ? lista : []) { const id = idSeguro(ev && ev.id); if (id) novos.set(id, ev); }
    const saiu = [...eventos.keys()].filter(id => !novos.has(id));
    eventos.clear(); for (const [id, ev] of novos) eventos.set(id, ev);
    return enfileirar(async () => {
      let n = 0;
      for (const [id, ev] of novos) if (await gravarDoc(COLECAO_EVENTOS, id, ev)) n++;
      // excluído: fica marcado (sem conteúdo) para o backup e os outros aparelhos saberem
      for (const id of saiu) { await banco.gravar(COLECAO_EVENTOS, id, { apagado: true, atualizadoEm: agora(), por: autor }); marcas.delete(`${COLECAO_EVENTOS}/${id}`); n++; }
      return n;
    });
  }

  const storage = {
    async get(chave) {
      chave = String(chave);
      if (chave === CHAVE_EVENTOS) return eventos.size || chaves.has(CHAVE_EVENTOS) ? { value: JSON.stringify(listaEventos()) } : null;
      return chaves.has(chave) ? { value: chaves.get(chave) } : null;
    },
    async set(chave, valor) {
      chave = String(chave); const texto = String(valor);
      if (chave === CHAVE_EVENTOS) { let lista; try { lista = JSON.parse(texto); } catch (e) { throw new Error('Eventos em formato inválido.'); } chaves.set(CHAVE_EVENTOS, '[]'); salvarEventos(lista); return { ok: true }; }
      chaves.set(chave, texto);
      let valorObj; try { valorObj = JSON.parse(texto); } catch (e) { valorObj = texto; }
      enfileirar(() => gravarDoc(COLECAO_CHAVES, idSeguro(chave), valorObj));
      return { ok: true };
    },
    async remove(chave) {
      chave = String(chave);
      if (chave === CHAVE_EVENTOS) { salvarEventos([]); return { ok: true }; }
      chaves.delete(chave); marcas.delete(`${COLECAO_CHAVES}/${idSeguro(chave)}`);
      enfileirar(() => banco.apagar(COLECAO_CHAVES, idSeguro(chave)));
      return { ok: true };
    }
  };

  // Mudanças feitas em outro aparelho: atualiza a memória e avisa a tela para redesenhar.
  function ouvirOutros() {
    const pararE = banco.ouvir(COLECAO_EVENTOS, async (docs) => {
      let mudou = false;
      for (const d of docs) {
        const k = `${COLECAO_EVENTOS}/${d.id}`;
        if (d.dados && d.dados.apagado) { if (eventos.delete(d.id)) { marcas.delete(k); mudou = true; } continue; }
        const v = await abrir(d); if (!v) continue;
        const r = await resumo(JSON.stringify(v));
        if (marcas.get(k) === r) continue;
        eventos.set(d.id, v); marcas.set(k, r); mudou = true;
      }
      if (mudou) aoMudarDeFora(CHAVE_EVENTOS);
    });
    const pararC = banco.ouvir(COLECAO_CHAVES, async (docs) => {
      const mudaram = [];
      for (const d of docs) {
        const v = await abrir(d); if (v === undefined) continue;
        const texto = typeof v === 'string' ? v : JSON.stringify(v), r = await resumo(texto), k = `${COLECAO_CHAVES}/${d.id}`;
        if (marcas.get(k) === r) continue;
        chaves.set(d.id, texto); marcas.set(k, r); mudaram.push(d.id);
      }
      mudaram.forEach(c => aoMudarDeFora(c));
    });
    return () => { pararE && pararE(); pararC && pararC(); };
  }

  // Cópia completa (para "Baixar backup" e para o robô): tudo ainda trancado.
  async function exportar() {
    await fila;
    const saida = { versao: 1, geradoEm: agora(), chaves: {}, eventos: listaEventos() };
    for (const [k, v] of chaves) if (k !== CHAVE_EVENTOS) { try { saida.chaves[k] = JSON.parse(v); } catch (e) { saida.chaves[k] = v; } }
    return saida;
  }

  return { storage, carregar, ouvirOutros, exportar, esperar: () => fila, get pendentes() { return pendentes; } };
}
