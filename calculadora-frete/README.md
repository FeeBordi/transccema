# Calculadora de Frete Mínimo — Transccema

Piso ANTT (Tabela A, carga geral, 5 eixos) + pedágio, com PIS/COFINS e ad valorem, cotando de CD para CD.

- **Frontend:** `index.html` + `js/app.js`
- **Backend:** `js/backend.js` (Firebase: login e banco Firestore) e `js/tomtom.js` (busca de endereço e rota de caminhão)
- **Configuração:** `js/config.js` (chaves do Firebase e do TomTom)
- **Regras do banco:** `firestore.rules`
- **Cidades do Brasil:** `data/municipios.json` (para estimar km quando não há rota)

Endereço depois de publicado: `https://feebordi.github.io/transccema/calculadora-frete/`

---

## Passo 1 — Criar o Firebase (uns 10 minutos, grátis)

1. Acesse **console.firebase.google.com** com a conta Google da empresa e clique em **Criar projeto**. Nome: `transccema-frete`. Pode desligar o Google Analytics.
2. No menu da esquerda: **Criação → Firestore Database → Criar banco de dados**. Local: **southamerica-east1 (São Paulo)**. Modo: **produção**.
3. Na aba **Regras** do Firestore, apague tudo, cole o conteúdo do arquivo `firestore.rules` e clique em **Publicar**.
4. Menu **Criação → Authentication → Vamos começar → E-mail/senha → Ativar → Salvar**.
5. Ainda em Authentication, aba **Usuários → Adicionar usuário**: crie um e-mail e senha para cada pessoa que vai usar a calculadora.
6. Em **Authentication → Configurações → Domínios autorizados**, clique em **Adicionar domínio** e coloque `feebordi.github.io`.
7. Clique na engrenagem (**Configurações do projeto**) → **Seus apps** → ícone **</>** (Web). Nome: `calculadora`. Não marque Hosting. Ele mostra um bloco `firebaseConfig = { ... }`: copie os valores.

## Passo 2 — Criar a chave do TomTom (grátis, sem cartão)

1. Acesse **developer.tomtom.com** e crie a conta.
2. No **Dashboard → Keys**, copie a chave que já vem criada (ou crie uma).
3. Em **Configurações da chave**, restrinja ao domínio `feebordi.github.io` (assim ninguém usa a chave em outro site).

## Passo 3 — Preencher `js/config.js`

Troque cada `COLE_AQUI` pelos valores do Passo 1 (bloco do Firebase) e do Passo 2 (chave do TomTom).
Os valores do Firebase **não são senha**: a proteção vem das regras e do login.

## Passo 4 — Primeiro acesso

1. Abra `https://feebordi.github.io/transccema/calculadora-frete/` e entre com o usuário criado.
2. Na primeira vez aparece o botão **Carregar dados iniciais no banco**: ele grava a base, os CDs da Bridgestone, as rotas (Dutra + Rio-Bahia, Bauducco) e a tabela de frete. Só funciona com o banco vazio, então não apaga nada.

---

## Backup em planilha

O botão **Baixar planilha** gera um Excel com as abas Histórico, Endereços, Rotas, Conferência e Parâmetros. Baixe pelo menos uma vez por semana.

## Erros comuns

| Mensagem | O que fazer |
|---|---|
| "O sistema ainda não foi configurado" | Falta preencher `js/config.js`. |
| "Sem permissão para essa operação" | As regras não foram publicadas (Passo 1.3) ou o usuário não está logado. |
| "A chave do TomTom foi recusada" | Chave errada ou o domínio não foi liberado no painel do TomTom. |
| Login não abre / "unauthorized-domain" | Falta o domínio `feebordi.github.io` em Authentication → Domínios autorizados. |
| "Cota grátis do TomTom acabou" | Volta no dia seguinte; até lá digite o km à mão. |
