// =====================================================================
// Janelas (modais) simples: confirmar, avisar e conteúdo personalizado.
// Todas devolvem uma Promise, então dá para usar com await.
// =====================================================================
import { el } from '../app.js';
import { registrarAtalho } from '../atalhos.js';

let modalAberto = null;

/** Abre um modal com conteúdo livre. Devolve { fechar, elemento, resultado (Promise) } */
export function abrirModal({ titulo, conteudo, botoes = [], classe = '', fecharComEsc = true }) {
  let resolver;
  const resultado = new Promise((r) => (resolver = r));

  const caixa = el('div', { class: 'modal ' + classe, role: 'dialog' },
    titulo ? el('h2', { class: 'modal-titulo' }, titulo) : null,
    el('div', { class: 'modal-conteudo' }, conteudo),
    botoes.length ? el('div', { class: 'modal-botoes' },
      botoes.map((b) => el('button', {
        class: 'botao ' + (b.classe || ''),
        onclick: () => fechar(b.valor),
      }, b.texto))) : null,
  );
  const fundo = el('div', { class: 'modal-fundo', onmousedown: (e) => { if (e.target === fundo && fecharComEsc) fechar(null); } }, caixa);
  document.body.append(fundo);
  requestAnimationFrame(() => fundo.classList.add('visivel'));

  const anterior = modalAberto;
  const tirarEsc = registrarAtalho('Escape', () => { if (fecharComEsc) fechar(null); });
  modalAberto = { fechar };

  function fechar(valor) {
    tirarEsc();
    modalAberto = anterior;
    fundo.classList.remove('visivel');
    setTimeout(() => fundo.remove(), 200);
    resolver(valor);
  }

  // Foca o primeiro campo ou botão principal.
  setTimeout(() => (caixa.querySelector('input, textarea, select') || caixa.querySelector('.principal'))?.focus(), 50);
  return { fechar, elemento: caixa, resultado };
}

export function confirmar(texto, { titulo = 'Tem certeza?', sim = 'Sim', nao = 'Cancelar', perigo = false } = {}) {
  return abrirModal({
    titulo,
    conteudo: el('p', {}, texto),
    botoes: [
      { texto: nao, valor: false },
      { texto: sim, valor: true, classe: 'principal' + (perigo ? ' perigo' : '') },
    ],
  }).resultado.then((v) => v === true);
}

export function avisar(texto, titulo = 'Aviso') {
  return abrirModal({ titulo, conteudo: el('p', {}, texto), botoes: [{ texto: 'OK', valor: true, classe: 'principal' }] }).resultado;
}

export function temModalAberto() {
  return !!modalAberto;
}
