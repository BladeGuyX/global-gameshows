// =====================================================================
// Tabuleiro: colunas = categorias, linhas = valores.
// Clicar num quadrado abre a pergunta. Quando todos forem usados,
// aparece o botão da Pergunta Final.
// =====================================================================
import { app, el, irPara, registrarTela, formatarPontos } from '../app.js';
import { aoMudar, partidaAtual, quadradoUsado } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { abrirPergunta, perguntaAberta } from './pergunta.js';
import { todasPerguntas } from '../carregador.js';
import { tocarSom } from '../sons.js';
import { prepararEspecial } from '../especiais/index.js';

const tela = document.getElementById('tela');
let pararDeOuvir = null;

function mostrar({ entrada = false } = {}) {
  if (!app.gameshow || !partidaAtual()) return irPara('inicio');
  mostrarPlacar(true);
  renderizar(entrada);
  // Re-desenha quando algo muda (ex.: desfazer libera um quadrado).
  pararDeOuvir = aoMudar((partida, detalhe) => {
    if (app.telaAtual === 'tabuleiro' && !perguntaAberta() && ['desfazer', 'nova', 'carregada'].includes(detalhe.tipo)) renderizar(false);
  });
}

function esconder() {
  pararDeOuvir?.();
  pararDeOuvir = null;
}

/** true quando todos os quadrados existentes já foram usados. */
export function tabuleiroCompleto() {
  return todasPerguntas(app.gameshow).every((p) => quadradoUsado(p.chave));
}

function renderizar(entrada) {
  const gs = app.gameshow;
  const colunas = gs.categorias.length;

  const cabecalhos = gs.categorias.map((cat, ci) => el('div', { class: 'categoria', style: { '--atraso': `${ci * 50}ms` } }, el('span', {}, cat.nome)));

  const quadrados = [];
  for (let li = 0; li < gs.linhas; li++) {
    gs.categorias.forEach((cat, ci) => {
      const p = cat.perguntas[li];
      if (!p) { quadrados.push(el('div', { class: 'quadrado vazio' })); return; }
      const usado = quadradoUsado(p.chave);
      const q = el('button', {
        class: 'quadrado' + (usado ? ' usado' : ''),
        style: { '--atraso': `${250 + (li + ci) * 55}ms` },
        'data-chave': p.chave,
        title: usado ? 'Já respondida (clique para abrir de novo)' : `${cat.nome} — ${p.pontos}`,
        onclick: (e) => abrirQuadrado(p, e.currentTarget),
      }, el('span', { class: 'quadrado-valor' }, formatarPontos(p.pontos)));
      quadrados.push(q);
    });
  }

  const completo = tabuleiroCompleto();
  const partida = partidaAtual();
  let rodape = null;
  if (partida.terminada) {
    rodape = el('button', { class: 'botao-final', onclick: () => irPara('resultado') }, '🏆 VER RESULTADO');
  } else if (completo) {
    rodape = gs.final && !partida.terminada
      ? el('button', { class: 'botao-final', onclick: () => { tocarSom('especial'); irPara('final'); } }, '★ PERGUNTA FINAL ★')
      : el('button', { class: 'botao-final', onclick: () => irPara('resultado') }, '🏆 VER RESULTADO');
  }

  tela.replaceChildren(el('div', { class: 'tabuleiro-tela' + (entrada ? ' entrada' : '') },
    el('header', { class: 'tabuleiro-titulo' }, gs.titulo),
    el('div', { class: 'tabuleiro', style: { '--colunas': colunas, '--linhas': gs.linhas } }, cabecalhos, quadrados),
    rodape ? el('div', { class: 'tabuleiro-rodape' }, rodape) : null,
  ));
}

let abrindo = false;

async function abrirQuadrado(pergunta, elemento) {
  if (perguntaAberta() || abrindo) return;
  const jaUsado = quadradoUsado(pergunta.chave);
  abrindo = true;
  let extras = {};
  try {
    // Quadrado especial (dobro, aposta...): animação + regra antes da pergunta.
    if (pergunta.especial && !jaUsado) {
      extras = await prepararEspecial(pergunta, { gameshow: app.gameshow });
      if (!extras) return;   // apresentador cancelou
    }
  } finally {
    abrindo = false;
  }
  tocarSom('abrir');
  await abrirPergunta(pergunta, {
    ...extras,
    origem: elemento,
    // Quadrado já usado: abre só para ver (sem pontuar de novo).
    somenteVer: jaUsado,
  });
  if (app.telaAtual === 'tabuleiro') renderizar(false);
}

registrarTela('tabuleiro', { mostrar, esconder });

