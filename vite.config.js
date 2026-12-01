// Configuração do servidor local (Vite).
// O Vite só serve os arquivos e adiciona a pequena API em servidor/api-gameshows.js,
// usada para listar, ler e salvar gameshows.
import { defineConfig } from 'vite';
import { apiGameshows } from './servidor/api-gameshows.js';

export default defineConfig({
  plugins: [apiGameshows()],
  server: {
    port: 5173,
    watch: {
      // Salvar um gameshow ou enviar mídia NÃO deve recarregar a página no meio do jogo.
      ignored: ['**/gameshows/**'],
    },
  },
});
