const test = require('node:test')
const assert = require('node:assert/strict')
const E = require('./skills/origami-engine/scripts/engine.js')

for (const [name, m] of [
  ['fox', E.fox()],
  ['crystal', E.gem()],
  ['octa', E.gem(4)],
]) {
  test(name + ' — page bounds, nonoverlap, tabs, edge lengths and final pose', () => {
    for (let size = 100; size <= 220; size += 10) {
      const b = E.build(m, size)
      if (name === 'fox' && size === 180) {
        assert.equal(b.sheets.length, 3)
        assert.equal(b.join.count, 22)
      }
      assert.equal(b.join.loose, 0)
      for (const sheet of b.sheets) {
        const ps = sheet.parts.flatMap((p) => p.polys.map((poly) => poly.map(p.map)))
        for (const [i, poly] of ps.entries()) {
          assert.ok(poly.every(([x, y]) => x >= 9 && x <= 201 && y >= 19 && y <= 278))
          for (const q of ps.slice(i + 1)) assert.ok(!E.overlaps(poly, q))
        }
      }
      for (const [a, c] of b.pairs) {
        if (a.hinge) continue
        assert.equal(a.seam, c.seam)
        assert.equal(Number(!!a.flap) + Number(!!c.flap), 1)
        const e = a.flap ? a : c
        assert.ok(e.flap.every((p) => E.inside(p, E.place(e))))
      }
      for (const t of [0, 0.2, 0.5, 0.85, 1]) {
        const frames = E.pose(b, t)
        for (const f of b.faces) {
          const { p } = frames[f.i]
          for (const e of f.edges) {
            assert.ok(Math.abs(E.dist(p[e.i], p[(e.i + 1) % 3]) - e.length) < 1e-6)
            if (t === 1) assert.ok(E.dist(p[e.i], f.p[e.i]) < 1e-6)
            if (t === 0) assert.ok(Math.abs(p[e.i][2]) < 1e-6)
          }
        }
      }
    }
  })
}
test('OBJ winding repair and negative indices', () => {
  const m = E.obj('v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf -4 -3 -1\nf 1 3 4\nf 2 3 4')
  const b = E.build(m, 100)
  assert.equal(b.faces.length, 4)
  for (const [e] of b.pairs) assert.ok(E.angle(e) * e.face.sign > 0)
})
test('reject open surfaces and invalid input', () => {
  const m = E.fox()
  m.f.pop()
  assert.throws(() => E.build(m), /closed/)
  assert.throws(() => E.obj('f 1 2 3 4'), /Triangulate/)
  assert.throws(() => E.obj('f 0 1 2'), /index/)
  assert.throws(() => E.build(E.fox(), NaN), /Size/)
})
