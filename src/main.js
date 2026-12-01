// =====================================================================
// Ponto de entrada do app: carrega estilos, registra as telas e abre
// a tela inicial.
// =====================================================================
// Fontes embutidas (funcionam sem internet)
import '@fontsource/bangers';
import '@fontsource/anton';
import '@fontsource-variable/outfit';

import '../styles/tema.css';
import '../styles/animacoes.css';
import '../styles/base.css';
import '../styles/inicio.css';
import '../styles/tabuleiro.css';
import '../styles/pergunta.css';
import '../styles/placar.css';
import '../styles/tipos.css';
import '../styles/especiais.css';
import '../styles/editor.css';
import '../styles/titulos.css';

import { irPara, app } from './app.js';
import { iniciarAtalhos, registrarAtalho } from './atalhos.js';
import { iniciarPlacar } from './componentes/placar.js';
import { perguntaAberta } from './telas/pergunta.js';
import { temModalAberto } from './componentes/modal.js';

// Telas (cada arquivo se registra sozinho ao ser importado)
import './telas/inicio.js';
import './telas/tabuleiro.js';
import './telas/final.js';
import './telas/resultado.js';
import './editor/editor.js';

iniciarAtalhos();
iniciarPlacar(document.getElementById('placar'));

// Esc fora de uma pergunta: volta ao tabuleiro (se estiver jogando).
registrarAtalho('Escape', () => {
  if (temModalAberto() || perguntaAberta()) return false;
  if (['final', 'resultado'].includes(app.telaAtual) && app.gameshow) irPara('tabuleiro');
  else return false;
});

irPara('inicio');
