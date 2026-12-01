/* =====================================================================
   BACKEND — Firebase (login + banco Firestore)
   Coleções: config/parametros · cds · rotas · tabelaFrete · cotacoes
   Expõe uma interface pequena (doc / collection / onSnapshot / set / delete)
   que o app usa sem saber que por baixo é o Firestore.
   ===================================================================== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, query, orderBy, limit, onSnapshot, setDoc, deleteDoc, getDocs, writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { FIREBASE_CONFIG } from "./config.js";

/* ---------- configuração ---------- */
export function configurado() {
  return !!FIREBASE_CONFIG && typeof FIREBASE_CONFIG.projectId === "string" &&
    FIREBASE_CONFIG.projectId.length > 0 && !FIREBASE_CONFIG.projectId.includes("COLE_AQUI");
}

let app = null, auth = null, fs = null;
function iniciarFirebase() {
  if (app) return;
  if (!configurado()) throw { code: "nao-configurado", message: "Preencha js/config.js com os dados do Firebase." };
  app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  /* cache local: a tela continua funcionando sem internet e sincroniza quando voltar */
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}

/* ---------- mensagens de erro (Firebase → português) ---------- */
export function mensagemErro(e) {
  const c = (e && e.code) || "";
  const mapa = {
    "nao-configurado": "O sistema ainda não foi configurado: preencha js/config.js (veja o README).",
    "auth/invalid-email": "E-mail inválido.",
    "auth/missing-password": "Digite a senha.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/wrong-password": "E-mail ou senha incorretos.",
    "auth/user-not-found": "Usuário não cadastrado. Peça para o administrador criar seu acesso.",
    "auth/user-disabled": "Este usuário foi desativado.",
    "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos e tente de novo.",
    "auth/network-request-failed": "Sem internet. Verifique a conexão.",
    "permission-denied": "Sem permissão para essa operação. Confira se você está logado com o usuário certo.",
    "unauthenticated": "Sua sessão expirou. Entre de novo.",
    "unavailable": "Sem conexão com o banco agora. O que você salvar fica guardado no aparelho e sobe quando a internet voltar.",
    "resource-exhausted": "Limite gratuito do Firebase atingido por hoje. Tente amanhã ou revise o plano.",
    "deadline-exceeded": "O banco demorou para responder. Tente de novo.",
    "invalid-argument": "Dado inválido para o banco. Confira os campos.",
    "failed-precondition": "O banco precisa de um ajuste (índice ou regras). Veja o README."
  };
  return mapa[c] || ("Erro no banco: " + (e && e.message ? String(e.message).slice(0, 140) : "desconhecido"));
}

/* ---------- login ---------- */
export function observarUsuario(cb) {
  iniciarFirebase();
  return onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email || "" } : null));
}
export async function entrar(email, senha) {
  iniciarFirebase();
  if (!email || !senha) throw { code: !email ? "auth/invalid-email" : "auth/missing-password" };
  await signInWithEmailAndPassword(auth, String(email).trim(), String(senha));
}
export async function sair() { iniciarFirebase(); await signOut(auth); }
export async function esqueciSenha(email) {
  iniciarFirebase();
  if (!email) throw { code: "auth/invalid-email" };
  await sendPasswordResetEmail(auth, String(email).trim());
}

/* ---------- banco: interface usada pelo app ---------- */
const metadata = m => ({ fromCache: !!(m && m.fromCache), hasPendingWrites: !!(m && m.hasPendingWrites) });

function refDoc(path) {
  const partes = String(path).split("/").filter(Boolean);
  if (partes.length % 2 !== 0) throw { code: "invalid-argument", message: "Caminho de documento inválido: " + path };
  const r = doc(fs, ...partes);
  return {
    id: partes[partes.length - 1],
    path,
    async set(data) { await setDoc(r, limpar(data)); },
    async delete() { await deleteDoc(r); },
    onSnapshot(next, erro) {
      return onSnapshot(r, { includeMetadataChanges: true },
        s => next({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: metadata(s.metadata) }),
        e => erro && erro(e));
    }
  };
}

function refColecao(path, restricoes = []) {
  const partes = String(path).split("/").filter(Boolean);
  if (partes.length % 2 !== 1) throw { code: "invalid-argument", message: "Caminho de coleção inválido: " + path };
  const base = collection(fs, ...partes);
  const q = () => (restricoes.length ? query(base, ...restricoes) : base);
  return {
    path,
    doc: id => refDoc(path + "/" + id),
    orderBy: (campo, dir) => refColecao(path, [...restricoes, orderBy(campo, dir === "desc" ? "desc" : "asc")]),
    limit: n => refColecao(path, [...restricoes, limit(n)]),
    async get() {
      const s = await getDocs(q());
      return { empty: s.empty, size: s.size, docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })) };
    },
    onSnapshot(next, erro) {
      return onSnapshot(q(), { includeMetadataChanges: true },
        s => next({
          empty: s.empty, size: s.size, metadata: metadata(s.metadata),
          docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() }))
        }),
        e => erro && erro(e));
    }
  };
}

/* o Firestore recusa "undefined": troca por null */
function limpar(o) {
  if (o === undefined) return null;
  if (Array.isArray(o)) return o.map(limpar);
  if (o && typeof o === "object") { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = limpar(v); return r; }
  return o;
}

export function banco() {
  iniciarFirebase();
  return { doc: refDoc, collection: p => refColecao(p) };
}

/* ---------- carga inicial (só se o banco estiver vazio) ---------- */
export async function bancoVazio() {
  iniciarFirebase();
  const nomes = ["cds", "rotas", "tabelaFrete"];
  for (const n of nomes) { const s = await getDocs(query(collection(fs, n), limit(1))); if (!s.empty) return false; }
  return true;
}
export async function carregarPadrao(PADRAO) {
  iniciarFirebase();
  if (!(await bancoVazio())) throw { code: "failed-precondition", message: "O banco já tem dados; a carga inicial não foi feita para não apagar nada." };
  const lote = writeBatch(fs);
  lote.set(doc(fs, "config", "parametros"), limpar(PADRAO.parametros));
  for (const [nome, lista] of [["cds", PADRAO.cds], ["rotas", PADRAO.rotas], ["tabelaFrete", PADRAO.tabelaFrete]]) {
    lista.forEach((x, i) => { const { id, ...resto } = x; lote.set(doc(fs, nome, id), limpar({ ...resto, ordem: i })); });
  }
  await lote.commit();
}
