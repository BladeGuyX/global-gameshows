// =====================================================================
// Pergunta Final: liberada quando todos os quadrados foram usados.
// (Fase 1: regra "pontos_fixos". A regra "aposta" chega na Fase 3.)
// =====================================================================
import { app, el, irPara, registrarTela } from '../app.js';
import { partidaAtual, marcarTerminada } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { abrirPergunta } from './pergunta.js';

const tela = document.getElementById('tela');

async function mostrar() {
  const final = app.gameshow?.final;
  if (!final || !partidaAtual()) return irPara('tabuleiro');
  mostrarPlacar(true);
  tela.replaceChildren(el('div', { class: 'final-tela' }, el('h1', { class: 'final-titulo' }, 'PERGUNTA FINAL')));

  const { pontuou } = await abrirPergunta(final);
  if (pontuou) {
    marcarTerminada(true);
    irPara('resultado');
  } else if (app.telaAtual === 'final') {
    irPara('tabuleiro');
  }
}

registrarTela('final', { mostrar });
