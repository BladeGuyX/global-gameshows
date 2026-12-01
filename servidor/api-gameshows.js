// =====================================================================
// Plugin do Vite para os gameshows.
//
// 1) Lista de gameshows: gameshows/index.json
//    - no `npm run dev` ela é montada na hora, lendo a pasta /gameshows;
//    - no `npm run build` (site publicado) ela é gerada como arquivo, e a
//      pasta /gameshows inteira é copiada para dentro do site (dist/).
//    Cada item traz: id, titulo, descricao, tema e a lista de mídias.
//
// 2) API local (SÓ no `npm run dev`; usada pelo editor para gravar arquivos):
//   GET    /api/ping                          → { ok: true } (o editor usa para saber se pode gravar)
//   GET    /api/gameshows                     → lista os gameshows
//   GET    /api/gameshows/:id                 → devolve o gameshow.json
//   PUT    /api/gameshows/:id                 → salva o gameshow.json (guarda backup do anterior)
//   POST   /api/gameshows                     → cria um gameshow novo  { id, dados }
//   POST   /api/gameshows/:id/media?nome=x    → envia um arquivo de mídia (corpo = o arquivo)
//   DELETE /api/gameshows/:id/media/:nome     → apaga um arquivo de mídia
//   DELETE /api/gameshows/:id                 → move a pasta para gameshows/_lixeira/ (dá para recuperar)
//   POST   /api/gameshows/:id/renomear        → muda o nome da pasta  { novoId }
//
// Pastas que começam com "_" (ex.: _modelo) não aparecem na lista.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';

const PASTA_GAMESHOWS = path.resolve(process.cwd(), 'gameshows');
const LIMITE_ENVIO = 300 * 1024 * 1024;   // 300 MB por arquivo

// Só aceita ids simples (letras, números, - e _) para não sair da pasta.
export function idValido(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id);
}

// Nome de arquivo de mídia seguro: sem pastas, sem caracteres estranhos.
function nomeArquivoValido(nome) {
  return typeof nome === 'string' && /^[a-zA-Z0-9._-]+$/.test(nome) && !nome.startsWith('.');
}

function pastaDo(id) {
  return path.join(PASTA_GAMESHOWS, id);
}

function lerGameshow(id) {
  const arquivo = path.join(pastaDo(id), 'gameshow.json');
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
}

function listarMidias(id) {
  const pasta = path.join(pastaDo(id), 'media');
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta, { withFileTypes: true }).filter((d) => d.isFile() && !d.name.startsWith('.')).map((d) => d.name).sort();
}

function responderJson(res, status, dados) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(dados));
}

function lerCorpo(req) {
  return new Promise((resolver, rejeitar) => {
    const partes = [];
    let total = 0;
    req.on('data', (p) => {
      total += p.length;
      if (total > LIMITE_ENVIO) { rejeitar(new Error('Arquivo grande demais (máx. 300 MB).')); req.destroy(); return; }
      partes.push(p);
    });
    req.on('end', () => resolver(Buffer.concat(partes)));
    req.on('error', rejeitar);
  });
}

async function lerJson(req) {
  const corpo = await lerCorpo(req);
  return JSON.parse(corpo.toString('utf8'));
}

function existe(id) {
  return idValido(id) && fs.existsSync(path.join(pastaDo(id), 'gameshow.json'));
}

function gravarGameshow(id, dados) {
  const arquivo = path.join(pastaDo(id), 'gameshow.json');
  if (fs.existsSync(arquivo)) fs.copyFileSync(arquivo, path.join(pastaDo(id), 'gameshow.backup.json'));
  fs.writeFileSync(arquivo, JSON.stringify(dados, null, 2) + '\n', 'utf8');
}

