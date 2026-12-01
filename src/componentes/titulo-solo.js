// =====================================================================
// Revelação do título do MODO SOLO, em tela cheia.
//
//  1) "Fulano, seu título é..." + rufar de tambor + porcentagem subindo
//  2) O título aparece com o efeito dele (apagado, simples, metálico,
//     dourado, divino ou supremo), usando a cor escolhida.
//
// Usado pela tela de resultado e pelo botão "Testar" do editor.
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { tocarSom } from '../sons.js';
import { registrarAtalho } from '../atalhos.js';

/** Clareia/escurece uma cor #rrggbb (fator > 0 clareia, < 0 escurece). */
export function ajustarCor(hex, fator) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const canais = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(fator >= 0 ? c + (255 - c) * fator : c * (1 + fator)));
  return '#' + canais.map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** Variáveis CSS de cor usadas pelos efeitos. */
export function estiloCores(cor) {
  return {
    '--cor-titulo': cor,
    '--cor-titulo-clara': ajustarCor(cor, 0.55),
    '--cor-titulo-escura': ajustarCor(cor, -0.55),
  };
}

/** Cria N partículas (spans) com posição/atraso aleatórios. */
function particulas(classe, quantidade) {
  return Array.from({ length: quantidade }, () => el('span', {
    class: classe,
    style: {
      left: (Math.random() * 100).toFixed(1) + '%',
      '--y': (Math.random() * 100).toFixed(1) + '%',
      '--atraso': (Math.random() * 4).toFixed(2) + 's',
      '--duracao': (2.5 + Math.random() * 3).toFixed(2) + 's',
      '--tamanho': (3 + Math.random() * 8).toFixed(1) + 'px',
      '--deriva': (Math.random() * 120 - 60).toFixed(0) + 'px',
    },
  }));
}

