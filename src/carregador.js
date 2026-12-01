// =====================================================================
// Carregador: busca o gameshow.json (pasta ou navegador), confere se está ok
// e preenche os valores padrão (pontos, caminhos de mídia, etc.).
//
// O resultado "normalizado" é o que o jogo usa. O JSON original fica em
// gameshow.bruto (usado pelo editor para salvar sem perder nada).
// =====================================================================

// Os caminhos são RELATIVOS (sem "/" no começo) para funcionar tanto em
// localhost quanto no site publicado (ex.: bladeguyx.github.io/global-gameshows/).
// A lista vem do armazém (pasta /gameshows + gameshows salvos no navegador).
import { listarTodos, lerBruto, prepararMidiasLocais } from './armazem-gameshows.js';
import { migrarPergunta, resumoDaPergunta, numeroDoValor, valorEhTexto } from './cena/migrar.js';

export async function listarGameshows() {
  return listarTodos();
}

export async function buscarGameshowBruto(id) {
  return (await lerBruto(id)).dados;
}

export async function carregarGameshow(id) {
  await prepararMidiasLocais(id);
  return normalizarGameshow(id, await buscarGameshowBruto(id));
}

// Mídias guardadas no navegador: gameshowId → Map(nomeDoArquivo → URL temporária)
const midiasLocais = new Map();
export function registrarMidiasLocais(gameshowId, pares) {
  midiasLocais.set(gameshowId, new Map(pares));
}

/**
 * Transforma um caminho de mídia do JSON em uma URL.
 *  "media/foto.png"  → "gameshows/<id>/media/foto.png"
 *  "foto.png"        → "gameshows/<id>/media/foto.png"
 *  "https://..."     → fica igual
 */
export function urlMidia(gameshowId, caminho) {
  if (!caminho) return null;
  if (/^(https?:|data:|blob:|\/)/.test(caminho)) return caminho;
  const limpo = caminho.replace(/^\.?\//, '');
  const rel = limpo.startsWith('media/') ? limpo : 'media/' + limpo;
  // Arquivo enviado pelo editor do site (guardado no navegador)?
  const local = midiasLocais.get(gameshowId)?.get(rel.slice('media/'.length));
  if (local) return local;
  return `gameshows/${encodeURIComponent(gameshowId)}/${rel.split('/').map(encodeURIComponent).join('/')}`;
}

function numeroOu(valor, padrao) {
  const n = Number(valor);
  return valor === undefined || valor === null || valor === '' || Number.isNaN(n) ? padrao : n;
}

/**
 * Prepara uma pergunta para uso no jogo: converte o formato antigo para itens,
 * preenche pontos/timer padrão e resolve os caminhos das mídias dos itens.
 *   rotulo = o que aparece no quadrado e em {valor} (pode ser texto, ex.: "???")
 */
export function normalizarPergunta(gameshowId, p, { pontosPadrao = 0, rotulo = null, config = {}, categoria = '', chave = '' } = {}) {
  const q = structuredClone(migrarPergunta(p));
  q.itens = (q.itens || []).map((item) => (item.midia ? { ...item, midiaUrl: urlMidia(gameshowId, item.midia) } : item));
  q.grupos = q.grupos || [];
  q.pontos = numeroOu(q.pontos, pontosPadrao);
  // Pontos ao errar: o da pergunta; senão o padrão do gameshow. Com "errarTiraPontos",
  // o padrão passa a ser perder o mesmo tanto que ganharia acertando.
  q.pontosErro = numeroOu(q.pontosErro, config.errarTiraPontos ? -q.pontos : config.pontosErroPadrao ?? 0);
  q.timer = numeroOu(q.timer, config.timerPadrao ?? 0);
  q.categoria = q.categoria || categoria;
  q.chave = chave;
  q.rotulo = rotulo ?? formatarNumero(q.pontos);
  q.resumo = resumoDaPergunta(q);
  return q;
}

function formatarNumero(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}

/** Texto do valor de uma linha como aparece no quadrado ("1.000" ou "???"). */
export function rotuloDoValor(v, li) {
  if (v === undefined || v === null || v === '') return formatarNumero((li + 1) * 100);
  return valorEhTexto(v) ? String(v) : formatarNumero(numeroDoValor(v));
}

/** Confere o JSON e devolve { gameshow, avisos }. Lança erro se for impossível jogar. */
export function normalizarGameshow(id, bruto) {
  const avisos = [];
  if (!bruto || typeof bruto !== 'object') throw new Error('O gameshow.json está vazio ou inválido.');
  if (!Array.isArray(bruto.categorias) || bruto.categorias.length === 0) {
    throw new Error('O gameshow.json precisa ter "categorias" com pelo menos uma categoria.');
  }
  const config = bruto.configuracoes || {};
  // Valores podem ser números (100) ou texto ("???" — vale 0 se a pergunta não tiver "pontos")
  const valoresBrutos = Array.isArray(bruto.valores) ? bruto.valores : [];
  const valores = valoresBrutos.map(numeroDoValor);

  const linhas = Math.max(valoresBrutos.length, ...bruto.categorias.map((c) => (c.perguntas || []).length));
  if (linhas === 0) throw new Error('Nenhuma pergunta encontrada. Adicione "perguntas" nas categorias.');

  const categorias = bruto.categorias.map((cat, ci) => {
    const nome = cat.nome || `Categoria ${ci + 1}`;
    const perguntas = [];
    for (let li = 0; li < linhas; li++) {
      const p = (cat.perguntas || [])[li];
      if (!p) { perguntas.push(null); continue; }
      const v = valoresBrutos[li];
      const pontosPadrao = v === undefined || v === null || v === '' ? (li + 1) * 100 : numeroDoValor(v);
      perguntas.push(normalizarPergunta(id, p, { pontosPadrao, rotulo: rotuloDoValor(v, li), config, categoria: nome, chave: `${ci}-${li}` }));
    }
    return { nome, perguntas };
  });

  let final = null;
  if (bruto.final) {
    const pontosFinal = numeroOu(bruto.final.pontos, 0);
    final = normalizarPergunta(id, bruto.final, {
      pontosPadrao: 0,
      rotulo: bruto.final.regra === 'pontos_fixos' ? formatarNumero(pontosFinal) : '★',
      config, categoria: bruto.final.categoria || 'Pergunta Final', chave: 'final',
    });
  }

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
