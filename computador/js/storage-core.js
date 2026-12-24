let events = [];
let despesas = [];
let categorias = [];
let funcionariosCadastrados = [];
let fechamentosCaixa = [];
let usuariosSistema = [];
let auditoriaSistema = [];
let usuarioAtual = null;
let appStorageReady = true;


function interpretarArquivoStorage(resposta,nome,valorPadrao){
  if(resposta==null||resposta.value==null||String(resposta.value).trim()==='') return valorPadrao;
  const texto=String(resposta.value).replace(/^\uFEFF/,'').trim();
  try{return JSON.parse(texto);}
  catch(erro){throw new Error(`O arquivo "${nome}.json" está corrompido ou possui formato inválido.`);}
}
async function lerStorageSeguro(chave,valorPadrao){
  return interpretarArquivoStorage(await window.storage.get(chave),chave,valorPadrao);
}
function exibirErroArmazenamento(erro){
  appStorageReady=false;
  console.error('Falha crítica de armazenamento:',erro);
  const banner=document.getElementById('storageErrorBanner');
  if(banner){
    banner.style.display='block';
    const texto=erro&&erro.message?erro.message:'Não foi possível acessar os arquivos de dados.';
    banner.childNodes[0].textContent=`${texto} O aplicativo foi bloqueado para evitar perda de informações. `;
  }
  document.querySelectorAll('button,input,select,textarea').forEach(el=>{
    if(!el.closest('#storageErrorBanner')) el.disabled=true;
  });
}


const AUTH_USERS_KEY='usuariosSistema';
const AUTH_AUDIT_KEY='auditoriaSistema';

function gerarId(prefixo='id'){return `${prefixo}_${Date.now()}_${Math.random().toString(16).slice(2)}`}
function bytesParaHex(bytes){return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function gerarSalt(){const b=new Uint8Array(16);crypto.getRandomValues(b);return bytesParaHex(b)}
function sha256Texto(ascii){
  function rightRotate(value,amount){return(value>>>amount)|(value<<(32-amount))}
  const maxWord=Math.pow(2,32);
  let result='';
  const words=[];
  const asciiBitLength=ascii.length*8;
  let hash=sha256Texto.h=sha256Texto.h||[];
  let k=sha256Texto.k=sha256Texto.k||[];
  let primeCounter=k.length;
  const isComposite={};
  for(let candidate=2;primeCounter<64;candidate++){
    if(!isComposite[candidate]){
      for(let i=0;i<313;i+=candidate)isComposite[i]=candidate;
      hash[primeCounter]=(Math.pow(candidate,.5)*maxWord)|0;
      k[primeCounter++]=(Math.pow(candidate,1/3)*maxWord)|0;
    }
  }
  ascii+='\x80';
  while(ascii.length%64-56)ascii+='\x00';
  for(let i=0;i<ascii.length;i++){
    const j=ascii.charCodeAt(i);
    if(j>>8)return '';
    words[i>>2]|=j<<((3-i)%4)*8;
  }
  words[words.length]=(asciiBitLength/maxWord)|0;
  words[words.length]=asciiBitLength;
  for(let j=0;j<words.length;){
    const w=words.slice(j,j+=16);
    const oldHash=hash.slice(0);
    hash=hash.slice(0,8);
    for(let i=0;i<64;i++){
      const w15=w[i-15],w2=w[i-2];
      const a=hash[0],e=hash[4];
      const temp1=hash[7]
        +(rightRotate(e,6)^rightRotate(e,11)^rightRotate(e,25))
        +((e&hash[5])^((~e)&hash[6]))
        +k[i]
        +(w[i]=i<16?w[i]:(w[i-16]
          +(rightRotate(w15,7)^rightRotate(w15,18)^(w15>>>3))
          +w[i-7]
          +(rightRotate(w2,17)^rightRotate(w2,19)^(w2>>>10)))|0);
      const temp2=(rightRotate(a,2)^rightRotate(a,13)^rightRotate(a,22))
        +((a&hash[1])^(a&hash[2])^(hash[1]&hash[2]));
      hash=[(temp1+temp2)|0].concat(hash);
      hash[4]=(hash[4]+temp1)|0;
      hash.pop();
    }
    for(let i=0;i<8;i++)hash[i]=(hash[i]+oldHash[i])|0;
  }
  for(let i=0;i<8;i++){
    for(let j=3;j+1;j--){
      const b=(hash[i]>>(j*8))&255;
      result+=(b<16?'0':'')+b.toString(16);
    }
  }
  return result;
}
const PASSWORD_HASH_ALGORITHM='PBKDF2-SHA256';
const PASSWORD_HASH_ITERATIONS=210000;
function hexParaBytes(hex){
  const texto=String(hex||'');
  const bytes=new Uint8Array(Math.floor(texto.length/2));
  for(let i=0;i<bytes.length;i++) bytes[i]=parseInt(texto.slice(i*2,i*2+2),16)||0;
  return bytes;
}
async function hashSenhaForte(senha,salt,iteracoes=PASSWORD_HASH_ITERATIONS){
  if(window.wilEventosDesktop?.hashPassword){
    return window.wilEventosDesktop.hashPassword({password:String(senha),salt:String(salt),iterations:Number(iteracoes)});
  }
  // Compatibilidade para execução fora do Electron. No aplicativo instalado,
  // o cálculo é realizado no processo principal com PBKDF2-SHA256.
  if(crypto?.subtle){
    const material=await crypto.subtle.importKey(
      'raw',new TextEncoder().encode(String(senha)),{name:'PBKDF2'},false,['deriveBits']
    );
    const bits=await crypto.subtle.deriveBits({
      name:'PBKDF2',salt:hexParaBytes(salt),iterations:Number(iteracoes),hash:'SHA-256'
    },material,256);
    return bytesParaHex(bits);
  }
  return sha256Texto(`${salt}:${senha}`);
}
async function hashSenha(senha,salt,algoritmo=PASSWORD_HASH_ALGORITHM,iteracoes=PASSWORD_HASH_ITERATIONS){
  if(algoritmo==='SHA256-LEGACY') return sha256Texto(`${salt}:${senha}`);
  return hashSenhaForte(senha,salt,iteracoes);
}
async function verificarSenhaUsuario(usuario,senha){
  const algoritmo=usuario.hashAlg||'SHA256-LEGACY';
  const iteracoes=Number(usuario.hashIterations||PASSWORD_HASH_ITERATIONS);
  const calculado=await hashSenha(senha,usuario.salt,algoritmo,iteracoes);
  return calculado===usuario.senhaHash;
}
