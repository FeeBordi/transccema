/* =====================================================================
   CONFIGURAÇÃO — preencha uma vez (veja o README.md, passos 1 a 4)
   ===================================================================== */

/* 1) Firebase: Console do Firebase → Configurações do projeto → Seus apps → Web → "Configuração do SDK".
      Esses valores NÃO são senha: a segurança vem das regras (firestore.rules) e do login. */
export const FIREBASE_CONFIG = {
  apiKey: "COLE_AQUI",
  authDomain: "COLE_AQUI.firebaseapp.com",
  projectId: "COLE_AQUI",
  storageBucket: "COLE_AQUI.appspot.com",
  messagingSenderId: "COLE_AQUI",
  appId: "COLE_AQUI"
};

/* 2) TomTom: developer.tomtom.com → Dashboard → Keys.
      No painel do TomTom, restrinja a chave ao domínio feebordi.github.io. */
export const TOMTOM_KEY = "COLE_AQUI";

/* 3) Caminhão usado no cálculo de rota do TomTom (rota de caminhão, não de carro). */
export const VEICULO = { eixos: 5, pesoKg: 45000, alturaM: 4.4, larguraM: 2.6, comprimentoM: 18.6 };
