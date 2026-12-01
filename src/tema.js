// =====================================================================
// Tema: aplica as cores/fonte/fundo do campo "tema" do gameshow.json
// por cima das variáveis CSS de styles/tema.css.
//
// Campos aceitos em "tema" (todos opcionais):
//   corPrimaria, corSecundaria, corFundo, corFundo2, corTexto,
//   corTerciaria, corQuadrado, corQuadradoClaro, corQuadradoUsado, corValor,
//   corCategoria, corTextoCategoria, fundo (imagem em media/),
//   fonteTitulo, fonteNumero, fonteTexto
// Fontes já embutidas: 'Bangers', 'Anton', 'Outfit Variable' (ou qualquer fonte instalada no PC).
// Também aplica os sons personalizados do gameshow (campo "sons").
// =====================================================================
import { urlMidia } from './carregador.js';
import { configurarSons } from './sons.js';

// campo do JSON → variável CSS
const MAPA = {
  corPrimaria: '--cor-primaria',
  corSecundaria: '--cor-secundaria',
  corFundo: '--cor-fundo',
  corFundo2: '--cor-fundo-2',
  corTerciaria: '--cor-terciaria',
  corTexto: '--cor-texto',
  corQuadrado: '--cor-quadrado',
  corQuadradoClaro: '--cor-quadrado-claro',
  corQuadradoUsado: '--cor-quadrado-usado',
  corValor: '--cor-valor',
  corCategoria: '--cor-categoria',
  corTextoCategoria: '--cor-texto-categoria',
  fonteTitulo: '--fonte-titulo',
  fonteNumero: '--fonte-numero',
  fonteTexto: '--fonte-texto',
};

const raiz = document.documentElement;

/** Aplica o tema de um gameshow (ou volta ao padrão se gameshow = null). */
export function aplicarTema(gameshow) {
  for (const variavel of Object.values(MAPA)) raiz.style.removeProperty(variavel);
  raiz.style.removeProperty('--cor-categoria-2');
  raiz.style.removeProperty('--imagem-fundo');
  configurarSons(gameshow);
  if (!gameshow?.tema) return;

  const tema = gameshow.tema;
  for (const [campo, variavel] of Object.entries(MAPA)) {
    if (!tema[campo]) continue;
    // corCategoria também clareia o degradê da categoria
    if (campo === 'corCategoria') raiz.style.setProperty('--cor-categoria-2', tema[campo]);
    let valor = tema[campo];
    if (campo.startsWith('fonte')) valor = `'${valor}', var(${variavel}-reserva)`;
    raiz.style.setProperty(variavel, valor);
  }
  if (tema.fundo) raiz.style.setProperty('--imagem-fundo', `url("${urlMidia(gameshow.id, tema.fundo)}")`);
}
