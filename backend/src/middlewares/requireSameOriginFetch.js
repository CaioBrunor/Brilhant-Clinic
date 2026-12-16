import { AppError } from "../utils/errors.js";

// Para `GET` do painel que TEM EFEITO (gerar os meses dos gastos fixos, gravar a leitura de uma
// ficha de anamnese): recusa `Sec-Fetch-Site` diferente de `same-origin` (inclusive `same-site`,
// por exemplo uma pagina do site em outro subdominio). Sem o cabecalho (navegador antigo, teste), a
// requisicao passa: o cookie SameSite=Strict ainda barra outros sites e nenhuma origem le a resposta
// (nao ha CORS). Docs: painel-administrativo.md, 17.3 e 17.5.
export function requireSameOriginFetch(req, res, next) {
  const fetchSite = req.get("Sec-Fetch-Site");
  if (fetchSite !== undefined && fetchSite !== "same-origin") {
    return next(new AppError(403, "FORBIDDEN_ORIGIN", "Origem da requisição não permitida."));
  }
  next();
}
