// =====================================================================
// Tela de pergunta (abre por cima do tabuleiro, cobrindo-o inteiro).
//
// Fluxo: mostra a CENA da pergunta (itens: textos, imagens, áudios,
//        alternativas, caixas...; veja src/cena/) e o timer (se tiver)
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
import { criarPalco, montarCena } from '../cena/index.js';
import { registrarAtalho } from '../atalhos.js';
import { temModalAberto, abrirModal } from '../componentes/modal.js';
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
    let revelada = false;
    let finalizado = false;

    // ---------- Estrutura ----------
    // O conteúdo (textos, imagens, alternativas...) é uma CENA de itens num palco 16:9.
    const { caixa: caixaPalco, palco } = criarPalco();
    const controles = el('div', { class: 'pergunta-controles' });
    const extras = el('div', { class: 'pergunta-extras' },   // timer e etiqueta do especial
      opcoes.etiqueta ? el('span', { class: 'pergunta-etiqueta' }, opcoes.etiqueta) : null);

    const valorTexto = opcoes.valorExibido ?? pergunta.rotulo ?? formatarPontos(pontos);
    const cartao = el('div', { class: 'pergunta-cartao' },
      caixaPalco,
      extras,
      el('button', { class: 'botao-icone pergunta-fechar', title: 'Voltar ao tabuleiro (Esc)', onclick: () => fechar(false) }, '✕'),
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

    // Caixa de pagamento: escolhe quem paga e desconta do placar (dá para desfazer pelo placar).
    async function pagar(item) {
      const valor = Number(item.valor ?? 200);
      const partida = partidaAtual();
      const jogadores = modoTeste || !partida ? [{ id: 'teste', nome: 'Jogador teste', cor: '#888', pontos: 0 }] : partida.jogadores;
      let modal;
      modal = abrirModal({
        titulo: `Quem paga ${formatarPontos(valor)}?`,
        classe: 'modal-pagar',
        conteudo: el('div', { class: 'pagar-jogadores' }, jogadores.map((j) => el('button', {
          class: 'aposta-jogador', style: { '--cor-jogador': j.cor }, onclick: () => modal.fechar(j),
        }, el('strong', {}, j.nome), el('small', {}, formatarPontos(j.pontos) + ' pts')))),
        botoes: [{ texto: 'Cancelar', valor: null }],
      });
      const quem = await modal.resultado;
      if (!quem) return null;
      tocarSom('pagar');
      if (!modoTeste && partida) {
        registrarPontuacao({
          tipo: 'pagamento',
          alteracoes: [{ jogadorId: quem.id, delta: -valor }],
          descricao: `${quem.nome} pagou ${formatarPontos(valor)} (${item.texto || 'caixa de pagamento'})`,
        });
      }
      return quem;
    }

    // Caixa de prêmio, ou caixa de digitação com a ação "pontos": escolhe quem ganha (dá para desfazer pelo placar).
    async function darPontos(quanto, item) {
      const partida = partidaAtual();
      const jogadores = modoTeste || !partida ? [{ id: 'teste', nome: 'Jogador teste', cor: '#888', pontos: 0 }] : partida.jogadores;
      let modal;
      modal = abrirModal({
        titulo: `Quem ganha ${formatarPontos(quanto)} pontos?`,
        classe: 'modal-pagar',
        conteudo: el('div', { class: 'pagar-jogadores' }, jogadores.map((j) => el('button', {
          class: 'aposta-jogador', style: { '--cor-jogador': j.cor }, onclick: () => modal.fechar(j),
        }, el('strong', {}, j.nome), el('small', {}, formatarPontos(j.pontos) + ' pts')))),
        botoes: [{ texto: 'Ninguém', valor: null }],
      });
      const quem = await modal.resultado;
      if (!quem) return null;
      tocarSom('acerto');
      if (!modoTeste && partida) {
        registrarPontuacao({
          tipo: item.tipo === 'pagar' ? 'premio' : 'senha',
          alteracoes: [{ jogadorId: quem.id, delta: quanto }],
          descricao: item.tipo === 'pagar'
            ? `${quem.nome} ganhou ${formatarPontos(quanto)} (prêmio: ${item.texto || 'caixa de prêmio'})`
            : `${quem.nome} ganhou ${formatarPontos(quanto)} (senha: ${item.dica || 'caixa de digitação'})`,
        });
      }
      return quem;
    }

    const controleTipo = montarCena(palco, pergunta, {
      modo: 'jogo',
      somenteVer,
      textos: { categoria: pergunta.categoria, valor: valorTexto },
      aoPagar: pagar,
      aoDarPontos: darPontos,
    });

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
          descricao: `${opcoes.descricao || `${pergunta.categoria} ${pergunta.rotulo ?? formatarPontos(pergunta.pontos)}`}: ${nomes.join(', ') || 'ninguém'}`,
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
