// =====================================================================
// Painel lateral para editar UMA pergunta (ou a pergunta final).
//
// Os campos comuns (pergunta, resposta, pontos...) estão aqui; os campos
// de cada tipo vêm de "campos" no arquivo do tipo (src/tipos/*.js) e os
// dos especiais de src/especiais/*.js.
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { listaDeTipos, obterTipo } from '../tipos/index.js';
import { listaDeEspeciais, obterEspecial, prepararEspecial } from '../especiais/index.js';
import { montarCampos, definirValor } from './campos.js';
import { normalizarPergunta } from '../carregador.js';
import { abrirPergunta } from '../telas/pergunta.js';
import { aplicarTema } from '../tema.js';
import { prepararMidiasLocais } from '../armazem-gameshows.js';
import { registrarAtalho } from '../atalhos.js';
import { temModalAberto, confirmar } from '../componentes/modal.js';

let gavetaAberta = null;

export function fecharGaveta() {
  gavetaAberta?.fechar();
}

/**
 * Abre o painel de edição.
 *   ctx: { gameshowId, dados, pergunta (objeto do JSON), titulo, pontosPadrao,
 *          ehFinal, aoMudar(), aoApagar() }
 */
export function abrirGaveta(ctx) {
  fecharGaveta();
  const { pergunta, ehFinal } = ctx;
  const corpo = el('div', { class: 'gaveta-corpo' });
  const gaveta = el('aside', { class: 'gaveta' },
    el('header', { class: 'gaveta-topo' },
      el('h3', {}, ctx.titulo),
      el('button', { class: 'botao-icone', title: 'Fechar (Esc)', onclick: () => fechar() }, '✕'),
    ),
    corpo,
    el('footer', { class: 'gaveta-rodape' },
      el('button', { class: 'botao principal', onclick: () => testarPergunta(ctx) }, '▶ Testar esta pergunta'),
      !ehFinal ? el('button', { class: 'botao', onclick: async () => {
        if (await confirmar('A pergunta deste quadrado será apagada (o quadrado fica vazio).', { titulo: 'Apagar pergunta?', sim: 'Apagar', perigo: true })) {
          ctx.aoApagar?.();
          fechar();
        }
      } }, '🗑 Apagar') : null,
    ),
  );
  document.body.append(gaveta);
  requestAnimationFrame(() => gaveta.classList.add('aberta'));

  const mudou = () => ctx.aoMudar?.();

  function desenhar() {
    const tipo = obterTipo(pergunta.tipo || 'texto');
    const seletorTipo = el('div', { class: 'seletor-tipo' }, listaDeTipos().map((t) => el('button', {
      class: 'chip-tipo' + (t.nome === tipo.nome ? ' ativo' : ''),
      onclick: () => trocarTipo(t),
    }, el('span', {}, t.icone || '•'), t.rotulo)));

    const comuns = [
      { nome: 'pergunta', rotulo: 'Pergunta', tipo: 'textoLongo', linhas: 3 },
      ...tipo.campos || [],
      { nome: 'resposta', rotulo: 'Resposta', tipo: 'textoLongo', linhas: 2 },
      { nome: 'respostaMidia', rotulo: 'Mídia mostrada junto com a resposta (opcional)', tipo: 'midia' },
    ];

    const pontuacao = ehFinal
      ? [
          { nome: 'categoria', rotulo: 'Tema da final (aparece antes da pergunta)', tipo: 'texto', padrao: 'Pergunta Final' },
          { nome: 'regra', rotulo: 'Regra', tipo: 'select', padrao: 'aposta', sempreGravar: true, opcoes: [['aposta', 'Apostas (cada jogador aposta)'], ['pontos_fixos', 'Pontos fixos']] },
          { nome: 'pontos', rotulo: 'Pontos por acertar', tipo: 'numero', mostrarSe: (p) => p.regra === 'pontos_fixos' },
          { nome: 'pontosErro', rotulo: 'Pontos ao errar', tipo: 'numero', padrao: 0, ajuda: 'Use negativo para tirar pontos (ex.: -500).', mostrarSe: (p) => p.regra === 'pontos_fixos' },
          { nome: 'apostaMinima', rotulo: 'Aposta mínima', tipo: 'numero', padrao: 0, mostrarSe: (p) => p.regra !== 'pontos_fixos' },
          { nome: 'apostaMaxima', rotulo: 'Aposta máxima', tipo: 'numero', ajuda: 'Vazio = placar do jogador ou o maior valor do tabuleiro', mostrarSe: (p) => p.regra !== 'pontos_fixos' },
          { nome: 'timer', rotulo: 'Timer (segundos)', tipo: 'numero', padrao: 0, ajuda: '0 ou vazio = sem timer' },
        ]
      : [
          { nome: 'pontos', rotulo: 'Pontos por acertar', tipo: 'numero', padrao: ctx.pontosPadrao, ajuda: `Vazio = valor da linha (${formatarPontos(ctx.pontosPadrao)})` },
          { nome: 'pontosErro', rotulo: 'Pontos ao errar', tipo: 'numero', padrao: 0, ajuda: 'Vazio ou 0 = errar não muda nada. Negativo tira pontos (ex.: -300).' },
          { nome: 'timer', rotulo: 'Timer (segundos)', tipo: 'numero', padrao: 0, ajuda: '0 ou vazio = sem timer' },
        ];

    corpo.replaceChildren(
      el('section', { class: 'gaveta-secao' }, el('h4', {}, 'Tipo'), seletorTipo),
      el('section', { class: 'gaveta-secao' }, el('h4', {}, 'Conteúdo'), montarCampos(comuns, pergunta, mudou, ctx)),
      el('section', { class: 'gaveta-secao' }, el('h4', {}, ehFinal ? 'Regras da final' : 'Pontuação'), montarCampos(pontuacao, pergunta, mudou, ctx)),
      ehFinal ? null : secaoEspecial(),
    );
  }

  // Quadrado especial (dobro, aposta...)
  function secaoEspecial() {
    const caixa = el('div');
    const atual = pergunta.especial?.tipo || '';
    const seletor = el('select', { class: 'campo' },
      el('option', { value: '' }, 'Nenhum (quadrado normal)'),
      listaDeEspeciais().map((e) => el('option', { value: e.nome }, e.rotulo)));
    seletor.value = atual;
    seletor.addEventListener('change', () => {
      if (seletor.value) pergunta.especial = { tipo: seletor.value };
      else delete pergunta.especial;
      desenharEspecial();
      mudou();
    });
    function desenharEspecial() {
      const esp = pergunta.especial && obterEspecial(pergunta.especial.tipo);
      caixa.replaceChildren(esp ? montarCampos([
        { nome: 'titulo', rotulo: 'Texto da animação', tipo: 'texto', padrao: esp.tituloPadrao },
        ...esp.campos || [],
        { nome: 'cor', rotulo: 'Cor da animação', tipo: 'cor', padrao: '#ff2e63' },
      ], pergunta.especial, mudou, ctx) : el('p', { class: 'campo-ajuda' }, 'Quadrados especiais parecem normais no tabuleiro e mostram uma animação surpresa ao abrir.'));
    }
    desenharEspecial();
    return el('section', { class: 'gaveta-secao' }, el('h4', {}, '★ Quadrado especial'), seletor, caixa);
  }

  function trocarTipo(novo) {
    const antigo = obterTipo(pergunta.tipo || 'texto');
    if (antigo.nome === novo.nome) return;
    // Remove campos que só faziam sentido no tipo antigo
    const novosCampos = new Set((novo.campos || []).map((c) => c.nome));
    for (const c of antigo.campos || []) if (!novosCampos.has(c.nome)) delete pergunta[c.nome];
    if (novo.nome !== 'multipla_escolha') { delete pergunta.alternativas; delete pergunta.correta; }
    pergunta.tipo = novo.nome;
    desenhar();
    mudou();
  }

  const tirarEsc = registrarAtalho('Escape', () => {
    if (temModalAberto() || document.querySelector('.pergunta-overlay')) return false;
    fechar();
  });

  function fechar() {
    if (gavetaAberta?.gaveta !== gaveta) return;
    gavetaAberta = null;
    tirarEsc();
    gaveta.classList.remove('aberta');
    setTimeout(() => gaveta.remove(), 250);
    ctx.aoFechar?.();
  }

  gavetaAberta = { fechar, gaveta };
  desenhar();
}

/** Abre a pergunta como no jogo, em "modo teste" (não mexe em nenhuma partida). */
export async function testarPergunta({ gameshowId, dados, pergunta, pontosPadrao = 0, ehFinal = false, categoria = '' }) {
  await prepararMidiasLocais(gameshowId);
  const config = dados.configuracoes || {};
  const q = normalizarPergunta(gameshowId, structuredClone(pergunta), {
    pontosPadrao: ehFinal ? Number(pergunta.pontos || 0) : pontosPadrao,
    config,
    categoria: ehFinal ? (pergunta.categoria || 'Pergunta Final') : categoria,
    chave: ehFinal ? 'final' : 'teste',
  });
  // Mostra com o tema do gameshow durante o teste
  aplicarTema({ id: gameshowId, tema: dados.tema || {}, sons: dados.sons || {} });
  try {
    let extras = {};
    if (q.especial && !ehFinal) {
      extras = await prepararEspecial(q, { modoTeste: true, gameshow: { valores: (dados.valores || []).map(Number) } });
      if (!extras) return;
    }
    await abrirPergunta(q, { ...extras, modoTeste: true });
  } finally {
    aplicarTema(null);
  }
}

export { definirValor };
