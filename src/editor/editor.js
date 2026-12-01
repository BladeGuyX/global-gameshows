// =====================================================================
// Editor de gameshows (tela "editor").
//
//  • Tela inicial do editor: lista os gameshows, cria novo, importa,
//    exporta, duplica, apaga.
//  • Edição: abas Tabuleiro / Pergunta final / Geral / Tema / Mídias / JSON.
//
// Onde salva:
//  • `npm run dev` (no PC): direto em gameshows/<id>/gameshow.json e media/.
//  • Site publicado: no navegador (IndexedDB). Use "Exportar .zip" para
//    levar o gameshow para a pasta do projeto e publicar.
// =====================================================================
import { el, irPara, registrarTela, formatarPontos } from '../app.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { abrirModal, confirmar, avisar } from '../componentes/modal.js';
import * as armazem from '../armazem-gameshows.js';
import { normalizarGameshow } from '../carregador.js';
import { criarZip, lerZip, baixarArquivo } from '../zip.js';
import { painelTabuleiro, limparPerguntas } from './editor-tabuleiro.js';
import { painelTema } from './editor-tema.js';
import { painelTitulos } from './editor-titulos.js';
import { painelMidias } from './editor-midia.js';
import { montarCampos } from './campos.js';
import { abrirGaveta, fecharGaveta, testarPergunta } from './editor-pergunta.js';
import { aplicarTema } from '../tema.js';
import { apagarPartida } from '../armazenamento.js';
import { perguntaPadrao, migrarGameshow, resumoDaPergunta } from '../cena/migrar.js';
import { previaPergunta } from './editor-pergunta.js';

const tela = document.getElementById('tela');

// Estado da edição atual
let estado = null;   // { id, dados, origem, salvoComo (texto do último salvamento), aba }
let modoLocal = false;

/** Modelo de um gameshow novo (6 categorias × 5 valores). */
function modeloNovo(titulo) {
  return {
    titulo,
    descricao: '',
    valores: [100, 300, 500, 700, 1000],
    configuracoes: { timerPadrao: 0, pontosErroPadrao: 0 },
    categorias: Array.from({ length: 6 }, (_, i) => ({ nome: `Categoria ${i + 1}`, perguntas: [] })),
    final: finalPadrao(),
  };
}

/** Pergunta final nova (regra de apostas). */
function finalPadrao() {
  return { regra: 'aposta', categoria: 'Pergunta Final', ...perguntaPadrao() };
}

/** "Meu Gameshow Legal!" → "meu-gameshow-legal" (nome da pasta) */
function criarId(titulo, existentes) {
  const base = String(titulo).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'gameshow';
  let id = base;
  for (let n = 2; existentes.includes(id); n++) id = `${base}-${n}`;
  return id;
}

// =====================================================================
// Tela inicial do editor
// =====================================================================
async function mostrar() {
  mostrarPlacar(false);
  aplicarTema(null);
  modoLocal = await armazem.servidorLocalDisponivel();
  if (estado) return mostrarEdicao();
  desenharLista();
}

