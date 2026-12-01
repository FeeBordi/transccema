/* =====================================================================
   BACKEND — TomTom (busca de endereço e rota de CAMINHÃO)
   Chama a API do TomTom direto do navegador com a chave de js/config.js.
   Devolve os dados no mesmo formato que a calculadora já usava.
   ===================================================================== */
import { TOMTOM_KEY, VEICULO } from "./config.js";

export function configurado() {
  return typeof TOMTOM_KEY === "string" && TOMTOM_KEY.length > 10 && !TOMTOM_KEY.includes("COLE_AQUI");
}

async function pedir(url, tentativa = 1) {
  let r;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    r = await fetch(url, { signal: ctrl.signal });
  } catch (e) {
    clearTimeout(timer);
    if (tentativa === 1) { await new Promise(ok => setTimeout(ok, 800)); return pedir(url, 2); }
    throw { code: e && e.name === "AbortError" ? "timeout" : "rede" };
  }
  clearTimeout(timer);
  if (r.status === 403 || r.status === 401) throw { code: "chave" };
  if (r.status === 429) throw { code: "cota" };
  if (r.status === 400) { let m = ""; try { m = (await r.json()).detailedError?.message || ""; } catch (_) {} throw { code: "entrada", message: m }; }
  if (r.status >= 500) {
    if (tentativa === 1) { await new Promise(ok => setTimeout(ok, 800)); return pedir(url, 2); }
    throw { code: "servidor" };
  }
  if (!r.ok) throw { code: "servidor", message: "HTTP " + r.status };
  try { return await r.json(); } catch (_) { throw { code: "resposta" }; }
}

export function mensagemErro(e) {
  const c = e && e.code;
  if (c === "sem-chave") return "Busca no mapa desligada: falta a chave do TomTom em js/config.js.";
  if (c === "chave") return "A chave do TomTom foi recusada. Confira a chave e se o domínio está liberado no painel do TomTom.";
  if (c === "cota") return "Cota grátis do TomTom acabou por hoje. Amanhã volta, ou digite o km à mão.";
  if (c === "rede" || c === "timeout") return "Sem conexão com o TomTom agora. Tente de novo.";
  if (c === "entrada") return "O TomTom não entendeu a busca. " + (e.message || "Tente com cidade ou CEP.");
  if (c === "rota") return "O TomTom não achou rota de caminhão entre esses pontos.";
  return "Falha ao falar com o TomTom. Tente de novo.";
}

/* Busca: devolve {features:[{geometry:{coordinates:[lon,lat]},properties:{address,poi}}]} */
async function buscar(input) {
  const p = new URLSearchParams({
    key: TOMTOM_KEY, countrySet: "BR", language: "pt-BR",
    limit: String(input.limit || 8), typeahead: "true", maxFuzzyLevel: String(input.maxFuzzyLevel || 2)
  });
  if (Array.isArray(input.position)) { p.set("lon", input.position[0]); p.set("lat", input.position[1]); if (input.radius) p.set("radius", input.radius); }
  const url = `https://api.tomtom.com/search/2/search/${encodeURIComponent(String(input.query).slice(0, 200))}.json?${p}`;
  const j = await pedir(url);
  const res = Array.isArray(j.results) ? j.results : [];
  return {
    features: res.filter(r => r.position).map(r => ({
      geometry: { coordinates: [r.position.lon, r.position.lat] },
      properties: { type: r.type, address: r.address || {}, poi: r.poi ? { name: r.poi.name } : undefined }
    }))
  };
}

/* Rota de caminhão: input.locations = [[lon,lat], ...] (origem, pontos de passagem, destino).
   Devolve {features:[{properties:{summary:{lengthInMeters,travelTimeInSeconds}}, geometry:{pontos:[[lat,lon],...]}}]} */
async function rota(input) {
  if (!Array.isArray(input.locations) || input.locations.length < 2 || input.locations.length > 50) throw { code: "entrada", message: "pontos da rota inválidos" };
  /* ponto de passagem com raio vira "círculo": a rota passa por perto, sem dar volta para tocar o ponto exato */
  const ult = input.locations.length - 1;
  const pts = input.locations.map(([lon, lat, raio], i) =>
    (i > 0 && i < ult && raio > 0) ? `circle(${lat},${lon},${Math.round(raio)})` : `${lat},${lon}`).join(":");
  const p = new URLSearchParams({ key: TOMTOM_KEY, routeType: "fastest", traffic: "false" });
  if (input.modo === "car") {
    p.set("travelMode", "car");
  } else {
    p.set("travelMode", "truck"); p.set("vehicleCommercial", "true");
    p.set("vehicleNumberOfAxles", String(VEICULO.eixos)); p.set("vehicleWeight", String(VEICULO.pesoKg));
    p.set("vehicleHeight", String(VEICULO.alturaM)); p.set("vehicleWidth", String(VEICULO.larguraM));
    p.set("vehicleLength", String(VEICULO.comprimentoM));
  }
  const j = await pedir(`https://api.tomtom.com/routing/1/calculateRoute/${pts}/json?${p}`);
  const r = Array.isArray(j.routes) ? j.routes[0] : null;
  if (!r || !r.summary) throw { code: "rota" };
  const pontos = [];
  for (const leg of (Array.isArray(r.legs) ? r.legs : [])) {
    for (const q of (Array.isArray(leg.points) ? leg.points : [])) {
      if (Number.isFinite(q.latitude) && Number.isFinite(q.longitude)) pontos.push([q.latitude, q.longitude]);
    }
  }
  return { features: [{ properties: { summary: r.summary }, geometry: { pontos } }] };
}

export async function chamar(ferramenta, input) {
  if (!configurado()) throw { code: "sem-chave" };
  if (ferramenta === "tomtom-fuzzy-search") return buscar(input);
  if (ferramenta === "tomtom-routing") return rota(input);
  throw { code: "entrada", message: "ferramenta desconhecida" };
}

/* Endereço da imagem do mapa (TomTom, mesma chave). */
export function urlMapa() {
  return `https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=${encodeURIComponent(TOMTOM_KEY)}&tileSize=256&language=pt-BR`;
}
