# CLAUDE.md — regras do projeto Anime Gameshow

App web de gameshow estilo Jeopardy. HTML + CSS + JS puro (ES modules), Vite só como servidor local.
O usuário não é programador: mantenha o código simples, legível e comentado em português.

## Regras principais
- **Conteúdo NUNCA no código.** Perguntas, categorias, pontos, temas e mídias ficam em
  `gameshows/<id>/gameshow.json` e `gameshows/<id>/media/`. O código só lê esses arquivos.
- Sem frameworks (nada de React/Vue). Sem dependências novas sem necessidade clara.
- Todas as cores, fontes, tamanhos e durações ficam em variáveis CSS em `styles/tema.css`.
- Tipos de pergunta ou quadrados especiais NOVOS: perguntar ao usuário antes de criar.
- Commit git ao final de cada fase/mudança grande.

## Estrutura
- `servidor/api-gameshows.js` — API local (plugin do Vite): listar/ler gameshows.
- `src/app.js` — contexto global, navegação (`irPara`), helper `el()` para criar HTML.
- `src/estado.js` — partida (jogadores, pontos, usados, histórico/desfazer). Salva em localStorage via `src/armazenamento.js`.
- `src/carregador.js` — lê e normaliza o JSON (preenche pontos padrão, URLs de mídia).
- `src/telas/*.js` — telas (inicio, tabuleiro, pergunta [overlay], final, resultado). Cada uma se registra com `registrarTela`.
- `src/tipos/*.js` — um arquivo por tipo de pergunta, registrados em `src/tipos/index.js`.
- `src/componentes/*.js` — placar, modal, ajuste de pontos.
- `src/atalhos.js` — atalhos de teclado (`registrarAtalho`).

## Convenções
- Nomes de arquivos, funções e campos do JSON em português, sem acento.
- Chave de quadrado: `"<indiceCategoria>-<indiceLinha>"`; a final usa `"final"`.
- `pontosErro` é o delta aplicado ao errar (negativo para tirar pontos; padrão 0).
- Rodar: `npm run dev`. Checagem rápida de sintaxe: `npm run build`.
