/* =====================================================================
   FRONTEND — Calculadora de frete mínimo Transccema
   Dados: js/backend.js (Firebase) · Mapa: js/tomtom.js · Chaves: js/config.js
   ===================================================================== */
import * as be from "./backend.js";
import * as tomtom from "./tomtom.js";
{
/* Dados iniciais: usados para a carga inicial do banco e enquanto o banco não responde. */
const PADRAO = {
  parametros:{ccd:6.8284,cc:657.56,fatorRetorno:0.92,divisor:0.9075,adValorem:0.0015,vigencia:"30/09/2026 (Portaria SUROC 22/2026)"},
  cds:[{id:"base",nome:"Base Transccema — GWest",endereco:"Rod. Anhanguera, km 24,2 — Perus",cidade:"São Paulo/SP",la:-23.43612,lo:-46.785702}],
  rotas:[
    {id:"rt1",origem:"Camaçari/BA",destino:"Santo André/SP",km:1960,pedagio:700.9,obs:"Dutra + Rio-Bahia (BR-116) + Bahia Norte. Pedágio QualP 01/12/2026"},
    {id:"rt2",origem:"Camaçari/BA",destino:"São Paulo/SP",km:1962,pedagio:700.9,obs:"Dutra + Rio-Bahia (BR-116) + Bahia Norte. Pedágio QualP 01/12/2026"},
    {id:"rt3",origem:"Camaçari/BA",destino:"Duque de Caxias/RJ",km:1650,pedagio:450,obs:"Pedágio a conferir"},
    {id:"rt4",origem:"Camaçari/BA",destino:"Jaboatão dos Guararapes/PE",km:820,pedagio:38.5,obs:""},
    {id:"rt5",origem:"Camaçari/BA",destino:"Recife/PE",km:800,pedagio:38.5,obs:""},
    {id:"rt6",origem:"Simões Filho/BA",destino:"Paulista/PE",km:830,pedagio:0,obs:""},
    {id:"rt7",origem:"Sumaré/SP",destino:"Feira de Santana/BA",km:1990,pedagio:0,obs:"Pedágio a conferir"},
    {id:"rt8",origem:"Extrema/MG",destino:"Feira de Santana/BA",km:1850,pedagio:466.5,obs:"Bauducco: Fernão Dias + BR-381 + BR-116. QualP 01/12/2026"},
    {id:"rt10",origem:"São Paulo/SP",destino:"Simões Filho/BA",km:1969,pedagio:662.5,obs:"Rota principal Dutra + Rio-Bahia. QualP 01/12/2026"},
    {id:"rt11",origem:"Extrema/MG",destino:"Simões Filho/BA",km:1814,pedagio:466.5,obs:"Bauducco. QualP 01/12/2026"},
    {id:"rt9",origem:"Jacareí/SP",destino:"Guarulhos/SP",km:60,pedagio:46,obs:"Pedágio a conferir"}
  ],
  tabelaFrete:[
    {id:"r1",rota:"Camaçari → Santo André",km:1960,frete:15160.57,pedagio:700.9},
    {id:"r2",rota:"Camaçari → Duque de Caxias",km:1650,frete:12623.46,pedagio:450},
    {id:"r3",rota:"Sumaré → Feira de Santana",km:1990,frete:18404,pedagio:0},
    {id:"r4",rota:"Extrema → Feira de Santana",km:1850,frete:15542.26,pedagio:466.5},
    {id:"r5",rota:"Camaçari → Jaboatão",km:820,frete:7325.05,pedagio:38.5},
    {id:"r6",rota:"Simões Filho → Paulista",km:830,frete:7645.1,pedagio:0},
    {id:"r7",rota:"Camaçari → Recife",km:800,frete:7011,pedagio:38.5},
    {id:"r8",rota:"Jacareí → Guarulhos",km:60,frete:2130.58,pedagio:46}
  ]
};
const copia=a=>a.map(x=>({...x}));
const S={db:null,user:null,pt:{o:null,d:null},par:{...PADRAO.parametros},cds:copia(PADRAO.cds),rotas:copia(PADRAO.rotas),tab:copia(PADRAO.tabelaFrete),hist:[],last:null,via:null,viaHist:[],ped:new Map(),pedRota:null};
const subs=[];

function dbErrMsg(e){
  const c=e&&e.code;
  if(c==="unavailable_local") return "Sem banco nesta visualização: nada foi salvo. Abra pelo link da página no Claude.";
  if(c==="invalid_argument") return "Sem permissão para gravar aqui (peça acesso de Colaborador ao dono da página).";
  if(c==="quota_exceeded") return "O banco da página está cheio. Baixe a planilha e apague cotações antigas.";
  if(c==="resource_exhausted") return "Muitas gravações seguidas. Espere alguns segundos e tente de novo.";
  if(c==="revoked") return "O acesso a esta página mudou. Recarregue para continuar.";
  return be.mensagemErro(e);
}
async function comRetry(fn){
  try{ return await fn(); }
  catch(e){ if(e&&e.code==="unavailable"){ await new Promise(r=>setTimeout(r,600+Math.random()*900)); return await fn(); } throw e; }
}
const nOk=(v,d)=>{const n=Number(v);return Number.isFinite(n)?n:d;};
const tOk=(v,m)=>(typeof v==="string"?v:"").slice(0,m||200);

const api={
  async iniciar(){
    mapa.pronto();
    if(!be.configurado()){ setStatus(be.mensagemErro({code:"nao-configurado"}),true); $("login").hidden=true; return; }
    be.observarUsuario(async u=>{
      S.user=u; subs.splice(0).forEach(f=>{try{f();}catch(_){}});
      $("usuario").textContent=u?u.email:""; $("bSair").hidden=!u; $("login").hidden=!!u;
      if(!u){ S.db=null; setStatus("Entre com seu e-mail e senha para usar a calculadora.",true); return; }
      try{ await api.assinar(be.banco()); }catch(e){ setStatus(dbErrMsg(e),true); }
    });
  },
  async assinar(db){
    S.db=db;
    const timer=setTimeout(()=>setStatus("O banco ainda não respondeu. Mostrando os valores padrão; podem estar desatualizados.",true),10000);
    const pronto=()=>{clearTimeout(timer);setStatus("Conectado como "+S.user.email+". Cotações, endereços e rotas ficam salvos no Firebase.");};
    be.bancoVazio().then(v=>{$("bSeed").hidden=!v;}).catch(()=>{});
    const falha=e=>{clearTimeout(timer);setStatus(dbErrMsg(e),true);};
    subs.push(db.doc("config/parametros").onSnapshot(s=>{
      if(s.exists){const d=s.data()||{};const P=PADRAO.parametros;S.par={ccd:nOk(d.ccd,P.ccd),cc:nOk(d.cc,P.cc),fatorRetorno:nOk(d.fatorRetorno,P.fatorRetorno),divisor:nOk(d.divisor,P.divisor),adValorem:nOk(d.adValorem,P.adValorem),vigencia:tOk(d.vigencia,120)||P.vigencia};}
      if(!s.metadata.fromCache) pronto();
      fe.chips(); fe.parametros(); fe.calcular(); fe.conferencia();
    },falha));
    subs.push(db.collection("cds").orderBy("ordem").onSnapshot(q=>{
      if(!q.empty) S.cds=q.docs.map(x=>{const d=x.data()||{};const la=Number(d.la),lo=Number(d.lo);return{id:x.id,nome:tOk(d.nome,100),endereco:tOk(d.endereco,200),cidade:tOk(d.cidade,80),la:Number.isFinite(la)?la:null,lo:Number.isFinite(lo)?lo:null}});
      fe.cds();
    },falha));
    subs.push(db.collection("rotas").orderBy("ordem").onSnapshot(q=>{
      if(!q.empty) S.rotas=q.docs.map(x=>{const d=x.data()||{};return{id:x.id,origem:tOk(d.origem,80),destino:tOk(d.destino,80),km:nOk(d.km,0),pedagio:nOk(d.pedagio,0),obs:tOk(d.obs,200),via:viaOk(d.via)}});
      fe.rotas(); fe.preencherRota(false);
    },falha));
    subs.push(db.collection("tabelaFrete").orderBy("ordem").onSnapshot(q=>{
      if(!q.empty) S.tab=q.docs.map(x=>{const d=x.data()||{};return{id:x.id,rota:tOk(d.rota,120),km:nOk(d.km,0),frete:nOk(d.frete,0),pedagio:nOk(d.pedagio,0)}});
      fe.conferencia();
    },falha));
    subs.push(db.collection("pedagios").onSnapshot(q=>{
      const m=new Map(); q.docs.forEach(x=>{const d=x.data()||{};const c=Number(d.carro),k=Number(d.mult);if(Number.isFinite(c)&&c>=0)m.set(x.id,{carro:c,mult:Number.isFinite(k)&&k>0?k:5,obs:tOk(d.obs,120),por:tOk(d.por,80),em:tOk(d.em,40)});});
      S.ped=m; if(S.pedRota) fe.pedagioRota(S.pedRota.pontos,S.pedRota.o,S.pedRota.d,true);
    },e=>{ console.warn("pedagios",e); }));
    subs.push(db.collection("cotacoes").orderBy("criadoEm","desc").limit(300).onSnapshot(q=>{
      S.hist=q.docs.map(x=>({id:x.id,...(x.data()||{})})); fe.historico();
    },falha));
  },
  async salvarDoc(path,data){ if(!S.db) throw {code:"unavailable_local"}; await comRetry(()=>S.db.doc(path).set(data)); },
  async salvarLista(colecao,linhas,removidos){
    if(!S.db) throw {code:"unavailable_local"};
    for(let i=0;i<linhas.length;i++){const {id,...resto}=linhas[i];await comRetry(()=>S.db.collection(colecao).doc(id).set({...resto,ordem:i}));}
    for(const id of removidos) await comRetry(()=>S.db.collection(colecao).doc(id).delete());
  }
};

/* =========================== FRONTEND =========================== */
const $=id=>document.getElementById(id);
const BRL=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const NUM=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2});
const DIN=new Intl.NumberFormat("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const PCT=v=>(v>=0?"+":"")+NUM.format(v*100)+"%";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const virg=n=>String(n).replace(".",",");
function lerNum(t){
  if(t==null) return NaN; let s=String(t).trim().replace(/R\$|\s|%/g,""); if(!s) return NaN;
  if(s.includes(",")) s=s.replace(/\./g,"").replace(",",".");
  else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,"");
  const n=Number(s); return Number.isFinite(n)?n:NaN;
}
function setStatus(t,err){const s=$("status");s.textContent=t;s.classList.toggle("err",!!err);}
let tt;function toast(t){const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),3400);}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

