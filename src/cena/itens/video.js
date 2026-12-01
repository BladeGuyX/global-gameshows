// Item "video": toca um clipe (mp4/webm) com tocar/pausar, repetir e barra de progresso.
import { el } from '../../app.js';
import { criarControlesMidia } from './audio.js';

export default {
  nome: 'video',
  rotulo: 'Vídeo',
  icone: '🎬',
  criar: () => ({ midia: '', l: 60, a: 45 }),
  campos: [
    { nome: 'midia', rotulo: 'Arquivo de vídeo (mp4/webm)', tipo: 'midia', aceita: 'video/*' },
    { nome: 'inicio', rotulo: 'Começar em (segundos)', tipo: 'numero', padrao: 0 },
    { nome: 'fim', rotulo: 'Parar em (segundos)', tipo: 'numero', ajuda: 'Vazio = até o final' },
    { nome: 'autoplay', rotulo: 'Tocar sozinho ao aparecer', tipo: 'booleano' },
  ],
  renderizar(caixa, item, ctx) {
    const raiz = el('div', { class: 'it-video' });
    caixa.append(raiz);
    if (!item.midiaUrl) { raiz.append(el('div', { class: 'it-vazio' }, '🎬 Escolha um vídeo')); return {}; }
    const video = el('video', { src: item.midiaUrl, preload: ctx.modo === 'jogo' ? 'auto' : 'metadata', playsInline: true });
    video.addEventListener('error', () => raiz.replaceChildren(el('div', { class: 'it-vazio' }, 'Não achei o vídeo: ' + item.midia)));
    const controles = criarControlesMidia(video, item);
    if (ctx.modo === 'jogo') video.addEventListener('click', (e) => { e.stopPropagation(); controles.alternar(); });
    raiz.append(el('div', { class: 'it-video-tela' }, video), controles.raiz);
    let timer = null;
    if (ctx.modo === 'jogo' && item.autoplay && item.fase !== 'resposta') timer = setTimeout(controles.tocar, 700);
    return {
      revelar() { if (ctx.modo === 'jogo' && item.autoplay && item.fase === 'resposta') controles.tocar(); },
      destruir() { clearTimeout(timer); video.pause(); },
      teclaEspaco: controles.alternar,
    };
  },
};
