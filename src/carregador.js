// =====================================================================
// Carregador: busca o gameshow.json pela API local, confere se está ok
// e preenche os valores padrão (pontos, caminhos de mídia, etc.).
//
// O resultado "normalizado" é o que o jogo usa. O JSON original fica em
// gameshow.bruto (usado pelo editor para salvar sem perder nada).
// =====================================================================

export async function listarGameshows() {
  const resp = await fetch('/api/gameshows');
  if (!resp.ok) throw new Error('Não consegui listar os gameshows. O servidor (npm run dev) está rodando?');
  return resp.json();
}

export async function buscarGameshowBruto(id) {
  const resp = await fetch('/api/gameshows/' + encodeURIComponent(id));
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || 'Erro ao carregar o gameshow ' + id);
  return dados;
}

export async function carregarGameshow(id) {
  return normalizarGameshow(id, await buscarGameshowBruto(id));
}

/**
 * Transforma um caminho de mídia do JSON em uma URL.
 *  "media/foto.png"  → "/gameshows/<id>/media/foto.png"
 *  "foto.png"        → "/gameshows/<id>/media/foto.png"
 *  "https://..."     → fica igual
 */
export function urlMidia(gameshowId, caminho) {
  if (!caminho) return null;
  if (/^(https?:|data:|blob:|\/)/.test(caminho)) return caminho;
  const limpo = caminho.replace(/^\.?\//, '');
  const rel = limpo.startsWith('media/') ? limpo : 'media/' + limpo;
  return `/gameshows/${encodeURIComponent(gameshowId)}/${rel.split('/').map(encodeURIComponent).join('/')}`;
}

// Campos de cada pergunta que contêm caminhos de mídia.
const CAMPOS_MIDIA = ['midia', 'respostaMidia'];

function numeroOu(valor, padrao) {
  const n = Number(valor);
  return valor === undefined || valor === null || valor === '' || Number.isNaN(n) ? padrao : n;
}

/** Prepara uma pergunta para uso no jogo (preenche padrões e URLs). */
export function normalizarPergunta(gameshowId, p, { pontosPadrao = 0, config = {}, categoria = '', chave = '' } = {}) {
  const q = { ...p };
  q.tipo = q.tipo || 'texto';
  q.pergunta = q.pergunta ?? '';
  q.resposta = q.resposta ?? '';
  q.pontos = numeroOu(q.pontos, pontosPadrao);
  q.pontosErro = numeroOu(q.pontosErro, config.pontosErroPadrao ?? 0);
  q.timer = numeroOu(q.timer, config.timerPadrao ?? 0);
  q.categoria = q.categoria || categoria;
  q.chave = chave;
  for (const campo of CAMPOS_MIDIA) {
    if (q[campo]) q[campo + 'Url'] = urlMidia(gameshowId, q[campo]);
  }
  return q;
}

/** Confere o JSON e devolve { gameshow, avisos }. Lança erro se for impossível jogar. */
export function normalizarGameshow(id, bruto) {
  const avisos = [];
  if (!bruto || typeof bruto !== 'object') throw new Error('O gameshow.json está vazio ou inválido.');
  if (!Array.isArray(bruto.categorias) || bruto.categorias.length === 0) {
    throw new Error('O gameshow.json precisa ter "categorias" com pelo menos uma categoria.');
  }
  const config = bruto.configuracoes || {};
  const valores = Array.isArray(bruto.valores) ? bruto.valores.map(Number) : [];

  const linhas = Math.max(valores.length, ...bruto.categorias.map((c) => (c.perguntas || []).length));
  if (linhas === 0) throw new Error('Nenhuma pergunta encontrada. Adicione "perguntas" nas categorias.');

  const categorias = bruto.categorias.map((cat, ci) => {
    const nome = cat.nome || `Categoria ${ci + 1}`;
    const perguntas = [];
    for (let li = 0; li < linhas; li++) {
      const p = (cat.perguntas || [])[li];
      if (!p) { perguntas.push(null); continue; }
      const pontosPadrao = numeroOu(valores[li], (li + 1) * 100);
      if (p.pontos === undefined && valores[li] === undefined) {
        avisos.push(`"${nome}", linha ${li + 1}: sem valor definido; usando ${pontosPadrao}.`);
      }
      perguntas.push(normalizarPergunta(id, p, { pontosPadrao, config, categoria: nome, chave: `${ci}-${li}` }));
    }
    return { nome, perguntas };
  });

  const final = bruto.final
    ? normalizarPergunta(id, bruto.final, { pontosPadrao: 0, config, categoria: bruto.final.categoria || 'Pergunta Final', chave: 'final' })
    : null;

  const gameshow = {
    id,
    titulo: bruto.titulo || id,
    descricao: bruto.descricao || '',
    tema: bruto.tema || {},
    sons: bruto.sons || {},
    config,
    valores,
    linhas,
    categorias,
    final,
    pontuacaoMaxima: bruto.pontuacaoMaxima,
    titulosSolo: bruto.titulosSolo,
    bruto,
  };
  if (avisos.length) console.warn('Avisos do gameshow:', avisos);
  return { gameshow, avisos };
}

/** Lista todas as perguntas existentes (sem buracos). */
export function todasPerguntas(gameshow) {
  return gameshow.categorias.flatMap((c) => c.perguntas.filter(Boolean));
}
