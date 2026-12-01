// =====================================================================
// Aba "Tema" do editor: cores, fontes, imagem de fundo e sons do
// gameshow, com uma prévia ao vivo.
// =====================================================================
import { el } from '../app.js';
import { montarCampos } from './campos.js';
import { NOMES_SONS, tocarSom, configurarSons } from '../sons.js';
import { urlMidia } from '../carregador.js';

// Valores padrão (os mesmos de styles/tema.css), usados como sugestão nos campos.
const CORES = [
  ['corPrimaria', 'Cor principal', '#ff2e63', '--cor-primaria'],
  ['corSecundaria', 'Cor de destaque (valores)', '#ffd23f', '--cor-secundaria'],
  ['corTerciaria', 'Cor de detalhes', '#2ec4ff', '--cor-terciaria'],
  ['corFundo', 'Fundo (escuro)', '#0b0820', '--cor-fundo'],
  ['corFundo2', 'Fundo (brilho do centro)', '#2a1260', '--cor-fundo-2'],
  ['corQuadrado', 'Quadrado', '#3b1fa3', '--cor-quadrado'],
  ['corQuadradoClaro', 'Quadrado (brilho)', '#5b34e0', '--cor-quadrado-claro'],
  ['corQuadradoUsado', 'Quadrado já usado', '#120d26', '--cor-quadrado-usado'],
  ['corValor', 'Números dos quadrados', '#ffd23f', '--cor-valor'],
  ['corCategoria', 'Fundo das categorias', '#ffffff', '--cor-categoria'],
  ['corTextoCategoria', 'Texto das categorias', '#160c3a', '--cor-texto-categoria'],
  ['corTexto', 'Texto geral', '#ffffff', '--cor-texto'],
];

const FONTES = [['', 'Padrão do app'], ['Bangers', 'Bangers (mangá)'], ['Anton', 'Anton (condensada)'], ['Outfit Variable', 'Outfit (arredondada)'], ['Impact', 'Impact'], ['Arial Black', 'Arial Black'], ['Georgia', 'Georgia (serifa)'], ['Comic Sans MS', 'Comic Sans']];

const NOMES_BONITOS_SONS = {
  clique: 'Clique', abrir: 'Abrir pergunta', revelar: 'Revelar resposta', acerto: 'Acerto', erro: 'Erro',
  ninguem: 'Ninguém pontuou', desfazer: 'Desfazer', especial: 'Quadrado especial', vitoria: 'Vitória',
  tick: 'Tic do timer', tempo_esgotado: 'Tempo esgotado', comecar: 'Começar partida',
  tambor: 'Rufar de tambor (título solo)', titulo_apagado: 'Título: apagado', titulo_simples: 'Título: simples',
  titulo_metalico: 'Título: metálico', titulo_dourado: 'Título: dourado', titulo_divino: 'Título: divino', titulo_supremo: 'Título: supremo',
};

