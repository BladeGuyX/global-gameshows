// Item "multipla": alternativas A, B, C... O apresentador clica na que o
// jogador escolheu; ao revelar, as corretas ficam verdes e a escolhida errada, vermelha.
//   "alternativas": ["Goku", "Vegeta", ...]
//   "correta": "B"  ·  2  ·  "Vegeta"  ·  ["A", "C"] (várias corretas)
import { el } from '../../app.js';
import { tocarSom } from '../../sons.js';

const LETRAS = 'ABCDEFGH';

function umIndice(c, alts) {
  if (typeof c === 'number') return c - 1;
  if (typeof c !== 'string') return -1;
  const t = c.trim();
  if (/^[A-Ha-h]$/.test(t)) return LETRAS.indexOf(t.toUpperCase());
  if (/^\d+$/.test(t)) return Number(t) - 1;
  return alts.findIndex((a) => String(a).trim().toLowerCase() === t.toLowerCase());
}

/** Índices (0, 1, 2...) das alternativas corretas. */
export function indicesCorretas(item) {
  const alts = item.alternativas || [];
  let c = item.correta;
  if (typeof c === 'string' && /^\s*[A-Ha-h](\s*,\s*[A-Ha-h])+\s*$/.test(c)) c = c.split(',');
  const lista = Array.isArray(c) ? c : [c];
  return [...new Set(lista.map((x) => umIndice(x, alts)).filter((i) => i >= 0 && i < alts.length))];
}

export default {
  nome: 'multipla',
  rotulo: 'Múltipla escolha',
  icone: '🔠',
  criar: () => ({ alternativas: ['', '', '', ''], colunas: 2, tamanho: 3.4, l: 88, a: 30 }),
  campos: [
    { nome: 'alternativas', rotulo: 'Alternativas', tipo: 'alternativas' },
    { nome: 'colunas', rotulo: 'Colunas', tipo: 'select', padrao: '2', opcoes: [['1', '1 coluna'], ['2', '2 colunas'], ['3', '3 colunas'], ['4', '4 colunas']] },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 3.4, passo: 0.2 },
  ],
  renderizar(caixa, item, ctx) {
    const alts = item.alternativas || [];
    const corretas = indicesCorretas(item);
    let escolhida = null;
    let revelado = false;
    const botoes = alts.map((texto, i) => el('button', {
      class: 'alternativa' + (ctx.modo === 'editor' && corretas.includes(i) ? ' marcada-correta' : ''),
      style: { '--i': i },
      onclick: (e) => {
        if (ctx.modo !== 'jogo' || revelado) return;
        e.stopPropagation();
        escolhida = escolhida === i ? null : i;
        botoes.forEach((b, k) => b.classList.toggle('escolhida', k === escolhida));
        tocarSom('clique');
      },
    }, el('span', { class: 'alternativa-letra' }, LETRAS[i]), el('span', { class: 'alternativa-texto' }, texto || '…')));
    caixa.append(el('div', { class: 'it-multipla', style: { '--colunas': Number(item.colunas || 2), '--tam': item.tamanho ?? 3.4 } }, botoes));
    return {
      revelar() {
        revelado = true;
        botoes.forEach((b, i) => {
          b.classList.toggle('correta', corretas.includes(i));
          b.classList.toggle('errada', i === escolhida && !corretas.includes(i));
          b.classList.toggle('apagada', !corretas.includes(i) && i !== escolhida);
        });
      },
    };
  },
};
