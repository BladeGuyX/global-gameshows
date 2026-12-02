# CLAUDE.md — regras do projeto Global Gameshows

App web de gameshows estilo Jeopardy sobre QUALQUER tema (anime é o foco principal, mas não o único). HTML + CSS + JS puro (ES modules), Vite só como servidor local.
O usuário não é programador: mantenha o código simples, legível e comentado em português.
O README.md (em português, para o usuário) documenta o formato completo do JSON — atualize-o junto com o código.

## Regras principais
- **Conteúdo NUNCA no código.** Perguntas, categorias, pontos, temas e mídias ficam em
  `gameshows/<id>/gameshow.json` e `gameshows/<id>/media/`. O código só lê esses arquivos.
- Sem frameworks (nada de React/Vue). Sem dependências novas sem necessidade clara.
- Todas as cores, fontes, tamanhos e durações ficam em variáveis CSS em `styles/tema.css`.
- Tipos de ITEM ou quadrados especiais NOVOS: perguntar ao usuário antes de criar.
- Ao terminar CADA mudança: commit + `git push` (publica o site) de TUDO que está no PC, incluindo todas as pastas
  de `gameshows/` do usuário (novas, apagadas, editadas) — pedido do usuário. `_lixeira/` e backups já são ignorados.

## Estrutura
- `servidor/api-gameshows.js` — plugin do Vite: gera `gameshows/index.json` (com lista de mídias) e, só no
  `npm run dev`, a API de escrita usada pelo editor (salvar JSON, criar gameshow, enviar/apagar mídia).
- `src/armazem-gameshows.js` — junta as duas origens: "pasta" (arquivos) e "navegador" (IndexedDB, em
  `src/banco-navegador.js`). A versão do navegador tem prioridade. Use SEMPRE esse módulo para ler/gravar.
- `src/zip.js` — criar/ler .zip (exportar/importar gameshow com mídias).
- `src/editor/` — editor: `editor.js` (lista + abas), `editor-tabuleiro.js`, `editor-pergunta.js` (gaveta +
  testar pergunta), `editor-tema.js`, `editor-midia.js`, `campos.js` (formulários a partir de descrições).
  Itens e especiais declaram seus campos do editor em `campos: [...]` no próprio arquivo.
  `editor-cena.js` = editor visual ("Modificar pergunta"): arrastar/redimensionar, menu Adicionar,
  vista Pergunta/Resposta, desfazer. A gaveta (`editor-pergunta.js`) só tem pontos/timer/especial/regras.
- `gameshows/_modelo/` — modelo para criar gameshow à mão (pastas com "_" não aparecem na lista).
- `src/app.js` — contexto global, navegação (`irPara`), helper `el()` para criar HTML.
- `src/estado.js` — partida (jogadores, pontos, usados, histórico/desfazer). Salva em localStorage via `src/armazenamento.js`.
- `src/carregador.js` — lê e normaliza o JSON (preenche pontos padrão, URLs de mídia).
- `src/telas/*.js` — telas (inicio, tabuleiro, pergunta [overlay], final, resultado). Cada uma se registra com `registrarTela`.
- `src/cena/` — a pergunta é uma CENA de itens num palco 16:9 (NÃO existem mais "tipos de pergunta"):
  `index.js` (registro ITENS, `montarCena`, linhas das caixas de ligar), `migrar.js` (formato, presets,
  conversão do formato antigo com "tipo" → itens; sem DOM, roda no Node), `itens/*.js` (texto, imagem,
  audio, video, multipla, ligar, oculta, pagar, digitar). A mesma `montarCena` é usada no jogo, no teste e no editor.
  Caixa de pagamento: `opcoes.aoPagar(item)` (telas/pergunta.js abre "quem paga" e registra no histórico com
  tipo 'pagamento') e `ctx.executarAcao({tipo: revelar|apagar|mostrar|revelarMais, alvo})` em montarCena.
  `revelarMais` aponta para uma imagem com efeito: ela perde os botões e só revela pagando (`quanto` = % por compra, padrão 20).
- Caixa de prêmio = item `pagar` com `premio: true`: usa `opcoes.aoDarPontos(valor, item)` em vez de `aoPagar`
  (histórico tipo 'premio').
- Caixa de digitação (`digitar`): `modoSenha` + `senha` (vazia = qualquer texto) + `acoes` iguais às do pagamento
  e mais `{tipo:'pontos', quanto}` → `opcoes.aoDarPontos(quanto, item)` (telas/pergunta.js, histórico tipo 'senha').
  `ACAO_PONTOS` em pagar.js; o painel de ações do editor (`painelAcoes`) serve aos dois itens.
- Imagem com efeito começa PARADA (botões "▶ Começar" → Pausar/Continuar e "＋ Revelar mais"); `semBotoes` tira os
  botões; `borraoInicial` (borrado) e `pixelsIniciais` (pixelado) controlam o começo. No editor o zoom é escolhido arrastando o retângulo
  tracejado (sem mira), via `opcoes.aoAlterarItem`.
- Editor visual: item novo na vista Pergunta → `esconderAoRevelar: true` ("só na pergunta"); na vista Resposta →
  `fase: 'resposta'`. Exceção: presets de categoria e valor.
- Tabuleiro do editor: arrastar quadrado = mover (troca), Ctrl = duplicar; botões ⇄/⧉ na gaveta.
- Renomear gameshow: `armazem.renomear` + rota `POST /api/gameshows/:id/renomear` (muda a pasta).
- `src/componentes/*.js` — placar, modal, ajuste de pontos, timer, `titulo-solo.js` (revelação do título).
- `src/titulos.js` — títulos do modo solo: padrões, cálculo do máximo de pontos e escolha do título.
- `src/especiais/*.js` — quadrados especiais (dobro, aposta, personalizado), registrados em `src/especiais/index.js`;
  `anuncio.js` é a animação em tela cheia (também usada na pergunta final).
