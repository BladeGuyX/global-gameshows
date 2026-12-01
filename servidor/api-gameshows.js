// =====================================================================
// Plugin do Vite para os gameshows.
//
// 1) Lista de gameshows: gameshows/index.json
//    - no `npm run dev` ela é montada na hora, lendo a pasta /gameshows;
//    - no `npm run build` (site publicado) ela é gerada como arquivo, e a
//      pasta /gameshows inteira é copiada para dentro do site (dist/).
//
// 2) API local (só no `npm run dev`, usada pelo editor):
//   GET  /api/gameshows            → lista os gameshows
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

// Copia /gameshows para o site gerado, sem os arquivos de backup.
function copiarGameshows(destino) {
  fs.cpSync(PASTA_GAMESHOWS, destino, {
    recursive: true,
    filter: (origem) => !origem.endsWith('.backup.json'),
  });
  fs.writeFileSync(path.join(destino, 'index.json'), JSON.stringify(listarGameshows(), null, 2));
}

export function apiGameshows() {
  let pastaSaida = 'dist';
  return {
    name: 'api-gameshows',
    configResolved(config) {
      pastaSaida = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (fs.existsSync(PASTA_GAMESHOWS)) copiarGameshows(path.join(pastaSaida, 'gameshows'));
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = decodeURIComponent((req.url || '').split('?')[0]);
        if (url === '/gameshows/index.json') return responderJson(res, 200, listarGameshows());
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
