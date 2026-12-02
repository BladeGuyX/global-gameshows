// =====================================================================
// CENA: monta uma pergunta no "palco" (área 16:9) a partir dos itens.
// É usada no jogo, no "Testar" e no editor visual — por isso o que você
// vê no editor é exatamente o que aparece no jogo.
//
// REGISTRO DE ITENS: cada tipo de item é um arquivo em src/cena/itens/
// exportando { nome, rotulo, icone, criar(), campos, renderizar(caixa, item, ctx) }.
// Para criar um item novo: crie o arquivo e adicione-o em ITENS abaixo.
// =====================================================================
import { el } from '../app.js';
import { tocarSom } from '../sons.js';
import texto from './itens/texto.js';
import imagem from './itens/imagem.js';
import audio from './itens/audio.js';
import video from './itens/video.js';
import multipla from './itens/multipla.js';
import ligar from './itens/ligar.js';
import oculta from './itens/oculta.js';
import pagar from './itens/pagar.js';
import digitar from './itens/digitar.js';

const ITENS = [texto, imagem, audio, video, multipla, ligar, oculta, pagar, digitar];
const mapa = new Map(ITENS.map((t) => [t.nome, t]));

export function listaDeItens() {
  return ITENS;
}
export function obterItem(nome) {
  return mapa.get(nome) || null;
}

/** Cria o palco 16:9 (dentro de uma caixa que o centraliza). */
export function criarPalco(classeExtra = '') {
  const palco = el('div', { class: 'palco ' + classeExtra });
  const caixa = el('div', { class: 'palco-caixa' }, palco);
  return { caixa, palco };
}

// ---------------------------------------------------------------------
// Ligações (caixas de ligar)
// ---------------------------------------------------------------------
const SVG = 'http://www.w3.org/2000/svg';

