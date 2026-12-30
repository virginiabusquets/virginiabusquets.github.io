import { leer, revisar, mostrar } from './contenido.mjs';
const { datos, error } = leer();
const r = error ? { errores: [error], avisos: [] } : revisar(datos);
console.log(`\nRevisión del contenido: ${r.errores.length} errores, ${r.avisos.length} avisos`);
mostrar(r);
process.exit(r.errores.length ? 1 : 0);