/* ---------- municípios: busca e distância estimada ---------- */
const chave=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s*\/\s*/g,"/").replace(/\s+/g," ").trim();
const MUN=new Map(),MUN_NOMES=new Map();
const munPronto=fetch("data/municipios.json").then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(lista=>{
  for(const [n,u,la,lo] of lista) MUN.set(chave(n+"/"+u),{nome:n+"/"+u,uf:u,la,lo});
  for(const v of MUN.values()){ const n=chave(v.nome.split("/")[0]); const l=MUN_NOMES.get(n)||[]; l.push(v); MUN_NOMES.set(n,l); }
  $("cidades").innerHTML=lista.map(([n,u])=>`<option value="${esc(n+"/"+u)}">`).join("");
}).catch(()=>setStatus("Não carregou a lista de cidades (data/municipios.json): o km não será estimado, digite à mão.",true));
const cidade=txt=>MUN.get(chave(txt))||null;
/* praças de pedágio: federais (ANTT) + estaduais cadastradas por nós; tarifas de carro já conferidas */
let PRACAS=[],TARIFA_BASE={},PRACAS_INFO="";
const pracasPronto=fetch("data/pracas.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(j=>{
  PRACAS=(Array.isArray(j.pracas)?j.pracas:[]).filter(x=>Number.isFinite(x.la)&&Number.isFinite(x.lo));
  TARIFA_BASE=j.tarifas&&typeof j.tarifas==="object"?j.tarifas:{};
  PRACAS_INFO=`Praças: ${PRACAS.length} (ANTT de ${tOk(j.atualizado,20)})`;
}).catch(()=>{ PRACAS=[]; PRACAS_INFO="Lista de praças não carregou: o pedágio não será somado sozinho."; });
/* acha uma cidade escrita no fim da busca: "avante pneus salvador" → Salvador/BA */

const CAPITAIS=new Set(["Salvador/BA","São Paulo/SP","Rio de Janeiro/RJ","Recife/PE","Fortaleza/CE","Belo Horizonte/MG","Maceió/AL","Aracaju/SE","João Pessoa/PB","Natal/RN","Vitória/ES","Curitiba/PR","Porto Alegre/RS","Goiânia/GO","Brasília/DF","Manaus/AM","Belém/PA","São Luís/MA","Teresina/PI","Florianópolis/SC","Cuiabá/MT","Campo Grande/MS"]);
function cidadeNaBusca(q){
  const p=chave(q).replace(/[,.-]/g," ").replace(/\s+/g," ").trim().split(" ");
  let uf=null; if(p.length>1&&/^[a-z]{2}$/.test(p[p.length-1])&&Object.values(UFS_SIG).includes(p[p.length-1].toUpperCase())){uf=p.pop().toUpperCase();}
  for(let n=Math.min(5,p.length-1);n>=1;n--){
    const nome=p.slice(p.length-n).join(" "); let l=MUN_NOMES.get(nome); if(!l) continue;
    if(uf) l=l.filter(x=>x.uf===uf); if(!l.length) continue;
    const c=l.find(x=>CAPITAIS.has(x.nome))||l[0];
    return {cid:c,resto:p.slice(0,p.length-n).join(" ")};
  }
  return null;
}
function kmEstimado(a,b){
  const R=6371,f=x=>x*Math.PI/180,dLa=f(b.la-a.la),dLo=f(b.lo-a.lo);
  const h=Math.sin(dLa/2)**2+Math.cos(f(a.la))*Math.cos(f(b.la))*Math.sin(dLo/2)**2;
  const reta=2*R*Math.asin(Math.sqrt(h)); const fator=reta<100?1.15:reta<500?1.22:1.33;
  return Math.round(reta*fator/10)*10||10;
}
const NE=["BA","SE","AL","PE","PB","RN"];
/* Caminhos que a Transccema faz de verdade. "via" vai de SP para o Nordeste (sul → norte). */
const CAMINHOS={
  principal:{nome:"Rota principal — Dutra + BR-393 + Rio-Bahia",via:[
    {nome:"Dom Pedro I (Campinas)",la:-22.8917,lo:-47.0097,grupo:"interior"},
    {nome:"Dom Pedro I (Atibaia)",la:-23.0988,lo:-46.5508,grupo:"interior"},
    {nome:"Dom Pedro I (Igaratá)",la:-23.1966,lo:-46.1846,grupo:"interior"},
    {nome:"Dutra (Arujá)",la:-23.4166,lo:-46.3610,grupo:"capital"},
    {nome:"Dutra (São José dos Campos)",la:-23.1888,lo:-45.8585,sp:true},
    {nome:"Dutra (Resende)",la:-22.4648,lo:-44.4887},
    {nome:"Dutra (Volta Redonda)",la:-22.5899,lo:-44.0815},
    {nome:"BR-393 (Barra do Piraí)",la:-22.4544,lo:-43.8349},
    {nome:"BR-393 (Vassouras)",la:-22.3480,lo:-43.5644},
    {nome:"Posto Lampião (BR-393, Sapucaia)",la:-21.9690,lo:-42.8740},
    {nome:"Posto Cherokee (BR-116, Gov. Valadares)",la:-18.7230,lo:-41.9900},
    {nome:"BR-116 (Vitória da Conquista)",la:-14.8081,lo:-40.7887},
    {nome:"Posto Reforço 4 (BR-116, Itatim)",la:-12.6883,lo:-39.6854}]},
  bauducco:{nome:"Rota Bauducco — Fernão Dias + BR-381",via:[
    {nome:"BR-381 (João Monlevade)",la:-19.8126,lo:-43.1735},
    {nome:"BR-116 (Governador Valadares)",la:-18.8030,lo:-41.9856},
    {nome:"BR-116 (Vitória da Conquista)",la:-14.8081,lo:-40.7887},
    {nome:"Itatim",la:-12.7099,lo:-39.6952}]},
  livre:{nome:"Livre — o TomTom escolhe",via:[]}
};
const ehNE=x=>!!x&&NE.includes(x.uf), ehSP=x=>!!x&&x.uf==="SP", ehExtrema=x=>!!x&&chave(x.nome)==="extrema/mg";
function caminhoAuto(o,d){
  if((ehExtrema(o)&&ehNE(d))||(ehExtrema(d)&&ehNE(o))) return "bauducco";
  if((ehSP(o)&&ehNE(d))||(ehSP(d)&&ehNE(o))) return "principal";
  return "livre";
}
/* caminho escolhido na tela (ou o automático) */
function caminhoAtual(o,d){
  const v=$("caminho").value;
  return CAMINHOS[v]?v:caminhoAuto(o&&o.cid,d&&d.cid);
}
/* pontos de passagem na ordem da viagem. A lista vai de SP para o Nordeste; só entra o ponto
   que deixa o caminhão mais perto do destino do que o ponto anterior (assim, quem sai do meio
   do caminho ou chega antes do fim não dá volta). */
