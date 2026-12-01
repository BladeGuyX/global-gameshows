// =====================================================================
// Armazenamento: salva/carrega o progresso da partida no navegador
// (localStorage). Cada gameshow tem sua própria partida salva.
// =====================================================================

const PREFIXO = 'gameshow:partida:';
const CHAVE_ULTIMO = 'gameshow:ultimo';

export function salvarPartida(partida) {
  try {
    localStorage.setItem(PREFIXO + partida.gameshowId, JSON.stringify(partida));
    localStorage.setItem(CHAVE_ULTIMO, partida.gameshowId);
  } catch (erro) {
    console.warn('Não foi possível salvar o progresso:', erro);
  }
}

export function carregarPartida(gameshowId) {
  try {
    const texto = localStorage.getItem(PREFIXO + gameshowId);
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

export function apagarPartida(gameshowId) {
  try {
    localStorage.removeItem(PREFIXO + gameshowId);
  } catch { /* ignora */ }
}

export function ultimoGameshow() {
  try {
    return localStorage.getItem(CHAVE_ULTIMO);
  } catch {
    return null;
  }
}

// Preferências pequenas (ex.: últimos nomes de jogadores digitados).
export function lerPreferencia(nome, padrao) {
  try {
    const texto = localStorage.getItem('gameshow:pref:' + nome);
    return texto ? JSON.parse(texto) : padrao;
  } catch {
    return padrao;
  }
}

export function salvarPreferencia(nome, valor) {
  try {
    localStorage.setItem('gameshow:pref:' + nome, JSON.stringify(valor));
  } catch { /* ignora */ }
}