async function desenharLista() {
  tela.replaceChildren(el('div', { class: 'editor' }, el('p', {}, 'Carregando...')));
  const lista = await armazem.listarTodos();

  const cartoes = lista.map((g) => el('div', { class: 'editor-cartao' },
    el('div', { class: 'editor-cartao-info' },
      el('strong', {}, g.titulo),
      el('small', {}, origemTexto(g)),
    ),
    el('div', { class: 'editor-cartao-acoes' },
      el('button', { class: 'botao pequeno principal', onclick: () => editar(g.id) }, '✎ Editar'),
      el('button', { class: 'botao pequeno', onclick: () => renomear(g) }, '✏ Renomear'),
      el('button', { class: 'botao pequeno', onclick: () => duplicar(g) }, '⧉ Duplicar'),
      el('button', { class: 'botao pequeno perigo-suave', onclick: () => apagar(g) }, '🗑 Apagar'),
      el('button', { class: 'botao pequeno', onclick: () => exportarZip(g.id) }, '⬇ Exportar .zip'),
      modoLocal && g.origem === 'navegador' ? el('button', { class: 'botao pequeno secundario', onclick: () => moverParaPasta(g) }, '📁 Salvar na pasta do projeto') : null,
      g.origem === 'navegador' && g.temNaPasta ? el('button', { class: 'botao pequeno', onclick: () => descartarEdicoes(g) }, '↺ Descartar edições') : null,
    ),
  ));
  const ocultos = armazem.listaOcultos();

  tela.replaceChildren(el('div', { class: 'editor' },
    el('header', { class: 'editor-topo' },
      el('button', { class: 'botao', onclick: () => irPara('inicio') }, '← Início'),
      el('h1', {}, 'Editor de gameshows'),
    ),
    el('div', { class: 'aviso-modo ' + (modoLocal ? 'local' : 'site') }, modoLocal
      ? '💻 Modo local (npm run dev): as alterações são gravadas direto nos arquivos da pasta gameshows/.'
      : '🌐 Modo site: as alterações ficam salvas NESTE navegador e já dá para jogar. Para publicar de vez, use "Exportar .zip" e coloque a pasta em gameshows/ do projeto.'),
    el('div', { class: 'editor-lista-acoes' },
      el('button', { class: 'botao principal', onclick: novoGameshow }, '+ Novo gameshow'),
      el('button', { class: 'botao', onclick: importar }, '⬆ Importar (.zip ou .json)'),
    ),
    el('div', { class: 'editor-lista' }, cartoes.length ? cartoes : el('p', { class: 'vazio' }, 'Nenhum gameshow ainda.')),
    ocultos.length ? el('div', { class: 'editor-ocultos' },
      el('span', { class: 'campo-ajuda' }, 'Escondidos neste navegador: '),
      ocultos.map((id) => el('button', { class: 'botao pequeno', title: 'Mostrar de novo', onclick: () => { armazem.mostrarDeNovo(id); desenharLista(); } }, '↺ ' + id)),
    ) : null,
  ));
}

function origemTexto(g) {
  if (g.origem === 'navegador') return g.temNaPasta ? `💾 gameshows/${g.id} — com edições salvas neste navegador` : `💾 salvo neste navegador (${g.id})`;
  return `📁 gameshows/${g.id}`;
}

async function perguntarDestino() {
  if (!modoLocal) return 'navegador';
  return abrirModal({
    titulo: 'Onde salvar?',
    conteudo: el('p', {}, 'Na pasta do projeto o gameshow vira arquivo (e é publicado no próximo push). No navegador fica só neste PC.'),
    botoes: [
      { texto: 'Cancelar', valor: null },
      { texto: 'Neste navegador', valor: 'navegador' },
      { texto: 'Na pasta do projeto', valor: 'pasta', classe: 'principal' },
    ],
  }).resultado;
}

async function novoGameshow() {
  const campo = el('input', { class: 'campo', placeholder: 'Ex.: Gameshow de Filmes', maxLength: 60 });
  const modal = abrirModal({
    titulo: 'Novo gameshow',
    conteudo: el('div', {}, el('label', { class: 'rotulo' }, 'Nome do gameshow:'), campo),
    botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Criar', valor: true, classe: 'principal' }],
  });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.fechar(true); });
  if (!(await modal.resultado)) return;
  const titulo = campo.value.trim() || 'Novo gameshow';
  const destino = await perguntarDestino();
  if (!destino) return;
  const id = criarId(titulo, (await armazem.listarTodos({ incluirOcultos: true })).map((g) => g.id));
  try {
    await armazem.criar(id, modeloNovo(titulo), destino);
    await editar(id);
  } catch (erro) {
    avisar(erro.message, 'Não deu para criar');
  }
}

/** Copia todas as mídias de um gameshow para outro. */
async function copiarMidias(deId, paraId, destino, { nomes = null } = {}) {
  for (const nome of nomes || await armazem.listarMidias(deId)) {
    const blob = await armazem.baixarMidia(deId, nome);
    await armazem.enviarMidia(paraId, blob, nome, destino);
  }
}

async function duplicar(g) {
  const destino = await perguntarDestino();
  if (!destino) return;
  try {
    const { dados } = await armazem.lerBruto(g.id);
    dados.titulo = (dados.titulo || g.id) + ' (cópia)';
    const id = criarId(dados.titulo, (await armazem.listarTodos({ incluirOcultos: true })).map((x) => x.id));
    await armazem.criar(id, dados, destino);
    await copiarMidias(g.id, id, destino);
    desenharLista();
  } catch (erro) {
    avisar(erro.message, 'Não deu para duplicar');
  }
}