function pontosVia(o,d,cam){
  const lista=(CAMINHOS[cam]||CAMINHOS.livre).via;
  const A={la:o.la??(o.cid&&o.cid.la),lo:o.lo??(o.cid&&o.cid.lo)}, B={la:d.la??(d.cid&&d.cid.la),lo:d.lo??(d.cid&&d.cid.lo)};
  if(![A.la,A.lo,B.la,B.lo].every(Number.isFinite)||!lista.length) return [];
  const dist=(p,q)=>Math.hypot(p.la-q.la,(p.lo-q.lo)*Math.cos((p.la+q.la)*Math.PI/360));
  /* qual ponta é o lado SP (início da lista) e qual é o lado Nordeste (fim da lista) */
  const ini=lista[0], fim=lista[lista.length-1];
  const aEhSul=dist(A,ini)+dist(B,fim)<=dist(B,ini)+dist(A,fim);
  const sul=aEhSul?A:B, norte=aEhSul?B:A;
  /* Saindo de SP o caminhão sempre pega a Dutra:
     - Grande SP / litoral / Sorocaba: Rodoanel → Dutra (Arujá)
     - Interior ao norte (Campinas, Cosmópolis, Jundiaí…): Dom Pedro I → Dutra em Jacareí */
  const lado=aEhSul?o:d, sulSP=!!(lado.cid&&lado.cid.uf==="SP");
  const regiao=!sulSP?"":(sul.la< -23.25?"capital":(sul.lo< -46.4?"interior":"vale"));
  const ficam=[]; let ultimo=sul;
  for(const c of lista){
    if(c.grupo){ if(c.grupo===regiao&&dist(c,sul)>0.05){ ficam.push(c); ultimo=c; } continue; }
    const forca=sulSP&&c.sp&&dist(c,sul)>0.05&&regiao!=="vale";
    if(forca||(dist(c,norte)<dist(ultimo,norte)-0.02&&dist(c,norte)>0.05)){ ficam.push(c); ultimo=c; }
  }
  return aEhSul?ficam:ficam.reverse();
}
/* pontos de passagem salvos no banco: só aceita lista válida */
function viaOk(v){
  if(!Array.isArray(v)) return null;
  const l=v.slice(0,25).map(p=>({nome:tOk(p&&p.nome,60)||"Ponto ajustado",la:+(p&&p.la),lo:+(p&&p.lo),ajustado:!!(p&&p.ajustado)})).filter(p=>Number.isFinite(p.la)&&Number.isFinite(p.lo)&&Math.abs(p.la)<=90&&Math.abs(p.lo)<=180);
  return l.length?l:null;
}
/* caminho que vale agora: o ajustado no mapa, o salvo na rota cadastrada ou o padrão */
function viaAtual(o,d){
  if(S.via) return S.via;
  return pontosVia(o,d,caminhoAtual(o,d));
}
function sugerirPedagio(o,d,cam){
  const polo=x=>/^(camacari|dias d'avila|candeias)\//.test(chave(x.nome));
  const extra=(polo(o)||polo(d))?38.4:0;
  if(cam==="bauducco"&&((ehExtrema(o)&&ehNE(d))||(ehExtrema(d)&&ehNE(o)))) return {valor:466.5+extra,txt:"Rota Bauducco: Fernão Dias + BR-381 (5 pórticos, com João Monlevade) + BR-116. 5 eixos."};
  if(cam==="principal"&&((ehSP(o)&&ehNE(d))||(ehSP(d)&&ehNE(o)))){
    const sp=ehSP(o)?o:d, interior=sp.la>=-23.25&&sp.lo< -46.4;
    return {valor:662.5+extra,txt:"Rota principal: Dutra (Resende, Volta Redonda) + BR-393 (Sapucaia) + Rio-Bahia (Gov. Valadares, Vitória da Conquista). Valor do QualP saindo de São Paulo, 5 eixos."+(interior?" Saindo do interior pela Dom Pedro I o pedágio muda: confira no QualP.":"")};
  }
  return null;
}
function acharRota(oNome,dNome){
  const a=chave(oNome),b=chave(dNome);
  return S.rotas.find(r=>(chave(r.origem)===a&&chave(r.destino)===b)||(chave(r.origem)===b&&chave(r.destino)===a))||null;
}

/* ---------- cálculo ---------- */
function piso(km,ret){const p=S.par,desl=p.ccd*km,r=ret?p.fatorRetorno*p.ccd*km:0;return{desl,cc:p.cc,ret:r,total:desl+p.cc+r};}
function freteMin(km,ped,nf,ret){const pi=piso(km,ret),base=pi.total+ped,imp=base/S.par.divisor,adv=(nf||0)*S.par.adValorem;return{pi,ped,imp,adv,total:imp+adv};}
function situacao(v,pisoV,minV){
  if(!(v>0)) return null;
  if(v<pisoV) return {cls:"bad",txt:"Abaixo do piso"};
  if(minV&&v<minV) return {cls:"mid",txt:"Abaixo do mínimo"};
  if((v-pisoV)/pisoV<0.10) return {cls:"mid",txt:"Folga baixa"};
  return {cls:"ok",txt:"OK"};
}
function ponto(lado){
  const sel=$(lado+"Sel").value;
  if(sel==="__outro"){ const c=cidade($(lado+"Cid").value),pt=S.pt[lado]; return {nome:(pt&&pt.nome)||$(lado+"End").value.trim()||$(lado+"Cid").value.trim()||"Endereço não informado",endereco:$(lado+"End").value.trim(),cidadeTxt:$(lado+"Cid").value.trim(),cid:c,la:pt?pt.la:null,lo:pt?pt.lo:null}; }
  const cd=S.cds.find(x=>x.id===sel); if(!cd) return null;
  return {nome:cd.nome,endereco:cd.endereco,cidadeTxt:cd.cidade,cid:cidade(cd.cidade),la:cd.la,lo:cd.lo};
}

/* ---------- pedágio pelas praças no caminho ---------- */
function tarifaDe(id){ return S.ped.get(id)||(TARIFA_BASE[id]?{...TARIFA_BASE[id]}:null); }
/* distância (m) de um ponto ao caminho e direção do caminho ali */
function pertoDoCaminho(pontos,pr){
  const k=111320*Math.cos(pr.la*Math.PI/180);
  let melhor=Infinity,idx=-1;
  for(let i=0;i<pontos.length-1;i++){
    const a=pontos[i],b=pontos[i+1];
    if(Math.abs(a[0]-pr.la)>0.05&&Math.abs(b[0]-pr.la)>0.05) continue;
    if(Math.abs(a[1]-pr.lo)>0.05&&Math.abs(b[1]-pr.lo)>0.05) continue;
    const ax=(a[1]-pr.lo)*k,ay=(a[0]-pr.la)*111320,bx=(b[1]-pr.lo)*k,by=(b[0]-pr.la)*111320;
    const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy; let t=L?-(ax*dx+ay*dy)/L:0; t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(ax+t*dx,ay+t*dy); if(d<melhor){melhor=d;idx=i;}
  }
  if(idx<0) return null;
  const i0=Math.max(0,idx-8),i1=Math.min(pontos.length-1,idx+9);
  const hx=(pontos[i1][1]-pontos[i0][1])*k,hy=(pontos[i1][0]-pontos[i0][0])*111320;
  return {dist:melhor,idx,hx,hy};
}
/* sentido do km: compara a direção do caminho com a praça vizinha da mesma rodovia */
function sentidoKm(pr,h){
  if(pr.km==null) return null;
  const viz=PRACAS.filter(q=>q!==pr&&q.r===pr.r&&q.uf===pr.uf&&q.km!=null&&Math.abs(q.km-pr.km)>2).sort((a,b)=>Math.abs(a.km-pr.km)-Math.abs(b.km-pr.km))[0];
  if(!viz) return null;
  const k=111320*Math.cos(pr.la*Math.PI/180);
  const vx=(viz.lo-pr.lo)*k*Math.sign(viz.km-pr.km),vy=(viz.la-pr.la)*111320*Math.sign(viz.km-pr.km);
  const dot=vx*h.hx+vy*h.hy; if(Math.abs(dot)<1) return null;
  return dot>0?"C":"D";
}
/* praças que o caminho cruza, na ordem da viagem */
function pracasNoCaminho(pontos){
  if(!Array.isArray(pontos)||pontos.length<2||!PRACAS.length) return [];
  let mnLa=Infinity,mxLa=-Infinity,mnLo=Infinity,mxLo=-Infinity;
  for(const [la,lo] of pontos){ if(la<mnLa)mnLa=la; if(la>mxLa)mxLa=la; if(lo<mnLo)mnLo=lo; if(lo>mxLo)mxLo=lo; }
  const achou=[];
  for(const pr of PRACAS){
    if(pr.la<mnLa-0.05||pr.la>mxLa+0.05||pr.lo<mnLo-0.05||pr.lo>mxLo+0.05) continue;
    /* coordenada arredondada pela concessionária (ex.: -22.93) é imprecisa: aceita até 1,5 km */
    const grossa=[pr.la,pr.lo].every(v=>Math.abs(v*100-Math.round(v*100))<1e-6);
    const m=pertoDoCaminho(pontos,pr); if(!m||m.dist>(grossa?1500:400)) continue;
    let cobra=true,duvida=false;
    if(pr.s==="C"||pr.s==="D"){ const sk=sentidoKm(pr,m); if(sk) cobra=sk===pr.s; else duvida=true; }
    if(!cobra) continue;
    achou.push({...pr,idx:m.idx,duvida});
  }
  /* cabines alternativas da mesma praça (ex.: Arujá Norte e Arujá Rodoanel, a menos de 3 km): o caminhão paga uma só */
  const fica=[];
  for(const x of achou.sort((a,b)=>a.idx-b.idx)){
    /* também: mesma praça listada por duas concessionárias (antiga e nova), a menos de 500 m */
    const j=fica.findIndex(y=>{const km=Math.hypot(y.la-x.la,(y.lo-x.lo)*Math.cos(x.la*Math.PI/180))*111.32;return km<0.5||(y.c===x.c&&y.r===x.r&&km<3);});
    if(j<0){ fica.push(x); continue; }
    if(!tarifaDe(fica[j].id)&&tarifaDe(x.id)) fica[j]=x;
  }
  return fica;
}

const fe={
  chips(){const p=S.par;$("chips").innerHTML=["Tabela A — composição veicular","Carga geral","5 eixos","CCD R$ "+virg(p.ccd)+"/km","CC "+BRL.format(p.cc),"Vigência "+p.vigencia].map(t=>"<span>"+esc(t)+"</span>").join("");},
  cds(){
    for(const lado of ["o","d"]){
      const sel=$(lado+"Sel"),atual=sel.value;
      sel.innerHTML=S.cds.map(c=>`<option value="${esc(c.id)}">${esc(c.nome)} — ${esc(c.cidade)}</option>`).join("")+'<option value="__outro">Outro endereço…</option>';
      if(atual&&[...sel.options].some(o=>o.value===atual)) sel.value=atual; else sel.value=lado==="o"?(S.cds[0]?S.cds[0].id:"__outro"):"__outro";
      $(lado+"Outro").hidden=sel.value!=="__outro";
    }
    $("cdTab").tBodies[0].innerHTML=S.cds.map((c,i)=>`<tr data-i="${i}"><td><input data-k="nome" value="${esc(c.nome)}" aria-label="Nome"></td><td><input data-k="endereco" value="${esc(c.endereco)}" aria-label="Endereço"></td><td><input data-k="cidade" list="cidades" value="${esc(c.cidade)}" aria-label="Cidade/UF"${c.cidade&&!cidade(c.cidade)?' class="bad"':""}></td><td>${c.la!=null?'<span class="pill ok">Localizado</span>':'<span class="pill mid">Sem mapa</span>'}</td><td><button class="btn x" type="button" data-del="${i}">Remover</button></td></tr>`).join("");
    fe.preencherRota(true);
  },
  rotas(){
    $("rtTab").tBodies[0].innerHTML=S.rotas.map((r,i)=>`<tr data-i="${i}"><td><input data-k="origem" list="cidades" value="${esc(r.origem)}" aria-label="Origem"></td><td><input data-k="destino" list="cidades" value="${esc(r.destino)}" aria-label="Destino"></td><td class="n"><input class="n" data-k="km" inputmode="decimal" value="${esc(NUM.format(r.km))}" aria-label="Km"></td><td class="n"><input class="n" data-k="pedagio" inputmode="decimal" value="${esc(DIN.format(r.pedagio))}" aria-label="Pedágio"></td><td><input data-k="obs" value="${esc(r.obs)}" aria-label="Observação"></td><td><button class="btn x" type="button" data-del="${i}">Remover</button></td></tr>`).join("");
  },
  /* soma o pedágio de 5 eixos das praças do caminho e mostra a lista */
  pedagioRota(pontos,o,d,soLista){
    S.pedRota={pontos,o,d};
    const box=$("pedLista"), lista=pracasNoCaminho(pontos);
    const polo=x=>x&&x.cid&&/^(camacari|dias d'avila|candeias)\//.test(chave(x.cid.nome));
    const itens=lista.map(x=>{const t=tarifaDe(x.id);return{...x,t,valor:t?+(t.carro*t.mult).toFixed(2):null};});
    if(polo(o)||polo(d)) itens.push({id:"polo-camacari",c:"Tabela própria",p:"Acesso ao polo (BA-524 Candeias)",r:"BA-524",uf:"BA",t:{carro:7.68,mult:5,obs:"QualP"},valor:38.4});
    const conhecidos=itens.filter(x=>x.valor!=null), faltam=itens.filter(x=>x.valor==null);
    const total=+conhecidos.reduce((a,x)=>a+x.valor,0).toFixed(2);
    S.pedCalc={total,faltam:faltam.length,n:itens.length,itens};
    if(!itens.length){
      box.innerHTML=`<div class="hint">Nenhuma praça de pedágio cadastrada neste caminho. ${esc(PRACAS_INFO)}. Se houver praça estadual, confira no QualP.</div>`;
    } else {
      box.innerHTML=`<details${faltam.length?" open":""}><summary><b>${itens.length} praça${itens.length>1?"s":""} no caminho</b> · ${BRL.format(total)} (5 eixos)${faltam.length?` · <span class="falta">faltam ${faltam.length} valor${faltam.length>1?"es":""}</span>`:""}</summary>
        <table class="ptab"><thead><tr><th>Praça</th><th>Rodovia</th><th class="n">Carro</th><th class="n">5 eixos</th></tr></thead><tbody>
        ${itens.map(x=>`<tr${x.valor==null?' class="sem"':""}><td>${esc(x.p)}<br><small class="hint">${esc(x.c)}${x.duvida?" · confira o sentido":""}</small></td><td>${esc(x.r)}/${esc(x.uf)}</td>
          <td class="n">${x.id==="polo-camacari"?BRL.format(x.t.carro):`<input class="n pcarro" data-id="${esc(x.id)}" data-nome="${esc(x.p)}" inputmode="decimal" value="${x.t?esc(DIN.format(x.t.carro)):""}" placeholder="R$ carro" aria-label="Tarifa de carro em ${esc(x.p)}">`}</td>
          <td class="n num">${x.valor!=null?BRL.format(x.valor):"—"}</td></tr>`).join("")}
        </tbody></table>
        <small class="hint">Digite a tarifa de <b>carro</b> de quem estiver faltando (veja no QualP) e aperte Enter: fica salva para todas as próximas cotações. 5 eixos = carro × 5. ${esc(PRACAS_INFO)}.</small></details>`;
    }
    if(soLista&&$("ped").dataset.manual==="1") return;
    if($("ped").dataset.manual!=="1"&&itens.length&&!faltam.length){
      $("ped").value=DIN.format(total); $("pedHint").textContent=`Somado pelas ${itens.length} praças do caminho.`; fe.calcular();
    } else if(faltam.length){
      $("pedHint").textContent=`Falta o valor de ${faltam.length} praça${faltam.length>1?"s":""}: preencha na lista abaixo.`;
    }
  },
  /* mostra no seletor qual caminho o "Automático" escolheu */
  rotuloCaminho(o,d){
    const a=caminhoAuto(o&&o.cid,d&&d.cid), op=$("caminho").options[0];
    op.textContent="Automático: "+CAMINHOS[a].nome;
  },
  /* preenche km e pedágio a partir da rota cadastrada ou da estimativa.
     forcar=false só atualiza se o usuário ainda não mexeu nesses campos. */
  preencherRota(forcar){
    if(!forcar && ($("km").dataset.manual==="1"||$("ped").dataset.manual==="1")){ fe.calcular(); return; }
    const o=ponto("o"),d=ponto("d"); $("km").dataset.manual=""; $("ped").dataset.manual="";
    const par=o&&d?[o.cid&&o.cid.nome,o.la,o.lo,d.cid&&d.cid.nome,d.la,d.lo].join("|"):"";
    if(forcar||S.viaPar!==par){ S.via=null; S.viaHist=[]; S.viaPar=par; }
    if(!o||!d||!o.cid||!d.cid){
      $("km").value=""; $("ped").value="";
      $("kmHint").textContent=(o&&o.cidadeTxt&&!o.cid)||(d&&d.cidadeTxt&&!d.cid)?"Cidade não reconhecida: escolha da lista (Cidade/UF) ou digite o km.":"Escolha coleta e entrega.";
      $("pedHint").innerHTML="&nbsp;"; fe.calcular(); return;
    }
    const rt=acharRota(o.cid.nome,d.cid.nome);
    const cam=caminhoAtual(o,d); fe.rotuloCaminho(o,d);
    const podeRota=tomtom.configurado(); $("kmRota").hidden=!podeRota;
    if(rt&&rt.via&&!S.via){ const mesmo=chave(rt.origem)===chave(o.cid.nome); S.via=(mesmo?rt.via:[...rt.via].reverse()).map(p=>({...p})); }
    if(rt){
      $("km").value=NUM.format(rt.km); $("ped").value=DIN.format(rt.pedagio); $("kmHint").textContent="Da rota cadastrada."+(rt.obs?" "+rt.obs+".":""); $("pedHint").textContent="Da rota cadastrada.";
      if(podeRota) mapa.rota(o,d,false);
    } else{
      $("km").value=NUM.format(kmEstimado(o.cid,d.cid)); $("kmHint").textContent="Estimado pela distância entre as cidades. Troque pelo km real.";
      const sg=sugerirPedagio(o.cid,d.cid,cam);
      if(sg){ $("ped").value=DIN.format(sg.valor); $("pedHint").textContent=sg.txt; } else { $("ped").value=""; $("pedHint").textContent="Rota fora da tabela de pedágio: informe o valor (confira no QualP)."; }
      if(podeRota) mapa.rota(o,d,false);
    }
    fe.calcular();
  },
  parametros(){const p=S.par;$("pCcd").value=virg(p.ccd);$("pCc").value=virg(p.cc);$("pRet").value=virg(p.fatorRetorno);$("pDiv").value=virg(p.divisor);$("pAdv").value=virg(+(p.adValorem*100).toFixed(4));$("pVig").value=p.vigencia;},
  calcular(){
    const vazio=id=>$(id).value.trim()==="";
    const km=lerNum($("km").value),ped=vazio("ped")?NaN:lerNum($("ped").value),nf=vazio("nf")?0:lerNum($("nf").value),of=vazio("ofer")?0:lerNum($("ofer").value);
    const o=ponto("o"),d=ponto("d"),errs=[];
    const gm=$("gmaps"),txt=x=>x?[x.endereco,x.cid?x.cid.nome:x.cidadeTxt].filter(Boolean).join(", ")+", Brasil":"";
    $("qualp").style.display=(o&&d&&(o.cid||o.cidadeTxt)&&(d.cid||d.cidadeTxt))?"block":"none";
    if(o&&d&&(o.cid||o.cidadeTxt)&&(d.cid||d.cidadeTxt)){
      const via=viaAtual(o,d).map(c=>c.la+","+c.lo).join("|");
      gm.href="https://www.google.com/maps/dir/?api=1&travelmode=driving&origin="+encodeURIComponent(txt(o))+"&destination="+encodeURIComponent(txt(d))+(via?"&waypoints="+encodeURIComponent(via):"");
      gm.style.display="block";
    }else gm.style.display="none";
    if(!o||!d) errs.push("Escolha coleta e entrega.");
    if(!(km>0)) errs.push("Informe a distância em km.");
    else if(km>6000) errs.push("Distância acima de 6.000 km: confira.");
    if(!(ped>=0)) errs.push("Informe o pedágio (0 se não houver).");
    if(!(nf>=0)) errs.push("Valor da nota inválido.");
    if(!(of>=0)) errs.push("Frete oferecido inválido.");
    $("km").classList.toggle("bad",!(km>0)&&!vazio("km")); $("ped").classList.toggle("bad",!vazio("ped")&&!(ped>=0));
    $("nf").classList.toggle("bad",!(nf>=0)); $("ofer").classList.toggle("bad",!(of>=0));
    $("fErr").textContent=errs.join(" ");
    if(errs.length){S.last=null;$("rTot").textContent="—";$("rSub").textContent=errs[0];["brk","cmp","tape"].forEach(i=>$(i).innerHTML="");return;}
    const ret=$("ret").checked,r=freteMin(km,ped,nf,ret),p=S.par;
    const oc=o.cid?o.cid.nome:o.cidadeTxt, dc=d.cid?d.cid.nome:d.cidadeTxt;
    $("rTot").textContent=BRL.format(r.total);
    $("rSub").textContent=`${oc} → ${dc} · ${NUM.format(km)} km · ${BRL.format(r.total/km)}/km`;
    $("tape").innerHTML=`<div class="st"><i></i><b>${esc(o.nome)}</b>${esc(oc)}</div><div class="ln"></div><div class="st"><i style="background:var(--mut)"></i><b>${BRL.format(ped)}</b>pedágio</div><div class="ln"></div><div class="st"><i></i><b>${esc(d.nome)}</b>${esc(dc)}</div>`;
    $("brk").innerHTML=[
      `<div><span>Deslocamento<em>${esc(virg(p.ccd))} × ${NUM.format(km)} km</em></span><span class="num">${BRL.format(r.pi.desl)}</span></div>`,
      `<div><span>Carga e descarga<em>CC fixo</em></span><span class="num">${BRL.format(r.pi.cc)}</span></div>`,
      ret?`<div><span>Retorno vazio<em>${esc(virg(p.fatorRetorno))} × CCD × km</em></span><span class="num">${BRL.format(r.pi.ret)}</span></div>`:"",
      `<div class="sub"><span>Piso mínimo ANTT</span><span class="num">${BRL.format(r.pi.total)}</span></div>`,
      `<div><span>Pedágio 5 eixos</span><span class="num">${BRL.format(ped)}</span></div>`,
      `<div class="sub"><span>Com PIS/COFINS<em>(piso + pedágio) ÷ ${esc(virg(p.divisor))}</em></span><span class="num">${BRL.format(r.imp)}</span></div>`,
      `<div><span>Ad valorem<em>${esc(NUM.format(p.adValorem*100))}% × ${BRL.format(nf)}</em></span><span class="num">${BRL.format(r.adv)}</span></div>`,
      `<div class="tot"><span>Frete mínimo Transccema</span><span class="num">${BRL.format(r.total)}</span></div>`].join("");
    const sit=situacao(of,r.pi.total,r.total);
    $("cmp").innerHTML=`<div><span>Piso ANTT (limite do CIOT)</span><b>${BRL.format(r.pi.total)}</b></div>`+(sit?`<div class="${sit.cls}"><span>Oferecido ${BRL.format(of)} · ${esc(sit.txt)}</span><b>${PCT((of-r.total)/r.total)}</b><span>vs. mínimo Transccema · ${PCT((of-r.pi.total)/r.pi.total)} vs. piso</span></div>`:"");
    S.last={criadoEm:new Date().toISOString(),coleta:o.nome,coletaEndereco:o.endereco,coletaCidade:oc,entrega:d.nome,entregaEndereco:d.endereco,entregaCidade:dc,kmFonte:$("kmHint").textContent.slice(0,120),caminho:S.via?"Ajustado no mapa: "+S.via.map(p=>p.nome).join(" → ").slice(0,300):(CAMINHOS[caminhoAtual(o,d)]||CAMINHOS.livre).nome,km,retornoVazio:ret,piso:+r.pi.total.toFixed(2),pedagio:+ped.toFixed(2),comImpostos:+r.imp.toFixed(2),valorNF:+nf.toFixed(2),adValorem:+r.adv.toFixed(2),freteMinimo:+r.total.toFixed(2),oferecido:+of.toFixed(2),situacao:sit?sit.txt:"",ccd:p.ccd,cc:p.cc,divisor:p.divisor,percAdValorem:p.adValorem};
  },
  conferencia(){
    const L=S.tab.map(t=>{const pi=piso(t.km,false).total,min=(pi+t.pedagio)/S.par.divisor;return{...t,pi,min,folga:t.km>0&&pi>0?(t.frete-pi)/pi:0,sit:situacao(t.frete,pi,min)}});
    $("cTab").tBodies[0].innerHTML=L.map((l,i)=>`<tr data-i="${i}"><td><input data-k="rota" value="${esc(l.rota)}" aria-label="Rota"></td><td class="n"><input class="n" data-k="km" inputmode="decimal" value="${esc(NUM.format(l.km))}" aria-label="Km"></td><td class="n"><input class="n" data-k="frete" inputmode="decimal" value="${esc(DIN.format(l.frete))}" aria-label="Frete"></td><td class="n"><input class="n" data-k="pedagio" inputmode="decimal" value="${esc(DIN.format(l.pedagio))}" aria-label="Pedágio"></td><td class="n num">${BRL.format(l.pi)}</td><td class="n num">${l.km>0?PCT(l.folga):"—"}</td><td class="n num">${BRL.format(l.min)}</td><td>${l.sit?`<span class="pill ${l.sit.cls}">${esc(l.sit.txt)}</span>`:"—"}</td><td><button class="btn x" type="button" data-del="${i}" aria-label="Remover rota">×</button></td></tr>`).join("");
    const V=L.filter(l=>l.km>0&&l.frete>0),menor=V.slice().sort((a,b)=>a.folga-b.folga)[0];
    $("cSum").innerHTML=`<div><b>${V.length}</b>rotas conferidas</div><div><b style="color:var(--bad)">${V.filter(l=>l.frete<l.pi).length}</b>abaixo do piso</div><div><b style="color:var(--mid)">${V.filter(l=>l.sit&&l.sit.cls==="mid").length}</b>pedem atenção</div><div><b>${menor?PCT(menor.folga):"—"}</b>menor folga${menor?": "+esc(menor.rota):""}</div>`;
  },
  historico(){
    const tb=$("hTab").tBodies[0];
    if(!S.hist.length){tb.innerHTML=`<tr><td colspan="9" style="color:var(--mut);padding:18px">Nenhuma cotação salva ainda.</td></tr>`;return;}
    tb.innerHTML=S.hist.map(h=>{const dt=new Date(h.criadoEm),sit=String(h.situacao||""),cls=sit==="OK"?"ok":sit==="Abaixo do piso"?"bad":sit?"mid":"";
      return `<tr><td>${isNaN(dt)?"—":esc(dt.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}))}</td><td>${esc(h.coleta||"")}<br><small class="hint">${esc(h.coletaCidade||"")}</small></td><td>${esc(h.entrega||h.destino||"")}<br><small class="hint">${esc(h.entregaCidade||"")}</small></td><td class="n num">${esc(NUM.format(nOk(h.km,0)))}</td><td class="n num">${BRL.format(nOk(h.piso,0))}</td><td class="n num">${BRL.format(nOk(h.pedagio,0))}</td><td class="n num">${BRL.format(nOk(h.freteMinimo,0))}</td><td class="n num">${nOk(h.oferecido,0)>0?BRL.format(h.oferecido):"—"}</td><td>${sit?`<span class="pill ${cls}">${esc(sit)}</span>`:"—"}</td></tr>`}).join("");
  }
};

/* ---------- mapa (TomTom, chave própria) ---------- */
const TT="TomTom Maps";
const UFS_SIG={ac:"AC",al:"AL",ap:"AP",am:"AM",ba:"BA",ce:"CE",df:"DF",es:"ES",go:"GO",ma:"MA",mt:"MT",ms:"MS",mg:"MG",pa:"PA",pb:"PB",pr:"PR",pe:"PE",pi:"PI",rj:"RJ",rn:"RN",rs:"RS",ro:"RO",rr:"RR",sc:"SC",sp:"SP",se:"SE",to:"TO"};
const UFS={"acre":"AC","alagoas":"AL","amapa":"AP","amazonas":"AM","bahia":"BA","ceara":"CE","distrito federal":"DF","espirito santo":"ES","goias":"GO","maranhao":"MA","mato grosso":"MT","mato grosso do sul":"MS","minas gerais":"MG","para":"PA","paraiba":"PB","parana":"PR","pernambuco":"PE","piaui":"PI","rio de janeiro":"RJ","rio grande do norte":"RN","rio grande do sul":"RS","rondonia":"RO","roraima":"RR","santa catarina":"SC","sao paulo":"SP","sergipe":"SE","tocantins":"TO"};
const mapErrMsg=e=>tomtom.mensagemErro(e);
const mapa={
  pronto(){ if(!tomtom.configurado()){ ["oSug","dSug","cdSug"].forEach(id=>{$(id).innerHTML=`<div class="msg">${esc(mapErrMsg({code:"sem-chave"}))}</div>`;}); } },
  chamar:(ferramenta,input)=>tomtom.chamar(ferramenta,input),
  lerLugar(f){
    try{
      const pr=f.properties||{},a=pr.address||{},g=f.geometry&&f.geometry.coordinates;
      if(!Array.isArray(g)||!Number.isFinite(+g[0])||!Number.isFinite(+g[1])) return null;
      const uf=UFS[chave(a.countrySubdivision||"")]||"",mun=String(a.municipality||"").split(",")[0].trim();
      const c=uf&&mun?cidade(mun+"/"+uf):null;
      const poi=pr.poi&&pr.poi.name?String(pr.poi.name):"";
      return {nome:(poi||String(a.freeformAddress||"")).slice(0,100),endereco:String(a.freeformAddress||"").slice(0,200),cidade:c?c.nome:(mun&&uf?mun+"/"+uf:""),la:+g[1],lo:+g[0],poi:!!poi};
    }catch(_){ return null; }
  },
  busca(inp,box,aoEscolher,aoEscolherCd){
    let t,seq=0,itens=[],locais=[];
    const msg=(txt,err)=>{box.innerHTML=`<div class="msg${err?" err":""}">${esc(txt)}</div>`;};
    const buscar=async()=>{
      const q=inp.value.trim(); const meu=++seq;
      if(q.length<3){ box.innerHTML=""; return; }
      const termos=chave(q).split(" ").filter(Boolean);
      locais=aoEscolherCd?S.cds.filter(c=>{const t2=chave(c.nome+" "+c.endereco+" "+c.cidade);return termos.every(x=>t2.includes(x));}).slice(0,4):[];
      const htmlLocais=locais.map((c,i)=>`<button type="button" data-cd="${i}"><b>${esc(c.nome)}</b><span>CD cadastrado · ${esc(c.cidade)}</span></button>`).join("");
      const dica='<div class="msg">Não achou? O TomTom não tem toda empresa cadastrada: busque pelo endereço ou CEP da nota.</div>';
      if(!tomtom.configurado()){ box.innerHTML=htmlLocais+`<div class="msg err">${esc(mapErrMsg({code:"sem-chave"}))}</div>`; return; }
      box.innerHTML=htmlLocais+'<div class="msg">Buscando no TomTom…</div>';
      try{
        if(q.length<4){ box.innerHTML=htmlLocais||'<div class="msg">Digite pelo menos 4 letras para buscar no TomTom.</div>'; return; }
        const cb=cidadeNaBusca(q);
        const entrada={query:q,countries:["BR"],language:"pt-BR",limit:8,typeahead:true,maxFuzzyLevel:2};
        if(cb&&cb.resto.length>=3){ entrada.query=cb.resto; entrada.position=[cb.cid.lo,cb.cid.la]; entrada.radius=60000; }
        const p=await mapa.chamar("tomtom-fuzzy-search",entrada);
        if(meu!==seq) return;
        itens=(Array.isArray(p.features)?p.features:[]).map(mapa.lerLugar).filter(Boolean);
        if(cb){ const alvo=chave(cb.cid.nome); itens.sort((a,b)=>(chave(b.cidade)===alvo)-(chave(a.cidade)===alvo)); }
        itens=itens.slice(0,6);
        const htmlTT=itens.map((x,i)=>`<button type="button" data-i="${i}"><b>${esc(x.nome)}</b><span>${esc(x.poi?x.endereco:"")}${x.poi?" · ":""}${esc(x.cidade||"cidade não identificada")}</span></button>`).join("");
        const gm=`<div class="msg"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener">Procurar “${esc(q)}” no Google Maps ↗</a> e colar aqui o endereço ou CEP que aparecer lá.</div>`;
        box.innerHTML=htmlLocais+(htmlTT||'<div class="msg">Nada encontrado no TomTom.</div>')+dica+gm;
      }catch(e){ if(meu===seq) box.innerHTML=htmlLocais+`<div class="msg err">${esc(mapErrMsg(e))}</div>`+dica; }
    };
    inp.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(buscar,700);});
    inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){e.preventDefault();clearTimeout(t);buscar();} if(e.key==="Escape"){box.innerHTML="";} });
    box.addEventListener("click",e=>{ const bc=e.target.closest("button[data-cd]"); if(bc){ const c=locais[+bc.dataset.cd]; if(c){ box.innerHTML=""; inp.value=""; aoEscolherCd(c);} return; }
      const b=e.target.closest("button[data-i]"); if(!b) return; const x=itens[+b.dataset.i]; if(!x) return; box.innerHTML=""; inp.value=""; aoEscolher(x); });
  },
  seqRota:0,
  /* soMapa=true: rota cadastrada manda no km; o TomTom só desenha o caminho */
  async rota(o,d,soMapa,manterZoom){
    const meu=++mapa.seqRota;
    const ptO={la:o.la??(o.cid&&o.cid.la),lo:o.lo??(o.cid&&o.cid.lo)}, ptD={la:d.la??(d.cid&&d.cid.la),lo:d.lo??(d.cid&&d.cid.lo)};
    if(![ptO.la,ptO.lo,ptD.la,ptD.lo].every(Number.isFinite)){ mapa.esconder(); return; }
    const cam=caminhoAtual(o,d), via=viaAtual(o,d);
    const ajustado=!!S.via, nomeCam=ajustado?"Caminho ajustado no mapa":CAMINHOS[cam].nome;
    const viaTxt=via.length?" via "+via.map(c=>c.nome).join(" → "):"";
    if(!soMapa) $("kmHint").textContent="Calculando a rota no TomTom…";
    $("mapaVia").textContent="Calculando o caminho…"; $("mapaBox").hidden=false;
    try{
      /* pontos fixos (postos, rodovias): raio de 500 m; pontos ajustados à mão: raio de 2 km, para não fazer laço */
      const locs=[[ptO.lo,ptO.la],...via.map(c=>[c.lo,c.la,c.ajustado?2000:500]),[ptD.lo,ptD.la]];
      /* com caminho fixado, a distância é medida como no QualP/Google (o TomTom de caminhão faz desvios de cidade que o nosso caminhão não faz) */
      const p=await mapa.chamar("tomtom-routing",{locations:locs,modo:via.length?"car":"truck"});
      if(meu!==mapa.seqRota) return;
      const f=Array.isArray(p.features)?p.features[0]:null,sm=f&&f.properties&&f.properties.summary;
      const m=sm&&Number(sm.lengthInMeters); if(!(m>0)) throw {code:"rota"};
      const km=Math.round(m/1000),h=via.length?km/60:Number(sm.travelTimeInSeconds)/3600;
      const resumo=`${nomeCam}${viaTxt}: ${NUM.format(km)} km${h>0?", cerca de "+NUM.format(Math.round(h))+" h rodando":""} (${via.length?"TomTom pelo caminho fixado; tempo a 60 km/h":"TomTom, caminhão 5 eixos"}).`;
      $("mapaVia").textContent=resumo;
      if(!soMapa&&$("km").dataset.manual!=="1"){
        $("km").value=NUM.format(km);
        $("kmHint").textContent=(via.length?"Pelo caminho fixado (TomTom)":"Pela rota de caminhão do TomTom")+viaTxt+`: ${NUM.format(km)} km.`;
        fe.calcular();
      }
      const pts=(f.geometry&&f.geometry.pontos)||[];
      try{ await pracasPronto; fe.pedagioRota(pts,o,d,false); }catch(e){ console.warn("pedagio",e); }
      await mapa.desenhar(pts,ptO,ptD,via,o.nome,d.nome,manterZoom);
    }catch(e){
      if(meu!==mapa.seqRota) return;
      if(!soMapa) $("kmHint").textContent="Km estimado pela distância entre as cidades. "+mapErrMsg(e);
      $("mapaVia").textContent="Não deu para traçar o caminho: "+mapErrMsg(e);
      if(!manterZoom&&mapa.lf){ mapa.lf.remove(); mapa.lf=null; }
    }
  },
  /* ajuste do caminho no mapa (igual ao QualP): arrastar, clicar para incluir, clicar no ponto para tirar */
  ajustar(novaVia){
    const o=ponto("o"),d=ponto("d"); if(!o||!d) return;
    S.viaHist.push(S.via?S.via.map(p=>({...p})):null); if(S.viaHist.length>30) S.viaHist.shift();
    S.via=novaVia.slice(0,25);
    $("km").dataset.manual=""; $("pedHint").textContent="Caminho mudou: confira o pedágio no QualP.";
    mapa.botoes(); mapa.rota(o,d,false,true);
  },
  incluir(la,lo){
    const o=ponto("o"),d=ponto("d"); if(!o||!d) return;
    const via=viaAtual(o,d).map(p=>({...p}));
    const A={la:o.la??o.cid.la,lo:o.lo??o.cid.lo},B={la:d.la??d.cid.la,lo:d.lo??d.cid.lo};
    const pts=[A,...via,B],dist=(p,q)=>Math.hypot(p.la-q.la,(p.lo-q.lo)*Math.cos(p.la*Math.PI/180));
    let melhor=0,custo=Infinity;
    for(let i=0;i<pts.length-1;i++){ const c=dist(pts[i],{la,lo})+dist({la,lo},pts[i+1])-dist(pts[i],pts[i+1]); if(c<custo){custo=c;melhor=i;} }
    via.splice(melhor,0,{nome:"Ponto ajustado",la:+la.toFixed(5),lo:+lo.toFixed(5),ajustado:true});
    mapa.ajustar(via);
  },
  botoes(){ $("mapaDesfazer").disabled=!S.viaHist.length; $("mapaPadrao").disabled=!S.via; },
  esconder(){ mapa.seqRota++; $("mapaBox").hidden=true; S.pedRota=null; S.pedCalc=null; $("pedLista").innerHTML=""; },
  /* Leaflet (biblioteca de mapa) carregada só quando precisa */
  carregarLeaflet(){
    if(window.L) return Promise.resolve(window.L);
    if(mapa._lp) return mapa._lp;
    mapa._lp=new Promise((ok,falha)=>{
      const css=document.createElement("link"); css.rel="stylesheet"; css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
      const js=document.createElement("script"); js.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      js.onload=()=>window.L?ok(window.L):falha(new Error("Leaflet"));
      js.onerror=()=>{mapa._lp=null;falha(new Error("Leaflet"));};
      document.head.appendChild(js);
    });
    return mapa._lp;
  },
  async desenhar(pontos,ptO,ptD,via,nomeO,nomeD,manterZoom){
    let L;
    try{ L=await mapa.carregarLeaflet(); }catch(_){ $("mapaVia").textContent+=" (Mapa não carregou: sem conexão com o servidor do mapa.)"; return; }
    if(!manterZoom&&mapa.lf){ mapa.lf.remove(); mapa.lf=null; }
    let lf=mapa.lf;
    if(!lf){
      lf=L.map($("mapaRota"),{scrollWheelZoom:true,attributionControl:true,doubleClickZoom:false}); mapa.lf=lf;
      L.tileLayer(tomtom.urlMapa(),{maxZoom:18,attribution:"© TomTom"}).addTo(lf);
      mapa.camada=L.layerGroup().addTo(lf);
    }
    mapa.camada.clearLayers();
    const linha=pontos.length>1?pontos:[[ptO.la,ptO.lo],[ptD.la,ptD.lo]];
    const pl=L.polyline(linha,{color:"#1f3a8a",weight:6,opacity:.85}).addTo(mapa.camada);
    pl.bindTooltip("Clique na linha para criar um ponto e arraste-o até a estrada certa",{sticky:true});
    pl.on("click",e=>{ L.DomEvent.stopPropagation(e); mapa.incluir(e.latlng.lat,e.latlng.lng); });
    const bola=(lat,lon,cor,txt)=>L.circleMarker([lat,lon],{radius:8,color:"#fff",weight:2,fillColor:cor,fillOpacity:1}).addTo(mapa.camada).bindTooltip(esc(txt));
    bola(ptO.la,ptO.lo,"#16a34a","Coleta: "+nomeO);
    bola(ptD.la,ptD.lo,"#dc2626","Entrega: "+nomeD);
    via.forEach((c,i)=>{
      const ic=L.divIcon({className:"pto-via",html:`<span>${i+1}</span>`,iconSize:[24,24],iconAnchor:[12,12]});
      const mk=L.marker([c.la,c.lo],{icon:ic,draggable:true,autoPan:true}).addTo(mapa.camada);
      mk.bindTooltip(esc(c.nome)+"<br><small>Arraste para mudar · clique para tirar</small>");
      mk.on("dragend",()=>{ const p=mk.getLatLng(); const nv=via.map(x=>({...x})); nv[i]={nome:c.ajustado?c.nome:c.nome+" (movido)",la:+p.lat.toFixed(5),lo:+p.lng.toFixed(5),ajustado:true}; mapa.ajustar(nv); });
      mk.on("click",ev=>{ L.DomEvent.stopPropagation(ev); const nv=via.map(x=>({...x})); nv.splice(i,1); mapa.ajustar(nv); });
    });
    for(const x of (S.pedCalc&&S.pedCalc.itens)||[]){
      if(!Number.isFinite(x.la)) continue;
      L.circleMarker([x.la,x.lo],{radius:5,color:"#fff",weight:1.5,fillColor:x.valor==null?"#dc2626":"#7c3aed",fillOpacity:1,interactive:true}).addTo(mapa.camada)
        .bindTooltip(esc(x.p)+" — "+(x.valor!=null?BRL.format(x.valor):"sem valor"));
    }
    if(!manterZoom) lf.fitBounds(pl.getBounds(),{padding:[20,20]});
    mapa.botoes();
    setTimeout(()=>lf.invalidateSize(),50);
  }
};
for(const lado of ["o","d"]){
  mapa.busca($(lado+"Busca"),$(lado+"Sug"),x=>{
    S.pt[lado]={la:x.la,lo:x.lo,nome:x.nome};
    $(lado+"End").value=x.poi?x.nome+" — "+x.endereco:x.endereco; $(lado+"Cid").value=x.cidade;
    if(!cidade(x.cidade)) toast("Confira a cidade: escolha da lista Cidade/UF.");
    fe.preencherRota(true);
  },c=>{ $(lado+"Sel").value=c.id; $(lado+"Outro").hidden=true; S.pt[lado]=null; fe.preencherRota(true); toast("Usando o CD cadastrado: "+c.nome); });
}
mapa.busca($("cdBusca"),$("cdSug"),x=>{
  S.cds.push({id:uid(),nome:x.nome,endereco:x.endereco,cidade:x.cidade,la:x.la,lo:x.lo}); fe.cds();
  toast("CD adicionado na lista. Toque em Salvar endereços para gravar.");
});
$("kmRota").addEventListener("click",()=>{const o=ponto("o"),d=ponto("d");if(o&&d&&(o.la!=null||o.cid)&&(d.la!=null||d.cid)){$("km").dataset.manual="";mapa.rota(o,d,false);}else toast("Escolha coleta e entrega primeiro.");});
$("pedLista").addEventListener("keydown",e=>{ if(e.key==="Enter"&&e.target.classList.contains("pcarro")){ e.preventDefault(); e.target.blur(); } });
$("pedLista").addEventListener("change",async e=>{
  const inp=e.target; if(!inp.classList.contains("pcarro")) return;
  const id=inp.dataset.id, txt=inp.value.trim();
  if(txt===""){ return; }
  const v=lerNum(txt);
  if(!(v>=0&&v<200)){ inp.classList.add("bad"); toast("Tarifa inválida: use o valor de carro, ex.: 12,30"); return; }
  inp.classList.remove("bad"); inp.disabled=true;
  try{
    await api.salvarDoc("pedagios/"+id,{carro:+v.toFixed(2),mult:5,obs:"Informado na cotação: "+tOk(inp.dataset.nome,80),por:(S.user&&S.user.email)||"",em:new Date().toISOString()});
    S.ped.set(id,{carro:+v.toFixed(2),mult:5});
    $("ped").dataset.manual="";
    if(S.pedRota) fe.pedagioRota(S.pedRota.pontos,S.pedRota.o,S.pedRota.d,false);
    toast("Tarifa salva: vale para as próximas cotações.");
  }catch(err){ toast(dbErrMsg(err)); inp.disabled=false; }
});
$("mapaDesfazer").addEventListener("click",()=>{
  const o=ponto("o"),d=ponto("d"); if(!o||!d||!S.viaHist.length) return;
  S.via=S.viaHist.pop(); $("km").dataset.manual=""; mapa.botoes(); mapa.rota(o,d,false,true);
});
$("mapaPadrao").addEventListener("click",()=>{
  const o=ponto("o"),d=ponto("d"); if(!o||!d) return;
  S.viaHist.push(S.via); S.via=null; $("km").dataset.manual=""; mapa.botoes(); mapa.rota(o,d,false,false);
});
$("caminho").addEventListener("change",()=>{
  const o=ponto("o"),d=ponto("d"); if(!o||!d||!o.cid||!d.cid){fe.calcular();return;}
  S.via=null; S.viaHist=[];
  $("km").dataset.manual=""; $("ped").dataset.manual="";
  const sg=sugerirPedagio(o.cid,d.cid,caminhoAtual(o,d));
  if(sg){ $("ped").value=DIN.format(sg.valor); $("pedHint").textContent=sg.txt; } else { $("ped").value=""; $("pedHint").textContent="Caminho fora da tabela de pedágio: confira no QualP e informe o valor."; }
  if(tomtom.configurado()) mapa.rota(o,d,false); else fe.calcular();
});

