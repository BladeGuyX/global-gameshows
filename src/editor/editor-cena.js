// =====================================================================
// EDITOR VISUAL DA PERGUNTA ("Modificar pergunta").
//
// Mostra a pergunta exatamente como no jogo (mesmo palco 16:9) e permite:
//   • adicionar itens (texto, imagem, áudio, vídeo, múltipla escolha,
//     caixa de ligar, caixa oculta...) pelo menu "+ Adicionar";
//   • arrastar para mover, puxar as alças para mudar o tamanho
//     (segurando Alt: gruda nas guias de alinhamento), setas para ajustes finos;
//   • duplo clique num texto para escrever direto nele;
//   • painel à direita com todas as propriedades do item selecionado;
//   • alternar a vista entre "Pergunta" e "Resposta";
//   • desfazer/refazer (Ctrl+Z / Ctrl+Y), duplicar (Ctrl+D), apagar (Delete);
//   • selecionar VÁRIOS itens (Shift/Ctrl + clique, arrastar um laço no fundo ou Ctrl+A)
//     para mover, duplicar ou apagar todos juntos;
//   • recortar imagens (botão "✂ Recortar imagem" no painel);
//   • formatar SÓ UMA PARTE de um texto: ao escrever no texto aparece uma barra (cor, fonte,
//     tamanho, negrito...) que muda só o pedaço selecionado com o mouse.
// =====================================================================
import { el } from '../app.js';
import { criarPalco, montarCena, listaDeItens, obterItem } from '../cena/index.js';
import { PRESETS, completarItem, novoId } from '../cena/migrar.js';
import { urlMidia } from '../carregador.js';
import { prepararMidiasLocais } from '../armazem-gameshows.js';
import { montarCampos } from './campos.js';
import { escolherMidia } from './editor-midia.js';
import { TIPOS_DE_ACAO, ACAO_PONTOS } from '../cena/itens/pagar.js';
import { abrirModal } from '../componentes/modal.js';
import { aplicarEstilo, ajustarEstilos, montarTrechos } from '../cena/itens/texto.js';

const CORES_GRUPOS = ['#2ec4ff', '#ff5fd2', '#ffd23f', '#3ddc84', '#b26bff', '#ff8a3d'];
const SNAP = 0.8;   // distância (em % do palco) para "grudar" nas guias

/**
 * Abre o editor visual.
 *   { gameshowId, dados, pergunta (objeto do JSON com "itens"), titulo, textos: {categoria, valor},
 *     aoMudar(), aoFechar(), testar() }
 */
