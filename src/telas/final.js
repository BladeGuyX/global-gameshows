// =====================================================================
// Pergunta Final: liberada quando todos os quadrados foram usados
// (ou antes, pelo menu ☰ → "Liberar pergunta final").
//
// Campo "final" no JSON (qualquer tipo de pergunta funciona aqui):
//   "regra": "aposta"        cada jogador aposta de 0 até o próprio placar (ou até o
//                            maior valor do tabuleiro, se o placar for menor — assim
//                            quem está zerado também tem chance). Acertou ganha, errou perde.
//   "regra": "pontos_fixos"  vale "pontos" (e "pontosErro", se quiser).
//   "apostaMinima" / "apostaMaxima"  (opcional, só para "aposta")
// =====================================================================
import { app, el, irPara, registrarTela, formatarPontos } from '../app.js';
import { partidaAtual, marcarTerminada, atualizarFinal } from '../estado.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { abrirPergunta } from './pergunta.js';
import { anunciar } from '../especiais/anuncio.js';
import { tocarSom } from '../sons.js';

const tela = document.getElementById('tela');

async function mostrar() {
  const final = app.gameshow?.final;
  const partida = partidaAtual();
  if (!final || !partida) return irPara('tabuleiro');
  mostrarPlacar(true);
  tela.replaceChildren(el('div', { class: 'final-tela' }));

  // Animação de abertura só na primeira vez
  if (!partida.final?.anunciada) {
    await anunciar({ titulo: 'PERGUNTA FINAL', subtitulo: final.categoria, duracaoMs: 3200, cor: '#ffd23f' });
    atualizarFinal({ anunciada: true });
    if (app.telaAtual !== 'final') return;
  }
  renderizar();
}

function renderizar() {
  const final = app.gameshow.final;
  const partida = partidaAtual();
  const aposta = final.regra === 'aposta';
  const apostas = { ...(partida.final?.apostas || {}) };
  const minimo = Number(final.apostaMinima ?? 0);
  const maiorValor = Math.max(0, ...app.gameshow.valores);
  const maximoDe = (j) => Number(final.apostaMaxima ?? Math.max(j.pontos, maiorValor));

  let conteudo;
  if (aposta) {
    let mostrarValores = false;
    const campos = partida.jogadores.map((j) => {
      const campo = el('input', {
        class: 'campo aposta-final-campo oculto', inputMode: 'numeric', autocomplete: 'off',
        value: apostas[j.id] ?? '', placeholder: '0',
        oninput: () => { campo.value = campo.value.replace(/[^\d]/g, ''); },
        onchange: () => {
          const v = Math.max(minimo, Math.min(maximoDe(j), Number(campo.value) || 0));
          campo.value = v;
          apostas[j.id] = v;
          atualizarFinal({ apostas });
        },
      });
      return { j, campo };
    });
    const alternar = el('button', { class: 'botao pequeno botao-discreto', onclick: () => {
      mostrarValores = !mostrarValores;
      campos.forEach(({ campo }) => campo.classList.toggle('oculto', !mostrarValores));
      alternar.textContent = mostrarValores ? '🙈 Esconder apostas' : '👁 Mostrar apostas';
    } }, '👁 Mostrar apostas');

    conteudo = el('div', { class: 'final-apostas' },
      el('p', { class: 'final-explicacao' }, 'Cada jogador aposta quanto quiser (até o máximo mostrado). Acertou: ganha a aposta. Errou: perde.'),
      el('div', { class: 'final-apostas-lista' }, campos.map(({ j, campo }) => el('label', { class: 'final-aposta', style: { '--cor-jogador': j.cor } },
        el('span', { class: 'final-aposta-nome' }, j.nome),
        el('span', { class: 'final-aposta-max' }, `máx. ${formatarPontos(maximoDe(j))}`),
        campo,
      ))),
      alternar,
    );
    mostrarTela(conteudo, () => {
      // Lê o que estiver digitado (mesmo sem sair do campo)
      for (const { j, campo } of campos) apostas[j.id] = Math.max(minimo, Math.min(maximoDe(j), Number(campo.value) || 0));
      atualizarFinal({ apostas });
      return partida.jogadores.map((j) => ({ jogadorId: j.id, acerto: apostas[j.id], erro: -apostas[j.id] }));
    });
  } else {
    conteudo = el('p', { class: 'final-explicacao' }, `Vale ${formatarPontos(final.pontos)} pontos.`);
    mostrarTela(conteudo, () => null);
  }
}

function mostrarTela(conteudo, montarRegras) {
  const final = app.gameshow.final;
  tela.replaceChildren(el('div', { class: 'final-tela' },
    el('h1', { class: 'final-titulo' }, 'PERGUNTA FINAL'),
    el('div', { class: 'final-categoria' }, final.categoria),
    conteudo,
    el('div', { class: 'final-acoes' },
      el('button', { class: 'botao', onclick: () => irPara('tabuleiro') }, '← Tabuleiro'),
      el('button', { class: 'botao principal grande', onclick: () => abrir(montarRegras()) }, 'Mostrar pergunta'),
    ),
  ));
}

async function abrir(regras) {
  const final = app.gameshow.final;
  tocarSom('abrir');
  const opcoes = { descricao: 'Pergunta final' };
  if (regras) {
    opcoes.regrasPontuacao = regras;
    opcoes.valorExibido = 'APOSTAS';
  }
  const { pontuou } = await abrirPergunta(final, opcoes);
  if (pontuou) {
    marcarTerminada(true);
    setTimeout(() => irPara('resultado'), 500);
  }
}

registrarTela('final', { mostrar });
