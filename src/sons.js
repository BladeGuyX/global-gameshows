// =====================================================================
// Efeitos sonoros.
//
// Por padrão os sons são SINTETIZADOS pelo navegador (Web Audio), então
// não precisam de arquivo nenhum. Cada gameshow pode trocar qualquer som
// por um arquivo próprio no gameshow.json:
//
//   "sons": { "acerto": "media/acerto.mp3", "vitoria": "media/fanfarra.mp3" }
//
// Nomes de sons: clique, abrir, revelar, acerto, erro, ninguem, desfazer,
//                especial, vitoria, tick, tempo_esgotado, comecar, pagar,
//                tambor (antes do título solo), titulo_apagado, titulo_simples,
//                titulo_metalico, titulo_dourado, titulo_divino, titulo_supremo
// Para desligar um som específico: "sons": { "clique": false }
// =====================================================================
import { lerPreferencia, salvarPreferencia } from './armazenamento.js';
import { urlMidia } from './carregador.js';

let contexto = null;
let saidaPrincipal = null;
let volume = lerPreferencia('volume', 0.7);
let mudo = lerPreferencia('mudo', false);
let sonsPersonalizados = {};   // nome → URL (ou false para desligar)

function audio() {
  if (!contexto) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    contexto = new Ctx();
    saidaPrincipal = contexto.createGain();
    saidaPrincipal.gain.value = volume;
    saidaPrincipal.connect(contexto.destination);
  }
  if (contexto.state === 'suspended') contexto.resume();
  return contexto;
}

// ---------- Blocos básicos de síntese ----------

/** Um tom simples com envelope. */
function tom({ freq = 440, freqFinal = null, inicio = 0, duracao = 0.15, tipo = 'sine', ganho = 0.3, ataque = 0.005 }) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + inicio;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  if (freqFinal) osc.frequency.exponentialRampToValueAtTime(freqFinal, t + duracao);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(ganho, t + ataque);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  osc.connect(env).connect(saidaPrincipal);
  osc.start(t);
  osc.stop(t + duracao + 0.05);
}

/** Ruído filtrado (whoosh, impacto). */
function ruido({ inicio = 0, duracao = 0.3, ganho = 0.2, freqDe = 400, freqPara = 4000, tipoFiltro = 'bandpass' }) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + inicio;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duracao), ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  const fonte = ctx.createBufferSource();
  fonte.buffer = buffer;
  const filtro = ctx.createBiquadFilter();
  filtro.type = tipoFiltro;
  filtro.Q.value = 1.2;
  filtro.frequency.setValueAtTime(freqDe, t);
  filtro.frequency.exponentialRampToValueAtTime(freqPara, t + duracao);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(ganho, t + duracao * 0.3);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  fonte.connect(filtro).connect(env).connect(saidaPrincipal);
  fonte.start(t);
}

/** Nota longa com ataque lento e vibrato (coral, metais). */
function notaLonga({ freq, inicio = 0, duracao = 2, tipo = 'sine', ganho = 0.1, ataque = 0.4, vibrato = 5, profundidade = 4, freqFinal = null }) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + inicio;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGanho = ctx.createGain();
  const env = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  if (freqFinal) osc.frequency.exponentialRampToValueAtTime(freqFinal, t + duracao);
  lfo.frequency.value = vibrato;
  lfoGanho.gain.value = profundidade;
  lfo.connect(lfoGanho).connect(osc.frequency);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(ganho, t + ataque);
  env.gain.setValueAtTime(ganho, t + Math.max(ataque, duracao - 0.6));
  env.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  osc.connect(env).connect(saidaPrincipal);
  osc.start(t); lfo.start(t);
  osc.stop(t + duracao + 0.05); lfo.stop(t + duracao + 0.05);
}

/** Sequência de notas (arpejo). notas em Hz. */
function arpejo(notas, { passo = 0.08, duracao = 0.25, tipo = 'triangle', ganho = 0.22, inicio = 0 } = {}) {
  notas.forEach((f, i) => tom({ freq: f, inicio: inicio + i * passo, duracao, tipo, ganho }));
}

// Notas úteis (Hz)
const N = { C4: 261.6, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, E6: 1318.5, G6: 1568 };