async function renomear(g) {
  const campo = el('input', { class: 'campo', value: g.titulo, maxLength: 60 });
  const temPasta = g.origem === 'pasta' || g.temNaPasta;
  const modal = abrirModal({
    titulo: 'Renomear gameshow',
    conteudo: el('div', {},
      el('label', { class: 'rotulo' }, 'Novo nome:'), campo,
      el('p', { class: 'campo-ajuda' }, !temPasta || modoLocal
        ? 'O nome da pasta (o "id" do gameshow) também muda para combinar com o novo nome. Uma partida salva deste gameshow é descartada.'
        : 'No site só o nome mostrado muda (fica salvo neste navegador). A pasta continua gameshows/' + g.id + '.')),
    botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Renomear', valor: true, classe: 'principal' }],
  });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.fechar(true); });
  setTimeout(() => campo.select(), 50);
  if (!(await modal.resultado)) return;
  const titulo = campo.value.trim();
  if (!titulo || titulo === g.titulo) return;
  try {
    const outros = (await armazem.listarTodos({ incluirOcultos: true })).map((x) => x.id).filter((x) => x !== g.id);
    const idFinal = await armazem.renomear(g.id, titulo, criarId(titulo, outros));
    if (idFinal !== g.id) apagarPartida(g.id);
  } catch (erro) {
    avisar(erro.message, 'Não deu para renomear');
  }
  desenharLista();
}

async function descartarEdicoes(g) {
  if (!(await confirmar('As edições feitas neste navegador serão descartadas e volta a valer a versão da pasta/site.', { titulo: 'Descartar edições?', sim: 'Descartar', perigo: true }))) return;
  await armazem.apagarDoNavegador(g.id);
  desenharLista();
}

async function apagar(g) {
  const temPasta = g.origem === 'pasta' || g.temNaPasta;
  let texto;
  if (!temPasta) texto = `"${g.titulo}" (e as mídias dele) será apagado deste navegador. Não dá para desfazer — exporte antes se quiser guardar uma cópia.`;
  else if (modoLocal) texto = `A pasta gameshows/${g.id} será movida para gameshows/_lixeira/ (dá para recuperar de lá). Depois do commit e push, ele some do site.`;
  else texto = `"${g.titulo}" está publicado no site, então não dá para apagar os arquivos daqui: ele vai ficar ESCONDIDO neste navegador (dá para mostrar de novo). Para apagar de vez, apague a pasta gameshows/${g.id} do projeto.`;
  if (!(await confirmar(texto, { titulo: `Apagar "${g.titulo}"?`, sim: '🗑 Apagar', perigo: true }))) return;
  try {
    await armazem.apagarGameshow(g.id);
    apagarPartida(g.id);
  } catch (erro) {
    avisar(erro.message, 'Não deu para apagar');
  }
  desenharLista();
}

async function moverParaPasta(g) {
  if (!(await confirmar(`O gameshow será gravado em gameshows/${g.id}/ (com as mídias) e removido do navegador.`, { titulo: 'Salvar na pasta do projeto?', sim: 'Salvar na pasta' }))) return;
  try {
    const { dados } = await armazem.lerBruto(g.id);
    if (g.temNaPasta) await armazem.salvar(g.id, dados, 'pasta');
    else await armazem.criarNaPasta(g.id, dados);
    for (const m of await armazem.midiasDoNavegador(g.id)) await armazem.enviarMidia(g.id, m.blob, m.nome, 'pasta');
    await armazem.apagarDoNavegador(g.id);
    avisar(`Pronto! Agora está em gameshows/${g.id}/. Faça commit e push para publicar no site.`, 'Salvo na pasta');
    desenharLista();
  } catch (erro) {
    avisar(erro.message, 'Erro');
  }
}

// ---------- Exportar / importar ----------
async function exportarZip(id) {
  try {
    const { dados } = await armazem.lerBruto(id);
    const arquivos = [{ nome: `${id}/gameshow.json`, dados: JSON.stringify(dados, null, 2) + '\n' }];
    for (const nome of await armazem.listarMidias(id)) {
      try { arquivos.push({ nome: `${id}/media/${nome}`, dados: await armazem.baixarMidia(id, nome) }); } catch { /* mídia sumiu: pula */ }
    }
    baixarArquivo(await criarZip(arquivos), `${id}.zip`);
  } catch (erro) {
    avisar(erro.message, 'Erro ao exportar');
  }
}