function listarGameshows() {
  if (!fs.existsSync(PASTA_GAMESHOWS)) return [];
  return fs
    .readdirSync(PASTA_GAMESHOWS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
    .filter((d) => fs.existsSync(path.join(pastaDo(d.name), 'gameshow.json')))
    .map((d) => {
      const midias = listarMidias(d.name);
      try {
        const gs = lerGameshow(d.name);
        return { id: d.name, titulo: gs.titulo || d.name, descricao: gs.descricao || '', tema: gs.tema || {}, midias };
      } catch (erro) {
        return { id: d.name, titulo: d.name, erro: 'JSON inválido: ' + erro.message, midias };
      }
    });
}

// Move (renomeia) uma pasta. No Windows, renomear falha (EPERM/EBUSY) se algum
// programa estiver com a pasta aberta (Explorador, VS Code, antivírus...). Nesse caso,
// copia para o destino e apaga a original, tentando de novo algumas vezes.
function moverPasta(origem, destino) {
  try {
    fs.renameSync(origem, destino);
    return;
  } catch (erro) {
    if (!['EPERM', 'EBUSY', 'EACCES', 'EXDEV'].includes(erro.code)) throw erro;
  }
  fs.cpSync(origem, destino, { recursive: true });
  try {
    fs.rmSync(origem, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (erro) {
    throw new Error(`Copiei a pasta, mas não consegui apagar a original (algum programa está usando ela?). Feche-a no Explorador/VS Code e tente de novo. Detalhe: ${erro.message}`);
  }
}

// Rotas da API. Cada rota: [método, regex, função(req, res, ...partesDaUrl, query)]
const rotas = [
  ['GET', /^\/api\/ping\/?$/, (req, res) => responderJson(res, 200, { ok: true })],

  ['GET', /^\/api\/gameshows\/?$/, (req, res) => responderJson(res, 200, listarGameshows())],

  ['GET', /^\/api\/gameshows\/([^/]+)\/?$/, (req, res, id) => {
    if (!existe(id)) return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    try {
      responderJson(res, 200, lerGameshow(id));
    } catch (erro) {
      responderJson(res, 500, { erro: 'Erro ao ler gameshow.json de "' + id + '": ' + erro.message });
    }
  }],

  ['PUT', /^\/api\/gameshows\/([^/]+)\/?$/, async (req, res, id) => {
    if (!existe(id)) return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    const dados = await lerJson(req);
    gravarGameshow(id, dados);
    responderJson(res, 200, { ok: true });
  }],

  ['POST', /^\/api\/gameshows\/?$/, async (req, res) => {
    const { id, dados } = await lerJson(req);
    if (!idValido(id)) return responderJson(res, 400, { erro: 'Nome de pasta inválido: use só letras, números, - e _.' });
    if (fs.existsSync(pastaDo(id))) return responderJson(res, 409, { erro: 'Já existe uma pasta gameshows/' + id });
    fs.mkdirSync(path.join(pastaDo(id), 'media'), { recursive: true });
    gravarGameshow(id, dados);
    responderJson(res, 201, { ok: true, id });
  }],

  ['POST', /^\/api\/gameshows\/([^/]+)\/media\/?$/, async (req, res, id, query) => {
    const nome = query.get('nome');
    if (!existe(id)) return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    if (!nomeArquivoValido(nome)) return responderJson(res, 400, { erro: 'Nome de arquivo inválido: ' + nome });
    const corpo = await lerCorpo(req);
    fs.mkdirSync(path.join(pastaDo(id), 'media'), { recursive: true });
    fs.writeFileSync(path.join(pastaDo(id), 'media', nome), corpo);
    responderJson(res, 201, { ok: true, arquivo: 'media/' + nome });
  }],

  ['DELETE', /^\/api\/gameshows\/([^/]+)\/?$/, (req, res, id) => {
    if (!existe(id)) return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    const lixeira = path.join(PASTA_GAMESHOWS, '_lixeira');
    fs.mkdirSync(lixeira, { recursive: true });
    const destino = path.join(lixeira, `${id}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    moverPasta(pastaDo(id), destino);
    responderJson(res, 200, { ok: true, lixeira: path.relative(process.cwd(), destino) });
  }],

  ['POST', /^\/api\/gameshows\/([^/]+)\/renomear\/?$/, async (req, res, id) => {
    const { novoId } = await lerJson(req);
    if (!existe(id)) return responderJson(res, 404, { erro: 'Gameshow não encontrado: ' + id });
    if (!idValido(novoId) || novoId.startsWith('_')) return responderJson(res, 400, { erro: 'Nome de pasta inválido: use só letras, números, - e _.' });
    if (fs.existsSync(pastaDo(novoId))) return responderJson(res, 409, { erro: 'Já existe uma pasta gameshows/' + novoId });
    moverPasta(pastaDo(id), pastaDo(novoId));
    responderJson(res, 200, { ok: true, id: novoId });
  }],

  ['DELETE', /^\/api\/gameshows\/([^/]+)\/media\/([^/]+)$/, (req, res, id, nome) => {
    if (!existe(id) || !nomeArquivoValido(nome)) return responderJson(res, 400, { erro: 'Pedido inválido.' });
    const arquivo = path.join(pastaDo(id), 'media', nome);
    if (fs.existsSync(arquivo)) fs.unlinkSync(arquivo);
    responderJson(res, 200, { ok: true });
  }],
];

// Copia /gameshows para o site gerado, sem os arquivos de backup.
function copiarGameshows(destino) {
  fs.cpSync(PASTA_GAMESHOWS, destino, {
    recursive: true,
    // não publica backups nem a lixeira
    filter: (origem) => !origem.endsWith('.backup.json') && !/[\/]_lixeira([\/]|$)/.test(origem),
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
        const [caminho, busca = ''] = (req.url || '').split('?');
        const url = decodeURIComponent(caminho);
        if (url === '/gameshows/index.json') return responderJson(res, 200, listarGameshows());
        if (!url.startsWith('/api/')) return next();
        for (const [metodo, regex, fn] of rotas) {
          const m = url.match(regex);
          if (m && req.method === metodo) {
            try {
              return await fn(req, res, ...m.slice(1), new URLSearchParams(busca));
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
