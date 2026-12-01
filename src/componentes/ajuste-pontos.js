// =====================================================================
// Janela de ajuste manual de pontos (para corrigir um clique errado).
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { abrirModal } from './modal.js';
import { jogador, ajustarPontos } from '../estado.js';

export function abrirAjustePontos(jogadorId) {
  const j = jogador(jogadorId);
  if (!j) return;

  let delta = 0;
  const visor = el('div', { class: 'ajuste-visor' });
  const campo = el('input', { type: 'number', class: 'campo ajuste-campo', value: '0', step: '100' });

  function atualizar() {
    const novo = j.pontos + delta;
    visor.replaceChildren(
      el('span', {}, formatarPontos(j.pontos)),
      el('span', { class: 'ajuste-seta' }, ' → '),
      el('strong', { class: delta >= 0 ? 'positivo' : 'negativo' }, formatarPontos(novo)),
    );
  }
  campo.addEventListener('input', () => { delta = Math.round(Number(campo.value) || 0); atualizar(); });

  const somar = (n) => { delta += n; campo.value = delta; atualizar(); };
  const rapidos = el('div', { class: 'ajuste-rapidos' },
    [-1000, -500, -100, 100, 500, 1000].map((n) =>
      el('button', { class: 'botao pequeno ' + (n > 0 ? 'positivo' : 'negativo'), onclick: () => somar(n) }, (n > 0 ? '+' : '') + n)),
  );

  const conteudo = el('div', { class: 'ajuste' },
    el('div', { class: 'ajuste-jogador', style: { '--cor-jogador': j.cor } }, j.nome),
    visor,
    el('label', { class: 'rotulo' }, 'Somar / subtrair (use número negativo para tirar pontos):'),
    campo,
    rapidos,
  );
  atualizar();

  const modal = abrirModal({
    titulo: 'Ajustar pontos',
    conteudo,
    botoes: [
      { texto: 'Cancelar', valor: false },
      { texto: 'Aplicar', valor: true, classe: 'principal' },
    ],
  });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.fechar(true); });
  modal.resultado.then((ok) => { if (ok && delta) ajustarPontos(jogadorId, delta); });
}
