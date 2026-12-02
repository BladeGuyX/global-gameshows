// Item "texto": qualquer texto no palco. O "visual" escolhe um estilo pronto
// (etiqueta rosa da categoria, valor amarelo, resposta brilhante...).
// Aceita {categoria} e {valor} dentro do texto.
//
// Formatação de só UMA PARTE do texto: "estilos" é uma lista de trechos, contados em letras do "texto":
//   "estilos": [ { "de": 0, "ate": 5, "cor": "#ff0000", "fundo": "#000000", "fonte": "titulo",
//                  "escala": 1.5, "negrito": true, "italico": true, "sublinhado": true } ]
// ("de" é a primeira letra, contando do 0; "ate" é onde o trecho termina, sem incluir.)
// O editor cria isso: entre no texto, selecione com o mouse e use a barra que aparece.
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

// ---------- Trechos com formatação própria ----------
const PROPRIEDADES = ['cor', 'fundo', 'fonte', 'escala', 'negrito', 'italico', 'sublinhado'];

/** Só as propriedades de formatação que têm valor. */
function soFormato(e) {
  const f = {};
  for (const p of PROPRIEDADES) if (e[p] !== undefined && e[p] !== null && e[p] !== '' && e[p] !== false) f[p] = e[p];
  return f;
}

/** Uma formatação por letra do texto (lista do mesmo tamanho do texto). */
function formatoPorLetra(texto, estilos) {
  const letras = Array.from({ length: texto.length }, () => ({}));
  for (const e of estilos || []) {
    for (let i = Math.max(0, e.de | 0); i < Math.min(texto.length, e.ate | 0); i++) Object.assign(letras[i], soFormato(e));
  }
  return letras;
}

/** Junta letras vizinhas com a mesma formatação de volta em trechos { de, ate, ... }. */
function juntarTrechos(letras) {
  const lista = [];
  letras.forEach((f, i) => {
    const chave = JSON.stringify(f);
    const ultimo = lista[lista.length - 1];
    if (ultimo && ultimo.chave === chave && ultimo.ate === i) ultimo.ate = i + 1;
    else lista.push({ chave, de: i, ate: i + 1, ...f });
  });
  return lista.filter((t) => t.chave !== '{}').map(({ chave, ...t }) => t);
}

/**
 * Muda a formatação das letras de "de" até "ate". "mudanca":
 *   { cor: '#f00' }          → aplica; { cor: null } → tira
 *   { negrito: 'alternar' }  → liga, ou desliga se o trecho todo já estiver
 *   { escala: 'maior' | 'menor' } → aumenta/diminui a letra do trecho
 *   { limpar: true }         → tira toda a formatação do trecho
 * Devolve a lista nova de estilos.
 */
export function aplicarEstilo(texto, estilos, de, ate, mudanca) {
  const letras = formatoPorLetra(texto, estilos);
  const trecho = letras.slice(de, ate);
  for (const [p, v] of Object.entries(mudanca)) {
    if (p === 'limpar') { for (let i = de; i < ate; i++) letras[i] = {}; continue; }
    const todasTem = trecho.length > 0 && trecho.every((f) => f[p]);
    for (let i = de; i < ate; i++) {
      const f = letras[i];
      let novo = v;
      if (v === 'alternar') novo = !todasTem;
      if (v === 'maior' || v === 'menor') novo = Math.round((f.escala || 1) * (v === 'maior' ? 1.2 : 1 / 1.2) * 100) / 100;
      if (novo === null || novo === false || novo === '' || (p === 'escala' && Math.abs(novo - 1) < 0.01)) delete f[p];
      else f[p] = novo;
    }
  }
  return juntarTrechos(letras);
}

/**
 * O texto mudou de "antigo" para "novo": ajusta os trechos para continuarem nas mesmas palavras.
 * Letras novas ficam com a formatação da letra antes delas.
 */
export function ajustarEstilos(estilos, antigo, novo) {
  if (!estilos?.length || antigo === novo) return estilos;
  antigo = String(antigo ?? '');
  novo = String(novo ?? '');
  const letras = formatoPorLetra(antigo, estilos);
  // Pula o começo e o fim iguais; no meio, compara letra a letra (maior sequência em comum)
  let inicio = 0;
  while (inicio < antigo.length && inicio < novo.length && antigo[inicio] === novo[inicio]) inicio++;
  let fim = 0;
  while (fim < antigo.length - inicio && fim < novo.length - inicio && antigo[antigo.length - 1 - fim] === novo[novo.length - 1 - fim]) fim++;
  const a = antigo.slice(inicio, antigo.length - fim);
  const b = novo.slice(inicio, novo.length - fim);
  const meio = Array(b.length).fill(null);     // formato de cada letra nova do meio (null = letra nova)
  if (a.length * b.length <= 4_000_000) {
    const tabela = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        tabela[i][j] = a[i] === b[j] ? tabela[i + 1][j + 1] + 1 : Math.max(tabela[i + 1][j], tabela[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { meio[j] = letras[inicio + i]; i++; j++; }
      else if (tabela[i + 1][j] >= tabela[i][j + 1]) i++;
      else j++;
    }
  }
  // letras novas ficam com o formato da letra antes delas
  let anterior = inicio > 0 ? letras[inicio - 1] : {};
  for (let k = 0; k < meio.length; k++) meio[k] = meio[k] ? (anterior = meio[k]) : { ...anterior };
  return juntarTrechos([...letras.slice(0, inicio), ...meio, ...letras.slice(antigo.length - fim)]);
}

/** Cria os pedaços do texto (com as formatações dos trechos). "textos" troca {categoria}/{valor}. */
export function montarTrechos(texto, estilos, textos = null) {
  texto = String(texto ?? '');
  const preencher = (t) => (textos ? preencherTexto(t, textos) : t);
  if (!estilos?.length) return [preencher(texto)];
  const pedacos = [];
  let pos = 0;
  for (const t of [...estilos].sort((a, b) => a.de - b.de)) {
    const de = Math.max(pos, t.de | 0);
    const ate = Math.min(texto.length, t.ate | 0);
    if (ate <= de) continue;
    if (de > pos) pedacos.push(preencher(texto.slice(pos, de)));
    pedacos.push(el('span', {
      class: 'trecho' + (t.fonte ? ' fonte-' + t.fonte : '') + (t.negrito ? ' negrito' : '') + (t.italico ? ' italico' : '') + (t.sublinhado ? ' sublinhado' : ''),
      style: { color: t.cor || null, backgroundColor: t.fundo || null, fontSize: t.escala ? t.escala + 'em' : null },
    }, preencher(texto.slice(de, ate))));
    pos = ate;
  }
  if (pos < texto.length) pedacos.push(preencher(texto.slice(pos)));
  return pedacos;
}

export default {
  nome: 'texto',
  rotulo: 'Texto',
  icone: '📝',
  criar: () => ({ texto: 'Novo texto', visual: 'livre', tamanho: 5, l: 50, a: 14 }),
  campos: [
    { nome: 'texto', rotulo: 'Texto', tipo: 'textoLongo', linhas: 3, ajuda: '{categoria} e {valor} viram o nome da categoria e o valor do quadrado. Para mudar cor/fonte de SÓ UMA PARTE: clique no texto no palco, selecione a parte com o mouse e use a barra que aparece.' },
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
    const cru = ctx.modo === 'editor' && ctx.textoCru;
    const conteudo = el('span', { class: 'it-texto-conteudo' }, montarTrechos(item.texto, item.estilos, cru ? null : ctx.textos));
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
