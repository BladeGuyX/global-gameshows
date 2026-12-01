// =====================================================================
// Banco do navegador (IndexedDB): guarda gameshows criados/editados no
// site e os arquivos de mídia deles. Fica salvo só NESTE navegador.
//
//   gameshows: chave = id            → { id, dados (o JSON), atualizadoEm }
//   midias:    chave = "id/arquivo"   → { gameshowId, nome, blob }
// =====================================================================

const NOME_BANCO = 'global-gameshows';
let promessaBanco = null;

function abrir() {
  if (!promessaBanco) {
    promessaBanco = new Promise((resolver, rejeitar) => {
      const pedido = indexedDB.open(NOME_BANCO, 1);
      pedido.onupgradeneeded = () => {
        const db = pedido.result;
        if (!db.objectStoreNames.contains('gameshows')) db.createObjectStore('gameshows', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('midias')) {
          const loja = db.createObjectStore('midias', { keyPath: 'chave' });
          loja.createIndex('porGameshow', 'gameshowId');
        }
      };
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rejeitar(pedido.error);
    });
  }
  return promessaBanco;
}

async function operacao(loja, modo, fn) {
  const db = await abrir();
  return new Promise((resolver, rejeitar) => {
    const tx = db.transaction(loja, modo);
    const pedido = fn(tx.objectStore(loja));
    tx.oncomplete = () => resolver(pedido?.result);
    tx.onerror = () => rejeitar(tx.error);
    tx.onabort = () => rejeitar(tx.error || new Error('Operação cancelada (sem espaço?)'));
  });
}

// ---------- Gameshows ----------
export function listarGameshowsNavegador() {
  return operacao('gameshows', 'readonly', (l) => l.getAll()).catch(() => []);
}
export function lerGameshowNavegador(id) {
  return operacao('gameshows', 'readonly', (l) => l.get(id)).catch(() => null);
}
export function salvarGameshowNavegador(id, dados) {
  return operacao('gameshows', 'readwrite', (l) => l.put({ id, dados, atualizadoEm: Date.now() }));
}
export async function apagarGameshowNavegador(id) {
  await operacao('gameshows', 'readwrite', (l) => l.delete(id));
  for (const m of await listarMidiasNavegador(id)) await apagarMidiaNavegador(id, m.nome);
}

// ---------- Mídias ----------
export function listarMidiasNavegador(gameshowId) {
  return operacao('midias', 'readonly', (l) => l.index('porGameshow').getAll(gameshowId)).catch(() => []);
}
export function salvarMidiaNavegador(gameshowId, nome, blob) {
  return operacao('midias', 'readwrite', (l) => l.put({ chave: `${gameshowId}/${nome}`, gameshowId, nome, blob }));
}
export function apagarMidiaNavegador(gameshowId, nome) {
  return operacao('midias', 'readwrite', (l) => l.delete(`${gameshowId}/${nome}`));
}