/** Raio elétrico (SVG em zigue-zague) aleatório. */
function raioEletrico() {
  const pontos = [];
  let x = 20 + Math.random() * 60;
  for (let y = 0; y <= 100; y += 8) {
    pontos.push(`${x.toFixed(1)},${y}`);
    x += Math.random() * 14 - 7;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.classList.add('tt-relampago');
  const linha = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  linha.setAttribute('points', pontos.join(' '));
  svg.append(linha);
  return svg;
}

/** Monta as camadas visuais de cada efeito. */
function camadasDoEfeito(efeito) {
  switch (efeito) {
    case 'apagado': return [el('div', { class: 'tt-particulas poeira' }, particulas('tt-p', 40))];
    case 'metalico': return [el('div', { class: 'tt-brilho-fundo' }), el('div', { class: 'tt-particulas faiscas' }, particulas('tt-p', 18))];
    case 'dourado': return [
      el('div', { class: 'tt-raios' }),
      el('div', { class: 'tt-particulas estrelas' }, particulas('tt-p', 45)),
    ];
    case 'divino': return [
      el('div', { class: 'tt-clarao' }),
      el('div', { class: 'tt-raios' }),
      el('div', { class: 'tt-raios lentos' }),
      el('div', { class: 'tt-onda' }), el('div', { class: 'tt-onda atrasada' }),
      el('div', { class: 'tt-particulas luz' }, particulas('tt-p', 70)),
    ];
    case 'supremo': return [
      el('div', { class: 'tt-escuridao' }),
      el('div', { class: 'tt-raios' }),
      el('div', { class: 'tt-raios contrarios' }),
      el('div', { class: 'tt-chamas' }, Array.from({ length: 9 }, (_, i) => el('span', { style: { '--i': i } }))),
      el('div', { class: 'tt-onda' }), el('div', { class: 'tt-onda atrasada' }), el('div', { class: 'tt-onda mais-atrasada' }),
      el('div', { class: 'tt-particulas brasas' }, particulas('tt-p', 80)),
      el('div', { class: 'tt-relampagos' }, raioEletrico(), raioEletrico(), raioEletrico()),
      el('div', { class: 'tt-clarao vermelho' }),
    ];
    default: return [];
  }
}

/** Nome do título com as letras separadas (para animar uma a uma). */
export function nomeDoTitulo(titulo, { animarLetras = true, tamanhoMax = 11 } = {}) {
  // Nomes longos ficam menores para caber na tela (tamanho em múltiplos de --u)
  const tam = Math.min(tamanhoMax, 150 / Math.max(1, titulo.nome.length) * (tamanhoMax / 11));
  return el('div', { class: `tt-nome efeito-${titulo.efeito}`, style: { ...estiloCores(titulo.cor), '--tam': tam.toFixed(2) }, 'data-texto': titulo.nome },
    animarLetras
      ? [...titulo.nome].map((c, i) => el('span', { class: 'tt-letra', style: { '--i': i } }, c === ' ' ? ' ' : c))
      : titulo.nome);
}

/**
 * Mostra a revelação. Devolve uma Promise que termina quando a pessoa fecha.
 *   { nomeJogador, pontos, maximo, pct, titulo: { nome, cor, efeito }, rotuloBotao }
 */
export function revelarTitulo({ nomeJogador = 'Jogador', pontos = 0, maximo = 0, pct = 0, titulo, rotuloBotao = 'Continuar' }) {
  return new Promise((resolver) => {
    const numeroPct = el('span', { class: 'tt-pct-numero' }, '0');
    const suspense = el('div', { class: 'tt-suspense' },
      el('div', { class: 'tt-chamada' }, nomeJogador, el('br'), 'seu título é...'),
      el('div', { class: 'tt-pct' }, numeroPct, '%'),
      el('div', { class: 'tt-pontos' }, `${formatarPontos(pontos)} de ${formatarPontos(maximo)} pontos possíveis`),
    );
    const palco = el('div', { class: 'tt-palco' });
    const botao = el('button', { class: 'botao tt-continuar', onclick: () => fechar() }, rotuloBotao);
    const overlay = el('div', { class: `titulo-overlay efeito-${titulo.efeito}`, style: estiloCores(titulo.cor) }, suspense, palco, botao);
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('visivel'));

    // 1) Suspense: tambor + porcentagem contando
    tocarSom('tambor');
    const duracaoSuspense = 2400;
    const t0 = performance.now();
    const contar = (agora) => {
      const t = Math.min(1, (agora - t0) / duracaoSuspense);
      numeroPct.textContent = String(Math.round(pct * (1 - Math.pow(1 - t, 2))));
      if (t < 1 && overlay.isConnected) requestAnimationFrame(contar);
    };
    requestAnimationFrame(contar);

    // 2) Revelação
    const extraSupremo = titulo.efeito === 'supremo' ? 1100 : 0;   // o Imperador tem um "apagão" antes
    const timers = [];
    timers.push(setTimeout(() => {
      overlay.classList.add('revelando');
      if (titulo.efeito === 'supremo') tocarSom('titulo_supremo');
    }, duracaoSuspense));
    timers.push(setTimeout(() => {
      palco.append(...camadasDoEfeito(titulo.efeito),
        el('div', { class: 'tt-centro' },
          titulo.efeito === 'divino' ? el('div', { class: 'tt-halo' }) : null,
          titulo.efeito === 'dourado' || titulo.efeito === 'supremo' ? el('div', { class: 'tt-coroa' }, '♛') : null,
          nomeDoTitulo(titulo),
          el('div', { class: 'tt-info' }, `${pct}% · ${formatarPontos(pontos)} pontos`),
        ));
      overlay.classList.add('revelado');
      if (titulo.efeito !== 'supremo') tocarSom('titulo_' + titulo.efeito);
    }, duracaoSuspense + extraSupremo));
    timers.push(setTimeout(() => botao.classList.add('visivel'), duracaoSuspense + extraSupremo + 2200));

    const tirarEsc = registrarAtalho('Escape', () => fechar());
    function fechar() {
      timers.forEach(clearTimeout);
      tirarEsc();
      overlay.classList.add('saindo');
      setTimeout(() => { overlay.remove(); resolver(); }, 400);
    }
  });
}
