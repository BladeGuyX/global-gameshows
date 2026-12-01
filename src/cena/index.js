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

const ITENS = [texto, imagem, audio, video, multipla, ligar, oculta];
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

  function centro(id) {
    const i = caixas.get(id)?.item || itens.find((x) => x.id === id);
    return i ? [Number(i.x) + Number(i.l) / 2, Number(i.y) + Number(i.a) / 2] : null;
  }

  function linha(par, classe) {
    const [a, b] = par.split('|');
    const pa = centro(a);
    const pb = centro(b);
    if (!pa || !pb) return null;
    const l = document.createElementNS(SVG, 'line');
    l.setAttribute('x1', pa[0]); l.setAttribute('y1', pa[1]);
    l.setAttribute('x2', pb[0]); l.setAttribute('y2', pb[1]);
    l.setAttribute('class', classe);
    l.setAttribute('vector-effect', 'non-scaling-stroke');
    return l;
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
  const ctx = { modo, textos, somenteVer, textoCru, grupos: pergunta?.grupos || [], ligacoes };
  const controles = [];
  const elementos = new Map();

  itens.forEach((item, indice) => {
    // No editor, a vista "pergunta" não mostra itens da resposta, e a vista "resposta"
    // não mostra os que somem ao revelar.
    if (modo === 'editor' && fase === 'pergunta' && item.fase === 'resposta') return;
    if (modo === 'editor' && fase === 'resposta' && item.fase !== 'resposta' && item.esconderAoRevelar) return;
    const tipo = obterItem(item.tipo);
    const caixa = el('div', {
      class: `item item-${item.tipo} fase-${item.fase === 'resposta' ? 'resposta' : 'pergunta'}${item.esconderAoRevelar ? ' esconder-ao-revelar' : ''}`,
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
      controles.push(tipo.renderizar(caixa, item, ctx) || {});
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
