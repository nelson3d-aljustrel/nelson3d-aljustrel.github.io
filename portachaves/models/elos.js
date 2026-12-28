// Modelo v3.1.0: Articulado de elos (letras grossas) — junta redonda (elo em anel + pino na cavidade), argola em arco, topo chanfrado.
// Geometria em ../core/junta.js (comum a giratório, elos e coluna). Imprime já montado, deitado, SEM suportes.
import { construirRedondo, paramsRedondo } from '../core/junta.js';
export default {
  id: 'elos', versao: '3.1.0', nome: 'Articulado de elos (letras grossas)', descricao: 'Letras grossas presas por elos redondos enfiados num pino dentro da letra seguinte, como uma corrente. Imprime já montado, sem suportes.',
  maiusculas: true, minChars: 2, maxChars: 12, fontePadrao: 'Archivo Black', textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'eixo', nome: 'Elos, nós e pinos', slot: 2 },
    { id: 'argola', nome: 'Argola em arco', slot: 2 },
  ],
  parametros: paramsRedondo([{ id: 'espaco', nome: 'Espaço entre letras', unidade: 'mm', min: 0.8, max: 4, passo: 0.1, valor: 1.6 }]),
  build(ctx, texto, p) { return construirRedondo(ctx, texto, { ...p, eloTopExtra: 1.12 }, { layout: 'linha', maxChars: 12, gapPadrao: 1.6 }); },
};
