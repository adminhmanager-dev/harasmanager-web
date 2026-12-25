// WEB-042: corta el build si algún chunk de la carga inicial (los que referencia dist/index.html)
// pasa de 500 kB. Los chunks a demanda (`lazy`, `import()`) no cuentan.
import { readFileSync, statSync } from 'node:fs'

const LIMITE_KB = 500
const html = readFileSync('dist/index.html', 'utf8')
const iniciales = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
if (iniciales.length === 0) throw new Error('dist/index.html no referencia ningún chunk: ¿cambió el build?')

const pesos = iniciales.map((archivo) => ({ archivo, kb: statSync(`dist/${archivo}`).size / 1000 }))
const total = pesos.reduce((suma, p) => suma + p.kb, 0)
console.log(`Carga inicial: ${total.toFixed(0)} kB en ${pesos.length} chunks (máximo ${LIMITE_KB} kB cada uno).`)

const excedidos = pesos.filter((p) => p.kb > LIMITE_KB)
for (const { archivo, kb } of excedidos) console.error(`✗ ${archivo}: ${kb.toFixed(0)} kB`)
if (excedidos.length > 0) process.exit(1)
