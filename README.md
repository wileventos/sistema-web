# Sistema on-line WIL EVENTOS — sistema.wileventos.com.br

- `/` — app do celular da Wil
- `/computador/` — o sistema completo no navegador (montado de `wileventos/sistema` com `node ferramentas/montar-online.js <esta pasta>`; não editar à mão; a montagem tira dados pessoais e trava se sobrar algum CPF)
- `/orcamento/` — orçamento rápido da equipe
- `sistema/` — ponte com a nuvem: login, frase-chave e armazenamento cifrado (`empresas/wil/sistema` e `empresas/wil/sistemaEventos`)

Testes: `node testes/unit-armazenamento.mjs` e `node testes/e2e-online.js` (Playwright).
