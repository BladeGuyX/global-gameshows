// =====================================================================
// Campos de formulário do editor, montados a partir de uma "descrição":
//
//   { nome: 'efeito',            // nome do campo no JSON
//     rotulo: 'Efeito',          // texto mostrado
//     tipo: 'texto' | 'textoLongo' | 'numero' | 'select' | 'booleano' | 'cor'
//           | 'midia' | 'alternativas',
//     opcoes: [['valor', 'Texto'], ...]   (para 'select')
//     padrao: 20,                // valor sugerido (aparece apagadinho)
//     ajuda: 'texto de ajuda',
//     aceita: 'image/*',         (para 'midia')
//     mostrarSe: (objeto) => true/false }
//
// Regra: campo vazio = o campo SOME do JSON (fica o valor padrão do app).
// =====================================================================
import { el } from '../app.js';
import { escolherMidia, previaMidia } from './editor-midia.js';

const LETRAS = 'ABCDEFGH';

/** Grava (ou apaga, se vazio) um valor no objeto. */
export function definirValor(objeto, nome, valor) {
  if (valor === '' || valor === null || valor === undefined || (typeof valor === 'number' && Number.isNaN(valor))) delete objeto[nome];
  else objeto[nome] = valor;
}

/**
 * Monta um formulário com vários campos.
 *   descricoes: lista de descrições de campo
 *   objeto: o objeto do JSON que será editado
 *   aoMudar(): chamado a cada alteração
 *   ctx: { gameshowId } (para os campos de mídia)
 */
export function montarCampos(descricoes, objeto, aoMudar, ctx = {}) {
  const raiz = el('div', { class: 'campos' });
  const linhas = [];
  function atualizarVisiveis() {
    for (const { desc, linha } of linhas) linha.classList.toggle('escondido', !!desc.mostrarSe && !desc.mostrarSe(objeto));
  }
  const mudou = () => { atualizarVisiveis(); aoMudar?.(); };
  for (const desc of descricoes) {
    const linha = el('div', { class: 'campo-linha campo-' + desc.tipo },
      desc.tipo === 'booleano' ? null : el('label', { class: 'rotulo' }, desc.rotulo, desc.obrigatorio ? el('span', { class: 'obrigatorio' }, ' *') : null),
      criarCampo(desc, objeto, mudou, ctx),
      desc.ajuda ? el('div', { class: 'campo-ajuda' }, desc.ajuda) : null,
    );
    linhas.push({ desc, linha });
    raiz.append(linha);
  }
  atualizarVisiveis();
  return raiz;
}

function criarCampo(desc, objeto, mudou, ctx) {
  const valor = objeto[desc.nome];
  const placeholder = desc.padrao !== undefined ? String(desc.padrao) : '';
  switch (desc.tipo) {
    case 'textoLongo': {
      const t = el('textarea', { class: 'campo', rows: desc.linhas || 3, placeholder, value: valor ?? '' });
      t.addEventListener('input', () => { definirValor(objeto, desc.nome, t.value); mudou(); });
      return t;
    }
    case 'numero': {
      const n = el('input', { class: 'campo', type: 'number', step: desc.passo || 'any', placeholder, value: valor ?? '' });
      n.addEventListener('input', () => { definirValor(objeto, desc.nome, n.value === '' ? '' : Number(n.value)); mudou(); });
      return n;
    }
    case 'select': {
      const s = el('select', { class: 'campo' }, desc.opcoes.map(([v, texto]) => el('option', { value: v }, texto)));
      s.value = valor ?? desc.padrao ?? desc.opcoes[0][0];
      s.addEventListener('change', () => {
        definirValor(objeto, desc.nome, s.value === String(desc.padrao) && !desc.sempreGravar ? '' : s.value);
        mudou();
      });
      return s;
    }
    case 'booleano': {
      const c = el('input', { type: 'checkbox', checked: !!valor });
      c.addEventListener('change', () => { definirValor(objeto, desc.nome, c.checked ? true : ''); mudou(); });
      return el('label', { class: 'campo-check' }, c, ' ', desc.rotulo);
    }
    case 'cor': {
      const padrao = desc.padrao || '#000000';
      const cor = el('input', { type: 'color', value: valor || padrao });
      const texto = el('input', { class: 'campo campo-cor-texto', value: valor || '', placeholder: padrao });
      const limpar = el('button', { class: 'botao-icone', title: 'Voltar ao padrão', onclick: () => { texto.value = ''; cor.value = padrao; definirValor(objeto, desc.nome, ''); mudou(); } }, '↺');
      cor.addEventListener('input', () => { texto.value = cor.value; definirValor(objeto, desc.nome, cor.value); mudou(); });
      texto.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(texto.value)) cor.value = texto.value; definirValor(objeto, desc.nome, texto.value.trim()); mudou(); });
      return el('div', { class: 'campo-cor' }, cor, texto, limpar);
    }
    case 'midia':
      return campoMidia(desc, objeto, mudou, ctx);
    case 'alternativas':
      return campoAlternativas(objeto, mudou);
    default: {
      const i = el('input', { class: 'campo', placeholder, value: valor ?? '' });
      i.addEventListener('input', () => { definirValor(objeto, desc.nome, i.value); mudou(); });
      return i;
    }
  }
}

