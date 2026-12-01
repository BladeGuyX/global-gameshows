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
//                especial, vitoria, tick, tempo_esgotado, comecar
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