function criarLigacoes(svg, itens, modo) {
  const caixas = new Map();          // id → { item, elemento }
  const feitas = new Set();          // ligações feitas no jogo: "idA|idB"
  let selecionada = null;
  let revelado = false;
  const chave = (a, b) => [a, b].sort().join('|');

  function corretas() {
    const lista = new Set();
    const ids = new Set(itens.filter((i) => i.tipo === 'ligar').map((i) => i.id));
    for (const i of itens) if (i.tipo === 'ligar') for (const alvo of i.ligaCom || []) if (ids.has(alvo) && alvo !== i.id) lista.add(chave(i.id, alvo));
    return lista;
  }

  function caixaDe(id) {
    const i = caixas.get(id)?.item || itens.find((x) => x.id === id);
    return i ? { x: Number(i.x), y: Number(i.y), l: Number(i.l), a: Number(i.a) } : null;
  }

  /** Ponto onde a reta que sai do centro da caixa (em direção a "alvo") cruza a borda dela. */
  function pontoNaBorda(r, alvo) {
    const cx = r.x + r.l / 2;
    const cy = r.y + r.a / 2;
    const dx = alvo[0] - cx;
    const dy = alvo[1] - cy;
    if (!dx && !dy) return [cx, cy];
    const tx = dx ? (r.l / 2) / Math.abs(dx) : Infinity;
    const ty = dy ? (r.a / 2) / Math.abs(dy) : Infinity;
    const t = Math.min(tx, ty, 1);
    return [cx + dx * t, cy + dy * t];
  }

  function linha(par, classe) {
    const [a, b] = par.split('|');
    const ra = caixaDe(a);
    const rb = caixaDe(b);
    if (!ra || !rb) return null;
    // Vai de borda a borda (não do centro), com uma bolinha em cada ponta
    const pa = pontoNaBorda(ra, [rb.x + rb.l / 2, rb.y + rb.a / 2]);
    const pb = pontoNaBorda(rb, [ra.x + ra.l / 2, ra.y + ra.a / 2]);
    const g = document.createElementNS(SVG, 'g');
    g.setAttribute('class', classe);
    const l = document.createElementNS(SVG, 'line');
    l.setAttribute('x1', pa[0]); l.setAttribute('y1', pa[1]);
    l.setAttribute('x2', pb[0]); l.setAttribute('y2', pb[1]);
    l.setAttribute('vector-effect', 'non-scaling-stroke');
    g.append(l);
    for (const [x, y] of [pa, pb]) {
      // bolinha: uma linha de comprimento zero com ponta redonda (não fica oval no palco 16:9)
      const ponto = document.createElementNS(SVG, 'line');
      ponto.setAttribute('x1', x); ponto.setAttribute('y1', y); ponto.setAttribute('x2', x); ponto.setAttribute('y2', y);
      ponto.setAttribute('class', 'lig-ponta');
      ponto.setAttribute('vector-effect', 'non-scaling-stroke');
      g.append(ponto);
    }
    return g;
  }

  function desenhar() {
    svg.replaceChildren();
    const certas = corretas();
    if (modo === 'editor') {
      for (const par of certas) { const l = linha(par, 'lig gabarito'); if (l) svg.append(l); }
      return;
    }
    for (const par of feitas) {
      const l = linha(par, 'lig feita' + (revelado ? (certas.has(par) ? ' certa' : ' errada') : ''));
      if (l) svg.append(l);
    }
    if (revelado) for (const par of certas) if (!feitas.has(par)) { const l = linha(par, 'lig faltou'); if (l) svg.append(l); }
  }

  function mesmoGrupo(a, b) {
    const ga = caixas.get(a)?.item.grupo;
    const gb = caixas.get(b)?.item.grupo;
    return !!ga && ga === gb;
  }

  return {
    registrar(item, elemento) { caixas.set(item.id, { item, elemento }); },
    clicar(id) {
      if (revelado) return;
      const marcar = (x, sim) => caixas.get(x)?.elemento.classList.toggle('selecionada', sim);
      if (!selecionada) { selecionada = id; marcar(id, true); tocarSom('clique'); return; }
      if (selecionada === id) { marcar(id, false); selecionada = null; return; }
      if (mesmoGrupo(selecionada, id)) {
        // mesmo grupo não pode: treme e troca a seleção
        const elem = caixas.get(id)?.elemento;
        elem?.classList.remove('negado'); void elem?.offsetWidth; elem?.classList.add('negado');
        tocarSom('erro');
        return;
      }
      const par = chave(selecionada, id);
      if (feitas.has(par)) feitas.delete(par); else feitas.add(par);
      marcar(selecionada, false);
      selecionada = null;
      tocarSom('clique');
      desenhar();
    },
    revelar() {
      revelado = true;
      if (selecionada) caixas.get(selecionada)?.elemento.classList.remove('selecionada');
      const certas = corretas();
      // pinta as caixas: todas as ligações dela certas → verde; alguma errada → vermelha
      for (const [id, { elemento }] of caixas) {
        const minhas = [...feitas].filter((p) => p.split('|').includes(id));
        if (!minhas.length) continue;
        elemento.classList.add(minhas.every((p) => certas.has(p)) ? 'ligou-certo' : 'ligou-errado');
      }
      desenhar();
    },
    desenhar,
  };
}

// ---------------------------------------------------------------------
// Montagem da cena
// ---------------------------------------------------------------------
/**
 * Monta os itens da pergunta dentro do palco.
 *   opcoes.modo     'jogo' | 'editor'
 *   opcoes.fase     (editor) 'pergunta' ou 'resposta': o que mostrar
 *   opcoes.textos   { categoria, valor } para os textos com {categoria}/{valor}
 *   opcoes.somenteVer, opcoes.textoCru (editor: mostra {categoria} em vez do nome)
 *   opcoes.aoPagar(item)  (jogo) caixa de pagamento: escolhe quem paga → { nome } ou null
 *   opcoes.aoDarPontos(quanto, item)  (jogo) ação "pontos" da caixa de digitação: escolhe quem ganha → { nome } ou null
 *   opcoes.aoAlterarItem(id, mudancas)  (editor) mudança feita direto no palco (ex.: mira do zoom)
 * Devolve { elementos (Map id → caixa), revelar(), destruir(), teclaEspaco }.
 */
