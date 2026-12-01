// =====================================================================
// Tipo "audio": toca um áudio (ex.: adivinhar a opening).
//
// Campos no JSON:
//   "midia": "media/opening.mp3"   (obrigatório; mp3, wav, ogg, m4a)
//   "inicio": 30          segundo onde o áudio começa (padrão 0)
//   "fim": 45             segundo onde o áudio para (padrão: até o final)
//   "autoplay": true      começa a tocar sozinho ao abrir (padrão false)
//
// Botões: tocar/pausar, repetir (volta ao "inicio").
// =====================================================================
import { el } from '../app.js';

export function formatarTempo(s) {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Player reutilizável (também usado pelo vídeo). midia = elemento <audio> ou <video>. */
export function criarControlesMidia(midia, pergunta) {
  const inicio = Number(pergunta.inicio || 0);
  const fim = Number(pergunta.fim || 0) || null;

  const botaoTocar = el('button', { class: 'player-tocar', title: 'Tocar / pausar (espaço)' });
  const botaoRepetir = el('button', { class: 'player-botao', title: 'Repetir do começo' }, '⟲');
  const preenchido = el('div', { class: 'player-preenchido' });
  const barra = el('div', { class: 'player-barra' }, preenchido);
  const tempo = el('span', { class: 'player-tempo' }, '0:00');
  const raiz = el('div', { class: 'player' }, botaoTocar, botaoRepetir, barra, tempo);

  // Duração do trecho: até "fim", mas nunca além do tamanho real do arquivo.
  const duracao = () => {
    const real = Number.isFinite(midia.duration) ? midia.duration : 0;
    const ate = fim && real ? Math.min(fim, real) : (fim || real);
    return Math.max(0, ate - inicio);
  };
  function atualizar() {
    const tocando = !midia.paused;
    botaoTocar.textContent = tocando ? '❚❚' : '▶';
    raiz.classList.toggle('tocando', tocando);
    const atual = Math.max(0, midia.currentTime - inicio);
    preenchido.style.width = duracao() > 0 ? `${Math.min(100, (atual / duracao()) * 100)}%` : '0%';
    tempo.textContent = `${formatarTempo(atual)} / ${formatarTempo(duracao())}`;
  }
  function tocar() {
    if (midia.currentTime < inicio || (fim && midia.currentTime >= fim) || midia.ended) midia.currentTime = inicio;
    midia.play().catch(() => {});
  }
  botaoTocar.onclick = () => (midia.paused ? tocar() : midia.pause());
  botaoRepetir.onclick = () => { midia.currentTime = inicio; midia.play().catch(() => {}); };
  barra.onclick = (e) => {
    const r = barra.getBoundingClientRect();
    midia.currentTime = inicio + ((e.clientX - r.left) / r.width) * duracao();
  };
  midia.addEventListener('timeupdate', () => {
    if (fim && midia.currentTime >= fim) { midia.pause(); midia.currentTime = fim; }
    atualizar();
  });
  for (const ev of ['play', 'pause', 'loadedmetadata', 'ended']) midia.addEventListener(ev, atualizar);
  midia.addEventListener('loadedmetadata', () => { if (inicio) midia.currentTime = inicio; });
  atualizar();

  return { raiz, tocar, pausar: () => midia.pause(), alternar: () => (midia.paused ? tocar() : midia.pause()) };
}

export default {
  nome: 'audio',
  rotulo: 'Áudio',
  icone: '🎵',
  campos: [
    { nome: 'midia', rotulo: 'Arquivo de áudio', tipo: 'midia', aceita: 'audio/*', obrigatorio: true },
    { nome: 'inicio', rotulo: 'Começar em (segundos)', tipo: 'numero', padrao: 0 },
    { nome: 'fim', rotulo: 'Parar em (segundos)', tipo: 'numero', ajuda: 'Vazio = até o final' },
    { nome: 'autoplay', rotulo: 'Tocar sozinho ao abrir', tipo: 'booleano' },
  ],
  renderizar(area, pergunta) {
    if (!pergunta.midiaUrl) {
      area.append(el('div', { class: 'erro-tipo' }, 'Pergunta do tipo áudio sem o campo "midia".'));
      return {};
    }
    const audio = el('audio', { src: pergunta.midiaUrl, preload: 'auto' });
    audio.addEventListener('error', () => area.replaceChildren(el('div', { class: 'erro-tipo' }, 'Não achei o áudio: ' + pergunta.midia)));
    const controles = criarControlesMidia(audio, pergunta);

    // Barrinhas de equalizador animadas (só enfeite)
    const equalizador = el('div', { class: 'equalizador' }, Array.from({ length: 16 }, (_, i) => el('span', { style: { '--i': i } })));
    area.append(el('div', { class: 'audio-caixa' }, equalizador, controles.raiz, audio));

    if (pergunta.autoplay) setTimeout(controles.tocar, 700);
    return {
      destruir() { audio.pause(); },
      teclaEspaco: controles.alternar,
    };
  },
};