export async function abrirEditorCena(ctx) {
  const { pergunta } = ctx;
  pergunta.itens ||= [];
  await prepararMidiasLocais(ctx.gameshowId);

  let fase = 'pergunta';
  let selecionado = null;      // id do item selecionado (o "principal")
  const extras = new Set();    // outros itens selecionados junto (seleção múltipla)
  let editandoTexto = false;
  const desfazerPilha = [];
  const refazerPilha = [];

  // ---------- Estrutura ----------
  const { caixa: caixaPalco, palco } = criarPalco('palco-editor');
  const selecao = el('div', { class: 'ec-selecao' }, ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => el('span', { class: 'ec-alca ' + d, 'data-alca': d })));
  const guias = el('div', { class: 'ec-guias' });
  const laco = el('div', { class: 'ec-laco escondido' });   // retângulo de seleção ao arrastar no fundo
  const painel = el('aside', { class: 'ec-painel' });
  const botaoDesfazer = el('button', { class: 'botao pequeno', title: 'Desfazer (Ctrl+Z)', onclick: desfazer }, '↶');
  const botaoRefazer = el('button', { class: 'botao pequeno', title: 'Refazer (Ctrl+Y)', onclick: refazer }, '↷');
  const abas = el('div', { class: 'ec-fases' },
    el('button', { class: 'ec-fase', 'data-fase': 'pergunta', onclick: () => trocarFase('pergunta') }, '❓ Pergunta'),
    el('button', { class: 'ec-fase', 'data-fase': 'resposta', onclick: () => trocarFase('resposta') }, '✅ Resposta'));
  const menuAdicionar = criarMenuAdicionar();

  const raiz = el('div', { class: 'ec' },
    el('header', { class: 'ec-topo' },
      el('button', { class: 'botao principal', onclick: fechar }, '✓ Concluir'),
      el('h2', {}, ctx.titulo),
      abas,
      menuAdicionar,
      botaoDesfazer, botaoRefazer,
      el('button', { class: 'botao', onclick: () => ctx.testar?.() }, '▶ Testar'),
    ),
    el('div', { class: 'ec-corpo' },
      el('div', { class: 'ec-area' }, caixaPalco),
      painel,
    ),
  );
  document.body.append(raiz);

  // Clicar fora de um item (fundo, palco vazio, topo) tira a seleção.
  // No fundo/palco, arrastar desenha um laço que seleciona vários itens.
  raiz.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || editandoTexto) return;
    if (e.target.closest('.item, .ec-selecao, .ec-painel, button, input, select, textarea, label, .ec-menu')) return;
    if (e.target.closest('.ec-area')) iniciarLaco(e);
    else selecionar(null);
  });

  // ---------- Histórico (desfazer/refazer) ----------
  const retrato = () => JSON.stringify({ itens: pergunta.itens, grupos: pergunta.grupos || [] });
  let lotePendente = null;
  /** Guarda o estado ANTES de uma mudança. Mudanças seguidas (digitação) viram um só passo. */
  function antesDeMudar(agrupar = false) {
    if (agrupar && lotePendente) { clearTimeout(lotePendente); lotePendente = setTimeout(() => (lotePendente = null), 900); return; }
    desfazerPilha.push(retrato());
    if (desfazerPilha.length > 100) desfazerPilha.shift();
    refazerPilha.length = 0;
    if (agrupar) lotePendente = setTimeout(() => (lotePendente = null), 900);
    atualizarBotoesHistorico();
  }
  function aplicarRetrato(texto) {
    const { itens, grupos } = JSON.parse(texto);
    pergunta.itens = itens;
    if (grupos?.length) pergunta.grupos = grupos; else delete pergunta.grupos;
    if (selecionado && !itemPorId(selecionado)) selecionado = null;
    desenharTudo();
    ctx.aoMudar?.();
  }
  function desfazer() {
    if (!desfazerPilha.length) return;
    refazerPilha.push(retrato());
    aplicarRetrato(desfazerPilha.pop());
    atualizarBotoesHistorico();
  }
  function refazer() {
    if (!refazerPilha.length) return;
    desfazerPilha.push(retrato());
    aplicarRetrato(refazerPilha.pop());
    atualizarBotoesHistorico();
  }
  function atualizarBotoesHistorico() {
    botaoDesfazer.disabled = !desfazerPilha.length;
    botaoRefazer.disabled = !refazerPilha.length;
  }
  function mudou() { ctx.aoMudar?.(); }

  // ---------- Desenho ----------
  const itemPorId = (id) => pergunta.itens.find((i) => i.id === id);
  let cena = null;

  function desenharPalco() {
    const comUrls = { ...pergunta, itens: pergunta.itens.map((i) => (i.midia ? { ...i, midiaUrl: urlMidia(ctx.gameshowId, i.midia) } : i)) };
    // montarCena usa os objetos recebidos; para as ligações seguirem os itens ao arrastar,
    // copiamos x/y/l/a de volta a cada movimento (veja mover()).
    cena = montarCena(palco, comUrls, { modo: 'editor', fase, textos: ctx.textos, aoAlterarItem });
    cena.copias = comUrls.itens;
    for (const [id, caixa] of cena.elementos) {
      caixa.addEventListener('pointerdown', (e) => iniciarArraste(e, id));
      caixa.addEventListener('dblclick', (e) => editarTextoDireto(e, id));
    }
    palco.append(guias, selecao, laco);
    desenharSelecao();
  }

  // ---------- Seleção (um ou vários itens) ----------
  const idsSelecionados = () => (selecionado ? [selecionado, ...extras] : []);
  const itensSelecionados = () => idsSelecionados().map(itemPorId).filter(Boolean);
  /** Seleciona exatamente estes ids (o primeiro vira o principal). */
  function definirSelecao(lista) {
    if (editandoTexto) return;
    if (lista.join() === idsSelecionados().join()) return;
    selecionado = lista[0] || null;
    extras.clear();
    for (const id of lista.slice(1)) extras.add(id);
    desenharSelecao();
    desenharPainel();
  }
  /** Shift/Ctrl + clique: põe ou tira o item da seleção. */
  function alternarSelecao(id) {
    const lista = idsSelecionados();
    definirSelecao(lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);
  }

  /** Arrastar no fundo: laço que seleciona todos os itens que ele tocar. Só clicar = tira a seleção. */
  function iniciarLaco(e) {
    e.preventDefault();
    const somar = e.shiftKey || e.ctrlKey || e.metaKey;
    const rect = palco.getBoundingClientRect();
    const pct = (ev) => ({ x: ((ev.clientX - rect.left) / rect.width) * 100, y: ((ev.clientY - rect.top) / rect.height) * 100 });
    const inicio = pct(e);
    const antes = somar ? idsSelecionados() : [];
    let moveu = false;
    const mover = (ev) => {
      const p = pct(ev);
      if (!moveu && Math.abs(p.x - inicio.x) + Math.abs(p.y - inicio.y) < 0.5) return;
      moveu = true;
      const r = { x: Math.min(p.x, inicio.x), y: Math.min(p.y, inicio.y), l: Math.abs(p.x - inicio.x), a: Math.abs(p.y - inicio.y) };
      Object.assign(laco.style, { left: r.x + '%', top: r.y + '%', width: r.l + '%', height: r.a + '%' });
      laco.classList.remove('escondido');
      const dentro = pergunta.itens
        .filter((i) => cena.elementos.has(i.id) && i.x < r.x + r.l && i.x + i.l > r.x && i.y < r.y + r.a && i.y + i.a > r.y)
        .map((i) => i.id);
      definirSelecao([...new Set([...antes, ...dentro])]);
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      laco.classList.add('escondido');
      if (!moveu && !somar) selecionar(null);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }

  function desenharSelecao() {
    // tira da seleção o que não existe mais ou não aparece nesta vista
    if (cena) {
      const validos = idsSelecionados().filter((id) => itemPorId(id) && cena.elementos.has(id));
      selecionado = validos[0] || null;
      extras.clear();
      for (const id of validos.slice(1)) extras.add(id);
    }
    const item = selecionado && itemPorId(selecionado);
    const visivel = item && cena?.elementos.has(item.id);
    selecao.classList.toggle('escondido', !visivel || extras.size > 0);
    for (const c of cena?.elementos.values() || []) c.classList.remove('ec-selecionado', 'ec-multi');
    if (!visivel) return;
    if (extras.size) {
      // vários: cada um ganha um contorno (sem alças de tamanho)
      for (const id of idsSelecionados()) cena.elementos.get(id)?.classList.add('ec-multi');
      return;
    }
    cena.elementos.get(item.id).classList.add('ec-selecionado');
    Object.assign(selecao.style, { left: item.x + '%', top: item.y + '%', width: item.l + '%', height: item.a + '%' });
  }

  function desenharTudo() {
    for (const b of abas.children) b.classList.toggle('ativa', b.dataset.fase === fase);
    desenharPalco();
    desenharPainel();
    atualizarBotoesHistorico();
  }

  let timerPalco = null;
  /** Redesenha o palco com um pequeno atraso (enquanto digita no painel). */
  /** Mudança feita direto no palco por um item (ex.: arrastar a mira do zoom da imagem). */
  function aoAlterarItem(id, mudancas) {
    const item = itemPorId(id);
    if (!item) return;
    antesDeMudar();
    Object.assign(item, mudancas);
    selecionado = id;
    extras.clear();
    mudou();
    desenharPalco();
    desenharPainel();
  }

  function redesenharPalcoDepois() {
    clearTimeout(timerPalco);
    timerPalco = setTimeout(desenharPalco, 180);
  }

  function selecionar(id) {
    if (editandoTexto) return;
    selecionado = id;
    extras.clear();
    desenharSelecao();
    desenharPainel();
  }

  function trocarFase(nova) {
    fase = nova;
    const item = selecionado && itemPorId(selecionado);
    if (item && ((fase === 'pergunta' && item.fase === 'resposta') || (fase === 'resposta' && item.fase !== 'resposta' && item.esconderAoRevelar))) selecionado = null;
    desenharTudo();
  }

  // ---------- Arrastar e redimensionar ----------
  function linhasGuia(ignorar) {
    const v = [0, 50, 100];
    const h = [0, 50, 100];
    for (const i of pergunta.itens) {
      if (i.id === ignorar || !cena.elementos.has(i.id)) continue;
      v.push(i.x, i.x + i.l / 2, i.x + i.l);
      h.push(i.y, i.y + i.a / 2, i.y + i.a);
    }
    return { v, h };
  }

  /** Procura a guia mais próxima de algum dos pontos. Devolve o ajuste e a guia. */
  function grudar(pontos, guiasLista) {
    let melhor = null;
    for (const p of pontos) for (const g of guiasLista) {
      const d = g - p;
      if (Math.abs(d) <= SNAP && (!melhor || Math.abs(d) < Math.abs(melhor.d))) melhor = { d, g };
    }
    return melhor;
  }

  function mostrarGuias(listaV, listaH) {
    guias.replaceChildren(
      ...listaV.map((x) => el('span', { class: 'ec-guia v', style: { left: x + '%' } })),
      ...listaH.map((y) => el('span', { class: 'ec-guia h', style: { top: y + '%' } })),
    );
  }

  function iniciarArraste(e, id, alca = null) {
    if (editandoTexto || e.button !== 0) return;
    // Botões dos players de áudio/vídeo funcionam no editor (só seleciona o item, sem arrastar)
    if (!alca && e.target.closest?.('.player, .it-imagem-botoes')) {
      if (selecionado !== id) selecionar(id);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    // Shift/Ctrl + clique: põe/tira o item da seleção múltipla
    if (!alca && (e.shiftKey || e.ctrlKey || e.metaKey)) { alternarSelecao(id); return; }
    // Arrastar um item que faz parte de uma seleção múltipla move todos juntos
    const emGrupo = !alca && extras.size > 0 && idsSelecionados().includes(id);
    const jaEstavaSelecionado = selecionado === id && !extras.size;
    if (!emGrupo && (selecionado !== id || extras.size)) selecionar(id);
    const item = itemPorId(id);
    if (!item) return;
    const rect = palco.getBoundingClientRect();
    const inicio = { mx: e.clientX, my: e.clientY, x: item.x, y: item.y, l: item.l, a: item.a };
    const grupo = emGrupo ? itensSelecionados().map((i) => ({ item: i, x: i.x, y: i.y })) : [];
    const antes = retrato();
    const { v, h } = linhasGuia(id);
    let moveu = false;
    const arred = (n) => Math.round(n * 10) / 10;

    const mover = (ev) => {
      const dx = ((ev.clientX - inicio.mx) / rect.width) * 100;
      const dy = ((ev.clientY - inicio.my) / rect.height) * 100;
      if (!moveu && Math.abs(dx) + Math.abs(dy) < 0.3) return;
      moveu = true;
      if (emGrupo) {
        for (const g of grupo) {
          Object.assign(g.item, { x: arred(g.x + dx), y: arred(g.y + dy) });
          atualizarCaixa(g.item);
        }
        cena.ligacoes.desenhar();
        return;
      }
      let { x, y, l, a } = inicio;
      const gv = [];
      const gh = [];
      if (!alca) {
        x = inicio.x + dx;
        y = inicio.y + dy;
        if (ev.altKey) {
          const sx = grudar([x, x + l / 2, x + l], v);
          if (sx) { x += sx.d; gv.push(sx.g); }
          const sy = grudar([y, y + a / 2, y + a], h);
          if (sy) { y += sy.d; gh.push(sy.g); }
        }
      } else {
        if (alca.includes('e')) { l = inicio.l + dx; const s = ev.altKey && grudar([x + l], v); if (s) { l += s.d; gv.push(s.g); } }
        if (alca.includes('s')) { a = inicio.a + dy; const s = ev.altKey && grudar([y + a], h); if (s) { a += s.d; gh.push(s.g); } }
        if (alca.includes('w')) { x = inicio.x + dx; const s = ev.altKey && grudar([x], v); if (s) { x += s.d; gv.push(s.g); } l = inicio.l + (inicio.x - x); }
        if (alca.includes('n')) { y = inicio.y + dy; const s = ev.altKey && grudar([y], h); if (s) { y += s.d; gh.push(s.g); } a = inicio.a + (inicio.y - y); }
        l = Math.max(2, l); a = Math.max(2, a);
      }
      Object.assign(item, { x: arred(x), y: arred(y), l: arred(l), a: arred(a) });
      atualizarCaixa(item);
      cena.ligacoes.desenhar();
      desenharSelecao();
      mostrarGuias(gv, gh);
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      guias.replaceChildren();
      if (moveu) {
        desfazerPilha.push(antes);
        refazerPilha.length = 0;
        mudou();
        desenharPalco();
        desenharPainel();
      } else if (emGrupo) {
        selecionar(id);   // só clicou num dos selecionados: fica só ele
      } else if (jaEstavaSelecionado && !alca) {
        // clicou de novo num item já selecionado: começa a escrever nele
        editarTextoDireto(ultimoPonteiro, id);
      }
    };
    let ultimoPonteiro = { clientX: e.clientX, clientY: e.clientY, stopPropagation() {} };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }
  /** Atualiza só a caixa do item no palco (sem redesenhar tudo), para arrastar ficar leve. */
  function atualizarCaixa(item) {
    const caixa = cena.elementos.get(item.id);
    if (caixa) Object.assign(caixa.style, { left: item.x + '%', top: item.y + '%', width: item.l + '%', height: item.a + '%' });
    const copia = cena.copias.find((c) => c.id === item.id);
    if (copia) Object.assign(copia, { x: item.x, y: item.y, l: item.l, a: item.a });
  }

  selecao.addEventListener('pointerdown', (e) => {
    const alca = e.target.dataset?.alca;
    if (alca && selecionado) iniciarArraste(e, selecionado, alca);
  });

  // ---------- Escrever direto no texto (clique num item já selecionado, ou duplo clique) ----------
  /** Descobre qual texto do item está no ponto clicado e como ler/gravar esse texto. */
  function alvoDeTexto(caixa, item, x, y) {
    if (item.tipo === 'multipla') {
      // (no editor os filhos não recebem cliques, então procura pela posição de cada alternativa)
      const todas = [...caixa.querySelectorAll('.alternativa')];
      const i = todas.findIndex((n) => { const r = n.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
      if (i < 0) return null;
      const alt = todas[i];
      return {
        elemento: alt.querySelector('.alternativa-texto'),
        ler: () => (item.alternativas || [])[i] || '',
        gravar: (t) => { item.alternativas[i] = t; },
      };
    }
    const seletor = { texto: '.it-texto-conteudo', ligar: '.it-ligar-texto', oculta: '.it-oculta-texto', pagar: '.it-pagar-texto' }[item.tipo];
    const elemento = seletor && caixa.querySelector(seletor);
    if (!elemento) return null;
    if (item.tipo === 'texto') {
      // o item "texto" aceita formatação de partes ("estilos"), que acompanha as mudanças do texto
      return {
        elemento, estilos: true,
        ler: () => item.texto || '',
        gravar: (t) => {
          item.estilos = ajustarEstilos(item.estilos, item.texto || '', t);
          if (!item.estilos?.length) delete item.estilos;
          item.texto = t;
        },
      };
    }
    return { elemento, ler: () => item.texto || '', gravar: (t) => { item.texto = t; } };
  }

  function editarTextoDireto(e, id) {
    const item = itemPorId(id);
    const caixa = item && cena.elementos.get(id);
    if (!caixa || editandoTexto) return;
    const alvo = alvoDeTexto(caixa, item, e.clientX, e.clientY);
    if (!alvo) return;
    e.stopPropagation?.();
    const elemento = alvo.elemento;
    const original = alvo.ler();
    editandoTexto = true;
    caixa.classList.add('ec-editando');
    // mostra o texto cru (com {categoria}, {valor}), com as partes formatadas
    if (alvo.estilos) elemento.replaceChildren(...montarTrechos(original, item.estilos));
    else elemento.textContent = original;
    elemento.contentEditable = 'plaintext-only';
    elemento.focus();
    // Cursor onde clicou (ou no fim do texto)
    const sel = document.getSelection();
    const pos = document.caretPositionFromPoint?.(e.clientX, e.clientY);
    const faixa = document.createRange();
    if (pos && elemento.contains(pos.offsetNode)) { faixa.setStart(pos.offsetNode, pos.offset); faixa.collapse(true); }
    else { faixa.selectNodeContents(elemento); faixa.collapse(false); }
    sel.removeAllRanges();
    sel.addRange(faixa);

    // Barra de formatação: muda só o pedaço selecionado com o mouse
    let barra = null;
    let ultimaSelecao = null;   // guardada porque a barra (cor, fonte) pode tirar o foco do texto
    const lembrarSelecao = () => { const s = offsetsDaSelecao(elemento); if (s) ultimaSelecao = s; };
    if (alvo.estilos) {
      document.addEventListener('selectionchange', lembrarSelecao);
      barra = criarBarraTexto((mudanca) => {
        const s = ultimaSelecao;
        if (!s || s.de === s.ate) {
          barra.avisar('Selecione um pedaço do texto com o mouse primeiro');
          elemento.focus();
          return;
        }
        const atual = elemento.textContent;
        antesDeMudar();
        alvo.gravar(atual);
        item.estilos = aplicarEstilo(atual, item.estilos, s.de, s.ate, mudanca);
        if (!item.estilos.length) delete item.estilos;
        mudou();
        elemento.replaceChildren(...montarTrechos(atual, item.estilos));
        elemento.focus();
        restaurarSelecao(elemento, s.de, s.ate);
      });
      raiz.append(barra);
      posicionarBarra(barra, caixa);
      barra.addEventListener('focusout', (ev) => {
        if (!ev.relatedTarget || (!barra.contains(ev.relatedTarget) && ev.relatedTarget !== elemento)) terminar(true);
      });
    }

    let terminou = false;
    const terminar = (salvar) => {
      if (terminou) return;
      terminou = true;
      elemento.removeEventListener('blur', aoSair);
      elemento.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('selectionchange', lembrarSelecao);
      barra?.remove();
      editandoTexto = false;
      if (salvar && elemento.textContent !== alvo.ler()) {
        antesDeMudar();
        alvo.gravar(elemento.textContent);
        mudou();
      }
      desenharPalco();
      desenharPainel();
    };
    // sair do texto termina a edição (menos quando o foco vai para a barra de formatação)
    const aoSair = (ev) => { if (barra && ev.relatedTarget && barra.contains(ev.relatedTarget)) return; terminar(true); };
    const aoTeclar = (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); terminar(false); }
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); terminar(true); }
    };
    elemento.addEventListener('blur', aoSair);
    elemento.addEventListener('keydown', aoTeclar);
  }

  /** Barra flutuante de formatação do texto. "aplicar(mudanca)" muda o pedaço selecionado. */
  function criarBarraTexto(aplicar) {
    const botao = (rotulo, titulo, mudanca, classe = '') => el('button', {
      class: 'ec-bt ' + classe, title: titulo, type: 'button',
      onpointerdown: (e) => e.preventDefault(),     // não tira o foco do texto (a seleção continua)
      onclick: () => aplicar(mudanca),
    }, rotulo);
    const cor = el('input', { type: 'color', value: '#ff5fd2' });
    cor.addEventListener('change', () => aplicar({ cor: cor.value }));
    const fundo = el('input', { type: 'color', value: '#3a0d5c' });
    fundo.addEventListener('change', () => aplicar({ fundo: fundo.value }));
    const fonte = el('select', { class: 'ec-bt-fonte', title: 'Fonte do pedaço selecionado' },
      [['', 'Fonte…'], ['titulo', 'Títulos (mangá)'], ['numero', 'Números'], ['texto', 'Texto']].map(([v, r]) => el('option', { value: v }, r)));
    fonte.addEventListener('change', () => { const v = fonte.value; fonte.value = ''; if (v) aplicar({ fonte: v }); });
    const dica = el('span', { class: 'ec-bt-dica' }, 'Selecione uma parte e escolha:');
    const barra = el('div', { class: 'ec-barra-texto' },
      dica,
      el('label', { class: 'ec-bt ec-bt-cor', title: 'Cor das letras do pedaço' }, 'A', cor),
      el('label', { class: 'ec-bt ec-bt-cor', title: 'Marca-texto (cor de fundo do pedaço)' }, '🖍', fundo),
      fonte,
      botao('A−', 'Letra menor', { escala: 'menor' }),
      botao('A+', 'Letra maior', { escala: 'maior' }),
      botao('B', 'Negrito', { negrito: 'alternar' }, 'b'),
      botao('I', 'Itálico', { italico: 'alternar' }, 'i'),
      botao('U', 'Sublinhado', { sublinhado: 'alternar' }, 'u'),
      botao('⌫', 'Tirar toda a formatação do pedaço', { limpar: true }));
    // clicar no fundo da barra não tira o foco do texto
    barra.addEventListener('pointerdown', (e) => { if (!e.target.closest('select, input, label')) e.preventDefault(); });
    let timer = null;
    barra.avisar = (texto) => {
      dica.textContent = texto;
      dica.classList.add('aviso');
      clearTimeout(timer);
      timer = setTimeout(() => { dica.textContent = 'Selecione uma parte e escolha:'; dica.classList.remove('aviso'); }, 2500);
    };
    return barra;
  }

  /** Coloca a barra logo acima do texto (ou abaixo, se não couber). */
  function posicionarBarra(barra, caixa) {
    const r = caixa.getBoundingClientRect();
    const b = barra.getBoundingClientRect();
    let top = r.top - b.height - 10;
    if (top < 60) top = r.bottom + 10;
    const left = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
    Object.assign(barra.style, { top: top + 'px', left: left + 'px' });
  }

  // ---------- Adicionar itens ----------
  function criarMenuAdicionar() {
    const lista = el('div', { class: 'ec-menu escondido' });
    const opcoes = [
      ...listaDeItens().map((t) => ({ rotulo: t.rotulo, icone: t.icone, criar: () => ({ tipo: t.nome, ...t.criar() }) })),
      { separador: true },
      // categoria e valor continuam na tela depois de revelar
      { rotulo: 'Nome da categoria', icone: '🏷', criar: () => ({ ...PRESETS.categoria(), fase: 'pergunta' }) },
      { rotulo: 'Valor do quadrado', icone: '💯', criar: () => ({ ...PRESETS.valor(), fase: 'pergunta' }) },
      { rotulo: 'Texto de pergunta (grande)', icone: '❓', criar: () => PRESETS.pergunta('Nova pergunta') },
      { rotulo: 'Faixa "RESPOSTA"', icone: '🎗', criar: PRESETS.rotuloResposta },
      { rotulo: 'Texto de resposta (amarelo)', icone: '✅', criar: () => PRESETS.resposta('Resposta') },
    ];
    for (const o of opcoes) {
      if (o.separador) { lista.append(el('hr')); continue; }
      lista.append(el('button', { onclick: () => { lista.classList.add('escondido'); adicionar(o.criar()); } }, el('span', {}, o.icone), o.rotulo));
    }
    const botao = el('button', { class: 'botao secundario', onclick: (e) => { e.stopPropagation(); lista.classList.toggle('escondido'); } }, '+ Adicionar ▾');
    document.addEventListener('pointerdown', fecharMenu);
    function fecharMenu(e) { if (!e.target.closest('.ec-menu-caixa')) lista.classList.add('escondido'); }
    criarMenuAdicionar.limpar = () => document.removeEventListener('pointerdown', fecharMenu);
    return el('div', { class: 'ec-menu-caixa' }, botao, lista);
  }

  async function adicionar(novo) {
    antesDeMudar();
    const l = novo.l ?? 30;
    const a = novo.a ?? 15;
    const item = completarItem({ x: Math.round((50 - l / 2) * 10) / 10, y: Math.round((50 - a / 2) * 10) / 10, ...novo, l, a });
    // O padrão de "Quando aparece" segue a vista em que o item foi colocado:
    // vista "Pergunta" → só na pergunta (some ao revelar); vista "Resposta" → só na resposta.
    if (!novo.fase) {
      item.fase = fase === 'resposta' ? 'resposta' : 'pergunta';
      if (fase === 'pergunta') item.esconderAoRevelar = true;
    }
    if (fase === 'pergunta' && item.fase === 'resposta') trocarFaseSilencioso('resposta');
    if (item.tipo === 'ligar') prepararCaixaDeLigar(item);
    pergunta.itens.push(item);
    selecionado = item.id;
    mudou();
    desenharTudo();
    // Imagem/áudio/vídeo: já pede o arquivo
    if (['imagem', 'audio', 'video'].includes(item.tipo)) {
      const aceita = { imagem: 'image/*', audio: 'audio/*', video: 'video/*' }[item.tipo];
      const escolhido = await escolherMidia(ctx.gameshowId, { aceita });
      if (escolhido) { item.midia = escolhido; mudou(); desenharTudo(); }
    }
  }
  function trocarFaseSilencioso(nova) { fase = nova; }

  /** Caixa de ligar nova: cria dois grupos na primeira vez e alterna entre eles. */
  function prepararCaixaDeLigar(item) {
    pergunta.grupos ||= [];
    if (!pergunta.grupos.length) {
      pergunta.grupos.push({ id: novoId('g'), nome: 'Grupo A', cor: CORES_GRUPOS[0] }, { id: novoId('g'), nome: 'Grupo B', cor: CORES_GRUPOS[1] });
    }
    const contagem = (g) => pergunta.itens.filter((i) => i.tipo === 'ligar' && i.grupo === g.id).length;
    const grupo = [...pergunta.grupos].sort((a, b) => contagem(a) - contagem(b))[0];
    item.grupo = grupo.id;
    // posiciona na coluna do grupo (uma coluna por grupo), uma embaixo da outra
    posicionarNaColunaDoGrupo(item, grupo, contagem(grupo));
  }

  function posicionarNaColunaDoGrupo(item, grupo, quantos) {
    const n = Math.max(2, pergunta.grupos.length);
    const indiceGrupo = Math.max(0, pergunta.grupos.indexOf(grupo));
    const largura = 92 / n;
    item.l = Math.min(item.l || 22, largura - 6);
    item.x = Math.round((4 + indiceGrupo * largura + (largura - item.l) / 2) * 10) / 10;
    item.y = Math.min(80, 32 + quantos * 15);
  }

  // ---------- Ações sobre o item selecionado ----------
  function apagarSelecionado() {
    const ids = itensSelecionados().map((i) => i.id);
    if (!ids.length) return;
    antesDeMudar();
    pergunta.itens = pergunta.itens.filter((i) => !ids.includes(i.id));
    for (const i of pergunta.itens) if (i.ligaCom) i.ligaCom = i.ligaCom.filter((x) => !ids.includes(x));
    for (const i of pergunta.itens) if (i.acoes) i.acoes = i.acoes.filter((a) => !ids.includes(a.alvo));
    selecionado = null;
    extras.clear();
    mudou();
    desenharTudo();
  }
  function duplicarSelecionado() {
    const itens = itensSelecionados();
    if (!itens.length) return;
    antesDeMudar();
    const novos = itens.map((item) => {
      const copia = { ...structuredClone(item), id: novoId(), x: Math.min(95, item.x + 2), y: Math.min(95, item.y + 2) };
      if (copia.ligaCom) copia.ligaCom = [];
      pergunta.itens.splice(pergunta.itens.indexOf(item) + 1, 0, copia);
      return copia.id;
    });
    selecionado = novos[0];
    extras.clear();
    for (const id of novos.slice(1)) extras.add(id);
    mudou();
    desenharTudo();
  }
  function moverCamada(direcao) {
    const item = selecionado && itemPorId(selecionado);
    if (!item) return;
    const i = pergunta.itens.indexOf(item);
    const j = direcao === 'frente' ? pergunta.itens.length - 1 : 0;
    if (i === j) return;
    antesDeMudar();
    pergunta.itens.splice(i, 1);
    pergunta.itens.splice(j, 0, item);
    mudou();
    desenharTudo();
  }
  function empurrar(dx, dy) {
    const itens = itensSelecionados();
    if (!itens.length) return;
    antesDeMudar(true);
    for (const item of itens) {
      item.x = Math.round((item.x + dx) * 10) / 10;
      item.y = Math.round((item.y + dy) * 10) / 10;
    }
    mudou();
    desenharPalco();
    desenharPainel();
  }

  // ---------- Painel de propriedades ----------
  function rotuloDoItem(i) {
    const tipo = obterItem(i.tipo);
    const texto = (i.texto || (i.alternativas || []).filter(Boolean).join(' / ') || i.midia || '').toString().replace(/\s+/g, ' ').slice(0, 40);
    return `${tipo?.icone || '•'} ${texto || tipo?.rotulo || i.tipo}`;
  }

  function desenharPainel() {
    const item = selecionado && itemPorId(selecionado);
    painel.replaceChildren(extras.size ? painelMultiplo() : item ? painelDoItem(item) : painelGeral());
  }

  /** Painel quando há vários itens selecionados. */
  function painelMultiplo() {
    const itens = itensSelecionados();
    return el('div', { class: 'ec-painel-conteudo' },
      el('div', { class: 'ec-item-topo' },
        el('h3', {}, `${itens.length} itens selecionados`),
        el('button', { class: 'botao-icone', title: 'Tirar a seleção (Esc)', onclick: () => selecionar(null) }, '✕')),
      el('div', { class: 'ec-acoes' },
        el('button', { class: 'botao pequeno', title: 'Duplicar (Ctrl+D)', onclick: duplicarSelecionado }, '⧉ Duplicar todos'),
        el('button', { class: 'botao pequeno perigo-suave', title: 'Apagar (Delete)', onclick: apagarSelecionado }, '🗑 Apagar todos')),
      el('p', { class: 'campo-ajuda' }, 'Arraste qualquer um deles para mover todos juntos (ou use as setas). Shift/Ctrl + clique põe ou tira um item da seleção.'),
      el('h4', {}, 'Selecionados'),
      el('div', { class: 'ec-lista-itens' }, itens.map((i) => el('button', { class: 'ec-item-linha', onclick: () => selecionar(i.id) }, el('span', {}, rotuloDoItem(i))))),
    );
  }

  function painelGeral() {
    const visiveis = pergunta.itens.filter((i) => cena?.elementos.has(i.id));
    return el('div', { class: 'ec-painel-conteudo' },
      el('h3', {}, fase === 'pergunta' ? 'Vista: Pergunta' : 'Vista: Resposta'),
      el('p', { class: 'campo-ajuda' }, fase === 'pergunta'
        ? 'Como a pergunta aparece ao abrir o quadrado. Itens "só na resposta" ficam escondidos aqui.'
        : 'Como fica depois de clicar em "Revelar resposta". Itens novos criados aqui aparecem só na resposta.'),
      fase === 'pergunta' ? el('p', { class: 'campo-ajuda' }, 'Itens novos criados aqui aparecem só na pergunta (somem ao revelar). Dá para mudar em "Quando aparece".') : null,
      el('h4', {}, 'Itens'),
      el('div', { class: 'ec-lista-itens' }, visiveis.length
        ? [...visiveis].reverse().map((i) => el('button', { class: 'ec-item-linha', onclick: (e) => (e.shiftKey || e.ctrlKey ? alternarSelecao(i.id) : selecionar(i.id)) },
            el('span', {}, rotuloDoItem(i)),
            el('small', {}, i.fase === 'resposta' ? 'resposta' : i.esconderAoRevelar ? 'some ao revelar' : '')))
        : el('p', { class: 'vazio' }, 'Nada aqui ainda. Use "+ Adicionar".')),
      painelGrupos(),
      el('h4', {}, 'Dicas'),
      el('ul', { class: 'ec-dicas' },
        el('li', {}, 'Arraste para mover; puxe as bolinhas para mudar o tamanho. Segure Alt para grudar nas guias de alinhamento.'),
        el('li', {}, 'Para escrever: clique num texto já selecionado (ou dê duplo clique). Ctrl+Enter ou clicar fora termina.'),
        el('li', {}, 'Áudios e vídeos tocam direto aqui pelos botões do player.'),
        el('li', {}, 'Setas movem o item (Shift = mais rápido). Delete apaga. Ctrl+D duplica. Ctrl+Z desfaz.'),
        el('li', {}, 'Vários itens: Shift/Ctrl + clique, ou arraste no fundo para laçar. Ctrl+A seleciona todos. Clicar no fundo tira a seleção.'),
      ),
    );
  }

  function novoGrupo() {
    pergunta.grupos ||= [];
    const g = { id: novoId('g'), nome: 'Grupo ' + String.fromCharCode(65 + pergunta.grupos.length), cor: CORES_GRUPOS[pergunta.grupos.length % CORES_GRUPOS.length] };
    pergunta.grupos.push(g);
    return g;
  }

  function painelGrupos() {
    const grupos = pergunta.grupos || [];
    const caixas = pergunta.itens.filter((i) => i.tipo === 'ligar');
    if (!grupos.length && !caixas.length) return null;
    return el('div', {},
      el('h4', {}, '🔗 Grupos das caixas de ligar'),
      el('p', { class: 'campo-ajuda' }, 'Caixas do mesmo grupo têm a mesma cor e não podem ser ligadas entre si.'),
      ...grupos.map((g) => {
        const obj = { cor: g.cor };
        return el('div', { class: 'ec-grupo' },
          el('input', { class: 'campo', value: g.nome, oninput: (e) => { antesDeMudar(true); g.nome = e.target.value; mudou(); } }),
          montarCampos([{ nome: 'cor', rotulo: '', tipo: 'cor', padrao: g.cor }], obj, () => { antesDeMudar(true); g.cor = obj.cor || g.cor; mudou(); redesenharPalcoDepois(); }),
          el('button', { class: 'botao-icone', title: 'Apagar grupo', onclick: () => {
            antesDeMudar();
            pergunta.grupos = grupos.filter((x) => x !== g);
            for (const c of caixas) if (c.grupo === g.id) delete c.grupo;
            mudou(); desenharTudo();
          } }, '🗑'));
      }),
      el('button', { class: 'botao pequeno', onclick: () => { antesDeMudar(); novoGrupo(); mudou(); desenharTudo(); } }, '+ Grupo (quantos quiser)'),
    );
  }

  function painelDoItem(item) {
    const tipo = obterItem(item.tipo);
    let textoAnterior = item.texto;
    const aoMudarCampo = () => {
      // texto mudou no painel: as partes formatadas acompanham
      if (item.estilos && item.texto !== textoAnterior) {
        item.estilos = ajustarEstilos(item.estilos, textoAnterior || '', item.texto || '');
        if (!item.estilos.length) delete item.estilos;
      }
      textoAnterior = item.texto;
      antesDeMudar(true); mudou(); redesenharPalcoDepois();
    };

    const aparece = el('select', { class: 'campo' },
      el('option', { value: 'sempre' }, 'Na pergunta (e continua na resposta)'),
      el('option', { value: 'some' }, 'Só na pergunta (some ao revelar)'),
      el('option', { value: 'resposta' }, 'Só na resposta'),
      el('option', { value: 'acao' }, 'Só quando uma ação mandar (pagamento ou senha)'));
    aparece.value = item.invisivel ? 'acao' : item.fase === 'resposta' ? 'resposta' : item.esconderAoRevelar ? 'some' : 'sempre';
    aparece.addEventListener('change', () => {
      antesDeMudar();
      item.fase = aparece.value === 'resposta' ? 'resposta' : 'pergunta';
      if (aparece.value === 'some') item.esconderAoRevelar = true; else delete item.esconderAoRevelar;
      if (aparece.value === 'acao') item.invisivel = true; else delete item.invisivel;
      mudou();
      trocarFase(item.fase === 'resposta' ? 'resposta' : fase === 'resposta' && item.esconderAoRevelar ? 'pergunta' : fase);
    });

    const posicao = montarCampos([
      { nome: 'x', rotulo: 'X (%)', tipo: 'numero', passo: 0.5 },
      { nome: 'y', rotulo: 'Y (%)', tipo: 'numero', passo: 0.5 },
      { nome: 'l', rotulo: 'Largura (%)', tipo: 'numero', passo: 0.5 },
      { nome: 'a', rotulo: 'Altura (%)', tipo: 'numero', passo: 0.5 },
    ], item, () => { antesDeMudar(true); for (const k of ['x', 'y', 'l', 'a']) item[k] = Number(item[k]) || 0; mudou(); redesenharPalcoDepois(); }, {});
    posicao.classList.add('ec-posicao');

    return el('div', { class: 'ec-painel-conteudo' },
      el('div', { class: 'ec-item-topo' },
        el('h3', {}, `${tipo?.icone || '•'} ${tipo?.rotulo || item.tipo}`),
        el('button', { class: 'botao-icone', title: 'Fechar (Esc)', onclick: () => selecionar(null) }, '✕')),
      el('div', { class: 'ec-acoes' },
        el('button', { class: 'botao pequeno', title: 'Duplicar (Ctrl+D)', onclick: duplicarSelecionado }, '⧉ Duplicar'),
        el('button', { class: 'botao pequeno', title: 'Trazer para frente', onclick: () => moverCamada('frente') }, '⬆ Frente'),
        el('button', { class: 'botao pequeno', title: 'Enviar para trás', onclick: () => moverCamada('tras') }, '⬇ Trás'),
        el('button', { class: 'botao pequeno perigo-suave', title: 'Apagar (Delete)', onclick: apagarSelecionado }, '🗑 Apagar')),
      el('label', { class: 'rotulo' }, 'Quando aparece'),
      aparece,
      tipo ? montarCampos(tipo.campos || [], item, aoMudarCampo, { gameshowId: ctx.gameshowId }) : null,
      item.tipo === 'imagem' && pergunta.itens.some((i) => (i.tipo === 'pagar' || (i.tipo === 'digitar' && i.modoSenha)) && (i.acoes || []).some((ac) => ac.tipo === 'revelarMais' && ac.alvo === item.id))
        ? el('p', { class: 'campo-ajuda' }, '💰 Esta imagem é revelada por uma caixa de pagamento ou senha (sem os botões Começar/Revelar mais).') : null,
      item.tipo === 'texto' && item.estilos?.length ? el('div', { class: 'ec-acoes' },
        el('button', { class: 'botao pequeno', title: 'Tira cor, fonte, tamanho etc. das partes do texto', onclick: () => { antesDeMudar(); delete item.estilos; mudou(); desenharPalco(); desenharPainel(); } }, '⌫ Tirar formatação das partes')) : null,
      item.tipo === 'imagem' && item.midia ? el('div', { class: 'ec-acoes' },
        el('button', { class: 'botao pequeno', onclick: () => abrirRecorte(item) }, item.recorte ? '✂ Mudar recorte' : '✂ Recortar imagem'),
        item.recorte ? el('button', { class: 'botao pequeno', onclick: () => { antesDeMudar(); delete item.recorte; mudou(); desenharPalco(); desenharPainel(); } }, '⛶ Imagem inteira') : null) : null,
      item.tipo === 'ligar' ? painelLigacoes(item) : null,
      item.tipo === 'pagar' || (item.tipo === 'digitar' && item.modoSenha) ? painelAcoes(item) : null,
      el('h4', {}, 'Posição e tamanho'),
      posicao,
      el('div', { class: 'ec-acoes' },
        el('button', { class: 'botao pequeno', onclick: () => { antesDeMudar(); item.x = Math.round((50 - item.l / 2) * 10) / 10; mudou(); desenharPalco(); desenharPainel(); } }, '↔ Centralizar'),
        el('button', { class: 'botao pequeno', onclick: () => { antesDeMudar(); item.y = Math.round((50 - item.a / 2) * 10) / 10; mudou(); desenharPalco(); desenharPainel(); } }, '↕ Centralizar')),
    );
  }

  /** Grupo da caixa e com quais outras ela deve ser ligada (a resposta certa). */
  function painelLigacoes(item) {
    const grupos = pergunta.grupos || [];
    const seletor = el('select', { class: 'campo' },
      el('option', { value: '' }, 'Sem grupo'),
      grupos.map((g) => el('option', { value: g.id }, g.nome)),
      el('option', { value: '__novo' }, '+ Novo grupo…'));
    seletor.value = item.grupo || '';
    seletor.addEventListener('change', () => {
      antesDeMudar();
      if (seletor.value === '__novo') item.grupo = novoGrupo().id;
      else if (seletor.value) item.grupo = seletor.value;
      else delete item.grupo;
      // ligações com caixas do mesmo grupo deixam de valer
      for (const outra of pergunta.itens) {
        if (outra.tipo !== 'ligar' || outra === item || !item.grupo || outra.grupo !== item.grupo) continue;
        item.ligaCom = (item.ligaCom || []).filter((x) => x !== outra.id);
        outra.ligaCom = (outra.ligaCom || []).filter((x) => x !== item.id);
      }
      mudou(); desenharTudo();
    });
    const outras = pergunta.itens.filter((i) => i.tipo === 'ligar' && i !== item && (!item.grupo || i.grupo !== item.grupo));
    const marcadas = new Set(item.ligaCom || []);
    return el('div', { class: 'ec-ligacoes' },
      el('label', { class: 'rotulo' }, 'Grupo (cor)'),
      seletor,
      el('label', { class: 'rotulo' }, 'Deve ser ligada com (resposta certa):'),
      outras.length
        ? el('div', { class: 'ec-checklist' }, outras.map((o) => el('label', { class: 'campo-check' },
            el('input', { type: 'checkbox', checked: marcadas.has(o.id), onchange: (e) => {
              antesDeMudar();
              item.ligaCom = (item.ligaCom || []).filter((x) => x !== o.id);
              o.ligaCom = (o.ligaCom || []).filter((x) => x !== item.id);
              if (e.target.checked) { item.ligaCom.push(o.id); o.ligaCom.push(item.id); }
              mudou(); desenharPalco();
            } }),
            ' ', rotuloDoItem(o))))
        : el('p', { class: 'campo-ajuda' }, 'Adicione outras caixas de ligar (de outro grupo) para escolher.'),
      el('p', { class: 'campo-ajuda' }, 'No editor, as ligações certas aparecem como linhas verdes tracejadas.'),
      painelGrupos(),
    );
  }

  /** Ações da caixa de pagamento: o que acontece depois que alguém paga. */
  function painelAcoes(item) {
    item.acoes ||= [];
    const outros = pergunta.itens.filter((i) => i !== item);
    const ehSenha = item.tipo === 'digitar';
    const tipos = ehSenha ? [...TIPOS_DE_ACAO, ACAO_PONTOS] : TIPOS_DE_ACAO;
    const linhas = item.acoes.map((acao, n) => {
      const tipo = el('select', { class: 'campo' }, tipos.map(([v, r]) => el('option', { value: v }, r)));
      tipo.value = acao.tipo;
      const candidatos = acao.tipo === 'revelar' ? outros.filter((i) => i.tipo === 'oculta')
        : acao.tipo === 'mostrar' ? outros.filter((i) => i.invisivel)
        : acao.tipo === 'revelarMais' ? outros.filter(imagemComEfeito)
        : outros;
      const vazio = { revelar: '(não há caixas ocultas)', mostrar: '(nenhum item invisível)', revelarMais: '(nenhuma imagem com efeito)' }[acao.tipo] || '(sem itens)';
      const alvo = el('select', { class: 'campo' },
        el('option', { value: '' }, candidatos.length ? '— escolha o item —' : vazio),
        candidatos.map((i) => el('option', { value: i.id }, rotuloDoItem(i))));
      alvo.value = acao.alvo || '';
      tipo.addEventListener('change', () => {
        antesDeMudar();
        acao.tipo = tipo.value;
        acao.alvo = '';
        if (acao.tipo === 'pontos') { delete acao.alvo; acao.quanto ??= 100; }
        else if (acao.tipo !== 'revelarMais') delete acao.quanto;
        // "Revelar mais": cada pagamento revela um pouco, então a caixa pode ser paga várias vezes
        if (acao.tipo === 'revelarMais') {
          item.repetir = true;
          const imagens = outros.filter(imagemComEfeito);
          if (imagens.length === 1) acao.alvo = imagens[0].id;
        }
        mudou(); desenharPalco(); desenharPainel();
      });
      alvo.addEventListener('change', () => { antesDeMudar(); acao.alvo = alvo.value; mudou(); desenharPalco(); });
      // "Revelar mais": quanto da imagem cada compra revela (em %)
      const quanto = acao.tipo === 'revelarMais' ? el('label', { class: 'ec-acao-quanto' }, 'Cada compra revela ',
        el('input', { class: 'campo', type: 'number', min: 1, max: 100, step: 5, placeholder: '20', value: acao.quanto ?? '', oninput: (e) => {
          antesDeMudar(true);
          const v = Number(e.target.value);
          if (e.target.value === '' || !(v > 0)) delete acao.quanto; else acao.quanto = Math.min(100, v);
          mudou();
        } }), ' %') : null;
      // "Dar pontos": quantos pontos (o jogador é escolhido na hora, no jogo)
      const pontos = acao.tipo === 'pontos' ? el('label', { class: 'ec-acao-quanto' }, 'Pontos: ',
        el('input', { class: 'campo', type: 'number', step: 50, value: acao.quanto ?? 100, oninput: (e) => {
          antesDeMudar(true);
          acao.quanto = Number(e.target.value) || 0;
          mudou();
        } })) : null;
      return el('div', { class: 'ec-acao' },
        el('span', { class: 'ec-acao-num' }, n + 1),
        el('div', { class: 'ec-acao-campos' }, tipo, acao.tipo === 'pontos' ? null : alvo, quanto, pontos),
        el('button', { class: 'botao-icone', title: 'Remover ação', onclick: () => { antesDeMudar(); item.acoes.splice(n, 1); mudou(); desenharPainel(); } }, '🗑'));
    });
    return el('div', { class: 'ec-acoes-pagar' },
      el('h4', {}, ehSenha ? '⚡ Ao acertar a senha' : item.premio ? '⚡ Ao ganhar o prêmio' : '⚡ Ao pagar'),
      linhas.length ? linhas : el('p', { class: 'campo-ajuda' }, ehSenha ? 'Nenhuma ação: confirmar só mostra "Senha certa".' : item.premio ? 'Nenhuma ação: só dá os pontos.' : 'Nenhuma ação: o valor só é descontado do placar.'),
      el('button', { class: 'botao pequeno', onclick: () => {
        antesDeMudar();
        const oculta = outros.find((i) => i.tipo === 'oculta');
        item.acoes.push(oculta ? { tipo: 'revelar', alvo: oculta.id } : ehSenha ? { tipo: 'pontos', quanto: 100 } : { tipo: 'apagar', alvo: '' });
        mudou(); desenharPainel();
      } }, '+ Ação'),
      el('p', { class: 'campo-ajuda' }, 'Para "Mostrar item", marque no outro item: Quando aparece → "Só quando uma ação mandar".'),
      ehSenha ? el('p', { class: 'campo-ajuda' }, '"Dar pontos": ao acertar, o apresentador escolhe na hora quem ganha os pontos.') : null,
      el('p', { class: 'campo-ajuda' }, '"Revelar mais da imagem": a imagem perde os botões Começar/Revelar mais e cada pagamento revela a % escolhida (100 % = revela tudo de uma vez).'),
    );
  }

  /** Janela para recortar a imagem: arrastar o retângulo e puxar as bolinhas. Grava item.recorte (% da imagem). */
  async function abrirRecorte(item) {
    let r = { x: 0, y: 0, l: 100, a: 100, ...(item.recorte || {}) };
    const img = el('img', { class: 'ec-recorte-img', src: urlMidia(ctx.gameshowId, item.midia), draggable: false, alt: '' });
    const sombra = el('span', { class: 'ec-recorte-sombra' });
    const caixa = el('span', { class: 'ec-recorte-caixa' }, ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => el('span', { class: 'ec-alca ' + d, 'data-alca': d })));
    const quadro = el('div', { class: 'ec-recorte-quadro' }, img, el('div', { class: 'ec-recorte-fora' }, sombra), caixa);
    const posicionar = () => {
      const estilo = { left: r.x + '%', top: r.y + '%', width: r.l + '%', height: r.a + '%' };
      Object.assign(caixa.style, estilo);
      Object.assign(sombra.style, estilo);
    };
    posicionar();
    const limitar = (n, min, max) => Math.max(min, Math.min(max, n));
    const arred = (n) => Math.round(n * 10) / 10;
    caixa.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const alca = e.target.dataset.alca || null;
      const rect = quadro.getBoundingClientRect();
      const ini = { ...r, mx: e.clientX, my: e.clientY };
      const mover = (ev) => {
        const dx = ((ev.clientX - ini.mx) / rect.width) * 100;
        const dy = ((ev.clientY - ini.my) / rect.height) * 100;
        let { x, y, l, a } = ini;
        if (!alca) {
          x = limitar(ini.x + dx, 0, 100 - l);
          y = limitar(ini.y + dy, 0, 100 - a);
        } else {
          if (alca.includes('e')) l = limitar(ini.l + dx, 3, 100 - x);
          if (alca.includes('s')) a = limitar(ini.a + dy, 3, 100 - y);
          if (alca.includes('w')) { x = limitar(ini.x + dx, 0, ini.x + ini.l - 3); l = ini.x + ini.l - x; }
          if (alca.includes('n')) { y = limitar(ini.y + dy, 0, ini.y + ini.a - 3); a = ini.y + ini.a - y; }
        }
        r = { x: arred(x), y: arred(y), l: arred(l), a: arred(a) };
        posicionar();
      };
      const soltar = () => {
        window.removeEventListener('pointermove', mover);
        window.removeEventListener('pointerup', soltar);
      };
      window.addEventListener('pointermove', mover);
      window.addEventListener('pointerup', soltar);
    });
    const modal = abrirModal({
      titulo: '✂ Recortar imagem',
      classe: 'modal-recorte',
      conteudo: el('div', {},
        el('p', { class: 'campo-ajuda' }, 'Arraste o retângulo para escolher o pedaço que aparece; puxe as bolinhas para mudar o tamanho.'),
        quadro),
      botoes: [{ texto: 'Cancelar', valor: null }, { texto: '⛶ Imagem inteira', valor: 'inteira' }, { texto: '✂ Recortar', valor: 'ok', classe: 'principal' }],
    });
    const resposta = await modal.resultado;
    if (!resposta) return;
    antesDeMudar();
    if (resposta === 'inteira' || (r.x <= 0 && r.y <= 0 && r.l >= 100 && r.a >= 100)) delete item.recorte;
    else item.recorte = r;
    mudou();
    desenharPalco();
    desenharPainel();
  }

  function imagemComEfeito(i) {
    return i.tipo === 'imagem' && ['borrado', 'pixelado', 'zoom'].includes(i.efeito);
  }

  // ---------- Teclado ----------
  function aoTeclar(e) {
    const t = e.target;
    const digitando = t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
    if (document.querySelector('.modal-fundo, .pergunta-overlay')) return;
    const tratar = () => { e.preventDefault(); e.stopPropagation(); };
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z' && !digitando) { tratar(); e.shiftKey ? refazer() : desfazer(); return; }
    if (ctrl && e.key.toLowerCase() === 'y' && !digitando) { tratar(); refazer(); return; }
    if (ctrl && e.key.toLowerCase() === 'd' && !digitando) { tratar(); duplicarSelecionado(); return; }
    if (ctrl && e.key.toLowerCase() === 'a' && !digitando) { tratar(); definirSelecao(pergunta.itens.filter((i) => cena?.elementos.has(i.id)).map((i) => i.id)); return; }
    if (ctrl && e.key.toLowerCase() === 's') return;   // deixa o Ctrl+S do editor salvar
    if (digitando) {
      if (e.key === 'Escape' && !t.isContentEditable) { tratar(); t.blur(); }
      return;
    }
    if (e.key === 'Escape') { tratar(); selecionado ? selecionar(null) : fechar(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selecionado) { tratar(); apagarSelecionado(); return; }
    const passo = e.shiftKey ? 5 : 0.5;
    const setas = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
    if (setas[e.key] && selecionado) { tratar(); empurrar(...setas[e.key]); }
    if (e.key.toLowerCase() === 'f') { e.stopPropagation(); }   // F não liga tela cheia aqui
  }
  document.addEventListener('keydown', aoTeclar, true);

  // ---------- Fechar ----------
  function fechar() {
    if (editandoTexto) return;
    document.removeEventListener('keydown', aoTeclar, true);
    criarMenuAdicionar.limpar?.();
    cena?.destruir();
    raiz.classList.add('saindo');
    setTimeout(() => raiz.remove(), 200);
    ctx.aoFechar?.();
  }

  desenharTudo();
  requestAnimationFrame(() => raiz.classList.add('visivel'));
}