async function importar() {
  const input = el('input', { type: 'file', accept: '.zip,.json,application/zip,application/json', style: { display: 'none' } });
  document.body.append(input);
  input.click();
  const arquivo = await new Promise((r) => { input.onchange = () => r(input.files[0]); input.oncancel = () => r(null); });
  input.remove();
  if (!arquivo) return;
  try {
    let dados;
    let midias = [];
    let idSugerido = arquivo.name.replace(/\.(zip|json)$/i, '');
    if (/\.json$/i.test(arquivo.name)) {
      dados = JSON.parse(await arquivo.text());
    } else {
      const entradas = await lerZip(arquivo);
      const json = entradas.find((e) => /(^|\/)gameshow\.json$/.test(e.nome));
      if (!json) throw new Error('Não achei um gameshow.json dentro do .zip.');
      const prefixo = json.nome.slice(0, -'gameshow.json'.length);
      if (prefixo) idSugerido = prefixo.replace(/\/$/, '').split('/').pop();
      dados = JSON.parse(new TextDecoder().decode(json.dados));
      midias = entradas.filter((e) => e.nome.startsWith(prefixo + 'media/') && e.nome.length > (prefixo + 'media/').length)
        .map((e) => ({ nome: e.nome.slice((prefixo + 'media/').length), blob: new Blob([e.dados]) }));
    }
    normalizarGameshow(idSugerido, dados);   // confere se é jogável (lança erro se não)
    const destino = await perguntarDestino();
    if (!destino) return;
    const id = criarId(idSugerido, (await armazem.listarTodos({ incluirOcultos: true })).map((g) => g.id));
    await armazem.criar(id, dados, destino);
    for (const m of midias) await armazem.enviarMidia(id, m.blob, m.nome, destino);
    avisar(`Importado como "${dados.titulo || id}" (${midias.length} mídia(s)).`, 'Importado!');
    desenharLista();
  } catch (erro) {
    avisar('Não consegui importar: ' + erro.message, 'Erro ao importar');
  }
}

// =====================================================================
// Edição de um gameshow
// =====================================================================
async function editar(id) {
  try {
    const { dados, origem } = await armazem.lerBruto(id);
    await armazem.prepararMidiasLocais(id);
    // Perguntas no formato antigo (com "tipo") viram itens; só é gravado ao salvar.
    migrarGameshow(dados);
    estado = {
      id,
      dados,
      origem,
      aba: 'tabuleiro',
      salvoComo: retrato(dados),
      marcarAlterado: () => atualizarStatus(),
    };
    mostrarEdicao();
  } catch (erro) {
    avisar(erro.message, 'Não deu para abrir');
  }
}

/** "Foto" do gameshow para comparar (ignora partes vazias que o editor cria sozinho). */
function retrato(dados) {
  const copia = structuredClone(dados);
  limparDados(copia);
  return JSON.stringify(copia);
}

function alterado() {
  return !!estado && retrato(estado.dados) !== estado.salvoComo;
}

const status = el('span', { class: 'editor-status' });
function atualizarStatus() {
  if (!estado) return;
  const sujo = alterado();
  status.textContent = sujo ? '● Alterações não salvas' : '✓ Tudo salvo';
  status.classList.toggle('sujo', sujo);
}

const ABAS = [
  ['tabuleiro', '▦ Tabuleiro'],
  ['final', '★ Pergunta final'],
  ['geral', '⚙ Geral'],
  ['tema', '🎨 Tema e sons'],
  ['titulos', '🏆 Títulos (solo)'],
  ['midias', '🖼 Mídias'],
  ['json', '{ } JSON'],
];

