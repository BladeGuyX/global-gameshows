// Especial "dobro": a pergunta vale mais (acerto e erro multiplicados).
//   "especial": { "tipo": "dobro", "multiplicador": 2, "titulo": "PONTOS EM DOBRO!" }
export default {
  nome: 'dobro',
  rotulo: 'Pontos em dobro',
  tituloPadrao: 'PONTOS EM DOBRO!',
  campos: [
    { nome: 'multiplicador', rotulo: 'Multiplicar pontos por', tipo: 'numero', padrao: 2 },
  ],
  async preparar(pergunta, config) {
    const multiplicador = Number(config.multiplicador || 2);
    return { multiplicador, etiqueta: `×${multiplicador}` };
  },
};
