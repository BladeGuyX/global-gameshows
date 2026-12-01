// =====================================================================
// Gera as mídias PLACEHOLDER do gameshow de exemplo (imagens, áudios e
// um vídeo). Só serve para testar os tipos de pergunta.
//
// Uso:  npm run midia-exemplo
//
// Imagens e áudios são feitos em Node puro (sem dependências).
// O vídeo precisa do ffmpeg instalado (se não tiver, é pulado).
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const PASTA = path.resolve('gameshows/exemplo-anime/media');
fs.mkdirSync(PASTA, { recursive: true });

// ---------------------------------------------------------------------
// Mini "pintor" de imagens (desenha em 2x e reduz, para bordas suaves)
// ---------------------------------------------------------------------
class Tela {
  constructor(largura, altura, escala = 2) {
    this.L = largura * escala; this.A = altura * escala; this.e = escala;
    this.lf = largura; this.af = altura;
    this.px = new Float32Array(this.L * this.A * 3);
  }
  ponto(x, y, [r, g, b], alfa = 1) {
    if (x < 0 || y < 0 || x >= this.L || y >= this.A) return;
    const i = (y * this.L + x) * 3;
    this.px[i] += (r - this.px[i]) * alfa;
    this.px[i + 1] += (g - this.px[i + 1]) * alfa;
    this.px[i + 2] += (b - this.px[i + 2]) * alfa;
  }
  /** Fundo em degradê vertical (ou radial se radial=true). */
  degrade(c1, c2, radial = false) {
    for (let y = 0; y < this.A; y++) for (let x = 0; x < this.L; x++) {
      let t = y / this.A;
      if (radial) t = Math.min(1, Math.hypot(x - this.L / 2, y - this.A * 0.45) / (this.L * 0.6));
      this.ponto(x, y, c1.map((v, k) => v + (c2[k] - v) * t));
    }
  }
  /** Elipse preenchida (coordenadas no tamanho final). */
  elipse(cx, cy, rx, ry, cor, alfa = 1) {
    const e = this.e; cx *= e; cy *= e; rx *= e; ry *= e;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.ponto(x, y, cor, alfa);
    }
  }
  /** Polígono preenchido: pontos = [[x,y], ...] */
  poligono(pontos, cor, alfa = 1) {
    const p = pontos.map(([x, y]) => [x * this.e, y * this.e]);
    const ys = p.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < p.length; i++) {
        const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]); x <= xs[k + 1]; x++) this.ponto(x, y, cor, alfa);
    }
  }
  retangulo(x, y, l, a, cor, alfa = 1) { this.poligono([[x, y], [x + l, y], [x + l, y + a], [x, y + a]], cor, alfa); }
  /** Salva como PNG reduzindo para o tamanho final. */
  salvarPng(arquivo) {
    const { lf, af, e } = this;
    const linhas = Buffer.alloc((lf * 3 + 1) * af);
    for (let y = 0; y < af; y++) {
      linhas[y * (lf * 3 + 1)] = 0;
      for (let x = 0; x < lf; x++) for (let c = 0; c < 3; c++) {
        let soma = 0;
        for (let dy = 0; dy < e; dy++) for (let dx = 0; dx < e; dx++) soma += this.px[((y * e + dy) * this.L + (x * e + dx)) * 3 + c];
        linhas[y * (lf * 3 + 1) + 1 + x * 3 + c] = Math.max(0, Math.min(255, Math.round(soma / (e * e))));
      }
    }
    const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
    const bloco = (tipo, dados) => {
      const t = Buffer.from(tipo); const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
      const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, dados])));
      return Buffer.concat([tam, t, dados, c]);
    };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(lf, 0); ihdr.writeUInt32BE(af, 4); ihdr[8] = 8; ihdr[9] = 2;
    fs.writeFileSync(arquivo, Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', zlib.deflateSync(linhas, { level: 9 })), bloco('IEND', Buffer.alloc(0)),
    ]));
    console.log('✓', path.relative(process.cwd(), arquivo));
  }
}

