// =====================================================================
// Tela de pergunta (abre por cima do tabuleiro).
//
// Fluxo: mostra categoria + valor + pergunta + conteúdo do tipo
//        → botão "Revelar resposta"
//        → apresentador marca quem acertou ✔ (ou errou ✘, se a pergunta tira pontos)
//        → confirma (sem marcar ninguém = ninguém pontua) → pontos aplicados → volta ao tabuleiro.
//
// Uso: await abrirPergunta(pergunta, opcoes)
//   opcoes.origem       elemento do quadrado (para a animação sair dele)
//   opcoes.somenteVer   true = só visualizar, sem pontuar
//   opcoes.modoTeste    true = teste do editor (não mexe na partida)
//   opcoes.multiplicador  multiplica os pontos (ex.: quadrado especial "dobro")
//   opcoes.pontuacaoPersonalizada(painel, pergunta, concluir)  substitui o painel padrão
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { partidaAtual, registrarPontuacao } from '../estado.js';
import { obterTipo } from '../tipos/index.js';
import { registrarAtalho } from '../atalhos.js';
import { temModalAberto } from '../componentes/modal.js';
import { tocarSom } from '../sons.js';

let aberta = null;   // { fechar } da pergunta aberta

export function perguntaAberta() {
  return !!aberta;
}

