// =====================================================================
// Tema: aplica as cores/fonte/fundo do campo "tema" do gameshow.json
// por cima das variáveis CSS de styles/tema.css.
//
// Campos aceitos em "tema" (todos opcionais):
//   corPrimaria, corSecundaria, corFundo, corFundo2, corTexto,
//   corQuadrado, corQuadradoUsado, fundo (imagem em media/), fonteTitulo, fonteTexto
// =====================================================================
import { urlMidia } from './carregador.js';

// campo do JSON → variável CSS
const MAPA = {
  corPrimaria: '--cor-primaria',
  corSecundaria: '--cor-secundaria',
  corFundo: '--cor-fundo',
  corFundo2: '--cor-fundo-2',
  corTexto: '--cor-texto',
  corQuadrado: '--cor-quadrado',
  corQuadradoUsado: '--cor-quadrado-usado',
  fonteTitulo: '--fonte-titulo',
  fonteTexto: '--fonte-texto',
};

const raiz = document.documentElement;

/** Aplica o tema de um gameshow (ou volta ao padrão se gameshow = null). */
export function aplicarTema(gameshow) {
  for (const variavel of Object.values(MAPA)) raiz.style.removeProperty(variavel);
  raiz.style.removeProperty('--imagem-fundo');
  if (!gameshow?.tema) return;

  const tema = gameshow.tema;
  for (const [campo, variavel] of Object.entries(MAPA)) {
    if (!tema[campo]) continue;
    let valor = tema[campo];
    if (campo.startsWith('fonte')) valor = `'${valor}', var(${variavel}-reserva)`;
    raiz.style.setProperty(variavel, valor);
  }
  if (tema.fundo) raiz.style.setProperty('--imagem-fundo', `url("${urlMidia(gameshow.id, tema.fundo)}")`);
}
