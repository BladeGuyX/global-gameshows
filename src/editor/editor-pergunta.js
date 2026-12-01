// =====================================================================
// Painel lateral de UMA pergunta (ou da pergunta final): pontos, timer,
// quadrado especial e regras. O CONTEÚDO (textos, imagens, alternativas...)
// é editado no editor visual: botão "Modificar pergunta" (editor-cena.js).
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { listaDeEspeciais, obterEspecial, prepararEspecial } from '../especiais/index.js';
import { montarCampos } from './campos.js';
import { normalizarPergunta, urlMidia } from '../carregador.js';
import { abrirPergunta } from '../telas/pergunta.js';
import { aplicarTema } from '../tema.js';
import { prepararMidiasLocais } from '../armazem-gameshows.js';
import { registrarAtalho } from '../atalhos.js';
import { temModalAberto, confirmar } from '../componentes/modal.js';
import { criarPalco, montarCena } from '../cena/index.js';
import { abrirEditorCena } from './editor-cena.js';

let gavetaAberta = null;

export function fecharGaveta() {
  gavetaAberta?.fechar();
}

/** Mini prévia da pergunta (como aparece no jogo, sem animações). */
export function previaPergunta(gameshowId, pergunta, textos) {
  const { caixa, palco } = criarPalco('previa');
  const comUrls = { ...pergunta, itens: (pergunta.itens || []).map((i) => (i.midia ? { ...i, midiaUrl: urlMidia(gameshowId, i.midia) } : i)) };
  requestAnimationFrame(() => montarCena(palco, comUrls, { modo: 'editor', fase: 'pergunta', textos }));
  return caixa;
}