// ---------- Seleção dentro de um texto (em letras, do começo do texto) ----------
/** Onde começa e termina a seleção do mouse dentro do elemento: { de, ate } (ou null). */
function offsetsDaSelecao(elemento) {
  const sel = document.getSelection();
  if (!sel?.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!elemento.contains(r.startContainer) || !elemento.contains(r.endContainer)) return null;
  const antes = document.createRange();
  antes.selectNodeContents(elemento);
  antes.setEnd(r.startContainer, r.startOffset);
  const de = antes.toString().length;
  return { de, ate: de + r.toString().length };
}

/** Seleciona de novo as letras de "de" até "ate" dentro do elemento. */
function restaurarSelecao(elemento, de, ate) {
  const achar = (alvo) => {
    const andar = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
    let conta = 0;
    let ultimo = null;
    for (let no = andar.nextNode(); no; no = andar.nextNode()) {
      if (conta + no.length >= alvo) return [no, alvo - conta];
      conta += no.length;
      ultimo = no;
    }
    return ultimo ? [ultimo, ultimo.length] : [elemento, 0];
  };
  const faixa = document.createRange();
  faixa.setStart(...achar(de));
  faixa.setEnd(...achar(ate));
  const sel = document.getSelection();
  sel.removeAllRanges();
  sel.addRange(faixa);
}
