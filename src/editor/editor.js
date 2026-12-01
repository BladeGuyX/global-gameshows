// =====================================================================
// Editor de gameshows. (Chega na Fase 4.)
// =====================================================================
import { el, irPara, registrarTela } from '../app.js';
import { mostrarPlacar } from '../componentes/placar.js';

const tela = document.getElementById('tela');

function mostrar() {
  mostrarPlacar(false);
  tela.replaceChildren(el('div', { class: 'inicio' },
    el('h1', {}, 'Editor'),
    el('p', {}, 'O editor será construído na Fase 4. Por enquanto, edite o arquivo gameshows/<nome>/gameshow.json.'),
    el('button', { class: 'botao principal', onclick: () => irPara('inicio') }, 'Voltar'),
  ));
}

registrarTela('editor', { mostrar });
