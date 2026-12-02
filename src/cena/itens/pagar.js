// Item "pagar" (caixa de pagamento): ao clicar, abre uma janela para escolher
// o jogador que paga o valor. Depois de pagar, executa as AÇÕES da caixa:
//   "acoes": [ { "tipo": "revelar", "alvo": "<id de uma caixa oculta>" },
//              { "tipo": "apagar",  "alvo": "<id de qualquer item>" },
//              { "tipo": "mostrar", "alvo": "<id de um item que começa invisível>" },
//              { "tipo": "revelarMais", "alvo": "<id de uma imagem com efeito>" } ]
//   ("revelarMais": a imagem perde os botões Começar/Revelar mais; cada pagamento revela "quanto" %, padrão 20)
// "valor": quanto custa · "repetir": true = pode ser paga mais de uma vez.
// "premio": true → vira CAIXA DE PRÊMIO: em vez de cobrar, DÁ "valor" pontos a quem o apresentador
//   escolher ao clicar (as ações também rodam). "repetir" vale igual (reutilizável ou não).
import { el, formatarPontos } from '../../app.js';
import { preencherTexto } from './texto.js';

export const TIPOS_DE_ACAO = [
  ['revelar', 'Revelar caixa oculta'],
  ['apagar', 'Apagar item'],
  ['mostrar', 'Mostrar item (que começa invisível)'],
  ['revelarMais', 'Revelar mais da imagem (borrado/pixelado/zoom)'],
];
// Só na caixa de digitação (modo senha): dar pontos a um jogador escolhido na hora
export const ACAO_PONTOS = ['pontos', 'Dar pontos a um jogador (escolhido na hora)'];

export default {
  nome: 'pagar',
  rotulo: 'Caixa de pagamento',
  icone: '💰',
  criar: () => ({ texto: 'Comprar dica', valor: 200, tamanho: 3.6, l: 26, a: 14, acoes: [] }),
  campos: [
    { nome: 'texto', rotulo: 'Texto', tipo: 'textoLongo', linhas: 2 },
    { nome: 'premio', rotulo: '🏆 Caixa de prêmio (dá os pontos em vez de cobrar)', tipo: 'booleano' },
    { nome: 'valor', rotulo: 'Valor (pontos que paga, ou que ganha se for prêmio)', tipo: 'numero', padrao: 200, passo: 50 },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 3.6, passo: 0.2 },
    { nome: 'repetir', rotulo: 'Reutilizável (pode ser usada mais de uma vez)', tipo: 'booleano' },
    // "acoes" é editado por um painel próprio no editor
  ],
  renderizar(caixa, item, ctx) {
    const valor = Number(item.valor ?? 200);
    const status = el('span', { class: 'it-pagar-status' });
    const premio = !!item.premio;
    const raiz = el('div', { class: 'it-pagar' + (premio ? ' premio' : ''), style: { '--tam': item.tamanho ?? 3.6 } },
      el('span', { class: 'it-pagar-texto' }, preencherTexto(item.texto ?? '', ctx.textos)),
      el('span', { class: 'it-pagar-preco' }, premio ? '🏆 +' + formatarPontos(valor) : '💰 ' + formatarPontos(valor)),
      status);
    caixa.append(raiz);
    if (ctx.modo === 'editor' && (item.acoes || []).length) raiz.append(el('span', { class: 'it-selo' }, `⚡ ${item.acoes.length} ação(ões)`));

    let ocupado = false;
    if (ctx.modo === 'jogo') {
      raiz.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (ocupado || raiz.classList.contains('pago')) return;
        ocupado = true;
        try {
          // prêmio: escolhe quem GANHA os pontos; pagamento: escolhe quem paga
          const quem = premio ? await ctx.aoDarPontos?.(valor, item) : await ctx.aoPagar?.(item);
          if (!quem) return;
          status.textContent = premio ? `🏆 ${quem.nome} ganhou` : `✔ ${quem.nome} pagou`;
          raiz.classList.remove('acabou-de-pagar'); void raiz.offsetWidth; raiz.classList.add('acabou-de-pagar');
          if (!item.repetir) raiz.classList.add('pago');
          for (const acao of item.acoes || []) ctx.executarAcao?.(acao);
        } finally {
          ocupado = false;
        }
      });
    }
    return {};
  },
};
