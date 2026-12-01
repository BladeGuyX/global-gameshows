// Item "ligar": caixa que o jogador liga com outra (o apresentador clica numa
// caixa e depois na outra; clicar no mesmo par de novo desfaz).
// Caixas do mesmo "grupo" têm a mesma cor e não podem ser ligadas entre si.
// "ligaCom": [ids] = com quais caixas esta deve ser ligada (a resposta certa).
// Ao revelar: ligações certas ficam verdes, erradas vermelhas, e as que faltaram
// aparecem tracejadas.
import { el } from '../../app.js';
import { preencherTexto } from './texto.js';

export default {
  nome: 'ligar',
  rotulo: 'Caixa de ligar',
  icone: '🔗',
  criar: () => ({ texto: 'Caixa', tamanho: 3.6, l: 22, a: 12, ligaCom: [] }),
  campos: [
    { nome: 'texto', rotulo: 'Texto', tipo: 'textoLongo', linhas: 2 },
    { nome: 'midia', rotulo: 'Imagem (opcional)', tipo: 'midia', aceita: 'image/*' },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 3.6, passo: 0.2 },
    // "grupo" e "ligaCom" são editados por um painel próprio no editor
  ],
  renderizar(caixa, item, ctx) {
    const grupo = (ctx.grupos || []).find((g) => g.id === item.grupo);
    const raiz = el('div', {
      class: 'it-ligar' + (grupo ? ' com-grupo' : ''),
      style: { '--tam': item.tamanho ?? 3.6, '--cor-grupo': grupo?.cor || null },
    },
      item.midiaUrl ? el('img', { src: item.midiaUrl, alt: '', draggable: false }) : null,
      item.texto ? el('span', { class: 'it-ligar-texto' }, preencherTexto(item.texto, ctx.textos)) : null,
    );
    caixa.append(raiz);
    ctx.ligacoes?.registrar(item, raiz);
    if (ctx.modo === 'jogo') raiz.addEventListener('click', (e) => { e.stopPropagation(); ctx.ligacoes?.clicar(item.id); });
    return {};
  },
};
