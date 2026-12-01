// =====================================================================
// Armazém de gameshows: junta as duas "origens" possíveis.
//
//   "pasta"     → arquivos em /gameshows/<id>/ (publicados no site ou no PC).
//                 Só dá para GRAVAR neles rodando `npm run dev` (API local).
//   "navegador" → gameshows criados/editados no site, salvos no IndexedDB
//                 deste navegador (veja banco-navegador.js).
//
// Se um gameshow da pasta for editado no site, a versão do navegador
// passa a valer (dá para descartá-la e voltar à versão publicada).
// =====================================================================
import * as banco from './banco-navegador.js';
import { registrarMidiasLocais } from './carregador.js';

let pingCache = null;

/** true quando o app está rodando com `npm run dev` (pode gravar na pasta). */
export function servidorLocalDisponivel() {
  // No site publicado (build) nunca existe API: nem tenta.
  if (!import.meta.env.DEV) return Promise.resolve(false);
  if (!pingCache) {
    pingCache = (async () => {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 1500);
        const r = await fetch('api/ping', { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(t);
        return r.ok && (await r.json()).ok === true;
      } catch {
        return false;
      }
    })();
  }
  return pingCache;
}

async function listarDaPasta() {
  try {
    const r = await fetch('gameshows/index.json', { cache: 'no-store' });
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

// Gameshows publicados que foram "apagados" no site ficam só escondidos neste navegador.
const CHAVE_OCULTOS = 'gameshow:ocultos';
export function listaOcultos() {
  try { return JSON.parse(localStorage.getItem(CHAVE_OCULTOS)) || []; } catch { return []; }
}
function gravarOcultos(lista) {
  try { localStorage.setItem(CHAVE_OCULTOS, JSON.stringify([...new Set(lista)])); } catch { /* ignora */ }
}
export function mostrarDeNovo(id) {
  gravarOcultos(listaOcultos().filter((x) => x !== id));
}

/** Lista todos os gameshows (pasta + navegador), cada um com "origem". */
export async function listarTodos({ incluirOcultos = false } = {}) {
  const [pasta, navegador] = await Promise.all([listarDaPasta(), banco.listarGameshowsNavegador()]);
  const mapa = new Map();
  for (const g of pasta) mapa.set(g.id, { ...g, origem: 'pasta', midias: g.midias || [] });
  for (const { id, dados, atualizadoEm } of navegador) {
    const daPasta = mapa.get(id);
    mapa.set(id, {
      id,
      titulo: dados?.titulo || id,
      descricao: dados?.descricao || '',
      tema: dados?.tema || {},
      midias: daPasta?.midias || [],
      origem: 'navegador',
      temNaPasta: !!daPasta,
      atualizadoEm,
    });
  }
  const ocultos = listaOcultos();
  return [...mapa.values()].filter((g) => incluirOcultos || !ocultos.includes(g.id));
}

/**
 * Apaga um gameshow. Devolve o que aconteceu:
 *   'apagado'  → era só do navegador, foi apagado
 *   'lixeira'  → (npm run dev) a pasta foi movida para gameshows/_lixeira/
 *   'oculto'   → (site) é publicado: fica escondido só neste navegador
 */
export async function apagarGameshow(id) {
  const g = (await listarTodos({ incluirOcultos: true })).find((x) => x.id === id);
  if (!g) return 'apagado';
  const temPasta = g.origem === 'pasta' || g.temNaPasta;
  await banco.apagarGameshowNavegador(id);
  if (!temPasta) return 'apagado';
  if (await servidorLocalDisponivel()) {
    await chamarApi('DELETE', `api/gameshows/${encodeURIComponent(id)}`);
    return 'lixeira';
  }
  gravarOcultos([...listaOcultos(), id]);
  return 'oculto';
}

/**
 * Renomeia um gameshow: muda o título e, quando dá, também o nome da pasta (id).
 *   • só no navegador        → muda o id no navegador (com as mídias);
 *   • na pasta + npm run dev → renomeia a pasta gameshows/<id>;
 *   • publicado, no site     → a pasta não pode mudar: só o título (salvo neste navegador).
 * Devolve o id final.
 */
export async function renomear(id, novoTitulo, novoId) {
  const g = (await listarTodos({ incluirOcultos: true })).find((x) => x.id === id);
  if (!g) throw new Error('Gameshow não encontrado: ' + id);
  const temPasta = g.origem === 'pasta' || g.temNaPasta;
  const local = await servidorLocalDisponivel();
  const mudaId = !!novoId && novoId !== id && (!temPasta || local);
  const { dados } = await lerBruto(id);
  dados.titulo = novoTitulo;
  if (!mudaId) {
    await salvar(id, dados);
    return id;
  }
  if (temPasta) await chamarApi('POST', `api/gameshows/${encodeURIComponent(id)}/renomear`, { novoId });
  const doNavegador = await banco.lerGameshowNavegador(id);
  if (doNavegador) {
    // leva a versão do navegador (e as mídias dela) para o id novo
    await banco.salvarGameshowNavegador(novoId, dados);
    for (const m of await banco.listarMidiasNavegador(id)) await banco.salvarMidiaNavegador(novoId, m.nome, m.blob);
    await banco.apagarGameshowNavegador(id);
  } else {
    await salvar(novoId, dados, 'pasta');
  }
  if (listaOcultos().includes(id)) mostrarDeNovo(id);
  return novoId;
}

/** Lê o JSON "cru" de um gameshow (o do navegador tem prioridade). */
export async function lerBruto(id) {
  const doNavegador = await banco.lerGameshowNavegador(id);
  if (doNavegador) return { dados: structuredClone(doNavegador.dados), origem: 'navegador' };
  const resp = await fetch(`gameshows/${encodeURIComponent(id)}/gameshow.json`, { cache: 'no-store' });
  if (!resp.ok) throw new Error('Gameshow não encontrado: ' + id);
  try {
    return { dados: await resp.json(), origem: 'pasta' };
  } catch (erro) {
    throw new Error(`O arquivo gameshows/${id}/gameshow.json tem um erro de formatação (JSON inválido): ${erro.message}`);
  }
}

/** Carrega as mídias guardadas no navegador para que urlMidia() as encontre. */
export async function prepararMidiasLocais(id) {
  const lista = await banco.listarMidiasNavegador(id);
  registrarMidiasLocais(id, lista.map((m) => [m.nome, URL.createObjectURL(m.blob)]));
}

/** Para onde vai um salvamento deste gameshow: 'pasta' ou 'navegador'. */
export async function destinoDoSalvamento(id) {
  if (!(await servidorLocalDisponivel())) return 'navegador';
  return (await banco.lerGameshowNavegador(id)) ? 'navegador' : 'pasta';
}

async function chamarApi(metodo, url, corpo, tipo = 'application/json') {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': tipo },
    body: tipo === 'application/json' ? JSON.stringify(corpo) : corpo,
  });
  const resposta = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(resposta.erro || `Erro ${r.status} ao falar com o servidor local.`);
  return resposta;
}