/** Personagem genérico estilo anime (cores configuráveis). */
function personagem(arquivo, { fundo, cabelo, olhos, roupa, pele = [255, 222, 196], espetado = true }) {
  const t = new Tela(800, 800);
  t.degrade(fundo[0], fundo[1], true);
  // raios no fundo
  for (let i = 0; i < 24; i += 2) {
    const a1 = (i / 24) * Math.PI * 2, a2 = ((i + 1) / 24) * Math.PI * 2;
    t.poligono([[400, 360], [400 + Math.cos(a1) * 900, 360 + Math.sin(a1) * 900], [400 + Math.cos(a2) * 900, 360 + Math.sin(a2) * 900]], [255, 255, 255], 0.06);
  }
  // corpo / roupa
  t.poligono([[170, 800], [230, 620], [330, 580], [470, 580], [570, 620], [630, 800]], roupa);
  t.poligono([[350, 585], [400, 660], [450, 585]], pele);
  // cabelo de trás
  const espinhos = espetado
    ? [[150, 420], [90, 250], [210, 290], [190, 120], [320, 210], [400, 60], [480, 210], [610, 120], [590, 290], [710, 250], [650, 420], [600, 560], [200, 560]]
    : [[170, 430], [180, 220], [260, 140], [400, 110], [540, 140], [620, 220], [630, 430], [650, 640], [560, 600], [240, 600], [150, 640]];
  t.poligono(espinhos, cabelo);
  // pescoço e rosto
  t.retangulo(360, 500, 80, 100, pele.map((v) => v * 0.9));
  t.elipse(400, 390, 165, 190, pele);
  t.poligono([[250, 420], [400, 585], [550, 420]], pele);
  // olhos
  for (const lado of [-1, 1]) {
    const cx = 400 + lado * 75;
    t.elipse(cx, 410, 46, 56, [255, 255, 255]);
    t.elipse(cx, 418, 34, 46, olhos);
    t.elipse(cx, 425, 17, 24, olhos.map((v) => v * 0.35));
    t.elipse(cx - 12, 398, 11, 13, [255, 255, 255]);
    t.poligono([[cx - 52, 360], [cx + 52, 352], [cx + 50, 366], [cx - 50, 372]], [40, 25, 30]);
  }
  // boca e bochechas
  t.poligono([[375, 515], [425, 515], [400, 532]], [190, 70, 80]);
  t.elipse(305, 475, 26, 12, [255, 140, 150], 0.4);
  t.elipse(495, 475, 26, 12, [255, 140, 150], 0.4);
  // franja
  const franja = espetado
    ? [[230, 330], [260, 190], [330, 300], [360, 180], [410, 300], [460, 175], [490, 300], [550, 190], [575, 330], [560, 230], [400, 170], [240, 230]]
    : [[235, 360], [245, 220], [400, 170], [555, 220], [565, 360], [520, 250], [470, 320], [430, 240], [370, 320], [320, 240], [280, 320]];
  t.poligono(franja, cabelo.map((v) => Math.min(255, v * 1.08)));
  t.salvarPng(path.join(PASTA, arquivo));
}

/** Paisagem (para o efeito de zoom). */
function paisagem(arquivo) {
  const t = new Tela(1200, 675);
  t.degrade([255, 120, 90], [70, 30, 120]);
  t.elipse(600, 330, 110, 110, [255, 230, 120]);
  t.poligono([[0, 675], [0, 430], [220, 260], [420, 450], [640, 230], [900, 470], [1060, 330], [1200, 420], [1200, 675]], [60, 25, 80]);
  t.poligono([[0, 675], [0, 540], [300, 470], [620, 560], [900, 480], [1200, 560], [1200, 675]], [30, 12, 45]);
  // portal no centro (detalhe que só aparece com o zoom aberto)
  t.retangulo(560, 470, 16, 150, [220, 40, 50]); t.retangulo(624, 470, 16, 150, [220, 40, 50]);
  t.poligono([[530, 465], [670, 465], [680, 448], [520, 448]], [220, 40, 50]);
  t.retangulo(545, 485, 110, 10, [220, 40, 50]);
  t.salvarPng(path.join(PASTA, arquivo));
}

/** Paleta de cores (resposta do "Livro de colorir"). */
function paleta(arquivo, cores) {
  const t = new Tela(900, 300);
  t.degrade([30, 20, 60], [15, 10, 30]);
  cores.forEach((c, i) => t.elipse(110 + i * 170, 150, 70, 70, c));
  t.salvarPng(path.join(PASTA, arquivo));
}

