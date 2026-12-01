// =====================================================================
// Especial "aposta": UM jogador aposta pontos antes de ver a pergunta.
// Acertou → ganha a aposta. Errou → perde a aposta.
//
//   "especial": {
//     "tipo": "aposta",
//     "titulo": "APOSTA!",          (opcional)
//     "apostaMinima": 0,            (opcional, padrão 0)
//     "apostaMaxima": 2000          (opcional; padrão: o placar do jogador
//                                    ou o maior valor do tabuleiro, o que for maior)
//   }
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { abrirModal } from '../componentes/modal.js';
import { partidaAtual } from '../estado.js';

export default {
  nome: 'aposta',
  rotulo: 'Aposta (um jogador)',
  tituloPadrao: 'APOSTA!',
  subtituloPadrao: 'Quanto você arrisca?',
  campos: [
    { nome: 'apostaMinima', rotulo: 'Aposta mínima', tipo: 'numero', padrao: 0 },
    { nome: 'apostaMaxima', rotulo: 'Aposta máxima', tipo: 'numero', ajuda: 'Vazio = placar do jogador ou o maior valor do tabuleiro' },
  ],
  async preparar(pergunta, config, contexto = {}) {
    const partida = partidaAtual();
    const jogadores = contexto.modoTeste || !partida
      ? [{ id: 'teste', nome: 'Jogador teste', cor: '#888', pontos: 0 }]
      : partida.jogadores;
    const maiorValor = Math.max(pergunta.pontos, ...(contexto.gameshow?.valores || [0]));
    const minimo = Number(config.apostaMinima ?? 0);
    const maximoDe = (j) => Number(config.apostaMaxima ?? Math.max(j.pontos, maiorValor));

    let escolhido = jogadores.length === 1 ? jogadores[0] : null;
    let valor = 0;

    const campo = el('input', { type: 'number', class: 'campo aposta-campo', min: minimo, step: 100, value: '' });
    const info = el('div', { class: 'aposta-info' });
    const listaJogadores = el('div', { class: 'aposta-jogadores' });
    const rapidos = el('div', { class: 'ajuste-rapidos' });

    function atualizar() {
      listaJogadores.replaceChildren(...jogadores.map((j) => el('button', {
        class: 'aposta-jogador' + (escolhido?.id === j.id ? ' escolhido' : ''),
        style: { '--cor-jogador': j.cor },
        onclick: () => { escolhido = j; limitar(); atualizar(); },
      }, el('strong', {}, j.nome), el('small', {}, formatarPontos(j.pontos) + ' pts'))));
      if (!escolhido) { info.textContent = 'Escolha quem vai apostar.'; rapidos.replaceChildren(); return; }
      const max = maximoDe(escolhido);
      info.textContent = `Aposta de ${formatarPontos(minimo)} até ${formatarPontos(max)}.`;
      rapidos.replaceChildren(
        ...[['Mínimo', minimo], ['Metade', Math.round(max / 2 / 100) * 100], ['Tudo!', max]].map(([nome, v]) =>
          el('button', { class: 'botao pequeno', onclick: () => { campo.value = v; limitar(); } }, `${nome} (${formatarPontos(v)})`)),
      );
    }
    function limitar() {
      if (!escolhido) return;
      const max = maximoDe(escolhido);
      valor = Math.max(minimo, Math.min(max, Math.round(Number(campo.value) || 0)));
      if (campo.value !== '') campo.value = valor;
    }
    campo.addEventListener('change', limitar);
    atualizar();

    const modal = abrirModal({
      titulo: config.titulo || 'Aposta!',
      classe: 'modal-aposta',
      fecharComEsc: true,
      conteudo: el('div', {},
        jogadores.length > 1 ? el('label', { class: 'rotulo' }, 'Quem vai responder?') : null,
        listaJogadores,
        el('label', { class: 'rotulo' }, 'Valor da aposta:'),
        campo,
        rapidos,
        info,
      ),
      botoes: [
        { texto: 'Cancelar', valor: false },
        { texto: 'Apostar e ver a pergunta', valor: true, classe: 'principal' },
      ],
    });
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.fechar(true); });
    const ok = await modal.resultado;
    limitar();
    if (!ok || !escolhido) return null;

    return {
      valorExibido: `APOSTA ${formatarPontos(valor)}`,
      etiqueta: escolhido.nome,
      regrasPontuacao: [{ jogadorId: escolhido.id, nome: escolhido.nome, cor: escolhido.cor, acerto: valor, erro: -valor }],
      descricao: `${pergunta.categoria} (aposta ${formatarPontos(valor)} de ${escolhido.nome})`,
    };
  },
};