export function montarCena(palco, pergunta, opcoes = {}) {
  const { modo = 'jogo', fase = 'pergunta', textos = {}, somenteVer = false, textoCru = false } = opcoes;
  const itens = pergunta?.itens || [];
  palco.replaceChildren();
  palco.classList.toggle('modo-editor', modo === 'editor');
  palco.classList.remove('revelado');

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'ligacoes');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  palco.append(svg);

  const ligacoes = criarLigacoes(svg, itens, modo);
  const controles = [];
  const controlesPorId = new Map();
  const elementos = new Map();

  /** Ações das caixas de pagamento: revelar caixa oculta, apagar item, mostrar item invisível. */
  function executarAcao(acao) {
    const caixa = elementos.get(acao?.alvo);
    if (!caixa) return;
    if (acao.tipo === 'apagar') {
      caixa.classList.add('apagado-por-acao');
    } else if (acao.tipo === 'mostrar' || acao.tipo === 'revelar') {
      if (caixa.classList.contains('invisivel-ate-acao')) {
        caixa.classList.remove('invisivel-ate-acao');
        caixa.classList.add('mostrado-por-acao');
      }
      if (acao.tipo === 'revelar') controlesPorId.get(acao.alvo)?.abrir?.();
    } else if (acao.tipo === 'revelarMais') {
      // "quanto" = % da imagem revelado por compra (padrão 20)
      controlesPorId.get(acao.alvo)?.revelarMais?.((Number(acao.quanto) || 20) / 100);
    }
  }

  // Imagens controladas por uma caixa de pagamento/senha ("Revelar mais da imagem"): ficam sem botões.
  const revelaPorPagamento = new Set(itens.filter((i) => i.tipo === 'pagar' || (i.tipo === 'digitar' && i.modoSenha))
    .flatMap((i) => (i.acoes || []).filter((a) => a.tipo === 'revelarMais' && a.alvo).map((a) => a.alvo)));

  const ctx = {
    modo, fase, textos, somenteVer, textoCru, grupos: pergunta?.grupos || [], ligacoes,
    aoPagar: opcoes.aoPagar, aoDarPontos: opcoes.aoDarPontos, executarAcao, revelaPorPagamento,
    aoAlterarItem: opcoes.aoAlterarItem,   // (editor) um item muda algo direto no palco, ex.: a mira do zoom
  };

  itens.forEach((item, indice) => {
    // No editor, a vista "pergunta" não mostra itens da resposta, e a vista "resposta"
    // não mostra os que somem ao revelar.
    if (modo === 'editor' && fase === 'pergunta' && item.fase === 'resposta') return;
    if (modo === 'editor' && fase === 'resposta' && item.fase !== 'resposta' && item.esconderAoRevelar) return;
    const tipo = obterItem(item.tipo);
    const caixa = el('div', {
      class: `item item-${item.tipo} fase-${item.fase === 'resposta' ? 'resposta' : 'pergunta'}${item.esconderAoRevelar ? ' esconder-ao-revelar' : ''}${item.invisivel ? ' invisivel-ate-acao' : ''}`,
      'data-id': item.id,
      style: {
        left: `${item.x ?? 0}%`, top: `${item.y ?? 0}%`, width: `${item.l ?? 20}%`, height: `${item.a ?? 10}%`,
        zIndex: indice + 2, '--ordem': indice,
      },
    });
    palco.append(caixa);
    elementos.set(item.id, caixa);
    if (!tipo) {
      caixa.append(el('div', { class: 'it-vazio' }, `Item desconhecido: "${item.tipo}"`));
      return;
    }
    try {
      const controle = tipo.renderizar(caixa, item, ctx) || {};
      controles.push(controle);
      controlesPorId.set(item.id, controle);
    } catch (erro) {
      console.error(erro);
      caixa.append(el('div', { class: 'it-vazio' }, 'Erro neste item: ' + erro.message));
    }
  });
  ligacoes.desenhar();

  return {
    elementos,
    ligacoes,
    revelar() {
      palco.classList.add('revelado');
      for (const c of controles) c.revelar?.();
      ligacoes.revelar();
    },
    destruir() {
      for (const c of controles) c.destruir?.();
      palco.querySelectorAll('audio, video').forEach((m) => m.pause());
    },
    teclaEspaco: controles.find((c) => c.teclaEspaco)?.teclaEspaco || null,
  };
}
