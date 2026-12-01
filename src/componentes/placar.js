// =====================================================================
// Placar: barra discreta no rodapé com os pontos de cada jogador,
// botão de desfazer e menu da partida (reiniciar / sair).
// Clique no nome de um jogador para ajustar os pontos manualmente.
// =====================================================================
import { app, el, formatarPontos, irPara } from '../app.js';
import { aoMudar, partidaAtual, desfazer, reiniciarPartida } from '../estado.js';
import { abrirAjustePontos } from './ajuste-pontos.js';
import { confirmar } from './modal.js';
import { alternarTelaCheia } from '../atalhos.js';
import { tocarSom, alternarMudo, estaMudo } from '../sons.js';
import { fecharPerguntaAberta } from '../telas/pergunta.js';

let raiz = null;

export function iniciarPlacar(container) {
  raiz = container;
  aoMudar((partida, detalhe) => renderizar(detalhe));
}

export function mostrarPlacar(visivel) {
  raiz?.classList.toggle('escondido', !visivel);
  if (visivel) renderizar();
}

function renderizar(detalhe = {}) {
  const partida = partidaAtual();
  if (!raiz) return;
  if (!partida) { raiz.replaceChildren(); return; }

  const lider = Math.max(...partida.jogadores.map((j) => j.pontos));
  const jogadores = partida.jogadores.map((j) => {
    const chip = el('button', {
      class: 'placar-jogador' + (j.pontos === lider && lider > 0 && partida.jogadores.length > 1 ? ' lider' : ''),
      style: { '--cor-jogador': j.cor },
      title: 'Clique para ajustar os pontos',
      'data-jogador': j.id,
      onclick: () => abrirAjustePontos(j.id),
    },
      el('span', { class: 'placar-nome' }, j.nome),
      el('span', { class: 'placar-pontos' + (j.pontos < 0 ? ' negativo' : '') }, formatarPontos(j.pontos)),
    );
    // Animação "+500" / "-300" flutuando e os pontos contando até o novo valor.
    const alteracao = detalhe.alteracoes?.find((a) => a.jogadorId === j.id);
    if (alteracao) {
      chip.classList.add(alteracao.delta > 0 ? 'ganhou' : 'perdeu');
      chip.append(el('span', { class: 'placar-delta ' + (alteracao.delta > 0 ? 'positivo' : 'negativo') },
        (alteracao.delta > 0 ? '+' : '') + formatarPontos(alteracao.delta)));
      contarAte(chip.querySelector('.placar-pontos'), j.pontos - alteracao.delta, j.pontos);
    }
    return chip;
  });

  const podeDesfazer = partida.historico.length > 0;
  const ultima = partida.historico.at(-1);
  const botaoDesfazer = el('button', {
    class: 'placar-acao',
    disabled: !podeDesfazer,
    title: podeDesfazer ? 'Desfazer: ' + ultima.descricao : 'Nada para desfazer',
    onclick: () => { if (desfazer()) tocarSom('desfazer'); },
  }, '↶ Desfazer');

  const botaoMenu = el('button', { class: 'placar-acao', title: 'Menu da partida', onclick: abrirMenu }, '☰');
  const botaoSom = el('button', {
    class: 'placar-acao', title: estaMudo() ? 'Ligar sons' : 'Desligar sons',
    onclick: () => { alternarMudo(); renderizar(); },
  }, estaMudo() ? '🔇' : '🔊');

  raiz.replaceChildren(
    el('div', { class: 'placar-jogadores' }, jogadores),
    el('div', { class: 'placar-acoes' }, botaoDesfazer, botaoSom, botaoMenu),
  );
}

/** Anima um número subindo/descendo de "de" até "ate". */
function contarAte(elemento, de, ate, duracao = 900) {
  const inicio = performance.now();
  function passo(agora) {
    const t = Math.min(1, (agora - inicio) / duracao);
    const suave = 1 - Math.pow(1 - t, 3);
    elemento.textContent = formatarPontos(Math.round(de + (ate - de) * suave));
    if (t < 1) requestAnimationFrame(passo);
  }
  elemento.textContent = formatarPontos(de);
  requestAnimationFrame(passo);
}

async function abrirMenu(evento) {
  const existente = document.querySelector('.menu-partida');
  if (existente) { existente.remove(); return; }
  const partida = partidaAtual();
  const podeLiberarFinal = app.gameshow?.final && partida && !partida.terminada && app.telaAtual !== 'final';
  const menu = el('div', { class: 'menu-partida' },
    el('button', { onclick: () => { fecharMenu(); alternarTelaCheia(); } }, '⛶ Tela cheia (F)'),
    podeLiberarFinal ? el('button', { onclick: async () => {
      fecharMenu();
      const ok = await confirmar('A pergunta final será aberta agora, mesmo com quadrados ainda não respondidos. Depois dela a partida termina.', { titulo: 'Liberar pergunta final?', sim: '★ Liberar agora' });
      if (ok) {
        fecharPerguntaAberta();
        irPara('final');
      }
    } }, '★ Liberar pergunta final') : null,
    el('button', { onclick: async () => {
      fecharMenu();
      if (await confirmar('Todos os pontos e quadrados usados serão zerados. Os jogadores continuam os mesmos.', { titulo: 'Reiniciar partida?', sim: 'Reiniciar', perigo: true })) {
        fecharPerguntaAberta();
        reiniciarPartida();
        irPara('tabuleiro');
      }
    } }, '⟲ Reiniciar partida'),
    el('button', { onclick: async () => {
      fecharMenu();
      if (app.telaAtual === 'inicio' || await confirmar('O progresso continua salvo e você pode continuar depois pela tela inicial.', { titulo: 'Voltar ao início?', sim: 'Voltar' })) {
        fecharPerguntaAberta();
        irPara('inicio');
      }
    } }, '⌂ Tela inicial'),
  );
  document.body.append(menu);
  const r = evento.currentTarget.getBoundingClientRect();
  menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
  menu.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  setTimeout(() => document.addEventListener('mousedown', fecharForaDoMenu), 0);
}

function fecharForaDoMenu(e) {
  if (!e.target.closest('.menu-partida')) fecharMenu();
}

function fecharMenu() {
  document.querySelector('.menu-partida')?.remove();
  document.removeEventListener('mousedown', fecharForaDoMenu);
}