/** Salva o JSON de um gameshow. Devolve o destino usado. */
export async function salvar(id, dados, destino = null) {
  destino ||= await destinoDoSalvamento(id);
  if (destino === 'pasta') await chamarApi('PUT', `api/gameshows/${encodeURIComponent(id)}`, dados);
  else await banco.salvarGameshowNavegador(id, dados);
  return destino;
}

/** Cria um gameshow novo. */
export async function criar(id, dados, destino) {
  const existentes = await listarTodos({ incluirOcultos: true });
  if (existentes.some((g) => g.id === id)) throw new Error('Já existe um gameshow com o nome de pasta "' + id + '".');
  if (destino === 'pasta') await chamarApi('POST', 'api/gameshows', { id, dados });
  else await banco.salvarGameshowNavegador(id, dados);
}

/** Grava na pasta do projeto um gameshow que hoje só existe no navegador. */
export async function criarNaPasta(id, dados) {
  await chamarApi('POST', 'api/gameshows', { id, dados });
}

/** Mídias guardadas no navegador: [{ nome, blob }] */
export function midiasDoNavegador(id) {
  return banco.listarMidiasNavegador(id);
}

/** Transforma um nome de arquivo qualquer em um nome seguro ("Foto Legal!.PNG" → "foto-legal.png"). */
export function nomeArquivoSeguro(nome) {
  const ponto = nome.lastIndexOf('.');
  const base = (ponto > 0 ? nome.slice(0, ponto) : nome).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'arquivo';
  const ext = ponto > 0 ? nome.slice(ponto + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  return ext ? `${base}.${ext}` : base;
}

/** Lista os nomes das mídias de um gameshow (da pasta e do navegador). */
export async function listarMidias(id) {
  const [todos, doNavegador] = await Promise.all([listarTodos(), banco.listarMidiasNavegador(id)]);
  const daPasta = todos.find((g) => g.id === id)?.midias || [];
  return [...new Set([...daPasta, ...doNavegador.map((m) => m.nome)])].sort();
}

/** Envia um arquivo de mídia. Devolve o caminho para o JSON ("media/nome.ext"). */
export async function enviarMidia(id, blob, nomeDesejado, destino = null) {
  destino ||= await destinoDoSalvamento(id);
  const nome = nomeArquivoSeguro(nomeDesejado);
  if (destino === 'pasta') {
    await chamarApi('POST', `api/gameshows/${encodeURIComponent(id)}/media?nome=${encodeURIComponent(nome)}`, blob, 'application/octet-stream');
  } else {
    await banco.salvarMidiaNavegador(id, nome, blob);
    await prepararMidiasLocais(id);
  }
  return 'media/' + nome;
}

export async function apagarMidia(id, nome) {
  if ((await destinoDoSalvamento(id)) === 'pasta') {
    await chamarApi('DELETE', `api/gameshows/${encodeURIComponent(id)}/media/${encodeURIComponent(nome)}`);
  }
  await banco.apagarMidiaNavegador(id, nome);
  await prepararMidiasLocais(id);
}

/** Apaga a versão do navegador (volta à da pasta, se existir). */
export function apagarDoNavegador(id) {
  return banco.apagarGameshowNavegador(id);
}

/** Baixa o conteúdo (Blob) de uma mídia do gameshow, venha de onde vier. */
export async function baixarMidia(id, nome) {
  const local = (await banco.listarMidiasNavegador(id)).find((m) => m.nome === nome);
  if (local) return local.blob;
  const r = await fetch(`gameshows/${encodeURIComponent(id)}/media/${encodeURIComponent(nome)}`);
  if (!r.ok) throw new Error('Não achei a mídia ' + nome);
  return r.blob();
}
