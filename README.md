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
6. [Tipos de pergunta](#6-tipos-de-pergunta)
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

**Na lista:** + Novo gameshow · Importar (.zip ou .json) · Editar · Duplicar · Apagar · Exportar .zip.

**Editando um gameshow (abas):**
- **Tabuleiro** — renomeie categorias, mova (◀ ▶), adicione/apague categorias e linhas, mude os valores.
  Clique num quadrado para editar a pergunta. Quadrados com algo faltando mostram ⚠.
- **Pergunta final** — editar, testar ou remover.
- **Geral** — nome, descrição, timer padrão e pontos ao errar padrão.
- **Tema e sons** — cores, fontes e fundo (com prévia) e sons personalizados.
- **Títulos (solo)** — títulos do modo solo deste gameshow (veja a seção 9).
- **Mídias** — enviar, ver onde cada arquivo é usado e apagar.
- **JSON** — editar o arquivo direto, para quem preferir.

Em cada pergunta há o botão **▶ Testar esta pergunta**: abre como no jogo, sem mexer em nenhuma partida.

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

Exemplo mínimo:

```json
{
  "titulo": "Gameshow de Filmes",
  "descricao": "Aparece na tela inicial",
  "valores": [100, 300, 500, 700, 1000],
  "categorias": [
    {
      "nome": "Clássicos",
      "perguntas": [
        { "tipo": "texto", "pergunta": "Pergunta de 100?", "resposta": "Resposta" },
        { "tipo": "texto", "pergunta": "Pergunta de 300?", "resposta": "Resposta" }
      ]
    }
  ],
  "final": { "tipo": "texto", "regra": "aposta", "categoria": "Final", "pergunta": "...", "resposta": "..." }
}
```

### Campos gerais
| Campo | O que é |
|---|---|
| `titulo` | Nome do gameshow |
| `descricao` | Texto curto na tela inicial (opcional) |
| `valores` | Pontos de cada linha, de cima para baixo. O nº de linhas e de categorias é livre |
| `categorias` | Lista de colunas: `{ "nome": "...", "perguntas": [ ... ] }` — a 1ª pergunta é a da 1ª linha, etc. Use `null` para deixar um quadrado vazio |
| `configuracoes.timerPadrao` | Timer (s) de todas as perguntas que não definirem o seu. `0` = sem timer |
| `configuracoes.pontosErroPadrao` | Pontos ao errar, para todas as perguntas. `0` = errar não tira nada |
| `final` | A pergunta final (seção 8) |
| `tema` / `sons` | Visual e sons do gameshow (seção 10) |
| `titulosSolo` / `pontuacaoMaxima` | Títulos do modo solo (seção 9) |

### Campos de qualquer pergunta
| Campo | O que é |
|---|---|
| `tipo` | `texto`, `imagem`, `audio`, `video` ou `multipla_escolha` (padrão: `texto`) |
| `pergunta` | O texto da pergunta |
| `resposta` | O texto da resposta |
| `respostaMidia` | Imagem/áudio/vídeo mostrado junto com a resposta, ex.: `"media/personagem.png"` |
| `pontos` | Pontos ao acertar (padrão: o valor da linha) |
| `pontosErro` | Pontos ao errar. **Use negativo para tirar**: `-300`. Padrão `0` (o botão ✘ nem aparece) |
| `timer` | Segundos de timer desta pergunta (`0` = sem) |
| `especial` | Quadrado especial (seção 7) |

---

## 6. Tipos de pergunta

### `texto`
```json
{ "tipo": "texto", "pergunta": "Qual o nome do primeiro e último episódio de Jojo?", "resposta": "..." }
```

### `imagem`
```json
{
  "tipo": "imagem",
  "pergunta": "Quem é este personagem?",
  "midia": "media/personagem.png",
  "efeito": "pixelado",
  "duracaoEfeito": 20,
  "resposta": "Fulano"
}
```
- `efeito`: `nenhum` (padrão), `borrado`, `pixelado` ou `zoom`.
- `duracaoEfeito`: segundos até ficar nítida sozinha (padrão 20; `0` = só com o botão **Revelar mais**).
- Só para zoom: `zoomInicial` (quanto começa ampliada, padrão 6) e `zoomFoco` (onde, ex.: `"50% 80%"`).

### `audio`
```json
{ "tipo": "audio", "pergunta": "De qual anime é esta opening?", "midia": "media/opening.mp3", "inicio": 30, "fim": 45, "resposta": "..." }
```
- `inicio` / `fim`: trecho em segundos (opcionais). `autoplay: true` toca sozinho ao abrir.

### `video`
```json
{ "tipo": "video", "pergunta": "O que acontece depois?", "midia": "media/clipe.mp4", "inicio": 10, "fim": 20, "resposta": "..." }
```
- Mesmos campos do áudio. Use mp4 (H.264) ou webm.

### `multipla_escolha`
```json
{
  "tipo": "multipla_escolha",
  "pergunta": "Goku + Vegeta com os brincos Potara = ?",
  "alternativas": ["Gogeta", "Vegito", "Gotenks", "Kefla"],
  "correta": "B",
  "resposta": "Vegito"
}
```
- `correta`: a letra (`"B"`), o número (`2`) ou o texto (`"Vegito"`).
- **Mais de uma correta:** `"correta": ["A", "C"]`.
- `midia` (opcional): imagem acima das alternativas.
- No jogo, clique na alternativa que o jogador falou; ao revelar, as corretas ficam verdes e a escolhida errada, vermelha.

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
  "tipo": "texto",
  "regra": "aposta",
  "categoria": "Animes longos",
  "pergunta": "Cite 5 animes com mais de 500 episódios.",
  "resposta": "..."
}
```
- Pode ser de **qualquer tipo** (imagem, áudio…).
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
src/tipos/                    um arquivo por tipo de pergunta + registro (index.js)
src/especiais/                um arquivo por quadrado especial + registro (index.js)
src/componentes/              placar, modal, timer, ajuste de pontos, título solo
src/editor/                   o editor
src/titulos.js                regras dos títulos do modo solo
src/sons.js                   efeitos sonoros (Web Audio)
styles/tema.css               TODAS as variáveis de visual
```

**Novo tipo de pergunta:** crie `src/tipos/meu_tipo.js` exportando `{ nome, rotulo, icone, campos, renderizar(area, pergunta, ctx) }`
(veja o comentário em `src/tipos/index.js`) e adicione-o na lista `TIPOS`. Os `campos` aparecem sozinhos no editor.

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
