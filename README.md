# Global Gameshows

App de gameshow no estilo Jeopardy, sobre **qualquer tema** (o foco é anime, mas serve para tudo).
Tabuleiro de categorias × valores, perguntas de vários tipos (texto, imagem, áudio, vídeo, múltipla escolha),
quadrados especiais, pergunta final com apostas, placar, títulos para quem joga sozinho e um editor completo.

**Para jogar:** https://bladeguyx.github.io/global-gameshows/

---

## Índice
1. [Jogando](#1-jogando)
2. [Rodando no seu PC](#2-rodando-no-seu-pc)
3. [O editor](#3-o-editor)
4. [Criando um gameshow à mão](#4-criando-um-gameshow-à-mão)
5. [Formato do gameshow.json](#5-formato-do-gameshowjson)
6. [Itens da pergunta](#6-itens-da-pergunta)
7. [Quadrados especiais](#7-quadrados-especiais)
8. [Pergunta final](#8-pergunta-final)
9. [Modo solo e títulos](#9-modo-solo-e-títulos)
10. [Tema, cores e sons](#10-tema-cores-e-sons)
11. [Mídias (imagens, áudios, vídeos)](#11-mídias-imagens-áudios-vídeos)
12. [Para quem programa](#12-para-quem-programa)
13. [Problemas comuns](#13-problemas-comuns)

---

## 1. Jogando

1. Na tela inicial, escolha o gameshow e cadastre de **1 a 4 jogadores** (nome e cor).
2. Clique em **★ Nova partida**. (Se já houver uma partida em andamento, aparece **▶ Continuar partida**.)
3. Clique num quadrado → a pergunta abre → **Revelar resposta**.
   Na pergunta, você pode clicar nas alternativas, ligar caixas (clique numa e depois na outra), abrir caixas ocultas
   e usar caixas de pagamento (escolhe quem paga).
4. Marque quem acertou (✔) — e quem errou (✘), se a pergunta tirar pontos — e clique em **Confirmar pontos**.
   Para ninguém pontuar, é só confirmar sem marcar ninguém.
5. Quando todos os quadrados forem usados, aparece a **★ PERGUNTA FINAL ★**. Depois dela, o resultado.

**Placar (rodapé):**
- Clique no nome de um jogador para **ajustar os pontos** à mão.
- **↶ Desfazer** desfaz a última pontuação (e libera o quadrado de novo).
- **🔊** liga/desliga os sons.
- **☰** menu: tela cheia, **★ Liberar pergunta final** (na hora, com confirmação), reiniciar partida, tela inicial.

**Atalhos de teclado:**
| Tecla | O que faz |
|---|---|
| **F** | Tela cheia (liga/desliga) |
| **Esc** | Fecha a pergunta / volta ao tabuleiro / fecha janelas |
| **Espaço** | Toca/pausa o áudio ou vídeo da pergunta |
| **Ctrl+S** | Salvar (no editor) |

> Em tela cheia, o Esc fecha a pergunta (no Chrome/Edge). Para sair da tela cheia use **F** (ou segure Esc por 2 s).

O progresso é **salvo sozinho no navegador** — se fechar sem querer, é só abrir de novo e clicar em *Continuar partida*.

---

## 2. Rodando no seu PC

Precisa do [Node.js](https://nodejs.org) instalado.

```bash
npm install        # só na primeira vez
npm run dev        # abre o app no navegador (http://localhost:5173)
```

Rodando assim, **o editor grava direto nos arquivos** da pasta `gameshows/`.

**Publicar no site:** faça commit e push na branch `main`. O GitHub publica sozinho em ~1 minuto
(o arquivo `.github/workflows/publicar-site.yml` cuida disso).

Outros comandos:
- `npm run build` — gera o site na pasta `dist/` (bom para conferir se não há erros).
- `npm run preview` — abre o site gerado (funciona como o site publicado: sem gravar em arquivos).
- `npm run midia-exemplo` — recria as mídias de exemplo (precisa do ffmpeg para o vídeo).

---

## 3. O editor

Na tela inicial: **✎ Editor de gameshows**.

**Na lista:** + Novo gameshow · Importar (.zip ou .json) · Editar · Renomear · Duplicar · Apagar · Exportar .zip.

**Renomear** muda o nome do gameshow e, quando dá, também o nome da pasta (`gameshows/<nome>`): no `npm run dev`
e nos gameshows salvos só no navegador. No site, um gameshow publicado só muda o nome mostrado (salvo neste navegador).

**Editando um gameshow (abas):**
- **Tabuleiro** — renomeie categorias, mova (◀ ▶), adicione/apague categorias e linhas, mude os valores
  (pode ser número, como `500`, ou texto, como `???` — texto vale **0 pontos**, a não ser que a pergunta tenha pontos próprios).
  Clique num quadrado para abrir o painel da pergunta. Quadrados com algo faltando mostram ⚠.
  **Mover / duplicar perguntas:** arraste um quadrado para outro (se já tiver pergunta lá, as duas trocam de lugar);
  segure **Ctrl** ao soltar para **duplicar**. Ou use os botões **⇄** (mover) e **⧉** (duplicar) do painel da pergunta
  e depois clique no quadrado de destino (Esc cancela).
- **Pergunta final** — editar, testar ou remover.
- **Geral** — nome, descrição, timer padrão e pontos ao errar padrão. A opção **"Errar tira os mesmos pontos que o
  acerto daria"** faz quem erra perder o valor da pergunta (ex.: errar uma de 500 tira 500); perguntas com
  *Pontos ao errar* próprio continuam valendo o delas.
- **Tema e sons** — cores, fontes e fundo (com prévia) e sons personalizados.
- **Títulos (solo)** — títulos do modo solo deste gameshow (veja a seção 9).
- **Mídias** — enviar, ver onde cada arquivo é usado e apagar.
- **JSON** — editar o arquivo direto, para quem preferir.

### O painel da pergunta e o editor visual
Ao clicar num quadrado, abre um **painel lateral** com: pontos, pontos ao errar, timer e quadrado especial
(na final: tema, regra e apostas), uma prévia da pergunta e os botões:
- **✎ Modificar pergunta** (rosa) — abre o **editor visual**, que mostra a pergunta exatamente como no jogo;
- **▶ Testar esta pergunta** — abre como no jogo, em modo teste (não mexe em nenhuma partida).

**No editor visual:**
- **+ Adicionar** — texto, imagem, áudio, vídeo, múltipla escolha, caixa de ligar, caixa oculta, caixa de pagamento, e atalhos
  prontos (nome da categoria, valor, faixa "RESPOSTA", texto de resposta).
- **Arraste** para mover e puxe as **bolinhas** para mudar o tamanho. Segure **Alt** enquanto arrasta para grudar nas guias de alinhamento (linhas rosa).
- **Vários itens de uma vez:** Shift/Ctrl + clique, ou arraste no fundo para desenhar um laço (Ctrl+A = todos).
  Arrastar qualquer um move todos; Delete apaga todos; Ctrl+D duplica. Clicar no fundo tira a seleção.
- **Recortar imagem:** no painel da imagem, **✂ Recortar imagem** abre uma janela para escolher o pedaço que aparece
  (funciona com ou sem efeito). **⛶ Imagem inteira** desfaz o recorte.
- **Escrever direto na tela:** clique num texto já selecionado (ou dê duplo clique) — vale para textos, caixas e alternativas.
- **Formatar só uma parte do texto** (itens de Texto): ao escrever no texto aparece uma barra em cima dele.
  Selecione o pedaço com o mouse e escolha: **A** (cor das letras), **🖍** (marca-texto), fonte, **A−/A+** (tamanho),
  **B** (negrito), **I** (itálico), **U** (sublinhado) ou **⌫** (tira a formatação do pedaço). Se o texto mudar depois,
  a formatação continua nas mesmas palavras. No painel, **⌫ Tirar formatação das partes** limpa tudo.
  Ctrl+Enter ou clicar fora termina.
- **Áudios e vídeos tocam** direto no editor, pelos botões do player.
- O **painel da direita** mostra tudo do item selecionado: texto, estilo, tamanho da letra, cores, fonte,
  alinhamento, posição/tamanho exatos, *quando aparece*, e os campos próprios de cada item.
- **❓ Pergunta / ✅ Resposta** no topo alterna a vista: como a pergunta aparece ao abrir, e como fica depois de revelar.
  Itens adicionados na vista *Pergunta* aparecem **só na pergunta** (somem ao revelar) e os adicionados na vista
  *Resposta* aparecem **só na resposta** — dá para mudar em *Quando aparece*. (Nome da categoria e valor continuam na tela.)
- Teclado: **setas** movem (Shift = mais rápido), **Delete** apaga, **Ctrl+D** duplica, **Ctrl+Z / Ctrl+Y** desfaz/refaz, **Esc** solta a seleção.
- Tudo que já vem pronto (nome da categoria, valor, "RESPOSTA"...) também é um item: dá para mover, mudar, apagar.

### Onde o editor salva?
| Rodando… | Onde fica salvo |
|---|---|
| `npm run dev` (no PC) | Direto em `gameshows/<nome>/gameshow.json` e `media/` (guarda um `gameshow.backup.json` do anterior) |
| No site publicado | **Só neste navegador** (inclusive as mídias). Já dá para jogar! |

Para **publicar** algo feito no site: **Exportar .zip** → depois, no PC, rode `npm run dev`, abra o editor,
**Importar** o .zip escolhendo **Na pasta do projeto**, e faça commit + push. (Ou descompacte o .zip dentro de `gameshows/`.)

> ⚠ O que fica salvo no navegador some se você limpar os dados do navegador. Exporte de vez em quando como backup.

**Apagar:**
- gameshow criado no navegador → apagado de vez;
- com `npm run dev` → a pasta vai para `gameshows/_lixeira/` (dá para recuperar);
- gameshow publicado, no site → fica **escondido** neste navegador (dá para mostrar de novo no fim da lista).

---

## 4. Criando um gameshow à mão

1. Copie a pasta `gameshows/_modelo` e dê outro nome, ex.: `gameshows/filmes-2025`
   (use só letras minúsculas, números e `-`; esse nome é o "id" do gameshow).
2. Edite `gameshows/filmes-2025/gameshow.json` (veja o formato abaixo).
3. Coloque imagens/áudios/vídeos em `gameshows/filmes-2025/media/`.
4. Rode `npm run dev` (ou faça push) — o gameshow aparece na tela inicial.

Pastas que começam com `_` (como `_modelo` e `_lixeira`) não aparecem no jogo.

```
gameshows/
  filmes-2025/
    gameshow.json      ← perguntas, respostas, pontos, tema...
    media/
      poster.jpg
      trilha.mp3
```

---

## 5. Formato do gameshow.json

> O jeito mais fácil é usar o editor visual. Esta seção é para quem quiser escrever o JSON à mão.

Exemplo mínimo:

```json
{
  "titulo": "Gameshow de Filmes",
  "descricao": "Aparece na tela inicial",
  "valores": [100, 300, 500, 700, "???"],
  "categorias": [
    {
      "nome": "Clássicos",
      "perguntas": [
        {
          "itens": [
            { "tipo": "texto", "visual": "etiqueta", "texto": "{categoria}", "x": 2, "y": 3, "l": 46, "a": 9, "tamanho": 4.4, "alinhamento": "esquerda" },
            { "tipo": "texto", "visual": "valor", "texto": "{valor}", "x": 70, "y": 1.5, "l": 28, "a": 12, "tamanho": 8, "alinhamento": "direita" },
            { "tipo": "texto", "visual": "pergunta", "texto": "Pergunta de 100?", "x": 5, "y": 26, "l": 90, "a": 30, "tamanho": 6.4 },
            { "tipo": "texto", "visual": "rotulo-resposta", "texto": "RESPOSTA", "fase": "resposta", "x": 40, "y": 62, "l": 20, "a": 6, "tamanho": 3.2 },
            { "tipo": "texto", "visual": "resposta", "texto": "A resposta", "fase": "resposta", "x": 5, "y": 69, "l": 90, "a": 20, "tamanho": 6 }
          ]
        }
      ]
    }
  ],
  "final": { "regra": "aposta", "categoria": "Final", "itens": [ "..." ] }
}
```

### Campos gerais
| Campo | O que é |
|---|---|
| `titulo` | Nome do gameshow |
| `descricao` | Texto curto na tela inicial (opcional) |
| `valores` | Valor de cada linha, de cima para baixo. Número (`500`) ou texto (`"???"`, vale 0 pontos). O nº de linhas e de categorias é livre |
| `categorias` | Lista de colunas: `{ "nome": "...", "perguntas": [ ... ] }` — a 1ª pergunta é a da 1ª linha, etc. Use `null` para deixar um quadrado vazio |
| `configuracoes.timerPadrao` | Timer (s) de todas as perguntas que não definirem o seu. `0` = sem timer |
| `configuracoes.pontosErroPadrao` | Pontos ao errar, para todas as perguntas. `0` = errar não tira nada |
| `configuracoes.errarTiraPontos` | `true` = errar tira o mesmo que o acerto daria (no lugar de `pontosErroPadrao`). O `pontosErro` da pergunta ainda vale |
| `final` | A pergunta final (seção 8) |
| `tema` / `sons` | Visual e sons do gameshow (seção 10) |
| `titulosSolo` / `pontuacaoMaxima` | Títulos do modo solo (seção 9) |

### Campos de uma pergunta
| Campo | O que é |
|---|---|
| `itens` | Tudo o que aparece na tela (seção 6) |
| `pontos` | Pontos ao acertar (padrão: o valor da linha; se a linha for texto, 0) |
| `pontosErro` | Pontos ao errar. **Use negativo para tirar**: `-300`. Padrão `0` (o botão ✘ nem aparece) |
| `timer` | Segundos de timer desta pergunta (`0` = sem) |
| `especial` | Quadrado especial (seção 7) |
| `grupos` | Grupos das caixas de ligar: `[{ "id": "g1", "nome": "Personagens", "cor": "#2ec4ff" }]` |

> Perguntas no formato antigo (com `"tipo": "imagem"`, `"pergunta"`, `"resposta"`...) continuam funcionando:
> são convertidas para itens automaticamente (e gravadas no formato novo quando você salva no editor).

---

## 6. Itens da pergunta

A pergunta é um **palco 16:9** (igual à tela do jogo). Cada item tem:

| Campo | O que é |
|---|---|
| `tipo` | `texto`, `imagem`, `audio`, `video`, `multipla`, `ligar`, `oculta` ou `pagar` |
| `x`, `y`, `l`, `a` | Posição (canto de cima à esquerda) e tamanho (largura, altura), em **% do palco** |
| `fase` | `"pergunta"` (padrão: aparece ao abrir e continua na resposta) ou `"resposta"` (só aparece ao revelar) |
| `esconderAoRevelar` | `true` = item da pergunta que some quando revela |
| `invisivel` | `true` = começa escondido e só aparece quando uma caixa de pagamento mandar (ação `mostrar`) |
| `tamanho` | Tamanho da letra, em % da altura do palco (ex.: `5`) |

Itens que vêm depois na lista ficam **por cima**. Textos aceitam `{categoria}` e `{valor}`.

### `texto`
```json
{ "tipo": "texto", "texto": "Qual o nome do primeiro e último episódio de Jojo?", "visual": "pergunta", "tamanho": 6, "x": 5, "y": 26, "l": 90, "a": 30 }
```
- `visual`: `livre`, `pergunta`, `resposta`, `etiqueta` (faixa rosa), `valor` (número grande), `rotulo-resposta` (faixa amarela), `caixa` (painel).
- Opcionais: `cor`, `fundo`, `alinhamento` (`esquerda`/`centro`/`direita`), `vertical` (`topo`/`meio`/`base`),
  `fonte` (`titulo`/`numero`/`texto`), `negrito`.
- `estilos` (criado pelo editor): partes do texto com formatação própria, contadas em letras (a 1ª letra é 0; `ate` não entra):
  `[{ "de": 9, "ate": 14, "cor": "#ff0000", "fundo": "#000000", "fonte": "titulo", "escala": 1.5, "negrito": true, "italico": true, "sublinhado": true }]`.

### `imagem`
```json
{ "tipo": "imagem", "midia": "media/personagem.png", "efeito": "pixelado", "duracaoEfeito": 20, "x": 25, "y": 27, "l": 50, "a": 40 }
```
- `efeito`: `nenhum`, `borrado`, `pixelado` ou `zoom` (vai ficando nítida; ao revelar a resposta fica nítida na hora).
- A imagem com efeito **começa parada**. O apresentador tem dois botões discretos: **▶ Começar** (depois vira
  Pausar/Continuar) e **＋ Revelar mais** (revela um pedaço de cada vez).
- `duracaoEfeito` (s até ficar nítida depois de *Começar*; `0` = sem *Começar*, só *Revelar mais*).
- `borraoInicial` (borrado: quão borrada começa, padrão `4`) · `pixelsIniciais` (pixelado: quantos quadradinhos no lado
  maior no começo, padrão `10` — menor = mais pixelada). No editor, a vista *Pergunta* mostra como a imagem começa.
- `zoomInicial` e `zoomFoco` (ex.: `"50% 80%"`). No editor, o **retângulo tracejado** em cima da imagem mostra o pedaço
  que aparece no começo: **arraste-o** para escolher.
- `recorte`: `{ "x": 10, "y": 10, "l": 30, "a": 30 }` (em % da imagem) → mostra só esse pedaço.
- `semBotoes: true` tira os botões *Começar* e *Revelar mais* (a imagem fica como começa até revelar a resposta).
  Para revelar **só pagando**, use uma caixa de pagamento com a ação `revelarMais` (veja `pagar`).
- `ajuste`: `conter` (imagem inteira) ou `preencher` (corta para encher a caixa). `moldura: true` põe a borda branca (sem isso, a imagem fica sem moldura).

### `audio` e `video`
```json
{ "tipo": "audio", "midia": "media/opening.mp3", "inicio": 30, "fim": 45, "x": 20, "y": 30, "l": 60, "a": 32 }
{ "tipo": "video", "midia": "media/clipe.mp4", "autoplay": true, "x": 20, "y": 27, "l": 60, "a": 42 }
```
- `inicio` / `fim` (s), `autoplay` (toca sozinho ao aparecer). Barra de espaço toca/pausa. Áudio: `equalizador: false` tira as barrinhas.

### `multipla` (múltipla escolha)
```json
{ "tipo": "multipla", "alternativas": ["Gogeta", "Vegito", "Gotenks", "Kefla"], "correta": "B", "colunas": 2, "tamanho": 3.4, "x": 6, "y": 32, "l": 88, "a": 30 }
```
- `correta`: letra (`"B"`), número (`2`), texto (`"Vegito"`) ou várias: `["A", "C"]`.
- No jogo, clique na alternativa que o jogador falou; ao revelar, as corretas ficam verdes e a escolhida errada, vermelha.

### `ligar` (caixas de ligar)
```json
"grupos": [{ "id": "gp", "nome": "Personagens", "cor": "#2ec4ff" }, { "id": "ga", "nome": "Animes", "cor": "#ff5fd2" }],
"itens": [
  { "id": "goku", "tipo": "ligar", "texto": "Goku", "grupo": "gp", "ligaCom": ["db"], "x": 10, "y": 30, "l": 24, "a": 12 },
  { "id": "db", "tipo": "ligar", "texto": "Dragon Ball", "grupo": "ga", "ligaCom": ["goku"], "x": 66, "y": 30, "l": 24, "a": 12 }
]
```
- Cada caixa pode ter `texto` e/ou `midia` (imagem). `ligaCom` = ids das caixas certas para ligar com ela.
- Caixas do mesmo `grupo` têm a mesma cor e **não podem** ser ligadas entre si. Pode haver **quantos grupos quiser**
  (no editor: "+ Grupo" ou "+ Novo grupo…" na caixa).
- No jogo: clique numa caixa e depois na outra para ligar (clicar no mesmo par de novo desfaz).
  Ao revelar: ligações certas ficam verdes, erradas vermelhas e as que faltaram aparecem tracejadas.

### `oculta` (caixa oculta)
```json
{ "tipo": "oculta", "texto": "Tem cabelo loiro", "capa": "DICA 1", "revelarComResposta": false, "x": 8, "y": 30, "l": 26, "a": 22 }
```
- O conteúdo (`texto` e/ou `midia`) fica escondido até o apresentador **clicar** (vira como uma carta).
- `capa`: o que aparece antes (padrão `?`), `corCapa`, `revelarComResposta: true` vira sozinha ao revelar a resposta.

### `pagar` (caixa de pagamento)
```json
{ "id": "dica1", "tipo": "pagar", "texto": "Comprar dica", "valor": 200,
  "acoes": [ { "tipo": "revelar", "alvo": "o1" }, { "tipo": "apagar", "alvo": "aviso" }, { "tipo": "mostrar", "alvo": "foto" } ],
  "x": 8, "y": 56, "l": 26, "a": 13 }
```
- No jogo, ao clicar, abre uma janela para escolher **quem paga**; o `valor` é descontado do placar dele
  (dá para desfazer pelo botão ↶ Desfazer do placar).
- `acoes` (executadas depois de pagar, em ordem):
  - `revelar` — abre uma caixa oculta (`alvo` = id dela);
  - `apagar` — faz qualquer item sumir;
  - `mostrar` — faz aparecer um item que está com `"invisivel": true`;
  - `revelarMais` — revela um pouco mais de uma imagem com efeito (`alvo` = id da imagem). Essa imagem fica **sem**
    os botões *Começar* e *Revelar mais*: só revela pagando (o editor já marca `repetir: true` para pagar várias vezes).
    `quanto` = % revelado por compra (padrão `20`; `100` revela tudo de uma vez). Ex.: `{ "tipo": "revelarMais", "alvo": "foto", "quanto": 25 }`.
- `repetir: true` permite pagar mais de uma vez (senão a caixa fica "paga").
- `premio: true` → **caixa de prêmio** (no editor: a caixinha "🏆 Caixa de prêmio"). Em vez de cobrar, ao clicar o
  apresentador escolhe quem **ganha** `valor` pontos (dá para desfazer pelo placar). As `acoes` e o `repetir` funcionam igual.

### `digitar` (caixa de digitação)
```json
{ "id": "senha1", "tipo": "digitar", "dica": "Escreva o nome...", "modoSenha": true, "senha": "Pokémon Azul",
  "acoes": [ { "tipo": "mostrar", "alvo": "foto" }, { "tipo": "pontos", "quanto": 300 } ],
  "x": 25, "y": 70, "l": 50, "a": 12 }
```
- Um campo onde o jogador **escreve** no meio do jogo. `dica` = texto apagado na caixa vazia; `tamanho` = letra.
- `modoSenha: true` mostra o botão **Confirmar** (`textoBotao` muda o texto; Enter também confirma).
  Com a `senha` certa, executa as `acoes` (as mesmas da caixa de pagamento) e mais:
  - `pontos` — dá `quanto` pontos a um jogador **escolhido na hora** (dá para desfazer pelo placar).
- `senha` vazia (ou sem `senha`) = qualquer coisa escrita vale: apertar Confirmar já ativa as ações.
- Por padrão maiúsculas e acentos **não** importam ("pokemon azul" vale). `diferenciarMaiusculas: true` e
  `diferenciarAcentos: true` passam a exigir exatamente igual. Espaços sobrando são ignorados.
- `repetir: true` = reutilizável (depois de acertar, o campo limpa e pode acertar de novo); senão a caixa trava.

---

## 7. Quadrados especiais

Qualquer pergunta pode ser especial. No tabuleiro ela parece normal (é surpresa!); ao abrir, toca uma animação.

```json
"especial": { "tipo": "dobro" }
"especial": { "tipo": "dobro", "multiplicador": 3, "titulo": "PONTOS TRIPLICADOS!" }
"especial": { "tipo": "aposta", "apostaMaxima": 2000 }
"especial": { "tipo": "personalizado", "titulo": "TODOS RESPONDEM!", "subtitulo": "Cada um dá sua opinião" }
```

| Tipo | O que faz |
|---|---|
| `dobro` | Multiplica os pontos (padrão ×2; `multiplicador` muda) |
| `aposta` | Um jogador aposta antes de ver a pergunta. Acertou ganha a aposta; errou perde. Teto: o placar dele ou o maior valor do tabuleiro (o que for maior), ou `apostaMaxima`. Também aceita `apostaMinima` |
| `personalizado` | Só mostra a sua mensagem; a pontuação continua normal |

Todos aceitam `titulo` (texto grande), `subtitulo` e `cor` (cor da animação, ex.: `"#2ec4ff"`).

---

## 8. Pergunta final

```json
"final": {
  "regra": "aposta",
  "categoria": "Animes longos",
  "itens": [ "..." ]
}
```
- O conteúdo é feito com **itens**, igual às outras perguntas (no editor: aba *Pergunta final* → *Editar* → *Modificar pergunta*).
- `categoria`: o tema, mostrado antes da pergunta e em `{categoria}`.
- `regra: "aposta"`: cada jogador aposta (os valores ficam escondidos até você clicar em *Mostrar apostas*).
  Teto: o placar do jogador ou o maior valor do tabuleiro (o que for maior). Aceita `apostaMinima` / `apostaMaxima`.
- `regra: "pontos_fixos"`: vale `pontos` (e `pontosErro`, se quiser).
- É liberada quando todos os quadrados forem usados, ou antes pelo menu **☰ → Liberar pergunta final**.

---

## 9. Modo solo e títulos

Quando **só uma pessoa joga**, no fim ela recebe um **título** conforme a porcentagem que fez do máximo possível:

| Título | Faixa | Efeito |
|---|---|---|
| Escória | 0–15% | apagado (texto simples, cor desbotada) |
| NPC | 16–40% | simples |
| Guerreiro | 41–60% | metálico com brilho |
| Monarca | 61–75% | dourado, coroa, raios e estrelas |
| Deus | 76–90% | divino: clarão, halo, luz e partículas |
| Imperador Absoluto | 91% ou mais | supremo: apagão, relâmpagos, impacto, tremor, chamas e brasas |

**Máximo possível:** calculado sozinho (soma de todas as perguntas, contando os multiplicadores de "dobro";
apostas não entram). Para definir à mão: `"pontuacaoMaxima": 12000`.

**Títulos personalizados** (só para aquele gameshow) — pelo editor (aba *Títulos*) ou no JSON:
```json
"titulosSolo": [
  { "nome": "Escória", "minimo": 0, "cor": "#8a5a2b", "efeito": "apagado" },
  { "nome": "Lenda", "minimo": 95, "cor": "#00e5ff", "efeito": "supremo" }
]
```
- `minimo`: porcentagem a partir da qual o título é dado.
- `efeito`: `apagado`, `simples`, `metalico`, `dourado`, `divino` ou `supremo` (todos usam a `cor` escolhida).

---

## 10. Tema, cores e sons

**Para todos os gameshows:** edite `styles/tema.css` — todas as cores, fontes, tamanhos e velocidades estão lá, com comentários.

**Para um gameshow só:** campo `tema` (ou aba *Tema e sons* do editor):
```json
"tema": {
  "corPrimaria": "#ff2e63",
  "corSecundaria": "#ffd23f",
  "corFundo": "#0b0820",
  "corFundo2": "#2a1260",
  "corQuadrado": "#3b1fa3",
  "fundo": "media/fundo.jpg",
  "fonteTitulo": "Bangers"
}
```
Cores aceitas: `corPrimaria`, `corSecundaria`, `corTerciaria`, `corFundo`, `corFundo2`, `corTexto`, `corQuadrado`,
`corQuadradoClaro`, `corQuadradoUsado`, `corValor`, `corCategoria`, `corTextoCategoria`.
Fontes: `fonteTitulo`, `fonteNumero`, `fonteTexto` — já embutidas: `Bangers`, `Anton`, `Outfit Variable`.

**Sons:** são gerados pelo próprio app. Para trocar algum por um arquivo seu, ou desligar:
```json
"sons": { "acerto": "media/acerto.mp3", "clique": false }
```
Nomes: `clique`, `abrir`, `revelar`, `acerto`, `erro`, `ninguem`, `desfazer`, `especial`, `vitoria`, `tick`,
`tempo_esgotado`, `comecar`, `tambor`, `titulo_apagado`, `titulo_simples`, `titulo_metalico`, `titulo_dourado`,
`titulo_divino`, `titulo_supremo`.

---

## 11. Mídias (imagens, áudios, vídeos)

- Ficam em `gameshows/<id>/media/` e são citadas no JSON como `"media/arquivo.ext"`.
- Prefira nomes sem espaços nem acentos (o editor já ajusta isso sozinho).
- Formatos: imagens `png jpg webp gif svg`; áudio `mp3 wav ogg m4a`; vídeo `mp4 webm`.
- Vídeos e áudios grandes deixam o site lento: corte só o trecho necessário (ou use `inicio`/`fim`).

---

## 12. Para quem programa

HTML + CSS + JavaScript puro (sem frameworks). O Vite só serve os arquivos e gera o site.

```
index.html                    página única
servidor/api-gameshows.js     plugin do Vite: gameshows/index.json + API de escrita (só no npm run dev)
src/main.js                   entrada: importa estilos e telas
src/app.js                    navegação entre telas (irPara) e o helper el() para criar HTML
src/estado.js                 partida: jogadores, pontos, quadrados usados, desfazer
src/armazenamento.js          salva a partida no localStorage
src/armazem-gameshows.js      lê/grava gameshows (pasta ou navegador/IndexedDB)
src/carregador.js             lê o JSON e preenche os padrões
src/telas/                    inicio, tabuleiro, pergunta, final, resultado
src/cena/                     a pergunta como "cena": index.js (monta o palco e as ligações), migrar.js
                              (formato e conversão do formato antigo) e itens/ (um arquivo por tipo de item)
src/especiais/                um arquivo por quadrado especial + registro (index.js)
src/componentes/              placar, modal, timer, ajuste de pontos, título solo
src/editor/                   o editor (editor-cena.js = editor visual da pergunta)
src/titulos.js                regras dos títulos do modo solo
src/sons.js                   efeitos sonoros (Web Audio)
styles/tema.css               TODAS as variáveis de visual
```

**Novo tipo de item:** crie `src/cena/itens/meu_item.js` exportando `{ nome, rotulo, icone, criar(), campos, renderizar(caixa, item, ctx) }`
(veja o comentário em `src/cena/index.js`) e adicione-o na lista `ITENS`. Ele aparece sozinho no menu *+ Adicionar*
e os `campos` no painel do editor visual.

**Novo quadrado especial:** crie `src/especiais/meu_especial.js` com `{ nome, rotulo, tituloPadrao, campos, preparar() }`
e adicione em `src/especiais/index.js`.

**Novo atalho:** `registrarAtalho('tecla', funcao)` (veja `src/atalhos.js`).

---

## 13. Problemas comuns

| Problema | Solução |
|---|---|
| Mudei o gameshow e o site não mudou | Espere ~1 min após o push e recarregue com **Ctrl+F5** |
| "JSON inválido" | Falta/sobra vírgula ou aspas. Use a aba *JSON* do editor ou um validador de JSON |
| Imagem/áudio não aparece | Confira o nome do arquivo em `media/` e no JSON (maiúsculas contam!) |
| Esc sai da tela cheia | Use Chrome ou Edge; no Firefox o Esc sempre sai da tela cheia |
| Editei categorias e a partida salva ficou estranha | Use ☰ → *Reiniciar partida* |
| Sumiu o que fiz no site | Fica só no navegador onde foi feito; exporte .zip como backup |