function mostrarEdicao() {
  const conteudo = el('div', { class: 'editor-conteudo' });
  const abas = el('nav', { class: 'editor-abas' }, ABAS.map(([nome, rotulo]) => el('button', {
    class: 'editor-aba' + (estado.aba === nome ? ' ativa' : ''),
    onclick: () => { fecharGaveta(); estado.aba = nome; mostrarEdicao(); },
  }, rotulo)));

  tela.replaceChildren(el('div', { class: 'editor editor-edicao' },
    el('header', { class: 'editor-topo' },
      el('button', { class: 'botao', onclick: sair }, '← Voltar'),
      el('h1', {}, estado.dados.titulo || estado.id),
      status,
      el('button', { class: 'botao', title: 'Baixa um .zip com o gameshow e as mídias', onclick: async () => { if (alterado()) await salvar(); exportarZip(estado.id); } }, '⬇ Exportar'),
      el('button', { class: 'botao principal', title: 'Salvar (Ctrl+S)', onclick: salvar }, '💾 Salvar'),
    ),
    abas,
    conteudo,
  ));
  atualizarStatus();

  if (estado.aba === 'tabuleiro') conteudo.append(painelTabuleiro(estado));
  else if (estado.aba === 'final') conteudo.append(painelFinal());
  else if (estado.aba === 'geral') conteudo.append(painelGeral());
  else if (estado.aba === 'tema') conteudo.append(painelTema(estado));
  else if (estado.aba === 'titulos') conteudo.append(painelTitulos(estado));
  else if (estado.aba === 'midias') conteudo.append(painelMidias(estado.id, estado.dados));
  else if (estado.aba === 'json') conteudo.append(painelJson());
}

function painelGeral() {
  const { dados } = estado;
  dados.configuracoes ||= {};
  const totalPerguntas = dados.categorias.reduce((s, c) => s + (c.perguntas || []).filter(Boolean).length, 0);
  return el('div', { class: 'painel-geral' },
    montarCampos([
      { nome: 'titulo', rotulo: 'Nome do gameshow', tipo: 'texto' },
      { nome: 'descricao', rotulo: 'Descrição (aparece na tela inicial)', tipo: 'textoLongo', linhas: 2 },
    ], dados, () => estado.marcarAlterado(), { gameshowId: estado.id }),
    el('h3', {}, 'Padrões para todas as perguntas'),
    montarCampos([
      { nome: 'timerPadrao', rotulo: 'Timer padrão (segundos)', tipo: 'numero', padrao: 0, ajuda: '0 = sem timer. Cada pergunta pode ter o seu.' },
      { nome: 'errarTiraPontos', rotulo: 'Errar tira os mesmos pontos que o acerto daria', tipo: 'booleano',
        ajuda: 'Ex.: errar uma pergunta de 500 tira 500. Perguntas com "Pontos ao errar" próprio continuam valendo o delas.' },
      { nome: 'pontosErroPadrao', rotulo: 'Pontos ao errar (padrão)', tipo: 'numero', padrao: 0, ajuda: '0 = errar não tira pontos. Ex.: -100 tira 100 de quem errar.', mostrarSe: (c) => !c.errarTiraPontos },
    ], dados.configuracoes, () => estado.marcarAlterado(), {}),
    el('h3', {}, 'Resumo'),
    el('p', { class: 'campo-ajuda' }, `${dados.categorias.length} categorias · ${(dados.valores || []).length} linhas · ${totalPerguntas} perguntas · pasta: gameshows/${estado.id}`),
  );
}