export function painelTema(estado) {
  const { dados } = estado;
  dados.tema ||= {};
  const tema = dados.tema;
  const ctx = { gameshowId: estado.id };

  const previa = el('div', { class: 'previa-tema' });
  function atualizarPrevia() {
    // As variáveis CSS ficam só dentro da prévia (não muda o editor)
    for (const [campo, , , variavel] of CORES) {
      if (tema[campo]) previa.style.setProperty(variavel, tema[campo]);
      else previa.style.removeProperty(variavel);
    }
    previa.style.setProperty('--cor-categoria-2', tema.corCategoria || '');
    if (!tema.corCategoria) previa.style.removeProperty('--cor-categoria-2');
    for (const [campo, variavel] of [['fonteTitulo', '--fonte-titulo'], ['fonteNumero', '--fonte-numero'], ['fonteTexto', '--fonte-texto']]) {
      if (tema[campo]) previa.style.setProperty(variavel, `'${tema[campo]}', var(${variavel}-reserva)`);
      else previa.style.removeProperty(variavel);
    }
    previa.style.setProperty('--imagem-fundo', tema.fundo ? `url("${urlMidia(estado.id, tema.fundo)}")` : 'none');
    previa.replaceChildren(
      el('div', { class: 'previa-titulo' }, dados.titulo || 'Meu gameshow'),
      el('div', { class: 'previa-grade' },
        ['Categoria A', 'Categoria B', 'Categoria C'].map((c) => el('div', { class: 'categoria' }, c)),
        [100, 300, 500].map((v) => el('div', { class: 'quadrado' }, v)),
        el('div', { class: 'quadrado usado' }, el('span', { class: 'quadrado-valor' }, '700')),
        el('div', { class: 'quadrado' }, 700),
        el('div', { class: 'quadrado' }, 700),
      ),
      el('div', { class: 'previa-pergunta' }, el('span', { class: 'pergunta-categoria' }, el('span', {}, 'Categoria')), el('span', { class: 'previa-texto' }, 'Texto de uma pergunta?')),
    );
  }
  const mudou = () => { estado.marcarAlterado(); atualizarPrevia(); };

  const camposCores = montarCampos(CORES.map(([nome, rotulo, padrao]) => ({ nome, rotulo, tipo: 'cor', padrao })), tema, mudou, ctx);
  const camposFontes = montarCampos([
    { nome: 'fonteTitulo', rotulo: 'Fonte dos títulos e categorias', tipo: 'select', padrao: '', opcoes: FONTES },
    { nome: 'fonteNumero', rotulo: 'Fonte dos números', tipo: 'select', padrao: '', opcoes: FONTES },
    { nome: 'fonteTexto', rotulo: 'Fonte das perguntas e textos', tipo: 'select', padrao: '', opcoes: FONTES },
    { nome: 'fundo', rotulo: 'Imagem de fundo (opcional)', tipo: 'midia', aceita: 'image/*' },
  ], tema, mudou, ctx);

  // Sons: cada um pode usar um arquivo próprio
  dados.sons ||= {};
  const sons = dados.sons;
  const camposSons = el('div', { class: 'lista-sons' }, NOMES_SONS.map((nome) => {
    const objeto = { arquivo: typeof sons[nome] === 'string' ? sons[nome] : '' };
    const linha = montarCampos([{ nome: 'arquivo', rotulo: NOMES_BONITOS_SONS[nome] || nome, tipo: 'midia', aceita: 'audio/*' }], objeto, () => {
      if (objeto.arquivo) sons[nome] = objeto.arquivo;
      else delete sons[nome];
      estado.marcarAlterado();
    }, ctx);
    const desligado = el('input', { type: 'checkbox', checked: sons[nome] === false, onchange: (e) => {
      if (e.target.checked) sons[nome] = false; else delete sons[nome];
      estado.marcarAlterado();
    } });
    return el('div', { class: 'linha-som' }, linha,
      el('div', { class: 'linha-som-acoes' },
        el('button', { class: 'botao pequeno', onclick: () => { configurarSons({ id: estado.id, sons }); tocarSom(nome); configurarSons(null); } }, '▶ Ouvir'),
        el('label', { class: 'campo-check' }, desligado, ' Sem som'),
      ));
  }));

  atualizarPrevia();
  return el('div', { class: 'painel-tema' },
    el('div', { class: 'painel-tema-campos' },
      el('h3', {}, 'Cores'), el('p', { class: 'campo-ajuda' }, 'Campos vazios usam as cores padrão do app (styles/tema.css).'), camposCores,
      el('h3', {}, 'Fontes e fundo'), camposFontes,
      el('h3', {}, 'Sons'), el('p', { class: 'campo-ajuda' }, 'Por padrão os sons são gerados pelo app. Escolha um arquivo para trocar algum.'), camposSons,
    ),
    el('div', { class: 'painel-tema-previa' }, el('h3', {}, 'Prévia'), previa),
  );
}
