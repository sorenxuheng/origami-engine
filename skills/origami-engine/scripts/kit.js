#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const E = require('./engine.js')
function create(source, size, out) {
  const presets = { fox: E.fox, crystal: E.gem, octa: E.octa }
  const mesh = Object.hasOwn(presets, source)
    ? presets[source]()
    : E.obj(fs.readFileSync(source, 'utf8'))
  const book = E.build(mesh, size)
  const frames = E.pose(book, 1)
  const error = Math.max(
    ...book.faces.flatMap((f) => f.p.map((p, i) => E.dist(p, frames[f.i].p[i]))),
  )
  if (!(error < 1e-5)) throw Error('Reconstruction failed')
  const seams = book.pairs
    .filter(([e]) => e.seam)
    .map(([a, b]) => ({
      id: a.seam,
      pages: [a.face.part.page + 1, b.face.part.page + 1],
      tabPage: a.flap ? a.face.part.page + 1 : b.flap ? b.face.part.page + 1 : null,
    }))
  const summary = {
    sizeMM: size,
    faces: book.faces.length,
    pages: book.sheets.length,
    pieces: book.parts.length,
    stripJoins: book.join.loose,
    maxErrorMM: error,
    seams,
  }
  fs.mkdirSync(out)
  book.sheets.forEach((_, i) =>
    fs.writeFileSync(path.join(out, 'sheet-' + (i + 1) + '.svg'), E.svg(book, i)),
  )
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary))
}
try {
  const [source, mm, folder] = process.argv.slice(2)
  if (!folder) throw Error('Usage: node kit.js fox|crystal|octa|model.obj 180 new-folder')
  create(source, Number(mm), folder)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
