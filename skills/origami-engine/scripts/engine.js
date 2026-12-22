/* Origami Engine | all distances in millimetres, right-handed coordinates */
;(function (root) {
  'use strict'
  const add = (a, b) => a.map((v, i) => v + b[i]),
    sub = (a, b) => a.map((v, i) => v - b[i])
  const mul = (a, k) => a.map((x) => x * k),
    dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
  const len = (a) => Math.hypot(...a),
    dist = (a, b) => len(sub(a, b))
  function unit(a) {
    const d = len(a)
    if (!Number.isFinite(d) || d < 1e-8) throw Error('Degenerate triangle or edge')
    return mul(a, 1 / d)
  }
  const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t))
  const normal = ([a, b, c]) => unit(cross(sub(b, a), sub(c, a)))
  const Z = [0, 0, 1],
    side = (a) => cross(Z, a)
  const bounds = (points) =>
    [0, 1, 2].map((i) => {
      let lo = Infinity,
        hi = -Infinity
      for (const p of points) {
        lo = Math.min(lo, p[i])
        hi = Math.max(hi, p[i])
      }
      return [lo, hi, hi - lo]
    })
  const rotate = (p, u, a) =>
    add(
      add(mul(p, Math.cos(a)), mul(cross(u, p), Math.sin(a))),
      mul(u, dot(u, p) * (1 - Math.cos(a))),
    )
  const colors = ['#F3622E', '#FF903D', '#DD4523', '#FFAD55', '#FAEACA', '#2D292B', '#A63120']
  function fox() {
    const v = [
        [0, 40, 16],
        [0, 9, 38],
        [0, -27, 63],
        [0, -54, 22],
        [0, -3, -34],
      ],
      f = []
    for (const s of [1, -1]) {
      const [a, b, c, d, e, m, h] = [
        [19, 36, 13],
        [51, 27, 5],
        [68, -6, 0],
        [35, -34, 5],
        [29, 4, 27],
        [14, -21, 40],
        [54, 82, 0],
      ].map(([x, y, z]) => v.push([x * s, y, z]) - 1)
      function face(i, j, k, color, mark) {
        f.push({ ids: [i, j, k], color: colors[color], mark })
      }
      face(0, a, 1, 1)
      face(a, e, 1, 0)
      face(a, b, e, 2)
      face(b, c, e, 0)
      face(c, m, e, 4, 'eye')
      face(c, d, m, 3)
      face(d, 3, m, 4)
      face(1, e, m, 1, 'brow')
      face(1, m, 2, 0, 'nose')
      face(2, m, 3, 4, 'chin')
      face(a, h, b, 1, 'ear')
      const back = v.push([s * 33, 31, -8]) - 1
      face(b, h, back, 6)
      face(h, a, back, 0)
      face(4, a, 0, 2)
      face(4, back, a, 0)
      face(4, b, back, 2)
      face(4, c, b, 2)
      face(4, d, c, 0)
      face(4, 3, d, 6)
    }
    return { v, f }
  }
  function gem(n = 6) {
    const v = [
        [0, 62, 0],
        [0, -62, 0],
      ],
      f = []
    for (let i = 0; i < n; i++)
      v.push([52 * Math.cos((i * 2 * Math.PI) / n), 9, 52 * Math.sin((i * 2 * Math.PI) / n)])
    for (let i = 0; i < n; i++) {
      const a = i + 2,
        b = 2 + ((i + 1) % n)
      f.push(
        { ids: [0, a, b], color: ['#46B1AD', '#88D9C9', '#338683'][i % 3] },
        { ids: [1, b, a], color: ['#176575', '#38A8AB', '#237E89'][i % 3] },
      )
    }
    return { v, f }
  }
  function octa() {
    const m = gem(4)
    m.f.forEach((f, i) => (f.color = ['#8398D3', '#455983', '#B8CDEF', '#5369AC'][i % 4]))
    return m
  }
  function obj(text) {
    if (text.length > 2000000) throw Error('OBJ exceeds 2 MB')
    const v = [],
      f = []
    for (const raw of text.split(/\r?\n/)) {
      const [op, ...args] = raw.split('#')[0].trim().split(/\s+/)
      if (op === 'v') {
        const p = args.slice(0, 3).map(Number)
        if (p.length !== 3 || !p.every(Number.isFinite)) throw Error('Invalid vertex')
        v.push(p)
      }
      if (op === 'f') {
        if (args.length !== 3) throw Error('Triangulate OBJ faces first')
        const ids = args.map((a) => {
          const i = Number(a.split('/')[0])
          if (!Number.isInteger(i) || !i || i > v.length || i < -v.length)
            throw Error('Invalid OBJ index')
          return i < 0 ? v.length + i : i - 1
        })
        f.push({ ids, color: ['#DED9CD', '#EBE6DD', '#F6F2E8', '#D3CBBB'][f.length % 4] })
      }
    }
    return { v, f }
  }
  // Normalize winding by propagating orientation across the dual graph.
  function mesh(input, size) {
    const { v, f } = input
    if (f.length < 4 || f.length > 240) throw Error('Use 4–240 triangles')
    if (!(size >= 50 && size <= 240)) throw Error('Size outside 50–240 mm')
    const box = bounds(f.flatMap((face) => face.ids.map((i) => v[i])))
    const scale = size / Math.max(...box.map((b) => b[2]))
    const points = v.map((p) => p.map((x, i) => (x - (box[i][0] + box[i][1]) / 2) * scale))
    const faces = f.map((a, i) => ({ ...a, i, ids: [...a.ids], edges: [] }))
    const map = new Map()
    for (const face of faces)
      for (let i = 0; i < 3; i++) {
        const a = face.ids[i],
          b = face.ids[(i + 1) % 3],
          key = [Math.min(a, b), Math.max(a, b)].join('/')
        const edge = { face, a, b, i, length: dist(points[a], points[b]) }
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(edge)
        face.edges.push(edge)
      }
    for (const pair of map.values()) {
      if (pair.length !== 2) throw Error('Expected a closed manifold mesh')
      const [a, b] = pair
      a.twin = b
      b.twin = a
    }
    faces[0].sign = 1
    const q = [faces[0]]
    for (const face of q)
      for (const edge of face.edges) {
        const next = edge.twin.face,
          sign = face.sign * (edge.a === edge.twin.a ? -1 : 1)
        if (!next.sign) {
          next.sign = sign
          q.push(next)
        }
        if (next.sign !== sign) throw Error('Inconsistent surface')
      }
    if (q.length !== faces.length) throw Error('Use one connected shell')
    let volume = 0
    for (const face of faces) {
      face.p = face.ids.map((i) => points[i])
      const [a, b, c] = face.p
      volume += face.sign * dot(a, cross(b, c))
      face.area = len(cross(sub(b, a), sub(c, a))) / 2
    }
    if (!Number.isFinite(volume) || Math.abs(volume) < 1e-4) throw Error('Zero volume')
    for (const face of faces) {
      face.sign *= Math.sign(volume)
      face.n = mul(normal(face.p), face.sign)
      if (face.edges.some((e) => e.length < 5 || (2 * face.area) / e.length < 2))
        throw Error('Tiny facets. Increase size or simplify mesh.')
    }
    return { faces, pairs: [...map.values()], points }
  }
  // Separating axes of convex polygons. Sharing an edge or point is permitted.
  function overlaps(a, b) {
    for (const poly of [a, b])
      for (let i = 0; i < poly.length; i++) {
        const n = side(unit(sub(poly[(i + 1) % poly.length], poly[i])))
        const u = a.map((p) => dot(p, n)),
          v = b.map((p) => dot(p, n))
        if (Math.max(...u) <= Math.min(...v) + 1e-6 || Math.max(...v) <= Math.min(...u) + 1e-6)
          return false
      }
    return true
  }
  function along(edge, pts = edge.face.flat) {
    return [pts[edge.i], pts[(edge.i + 1) % 3]]
  }
  function third(e, a, b, n = Z) {
    const origin = e.face.p[e.i],
      ac = sub(e.face.p[(e.i + 2) % 3], origin)
    const x = dot(ac, unit(sub(e.face.p[(e.i + 1) % 3], origin)))
    const y = ((2 * e.face.area) / e.length) * e.face.sign
    const u = unit(sub(b, a))
    const ps = []
    ps[e.i] = a
    ps[(e.i + 1) % 3] = b
    ps[(e.i + 2) % 3] = add(a, add(mul(u, x), mul(cross(n, u), y)))
    return ps
  }
  function place(e) {
    const [a, b] = along(e)
    return e.a === e.twin.a ? third(e.twin, a, b) : third(e.twin, b, a)
  }
  function angle(e) {
    const a = e.face.n,
      b = e.twin.face.n,
      u = unit(sub(e.face.p[(e.i + 1) % 3], e.face.p[e.i]))
    return Math.atan2(dot(u, cross(a, b)), dot(a, b))
  }
  function fits(polys, pad = 0) {
    const [x, y] = bounds(polys.flat()).map((b) => b[2] + pad)
    return Math.min(x, y) <= 188 && Math.max(x, y) <= 256
  }
  function unfold(m, trial) {
    const parts = []
    let seed = trial
    const score = (e) => e.length * (trial ? 1 + e.weight : 1)
    for (const e of m.pairs.flat()) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      e.weight = seed / 2147483648
    }
    for (const start of [...m.faces].sort((a, b) => b.area - a.area)) {
      if (start.part) continue
      const edge = start.edges[0]
      start.flat = third(edge, [0, 0, 0], [edge.length, 0, 0])
      const part = { faces: [start], polys: [start.flat], num: parts.length + 1 }
      start.part = part
      parts.push(part)
      const frontier = [...start.edges]
      while (frontier.length) {
        frontier.sort((a, b) => score(a) - score(b))
        const e = frontier.pop(),
          next = e.twin.face
        if (next.part) continue
        const tri = place(e)
        if (!fits([...part.polys, tri], 13) || part.polys.some((p) => overlaps(p, tri))) continue
        e.hinge = e.twin.hinge = true
        next.parent = e
        next.part = part
        next.flat = tri
        part.faces.push(next)
        part.polys.push(tri)
        frontier.push(...next.edges)
      }
    }
    return parts
  }
  function tab(e, h, taper) {
    const [a, b] = along(e),
      u = unit(sub(b, a)),
      v = mul(side(u), -h * e.face.sign)
    const s = mul(u, Math.min(e.length * 0.43, h * taper))
    return [a, add(add(a, v), s), add(sub(b, s), v), b]
  }
  function inside(p, triangle) {
    const s = normal(triangle)[2]
    return triangle.every(
      (a, i) => dot(side(sub(triangle[(i + 1) % 3], a)), sub(p, a)) * s >= -1e-6,
    )
  }
  function seams(m) {
    let count = 0,
      loose = 0
    for (const pair of m.pairs.sort((a, b) => a[0].length - b[0].length)) {
      if (pair[0].hinge) continue
      count++
      for (const e of pair) e.seam = count
      let done = false
      search: for (const h of [5, 4, 3, 2.3])
        for (const t of [0.65, 1.2, 2, 4, 8])
          for (const e of pair) {
            if (h > e.length * 0.44) continue
            const flap = tab(e, h, t),
              polys = e.face.part.polys
            if (
              inside(flap[1], place(e)) &&
              inside(flap[2], place(e)) &&
              !polys.some((p) => overlaps(p, flap))
            ) {
              e.flap = flap
              polys.push(flap)
              done = true
              break search
            }
          }
      if (!done) loose++
    }
    return { count, loose }
  }
  // Largest-first free rectangles. Rotate whole islands only, never reflect them.
  function pack(parts) {
    const sheets = []
    for (const part of parts) {
      const [x, y] = bounds(part.polys.flat())
      part.x = x
      part.y = y
    }
    for (const p of [...parts].sort((a, b) => b.x[2] * b.y[2] - a.x[2] * a.y[2])) {
      let best
      for (let i = 0; i <= sheets.length && !best; i++) {
        if (!sheets[i]) sheets.push({ free: [[10, 19, 190, 258]], parts: [] })
        const sheet = sheets[i]
        for (const rect of sheet.free)
          for (const turn of [false, true]) {
            const w = (turn ? p.y : p.x)[2] + 2,
              h = (turn ? p.x : p.y)[2] + 2
            const score = Math.min(rect[2] - w, rect[3] - h)
            if (score >= 0 && (!best || score < best.score))
              best = { sheet, rect, turn, w, h, score, i }
          }
        if (!best && sheet.parts.length === 0) throw Error('Part exceeds A4. Reduce size.')
      }
      const { sheet, rect, turn, w, h, i } = best,
        [x, y, W, H] = rect
      sheet.free.splice(sheet.free.indexOf(rect), 1, [x + w, y, W - w, h], [x, y + h, W, H - h])
      sheet.parts.push(p)
      p.page = i
      p.map = ([a, b]) =>
        turn ? [x + p.y[1] - b, y + a - p.x[0], 0] : [x + a - p.x[0], y + b - p.y[0], 0]
    }
    for (const sheet of sheets) {
      const pts = sheet.parts.flatMap((p) => p.polys.flat().map(p.map))
      const [x, y] = bounds(pts),
        shift = [105 - (x[0] + x[1]) / 2, 148.5 - (y[0] + y[1]) / 2, 0]
      for (const p of sheet.parts) {
        const base = p.map
        p.map = (q) => add(base(q), shift)
      }
    }
    return sheets
  }
  function attempt(model, size, trial) {
    const m = mesh(model, size),
      parts = unfold(m, trial),
      join = seams(m),
      sheets = pack(parts)
    return { ...m, parts, join, sheets, size }
  }
  // Compare alternative spanning forests, preferring complete tab sets.
  function build(model, size = 180) {
    let best,
      cost = Infinity
    for (let trial = 0; trial < (model.f.length <= 60 ? 24 : 1); trial++) {
      const b = attempt(model, size, trial)
      const score = b.join.loose * 100 + b.sheets.length * 6 + b.parts.length
      if (score < cost) {
        best = b
        cost = score
      }
      if (!b.join.loose && b.sheets.length === 1) break
    }
    return best
  }
  // Apply a rigid root motion, then propagate signed dihedral angles down each tree.
  function pose(book, t) {
    const frames = []
    for (const part of book.parts) {
      const first = part.faces[0],
        flat = first.flat.map(part.map)
      const a = unit(sub(flat[1], flat[0])),
        b = unit(sub(first.p[1], first.p[0]))
      const axis = cross(Z, first.n),
        u = len(axis) > 1e-7 ? unit(axis) : [1, 0, 0]
      const pitch = Math.atan2(len(axis), dot(Z, first.n))
      const aa = rotate(a, u, pitch)
      const twist = Math.atan2(dot(first.n, cross(aa, b)), dot(aa, b))
      const rot = (p) => rotate(rotate(p, Z, t * twist), u, pitch * t)
      const origin = mix(
        add(flat[0], [(part.page - (book.sheets.length - 1) / 2) * 220 - 105, -148, 0]),
        first.p[0],
        t,
      )
      frames[first.i] = { p: flat.map((v) => add(origin, rot(sub(v, flat[0])))), n: rot(Z) }
      for (const face of part.faces.slice(1)) {
        const e = face.parent,
          parent = frames[e.face.i]
        const [x, y] = along(e, parent.p)
        const n = rotate(parent.n, unit(sub(y, x)), angle(e) * t)
        const p = e.a === e.twin.a ? third(e.twin, x, y, n) : third(e.twin, y, x, n)
        frames[face.i] = { p, n }
      }
    }
    return frames
  }
  function art(face, [a, b, c]) {
    const marks = []
    const poly = (color, ...pts) => marks.push({ color, p: pts })
    const ink = '#27242A'
    if (face.mark === 'ear')
      poly(ink, mix(a, b, 0.16), mix(b, mix(a, c, 0.5), 0.22), mix(c, b, 0.16), mix(a, c, 0.56))
    if (face.mark === 'eye') {
      const l = mix(c, b, 0.48),
        r = mix(c, a, 0.48)
      poly(ink, c, r, mix(l, r, 0.46), l)
      poly('#FFCB50', mix(c, l, 0.26), mix(c, r, 0.63), mix(l, r, 0.29))
    }
    if (face.mark === 'brow') poly(ink, b, mix(b, a, 0.42), mix(b, c, 0.48))
    if (face.mark === 'nose') poly(ink, c, mix(c, b, 0.59), mix(c, a, 0.25))
    if (face.mark === 'chin') poly(ink, a, mix(a, b, 0.59), mix(a, c, 0.14))
    return marks
  }
  function svg(book, page, highlight = 0, numbered = true) {
    const out = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="Arial,sans-serif">',
    ]
    const xy = (p) =>
      p
        .slice(0, 2)
        .map((x) => x.toFixed(3))
        .join(',')
    const poly = (p, color) =>
      out.push('<polygon points="' + p.map(xy).join(' ') + '" fill="' + color + '"/>')
    function line(a, b, dash = '') {
      out.push(
        '<line x1="' +
          a[0] +
          '" y1="' +
          a[1] +
          '" x2="' +
          b[0] +
          '" y2="' +
          b[1] +
          '" stroke="#302927" stroke-width="' +
          (dash ? 0.19 : 0.27) +
          '" stroke-dasharray="' +
          (dash || 'none') +
          '"/>',
      )
    }
    function text(x, y, s, size = 2.6, rotate = 0) {
      out.push(
        '<text transform="translate(' +
          x +
          ' ' +
          y +
          ') rotate(' +
          rotate +
          ')" text-anchor="middle" dominant-baseline="central" font-weight="bold" font-size="' +
          size +
          '" stroke="#fff" stroke-width=".6" paint-order="stroke" fill="#292524">' +
          s +
          '</text>',
      )
    }
    const faces = book.sheets[page].parts.flatMap((s) => s.faces)
    const map = (f, p) => {
      const [x, y] = f.part.map(p)
      return [x, 297 - y, 0]
    }
    for (const f of faces) {
      const pts = f.flat.map((p) => map(f, p))
      poly(pts, f.color)
      for (const m of art(f, pts)) poly(m.p, m.color)
      for (const e of f.edges)
        if (e.flap)
          poly(
            e.flap.map((p) => map(f, p)),
            '#E8E4DF',
          )
    }
    for (const f of faces)
      for (const e of f.edges) {
        const [a, b] = along(e).map((p) => map(f, p))
        if (e.hinge) {
          if (e.face.i > e.twin.face.i || Math.abs(angle(e)) < 1e-6) continue
          line(a, b, angle(e) * f.sign > 0 ? '2 1' : '.45 .8')
        } else if (e.flap) {
          const p = e.flap.map((q) => map(f, q))
          line(a, b, '2 1')
          for (let i = 0; i < 3; i++) line(p[i], p[i + 1])
        } else line(a, b)
      }
    for (const f of faces)
      for (const e of f.edges)
        if (e.seam && (numbered || e.seam === highlight)) {
          const [a, b] = along(e).map((p) => map(f, p)),
            u = unit(sub(b, a))
          if (e.seam === highlight)
            out.push(
              '<polyline points="' +
                xy(a) +
                ' ' +
                xy(b) +
                '" fill="none" stroke="#0073ff" stroke-width="1.6"/>',
            )
          const center = mix(a, b, 0.5)
          const alt = (f.area * 2) / e.length
          const r = e.flap
            ? mix(center, map(f, mix(e.flap[1], e.flap[2], 0.5)), 0.5)
            : add(center, mul(side(u), -f.sign * Math.min(2.35, alt * 0.26)))
          const theta = (Math.atan2(u[1], u[0]) * 180) / Math.PI
          text(
            r[0],
            r[1],
            e.seam,
            Math.min(2.65, e.length * 0.26, alt * 0.43),
            theta > 90 ? theta - 180 : theta < -90 ? theta + 180 : theta,
          )
        }
    text(40, 11, 'ORIGAMI ENGINE   /   ' + book.size + ' mm', 3.1)
    text(176, 11, 'A4   •   ' + (page + 1) + ' / ' + book.sheets.length + '   •   PRINT 100%', 2.7)
    for (const [x, d, s] of [
      [11, '', 'CUT'],
      [41, '2 1', 'MOUNTAIN'],
      [84, '.45 .8', 'VALLEY'],
    ]) {
      line([x, 285], [x + 10, 285], d)
      text(x + 20, 285, s, 2.2)
    }
    text(136, 285, 'MATCH NUMBERS', 2.2)
    line([175, 285], [195, 285])
    text(185, 282, '20 mm', 2.1)
    return out.join('') + '</svg>'
  }
  const api = {
    inside,
    place,
    fox,
    gem,
    octa,
    obj,
    build,
    pose,
    svg,
    art,
    overlaps,
    angle,
    dist,
    rotate,
    dot,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.Engine = api
})(globalThis)
