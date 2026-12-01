// =====================================================================
// API local dos gameshows (só funciona com `npm run dev`).
//
//   GET  /api/gameshows            → lista os gameshows da pasta /gameshows
//   GET  /api/gameshows/:id        → devolve o gameshow.json daquele gameshow
//
// Pastas que começam com "_" (ex.: _modelo) não aparecem na lista.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';

const PASTA_GAMESHOWS = path.resolve(process.cwd(), 'gameshows');

// Só aceita ids simples (letras, números, - e _) para não sair da pasta.
export function idValido(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id);
}

function pastaDo(id) {
  return path.join(PASTA_GAMESHOWS, id);
}

function lerGameshow(id) {
  const arquivo = path.join(pastaDo(id), 'gameshow.json');
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
}

function responderJson(res, status, dados) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(dados));
}

function listarGameshows() {
  if (!fs.existsSync(PASTA_GAMESHOWS)) return [];
  return fs
    .readdirSync(PASTA_GAMESHOWS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .filter((d) => fs.existsSync(path.join(pastaDo(d.name), 'gameshow.json')))
    .map((d) => {
      try {
        const gs = lerGameshow(d.name);
        return { id: d.name, titulo: gs.titulo || d.name, descricao: gs.descricao || '', tema: gs.tema || {} };
      } catch (erro) {
        return { id: d.name, titulo: d.name, erro: 'JSON inválido: ' + erro.message };
      }
    });
}

// Rotas da API. Cada rota: [método, regex, função(req, res, ...partesDaUrl)]
const rotas = [
  ['GET', /^\/api\/gameshows\/?$/, (req, res) => responderJson(res, 200, listarGameshows())],

  ['GET', /^\/api\/gameshows\/([^/]+)\/?$/, (req, res, id) => {
    if (!idValido(id) || !fs.existsSync(path.join(pastaDo(id), 'gameshow.json'))) {
      return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    }
    try {
      responderJson(res, 200, lerGameshow(id));
    } catch (erro) {
      responderJson(res, 500, { erro: 'Erro ao ler gameshow.json de "' + id + '": ' + erro.message });
    }
  }],
];

export function apiGameshows() {
  return {
    name: 'api-gameshows',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = decodeURIComponent((req.url || '').split('?')[0]);
        if (!url.startsWith('/api/')) return next();
        for (const [metodo, regex, fn] of rotas) {
          const m = url.match(regex);
          if (m && req.method === metodo) {
            try {
              return await fn(req, res, ...m.slice(1));
            } catch (erro) {
              return responderJson(res, 500, { erro: erro.message });
            }
          }
        }
        responderJson(res, 404, { erro: 'Rota não encontrada: ' + req.method + ' ' + url });
      });
    },
  };
}
