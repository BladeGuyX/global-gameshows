// =====================================================================
// REGISTRO DE QUADRADOS ESPECIAIS (estilo "Daily Double" / evento surpresa)
//
// No JSON, qualquer pergunta pode ter:
//   "especial": { "tipo": "dobro" }
//   "especial": { "tipo": "aposta", "titulo": "TUDO OU NADA!" }
//   "especial": { "tipo": "personalizado", "titulo": "TODOS RESPONDEM!" }   (só a mensagem)
// Todos aceitam "titulo", "subtitulo" e "cor" (cor da animação, ex.: "#00c2ff").
//
// No tabuleiro o quadrado especial parece normal (é surpresa!). Ao abrir,
// toca uma animação e depois a regra do especial é aplicada.
//
// Cada especial é um objeto:
//   {
//     nome: 'dobro',               // valor de "especial.tipo" no JSON
//     rotulo: 'Pontos em dobro',   // nome bonito (aparece no editor)
//     tituloPadrao: 'DOBRO!',      // texto grande da animação
//     campos: [...],               // campos extras do editor (veja src/editor/campos.js)
//     async preparar(pergunta, config, contexto) {
//        // roda depois da animação. Devolve opções extras para abrirPergunta
//        // (multiplicador, regrasPontuacao, etiqueta...) ou null para cancelar.
//     },
//   }
// Para criar um especial novo: crie o arquivo e adicione-o na lista abaixo.
// =====================================================================
import dobro from './dobro.js';
import aposta from './aposta.js';
import personalizado from './personalizado.js';
import { anunciar } from './anuncio.js';

const ESPECIAIS = [dobro, aposta, personalizado];
const mapa = new Map(ESPECIAIS.map((e) => [e.nome, e]));

export function listaDeEspeciais() {
  return ESPECIAIS;
}

export function obterEspecial(nome) {
  return mapa.get(nome) || null;
}

/**
 * Se a pergunta tem "especial", toca a animação e prepara a regra.
 * Devolve as opções extras para abrirPergunta, {} se não for especial,
 * ou null se o apresentador cancelou.
 */
export async function prepararEspecial(pergunta, contexto = {}) {
  const config = pergunta.especial;
  if (!config) return {};
  const especial = obterEspecial(config.tipo);
  if (!especial) {
    console.warn('Especial desconhecido:', config.tipo);
    return {};
  }
  await anunciar({ titulo: config.titulo || especial.tituloPadrao, subtitulo: config.subtitulo || especial.subtituloPadrao || '', cor: config.cor });
  return especial.preparar(pergunta, config, contexto);
}
