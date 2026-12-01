// =====================================================================
// Tipo "multipla_escolha": mostra alternativas e destaca a correta ao revelar.
//
// Campos no JSON:
//   "alternativas": ["Goku", "Vegeta", "Gohan", "Piccolo"]   (2 a 6 opções)
//   "correta": "B"        a correta, de um destes jeitos:
//                           - a letra ("A", "B", "C"...)
//                           - o número (1 = primeira)
//                           - o próprio texto da alternativa ("Vegeta")
//                         Mais de uma correta: ["A", "C"]  (ou "A, C")
//   "midia": "media/x.png"   (opcional) imagem acima das alternativas
//
// O apresentador pode clicar numa alternativa para marcar o que o jogador
// escolheu (fica destacada; se estiver errada, fica vermelha ao revelar).
// =====================================================================
import { el } from '../app.js';
import { elementoMidia } from '../telas/pergunta.js';
import { tocarSom } from '../sons.js';

const LETRAS = 'ABCDEFGH';

/** Converte UMA indicação de correta ("B", 2, "2" ou o texto) em índice (0, 1, 2...). */
function umIndice(c, alts) {
  if (typeof c === 'number') return c - 1;
  if (typeof c !== 'string') return -1;
  const t = c.trim();
  if (/^[A-Ha-h]$/.test(t)) return LETRAS.indexOf(t.toUpperCase());
  if (/^\d+$/.test(t)) return Number(t) - 1;
  return alts.findIndex((a) => String(a).trim().toLowerCase() === t.toLowerCase());
}

/**
 * Descobre os índices (0, 1, 2...) das alternativas corretas.
 * "correta" pode ser: "B" · 2 · "Vegeta" · ["A", "C"] · "A, C"
 */
export function indicesCorretas(pergunta) {
  const alts = pergunta.alternativas || [];
  let c = pergunta.correta;
  if (typeof c === 'string' && /^\s*[A-Ha-h](\s*,\s*[A-Ha-h])+\s*$/.test(c)) c = c.split(',');
  const lista = Array.isArray(c) ? c : [c];
  return [...new Set(lista.map((x) => umIndice(x, alts)).filter((i) => i >= 0 && i < alts.length))];
}

export default {
  nome: 'multipla_escolha',
  rotulo: 'Múltipla escolha',
  icone: '🔠',
  campos: [
    { nome: 'alternativas', rotulo: 'Alternativas', tipo: 'alternativas' },
    { nome: 'midia', rotulo: 'Imagem acima das alternativas (opcional)', tipo: 'midia', aceita: 'image/*' },
  ],
  renderizar(area, pergunta, ctx) {
    const alts = pergunta.alternativas || [];
    if (alts.length < 2) {
      area.append(el('div', { class: 'erro-tipo' }, 'Múltipla escolha precisa de pelo menos 2 "alternativas".'));
      return {};
    }
    const corretas = indicesCorretas(pergunta);
    let escolhida = null;

    if (pergunta.midiaUrl) area.append(el('div', { class: 'multipla-midia' }, elementoMidia(pergunta.midiaUrl, 'imagem-pergunta')));

    const botoes = alts.map((texto, i) => el('button', {
      class: 'alternativa',
      style: { '--i': i },
      onclick: () => {
        if (area.classList.contains('revelado')) return;
        escolhida = escolhida === i ? null : i;
        botoes.forEach((b, k) => b.classList.toggle('escolhida', k === escolhida));
        tocarSom('clique');
      },
    }, el('span', { class: 'alternativa-letra' }, LETRAS[i]), el('span', { class: 'alternativa-texto' }, texto)));

    area.append(el('div', { class: 'alternativas' + (alts.length > 4 ? ' muitas' : '') }, botoes));

    return {
      revelar() {
        area.classList.add('revelado');
        botoes.forEach((b, i) => {
          b.classList.toggle('correta', corretas.includes(i));
          b.classList.toggle('errada', i === escolhida && !corretas.includes(i));
          b.classList.toggle('apagada', !corretas.includes(i) && i !== escolhida);
        });
        if (!corretas.length) console.warn('Múltipla escolha sem "correta" válida:', pergunta);
      },
    };
  },
};
