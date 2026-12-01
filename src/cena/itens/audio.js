// Item "audio": toca um áudio (ex.: adivinhar a opening), com
// tocar/pausar, repetir e barra de progresso. Barra de espaço também toca/pausa.
import { el } from '../../app.js';

export function formatarTempo(s) {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Player reutilizável (também usado pelo vídeo). midia = elemento <audio> ou <video>. */
export function criarControlesMidia(midia, item) {
  const inicio = Number(item.inicio || 0);
  const fim = Number(item.fim || 0) || null;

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
  botaoTocar.onclick = (e) => { e.stopPropagation(); midia.paused ? tocar() : midia.pause(); };
  botaoRepetir.onclick = (e) => { e.stopPropagation(); midia.currentTime = inicio; midia.play().catch(() => {}); };
  barra.onclick = (e) => {
    e.stopPropagation();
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
  criar: () => ({ midia: '', l: 60, a: 30, equalizador: true }),
  campos: [
    { nome: 'midia', rotulo: 'Arquivo de áudio', tipo: 'midia', aceita: 'audio/*' },
    { nome: 'inicio', rotulo: 'Começar em (segundos)', tipo: 'numero', padrao: 0 },
    { nome: 'fim', rotulo: 'Parar em (segundos)', tipo: 'numero', ajuda: 'Vazio = até o final' },
    { nome: 'autoplay', rotulo: 'Tocar sozinho ao aparecer', tipo: 'booleano' },
    { nome: 'equalizador', rotulo: 'Mostrar barrinhas animadas', tipo: 'booleano' },
  ],
  renderizar(caixa, item, ctx) {
    const raiz = el('div', { class: 'it-audio' });
    caixa.append(raiz);
    if (!item.midiaUrl) { raiz.append(el('div', { class: 'it-vazio' }, '🎵 Escolha um áudio')); return {}; }
    const audio = el('audio', { src: item.midiaUrl, preload: ctx.modo === 'jogo' ? 'auto' : 'metadata' });
    audio.addEventListener('error', () => raiz.replaceChildren(el('div', { class: 'it-vazio' }, 'Não achei o áudio: ' + item.midia)));
    const controles = criarControlesMidia(audio, item);
    if (item.equalizador !== false) raiz.append(el('div', { class: 'equalizador' }, Array.from({ length: 16 }, (_, i) => el('span', { style: { '--i': i } }))));
    raiz.append(controles.raiz, audio);
    let timer = null;
    if (ctx.modo === 'jogo' && item.autoplay && item.fase !== 'resposta') timer = setTimeout(controles.tocar, 700);
    return {
      revelar() { if (ctx.modo === 'jogo' && item.autoplay && item.fase === 'resposta') controles.tocar(); },
      destruir() { clearTimeout(timer); audio.pause(); },
      teclaEspaco: controles.alternar,
    };
  },
};
