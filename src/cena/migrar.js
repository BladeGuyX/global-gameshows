// =====================================================================
// Formato das perguntas em "cena" (itens livres num palco 16:9) e a
// conversão das perguntas no formato antigo (com "tipo").
//
// Este arquivo NÃO usa a página (DOM): dá para usar também no Node.
//
// Uma pergunta:
//   {
//     "pontos": 500, "pontosErro": 0, "timer": 0, "especial": {...},   (opcionais)
//     "grupos": [ { "id": "g1", "nome": "Personagens", "cor": "#2ec4ff" } ],   (caixas de ligar)
//     "itens": [ { "id": "...", "tipo": "texto", "fase": "pergunta", "x": 5, "y": 30, "l": 90, "a": 20, ... } ]
//   }
//
// Posição e tamanho (x, y, l = largura, a = altura) em % do palco.
// "fase": "pergunta" (aparece desde o início) ou "resposta" (aparece ao revelar).
// "esconderAoRevelar": true → item da pergunta que some quando revela.
// Textos aceitam {categoria} e {valor}, que viram o nome da categoria e o valor do quadrado.
// =====================================================================

let contador = 0;
/** Gera um id curto e único para um item. */
export function novoId(prefixo = 'i') {
  contador += 1;
  return `${prefixo}${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 6)}${contador}`;
}

// ---------- Itens prontos (usados no layout padrão e no menu "Adicionar") ----------
export const PRESETS = {
  categoria: () => ({ tipo: 'texto', visual: 'etiqueta', texto: '{categoria}', tamanho: 4.4, alinhamento: 'esquerda', x: 2, y: 3, l: 46, a: 9 }),
  valor: () => ({ tipo: 'texto', visual: 'valor', texto: '{valor}', tamanho: 8, alinhamento: 'direita', x: 70, y: 1.5, l: 28, a: 12 }),
  pergunta: (texto = 'Escreva a pergunta aqui') => ({ tipo: 'texto', visual: 'pergunta', texto, tamanho: 6.4, x: 5, y: 26, l: 90, a: 30 }),
  rotuloResposta: () => ({ tipo: 'texto', visual: 'rotulo-resposta', texto: 'RESPOSTA', tamanho: 3.2, x: 40, y: 66, l: 20, a: 6, fase: 'resposta' }),
  resposta: (texto = 'Resposta') => ({ tipo: 'texto', visual: 'resposta', texto, tamanho: 6, x: 5, y: 73, l: 90, a: 15, fase: 'resposta' }),
};

/** Completa um item com id e fase. */
export function completarItem(item) {
  return { ...item, id: item.id || novoId(), fase: item.fase || 'pergunta' };
}

/** Pergunta nova, já com categoria, valor, pergunta e resposta posicionados. */
export function perguntaPadrao() {
  return {
    itens: [PRESETS.categoria(), PRESETS.valor(), PRESETS.pergunta(), PRESETS.rotuloResposta(), PRESETS.resposta()].map(completarItem),
  };
}

const CAMPOS_ANTIGOS = ['tipo', 'pergunta', 'resposta', 'midia', 'respostaMidia', 'efeito', 'duracaoEfeito', 'zoomInicial', 'zoomFoco', 'inicio', 'fim', 'autoplay', 'alternativas', 'correta'];

/**
 * Converte uma pergunta do formato antigo ({ tipo, pergunta, resposta, midia, ... })
 * para o formato de cena ({ itens: [...] }). Se já tiver "itens", devolve igual.
 */