/**
 * Abre o painel.
 *   ctx: { gameshowId, dados, pergunta (objeto do JSON, já com "itens"), titulo, categoria,
 *          rotulo (texto do valor), pontosPadrao, ehFinal, aoMudar(), aoApagar(), aoFechar(),
 *          aoMover(), aoDuplicar() (opcionais: botões para levar a pergunta a outro quadrado) }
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
      el('button', { class: 'botao principal', onclick: modificar }, '✎ Modificar pergunta'),
      el('button', { class: 'botao', onclick: () => testarPergunta(ctx) }, '▶ Testar esta pergunta'),
      ctx.aoMover ? el('button', { class: 'botao', title: 'Mover para outro quadrado', onclick: () => { fechar(); ctx.aoMover(); } }, '⇄') : null,
      ctx.aoDuplicar ? el('button', { class: 'botao', title: 'Duplicar em outro quadrado', onclick: () => { fechar(); ctx.aoDuplicar(); } }, '⧉') : null,
      !ehFinal ? el('button', { class: 'botao', title: 'Apagar pergunta', onclick: async () => {
        if (await confirmar('A pergunta deste quadrado será apagada (o quadrado fica vazio).', { titulo: 'Apagar pergunta?', sim: 'Apagar', perigo: true })) {
          ctx.aoApagar?.();
          fechar();
        }
      } }, '🗑') : null,
    ),
  );
  document.body.append(gaveta);
  requestAnimationFrame(() => gaveta.classList.add('aberta'));

  const mudou = () => ctx.aoMudar?.();
  const textos = () => ({ categoria: ehFinal ? (pergunta.categoria || 'Pergunta Final') : ctx.categoria, valor: ehFinal ? '★' : ctx.rotulo });

  function modificar() {
    abrirEditorCena({
      gameshowId: ctx.gameshowId,
      dados: ctx.dados,
      pergunta,
      titulo: ctx.titulo,
      textos: textos(),
      aoMudar: () => { mudou(); },
      aoFechar: () => desenhar(),
      testar: () => testarPergunta(ctx),
    });
  }

  function desenhar() {
    // Padrão de "Pontos ao errar" (vem da aba Geral)
    const cfg = ctx.dados?.configuracoes || {};
    const pontosDaPergunta = Number(pergunta.pontos ?? (ehFinal ? 0 : ctx.pontosPadrao) ?? 0);
    const erroPadrao = cfg.errarTiraPontos ? -pontosDaPergunta : Number(cfg.pontosErroPadrao ?? 0);
    const ajudaErro = cfg.errarTiraPontos
      ? `Vazio = perde o mesmo que ganharia (${formatarPontos(erroPadrao)}), como definido na aba Geral. 0 = errar não muda nada.`
      : 'Vazio = padrão da aba Geral. 0 = errar não muda nada. Negativo tira pontos (ex.: -300).';
    const pontuacao = ehFinal
      ? [
          { nome: 'categoria', rotulo: 'Tema da final (aparece antes da pergunta e em {categoria})', tipo: 'texto', padrao: 'Pergunta Final' },
          { nome: 'regra', rotulo: 'Regra', tipo: 'select', padrao: 'aposta', sempreGravar: true, opcoes: [['aposta', 'Apostas (cada jogador aposta)'], ['pontos_fixos', 'Pontos fixos']] },
          { nome: 'pontos', rotulo: 'Pontos por acertar', tipo: 'numero', mostrarSe: (p) => p.regra === 'pontos_fixos' },
          { nome: 'pontosErro', rotulo: 'Pontos ao errar', tipo: 'numero', padrao: erroPadrao, ajuda: ajudaErro, mostrarSe: (p) => p.regra === 'pontos_fixos' },
          { nome: 'apostaMinima', rotulo: 'Aposta mínima', tipo: 'numero', padrao: 0, mostrarSe: (p) => p.regra !== 'pontos_fixos' },
          { nome: 'apostaMaxima', rotulo: 'Aposta máxima', tipo: 'numero', ajuda: 'Vazio = placar do jogador ou o maior valor do tabuleiro', mostrarSe: (p) => p.regra !== 'pontos_fixos' },
          { nome: 'timer', rotulo: 'Timer (segundos)', tipo: 'numero', padrao: 0, ajuda: '0 ou vazio = sem timer' },
        ]
      : [
          { nome: 'pontos', rotulo: 'Pontos por acertar', tipo: 'numero', padrao: ctx.pontosPadrao,
            ajuda: ctx.valorEhTexto ? `O valor da linha é texto ("${ctx.rotulo}"), então vazio = 0 pontos.` : `Vazio = valor da linha (${formatarPontos(ctx.pontosPadrao)})` },
          { nome: 'pontosErro', rotulo: 'Pontos ao errar', tipo: 'numero', padrao: erroPadrao, ajuda: ajudaErro },
          { nome: 'timer', rotulo: 'Timer (segundos)', tipo: 'numero', padrao: 0, ajuda: '0 ou vazio = sem timer' },
        ];

    corpo.replaceChildren(
      el('section', { class: 'gaveta-secao' },
        el('h4', {}, 'Conteúdo'),
        el('button', { class: 'gaveta-previa', title: 'Modificar pergunta', onclick: modificar }, previaPergunta(ctx.gameshowId, pergunta, textos())),
        el('p', { class: 'campo-ajuda' }, 'Clique na prévia ou em "Modificar pergunta" para mudar textos, imagens, áudios, alternativas e tudo o que aparece na tela.'),
      ),
      el('section', { class: 'gaveta-secao' }, el('h4', {}, ehFinal ? 'Regras da final' : 'Pontuação e timer'), montarCampos(pontuacao, pergunta, mudou, ctx)),
      ehFinal ? null : secaoEspecial(),
    );
  }

  // Quadrado especial (dobro, aposta, personalizado...)
  function secaoEspecial() {
    const caixa = el('div');
    const seletor = el('select', { class: 'campo' },
      el('option', { value: '' }, 'Nenhum (quadrado normal)'),
      listaDeEspeciais().map((e) => el('option', { value: e.nome }, e.rotulo)));
    seletor.value = pergunta.especial?.tipo || '';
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

  const tirarEsc = registrarAtalho('Escape', () => {
    if (temModalAberto() || document.querySelector('.pergunta-overlay, .ec')) return false;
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

  gavetaAberta = { fechar, gaveta, desenhar };
  desenhar();
}

/** Abre a pergunta como no jogo, em "modo teste" (não mexe em nenhuma partida). */
export async function testarPergunta({ gameshowId, dados, pergunta, pontosPadrao = 0, rotulo = null, ehFinal = false, categoria = '' }) {
  await prepararMidiasLocais(gameshowId);
  const config = dados.configuracoes || {};
  const q = normalizarPergunta(gameshowId, pergunta, {
    pontosPadrao: ehFinal ? Number(pergunta.pontos || 0) : pontosPadrao,
    rotulo: ehFinal ? (pergunta.regra === 'pontos_fixos' ? formatarPontos(pergunta.pontos || 0) : '★') : rotulo,
    config,
    categoria: ehFinal ? (pergunta.categoria || 'Pergunta Final') : categoria,
    chave: ehFinal ? 'final' : 'teste',
  });
  // Mostra com o tema do gameshow durante o teste
  aplicarTema({ id: gameshowId, tema: dados.tema || {}, sons: dados.sons || {} });
  try {
    let extras = {};
    if (q.especial && !ehFinal) {
      extras = await prepararEspecial(q, { modoTeste: true, gameshow: { valores: (dados.valores || []).map(Number).filter(Number.isFinite) } });
      if (!extras) return;
    }
    await abrirPergunta(q, { ...extras, modoTeste: true });
  } finally {
    aplicarTema(null);
  }
}
