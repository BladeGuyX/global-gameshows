// =====================================================================
// Atalhos de teclado do apresentador.
//
// Para adicionar um atalho novo, acrescente uma linha em ATALHOS abaixo
// ou chame registrarAtalho('tecla', funcao) de qualquer arquivo.
// Os nomes das teclas seguem event.key (ex.: 'Escape', 'f', ' ', 'ArrowRight').
// =====================================================================

const acoes = new Map();   // tecla → lista de funções (a última registrada tem prioridade)

export function registrarAtalho(tecla, fn) {
  const k = tecla.toLowerCase();
  if (!acoes.has(k)) acoes.set(k, []);
  acoes.get(k).push(fn);
  return () => acoes.set(k, acoes.get(k).filter((f) => f !== fn));
}

export function alternarTelaCheia() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

// Em tela cheia o navegador usa o Esc para SAIR da tela cheia, e o app não
// recebe a tecla. A "Keyboard Lock API" (Chrome/Edge) faz o Esc chegar ao app.
// Para sair da tela cheia: tecla F (ou segurar Esc por ~2 segundos).
document.addEventListener('fullscreenchange', () => {
  if (!navigator.keyboard?.lock) return;
  if (document.fullscreenElement) navigator.keyboard.lock(['Escape']).catch(() => {});
  else navigator.keyboard.unlock();
});

function digitandoEmCampo(evento) {
  const alvo = evento.target;
  return alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName));
}

export function iniciarAtalhos() {
  registrarAtalho('f', alternarTelaCheia);

  document.addEventListener('keydown', (evento) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    // Em campos de texto, só o Esc funciona (para não atrapalhar a digitação).
    if (digitandoEmCampo(evento) && evento.key !== 'Escape') return;
    const lista = acoes.get(evento.key.toLowerCase());
    if (!lista || lista.length === 0) return;
    // Executa do mais recente para o mais antigo; para no primeiro que devolver algo diferente de false.
    for (let i = lista.length - 1; i >= 0; i--) {
      if (lista[i](evento) !== false) {
        evento.preventDefault();
        break;
      }
    }
  });
}
