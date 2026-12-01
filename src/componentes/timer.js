// =====================================================================
// Timer de pergunta (campo "timer" no JSON, em segundos; 0 = sem timer).
//
// Começa sozinho logo depois que a pergunta abre. Clique nele para
// pausar/continuar; botão ⟲ reinicia. Nos últimos 5 segundos faz "tic",
// e ao zerar toca o som de tempo esgotado.
// =====================================================================
import { el } from '../app.js';
import { tocarSom } from '../sons.js';

export function criarTimer(container, segundos, { iniciarEmMs = 900 } = {}) {
  let restante = segundos * 1000;
  let rodando = false;
  let ultimo = 0;
  let quadro = null;
  let ultimoTic = Math.ceil(restante / 1000);

  const numero = el('span', { class: 'timer-numero' }, String(segundos));
  const barra = el('div', { class: 'timer-barra' }, el('div', { class: 'timer-preenchimento' }));
  const raiz = el('div', { class: 'timer', title: 'Clique para pausar/continuar' },
    el('button', { class: 'timer-corpo', onclick: () => (rodando ? pausar() : continuar()) }, numero, barra),
    el('button', { class: 'timer-reiniciar botao-icone', title: 'Reiniciar timer', onclick: reiniciar }, '⟲'),
  );
  container.append(raiz);

  function desenhar() {
    const s = Math.ceil(restante / 1000);
    numero.textContent = String(s);
    raiz.style.setProperty('--progresso', String(restante / (segundos * 1000)));
    raiz.classList.toggle('urgente', restante > 0 && s <= 5);
    raiz.classList.toggle('esgotado', restante <= 0);
    raiz.classList.toggle('pausado', !rodando && restante > 0);
  }

  function passo(agora) {
    if (!rodando) return;
    restante = Math.max(0, restante - (agora - ultimo));
    ultimo = agora;
    const s = Math.ceil(restante / 1000);
    if (s !== ultimoTic) {
      ultimoTic = s;
      if (s <= 5 && s > 0) tocarSom('tick');
    }
    if (restante <= 0) {
      rodando = false;
      tocarSom('tempo_esgotado');
    }
    desenhar();
    if (rodando) quadro = requestAnimationFrame(passo);
  }

  function continuar() {
    if (restante <= 0) return;
    rodando = true;
    ultimo = performance.now();
    quadro = requestAnimationFrame(passo);
    desenhar();
  }
  function pausar() {
    rodando = false;
    cancelAnimationFrame(quadro);
    desenhar();
  }
  function reiniciar() {
    pausar();
    restante = segundos * 1000;
    ultimoTic = segundos;
    continuar();
  }

  desenhar();
  const inicio = setTimeout(continuar, iniciarEmMs);

  return {
    parar: () => { clearTimeout(inicio); pausar(); },
    destruir: () => { clearTimeout(inicio); pausar(); raiz.remove(); },
  };
}
