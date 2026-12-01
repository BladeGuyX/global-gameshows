// =====================================================================
// Tela inicial: escolher o gameshow, cadastrar jogadores (1 a 4),
// começar/continuar a partida ou abrir o editor.
// =====================================================================
import { app, el, irPara, registrarTela } from '../app.js';
import { listarGameshows, carregarGameshow } from '../carregador.js';
import { novaPartida, continuarPartida, CORES_JOGADORES } from '../estado.js';
import { carregarPartida, ultimoGameshow, lerPreferencia, salvarPreferencia } from '../armazenamento.js';
import { avisar, confirmar } from '../componentes/modal.js';
import { mostrarPlacar } from '../componentes/placar.js';
import { aplicarTema } from '../tema.js';
import { tocarSom, alternarMudo, estaMudo } from '../sons.js';

const MAX_JOGADORES = 4;
const tela = document.getElementById('tela');

let lista = [];
let selecionado = null;
let jogadores = [];

async function mostrar() {
  mostrarPlacar(false);
  aplicarTema(null);
  jogadores = lerPreferencia('jogadores', [{ nome: 'Jogador 1', cor: CORES_JOGADORES[0] }]);

  tela.replaceChildren(el('div', { class: 'inicio carregando' }, 'Carregando gameshows...'));
  try {
    lista = await listarGameshows();
  } catch (erro) {
    tela.replaceChildren(el('div', { class: 'inicio erro-geral' }, erro.message));
    return;
  }
  const ultimo = ultimoGameshow();
  selecionado = lista.find((g) => g.id === selecionado)?.id || lista.find((g) => g.id === ultimo)?.id || lista[0]?.id || null;
  renderizar();
}

function renderizar() {
  const salva = selecionado ? carregarPartida(selecionado) : null;
  const gsSelecionado = lista.find((g) => g.id === selecionado);

  const cartoes = lista.length
    ? lista.map((g) => el('button', {
        class: 'cartao-gameshow' + (g.id === selecionado ? ' selecionado' : '') + (g.erro ? ' com-erro' : ''),
        style: g.tema?.corPrimaria ? { '--cor-cartao': g.tema.corPrimaria } : null,
        onclick: () => { selecionado = g.id; tocarSom('clique'); renderizar(); },
      },
        el('span', { class: 'cartao-titulo' }, g.titulo),
        g.descricao ? el('span', { class: 'cartao-descricao' }, g.descricao) : null,
        g.erro ? el('span', { class: 'cartao-erro' }, g.erro) : null,
        el('span', { class: 'cartao-pasta' }, g.origem === 'navegador'
          ? (g.temNaPasta ? '💾 editado neste navegador · gameshows/' + g.id : '💾 salvo neste navegador')
          : 'gameshows/' + g.id),
      ))
    : [el('p', { class: 'vazio' }, 'Nenhum gameshow encontrado na pasta /gameshows. Crie um pelo Editor!')];

  const linhasJogadores = jogadores.map((j, i) => el('div', { class: 'linha-jogador', style: { '--cor-jogador': j.cor } },
    el('span', { class: 'linha-jogador-bolinha' }),
    el('input', {
      class: 'campo', value: j.nome, maxLength: 20, placeholder: `Jogador ${i + 1}`,
      oninput: (e) => { j.nome = e.target.value; salvarPreferencia('jogadores', jogadores); },
    }),
    el('div', { class: 'cores' }, CORES_JOGADORES.map((cor) => el('button', {
      class: 'cor' + (cor === j.cor ? ' escolhida' : ''),
      style: { background: cor },
      title: cor,
      onclick: () => { j.cor = cor; salvarPreferencia('jogadores', jogadores); renderizar(); },
    }))),
    jogadores.length > 1
      ? el('button', { class: 'botao-icone', title: 'Remover jogador', onclick: () => { jogadores.splice(i, 1); salvarPreferencia('jogadores', jogadores); renderizar(); } }, '✕')
      : null,
  ));

  const botaoAdicionar = jogadores.length < MAX_JOGADORES
    ? el('button', { class: 'botao secundario', onclick: () => {
        const usadas = jogadores.map((j) => j.cor);
        jogadores.push({ nome: `Jogador ${jogadores.length + 1}`, cor: CORES_JOGADORES.find((c) => !usadas.includes(c)) || CORES_JOGADORES[0] });
        salvarPreferencia('jogadores', jogadores);
        renderizar();
      } }, '+ Adicionar jogador')
    : null;

  const resumoSalva = salva && !salva.terminada
    ? `${salva.jogadores.map((j) => j.nome).join(', ')} · ${salva.usados.length} perguntas respondidas`
    : null;

  tela.replaceChildren(el('div', { class: 'inicio' },
    el('header', { class: 'inicio-cabecalho' },
      el('h1', { class: 'logo' },
        el('span', { class: 'logo-a' }, el('span', {}, 'GLOBAL')),
        el('span', { class: 'logo-b' }, 'GAMESHOWS'),
      ),
    ),
    el('div', { class: 'inicio-colunas' },
      el('section', { class: 'painel' },
        el('h2', {}, '1. Escolha o gameshow'),
        el('div', { class: 'lista-gameshows' }, cartoes),
      ),
      el('section', { class: 'painel' },
        el('h2', {}, '2. Jogadores'),
        el('div', { class: 'lista-jogadores' }, linhasJogadores),
        botaoAdicionar,
        el('div', { class: 'inicio-acoes' },
          resumoSalva ? el('button', { class: 'botao grande secundario', onclick: continuar },
            el('span', {}, '▶ Continuar partida'), el('small', {}, resumoSalva)) : null,
          el('button', { class: 'botao grande principal', disabled: !gsSelecionado || !!gsSelecionado?.erro, onclick: comecar }, '★ Nova partida'),
        ),
      ),
    ),
    el('footer', { class: 'inicio-rodape' },
      el('button', { class: 'botao secundario', onclick: () => irPara('editor', { id: selecionado }) }, '✎ Editor de gameshows'),
      el('span', { class: 'dica' }, 'Atalhos: F = tela cheia · Esc = voltar ao tabuleiro'),
      el('button', { class: 'botao pequeno', onclick: () => { alternarMudo(); renderizar(); } }, estaMudo() ? '🔇 Sons desligados' : '🔊 Sons ligados'),
    ),
  ));
}

async function prepararGameshow() {
  try {
    const { gameshow } = await carregarGameshow(selecionado);
    app.gameshow = gameshow;
    aplicarTema(gameshow);
    return true;
  } catch (erro) {
    avisar(erro.message, 'Erro no gameshow');
    return false;
  }
}

async function comecar() {
  const nomes = jogadores.map((j, i) => ({ nome: j.nome.trim() || `Jogador ${i + 1}`, cor: j.cor }));
  const salva = carregarPartida(selecionado);
  if (salva && !salva.terminada && salva.usados.length > 0) {
    const ok = await confirmar('Já existe uma partida em andamento deste gameshow. Começar uma nova vai apagar o progresso dela.', { titulo: 'Começar do zero?', sim: 'Começar nova', perigo: true });
    if (!ok) return;
  }
  if (!(await prepararGameshow())) return;
  tocarSom('comecar');
  novaPartida(selecionado, nomes);
  irPara('tabuleiro', { entrada: true });
}

async function continuar() {
  if (!(await prepararGameshow())) return;
  if (!continuarPartida(selecionado)) return avisar('Não encontrei a partida salva.');
  tocarSom('comecar');
  irPara('tabuleiro', { entrada: true });
}

registrarTela('inicio', { mostrar });
