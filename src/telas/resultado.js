// =====================================================================
// Resultado: ranking final dos jogadores.
//
// MODO SOLO (1 jogador): antes do ranking, mostra a revelação do título
// (Escória, NPC, ... Imperador Absoluto) conforme a porcentagem de pontos.
// Veja src/titulos.js e src/componentes/titulo-solo.js.
// =====================================================================
import { app, el, irPara, registrarTela, formatarPontos } from '../app.js';
import { partidaAtual, atualizarFinal } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { tocarSom } from '../sons.js';
import { titulosDo, pontuacaoMaxima, porcentagem, tituloPara } from '../titulos.js';
import { revelarTitulo, nomeDoTitulo } from '../componentes/titulo-solo.js';

const tela = document.getElementById('tela');

/** Dados do título do jogador solo (ou null se não for modo solo). */
function tituloSolo(partida) {
  if (partida.jogadores.length !== 1 || !app.gameshow) return null;
  const j = partida.jogadores[0];
  const maximo = pontuacaoMaxima(app.gameshow.bruto);
  const pct = porcentagem(j.pontos, maximo);
  return { jogador: j, maximo, pct, titulo: tituloPara(pct, titulosDo(app.gameshow.bruto)) };
}

async function mostrar() {
  const partida = partidaAtual();
  if (!partida) return irPara('inicio');
  mostrarPlacar(false);
  const solo = tituloSolo(partida);

  // A revelação toca automaticamente só na primeira vez
  if (solo && !partida.final?.tituloRevelado) {
    tela.replaceChildren();
    await revelar(solo);
    atualizarFinal({ tituloRevelado: true });
    if (app.telaAtual !== 'resultado') return;
  }
  desenhar(partida, solo);
}

function revelar(solo) {
  return revelarTitulo({ nomeJogador: solo.jogador.nome, pontos: solo.jogador.pontos, maximo: solo.maximo, pct: solo.pct, titulo: solo.titulo, rotuloBotao: 'Ver resultado' });
}

function desenhar(partida, solo) {
  const ranking = [...partida.jogadores].sort((a, b) => b.pontos - a.pontos);

  tela.replaceChildren(el('div', { class: 'resultado-tela' },
    el('h1', { class: 'resultado-titulo' }, 'RESULTADO'),
    solo ? el('div', { class: 'titulo-selo' },
      el('span', { class: 'rotulo-titulo' }, 'Título conquistado'),
      nomeDoTitulo(solo.titulo, { tamanhoMax: 6 }),
      el('span', { class: 'campo-ajuda' }, `${solo.pct}% dos ${formatarPontos(solo.maximo)} pontos possíveis`),
    ) : null,
    el('ol', { class: 'ranking' }, ranking.map((j, i) => el('li', { class: 'ranking-item', style: { '--cor-jogador': j.cor, '--ordem': ranking.length - 1 - i } },
      el('span', { class: 'ranking-posicao' }, `${i + 1}º`),
      el('span', { class: 'ranking-nome' }, j.nome),
      el('span', { class: 'ranking-pontos' }, formatarPontos(j.pontos)),
    ))),
    el('div', { class: 'resultado-acoes' },
      solo ? el('button', { class: 'botao', onclick: () => revelar(solo) }, '▶ Ver revelação de novo') : null,
      el('button', { class: 'botao', onclick: () => irPara('tabuleiro') }, 'Ver tabuleiro'),
      el('button', { class: 'botao principal', onclick: () => irPara('inicio') }, 'Tela inicial'),
    ),
  ));
  if (!solo) tocarSom('vitoria');
}

registrarTela('resultado', { mostrar });
