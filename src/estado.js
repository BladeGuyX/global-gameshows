// =====================================================================
// Estado da partida: jogadores, pontos, quadrados usados e histórico.
//
// Toda mudança passa por aqui, é salva automaticamente no navegador e
// avisa quem estiver "ouvindo" (ex.: o placar) através de aoMudar().
// =====================================================================
import { salvarPartida, carregarPartida, apagarPartida } from './armazenamento.js';

let partida = null;
const ouvintes = new Set();

// Paleta de cores sugerida para os jogadores.
export const CORES_JOGADORES = ['#ff3b5c', '#2ec4ff', '#ffd23f', '#3ddc84', '#b26bff', '#ff8a3d', '#ff5fd2', '#e8e8f0'];

function avisar(detalhe = {}) {
  if (partida) salvarPartida(partida);
  for (const fn of ouvintes) fn(partida, detalhe);
}

/** Registra uma função chamada sempre que a partida muda. Devolve função para cancelar. */
export function aoMudar(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

export function partidaAtual() {
  return partida;
}

/** Começa uma partida nova do zero. jogadores = [{ nome, cor }] */
export function novaPartida(gameshowId, jogadores) {
  partida = {
    gameshowId,
    criadaEm: Date.now(),
    jogadores: jogadores.map((j, i) => ({ id: 'j' + (i + 1), nome: j.nome, cor: j.cor, pontos: 0 })),
    usados: [],          // chaves dos quadrados já respondidos, ex.: "2-3" (categoria 2, linha 3)
    historico: [],       // ações de pontuação (para o botão desfazer)
    final: null,         // estado da pergunta final (apostas, resultado)
    terminada: false,
  };
  avisar({ tipo: 'nova' });
  return partida;
}

/** Tenta continuar a partida salva deste gameshow. Devolve null se não houver. */
export function continuarPartida(gameshowId) {
  const salva = carregarPartida(gameshowId);
  if (!salva || !Array.isArray(salva.jogadores) || salva.jogadores.length === 0) return null;
  partida = salva;
  partida.usados ||= [];
  partida.historico ||= [];
  avisar({ tipo: 'carregada' });
  return partida;
}

/** Reinicia a partida: mesmos jogadores, tudo zerado. */
export function reiniciarPartida() {
  if (!partida) return;
  novaPartida(partida.gameshowId, partida.jogadores);
}

export function encerrarPartida() {
  if (partida) apagarPartida(partida.gameshowId);
  partida = null;
}

export function quadradoUsado(chave) {
  return !!partida && partida.usados.includes(chave);
}

export function jogador(id) {
  return partida?.jogadores.find((j) => j.id === id);
}

/**
 * Registra o resultado de uma pergunta.
 *   chave       → quadrado (ex.: "0-2") ou "final"
 *   alteracoes  → [{ jogadorId, delta }]  (delta pode ser negativo)
 *   descricao   → texto curto para o histórico
 */
export function registrarPontuacao({ chave, alteracoes = [], descricao = '', tipo = 'pergunta', extra = null }) {
  if (!partida) return;
  const limpas = alteracoes.filter((a) => a.delta !== 0 && jogador(a.jogadorId));
  for (const a of limpas) jogador(a.jogadorId).pontos += a.delta;
  if (chave && chave !== 'final' && !partida.usados.includes(chave)) partida.usados.push(chave);
  partida.historico.push({ tipo, chave, descricao, alteracoes: limpas, extra, quando: Date.now() });
  avisar({ tipo: 'pontuacao', alteracoes: limpas, chave });
}

/** Ajuste manual de pontos de um jogador (corrigir um clique errado). */
export function ajustarPontos(jogadorId, delta) {
  const j = jogador(jogadorId);
  if (!j || !delta) return;
  registrarPontuacao({ tipo: 'ajuste', alteracoes: [{ jogadorId, delta }], descricao: `Ajuste manual: ${j.nome} ${delta > 0 ? '+' : ''}${delta}` });
}

/** Desfaz a última ação de pontuação. Devolve a ação desfeita (ou null). */
export function desfazer() {
  if (!partida || partida.historico.length === 0) return null;
  const acao = partida.historico.pop();
  for (const a of acao.alteracoes) {
    const j = jogador(a.jogadorId);
    if (j) j.pontos -= a.delta;
  }
  if (acao.tipo === 'pergunta' && acao.chave) {
    partida.usados = partida.usados.filter((c) => c !== acao.chave);
  }
  if (acao.tipo === 'final') {
    partida.final = null;
    partida.terminada = false;
  }
  avisar({ tipo: 'desfazer', acao, alteracoes: acao.alteracoes.map((a) => ({ ...a, delta: -a.delta })) });
  return acao;
}

/** Guarda dados da pergunta final (apostas etc.) */
export function atualizarFinal(dados) {
  if (!partida) return;
  partida.final = { ...(partida.final || {}), ...dados };
  avisar({ tipo: 'final' });
}

export function marcarTerminada(valor = true) {
  if (!partida) return;
  partida.terminada = valor;
  avisar({ tipo: 'terminada' });
}