/** Desenha a mídia da resposta (imagem, áudio ou vídeo, conforme a extensão). */
export function elementoMidia(url, classe = '') {
  if (!url) return null;
  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) return el('audio', { class: classe, src: url, controls: true });
  if (['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return el('video', { class: classe, src: url, controls: true, playsInline: true });
  return el('img', { class: classe, src: url, alt: '' });
}

/** Coloca um efeito visual temporário (div com animação CSS) dentro de um elemento. */
export function efeito(dentro, classe, duracaoMs) {
  const div = el('div', { class: classe });
  dentro.append(div);
  setTimeout(() => div.remove(), duracaoMs);
}

export function abrirPergunta(pergunta, opcoes = {}) {
  if (aberta) aberta.fechar();
  const { origem = null, somenteVer = false, modoTeste = false, multiplicador = 1 } = opcoes;

  return new Promise((resolverPromessa) => {
    const pontos = Math.round(pergunta.pontos * multiplicador);
    const pontosErro = Math.round(pergunta.pontosErro * multiplicador);
    const tipo = obterTipo(pergunta.tipo);
    let revelada = false;
    let finalizado = false;

    // ---------- Estrutura ----------
    const areaTipo = el('div', { class: 'pergunta-area tipo-' + pergunta.tipo });
    const resposta = el('div', { class: 'resposta' },
      el('div', { class: 'resposta-rotulo' }, 'Resposta'),
      el('div', { class: 'resposta-texto' }, pergunta.resposta),
      elementoMidia(pergunta.respostaMidiaUrl, 'resposta-midia'),
    );
    const controles = el('div', { class: 'pergunta-controles' });
    const extras = el('div', { class: 'pergunta-extras' });   // timer, avisos etc.

    const cartao = el('div', { class: 'pergunta-cartao' },
      el('header', { class: 'pergunta-cabecalho' },
        el('span', { class: 'pergunta-categoria' }, el('span', {}, pergunta.categoria)),
        el('span', { class: 'pergunta-valor' }, pergunta.chave === 'final' && !pontos ? '★' : formatarPontos(pontos)),
        el('button', { class: 'botao-icone pergunta-fechar', title: 'Voltar ao tabuleiro (Esc)', onclick: () => fechar(false) }, '✕'),
      ),
      extras,
      el('div', { class: 'pergunta-corpo' },
        pergunta.pergunta ? el('div', { class: 'pergunta-texto' }, pergunta.pergunta) : null,
        areaTipo,
        resposta,
      ),
      controles,
    );
    const overlay = el('div', { class: 'pergunta-overlay' + (modoTeste ? ' modo-teste' : '') },
      modoTeste ? el('div', { class: 'faixa-teste' }, 'MODO TESTE — os pontos não contam') : null,
      cartao,
    );

    // Animação de abertura: o cartão "cresce" a partir do quadrado clicado.
    if (origem) {
      const r = origem.getBoundingClientRect();
      overlay.style.setProperty('--origem-x', `${r.left + r.width / 2}px`);
      overlay.style.setProperty('--origem-y', `${r.top + r.height / 2}px`);
    }
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('aberta'));
    efeito(cartao, 'efeito-linhas', 700);
    efeito(cartao, 'efeito-clarao', 400);

    // Conteúdo específico do tipo (imagem, áudio, alternativas...)
    const ctx = { pergunta, overlay, cartao, extras, controles, modoTeste };
    const controleTipo = tipo.renderizar(areaTipo, pergunta, ctx) || {};

    // ---------- Controles ----------
    function mostrarBotaoRevelar() {
      controles.replaceChildren(
        el('button', { class: 'botao botao-revelar', onclick: revelar }, 'Revelar resposta'),
      );
    }

    function revelar() {
      if (revelada) return;
      revelada = true;
      tocarSom('revelar');
      efeito(cartao, 'efeito-clarao cor', 400);
      controleTipo.revelar?.();
      cartao.classList.add('revelada');
      resposta.classList.add('visivel');
      if (somenteVer) {
        controles.replaceChildren(el('button', { class: 'botao botao-revelar', onclick: () => fechar(false) }, 'Voltar ao tabuleiro'));
      } else if (opcoes.pontuacaoPersonalizada) {
        opcoes.pontuacaoPersonalizada(controles, pergunta, concluir);
      } else {
        mostrarPainelPontuacao();
      }
    }

    // Painel: cada jogador tem ✔ (acertou). Se a pergunta tira pontos ao errar
    // (pontosErro diferente de 0), aparece também o ✘.
    // Para não dar pontos a ninguém, basta confirmar sem marcar nada.
    function mostrarPainelPontuacao() {
      const partida = partidaAtual();
      const jogadores = modoTeste || !partida ? [{ id: 'teste', nome: 'Jogador teste', cor: '#888' }] : partida.jogadores;
      const marcacoes = {};   // jogadorId → 'acertou' | 'errou'
      const temErro = pontosErro !== 0;

      const botaoConfirmar = el('button', { class: 'botao principal botao-confirmar', onclick: () => concluir(marcacoes) }, 'Confirmar pontos');

      const linhas = jogadores.map((j) => {
        const certo = el('button', { class: 'botao-marcar certo', title: 'Acertou' }, '✔ ', (pontos >= 0 ? '+' : '') + formatarPontos(pontos));
        const errado = temErro
          ? el('button', { class: 'botao-marcar errado', title: 'Errou' }, '✘ ', (pontosErro > 0 ? '+' : '') + formatarPontos(pontosErro))
          : null;
        const marcar = (valor) => {
          if (marcacoes[j.id] === valor) delete marcacoes[j.id];
          else marcacoes[j.id] = valor;
          certo.classList.toggle('ativo', marcacoes[j.id] === 'acertou');
          errado?.classList.toggle('ativo', marcacoes[j.id] === 'errou');
          tocarSom('clique');
        };
        certo.onclick = () => marcar('acertou');
        if (errado) errado.onclick = () => marcar('errou');
        return el('div', { class: 'linha-pontuacao', style: { '--cor-jogador': j.cor } },
          el('span', { class: 'linha-pontuacao-nome' }, j.nome), certo, errado);
      });

      controles.replaceChildren(el('div', { class: 'painel-pontuacao' },
        el('div', { class: 'painel-pontuacao-jogadores' }, linhas),
        botaoConfirmar,
      ));
    }

    /** Aplica os pontos (marcacoes = { jogadorId: 'acertou' | 'errou' }) e fecha. */
    function concluir(marcacoes, { alteracoes: alteracoesProntas, descricaoExtra = '' } = {}) {
      if (finalizado) return;
      const alteracoes = alteracoesProntas || Object.entries(marcacoes).map(([jogadorId, r]) => ({
        jogadorId, delta: r === 'acertou' ? pontos : pontosErro,
      }));
      const algumAcerto = Object.values(marcacoes).includes('acertou');
      tocarSom(algumAcerto ? 'acerto' : Object.keys(marcacoes).length ? 'erro' : 'ninguem');

      if (!modoTeste) {
        const nomes = Object.entries(marcacoes).map(([id, r]) => `${partidaAtual()?.jogadores.find((j) => j.id === id)?.nome} ${r === 'acertou' ? '✔' : '✘'}`);
        registrarPontuacao({
          tipo: pergunta.chave === 'final' ? 'final' : 'pergunta',
          chave: pergunta.chave,
          alteracoes,
          descricao: `${pergunta.categoria} ${formatarPontos(pergunta.pontos)}: ${nomes.join(', ') || 'ninguém'}${descricaoExtra}`,
        });
      }
      // Pequena pausa para ver os pontos subirem antes de voltar.
      setTimeout(() => fechar(true), 650);
    }

    // ---------- Fechar ----------
    const tirarEsc = registrarAtalho('Escape', () => {
      if (temModalAberto()) return false;
      fechar(false);
    });

    function fechar(pontuou) {
      if (!aberta || aberta.overlay !== overlay) return;
      finalizado = true;
      aberta = null;
      tirarEsc();
      controleTipo.destruir?.();
      overlay.querySelectorAll('audio, video').forEach((m) => m.pause());
      overlay.classList.remove('aberta');
      overlay.classList.add('fechando');
      setTimeout(() => overlay.remove(), 350);
      resolverPromessa({ pontuou });
    }

    aberta = { fechar, overlay, revelar };
    mostrarBotaoRevelar();
    if (somenteVer) revelar();
  });
}
