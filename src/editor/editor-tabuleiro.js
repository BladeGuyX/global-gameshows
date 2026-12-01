// =====================================================================
// Aba "Tabuleiro" do editor: editar categorias (colunas), valores
// (linhas) e clicar num quadrado para editar a pergunta.
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { obterTipo } from '../tipos/index.js';
import { indicesCorretas } from '../tipos/multipla_escolha.js';
import { confirmar } from '../componentes/modal.js';
import { abrirGaveta } from './editor-pergunta.js';

/** Número de linhas do tabuleiro (valores ou a maior coluna, o que for maior). */
function totalLinhas(dados) {
  return Math.max(dados.valores?.length || 0, ...dados.categorias.map((c) => (c.perguntas || []).length), 1);
}

function valorDaLinha(dados, li) {
  const v = Number(dados.valores?.[li]);
  return Number.isFinite(v) ? v : (li + 1) * 100;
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
          class: 'campo et-valor-campo', type: 'number', step: 100, value: dados.valores[li] ?? '', placeholder: String(valorDaLinha(dados, li)),
          oninput: (e) => { dados.valores[li] = e.target.value === '' ? valorDaLinha(dados, li) : Number(e.target.value); mudou(); },
          onchange: () => desenhar(),
        }),
        el('button', { class: 'botao-icone', title: 'Apagar esta linha', onclick: () => apagarLinha(li) }, '🗑'),
      ));
      dados.categorias.forEach((cat, ci) => corpo.push(quadrado(cat, ci, li)));
      corpo.push(el('div'));
    }

    raiz.replaceChildren(
      el('div', { class: 'editor-tabuleiro', style: { '--colunas': colunas } }, cabecalho, corpo),
      el('div', { class: 'et-rodape' },
        el('button', { class: 'botao pequeno', onclick: adicionarLinha }, '+ Linha (valor)'),
        el('button', { class: 'botao pequeno', onclick: adicionarCategoria }, '+ Categoria'),
        el('span', { class: 'campo-ajuda' }, 'Clique num quadrado para editar. Quadrados vazios não aparecem no jogo.'),
      ),
    );
  }

  function quadrado(cat, ci, li) {
    const p = (cat.perguntas || [])[li];
    const chave = `${ci}-${li}`;
    if (!p) {
      return el('button', { class: 'et-quadrado vazio' + (selecionado === chave ? ' selecionado' : ''), title: 'Criar pergunta', onclick: () => {
        cat.perguntas ||= [];
        while (cat.perguntas.length < li) cat.perguntas.push(null);
        cat.perguntas[li] = { tipo: 'texto', pergunta: '', resposta: '' };
        mudou();
        abrir(cat, ci, li);
      } }, '+');
    }
    const tipo = obterTipo(p.tipo);
    const pontos = p.pontos ?? valorDaLinha(dados, li);
    const problemas = verificar(p);
    return el('button', {
      class: 'et-quadrado' + (selecionado === chave ? ' selecionado' : '') + (problemas.length ? ' com-problema' : ''),
      title: problemas.join('\n') || p.pergunta,
      onclick: () => abrir(cat, ci, li),
    },
      el('span', { class: 'et-q-topo' },
        el('span', { class: 'et-q-tipo' }, tipo.icone, ' ', tipo.rotulo),
        el('span', { class: 'et-q-pontos' }, formatarPontos(pontos)),
      ),
      el('span', { class: 'et-q-texto' }, p.pergunta || el('em', {}, '(sem texto)')),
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
    if (!p.pergunta && !p.midia) lista.push('Falta o texto da pergunta.');
    if (!p.resposta && !p.respostaMidia) lista.push('Falta a resposta.');
    if (['imagem', 'audio', 'video'].includes(p.tipo) && !p.midia) lista.push('Falta escolher o arquivo de mídia.');
    if (p.tipo === 'multipla_escolha') {
      if ((p.alternativas || []).filter((a) => String(a).trim()).length < 2) lista.push('Precisa de pelo menos 2 alternativas.');
      if (!indicesCorretas(p).length) lista.push('Falta marcar a alternativa correta.');
    }
    return lista;
  }

  function abrir(cat, ci, li) {
    selecionado = `${ci}-${li}`;
    desenhar();
    abrirGaveta({
      gameshowId: estado.id,
      dados,
      pergunta: cat.perguntas[li],
      titulo: `${cat.nome || 'Categoria ' + (ci + 1)} · ${formatarPontos(valorDaLinha(dados, li))}`,
      categoria: cat.nome,
      pontosPadrao: valorDaLinha(dados, li),
      aoMudar: () => { mudou(); atualizarQuadrado(); },
      aoApagar: () => { cat.perguntas[li] = null; limparPerguntas(cat); mudou(); },
      aoFechar: () => { selecionado = null; desenhar(); },
    });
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
    const ultimo = Number(dados.valores[n - 1]) || 0;
    const penultimo = Number(dados.valores[n - 2]) || 0;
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
