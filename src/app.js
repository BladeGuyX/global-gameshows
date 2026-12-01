// =====================================================================
// Contexto compartilhado do app + navegação entre telas.
//
// Cada tela é registrada com registrarTela(nome, { mostrar, esconder }).
// Para trocar de tela: irPara('tabuleiro'), irPara('inicio'), etc.
// =====================================================================

export const app = {
  gameshow: null,      // gameshow carregado (normalizado pelo carregador)
  telaAtual: null,     // nome da tela visível
  modoTeste: false,    // true quando o editor abre "testar esta pergunta"
};

const telas = new Map();

export function registrarTela(nome, tela) {
  telas.set(nome, tela);
}

export async function irPara(nome, params = {}) {
  const anterior = telas.get(app.telaAtual);
  if (anterior?.esconder) await anterior.esconder();
  const tela = telas.get(nome);
  if (!tela) throw new Error('Tela desconhecida: ' + nome);
  app.telaAtual = nome;
  document.body.dataset.tela = nome;
  // Marca "em transição" por um instante: as animações de entrada só tocam nesse momento
  // (re-desenhar a mesma tela, ex.: escolher uma cor, não repete a animação).
  document.body.dataset.transicao = '';
  clearTimeout(irPara.timer);
  irPara.timer = setTimeout(() => delete document.body.dataset.transicao, 1200);
  await tela.mostrar(params);
}

/** Atalho para criar elementos HTML: el('div', { class: 'x', onclick }, filhos...) */
export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') elemento.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      // setProperty aceita também variáveis CSS (ex.: '--cor-jogador').
      for (const [prop, valor] of Object.entries(v)) {
        if (valor !== undefined && valor !== null) elemento.style.setProperty(prop.startsWith('--') ? prop : prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()), String(valor));
      }
    }
    else if (k === 'html') elemento.innerHTML = v;
    // "value" e "checked" precisam ir na propriedade (textarea/select ignoram o atributo)
    else if (k === 'value' || k === 'checked') elemento[k] = v;
    else if (k in elemento && typeof v !== 'string') elemento[k] = v;
    else elemento.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    elemento.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return elemento;
}

/** Formata pontos: 1500 → "1.500" */
export function formatarPontos(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}
