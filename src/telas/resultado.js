// =====================================================================
// Resultado: ranking final dos jogadores.
// (Fase 1: versão simples. Vitória animada e títulos do modo solo na Fase 5.)
// =====================================================================
import { app, el, irPara, registrarTela, formatarPontos } from '../app.js';
import { partidaAtual } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { tocarSom } from '../sons.js';

/** Chuva de confete colorido. */
export function soltarConfete(quantidade = 140, cores = null) {
  const paleta = cores || ['#ff2e63', '#ffd23f', '#2ec4ff', '#3ddc84', '#b26bff', '#ffffff'];
  for (let i = 0; i < quantidade; i++) {
    const c = el('div', { class: 'confete', style: {
      left: Math.random() * 100 + 'vw',
      background: paleta[i % paleta.length],
      '--duracao': 2.5 + Math.random() * 2.5 + 's',
      '--deriva': (Math.random() * 200 - 100) + 'px',
      '--giro': (360 + Math.random() * 1080) * (Math.random() < 0.5 ? -1 : 1) + 'deg',
      animationDelay: Math.random() * 1.5 + 's',
      width: 6 + Math.random() * 8 + 'px',
      borderRadius: Math.random() < 0.3 ? '50%' : '2px',
    } });
    document.body.append(c);
    setTimeout(() => c.remove(), 7000);
  }
}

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
  setTimeout(() => soltarConfete(), 900);
}

registrarTela('resultado', { mostrar });