// ---------------------------------------------------------------------
// Áudio: melodia simples em WAV
// ---------------------------------------------------------------------
function melodia(arquivo, notas, { bpm = 140, onda = 'quadrada', volume = 0.25 } = {}) {
  const taxa = 22050;
  const batida = 60 / bpm;
  const total = notas.reduce((s, [, d]) => s + d * batida, 0) + 0.5;
  const amostras = new Float32Array(Math.ceil(total * taxa));
  let t0 = 0;
  for (const [freq, dur] of notas) {
    const n = Math.floor(dur * batida * taxa);
    if (freq) for (let i = 0; i < n; i++) {
      const t = i / taxa;
      const env = Math.min(1, i / 200) * Math.max(0, 1 - i / n) ** 0.6;
      const fase = (t * freq) % 1;
      const v = onda === 'quadrada' ? (fase < 0.5 ? 1 : -1) * 0.6 : Math.sin(2 * Math.PI * fase);
      amostras[Math.floor(t0 * taxa) + i] += v * env * volume;
      // baixo uma oitava abaixo
      amostras[Math.floor(t0 * taxa) + i] += Math.sin(2 * Math.PI * ((t * freq / 2) % 1)) * env * volume * 0.5;
    }
    t0 += dur * batida;
  }
  const dados = Buffer.alloc(44 + amostras.length * 2);
  dados.write('RIFF', 0); dados.writeUInt32LE(36 + amostras.length * 2, 4); dados.write('WAVE', 8);
  dados.write('fmt ', 12); dados.writeUInt32LE(16, 16); dados.writeUInt16LE(1, 20); dados.writeUInt16LE(1, 22);
  dados.writeUInt32LE(taxa, 24); dados.writeUInt32LE(taxa * 2, 28); dados.writeUInt16LE(2, 32); dados.writeUInt16LE(16, 34);
  dados.write('data', 36); dados.writeUInt32LE(amostras.length * 2, 40);
  amostras.forEach((v, i) => dados.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2));
  fs.writeFileSync(path.join(PASTA, arquivo), dados);
  console.log('✓', path.relative(process.cwd(), path.join(PASTA, arquivo)));
}

const F = (n) => 440 * 2 ** ((n - 69) / 12);   // nota MIDI → Hz

// ---------------------------------------------------------------------
// Vídeo (precisa de ffmpeg)
// ---------------------------------------------------------------------
function video(arquivo) {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    console.log('⚠ ffmpeg não encontrado: vídeo de exemplo não foi gerado.');
    return;
  }
  // Copia uma fonte para uma pasta temporária (evita problemas com ":" do Windows no filtro).
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-'));
  const fontes = ['C:/Windows/Fonts/arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf'];
  const fonte = fontes.find((f) => fs.existsSync(f));
  let texto = '';
  if (fonte) {
    fs.copyFileSync(fonte, path.join(tmp, 'fonte.ttf'));
    texto = ",drawtext=fontfile=fonte.ttf:text='CLIPE DE EXEMPLO':fontsize=64:fontcolor=white:borderw=4:bordercolor=black:x=(w-tw)/2:y=h*0.38"
      + ",drawtext=fontfile=fonte.ttf:text='%{eif\\:ceil(5-t)\\:d}':fontsize=110:fontcolor=yellow:borderw=5:bordercolor=black:x=(w-tw)/2:y=h*0.55";
  }
  const destino = path.join(PASTA, arquivo);
  execFileSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'mandelbrot=size=960x540:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=44100',
    '-t', '5',
    '-vf', 'hue=h=t*40' + texto,
    '-af', 'volume=0.15,afade=t=out:st=4:d=1',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '28',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart',
    destino,
  ], { cwd: tmp, stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('✓', path.relative(process.cwd(), destino));
}

// ---------------------------------------------------------------------
console.log('Gerando mídias em', path.relative(process.cwd(), PASTA));
personagem('personagem-loiro.png', { fundo: [[255, 190, 70], [200, 60, 40]], cabelo: [255, 205, 60], olhos: [60, 140, 255], roupa: [255, 120, 30] });
personagem('personagem-rosa.png', { fundo: [[120, 220, 255], [40, 60, 160]], cabelo: [255, 120, 190], olhos: [140, 60, 200], roupa: [40, 40, 60], espetado: false });
personagem('personagem-verde.png', { fundo: [[150, 255, 170], [20, 90, 70]], cabelo: [60, 200, 110], olhos: [230, 60, 60], roupa: [240, 240, 250] });
paisagem('paisagem.png');
paleta('paleta-chapeu.png', [[245, 205, 90], [220, 40, 50], [120, 70, 30], [255, 255, 255], [40, 40, 40]]);
melodia('opening-exemplo.wav', [
  [F(72), 0.5], [F(74), 0.5], [F(76), 1], [F(79), 0.5], [F(76), 0.5], [F(74), 1],
  [F(72), 0.5], [F(74), 0.5], [F(76), 0.5], [F(79), 0.5], [F(81), 1.5], [0, 0.5],
  [F(81), 0.5], [F(79), 0.5], [F(76), 1], [F(74), 0.5], [F(76), 0.5], [F(72), 2],
]);
melodia('vitoria-curta.wav', [[F(67), 0.33], [F(72), 0.33], [F(76), 0.33], [F(79), 1.5]], { bpm: 120, onda: 'seno', volume: 0.35 });
video('clipe-exemplo.mp4');
console.log('Pronto!');
