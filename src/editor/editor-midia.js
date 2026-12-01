// =====================================================================
// Mídias no editor: escolher um arquivo já enviado, enviar arquivos
// novos, ver prévias e apagar.
// =====================================================================
import { el } from '../app.js';
import { urlMidia } from '../carregador.js';
import { abrirModal, confirmar, avisar } from '../componentes/modal.js';
import { listarMidias, enviarMidia, apagarMidia, nomeArquivoSeguro } from '../armazem-gameshows.js';

const EXT = {
  imagem: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'bmp'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'],
  video: ['mp4', 'webm', 'mov', 'm4v'],
};

export function tipoDoArquivo(nome) {
  const ext = String(nome).split('.').pop().toLowerCase();
  return Object.keys(EXT).find((t) => EXT[t].includes(ext)) || 'outro';
}

function combina(nome, aceita) {
  if (!aceita) return true;
  const t = tipoDoArquivo(nome);
  return (aceita.startsWith('image') && t === 'imagem') || (aceita.startsWith('audio') && t === 'audio') || (aceita.startsWith('video') && t === 'video');
}

/** Prévia pequena de uma mídia (imagem, ou ícone + player para áudio/vídeo). */
export function previaMidia(gameshowId, caminho, { controles = true } = {}) {
  const url = urlMidia(gameshowId, caminho);
  const tipo = tipoDoArquivo(caminho);
  if (tipo === 'imagem') return el('img', { class: 'previa-midia', src: url, alt: '', loading: 'lazy' });
  if (tipo === 'audio') return controles ? el('audio', { class: 'previa-midia-audio', src: url, controls: true, preload: 'none' }) : el('span', { class: 'previa-icone' }, '🎵');
  if (tipo === 'video') return controles ? el('video', { class: 'previa-midia', src: url, controls: true, preload: 'metadata' }) : el('span', { class: 'previa-icone' }, '🎬');
  return el('span', { class: 'previa-icone' }, '📄');
}

/** Abre o seletor de arquivos do computador e envia. Devolve os caminhos enviados. */
export function enviarArquivos(gameshowId, { aceita = '', multiplos = false } = {}) {
  return new Promise((resolver) => {
    const input = el('input', { type: 'file', accept: aceita, multiple: multiplos, style: { display: 'none' } });
    document.body.append(input);
    input.addEventListener('change', async () => {
      const arquivos = [...input.files];
      input.remove();
      const existentes = await listarMidias(gameshowId);
      const enviados = [];
      for (const arquivo of arquivos) {
        const nome = nomeArquivoSeguro(arquivo.name);
        if (existentes.includes(nome) && !(await confirmar(`Já existe um arquivo "${nome}". Substituir?`, { sim: 'Substituir' }))) continue;
        try {
          enviados.push(await enviarMidia(gameshowId, arquivo, nome));
        } catch (erro) {
          await avisar('Não consegui enviar "' + arquivo.name + '": ' + erro.message, 'Erro no envio');
        }
      }
      resolver(enviados);
    });
    input.addEventListener('cancel', () => { input.remove(); resolver([]); });
    input.click();
  });
}

/**
 * Janela para escolher uma mídia do gameshow (ou enviar uma nova).
 * Devolve "media/arquivo.ext", ou null se cancelou.
 */
export async function escolherMidia(gameshowId, { aceita = '', atual = null } = {}) {
  const grade = el('div', { class: 'grade-midias' });
  let modal;

  async function desenhar() {
    const nomes = (await listarMidias(gameshowId)).filter((n) => combina(n, aceita));
    grade.replaceChildren(
      el('button', { class: 'item-midia enviar', onclick: async () => {
        const enviados = await enviarArquivos(gameshowId, { aceita });
        if (enviados.length) modal.fechar(enviados[0]);
      } }, el('span', { class: 'previa-icone' }, '⬆'), el('span', {}, 'Enviar arquivo do computador')),
      ...nomes.map((nome) => el('button', {
        class: 'item-midia' + ('media/' + nome === atual ? ' atual' : ''),
        onclick: () => modal.fechar('media/' + nome),
      }, previaMidia(gameshowId, 'media/' + nome, { controles: false }), el('span', { class: 'item-midia-nome' }, nome))),
    );
    if (!nomes.length) grade.append(el('p', { class: 'vazio' }, 'Nenhum arquivo deste tipo ainda. Envie um!'));
  }

  modal = abrirModal({
    titulo: 'Escolher arquivo',
    classe: 'modal-largo',
    conteudo: el('div', {}, el('p', { class: 'campo-ajuda' }, 'Os arquivos ficam na pasta media/ deste gameshow.'), grade),
    botoes: [{ texto: 'Cancelar', valor: null }],
  });
  await desenhar();
  return modal.resultado;
}

/** Procura em quais perguntas um arquivo é usado. */
function ondeUsado(dados, caminho) {
  const usos = [];
  const olhar = (p, onde) => {
    if (!p) return;
    if (p.midia === caminho || p.respostaMidia === caminho || (p.itens || []).some((i) => i.midia === caminho)) usos.push(onde);
  };
  (dados.categorias || []).forEach((c) => (c.perguntas || []).forEach((p, i) => olhar(p, `${c.nome} (linha ${i + 1})`)));
  olhar(dados.final, 'Pergunta final');
  if (dados.tema?.fundo === caminho) usos.push('Fundo do tema');
  for (const [som, arq] of Object.entries(dados.sons || {})) if (arq === caminho) usos.push('Som: ' + som);
  return usos;
}

/** Aba "Mídias": lista tudo, envia vários e apaga. */
export function painelMidias(gameshowId, dados) {
  const raiz = el('div', { class: 'painel-midias' });
  async function desenhar() {
    const nomes = await listarMidias(gameshowId);
    raiz.replaceChildren(
      el('div', { class: 'painel-midias-topo' },
        el('button', { class: 'botao principal', onclick: async () => { await enviarArquivos(gameshowId, { multiplos: true }); desenhar(); } }, '⬆ Enviar arquivos'),
        el('span', { class: 'campo-ajuda' }, `${nomes.length} arquivo(s). Imagens, áudios (mp3, wav, ogg) e vídeos (mp4, webm).`),
      ),
      el('div', { class: 'lista-midias' }, nomes.map((nome) => {
        const usos = ondeUsado(dados, 'media/' + nome);
        return el('div', { class: 'linha-midia' },
          el('div', { class: 'linha-midia-previa' }, previaMidia(gameshowId, 'media/' + nome)),
          el('div', { class: 'linha-midia-info' },
            el('code', {}, 'media/' + nome),
            el('small', { class: usos.length ? '' : 'vazio' }, usos.length ? 'Usado em: ' + usos.join(', ') : 'Não usado em nenhuma pergunta'),
          ),
          el('button', { class: 'botao pequeno', onclick: async () => {
            const aviso = usos.length ? ` Ele é usado em: ${usos.join(', ')}.` : '';
            if (!(await confirmar(`Apagar o arquivo "${nome}"?${aviso}`, { sim: 'Apagar', perigo: true }))) return;
            try { await apagarMidia(gameshowId, nome); } catch (erro) { await avisar(erro.message); }
            desenhar();
          } }, '🗑 Apagar'),
        );
      })),
    );
  }
  desenhar();
  return raiz;
}
