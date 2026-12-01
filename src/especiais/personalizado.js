// Especial "personalizado": só mostra a animação com a SUA mensagem.
// A pontuação continua normal (nada muda). Bom para avisos e regras faladas
// pelo apresentador, ex.: "TODOS RESPONDEM!", "SÓ VALE EM INGLÊS!".
//   "especial": { "tipo": "personalizado", "titulo": "TODOS RESPONDEM!", "subtitulo": "Quem errar não perde nada" }
export default {
  nome: 'personalizado',
  rotulo: 'Personalizado (só a mensagem)',
  tituloPadrao: 'SURPRESA!',
  campos: [
    { nome: 'subtitulo', rotulo: 'Texto menor (opcional)', tipo: 'texto' },
  ],
  async preparar(pergunta, config) {
    return config.titulo ? { etiqueta: config.titulo } : {};
  },
};
