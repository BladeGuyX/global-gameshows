// =====================================================================
// Aba "Títulos" do editor: títulos do MODO SOLO deste gameshow.
// Mudar nome, cor, porcentagem necessária e efeito; adicionar/remover
// títulos; testar a revelação; definir o máximo de pontos à mão.
// Tudo fica só neste gameshow (campo "titulosSolo" do gameshow.json).
// =====================================================================
import { el, formatarPontos } from '../app.js';
import { montarCampos } from './campos.js';
import { confirmar } from '../componentes/modal.js';
import { TITULOS_PADRAO, EFEITOS, maximoCalculado, pontuacaoMaxima, titulosDo } from '../titulos.js';
import { revelarTitulo } from '../componentes/titulo-solo.js';

export function painelTitulos(estado) {
  const { dados } = estado;
  const raiz = el('div', { class: 'painel-titulos' });
  const mudou = () => estado.marcarAlterado();

  /** Na primeira mudança, copia os títulos padrão para dentro do gameshow. */
  function lista() {
    if (!Array.isArray(dados.titulosSolo) || !dados.titulosSolo.length) dados.titulosSolo = structuredClone(TITULOS_PADRAO);
    return dados.titulosSolo;
  }
  function ordenar() { lista().sort((a, b) => (Number(a.minimo) || 0) - (Number(b.minimo) || 0)); }

  function desenhar() {
    const usandoPadrao = !Array.isArray(dados.titulosSolo) || !dados.titulosSolo.length;
    if (!usandoPadrao) ordenar();   // mantém a mesma ordem da lista exibida
    const titulos = titulosDo(dados);
    const maximo = pontuacaoMaxima(dados);

    const linhas = titulos.map((t, i) => {
      // Edita o objeto real (copiando os padrões na primeira mudança)
      const real = () => { const l = lista(); return l[i]; };
      const nome = el('input', { class: 'campo', value: t.nome, oninput: (e) => { real().nome = e.target.value; mudou(); } });
      const minimo = el('input', { class: 'campo titulo-minimo', type: 'number', min: 0, max: 1000, value: t.minimo, onchange: (e) => {
        real().minimo = Math.max(0, Math.round(Number(e.target.value) || 0));
        ordenar(); mudou(); desenhar();
      } });
      const efeito = el('select', { class: 'campo' }, EFEITOS.map(([v, r]) => el('option', { value: v }, r)));
      efeito.value = t.efeito;
      efeito.addEventListener('change', () => { real().efeito = efeito.value; mudou(); });
      const corObj = { cor: t.cor };
      const cor = montarCampos([{ nome: 'cor', rotulo: '', tipo: 'cor', padrao: t.cor }], corObj, () => { real().cor = corObj.cor || '#ffffff'; mudou(); });
      const proximo = titulos[i + 1];
      const faixa = proximo ? `${t.minimo}% a ${proximo.minimo - 1}%` : `${t.minimo}% ou mais`;
      return el('div', { class: 'linha-titulo' },
        el('div', { class: 'linha-titulo-nome' }, el('label', { class: 'rotulo' }, 'Nome'), nome),
        el('div', {}, el('label', { class: 'rotulo' }, 'Cor'), cor),
        el('div', {}, el('label', { class: 'rotulo' }, 'A partir de (%)'), minimo,
          el('div', { class: 'campo-ajuda' }, `${faixa} · ≥ ${formatarPontos(Math.ceil((maximo * t.minimo) / 100))} pts`)),
        el('div', {}, el('label', { class: 'rotulo' }, 'Efeito'), efeito),
        el('div', { class: 'linha-titulo-acoes' },
          el('button', { class: 'botao pequeno principal', onclick: () => testar(titulosDo(dados)[i], maximo) }, '▶ Testar'),
          titulos.length > 1 ? el('button', { class: 'botao-icone', title: 'Remover título', onclick: () => { lista().splice(i, 1); mudou(); desenhar(); } }, '🗑') : null,
        ),
      );
    });

    raiz.replaceChildren(
      el('p', { class: 'campo-ajuda' }, 'Quando só UMA pessoa joga, no fim ela recebe um título conforme a porcentagem que fez do máximo de pontos possível. Estes títulos valem só para este gameshow.'),
      el('h3', {}, 'Máximo de pontos'),
      montarCampos([{
        nome: 'pontuacaoMaxima', rotulo: 'Máximo de pontos possível', tipo: 'numero', padrao: maximoCalculado(dados),
        ajuda: `Vazio = calculado sozinho (${formatarPontos(maximoCalculado(dados))} pontos: soma de todas as perguntas, com "dobro"; apostas não entram). Preencha para definir à mão.`,
      }], dados, () => { mudou(); clearTimeout(desenhar.t); desenhar.t = setTimeout(desenhar, 600); }),
      el('h3', {}, 'Títulos ' + (usandoPadrao ? '(padrão do app)' : '(personalizados)')),
      el('div', { class: 'lista-titulos' }, linhas),
      el('div', { class: 'final-botoes' },
        el('button', { class: 'botao', onclick: () => {
          const l = lista();
          const ultimo = Math.max(0, ...l.map((t) => Number(t.minimo) || 0));
          l.push({ nome: 'Novo título', minimo: Math.min(100, ultimo + 5), cor: '#2ec4ff', efeito: 'simples' });
          ordenar(); mudou(); desenhar();
        } }, '+ Adicionar título'),
        !usandoPadrao ? el('button', { class: 'botao', onclick: async () => {
          if (!(await confirmar('Os títulos deste gameshow voltam a ser os padrão (Escória, NPC, Guerreiro, Monarca, Deus, Imperador Absoluto).', { titulo: 'Restaurar padrão?', sim: 'Restaurar' }))) return;
          delete dados.titulosSolo; mudou(); desenhar();
        } }, '↺ Restaurar títulos padrão') : null,
      ),
    );
  }

  function testar(titulo, maximo) {
    const pct = titulo.minimo;
    revelarTitulo({ nomeJogador: 'Jogador teste', pontos: Math.round((maximo * pct) / 100), maximo, pct, titulo, rotuloBotao: 'Fechar teste' });
  }

  desenhar();
  return raiz;
}
