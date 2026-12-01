// Item "oculta": caixa com o conteúdo escondido. O apresentador clica nela
// para revelar (vira como uma carta). Pode revelar sozinha junto com a resposta.
import { el } from '../../app.js';
import { preencherTexto } from './texto.js';
import { tocarSom } from '../../sons.js';

export default {
  nome: 'oculta',
  rotulo: 'Caixa oculta (revela ao clicar)',
  icone: '🎴',
  criar: () => ({ texto: 'Conteúdo escondido', capa: '?', tamanho: 4, l: 24, a: 22 }),
  campos: [
    { nome: 'texto', rotulo: 'Conteúdo (texto)', tipo: 'textoLongo', linhas: 2 },
    { nome: 'midia', rotulo: 'Conteúdo (imagem, opcional)', tipo: 'midia', aceita: 'image/*' },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 4, passo: 0.2 },
    { nome: 'capa', rotulo: 'Texto da capa (antes de revelar)', tipo: 'texto', padrao: '?' },
    { nome: 'corCapa', rotulo: 'Cor da capa', tipo: 'cor', padrao: '#3b1fa3' },
    { nome: 'revelarComResposta', rotulo: 'Revelar sozinha junto com a resposta', tipo: 'booleano' },
  ],
  renderizar(caixa, item, ctx) {
    const frente = el('div', { class: 'it-oculta-capa', style: { background: item.corCapa || null } }, el('span', {}, item.capa ?? '?'));
    const verso = el('div', { class: 'it-oculta-conteudo' },
      item.midiaUrl ? el('img', { src: item.midiaUrl, alt: '', draggable: false }) : null,
      item.texto ? el('span', { class: 'it-oculta-texto' }, preencherTexto(item.texto, ctx.textos)) : null);
    const carta = el('div', { class: 'it-oculta' + (ctx.modo === 'editor' ? ' no-editor' : ''), style: { '--tam': item.tamanho ?? 4 } },
      el('div', { class: 'it-oculta-giro' }, frente, verso));
    if (ctx.modo === 'editor') carta.append(el('span', { class: 'it-selo' }, '🎴 oculta'));
    caixa.append(carta);

    const virar = (aberta) => {
      carta.classList.toggle('aberta', aberta);
      if (aberta) tocarSom('revelar');
    };
    if (ctx.modo === 'jogo') {
      carta.addEventListener('click', (e) => { e.stopPropagation(); virar(!carta.classList.contains('aberta')); });
      if (ctx.somenteVer) carta.classList.add('aberta');
    }
    return {
      revelar() { if (item.revelarComResposta && !carta.classList.contains('aberta')) virar(true); },
      abrir() { if (!carta.classList.contains('aberta')) virar(true); },   // usada pela caixa de pagamento
    };
  },
};
