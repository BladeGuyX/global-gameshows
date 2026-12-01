// =====================================================================
// Animação de anúncio em tela cheia (quadrado especial, pergunta final).
// Some sozinha depois de alguns segundos ou com um clique.
// =====================================================================
import { el } from '../app.js';
import { tocarSom } from '../sons.js';

/**
 * anunciar({ titulo, subtitulo, cor, duracaoMs, som })  → Promise (resolve ao terminar)
 */
export function anunciar({ titulo, subtitulo = '', cor = null, duracaoMs = 2600, som = 'especial' } = {}) {
  return new Promise((resolver) => {
    const letras = [...titulo].map((c, i) => el('span', { class: 'anuncio-letra', style: { '--i': i } }, c === ' ' ? ' ' : c));
    const caixa = el('div', { class: 'anuncio', style: cor ? { '--cor-anuncio': cor } : null },
      el('div', { class: 'anuncio-raios' }),
      el('div', { class: 'anuncio-faixa' }),
      el('div', { class: 'anuncio-conteudo' },
        el('div', { class: 'anuncio-titulo' }, letras),
        subtitulo ? el('div', { class: 'anuncio-subtitulo' }, subtitulo) : null,
        el('div', { class: 'anuncio-dica' }, 'clique para continuar'),
      ),
    );
    document.body.append(caixa);
    tocarSom(som);

    let feito = false;
    const terminar = () => {
      if (feito) return;
      feito = true;
      caixa.classList.add('saindo');
      setTimeout(() => { caixa.remove(); resolver(); }, 350);
    };
    caixa.addEventListener('click', terminar);
    setTimeout(terminar, duracaoMs);
  });
}
