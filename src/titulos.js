// =====================================================================
// Títulos do MODO SOLO (quando joga só 1 pessoa).
//
// No fim do jogo o jogador recebe um título conforme a PORCENTAGEM que fez
// do máximo de pontos possível do gameshow.
//
// Cada gameshow pode ter os próprios títulos no gameshow.json:
//   "titulosSolo": [
//     { "nome": "Escória", "minimo": 0,  "cor": "#7a4a24", "efeito": "apagado" },
//     { "nome": "NPC",     "minimo": 16, "cor": "#9a9aa5", "efeito": "simples" },
//     ...
//   ]
//   "minimo" = porcentagem (arredondada) a partir da qual o título é dado.
//   "efeito" = estilo da revelação (veja EFEITOS abaixo).
//
// Máximo de pontos: calculado sozinho (soma de todas as perguntas, com
// multiplicadores de "dobro"; apostas não entram), ou definido à mão com
//   "pontuacaoMaxima": 12000
// =====================================================================

export const EFEITOS = [
  ['apagado', 'Apagado (decadente)'],
  ['simples', 'Simples'],
  ['metalico', 'Metálico com brilho'],
  ['dourado', 'Dourado reluzente'],
  ['divino', 'Divino (luz, halo e partículas)'],
  ['supremo', 'Supremo (tremor, raios e chamas)'],
];

export const TITULOS_PADRAO = [
  { nome: 'Escória', minimo: 0, cor: '#8a5a2b', efeito: 'apagado' },
  { nome: 'NPC', minimo: 16, cor: '#9a9aa5', efeito: 'simples' },
  { nome: 'Guerreiro', minimo: 41, cor: '#c9d3e0', efeito: 'metalico' },
  { nome: 'Monarca', minimo: 61, cor: '#ffc83d', efeito: 'dourado' },
  { nome: 'Deus', minimo: 76, cor: '#ffffff', efeito: 'divino' },
  { nome: 'Imperador Absoluto', minimo: 91, cor: '#ff1a1a', efeito: 'supremo' },
];

/** Títulos do gameshow (ou os padrão), ordenados do menor para o maior. */
export function titulosDo(bruto) {
  const lista = Array.isArray(bruto?.titulosSolo) && bruto.titulosSolo.length ? bruto.titulosSolo : TITULOS_PADRAO;
  return lista
    .map((t) => ({ nome: t.nome || '???', minimo: Number(t.minimo) || 0, cor: t.cor || '#ffffff', efeito: t.efeito || 'simples' }))
    .sort((a, b) => a.minimo - b.minimo);
}

/** Máximo de pontos calculado automaticamente (sem apostas). */
export function maximoCalculado(bruto) {
  let total = 0;
  const valores = bruto?.valores || [];
  for (const cat of bruto?.categorias || []) {
    (cat.perguntas || []).forEach((p, li) => {
      if (!p) return;
      let pontos = Number(p.pontos ?? valores[li] ?? (li + 1) * 100) || 0;
      if (p.especial?.tipo === 'dobro') pontos *= Number(p.especial.multiplicador || 2);
      total += Math.max(0, pontos);
    });
  }
  if (bruto?.final && bruto.final.regra === 'pontos_fixos') total += Math.max(0, Number(bruto.final.pontos) || 0);
  return total;
}

/** Máximo usado de verdade: o definido à mão ou o calculado. */
export function pontuacaoMaxima(bruto) {
  const manual = Number(bruto?.pontuacaoMaxima);
  return manual > 0 ? manual : maximoCalculado(bruto);
}

/** Porcentagem (inteira, mínimo 0) de pontos em relação ao máximo. */
export function porcentagem(pontos, maximo) {
  if (!maximo || maximo <= 0) return 0;
  return Math.max(0, Math.round((pontos / maximo) * 100));
}

/** Título correspondente a uma porcentagem. */
export function tituloPara(pct, titulos) {
  let escolhido = titulos[0];
  for (const t of titulos) if (pct >= t.minimo) escolhido = t;
  return escolhido;
}
