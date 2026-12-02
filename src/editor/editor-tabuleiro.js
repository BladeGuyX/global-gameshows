// =====================================================================
// Aba "Tabuleiro" do editor: editar categorias (colunas), valores
// (linhas) e clicar num quadrado para editar a pergunta.
// Mover/duplicar perguntas: arrastar um quadrado para outro (Ctrl = duplicar)
// ou pelos botões ⇄ / ⧉ da gaveta (depois clica no quadrado de destino).
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { obterItem } from '../cena/index.js';
import { indicesCorretas } from '../cena/itens/multipla.js';
import { perguntaPadrao, migrarPergunta, resumoDaPergunta, numeroDoValor, valorEhTexto } from '../cena/migrar.js';
import { rotuloDoValor } from '../carregador.js';
import { confirmar } from '../componentes/modal.js';
import { abrirGaveta } from './editor-pergunta.js';

/** Número de linhas do tabuleiro (valores ou a maior coluna, o que for maior). */
function totalLinhas(dados) {
  return Math.max(dados.valores?.length || 0, ...dados.categorias.map((c) => (c.perguntas || []).length), 1);
}

/** Pontos da linha (valor em texto, como "???", vale 0). */
function valorDaLinha(dados, li) {
  const v = dados.valores?.[li];
  return v === undefined || v === null || v === '' ? (li + 1) * 100 : numeroDoValor(v);
}

/** Converte a pergunta do formato antigo para itens, sem trocar o objeto (o JSON aponta para ele). */
function garantirItens(p) {
  if (!p || Array.isArray(p.itens)) return p;
  const novo = migrarPergunta(p);
  for (const k of Object.keys(p)) delete p[k];
  Object.assign(p, novo);
  return p;
}

/** Tira "buracos" do fim da lista de perguntas (deixa o JSON limpo). */
export function limparPerguntas(categoria) {
  const p = categoria.perguntas || [];
  while (p.length && !p[p.length - 1]) p.pop();
  for (let i = 0; i < p.length; i++) if (p[i] === undefined) p[i] = null;
  categoria.perguntas = p;
}