- `ferramentas/gerar-midia-exemplo.js` — gera as mídias placeholder do exemplo (`npm run midia-exemplo`).
- `src/atalhos.js` — atalhos de teclado (`registrarAtalho`).

## Convenções
- Item: `{ id, tipo, fase: 'pergunta'|'resposta', esconderAoRevelar?, x, y, l, a (em % do palco), ... }`.
  Tamanhos de letra em % da altura do palco (`tamanho`, CSS usa `cqh`). Ordem na lista = camada.
  Textos aceitam `{categoria}` e `{valor}`. Categoria/valor/"RESPOSTA" são itens comuns (PRESETS em migrar.js).
- Caixas de ligar: `grupos` na pergunta (quantos quiser); `grupo` e `ligaCom` (ids, simétrico) em cada caixa.
  Linhas vão de borda a borda (pontoNaBorda em cena/index.js).
- Editor visual: seleção múltipla (`selecionado` + `extras`; Shift/Ctrl+clique, laço no fundo, Ctrl+A); clicar fora
  tira a seleção. Imagem: `recorte {x,y,l,a}` em % (recortada num canvas em imagem.js; janela `abrirRecorte`).
- Editor visual: arrastar é LIVRE por padrão; segurar Alt gruda nas guias (pedido do usuário). Clique num item
  já selecionado entra na edição de texto na tela. Players de áudio/vídeo funcionam no editor.
- Formatação de partes do texto (só item `texto`): `estilos: [{de, ate, cor, fundo, fonte, escala, negrito, italico,
  sublinhado}]` sobre o `texto` cru. `aplicarEstilo`/`ajustarEstilos`/`montarTrechos` em cena/itens/texto.js;
  sempre que o texto mudar, passe por `ajustarEstilos` (barra flutuante `criarBarraTexto` em editor-cena.js).
- Durante o jogo nada de seleção de texto ao segurar o clique (user-select: none no body).
- Valores do tabuleiro podem ser texto ("???") → pontos 0 se a pergunta não tiver `pontos`.
  Use `numeroDoValor`/`valorEhTexto` (migrar.js) e `rotuloDoValor` (carregador.js).
- Nomes de arquivos, funções e campos do JSON em português, sem acento.
- Chave de quadrado: `"<indiceCategoria>-<indiceLinha>"`; a final usa `"final"`.
- `pontosErro` é o delta aplicado ao errar (negativo para tirar pontos; padrão 0). Com
  `configuracoes.errarTiraPontos`, o padrão vira `-pontos` (o `pontosErro` da própria pergunta ainda vale).
- `abrirPergunta(pergunta, opcoes)` aceita `regrasPontuacao: [{jogadorId, acerto, erro}]` para regras
  especiais (aposta, final) — use isso em vez de criar outro painel de pontuação.
- Apostas (especial e final): teto = maior entre o placar do jogador e o maior valor do tabuleiro,
  a menos que o JSON defina `apostaMaxima`.
- Múltipla escolha: `correta` aceita letra ("B"), número (2 = segunda), o texto da alternativa ou uma
  lista para várias corretas (`["A", "C"]`). Use `indicesCorretas()` de `src/cena/itens/multipla.js`.
- Modo solo (1 jogador): título por porcentagem ARREDONDADA do máximo; `minimo` de cada título é inclusivo.
  Máximo automático = soma das perguntas com multiplicador de "dobro"; apostas não entram;
  `pontuacaoMaxima` no JSON sobrescreve. Títulos personalizados ficam em `titulosSolo` (só naquele gameshow).
- Efeitos de título (`apagado`, `simples`, `metalico`, `dourado`, `divino`, `supremo`) usam `--cor-titulo`
  (styles/titulos.css), então qualquer cor funciona com qualquer efeito.
- Apagar gameshow: só do navegador → apaga; `npm run dev` → move para `gameshows/_lixeira/` (fora do git e do
  site); site + publicado → só esconde (lista em localStorage `gameshow:ocultos`).
- Rodar: `npm run dev`. Checagem rápida de sintaxe: `npm run build`.

## Publicação (site)
- Site: https://bladeguyx.github.io/global-gameshows/ (repo público BladeGuyX/global-gameshows).
- Todo `git push` na `main` publica via `.github/workflows/publicar-site.yml`.
- O app é 100% estático: lê `gameshows/index.json` e `gameshows/<id>/gameshow.json` com caminhos
  RELATIVOS (sem `/` no começo) por causa do subcaminho do GitHub Pages. Nunca use caminhos absolutos.
- `gameshows/index.json` não existe no repositório: é gerado pelo plugin (dev: na hora; build: arquivo).
- A API `/api/*` só existe no `npm run dev`. No site, o editor salva no navegador + exportar (decisão do usuário).
- Esc em tela cheia depende da Keyboard Lock API (`src/atalhos.js`); para sair da tela cheia: F.

## Regras de pontuação (decididas pelo usuário)
- Não existe botão "Ninguém": confirmar sem marcar ninguém = ninguém pontua (quadrado fica usado).
- O botão ✘ só aparece se a pergunta tem `pontosErro` diferente de 0.
- Nada de confete na tela de resultado (o usuário não gostou).
- Controles do apresentador (revelar, pontuar) devem ser pequenos e discretos; a pergunta cobre o tabuleiro todo.

## Cuidados
- Pastas em `gameshows/` são do usuário: não apagar sem perguntar. Publicar as mudanças dele faz parte de
  terminar uma mudança (veja Regras principais); se algo parecer contraditório (ex.: ele diz que apagou e a
  pasta ainda existe), publique o que está no PC.
