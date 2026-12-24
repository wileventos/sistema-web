window.storage = window.wilEventosStorage || {
  async get(key){
    const resposta = await fetch('/api/storage/get?key=' + encodeURIComponent(String(key)), {
      cache: 'no-store'
    });
    if(!resposta.ok) throw new Error('Não foi possível carregar os dados locais.');
    const texto=(await resposta.text()).replace(/^\uFEFF/,'').trim();
    if(!texto) return null;
    try{return JSON.parse(texto);}
    catch(erro){throw new Error(`O arquivo local "${String(key)}" contém dados inválidos.`);}
  },
  async set(key, value){
    const resposta = await fetch('/api/storage/set', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({key:String(key), value:String(value)})
    });
    if(!resposta.ok) throw new Error('Não foi possível salvar os dados locais.');
    return await resposta.json();
  },
  async remove(key){
    const resposta = await fetch('/api/storage/remove', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({key:String(key)})
    });
    if(!resposta.ok) throw new Error('Não foi possível excluir os dados locais.');
    return await resposta.json();
  }
};
