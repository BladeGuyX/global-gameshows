// Item "digitar" (caixa de digitação): um campo onde o jogador escreve algo no meio do jogo.
//
// Modo senha ("modoSenha": true): aparece o botão "Confirmar". Ao confirmar com a senha certa,
// executa as AÇÕES da caixa (as mesmas da caixa de pagamento, e mais "pontos"):
//   "acoes": [ { "tipo": "revelar" | "apagar" | "mostrar" | "revelarMais", "alvo": "<id>" },
//              { "tipo": "pontos", "quanto": 300 } ]   ← dá pontos a um jogador escolhido na hora
// "senha": a palavra ou frase certa. VAZIA = qualquer coisa escrita vale (só apertar Confirmar).
// "diferenciarMaiusculas" / "diferenciarAcentos": true = "Pokémon" ≠ "pokemon" (padrão: não diferencia).
// "repetir": true = pode ser usada de novo depois de acertar.
import { el } from '../../app.js';
import { tocarSom } from '../../sons.js';

export default {
  nome: 'digitar',
  rotulo: 'Caixa de digitação',
  icone: '⌨️',
  criar: () => ({ dica: 'Escreva aqui...', tamanho: 3.6, l: 40, a: 12, acoes: [] }),
  campos: [
    { nome: 'dica', rotulo: 'Texto de dica (aparece apagado na caixa vazia)', tipo: 'texto' },
    { nome: 'tamanho', rotulo: 'Tamanho da letra', tipo: 'numero', padrao: 3.6, passo: 0.2 },
    { nome: 'modoSenha', rotulo: 'Modo senha (botão Confirmar + ações)', tipo: 'booleano' },
    { nome: 'senha', rotulo: 'Senha', tipo: 'texto', ajuda: 'Palavra ou frase certa. Vazia = qualquer coisa vale ao apertar Confirmar.', mostrarSe: (i) => i.modoSenha },
    { nome: 'diferenciarMaiusculas', rotulo: 'Diferenciar maiúsculas (A ≠ a)', tipo: 'booleano', mostrarSe: (i) => i.modoSenha && i.senha },
    { nome: 'diferenciarAcentos', rotulo: 'Diferenciar acentos (é ≠ e)', tipo: 'booleano', mostrarSe: (i) => i.modoSenha && i.senha },
    { nome: 'textoBotao', rotulo: 'Texto do botão', tipo: 'texto', padrao: 'Confirmar', mostrarSe: (i) => i.modoSenha },
    { nome: 'repetir', rotulo: 'Reutilizável (pode acertar mais de uma vez)', tipo: 'booleano', mostrarSe: (i) => i.modoSenha },
    // "acoes" é editado por um painel próprio no editor
  ],
  renderizar(caixa, item, ctx) {
    const noJogo = ctx.modo === 'jogo' && !ctx.somenteVer;
    const campo = el('input', {
      class: 'it-digitar-campo', type: 'text', placeholder: item.dica ?? '',
      autocomplete: 'off', spellcheck: false, disabled: !noJogo,
    });
    const status = el('span', { class: 'it-digitar-status' });
    const botao = item.modoSenha ? el('button', { class: 'it-digitar-botao', disabled: !noJogo }, item.textoBotao || 'Confirmar') : null;
    const raiz = el('div', { class: 'it-digitar', style: { '--tam': item.tamanho ?? 3.6 } },
      el('div', { class: 'it-digitar-linha' }, campo, botao), status);
    caixa.append(raiz);
    if (ctx.modo === 'editor' && item.modoSenha) {
      raiz.append(el('span', { class: 'it-selo' }, `🔑 ${item.senha ? 'senha' : 'qualquer texto'} · ⚡ ${(item.acoes || []).length} ação(ões)`));
    }
    if (!noJogo) return {};

    // Cliques e teclas na caixa não vão para a pergunta (nem viram atalhos)
    raiz.addEventListener('click', (e) => e.stopPropagation());
    raiz.addEventListener('pointerdown', (e) => e.stopPropagation());

    let ocupado = false;
    async function confirmar() {
      if (ocupado || raiz.classList.contains('usada')) return;
      const certa = !item.senha || normalizar(campo.value, item) === normalizar(item.senha, item);
      if (!certa) {
        tocarSom('erro');
        status.textContent = '✘ Senha errada';
        raiz.classList.remove('errou'); void raiz.offsetWidth; raiz.classList.add('errou');
        return;
      }
      ocupado = true;
      try {
        tocarSom('acerto');
        status.textContent = '✔ Senha certa!';
        raiz.classList.remove('errou');
        raiz.classList.remove('acertou'); void raiz.offsetWidth; raiz.classList.add('acertou');
        if (!item.repetir) { raiz.classList.add('usada'); campo.disabled = true; botao.disabled = true; }
        for (const acao of item.acoes || []) {
          if (acao.tipo === 'pontos') {
            const quem = await ctx.aoDarPontos?.(Number(acao.quanto) || 0, item);
            if (quem) status.textContent = `✔ ${quem.nome} ganhou ${Number(acao.quanto) || 0} pontos`;
          } else {
            ctx.executarAcao?.(acao);
          }
        }
        if (item.repetir) campo.value = '';
      } finally {
        ocupado = false;
      }
    }
    if (botao) {
      botao.addEventListener('click', confirmar);
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); confirmar(); } });
    }
    campo.addEventListener('input', () => { if (!raiz.classList.contains('usada')) status.textContent = ''; });
    return {};
  },
};

/** Deixa o texto pronto para comparar (sem espaços sobrando; maiúsculas/acentos conforme as opções). */
function normalizar(texto, item) {
  let t = String(texto ?? '').trim().replace(/\s+/g, ' ');
  if (!item.diferenciarMaiusculas) t = t.toLocaleLowerCase('pt-BR');
  if (!item.diferenciarAcentos) t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return t;
}