// ---------- Receitas de cada som ----------
const RECEITAS = {
  clique: () => tom({ freq: 1400, freqFinal: 900, duracao: 0.05, tipo: 'square', ganho: 0.06 }),
  abrir: () => {
    ruido({ duracao: 0.35, ganho: 0.18, freqDe: 300, freqPara: 5000 });
    tom({ freq: 220, freqFinal: 880, duracao: 0.3, tipo: 'sawtooth', ganho: 0.05 });
  },
  revelar: () => {
    arpejo([N.C5, N.E5, N.G5, N.C6, N.E6], { passo: 0.045, duracao: 0.5, tipo: 'sine', ganho: 0.16 });
    ruido({ duracao: 0.4, ganho: 0.05, freqDe: 6000, freqPara: 9000, tipoFiltro: 'highpass' });
  },
  acerto: () => {
    arpejo([N.C5, N.E5, N.G5], { passo: 0.07, duracao: 0.18, tipo: 'square', ganho: 0.09 });
    tom({ freq: N.C6, inicio: 0.21, duracao: 0.55, tipo: 'triangle', ganho: 0.25 });
    tom({ freq: N.G5, inicio: 0.21, duracao: 0.55, tipo: 'triangle', ganho: 0.12 });
  },
  erro: () => {
    tom({ freq: 160, duracao: 0.45, tipo: 'sawtooth', ganho: 0.14 });
    tom({ freq: 154, duracao: 0.45, tipo: 'square', ganho: 0.08 });
  },
  ninguem: () => arpejo([N.G4, N.E4, N.C4], { passo: 0.1, duracao: 0.25, tipo: 'triangle', ganho: 0.14 }),
  desfazer: () => tom({ freq: 900, freqFinal: 300, duracao: 0.18, tipo: 'triangle', ganho: 0.15 }),
  especial: () => {
    ruido({ duracao: 0.8, ganho: 0.22, freqDe: 100, freqPara: 3000, tipoFiltro: 'lowpass' });
    for (let i = 0; i < 6; i++) tom({ freq: 300 + i * 120, inicio: i * 0.07, duracao: 0.12, tipo: 'square', ganho: 0.06 });
    arpejo([N.C5, N.G5, N.C6, N.G6], { inicio: 0.45, passo: 0.06, duracao: 0.7, tipo: 'sawtooth', ganho: 0.07 });
  },
  vitoria: () => {
    // "tã-tã-tã-TÃÃÃ" de fanfarra
    arpejo([N.G4, N.G4, N.G4], { passo: 0.13, duracao: 0.11, tipo: 'square', ganho: 0.1 });
    tom({ freq: N.C5, inicio: 0.42, duracao: 0.3, tipo: 'square', ganho: 0.1 });
    arpejo([N.E5, N.G5], { inicio: 0.72, passo: 0.14, duracao: 0.2, tipo: 'square', ganho: 0.1 });
    tom({ freq: N.C6, inicio: 1.0, duracao: 1.4, tipo: 'triangle', ganho: 0.25 });
    tom({ freq: N.E5, inicio: 1.0, duracao: 1.4, tipo: 'triangle', ganho: 0.14 });
    tom({ freq: N.G5, inicio: 1.0, duracao: 1.4, tipo: 'sawtooth', ganho: 0.05 });
    ruido({ inicio: 1.0, duracao: 1.2, ganho: 0.06, freqDe: 5000, freqPara: 9000, tipoFiltro: 'highpass' });
  },
  tick: () => tom({ freq: 1800, duracao: 0.03, tipo: 'square', ganho: 0.05 }),
  tempo_esgotado: () => {
    tom({ freq: 440, duracao: 0.25, tipo: 'square', ganho: 0.1 });
    tom({ freq: 440, inicio: 0.3, duracao: 0.25, tipo: 'square', ganho: 0.1 });
    tom({ freq: 330, inicio: 0.6, duracao: 0.6, tipo: 'square', ganho: 0.12 });
  },
  pagar: () => {
    // "tlim-tlim" de moedas
    tom({ freq: 1975, duracao: 0.12, tipo: 'square', ganho: 0.07 });
    tom({ freq: 2637, inicio: 0.08, duracao: 0.35, tipo: 'square', ganho: 0.07 });
    tom({ freq: 3136, inicio: 0.16, duracao: 0.4, tipo: 'sine', ganho: 0.05 });
  },
  // ---------- Títulos do modo solo ----------
  tambor: () => {
    // rufar de tambor que vai crescendo (~2,3 s)
    for (let i = 0; i < 46; i++) {
      const forca = 0.05 + (i / 46) * 0.22;
      ruido({ inicio: i * 0.05, duracao: 0.06, ganho: forca, freqDe: 180, freqPara: 120, tipoFiltro: 'lowpass' });
      tom({ freq: 90, inicio: i * 0.05, duracao: 0.05, tipo: 'sine', ganho: forca * 0.6 });
    }
  },
  titulo_apagado: () => {
    // "uó uó uó uóóóó" (trombone triste)
    const notas = [[311, 0.35], [294, 0.35], [277, 0.35], [262, 1.3]];
    let t = 0;
    for (const [f, d] of notas) {
      notaLonga({ freq: f, inicio: t, duracao: d, tipo: 'sawtooth', ganho: 0.07, ataque: 0.05, vibrato: d > 1 ? 6 : 0.1, profundidade: d > 1 ? 9 : 0, freqFinal: d > 1 ? f * 0.94 : null });
      t += d;
    }
  },
  titulo_simples: () => {
    tom({ freq: N.G5, duracao: 0.5, tipo: 'triangle', ganho: 0.18 });
    tom({ freq: N.C6, inicio: 0.12, duracao: 0.7, tipo: 'triangle', ganho: 0.14 });
  },
  titulo_metalico: () => {
    ruido({ duracao: 0.6, ganho: 0.12, freqDe: 4000, freqPara: 12000, tipoFiltro: 'highpass' });
    arpejo([N.E5, N.G5, N.B5, N.E6], { passo: 0.06, duracao: 0.7, tipo: 'triangle', ganho: 0.14 });
    tom({ freq: 1975, inicio: 0.25, duracao: 1.4, tipo: 'sine', ganho: 0.06 });
  },
  titulo_dourado: () => {
    RECEITAS.vitoria();
    arpejo([N.C6, N.E6, N.G6, 2093], { inicio: 1.1, passo: 0.07, duracao: 0.9, tipo: 'sine', ganho: 0.08 });
  },
  titulo_divino: () => {
    // brilho + coral angelical (acorde longo com vibrato) + sininhos
    ruido({ duracao: 2.5, ganho: 0.06, freqDe: 6000, freqPara: 11000, tipoFiltro: 'highpass' });
    for (const f of [N.C4, N.G4, N.C5, N.E5, N.G5, N.B5]) {
      notaLonga({ freq: f, duracao: 4, tipo: 'sine', ganho: 0.07, ataque: 0.8, vibrato: 4.5, profundidade: f / 150 });
      notaLonga({ freq: f * 1.003, duracao: 4, tipo: 'triangle', ganho: 0.03, ataque: 1, vibrato: 5.2, profundidade: f / 140 });
    }
    arpejo([N.C6, N.E6, N.G6, 2093, 2637], { inicio: 0.3, passo: 0.12, duracao: 1.6, tipo: 'sine', ganho: 0.06 });
    arpejo([2637, 2093, N.G6, N.E6], { inicio: 1.6, passo: 0.15, duracao: 1.4, tipo: 'sine', ganho: 0.04 });
  },
  titulo_supremo: () => {
    // impacto (junto com o título caindo) + trovão + acorde épico de metais + estrondo final
    tom({ freq: 80, freqFinal: 28, duracao: 1.6, tipo: 'sine', ganho: 0.55, ataque: 0.005 });
    ruido({ duracao: 1.4, ganho: 0.4, freqDe: 2500, freqPara: 80, tipoFiltro: 'lowpass' });
    ruido({ duracao: 0.4, ganho: 0.25, freqDe: 3000, freqPara: 9000, tipoFiltro: 'highpass' });
    for (const f of [65.4, 98, 130.8, 155.6, 196, 261.6]) {
      notaLonga({ freq: f, inicio: 0.05, duracao: 3.4, tipo: 'sawtooth', ganho: 0.05, ataque: 0.15, vibrato: 3, profundidade: 1.5, freqFinal: f * 1.06 });
    }
    arpejo([261.6, 311.1, 392, 523.3], { inicio: 0.1, passo: 0.06, duracao: 1.8, tipo: 'sawtooth', ganho: 0.05 });
    tom({ freq: 55, inicio: 2.0, freqFinal: 30, duracao: 1.4, tipo: 'sine', ganho: 0.35 });
    ruido({ inicio: 2.0, duracao: 1.2, ganho: 0.2, freqDe: 2000, freqPara: 100, tipoFiltro: 'lowpass' });
  },
  comecar: () => {
    ruido({ duracao: 0.5, ganho: 0.15, freqDe: 200, freqPara: 6000 });
    arpejo([N.C5, N.E5, N.G5, N.C6], { inicio: 0.15, passo: 0.08, duracao: 0.4, tipo: 'triangle', ganho: 0.18 });
  },
};

