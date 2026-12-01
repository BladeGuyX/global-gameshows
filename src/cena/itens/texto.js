// Item "texto": qualquer texto no palco. O "visual" escolhe um estilo pronto
// (etiqueta rosa da categoria, valor amarelo, resposta brilhante...).
// Aceita {categoria} e {valor} dentro do texto.
import { el } from '../../app.js';

export const VISUAIS = [
  ['livre', 'Simples'],
  ['pergunta', 'Pergunta (grande, branco)'],
  ['resposta', 'Resposta (amarelo brilhante)'],
  ['etiqueta', 'Etiqueta (faixa rosa, como a categoria)'],
  ['valor', 'Número grande (como o valor)'],
  ['rotulo-resposta', 'Faixa amarela (como "RESPOSTA")'],
  ['caixa', 'Caixa (painel com fundo)'],
];

const ALINHAR = { esquerda: 'flex-start', centro: 'center', direita: 'flex-end' };
const VERTICAL = { topo: 'flex-start', meio: 'center', base: 'flex-end' };

/** Troca {categoria} e {valor} pelos textos reais. */
export function preencherTexto(texto, textos = {}) {
  return String(texto ?? '').replace(/\{(categoria|valor)\}/g, (_, nome) => textos[nome] ?? '');
}

export default {
  nome: 'texto',
  rotulo: 'Texto',
  icone: '📝',
  criar: () => ({ texto: 'Novo texto', visual: 'livre', tamanho: 5, l: 50, a: 14 }),
  campos: [
    { nome: 'texto', rotulo: 'Texto', tipo: 'textoLongo', linhas: 3, ajuda: '{categoria} e {valor} viram o nome da categoria e o valor do quadrado.' },
    { nome: 'visual', rotulo: 'Estilo', tipo: 'select', padrao: 'livre', sempreGravar: true, opcoes: VISUAIS },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 5, passo: 0.2 },
    { nome: 'alinhamento', rotulo: 'Alinhamento', tipo: 'select', padrao: 'centro', opcoes: [['esquerda', 'Esquerda'], ['centro', 'Centro'], ['direita', 'Direita']] },
    { nome: 'vertical', rotulo: 'Posição vertical do texto', tipo: 'select', padrao: 'meio', opcoes: [['topo', 'Em cima'], ['meio', 'No meio'], ['base', 'Embaixo']] },
    { nome: 'fonte', rotulo: 'Fonte', tipo: 'select', padrao: '', opcoes: [['', 'Do estilo'], ['titulo', 'Títulos (mangá)'], ['numero', 'Números (condensada)'], ['texto', 'Texto (arredondada)']] },
    { nome: 'cor', rotulo: 'Cor do texto', tipo: 'cor', padrao: '#ffffff', ajuda: 'Vazio = cor do estilo' },
    { nome: 'fundo', rotulo: 'Cor de fundo', tipo: 'cor', padrao: '#000000', ajuda: 'Vazio = sem fundo (ou o do estilo)' },
    { nome: 'negrito', rotulo: 'Negrito', tipo: 'booleano' },
  ],
  renderizar(caixa, item, ctx) {
    const texto = ctx.modo === 'editor' && ctx.textoCru ? item.texto : preencherTexto(item.texto, ctx.textos);
    const conteudo = el('span', { class: 'it-texto-conteudo' }, texto);
    const raiz = el('div', {
      class: `it-texto visual-${item.visual || 'livre'}${item.fonte ? ' fonte-' + item.fonte : ''}${item.negrito ? ' negrito' : ''}`,
      style: {
        '--tam': item.tamanho ?? 5,
        justifyContent: ALINHAR[item.alinhamento] || 'center',
        alignItems: VERTICAL[item.vertical] || 'center',
        textAlign: item.alinhamento === 'esquerda' ? 'left' : item.alinhamento === 'direita' ? 'right' : 'center',
        color: item.cor || null,
        '--fundo-texto': item.fundo || null,
      },
    }, conteudo);
    if (item.fundo) raiz.classList.add('com-fundo');
    caixa.append(raiz);
    return { conteudo };
  },
};
