// O armazenamento na nuvem guarda, devolve, tranca e sincroniza igual ao sistema espera.
import { criarArmazenamento, COLECAO_EVENTOS, COLECAO_CHAVES } from '../sistema/armazenamento-nuvem.js';
let ok = 0, total = 0; const t = (n, c, x) => { total++; if (c) { ok++; console.log('OK  ', n, x ? '— ' + x : ''); } else console.log('FALHA', n, x || ''); };
// banco falso: guarda como a nuvem guardaria (só o que foi enviado)
function bancoFalso() {
  const cols = {}, ouvintes = {}; let gravacoes = 0;
  const col = (c) => (cols[c] = cols[c] || new Map());
  return {
    cols, get gravacoes() { return gravacoes; },
    async lerTudo(c) { return [...col(c)].map(([id, dados]) => ({ id, dados })); },
    async gravar(c, id, dados) { gravacoes++; col(c).set(id, dados); },
    async apagar(c, id) { col(c).delete(id); },
    ouvir(c, cb) { (ouvintes[c] = ouvintes[c] || []).push(cb); return () => {}; },
    avisar(c) { (ouvintes[c] || []).forEach(cb => cb([...col(c)].map(([id, dados]) => ({ id, dados })))); }
  };
}
// cifra de verdade (AES-GCM), como no app
const bits = crypto.getRandomValues(new Uint8Array(32));
const chave = await crypto.subtle.importKey('raw', bits, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
const cifra = {
  async cifrar(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); const s = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(o)))); return Buffer.from(JSON.stringify({ iv: Buffer.from(iv).toString('base64'), d: Buffer.from(s).toString('base64') })).toString('base64'); },
  async decifrar(p) { const j = JSON.parse(Buffer.from(p, 'base64').toString()); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(j.iv, 'base64') }, chave, Buffer.from(j.d, 'base64')))); }
};
const banco = bancoFalso();
const A = criarArmazenamento({ banco, cifra, autor: 'wil' });
await A.carregar();
t('Começa vazio (o sistema mostra o primeiro acesso)', (await A.storage.get('eventos')) === null && (await A.storage.get('despesasMensais')) === null);
const evs = [{ id: 'ev1', cliente: 'Ana Souza', cpf: '529.982.247-25', data: '2027-01-10' }, { id: 'ev2', cliente: 'Bruno', data: '2027-02-01' }];
await A.storage.set('eventos', JSON.stringify(evs));
await A.storage.set('despesasMensais', JSON.stringify([{ id: 'd1', valor: 280 }]));
await A.esperar();
t('Devolve na hora o que foi salvo', JSON.parse((await A.storage.get('eventos')).value).length === 2 && JSON.parse((await A.storage.get('despesasMensais')).value)[0].valor === 280);
t('Cada evento vira um documento na nuvem', banco.cols[COLECAO_EVENTOS].size === 2);
const bruto = JSON.stringify([...banco.cols[COLECAO_EVENTOS].values()]);
t('Na nuvem nada aparece aberto (nome e CPF trancados)', !bruto.includes('Ana') && !bruto.includes('529.982'));
const antes = banco.gravacoes;
await A.storage.set('eventos', JSON.stringify([evs[0], { ...evs[1], data: '2027-02-02' }])); await A.esperar();
t('Só regrava o evento que mudou', banco.gravacoes - antes === 1, `${banco.gravacoes - antes} gravação`);
await A.storage.set('eventos', JSON.stringify([evs[0]])); await A.esperar();
t('Evento excluído fica marcado como apagado, sem conteúdo', banco.cols[COLECAO_EVENTOS].get('ev2').apagado === true && !banco.cols[COLECAO_EVENTOS].get('ev2').pacote);
// outro aparelho abre depois e vê tudo
const B = criarArmazenamento({ banco, cifra, autor: 'weligton' }); await B.carregar();
t('Outro aparelho abre e vê os mesmos dados', JSON.parse((await B.storage.get('eventos')).value).map(e => e.id).join() === 'ev1' && JSON.parse((await B.storage.get('despesasMensais')).value).length === 1);
// mudança feita em B chega em A sem recarregar
let avisado = ''; const A2 = criarArmazenamento({ banco, cifra, aoMudarDeFora: (c) => { avisado += c + ';'; } }); await A2.carregar(); A2.ouvirOutros();
await B.storage.set('eventos', JSON.stringify([{ ...evs[0], cliente: 'Ana Souza Lima' }])); await B.esperar();
banco.avisar(COLECAO_EVENTOS); await new Promise(r => setTimeout(r, 50));
t('Mudança feita no outro aparelho aparece sozinha', avisado.includes('eventos') && JSON.parse((await A2.storage.get('eventos')).value)[0].cliente === 'Ana Souza Lima');
// sem a frase-chave certa não abre
const outraChave = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
const cifraErrada = { cifrar: cifra.cifrar, async decifrar(p) { const j = JSON.parse(Buffer.from(p, 'base64').toString()); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(j.iv, 'base64') }, outraChave, Buffer.from(j.d, 'base64')))); } };
let recusou = false; try { await criarArmazenamento({ banco, cifra: cifraErrada }).carregar(); } catch (e) { recusou = true; }
t('Com a frase-chave errada não abre nada', recusou);
const exp = await B.exportar();
t('Exporta a cópia completa para o backup', exp.eventos.length === 1 && exp.chaves.despesasMensais.length === 1 && !('eventos' in exp.chaves));
console.log(`RESUMO armazenamento na nuvem: ${ok}/${total}`); process.exit(ok === total ? 0 : 1);
