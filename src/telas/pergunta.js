// =====================================================================
// Tela de pergunta (abre por cima do tabuleiro, cobrindo-o inteiro).
//
// Fluxo: mostra categoria + valor + pergunta + conteúdo do tipo (imagem,
//        áudio, vídeo, alternativas...) e o timer (se tiver)
//        → botão "Revelar resposta"
//        → apresentador marca quem acertou ✔ (ou errou ✘, se a pergunta tira pontos)
//        → confirma (sem marcar ninguém = ninguém pontua) → pontos aplicados → volta ao tabuleiro.
//
// Uso: await abrirPergunta(pergunta, opcoes)  → devolve { pontuou }
//   opcoes.origem           elemento do quadrado (a animação sai dele)
//   opcoes.somenteVer       true = só visualizar, sem pontuar
//   opcoes.modoTeste        true = teste do editor (não mexe na partida)
//   opcoes.multiplicador    multiplica os pontos (ex.: especial "dobro")
//   opcoes.etiqueta         texto extra no cabeçalho (ex.: "DOBRO ×2")
//   opcoes.valorExibido     texto do valor no cabeçalho (ex.: "APOSTA 800")
//   opcoes.regrasPontuacao  [{ jogadorId, acerto, erro }] — quem pode pontuar e quanto
//                           (se não vier: todos os jogadores, com pontos/pontosErro da pergunta)
//   opcoes.descricao        texto do histórico (para o botão desfazer)
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { partidaAtual, registrarPontuacao } from '../estado.js';
import { obterTipo } from '../tipos/index.js';
import { registrarAtalho } from '../atalhos.js';
import { temModalAberto } from '../componentes/modal.js';
import { criarTimer } from '../componentes/timer.js';
import { tocarSom } from '../sons.js';

let aberta = null;   // { fechar, overlay, revelar } da pergunta aberta

export function perguntaAberta() {
  return !!aberta;
}

/** Fecha a pergunta aberta (se houver) sem pontuar. */
export function fecharPerguntaAberta() {
  aberta?.fechar(false);
}