// Cache de arquivos de som personalizados.
const cacheArquivos = new Map();

/** Toca um efeito sonoro pelo nome. */
export function tocarSom(nome) {
  if (mudo) return;
  const personalizado = sonsPersonalizados[nome];
  if (personalizado === false) return;
  try {
    if (personalizado) {
      let base = cacheArquivos.get(personalizado);
      if (!base) { base = new Audio(personalizado); cacheArquivos.set(personalizado, base); }
      const copia = base.cloneNode();
      copia.volume = volume;
      copia.play().catch(() => {});
      return;
    }
    RECEITAS[nome]?.();
  } catch (erro) {
    console.warn('Som falhou:', nome, erro);
  }
}

/** Lê o campo "sons" do gameshow (chamado ao carregar um gameshow). */
export function configurarSons(gameshow) {
  sonsPersonalizados = {};
  for (const [nome, valor] of Object.entries(gameshow?.sons || {})) {
    sonsPersonalizados[nome] = valor === false ? false : urlMidia(gameshow.id, valor);
  }
}

export function estaMudo() {
  return mudo;
}

export function alternarMudo() {
  mudo = !mudo;
  salvarPreferencia('mudo', mudo);
  if (!mudo) tocarSom('clique');
  return mudo;
}

export function definirVolume(v) {
  volume = Math.max(0, Math.min(1, v));
  salvarPreferencia('volume', volume);
  if (saidaPrincipal) saidaPrincipal.gain.value = volume;
}

export function obterVolume() {
  return volume;
}

export const NOMES_SONS = Object.keys(RECEITAS);