// ---------- Mídia: escolher arquivo já enviado ou enviar novo ----------
function campoMidia(desc, objeto, mudou, ctx) {
  const raiz = el('div', { class: 'campo-midia' });
  function desenhar() {
    const atual = objeto[desc.nome];
    raiz.replaceChildren(
      el('div', { class: 'campo-midia-previa' }, atual ? previaMidia(ctx.gameshowId, atual) : el('span', { class: 'vazio' }, 'Nenhum arquivo')),
      el('div', { class: 'campo-midia-acoes' },
        atual ? el('code', { class: 'campo-midia-nome' }, atual) : null,
        el('button', { class: 'botao pequeno', onclick: async () => {
          const escolhido = await escolherMidia(ctx.gameshowId, { aceita: desc.aceita, atual });
          if (escolhido === null) return;
          definirValor(objeto, desc.nome, escolhido);
          desenhar();
          mudou();
        } }, atual ? 'Trocar…' : 'Escolher / enviar…'),
        atual ? el('button', { class: 'botao pequeno', onclick: () => { definirValor(objeto, desc.nome, ''); desenhar(); mudou(); } }, 'Remover') : null,
      ),
    );
  }
  desenhar();
  return raiz;
}

// ---------- Alternativas da múltipla escolha ----------
function campoAlternativas(objeto, mudou) {
  const raiz = el('div', { class: 'campo-alternativas' });
  objeto.alternativas ||= ['', ''];

  function indiceCorreto() {
    const c = objeto.correta;
    if (typeof c === 'number') return c - 1;
    if (typeof c === 'string' && /^[A-Ha-h]$/.test(c.trim())) return LETRAS.indexOf(c.trim().toUpperCase());
    if (typeof c === 'string' && /^\d+$/.test(c.trim())) return Number(c) - 1;
    return objeto.alternativas.findIndex((a) => String(a).trim().toLowerCase() === String(c ?? '').trim().toLowerCase());
  }

  function desenhar() {
    const correta = indiceCorreto();
    raiz.replaceChildren(
      ...objeto.alternativas.map((texto, i) => el('div', { class: 'alternativa-editor' + (i === correta ? ' correta' : '') },
        el('label', { class: 'alternativa-editor-radio', title: 'Marcar como correta' },
          el('input', { type: 'radio', name: 'correta-' + raiz.dataset.id, checked: i === correta, onchange: () => { objeto.correta = LETRAS[i]; desenhar(); mudou(); } }),
          LETRAS[i]),
        el('input', { class: 'campo', value: texto, placeholder: 'Alternativa ' + LETRAS[i], oninput: (e) => { objeto.alternativas[i] = e.target.value; mudou(); } }),
        objeto.alternativas.length > 2 ? el('button', { class: 'botao-icone', title: 'Remover', onclick: () => {
          const eraCorreta = i === indiceCorreto();
          objeto.alternativas.splice(i, 1);
          if (eraCorreta) delete objeto.correta;
          else if (i < indiceCorreto()) objeto.correta = LETRAS[indiceCorreto() - 1];
          desenhar(); mudou();
        } }, '✕') : null,
      )),
      el('div', { class: 'alternativas-rodape' },
        objeto.alternativas.length < 8 ? el('button', { class: 'botao pequeno', onclick: () => { objeto.alternativas.push(''); desenhar(); mudou(); } }, '+ Alternativa') : null,
        correta < 0 ? el('span', { class: 'aviso-campo' }, '⚠ Marque qual é a correta (bolinha à esquerda).') : null,
      ),
    );
  }
  raiz.dataset.id = Math.random().toString(36).slice(2);
  desenhar();
  return raiz;
}