/* ---------- QualP: o site não aceita origem/destino pelo link, então copiamos e abrimos ---------- */
$("qualp").addEventListener("click",async()=>{
  const o=ponto("o"),d=ponto("d"); if(!o||!d){toast("Escolha coleta e entrega primeiro.");return;}
  const oc=o.cid?o.cid.nome.replace("/",", "):o.cidadeTxt, dc=d.cid?d.cid.nome.replace("/",", "):d.cidadeTxt;
  const txt=`Origem: ${[o.endereco,oc].filter(Boolean).join(" — ")}\nDestino: ${[d.endereco,dc].filter(Boolean).join(" — ")}\nVeículo: caminhão 5 eixos`;
  let copiou=false; try{ await navigator.clipboard.writeText(oc+" → "+dc); copiou=true; }catch(_){}
  $("qualpInfo").textContent=`No QualP: escolha caminhão, 5 eixos, origem "${oc}" e destino "${dc}", toque em Calcular. Depois traga o km e o pedágio da rota escolhida para os campos acima.`;
  $("qualpInfo").hidden=false;
  toast(copiou?"Cidades copiadas. Abrindo o QualP…":"Abrindo o QualP…");
});
/* ---------- eventos: Cotação ---------- */
for(const lado of ["o","d"]){
  $(lado+"Sel").addEventListener("change",()=>{$(lado+"Outro").hidden=$(lado+"Sel").value!=="__outro";fe.preencherRota(true);});
  $(lado+"Cid").addEventListener("change",()=>{S.pt[lado]=null;fe.preencherRota(true);});
  $(lado+"End").addEventListener("input",()=>{S.pt[lado]=null;fe.calcular();});
}
$("km").addEventListener("input",()=>{$("km").dataset.manual="1";$("kmHint").textContent="Digitado à mão.";fe.calcular();});
$("ped").addEventListener("input",()=>{$("ped").dataset.manual="1";$("pedHint").textContent="Digitado à mão.";fe.calcular();});
["nf","ofer","ret"].forEach(id=>$(id).addEventListener("input",fe.calcular));
$("fCot").addEventListener("submit",e=>e.preventDefault());
$("bCopy").addEventListener("click",async()=>{
  const c=S.last; if(!c){toast("Complete a cotação antes de copiar.");return;}
  const t=`*Cotação Transccema*\nColeta: ${c.coleta} — ${c.coletaCidade}\nEntrega: ${c.entrega} — ${c.entregaCidade}\nDistância: ${NUM.format(c.km)} km\nCarreta 5 eixos · carga geral\nPiso ANTT: ${BRL.format(c.piso)}\nPedágio: ${BRL.format(c.pedagio)}\nAd valorem: ${BRL.format(c.adValorem)}\n*Frete: ${BRL.format(c.oferecido>0?c.oferecido:c.freteMinimo)}*`;
  try{await navigator.clipboard.writeText(t);toast("Texto copiado. É só colar no WhatsApp.");}
  catch(e){toast("O navegador bloqueou a cópia. Selecione o resultado e copie à mão.");}
});
$("bSave").addEventListener("click",async e=>{
  const c=S.last; if(!c){toast("Complete a cotação antes de salvar.");return;}
  const viaSalvar=S.via?S.via.map(p=>({...p})):null;
  const b=e.currentTarget; b.disabled=true;
  try{
    await api.salvarDoc("cotacoes/"+uid(),{...c,criadoEm:new Date().toISOString()});
    let msg="Cotação salva no histórico.";
    if($("guardaRota").checked&&cidade(c.coletaCidade)&&cidade(c.entregaCidade)){
      const ex=acharRota(c.coletaCidade,c.entregaCidade);
      const nova={id:ex?ex.id:uid(),origem:c.coletaCidade,destino:c.entregaCidade,km:c.km,pedagio:c.pedagio,obs:ex?ex.obs:"Salva pela cotação",via:viaSalvar||(ex&&ex.via)||null};
      if(ex&&viaSalvar&&chave(ex.origem)!==chave(c.coletaCidade)){ nova.origem=c.coletaCidade; nova.destino=c.entregaCidade; }
      const mudouVia=JSON.stringify((ex&&ex.via)||null)!==JSON.stringify(nova.via);
      if(!ex||ex.km!==nova.km||ex.pedagio!==nova.pedagio||mudouVia){
        const idx=ex?S.rotas.indexOf(ex):S.rotas.length;
        const {id,...resto}=nova; await api.salvarDoc("rotas/"+id,{...resto,ordem:idx});
        if(ex) Object.assign(ex,nova); else S.rotas.push(nova);
        msg+=ex?" Rota atualizada"+(mudouVia?" com o caminho do mapa.":"."):" Rota guardada para as próximas"+(nova.via?" com o caminho do mapa.":".");
      }
    }
    toast(msg);
  }catch(err){toast(dbErrMsg(err));}
  finally{b.disabled=false;}
});

