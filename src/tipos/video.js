// =====================================================================
// Tipo "video": toca um clipe curto (mp4 ou webm).
//
// Campos no JSON:
//   "midia": "media/clipe.mp4"   (obrigatório)
//   "inicio": 10      segundo onde começa (padrão 0)
//   "fim": 20         segundo onde para (padrão: até o final)
//   "autoplay": true  começa sozinho ao abrir (padrão false)
// =====================================================================
import { el } from '../app.js';
import { criarControlesMidia } from './audio.js';

export default {
  nome: 'video',
  rotulo: 'Vídeo',
  icone: '🎬',
  campos: [
    { nome: 'midia', rotulo: 'Arquivo de vídeo (mp4/webm)', tipo: 'midia', aceita: 'video/*', obrigatorio: true },
    { nome: 'inicio', rotulo: 'Começar em (segundos)', tipo: 'numero', padrao: 0 },
    { nome: 'fim', rotulo: 'Parar em (segundos)', tipo: 'numero', ajuda: 'Vazio = até o final' },
    { nome: 'autoplay', rotulo: 'Tocar sozinho ao abrir', tipo: 'booleano' },
  ],
  renderizar(area, pergunta) {
    if (!pergunta.midiaUrl) {
      area.append(el('div', { class: 'erro-tipo' }, 'Pergunta do tipo vídeo sem o campo "midia".'));
      return {};
    }
    const video = el('video', { class: 'video-pergunta', src: pergunta.midiaUrl, preload: 'auto', playsInline: true });
    video.addEventListener('error', () => area.replaceChildren(el('div', { class: 'erro-tipo' }, 'Não achei o vídeo: ' + pergunta.midia)));
    const controles = criarControlesMidia(video, pergunta);
    video.addEventListener('click', controles.alternar);
    area.append(el('div', { class: 'video-caixa' }, video, controles.raiz));

    if (pergunta.autoplay) setTimeout(controles.tocar, 700);
    return {
      destruir() { video.pause(); },
      teclaEspaco: controles.alternar,
    };
  },
};
