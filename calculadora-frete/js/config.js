/* =====================================================================
   CONFIGURAÇÃO — preencha uma vez (veja o README.md, passos 1 a 4)
   ===================================================================== */

/* 1) Firebase: Console do Firebase → Configurações do projeto → Seus apps → Web → "Configuração do SDK".
      Esses valores NÃO são senha: a segurança vem das regras (firestore.rules) e do login. */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBv-XDcRRiFuWMgqKtroNbnwlr-Q_kwSmA",
  authDomain: "transccema-frete.firebaseapp.com",
  projectId: "transccema-frete",
  storageBucket: "transccema-frete.firebasestorage.app",
  messagingSenderId: "210348615840",
  appId: "1:210348615840:web:475e52be9d75a15c8301c5"
};

/* 2) TomTom: developer.tomtom.com → Dashboard → Keys.
      No painel do TomTom, restrinja a chave ao domínio feebordi.github.io. */
export const TOMTOM_KEY = "dgAazZlncIW8g8arZ9wZyVOCfki3wPRY";

/* 3) Caminhão usado no cálculo de rota do TomTom (rota de caminhão, não de carro). */
export const VEICULO = { eixos: 5, pesoKg: 45000, alturaM: 4.4, larguraM: 2.6, comprimentoM: 18.6 };
