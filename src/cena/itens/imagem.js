// Item "imagem": mostra uma imagem, com efeito opcional que vai revelando aos
// poucos (borrado, pixelado ou zoom). Ao revelar a resposta, fica nítida.
//
// Com efeito, a imagem começa PARADA. O apresentador usa os botões discretos:
//   "▶ Começar" (depois vira Pausar/Continuar) e "＋ Revelar mais".
// "semBotoes": true → sem esses botões (a imagem só fica nítida ao revelar a resposta).
// Se uma caixa de pagamento tiver a ação "revelarMais" apontando para esta imagem,
// os botões também somem: para revelar mais é preciso pagar.
// "recorte": { x, y, l, a } (em % da imagem) → mostra só esse pedaço da imagem.
import { el } from '../../app.js';
import { tocarSom } from '../../sons.js';

const PASSO_REVELAR_MAIS = 0.2;   // quanto cada "Revelar mais" (ou pagamento) revela

export default {
  nome: 'imagem',
  rotulo: 'Imagem',
  icone: '🖼️',
  criar: () => ({ midia: '', l: 40, a: 45 }),   // sem moldura por padrão
  campos: [
    { nome: 'midia', rotulo: 'Imagem', tipo: 'midia', aceita: 'image/*' },
    { nome: 'ajuste', rotulo: 'Encaixe', tipo: 'select', padrao: 'conter', opcoes: [['conter', 'Imagem inteira (conter)'], ['preencher', 'Preencher a caixa (corta)']] },
    { nome: 'moldura', rotulo: 'Com moldura', tipo: 'booleano' },   // só tem moldura com "moldura": true
    { nome: 'efeito', rotulo: 'Efeito', tipo: 'select', padrao: 'nenhum', opcoes: [['nenhum', 'Nenhum (mostra direto)'], ['borrado', 'Borrado'], ['pixelado', 'Pixelado'], ['zoom', 'Zoom']] },
    { nome: 'borraoInicial', rotulo: 'Quão borrada começa', tipo: 'numero', padrao: 4, passo: 0.5, ajuda: 'Maior = mais borrada (ex.: 1 = pouco, 8 = muito). Veja na vista "Pergunta".', mostrarSe: (i) => i.efeito === 'borrado' },
    { nome: 'pixelsIniciais', rotulo: 'Quadradinhos no começo', tipo: 'numero', padrao: 10, passo: 1, ajuda: 'Quantos quadradinhos no lado maior da imagem. Menor = mais pixelada (ex.: 5 = muito, 40 = pouco).', mostrarSe: (i) => i.efeito === 'pixelado' },
    { nome: 'zoomInicial', rotulo: 'Zoom inicial (×)', tipo: 'numero', padrao: 6, mostrarSe: (i) => i.efeito === 'zoom' },
    { nome: 'zoomFoco', rotulo: 'Ponto do zoom (x% y%)', tipo: 'texto', padrao: '50% 50%', ajuda: 'Arraste o retângulo tracejado em cima da imagem (ou escreva, ex.: "50% 80%").', mostrarSe: (i) => i.efeito === 'zoom' },
    { nome: 'semBotoes', rotulo: 'Sem os botões "Começar" e "Revelar mais"', tipo: 'booleano', ajuda: 'A imagem fica como começa até revelar a resposta.', mostrarSe: (i) => i.efeito && i.efeito !== 'nenhum' },
    { nome: 'duracaoEfeito', rotulo: 'Segundos até ficar nítida (depois de "Começar")', tipo: 'numero', padrao: 20, ajuda: '0 = sem "Começar": só revela com o botão "Revelar mais"', mostrarSe: (i) => i.efeito && i.efeito !== 'nenhum' && !i.semBotoes },
  ],
  renderizar(caixa, item, ctx) {
    const efeito = ['borrado', 'pixelado', 'zoom'].includes(item.efeito) ? item.efeito : 'nenhum';
    const noJogo = ctx.modo === 'jogo';
    const duracao = Number(item.duracaoEfeito ?? 20);
    // No jogo, começa no estado inicial do efeito. No editor, a vista "Pergunta" mostra como a
    // imagem começa (borrada/pixelada); o zoom mostra a imagem inteira com a mira para ajustar.
    const mostrarInicio = efeito !== 'nenhum' && (noJogo ? !ctx.somenteVer : ctx.fase === 'pergunta' && efeito !== 'zoom');
    let progresso = mostrarInicio ? 0 : 1;
    let rodando = false;
    let comecou = false;
    let quadro = null;
    let ultimo = 0;

    const moldura = el('div', { class: 'it-imagem' + (item.moldura === true ? '' : ' sem-moldura') + (item.ajuste === 'preencher' ? ' preencher' : '') });
    caixa.append(moldura);
    if (!item.midiaUrl) {
      moldura.append(el('div', { class: 'it-vazio' }, '🖼️ Escolha uma imagem'));
      return {};
    }
    const img = el('img', { alt: '', draggable: false });
    // Com recorte, a imagem vira só o pedaço escolhido (os efeitos funcionam em cima dele)
    const recorte = recorteValido(item.recorte);
    if (recorte) recortar(item.midiaUrl, recorte).then((url) => (img.src = url), () => (img.src = item.midiaUrl));
    else img.src = item.midiaUrl;
    const canvas = efeito === 'pixelado' && progresso < 1 ? el('canvas') : null;
    // área (centraliza) > quadro (moldura que abraça a imagem e corta o zoom) > imagem
    const molduraImg = el('span', { class: 'it-imagem-quadro' }, canvas || img);
    moldura.append(el('div', { class: 'it-imagem-area' }, molduraImg));
    if (!noJogo && efeito !== 'nenhum') moldura.append(el('span', { class: 'it-selo' }, '✨ ' + efeito));
    img.addEventListener('error', () => moldura.replaceChildren(el('div', { class: 'it-vazio' }, 'Não achei a imagem: ' + item.midia)));
    if (!noJogo && efeito === 'zoom') criarAreaZoom(molduraImg, item, ctx);

    // Botões discretos do apresentador (somem com "semBotoes" ou se uma caixa de pagamento controla a imagem)
    const pagoRevela = ctx.revelaPorPagamento?.has(item.id);
    let botoes = null;
    if (efeito !== 'nenhum' && noJogo && !ctx.somenteVer && !item.semBotoes && !pagoRevela) {
      const pausa = el('button', { class: 'it-mini', onclick: (e) => { e.stopPropagation(); rodando ? pausar() : continuar(); } });
      botoes = el('div', { class: 'it-imagem-botoes' },
        duracao > 0 ? pausa : null,
        el('button', { class: 'it-mini', onclick: (e) => { e.stopPropagation(); revelarMais(); } }, '＋ Revelar mais'));
      botoes.atualizar = () => { pausa.textContent = rodando ? '❚❚ Pausar' : comecou ? '▶ Continuar' : '▶ Começar'; };
      moldura.append(botoes);
    }

    const ctx2d = canvas?.getContext('2d');
    let ultimoBloco = -1;
    function desenhar() {
      const p = Math.max(0, Math.min(1, progresso));
      if (efeito === 'borrado') {
        const borrao = Math.max(0, Number(item.borraoInicial ?? 4));
        img.style.filter = p < 1 ? `blur(${(1 - p) ** 1.5 * borrao}cqh)` : '';
      } else if (efeito === 'zoom') {
        img.style.transformOrigin = item.zoomFoco || '50% 50%';
        img.style.transform = p < 1 ? `scale(${1 + (Number(item.zoomInicial || 6) - 1) * (1 - p) ** 2})` : '';
      } else if (canvas && img.naturalWidth) {
        const maior = Math.max(img.naturalWidth, img.naturalHeight);
        const quadradinhos = Math.max(1, Number(item.pixelsIniciais) || 10);
        const bloco = Math.max(1, Math.round((maior / quadradinhos) * (1 - p) ** 2.2));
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
    /** Revela um pedaço (quanto = fração de 0 a 1; padrão 20%). */
    function revelarMais(quanto = PASSO_REVELAR_MAIS) {
      if (progresso >= 1) return;
      tocarSom('clique');
      definir(progresso + quanto);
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
      comecou = true;
      ultimo = performance.now();
      quadro = requestAnimationFrame(passo);
      botoes?.atualizar();
    }
    function pausar() {
      rodando = false;
      cancelAnimationFrame(quadro);
      botoes?.atualizar();
    }

    img.addEventListener('load', desenhar);
    desenhar();
    botoes?.atualizar();

    return {
      revelarMais,
      revelar() {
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
      destruir() { pausar(); },
    };
  },
};

/** Recorte válido ({x, y, l, a} em %) ou null se não tiver (ou se for a imagem inteira). */
function recorteValido(r) {
  if (!r || typeof r !== 'object') return null;
  const x = Math.max(0, Math.min(99, Number(r.x) || 0));
  const y = Math.max(0, Math.min(99, Number(r.y) || 0));
  const l = Math.max(1, Math.min(100 - x, Number(r.l) || 100));
  const a = Math.max(1, Math.min(100 - y, Number(r.a) || 100));
  if (x <= 0 && y <= 0 && l >= 100 && a >= 100) return null;
  return { x, y, l, a };
}

// Recortes já feitos (para não recortar de novo a cada vez que a cena é desenhada)
const recortesFeitos = new Map();
/** Recorta a imagem num canvas e devolve o endereço da imagem recortada. */
function recortar(url, r) {
  const chave = `${url}|${r.x},${r.y},${r.l},${r.a}`;
  if (!recortesFeitos.has(chave)) {
    const promessa = new Promise((ok, falha) => {
      const fonte = new Image();
      fonte.onload = () => {
        const sx = (fonte.naturalWidth * r.x) / 100;
        const sy = (fonte.naturalHeight * r.y) / 100;
        const sw = (fonte.naturalWidth * r.l) / 100;
        const sh = (fonte.naturalHeight * r.a) / 100;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(sw));
        c.height = Math.max(1, Math.round(sh));
        c.getContext('2d').drawImage(fonte, sx, sy, sw, sh, 0, 0, c.width, c.height);
        c.toBlob((blob) => (blob ? ok(URL.createObjectURL(blob)) : falha()), 'image/png');
      };
      fonte.onerror = falha;
      fonte.src = url;
    });
    promessa.catch(() => recortesFeitos.delete(chave));
    recortesFeitos.set(chave, promessa);
  }
  return recortesFeitos.get(chave);
}

/**
 * Editor: retângulo tracejado em cima da imagem mostrando o pedaço que aparece no
 * começo do zoom. Arrastar o retângulo muda o ponto do zoom ("zoomFoco").
 */
function criarAreaZoom(quadroImg, item, ctx) {
  const [fx, fy] = String(item.zoomFoco || '50% 50%').split(/\s+/).map((v) => parseFloat(v));
  let x = Number.isFinite(fx) ? fx : 50;
  let y = Number.isFinite(fy) ? fy : 50;
  const s = Math.max(1, Number(item.zoomInicial || 6));
  const tamanho = 100 / s;            // lado do retângulo, em % da imagem
  const livre = 100 - tamanho;        // quanto o retângulo pode andar
  const area = el('span', { class: 'it-zoom-area' + (ctx.aoAlterarItem ? ' arrastavel' : ''), title: 'Arraste para escolher o pedaço que aparece no começo' });
  quadroImg.append(area);

  // Com transform-origin no ponto (x, y), o pedaço visível no começo começa em x·(1 − 1/s) = x·livre/100
  const posicionar = () => Object.assign(area.style, { left: (x * livre) / 100 + '%', top: (y * livre) / 100 + '%', width: tamanho + '%', height: tamanho + '%' });
  posicionar();
  if (!ctx.aoAlterarItem || livre <= 0) return;

  area.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();   // não arrasta o item inteiro
    const rect = quadroImg.getBoundingClientRect();
    const inicio = { mx: e.clientX, my: e.clientY, esq: (x * livre) / 100, topo: (y * livre) / 100 };
    const mover = (ev) => {
      const esq = Math.max(0, Math.min(livre, inicio.esq + ((ev.clientX - inicio.mx) / rect.width) * 100));
      const topo = Math.max(0, Math.min(livre, inicio.topo + ((ev.clientY - inicio.my) / rect.height) * 100));
      x = Math.round((esq / livre) * 100);
      y = Math.round((topo / livre) * 100);
      posicionar();
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      ctx.aoAlterarItem(item.id, { zoomFoco: `${x}% ${y}%` });
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  });
}
