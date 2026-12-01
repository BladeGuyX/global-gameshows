// =====================================================================
// REGISTRO DE TIPOS DE PERGUNTA
//
// Cada tipo é um arquivo nesta pasta que exporta um objeto:
//   {
//     nome: 'texto',                 // valor do campo "tipo" no JSON
//     rotulo: 'Texto',               // nome bonito (aparece no editor)
//     icone: '📝',                   // ícone no editor
//     campos: [...],                 // campos extras do editor (veja src/editor/campos.js)
//     renderizar(area, pergunta, ctx) {
//        // desenha o conteúdo extra da pergunta dentro de "area"
//        // (o texto da pergunta e a resposta já são desenhados pela tela de pergunta)
//        return {
//          revelar() {},             // opcional: chamado quando a resposta é revelada
//          destruir() {},            // opcional: limpar (parar áudio, timers...)
//          teclaEspaco() {},         // opcional: o que a barra de espaço faz (ex.: tocar/pausar)
//        };
//     },
//   }
//
// Para criar um tipo novo: crie o arquivo e adicione-o na lista abaixo.
// =====================================================================
import texto from './texto.js';
import imagem from './imagem.js';
import audio from './audio.js';
import video from './video.js';
import multiplaEscolha from './multipla_escolha.js';

const TIPOS = [texto, imagem, audio, video, multiplaEscolha];

const mapa = new Map(TIPOS.map((t) => [t.nome, t]));

export function obterTipo(nome) {
  if (nome && !mapa.has(nome)) console.warn(`Tipo de pergunta "${nome}" não existe; mostrando como texto.`);
  return mapa.get(nome) || mapa.get('texto');
}

export function listaDeTipos() {
  return TIPOS;
}
