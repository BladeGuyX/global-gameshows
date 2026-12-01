// Item "imagem": mostra uma imagem, com efeito opcional que vai revelando aos
// poucos (borrado, pixelado ou zoom). Ao revelar a resposta, fica nítida.
import { el } from '../../app.js';
import { tocarSom } from '../../sons.js';

export default {
  nome: 'imagem',
  rotulo: 'Imagem',
  icone: '🖼️',
  criar: () => ({ midia: '', l: 40, a: 45, moldura: true }),
  campos: [
    { nome: 'midia', rotulo: 'Imagem', tipo: 'midia', aceita: 'image/*' },
    { nome: 'ajuste', rotulo: 'Encaixe', tipo: 'select', padrao: 'conter', opcoes: [['conter', 'Imagem inteira (conter)'], ['preencher', 'Preencher a caixa (corta)']] },
    { nome: 'moldura', rotulo: 'Com moldura', tipo: 'booleano' },
    { nome: 'efeito', rotulo: 'Efeito', tipo: 'select', padrao: 'nenhum', opcoes: [['nenhum', 'Nenhum (mostra direto)'], ['borrado', 'Borrado'], ['pixelado', 'Pixelado'], ['zoom', 'Zoom']] },
    { nome: 'duracaoEfeito', rotulo: 'Segundos até ficar nítida', tipo: 'numero', padrao: 20, ajuda: '0 = só revela com o botão "Revelar mais"', mostrarSe: (i) => i.efeito && i.efeito !== 'nenhum' },
    { nome: 'zoomInicial', rotulo: 'Zoom inicial (×)', tipo: 'numero', padrao: 6, mostrarSe: (i) => i.efeito === 'zoom' },
    { nome: 'zoomFoco', rotulo: 'Ponto do zoom (x% y%)', tipo: 'texto', padrao: '50% 50%', ajuda: 'Ex.: "50% 80%" = centro, perto de baixo', mostrarSe: (i) => i.efeito === 'zoom' },
  ],
  renderizar(caixa, item, ctx) {
    const efeito = ['borrado', 'pixelado', 'zoom'].includes(item.efeito) ? item.efeito : 'nenhum';
    const noJogo = ctx.modo === 'jogo';
    const duracao = Number(item.duracaoEfeito ?? 20);
    let progresso = efeito === 'nenhum' || !noJogo || ctx.somenteVer ? 1 : 0;
    let rodando = false;
    let quadro = null;
    let ultimo = 0;

    const moldura = el('div', { class: 'it-imagem' + (item.moldura === false ? ' sem-moldura' : '') + (item.ajuste === 'preencher' ? ' preencher' : '') });
    caixa.append(moldura);
    if (!item.midiaUrl) {
      moldura.append(el('div', { class: 'it-vazio' }, '🖼️ Escolha uma imagem'));
      return {};
    }
    const img = el('img', { src: item.midiaUrl, alt: '', draggable: false });
    const canvas = efeito === 'pixelado' && noJogo ? el('canvas') : null;
    // área (centraliza) > quadro (moldura que abraça a imagem e corta o zoom) > imagem
    const molduraImg = el('span', { class: 'it-imagem-quadro' }, canvas || img);
    moldura.append(el('div', { class: 'it-imagem-area' }, molduraImg));
    if (!noJogo && efeito !== 'nenhum') moldura.append(el('span', { class: 'it-selo' }, '✨ ' + efeito));
    img.addEventListener('error', () => moldura.replaceChildren(el('div', { class: 'it-vazio' }, 'Não achei a imagem: ' + item.midia)));

    // Botões discretos do apresentador para controlar o efeito
    let botoes = null;
    if (efeito !== 'nenhum' && noJogo && !ctx.somenteVer) {
      const pausa = el('button', { class: 'it-mini', onclick: (e) => { e.stopPropagation(); rodando ? pausar() : continuar(); } });
      botoes = el('div', { class: 'it-imagem-botoes' },
        el('button', { class: 'it-mini', onclick: (e) => { e.stopPropagation(); tocarSom('clique'); definir(progresso + 0.2); } }, '＋ Revelar mais'),
        duracao > 0 ? pausa : null);
      botoes.atualizar = () => { pausa.textContent = rodando ? '❚❚ Pausar' : '▶ Continuar'; };
      moldura.append(botoes);
    }

    const ctx2d = canvas?.getContext('2d');
    let ultimoBloco = -1;
    function desenhar() {
      const p = Math.max(0, Math.min(1, progresso));
      if (efeito === 'borrado') img.style.filter = noJogo ? `blur(${(1 - p) ** 1.5 * 4}cqh)` : '';
      else if (efeito === 'zoom') {
        img.style.transformOrigin = item.zoomFoco || '50% 50%';
        img.style.transform = `scale(${1 + (Number(item.zoomInicial || 6) - 1) * (1 - p) ** 2})`;
      } else if (canvas && img.naturalWidth) {
        const maior = Math.max(img.naturalWidth, img.naturalHeight);
        const bloco = Math.max(1, Math.round((maior / 10) * (1 - p) ** 2.2));
        if (bloco === ultimoBloco) return;
        ultimoBloco = bloco;
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx2d.imageSmoothingEnabled = bloco === 1;
        ctx2d.clearRect(0, 0, canvas.width, canvas.height);
        if (bloco === 1) { ctx2d.drawImage(img, 0, 0); return; }
        const pw = Math.max(1, Math.round(img.naturalWidth / bloco));
        const ph = Math.max(1, Math.round(img.naturalHeight / bloco));
        ctx2d.drawImage(img, 0, 0, pw, ph);
        ctx2d.drawImage(canvas, 0, 0, pw, ph, 0, 0, canvas.width, canvas.height);
      }
    }
    function definir(p) {
      progresso = Math.min(1, p);
      desenhar();
      if (progresso >= 1) { pausar(); botoes?.remove(); }
    }
    function passo(agora) {
      if (!rodando) return;
      definir(progresso + (agora - ultimo) / 1000 / duracao);
      ultimo = agora;
      if (rodando) quadro = requestAnimationFrame(passo);
    }
    function continuar() {
      if (duracao <= 0 || progresso >= 1) return;
      rodando = true;
      ultimo = performance.now();
      quadro = requestAnimationFrame(passo);
      botoes?.atualizar();
    }
    function pausar() {
      rodando = false;
      cancelAnimationFrame(quadro);
      botoes?.atualizar();
    }

    if (img.complete) desenhar(); else img.addEventListener('load', desenhar);
    desenhar();
    // Itens que só aparecem na resposta começam o efeito ao aparecer
    const inicio = noJogo && efeito !== 'nenhum' && item.fase !== 'resposta' ? setTimeout(continuar, 900) : null;
    botoes?.atualizar();

    return {
      revelar() {
        clearTimeout(inicio);
        pausar();
        botoes?.remove();
        const de = progresso;
        const t0 = performance.now();
        const anim = (agora) => {
          const t = Math.min(1, (agora - t0) / 600);
          progresso = de + (1 - de) * t;
          desenhar();
          if (t < 1) requestAnimationFrame(anim);
        };
        requestAnimationFrame(anim);
      },
      destruir() { clearTimeout(inicio); pausar(); },
    };
  },
};
