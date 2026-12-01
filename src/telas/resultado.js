// =====================================================================
// Resultado: ranking final dos jogadores.
// (Fase 1: versão simples. Vitória animada e títulos do modo solo na Fase 5.)
// =====================================================================
import { app, el, irPara, registrarTela, formatarPontos } from '../app.js';
import { partidaAtual } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { tocarSom } from '../sons.js';

const tela = document.getElementById('tela');

function mostrar() {
  const partida = partidaAtual();
  if (!partida) return irPara('inicio');
  mostrarPlacar(false);
  const ranking = [...partida.jogadores].sort((a, b) => b.pontos - a.pontos);

  tela.replaceChildren(el('div', { class: 'resultado-tela' },
    el('h1', { class: 'resultado-titulo' }, 'RESULTADO'),
    el('ol', { class: 'ranking' }, ranking.map((j, i) => el('li', { class: 'ranking-item', style: { '--cor-jogador': j.cor, '--ordem': ranking.length - 1 - i } },
      el('span', { class: 'ranking-posicao' }, `${i + 1}º`),
      el('span', { class: 'ranking-nome' }, j.nome),
      el('span', { class: 'ranking-pontos' }, formatarPontos(j.pontos)),
    ))),
    el('div', { class: 'resultado-acoes' },
      el('button', { class: 'botao', onclick: () => irPara('tabuleiro') }, 'Ver tabuleiro'),
      el('button', { class: 'botao principal', onclick: () => irPara('inicio') }, 'Tela inicial'),
    ),
  ));
  tocarSom('vitoria');
}

registrarTela('resultado', { mostrar });