function painelFinal() {
  const { dados } = estado;
  const caixa = el('div', { class: 'painel-final' });
  const desenhar = () => {
    if (!dados.final) {
      caixa.replaceChildren(el('p', {}, 'Este gameshow não tem pergunta final.'),
        el('button', { class: 'botao principal', onclick: () => { dados.final = finalPadrao(); estado.marcarAlterado(); desenhar(); } }, '+ Criar pergunta final'));
      return;
    }
    caixa.replaceChildren(
      el('p', { class: 'campo-ajuda' }, 'A pergunta final é liberada quando todos os quadrados forem usados (ou pelo menu ☰ durante o jogo).'),
      el('div', { class: 'final-resumo' },
        el('button', { class: 'gaveta-previa final-previa', title: 'Editar pergunta final', onclick: abrirFinal },
          previaPergunta(estado.id, dados.final, { categoria: dados.final.categoria || 'Pergunta Final', valor: '★' })),
        el('strong', {}, dados.final.categoria || 'Pergunta Final'),
        el('span', {}, resumoDaPergunta(dados.final) || '(sem texto)'),
        el('span', { class: 'campo-ajuda' }, dados.final.regra === 'pontos_fixos' ? `Pontos fixos: ${formatarPontos(dados.final.pontos || 0)}` : 'Regra: apostas'),
      ),
      el('div', { class: 'final-botoes' },
        el('button', { class: 'botao principal', onclick: abrirFinal }, '✎ Editar pergunta final'),
        el('button', { class: 'botao', onclick: () => testarPergunta({ gameshowId: estado.id, dados, pergunta: dados.final, ehFinal: true }) }, '▶ Testar'),
        el('button', { class: 'botao', onclick: async () => { if (await confirmar('Remover a pergunta final?', { sim: 'Remover', perigo: true })) { delete dados.final; estado.marcarAlterado(); desenhar(); } } }, '🗑 Remover'),
      ),
    );
  };
  const abrirFinal = () => abrirGaveta({
    gameshowId: estado.id, dados, pergunta: dados.final, titulo: 'Pergunta final', ehFinal: true,
    aoMudar: () => { estado.marcarAlterado(); }, aoFechar: desenhar,
  });
  desenhar();
  return caixa;
}

function painelJson() {
  const area = el('textarea', { class: 'campo editor-json', spellcheck: false, value: JSON.stringify(estado.dados, null, 2) });
  const erro = el('div', { class: 'aviso-campo' });
  return el('div', { class: 'painel-json' },
    el('p', { class: 'campo-ajuda' }, 'Para quem quiser mexer direto no JSON (o formato está explicado no README). Clique em "Aplicar" para usar o texto editado.'),
    area, erro,
    el('div', { class: 'final-botoes' },
      el('button', { class: 'botao principal', onclick: () => {
        try {
          const novo = JSON.parse(area.value);
          normalizarGameshow(estado.id, novo);
          estado.dados = novo;
          estado.marcarAlterado();
          erro.textContent = '✓ Aplicado. Lembre de salvar.';
        } catch (e) {
          erro.textContent = '⚠ ' + e.message;
        }
      } }, 'Aplicar'),
      el('button', { class: 'botao', onclick: () => { area.value = JSON.stringify(estado.dados, null, 2); erro.textContent = ''; } }, 'Desfazer mudanças no texto'),
    ),
  );
}

/** Remove partes vazias antes de salvar (JSON mais limpo). */
function limparDados(dados) {
  for (const c of dados.categorias || []) limparPerguntas(c);
  for (const campo of ['tema', 'sons', 'configuracoes']) if (dados[campo] && !Object.keys(dados[campo]).length) delete dados[campo];
  if (Array.isArray(dados.valores) && !dados.valores.length) delete dados.valores;
}

async function salvar() {
  if (!estado) return;
  limparDados(estado.dados);
  try {
    const destino = await armazem.salvar(estado.id, estado.dados);
    estado.salvoComo = retrato(estado.dados);
    estado.origem = destino;
    atualizarStatus();
    status.textContent = destino === 'pasta' ? '✓ Salvo em gameshows/' + estado.id : '✓ Salvo neste navegador';
  } catch (erro) {
    avisar('Não consegui salvar: ' + erro.message, 'Erro ao salvar');
  }
}

async function sair() {
  if (alterado()) {
    const r = await abrirModal({
      titulo: 'Sair sem salvar?',
      conteudo: el('p', {}, 'Há alterações que ainda não foram salvas.'),
      botoes: [{ texto: 'Continuar editando', valor: null }, { texto: 'Sair sem salvar', valor: 'sair', classe: 'perigo' }, { texto: 'Salvar e sair', valor: 'salvar', classe: 'principal' }],
    }).resultado;
    if (!r) return;
    if (r === 'salvar') await salvar();
  }
  fecharGaveta();
  estado = null;
  desenharLista();
}

// Ctrl+S salva; avisa ao fechar a aba com alterações pendentes.
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && estado && document.body.dataset.tela === 'editor') {
    e.preventDefault();
    salvar();
  }
});
window.addEventListener('beforeunload', (e) => {
  if (alterado()) { e.preventDefault(); e.returnValue = ''; }
});

registrarTela('editor', {
  mostrar,
  esconder: () => fecharGaveta(),
});
