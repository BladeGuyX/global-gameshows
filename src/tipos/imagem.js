// =====================================================================
// Tipo "imagem": mostra uma imagem, com efeito opcional que vai
// revelando aos poucos.
//
// Campos no JSON:
//   "midia": "media/foto.png"        (obrigatório)
//   "efeito": "nenhum" | "borrado" | "pixelado" | "zoom"   (padrão: nenhum)
//   "duracaoEfeito": 20     segundos até a imagem ficar nítida sozinha
//                           (0 = só revela com o botão "Revelar mais")
//   "zoomInicial": 6        (só para "zoom") quanto começa ampliada
//   "zoomFoco": "50% 50%"   (só para "zoom") ponto onde o zoom começa (x% y%)
//
// Ao revelar a resposta, a imagem fica 100% nítida.
// =====================================================================
import { el } from '../app.js';
import { tocarSom } from '../sons.js';

export default {
  nome: 'imagem',
  rotulo: 'Imagem',
  icone: '🖼️',
  // Campos mostrados no editor (veja src/editor/campos.js)
  campos: [
    { nome: 'midia', rotulo: 'Imagem', tipo: 'midia', aceita: 'image/*', obrigatorio: true },
    { nome: 'efeito', rotulo: 'Efeito', tipo: 'select', padrao: 'nenhum', opcoes: [['nenhum', 'Nenhum (mostra direto)'], ['borrado', 'Borrado'], ['pixelado', 'Pixelado'], ['zoom', 'Zoom']] },
    { nome: 'duracaoEfeito', rotulo: 'Segundos até ficar nítida', tipo: 'numero', padrao: 20, ajuda: '0 = só revela com o botão "Revelar mais"', mostrarSe: (p) => p.efeito && p.efeito !== 'nenhum' },
    { nome: 'zoomInicial', rotulo: 'Zoom inicial (×)', tipo: 'numero', padrao: 6, mostrarSe: (p) => p.efeito === 'zoom' },
    { nome: 'zoomFoco', rotulo: 'Ponto do zoom (x% y%)', tipo: 'texto', padrao: '50% 50%', ajuda: 'Ex.: "50% 80%" = centro, perto de baixo', mostrarSe: (p) => p.efeito === 'zoom' },
  ],
  renderizar(area, pergunta, ctx) {
    const efeito = ['borrado', 'pixelado', 'zoom'].includes(pergunta.efeito) ? pergunta.efeito : 'nenhum';
    const duracao = Number(pergunta.duracaoEfeito ?? 20);
    let progresso = efeito === 'nenhum' || ctx.somenteVer ? 1 : 0;   // 0 = escondida, 1 = nítida
    let rodando = false;
    let quadro = null;
    let ultimo = 0;

    const moldura = el('div', { class: 'imagem-moldura efeito-' + efeito });
    const img = el('img', { class: 'imagem-pergunta', src: pergunta.midiaUrl, alt: '', draggable: false });
    const canvas = efeito === 'pixelado' ? el('canvas', { class: 'imagem-pergunta' }) : null;
    moldura.append(canvas || img);
    area.append(moldura);

    if (!pergunta.midiaUrl) {
      moldura.replaceChildren(el('div', { class: 'erro-tipo' }, 'Pergunta do tipo imagem sem o campo "midia".'));
      return {};
    }

    // Botões discretos do apresentador para controlar o efeito.
    let botoes = null;
    if (efeito !== 'nenhum' && !ctx.somenteVer) {
      const botaoPausa = el('button', { class: 'botao pequeno botao-discreto', onclick: () => (rodando ? pausar() : continuar()) });
      const atualizarBotao = () => { botaoPausa.textContent = rodando ? '❚❚ Pausar efeito' : '▶ Continuar efeito'; };
      botoes = el('div', { class: 'imagem-botoes' },
        el('button', { class: 'botao pequeno botao-discreto', onclick: () => { tocarSom('clique'); definir(progresso + 0.2); } }, '＋ Revelar mais'),
        duracao > 0 ? botaoPausa : null,
      );
      area.append(botoes);
      botoes.atualizar = atualizarBotao;
    }

    // ---------- Aplicar o efeito conforme o progresso ----------
    const ctx2d = canvas?.getContext('2d');
    let ultimoBloco = -1;
    function desenhar() {
      const p = Math.max(0, Math.min(1, progresso));
      if (efeito === 'borrado') {
        img.style.filter = `blur(${(1 - p) ** 1.5 * 45}px)`;
      } else if (efeito === 'zoom') {
        const inicial = Number(pergunta.zoomInicial || 6);
        img.style.transformOrigin = pergunta.zoomFoco || '50% 50%';
        img.style.transform = `scale(${1 + (inicial - 1) * (1 - p) ** 2})`;
      } else if (efeito === 'pixelado' && img.naturalWidth) {
        // tamanho do "pixel": de 1/10 da imagem até 1 (nítida)
        const maior = Math.max(img.naturalWidth, img.naturalHeight);
        const bloco = Math.max(1, Math.round((maior / 10) * (1 - p) ** 2.2));
        if (bloco === ultimoBloco) return;
        ultimoBloco = bloco;
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const pw = Math.max(1, Math.round(img.naturalWidth / bloco));
        const ph = Math.max(1, Math.round(img.naturalHeight / bloco));
        ctx2d.imageSmoothingEnabled = bloco === 1;
        ctx2d.clearRect(0, 0, canvas.width, canvas.height);
        if (bloco === 1) { ctx2d.drawImage(img, 0, 0); return; }
        ctx2d.drawImage(img, 0, 0, pw, ph);
        ctx2d.drawImage(canvas, 0, 0, pw, ph, 0, 0, canvas.width, canvas.height);
      }
    }
    function definir(p) {
      progresso = Math.min(1, p);
      desenhar();
      if (progresso >= 1) { pausar(); botoes?.remove(); }
    }

    // ---------- Revelação automática ao longo do tempo ----------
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
      botoes?.atualizar?.();
    }
    function pausar() {
      rodando = false;
      cancelAnimationFrame(quadro);
      botoes?.atualizar?.();
    }

    if (img.complete) desenhar(); else img.addEventListener('load', desenhar);
    img.addEventListener('error', () => moldura.replaceChildren(el('div', { class: 'erro-tipo' }, 'Não achei a imagem: ' + pergunta.midia)));
    desenhar();
    const inicio = setTimeout(continuar, 900);
    botoes?.atualizar?.();

    return {
      revelar() {
        clearTimeout(inicio);
        pausar();
        botoes?.remove();
        moldura.classList.add('nitida');
        // Anima até ficar nítida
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