/* ---------- planilha (.xlsx) ---------- */
async function baixarPlanilha(){
  if(typeof XLSX==="undefined"){toast("A biblioteca da planilha ainda está carregando. Tente em alguns segundos.");return;}
  try{
    const wb=XLSX.utils.book_new(),add=(rows,nome)=>XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.length?rows:[{}]),nome);
    const hist=S.hist.length?S.hist:(S.last?[S.last]:[]);
    add(hist.map(h=>({"Data":h.criadoEm?new Date(h.criadoEm).toLocaleString("pt-BR"):"","Coleta":h.coleta||"","Endereço coleta":h.coletaEndereco||"","Cidade coleta":h.coletaCidade||"","Entrega":h.entrega||h.destino||"","Endereço entrega":h.entregaEndereco||"","Cidade entrega":h.entregaCidade||"","Km":h.km,"Retorno vazio":h.retornoVazio?"Sim":"Não","Piso ANTT":h.piso,"Pedágio":h.pedagio,"Com PIS/COFINS":h.comImpostos,"Valor NF":h.valorNF,"Ad valorem":h.adValorem,"Frete mínimo":h.freteMinimo,"Oferecido":h.oferecido,"Situação":h.situacao})),"Histórico");
    add(S.cds.map(c=>({"Nome":c.nome,"Endereço":c.endereco,"Cidade/UF":c.cidade,"Latitude":c.la??"","Longitude":c.lo??""})),"Endereços");
    add(S.rotas.map(r=>({"Origem":r.origem,"Destino":r.destino,"Km":r.km,"Pedágio 5 eixos":r.pedagio,"Observação":r.obs})),"Rotas");
    add(S.tab.map(t=>{const pi=piso(t.km,false).total;return{"Rota":t.rota,"Km":t.km,"Frete da tabela":t.frete,"Pedágio":t.pedagio,"Piso ANTT":+pi.toFixed(2),"Mínimo Transccema":+((pi+t.pedagio)/S.par.divisor).toFixed(2),"Folga s/ piso":pi?+((t.frete-pi)/pi).toFixed(4):""}}),"Conferência");
    add(PRACAS.map(p=>{const t=tarifaDe(p.id);return{"Concessionária":p.c,"Praça":p.p,"Rodovia":p.r,"UF":p.uf,"Km":p.km??"","Sentido":p.s,"Tarifa carro":t?t.carro:"","5 eixos":t?+(t.carro*t.mult).toFixed(2):"","Observação":t?(t.obs||""):"sem valor","Latitude":p.la,"Longitude":p.lo,"Fonte":p.fonte}}),"Pedágios");
    add([{"CCD R$/km":S.par.ccd,"CC R$":S.par.cc,"Fator retorno":S.par.fatorRetorno,"Divisor PIS/COFINS":S.par.divisor,"Ad valorem %":S.par.adValorem*100,"Vigência":S.par.vigencia}],"Parâmetros");
    const buf=XLSX.write(wb,{bookType:"xlsx",type:"array"});
    const url=URL.createObjectURL(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
    const a=document.createElement("a"); a.href=url; a.download=`frete-minimo-transccema-${new Date().toISOString().slice(0,10)}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000);
    toast("Planilha baixada.");
  }catch(e){const c=e&&e.code;toast("Não deu para gerar a planilha. Tente de novo.");}
}
$("bXlsx").addEventListener("click",baixarPlanilha);$("hXlsx").addEventListener("click",baixarPlanilha);

/* ---------- tabelas editáveis ---------- */
const removidos={tabelaFrete:[],rotas:[],cds:[]};
function ligarTabela(tabId,lista,nums,render,colecao){
  const tb=$(tabId).tBodies[0];
  tb.addEventListener("change",e=>{
    const inp=e.target.closest("input[data-k]"); if(!inp) return;
    const arr=lista(),i=+inp.closest("tr").dataset.i,k=inp.dataset.k; if(!arr[i]) return;
    if(nums.includes(k)){const n=lerNum(inp.value);if(!(n>=0)){inp.classList.add("bad");toast("Número inválido nessa célula.");return;}inp.classList.remove("bad");arr[i][k]=n;}
    else{ let v=inp.value.trim().slice(0,200); if(list(inp)){const c=cidade(v); if(c) v=c.nome; inp.classList.toggle("bad",!!v&&!c);} arr[i][k]=v; }
    render();
  });
  tb.addEventListener("click",e=>{const b=e.target.closest("[data-del]");if(!b)return;const arr=lista();const [x]=arr.splice(+b.dataset.del,1);if(x)removidos[colecao].push(x.id);render();});
}
const list=inp=>inp.getAttribute("list")==="cidades";
ligarTabela("cTab",()=>S.tab,["km","frete","pedagio"],fe.conferencia,"tabelaFrete");
ligarTabela("rtTab",()=>S.rotas,["km","pedagio"],()=>{fe.rotas();fe.preencherRota(false);},"rotas");
ligarTabela("cdTab",()=>S.cds,[],fe.cds,"cds");
$("cAdd").addEventListener("click",()=>{S.tab.push({id:uid(),rota:"Nova rota",km:0,frete:0,pedagio:0});fe.conferencia();});
$("rtAdd").addEventListener("click",()=>{S.rotas.push({id:uid(),origem:"",destino:"",km:0,pedagio:0,obs:""});fe.rotas();});
$("cdAdd").addEventListener("click",()=>{S.cds.push({id:uid(),nome:"Novo CD",endereco:"",cidade:"",la:null,lo:null});fe.cds();});
async function salvarColecao(btn,colecao,lista,validar){
  const erro=validar(lista); if(erro){toast(erro);return;}
  btn.disabled=true;
  try{await api.salvarLista(colecao,lista.map(x=>({...x})),removidos[colecao].splice(0));toast("Salvo.");}
  catch(e){toast(dbErrMsg(e));}
  finally{btn.disabled=false;}
}
$("cSaveBtn").addEventListener("click",e=>salvarColecao(e.currentTarget,"tabelaFrete",S.tab,l=>l.some(r=>!r.rota.trim())?"Toda rota precisa de nome.":null));
$("rtSave").addEventListener("click",e=>salvarColecao(e.currentTarget,"rotas",S.rotas,l=>l.some(r=>!cidade(r.origem)||!cidade(r.destino))?"Origem e destino precisam ser cidades da lista (Cidade/UF).":l.some(r=>!(r.km>0))?"Toda rota precisa de km maior que zero.":null));
$("cdSave").addEventListener("click",e=>salvarColecao(e.currentTarget,"cds",S.cds,l=>!l.length?"Cadastre pelo menos um endereço.":l.some(c=>!c.nome.trim())?"Todo endereço precisa de nome.":l.some(c=>!cidade(c.cidade))?"Escolha a cidade da lista (Cidade/UF) em todos os endereços.":null));

/* ---------- parâmetros ---------- */
$("fPar").addEventListener("submit",async e=>{
  e.preventDefault();
  const p={ccd:lerNum($("pCcd").value),cc:lerNum($("pCc").value),fatorRetorno:lerNum($("pRet").value),divisor:lerNum($("pDiv").value),adValorem:lerNum($("pAdv").value)/100,vigencia:$("pVig").value.trim().slice(0,120)};
  const er=[];
  if(!(p.ccd>0&&p.ccd<50)) er.push("CCD fora da faixa esperada.");
  if(!(p.cc>=0&&p.cc<10000)) er.push("CC inválido.");
  if(!(p.fatorRetorno>=0&&p.fatorRetorno<=1)) er.push("Fator de retorno entre 0 e 1.");
  if(!(p.divisor>0&&p.divisor<=1)) er.push("Divisor entre 0 e 1 (ex.: 0,9075).");
  if(!(p.adValorem>=0&&p.adValorem<0.1)) er.push("Ad valorem deve ser um percentual pequeno (ex.: 0,15).");
  $("pErr").textContent=er.join(" "); if(er.length) return;
  const b=$("pSave"); b.disabled=true;
  try{await api.salvarDoc("config/parametros",p);S.par=p;fe.chips();fe.calcular();fe.conferencia();toast("Parâmetros salvos.");}
  catch(err){$("pErr").textContent=dbErrMsg(err);}
  finally{b.disabled=false;}
});

/* ---------- abas ---------- */
const views=["cotacao","enderecos","conferencia","historico","parametros"];
function abrir(v){if(!views.includes(v))v="cotacao";document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.v===v)));views.forEach(x=>$("v-"+x).classList.toggle("on",x===v));}
document.querySelector(".tabs").addEventListener("click",e=>{const b=e.target.closest("button[data-v]");if(!b)return;abrir(b.dataset.v);try{history.replaceState(null,"","#"+b.dataset.v);}catch(_){}});
window.addEventListener("hashchange",()=>abrir(location.hash.slice(1)));
window.addEventListener("error",ev=>setStatus("Erro inesperado na página: "+(ev.message||"desconhecido")+". Recarregue.",true));

/* ---------- login ---------- */
$("fLogin").addEventListener("submit",async e=>{
  e.preventDefault(); const b=$("bEntrar"); b.disabled=true; $("lErr").textContent="";
  try{ await be.entrar($("lEmail").value,$("lSenha").value); $("lSenha").value=""; }
  catch(err){ $("lErr").textContent=be.mensagemErro(err); }
  finally{ b.disabled=false; }
});
$("bEsqueci").addEventListener("click",async()=>{
  try{ await be.esqueciSenha($("lEmail").value); $("lErr").textContent="Enviamos um e-mail para trocar a senha."; }
  catch(err){ $("lErr").textContent=be.mensagemErro(err); }
});
$("bSair").addEventListener("click",async()=>{ try{ await be.sair(); }catch(err){ toast(be.mensagemErro(err)); } });
$("bSeed").addEventListener("click",async e=>{
  const b=e.currentTarget; b.disabled=true;
  try{ await be.carregarPadrao(PADRAO); b.hidden=true; toast("Dados iniciais carregados no banco."); }
  catch(err){ toast(be.mensagemErro(err)); }
  finally{ b.disabled=false; }
});

munPronto.then(()=>fe.preencherRota(true));
fe.chips(); fe.parametros(); fe.rotas(); fe.cds(); fe.conferencia(); fe.historico(); abrir(location.hash.slice(1)||"cotacao");
api.iniciar().catch(e=>setStatus(dbErrMsg(e),true));
}