export function painelTabuleiro(estado) {
  const { dados } = estado;
  dados.categorias ||= [];
  dados.valores ||= [];
  const raiz = el('div', { class: 'editor-tabuleiro-caixa' });
  let selecionado = null;   // "ci-li" do quadrado aberto na gaveta
  let escolhendo = null;    // { modo: 'mover'|'duplicar', ci, li } enquanto escolhe o destino
  let arrastando = null;    // { ci, li } do quadrado sendo arrastado

  function mudou() { estado.marcarAlterado(); }

  function desenhar() {
    const linhas = totalLinhas(dados);
    const colunas = dados.categorias.length;

    const cabecalho = [
      el('div', { class: 'et-canto' }, 'Valores ↓ / Categorias →'),
      ...dados.categorias.map((cat, ci) => el('div', { class: 'et-categoria' },
        el('textarea', { class: 'et-categoria-nome', rows: 2, value: cat.nome || '', placeholder: `Categoria ${ci + 1}`, oninput: (e) => { cat.nome = e.target.value; mudou(); } }),
        el('div', { class: 'et-categoria-acoes' },
          el('button', { class: 'botao-icone', title: 'Mover para a esquerda', disabled: ci === 0, onclick: () => mover(ci, -1) }, '◀'),
          el('button', { class: 'botao-icone', title: 'Mover para a direita', disabled: ci === colunas - 1, onclick: () => mover(ci, 1) }, '▶'),
          el('button', { class: 'botao-icone', title: 'Apagar categoria', onclick: () => apagarCategoria(ci) }, '🗑'),
        ),
      )),
      el('button', { class: 'et-adicionar-coluna', title: 'Adicionar categoria', onclick: adicionarCategoria }, '+'),
    ];

    const corpo = [];
    for (let li = 0; li < linhas; li++) {
      corpo.push(el('div', { class: 'et-valor' },
        el('input', {
          class: 'campo et-valor-campo' + (valorEhTexto(dados.valores[li]) ? ' texto' : ''), value: dados.valores[li] ?? '', placeholder: String((li + 1) * 100),
          title: 'Número (ex.: 500) ou texto (ex.: ???). Texto vale 0 pontos, a não ser que a pergunta tenha pontos próprios.',
          oninput: (e) => {
            const t = e.target.value.trim();
            // número vira número; qualquer outra coisa fica como texto
            dados.valores[li] = t === '' ? (li + 1) * 100 : valorEhTexto(t) ? t : numeroDoValor(t);
            mudou();
          },
          onchange: () => desenhar(),
        }),
        el('button', { class: 'botao-icone', title: 'Apagar esta linha', onclick: () => apagarLinha(li) }, '🗑'),
      ));
      dados.categorias.forEach((cat, ci) => corpo.push(quadrado(cat, ci, li)));
      corpo.push(el('div'));
    }

    raiz.replaceChildren(
      escolhendo ? el('div', { class: 'et-escolhendo' },
        el('span', {}, escolhendo.modo === 'mover'
          ? '⇄ Clique no quadrado para onde a pergunta vai (se tiver outra lá, elas trocam de lugar).'
          : '⧉ Clique no quadrado onde a cópia vai ficar.'),
        el('button', { class: 'botao pequeno', onclick: cancelarEscolha }, 'Cancelar (Esc)')) : null,
      el('div', { class: 'editor-tabuleiro' + (escolhendo ? ' escolhendo' : ''), style: { '--colunas': colunas } }, cabecalho, corpo),
      el('div', { class: 'et-rodape' },
        el('button', { class: 'botao pequeno', onclick: adicionarLinha }, '+ Linha (valor)'),
        el('button', { class: 'botao pequeno', onclick: adicionarCategoria }, '+ Categoria'),
        el('span', { class: 'campo-ajuda' }, 'Clique num quadrado para editar. Arraste para mover (segure Ctrl ao soltar para duplicar). Quadrados vazios não aparecem no jogo.'),
      ),
    );
  }

  function quadrado(cat, ci, li) {
    const b = quadradoBotao(cat, ci, li);
    // Arrastar e soltar: quadrados com pergunta podem ser arrastados; qualquer quadrado recebe
    b.draggable = !!(cat.perguntas || [])[li] && !escolhendo;
    b.addEventListener('dragstart', (e) => { arrastando = { ci, li }; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', `${ci}-${li}`); });
    b.addEventListener('dragend', () => { arrastando = null; raiz.querySelectorAll('.alvo-soltar').forEach((x) => x.classList.remove('alvo-soltar')); });
    b.addEventListener('dragover', (e) => {
      if (!arrastando || (arrastando.ci === ci && arrastando.li === li)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
      b.classList.add('alvo-soltar');
    });
    b.addEventListener('dragleave', () => b.classList.remove('alvo-soltar'));
    b.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!arrastando) return;
      const origem = arrastando;
      arrastando = null;
      levarPergunta(e.ctrlKey ? 'duplicar' : 'mover', origem, { ci, li });
    });
    // Modo "escolher destino" (botões ⇄ / ⧉ da gaveta): o clique escolhe o quadrado
    if (escolhendo) {
      const ehOrigem = escolhendo.ci === ci && escolhendo.li === li;
      b.classList.toggle('origem', ehOrigem);
      // (na fase de captura + stopImmediatePropagation: o clique normal do quadrado não roda)
      b.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        if (ehOrigem) return cancelarEscolha();
        const o = escolhendo;
        escolhendo = null;
        levarPergunta(o.modo, o, { ci, li });
      }, true);
    }
    return b;
  }

  function quadradoBotao(cat, ci, li) {
    const p = (cat.perguntas || [])[li];
    const chave = `${ci}-${li}`;
    if (!p) {
      return el('button', { class: 'et-quadrado vazio' + (selecionado === chave ? ' selecionado' : ''), title: 'Criar pergunta', onclick: () => {
        cat.perguntas ||= [];
        while (cat.perguntas.length < li) cat.perguntas.push(null);
        cat.perguntas[li] = perguntaPadrao();
        mudou();
        abrir(cat, ci, li);
      } }, '+');
    }
    garantirItens(p);
    const pontos = p.pontos !== undefined ? formatarPontos(p.pontos) : rotuloDoValor(dados.valores[li], li);
    const problemas = verificar(p);
    const resumo = resumoDaPergunta(p);
    // ícones dos tipos de itens usados (menos os textos)
    const icones = [...new Set((p.itens || []).filter((i) => i.tipo !== 'texto').map((i) => obterItem(i.tipo)?.icone || '•'))].join(' ');
    return el('button', {
      class: 'et-quadrado' + (selecionado === chave ? ' selecionado' : '') + (problemas.length ? ' com-problema' : ''),
      title: problemas.join('\n') || resumo,
      onclick: () => abrir(cat, ci, li),
    },
      el('span', { class: 'et-q-topo' },
        el('span', { class: 'et-q-tipo' }, icones || '📝'),
        el('span', { class: 'et-q-pontos' }, pontos),
      ),
      el('span', { class: 'et-q-texto' }, resumo || el('em', {}, '(sem texto)')),
      el('span', { class: 'et-q-selos' },
        p.especial ? el('span', { class: 'selo especial' }, '★ ' + p.especial.tipo) : null,
        p.timer > 0 ? el('span', { class: 'selo' }, '⏱ ' + p.timer + 's') : null,
        p.pontosErro ? el('span', { class: 'selo negativo' }, '✘ ' + p.pontosErro) : null,
        problemas.length ? el('span', { class: 'selo problema' }, '⚠') : null,
      ),
    );
  }

  /** Confere coisas que faltam numa pergunta (para avisar no quadrado). */
  function verificar(p) {
    const lista = [];
    const itens = p.itens || [];
    if (!itens.length) lista.push('A pergunta está vazia (sem nenhum item).');
    if (!itens.some((i) => i.fase === 'resposta')) lista.push('Nada aparece ao revelar a resposta (nenhum item "só na resposta").');
    if (itens.some((i) => ['imagem', 'audio', 'video'].includes(i.tipo) && !i.midia)) lista.push('Algum item de mídia está sem arquivo.');
    for (const m of itens.filter((i) => i.tipo === 'multipla')) {
      if ((m.alternativas || []).filter((a) => String(a).trim()).length < 2) lista.push('Múltipla escolha precisa de pelo menos 2 alternativas.');
      if (!indicesCorretas(m).length) lista.push('Múltipla escolha sem alternativa correta marcada.');
    }
    if (itens.some((i) => i.tipo === 'ligar') && !itens.some((i) => i.tipo === 'ligar' && (i.ligaCom || []).length)) lista.push('Caixas de ligar sem nenhuma ligação certa definida.');
    if (itens.some((i) => (i.tipo === 'pagar' || i.tipo === 'digitar') && (i.acoes || []).some((ac) => ac.tipo !== 'pontos' && (!ac.alvo || !itens.some((x) => x.id === ac.alvo))))) lista.push('Caixa de pagamento/senha com ação sem item escolhido.');
    return lista;
  }

  function abrir(cat, ci, li) {
    selecionado = `${ci}-${li}`;
    desenhar();
    const rotulo = rotuloDoValor(dados.valores[li], li);
    abrirGaveta({
      gameshowId: estado.id,
      dados,
      pergunta: garantirItens(cat.perguntas[li]),
      titulo: `${cat.nome || 'Categoria ' + (ci + 1)} · ${rotulo}`,
      categoria: cat.nome,
      rotulo,
      valorEhTexto: valorEhTexto(dados.valores[li]),
      pontosPadrao: valorDaLinha(dados, li),
      aoMudar: () => { mudou(); atualizarQuadrado(); },
      aoApagar: () => { cat.perguntas[li] = null; limparPerguntas(cat); mudou(); },
      aoMover: () => escolherDestino('mover', ci, li),
      aoDuplicar: () => escolherDestino('duplicar', ci, li),
      aoFechar: () => { selecionado = null; desenhar(); },
    });
  }

  // ---------- Mover / duplicar perguntas ----------
  function escolherDestino(modo, ci, li) {
    escolhendo = { modo, ci, li };
    selecionado = null;
    desenhar();
  }
  function cancelarEscolha() {
    escolhendo = null;
    desenhar();
  }
  // Esc cancela a escolha do destino (o listener se desliga sozinho quando a aba some)
  const aoTeclar = (e) => {
    if (!raiz.isConnected && !escolhendo) { document.removeEventListener('keydown', aoTeclar, true); return; }
    if (e.key === 'Escape' && escolhendo) { e.preventDefault(); e.stopPropagation(); cancelarEscolha(); }
  };
  document.addEventListener('keydown', aoTeclar, true);

  /** Coloca uma pergunta num quadrado (completa a lista da categoria se precisar). */
  function colocar(ci, li, p) {
    const cat = dados.categorias[ci];
    cat.perguntas ||= [];
    while (cat.perguntas.length <= li) cat.perguntas.push(null);
    cat.perguntas[li] = p || null;
  }

  /** Move (troca de lugar se o destino tiver pergunta) ou duplica a pergunta de "de" para "para". */
  async function levarPergunta(modo, de, para) {
    if (de.ci === para.ci && de.li === para.li) return desenhar();
    const origem = dados.categorias[de.ci]?.perguntas?.[de.li];
    if (!origem) return desenhar();
    const destino = dados.categorias[para.ci]?.perguntas?.[para.li] || null;
    if (modo === 'duplicar') {
      if (destino && !(await confirmar('Já existe uma pergunta nesse quadrado. Trocar pela cópia?', { titulo: 'Substituir pergunta?', sim: 'Substituir', perigo: true }))) return desenhar();
      colocar(para.ci, para.li, structuredClone(origem));
    } else {
      colocar(para.ci, para.li, origem);
      colocar(de.ci, de.li, destino);   // troca (ou deixa vazio)
    }
    for (const c of dados.categorias) limparPerguntas(c);
    mudou();
    desenhar();
  }

  // Redesenha só a grade (sem recriar a gaveta), com um pequeno atraso para não pesar ao digitar.
  let timer = null;
  function atualizarQuadrado() {
    clearTimeout(timer);
    timer = setTimeout(desenhar, 250);
  }

  function mover(ci, direcao) {
    const [cat] = dados.categorias.splice(ci, 1);
    dados.categorias.splice(ci + direcao, 0, cat);
    mudou();
    desenhar();
  }

  async function apagarCategoria(ci) {
    const cat = dados.categorias[ci];
    const qtd = (cat.perguntas || []).filter(Boolean).length;
    if (qtd && !(await confirmar(`A categoria "${cat.nome}" tem ${qtd} pergunta(s). Apagar mesmo assim?`, { titulo: 'Apagar categoria?', sim: 'Apagar', perigo: true }))) return;
    dados.categorias.splice(ci, 1);
    mudou();
    desenhar();
  }

  function adicionarCategoria() {
    dados.categorias.push({ nome: `Categoria ${dados.categorias.length + 1}`, perguntas: [] });
    mudou();
    desenhar();
  }

  function adicionarLinha() {
    const n = totalLinhas(dados);
    // Completa valores que faltam e sugere o próximo (mesmo "pulo" das duas últimas linhas)
    for (let i = dados.valores.length; i < n; i++) dados.valores[i] = valorDaLinha(dados, i);
    const ultimo = numeroDoValor(dados.valores[n - 1]);
    const penultimo = numeroDoValor(dados.valores[n - 2]);
    dados.valores.push(ultimo + (ultimo - penultimo > 0 ? ultimo - penultimo : 100));
    mudou();
    desenhar();
  }

  async function apagarLinha(li) {
    const qtd = dados.categorias.filter((c) => (c.perguntas || [])[li]).length;
    if (qtd && !(await confirmar(`Esta linha tem ${qtd} pergunta(s). Apagar a linha inteira?`, { titulo: 'Apagar linha?', sim: 'Apagar', perigo: true }))) return;
    dados.valores.splice(li, 1);
    for (const c of dados.categorias) {
      if ((c.perguntas || []).length > li) c.perguntas.splice(li, 1);
      limparPerguntas(c);
    }
    mudou();
    desenhar();
  }

  desenhar();
  return raiz;
}