export function migrarPergunta(p) {
  if (!p || Array.isArray(p.itens)) return p;
  const novo = {};
  for (const [k, v] of Object.entries(p)) if (!CAMPOS_ANTIGOS.includes(k)) novo[k] = v;

  const tipo = p.tipo || 'texto';
  const temMidia = ['imagem', 'audio', 'video', 'multipla_escolha'].includes(tipo) && (p.midia || tipo === 'multipla_escolha');
  const itens = [PRESETS.categoria(), PRESETS.valor()];

  // Texto da pergunta: mais para cima quando há mídia/alternativas embaixo
  if (p.pergunta) {
    const texto = PRESETS.pergunta(p.pergunta);
    if (temMidia) Object.assign(texto, { y: 13, a: 13, tamanho: 5 });
    itens.push(texto);
  }

  // Conteúdo do "tipo" antigo
  if (tipo === 'imagem' && p.midia) {
    itens.push({ tipo: 'imagem', midia: p.midia, x: 25, y: 27, l: 50, a: 40, efeito: p.efeito, duracaoEfeito: p.duracaoEfeito, zoomInicial: p.zoomInicial, zoomFoco: p.zoomFoco });
  } else if (tipo === 'audio' && p.midia) {
    itens.push({ tipo: 'audio', midia: p.midia, x: 20, y: 30, l: 60, a: 32, inicio: p.inicio, fim: p.fim, autoplay: p.autoplay });
  } else if (tipo === 'video' && p.midia) {
    itens.push({ tipo: 'video', midia: p.midia, x: 20, y: 27, l: 60, a: 42, inicio: p.inicio, fim: p.fim, autoplay: p.autoplay });
  } else if (tipo === 'multipla_escolha') {
    let y = 30;
    if (p.midia) { itens.push({ tipo: 'imagem', midia: p.midia, x: 40, y: 27, l: 20, a: 20 }); y = 49; }
    const n = (p.alternativas || []).length;
    itens.push({ tipo: 'multipla', alternativas: p.alternativas || ['', ''], correta: p.correta, colunas: n > 4 ? 3 : 2, tamanho: 3.4, x: 6, y, l: 88, a: p.midia ? 20 : 30 });
  }

  // Resposta
  const yResposta = temMidia ? 70 : 62;
  itens.push({ ...PRESETS.rotuloResposta(), y: yResposta });
  if (p.respostaMidia) {
    itens.push({ tipo: 'imagem', midia: p.respostaMidia, fase: 'resposta', x: 70, y: 58, l: 26, a: 32 });
  }
  if (p.resposta) itens.push({ ...PRESETS.resposta(p.resposta), y: yResposta + 7, l: p.respostaMidia ? 62 : 90, a: 92 - (yResposta + 7) });

  // Remove campos vazios (undefined) de cada item
  novo.itens = itens.map((i) => completarItem(Object.fromEntries(Object.entries(i).filter(([, v]) => v !== undefined && v !== null))));
  return novo;
}

/** Converte todas as perguntas (e a final) de um gameshow. Devolve true se mudou algo. */
export function migrarGameshow(dados) {
  let mudou = false;
  for (const cat of dados?.categorias || []) {
    cat.perguntas = (cat.perguntas || []).map((p) => {
      if (p && !Array.isArray(p.itens)) { mudou = true; return migrarPergunta(p); }
      return p;
    });
  }
  if (dados?.final && !Array.isArray(dados.final.itens)) { dados.final = migrarPergunta(dados.final); mudou = true; }
  return mudou;
}

/** Texto curto que resume a pergunta (para o editor e o histórico). */
export function resumoDaPergunta(p) {
  const textos = (p?.itens || []).filter((i) => i.tipo === 'texto' && i.fase !== 'resposta' && i.texto && !/^\s*\{(categoria|valor)\}\s*$/.test(i.texto));
  return textos.map((i) => i.texto).join(' ').trim();
}

/** Valor numérico de uma linha (texto como "???" vale 0). */
export function numeroDoValor(v) {
  if (typeof v === 'number') return v;
  const t = String(v ?? '').trim().replace(/\./g, '').replace(',', '.');
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : 0;
}

/** true se o valor da linha é texto (ex.: "???"). */
export function valorEhTexto(v) {
  if (typeof v === 'number' || v === undefined || v === null || v === '') return false;
  const t = String(v).trim().replace(/\./g, '').replace(',', '.');
  return !Number.isFinite(Number(t));
}