/** Desenha uma mídia (imagem, áudio ou vídeo, conforme a extensão do arquivo). */
export function elementoMidia(url, classe = '') {
  if (!url) return null;
  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'].includes(ext)) return el('audio', { class: classe, src: url, controls: true });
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
  if (aberta) aberta.fechar(false);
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
    const extras = el('div', { class: 'pergunta-extras' });   // timer etc.

    const valorTexto = opcoes.valorExibido ?? (pergunta.chave === 'final' && !pontos ? '★' : formatarPontos(pontos));
    const cartao = el('div', { class: 'pergunta-cartao' },
      el('header', { class: 'pergunta-cabecalho' },
        el('span', { class: 'pergunta-categoria' }, el('span', {}, pergunta.categoria)),
        opcoes.etiqueta ? el('span', { class: 'pergunta-etiqueta' }, opcoes.etiqueta) : null,
        el('span', { class: 'pergunta-valor' }, valorTexto),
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
    const ctx = { pergunta, overlay, cartao, extras, controles, modoTeste, somenteVer };
    let controleTipo = {};
    try {
      controleTipo = tipo.renderizar(areaTipo, pergunta, ctx) || {};
    } catch (erro) {
      console.error(erro);
      areaTipo.append(el('div', { class: 'erro-tipo' }, 'Erro ao mostrar esta pergunta: ' + erro.message));
    }

    // Timer (opcional): campo "timer" em segundos.
    const timer = pergunta.timer > 0 && !somenteVer ? criarTimer(extras, pergunta.timer) : null;

    // ---------- Controles ----------
    function mostrarBotaoRevelar() {
      controles.replaceChildren(
        el('button', { class: 'botao botao-revelar', onclick: revelar }, 'Revelar resposta'),
      );
    }

    function revelar() {
      if (revelada) return;
      revelada = true;
      timer?.parar();
      tocarSom('revelar');
      efeito(cartao, 'efeito-clarao cor', 400);
      controleTipo.revelar?.();
      cartao.classList.add('revelada');
      resposta.classList.add('visivel');
      if (somenteVer) {
        controles.replaceChildren(el('button', { class: 'botao botao-revelar', onclick: () => fechar(false) }, 'Voltar ao tabuleiro'));
      } else {
        mostrarPainelPontuacao();
      }
    }

    // Quem pode pontuar e quanto vale acertar/errar para cada um.
    function regras() {
      if (opcoes.regrasPontuacao) return opcoes.regrasPontuacao;
      const partida = partidaAtual();
      if (modoTeste || !partida) return [{ jogadorId: 'teste', nome: 'Jogador teste', cor: '#888', acerto: pontos, erro: pontosErro }];
      return partida.jogadores.map((j) => ({ jogadorId: j.id, acerto: pontos, erro: pontosErro }));
    }

    // Painel: cada jogador tem ✔ (acertou). O ✘ só aparece se errar mudar os pontos.
    // Para não dar pontos a ninguém, basta confirmar sem marcar nada.
    function mostrarPainelPontuacao() {
      const marcacoes = {};   // jogadorId → 'acertou' | 'errou'
      const lista = regras();
      const sinal = (n) => (n > 0 ? '+' : '') + formatarPontos(n);

      const linhas = lista.map((r) => {
        const j = partidaAtual()?.jogadores.find((x) => x.id === r.jogadorId) || r;
        const certo = el('button', { class: 'botao-marcar certo', title: 'Acertou' }, '✔ ', sinal(r.acerto));
        const errado = r.erro ? el('button', { class: 'botao-marcar errado', title: 'Errou' }, '✘ ', sinal(r.erro)) : null;
        const marcar = (valor) => {
          if (marcacoes[r.jogadorId] === valor) delete marcacoes[r.jogadorId];
          else marcacoes[r.jogadorId] = valor;
          certo.classList.toggle('ativo', marcacoes[r.jogadorId] === 'acertou');
          errado?.classList.toggle('ativo', marcacoes[r.jogadorId] === 'errou');
          tocarSom('clique');
        };
        certo.onclick = () => marcar('acertou');
        if (errado) errado.onclick = () => marcar('errou');
        return el('div', { class: 'linha-pontuacao', style: { '--cor-jogador': j.cor } },
          el('span', { class: 'linha-pontuacao-nome' }, j.nome), certo, errado);
      });

      controles.replaceChildren(el('div', { class: 'painel-pontuacao' },
        el('div', { class: 'painel-pontuacao-jogadores' }, linhas),
        el('button', { class: 'botao principal botao-confirmar', onclick: () => concluir(marcacoes, lista) }, 'Confirmar pontos'),
      ));
    }

    /** Aplica os pontos e fecha. */
    function concluir(marcacoes, lista) {
      if (finalizado) return;
      finalizado = true;
      const alteracoes = Object.entries(marcacoes).map(([jogadorId, resultado]) => {
        const r = lista.find((x) => x.jogadorId === jogadorId);
        return { jogadorId, delta: resultado === 'acertou' ? r.acerto : r.erro };
      });
      const algumAcerto = Object.values(marcacoes).includes('acertou');
      tocarSom(algumAcerto ? 'acerto' : Object.keys(marcacoes).length ? 'erro' : 'ninguem');

      if (!modoTeste) {
        const nomes = Object.entries(marcacoes).map(([id, r]) => `${partidaAtual()?.jogadores.find((j) => j.id === id)?.nome} ${r === 'acertou' ? '✔' : '✘'}`);
        registrarPontuacao({
          tipo: pergunta.chave === 'final' ? 'final' : 'pergunta',
          chave: pergunta.chave,
          alteracoes,
          descricao: `${opcoes.descricao || `${pergunta.categoria} ${formatarPontos(pergunta.pontos)}`}: ${nomes.join(', ') || 'ninguém'}`,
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
    // Espaço: tocar/pausar áudio ou vídeo da pergunta.
    const tirarEspaco = registrarAtalho(' ', () => {
      if (temModalAberto() || !controleTipo.teclaEspaco) return false;
      controleTipo.teclaEspaco();
    });

    function fechar(pontuou) {
      if (!aberta || aberta.overlay !== overlay) return;
      finalizado = true;
      aberta = null;
      tirarEsc();
      tirarEspaco();
      timer?.destruir();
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
