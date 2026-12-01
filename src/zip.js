// =====================================================================
// Zip mínimo (sem bibliotecas): usado para exportar/importar um gameshow
// inteiro (gameshow.json + pasta media/) em um único arquivo.
//
//   criarZip([{ nome: 'pasta/arquivo.png', dados: Blob|Uint8Array|string }]) → Blob
//   lerZip(blob) → [{ nome, dados: Uint8Array }]
// =====================================================================

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function paraBytes(dados) {
  if (dados instanceof Uint8Array) return dados;
  if (typeof dados === 'string') return new TextEncoder().encode(dados);
  return new Uint8Array(await dados.arrayBuffer());
}

/** Cria um .zip "sem compressão" (rápido e simples; mídias já são comprimidas). */
export async function criarZip(arquivos) {
  const partes = [];
  const central = [];
  let deslocamento = 0;
  for (const arq of arquivos) {
    const nome = new TextEncoder().encode(arq.nome);
    const bytes = await paraBytes(arq.dados);
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);          // nomes em UTF-8
    local.setUint16(8, 0, true);               // sem compressão
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, nome.length, true);
    partes.push(local.buffer, nome, bytes);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, bytes.length, true);
    c.setUint32(24, bytes.length, true);
    c.setUint16(28, nome.length, true);
    c.setUint32(42, deslocamento, true);
    central.push(c.buffer, nome);
    deslocamento += 30 + nome.length + bytes.length;
  }
  const tamanhoCentral = central.reduce((s, p) => s + p.byteLength, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamanhoCentral, true);
  fim.setUint32(16, deslocamento, true);
  return new Blob([...partes, ...central, fim.buffer], { type: 'application/zip' });
}

async function descomprimir(bytes) {
  const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

/** Lê um .zip (sem compressão ou "deflate", como os do Windows). */
export async function lerZip(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const dv = new DataView(buf.buffer);
  // Procura o "fim do diretório central" a partir do final
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error('Arquivo .zip inválido.');
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const saida = [];
  for (let k = 0; k < total; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Arquivo .zip corrompido.');
    const metodo = dv.getUint16(p + 10, true);
    const tamComprimido = dv.getUint32(p + 20, true);
    const tamNome = dv.getUint16(p + 28, true);
    const tamExtra = dv.getUint16(p + 30, true);
    const tamComentario = dv.getUint16(p + 32, true);
    const inicioLocal = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + tamNome));
    p += 46 + tamNome + tamExtra + tamComentario;
    if (nome.endsWith('/')) continue;   // pasta
    const inicioDados = inicioLocal + 30 + dv.getUint16(inicioLocal + 26, true) + dv.getUint16(inicioLocal + 28, true);
    const bruto = buf.subarray(inicioDados, inicioDados + tamComprimido);
    if (metodo === 0) saida.push({ nome, dados: bruto.slice() });
    else if (metodo === 8) saida.push({ nome, dados: await descomprimir(bruto) });
    else throw new Error(`O arquivo "${nome}" do zip usa uma compressão não suportada.`);
  }
  return saida;
}

/** Faz o navegador baixar um arquivo. */
export function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
