'use strict'
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const E = Engine,
  canvas = $('canvas'),
  ctx = canvas.getContext('2d')
let cn = navigator.language.startsWith('zh'),
  book,
  name = '',
  model = 0,
  page = 0,
  flat = false
let seam = 0,
  numbered = true
let zoom = 1,
  yaw = -0.26,
  pitch = 0.08,
  drag,
  playing = false,
  dir = -1,
  last = 0,
  dirty = true
const t = (a, b) => (cn ? a : b)
const models = [E.fox(), E.gem(), E.octa()]
const names = () => [
  t('机械灵狐', 'Mecha Fox'),
  t('六棱晶石', 'Hex Crystal'),
  t('八面体', 'Octahedron'),
  name,
]
function labels() {
  document.documentElement.lang = cn ? 'zh' : 'en'
  $('#lang').textContent = cn ? 'EN' : '中文'
  for (const e of all('[data-en]')) {
    if (!e.dataset.zh) e.dataset.zh = e.textContent
    e.textContent = cn ? e.dataset.zh : e.dataset.en
  }
  $('h1').textContent = names()[model]
  $('#badge').textContent =
    ['01 / VULPES', '02 / QUARTZ', '03 / OCTA', '04 / CUSTOM'][model] +
    '   +   ' +
    t('拖动旋转', 'DRAG TO ROTATE')
  $('#mm').textContent = book.size + ' mm'
  $('#counts').replaceChildren()
  const stats = [
    [book.faces.length, t('三角面', 'Facets')],
    [book.join.count, t('接缝', 'Seams')],
    [book.sheets.length, t('纸张 · A4', 'A4 sheets')],
  ]
  for (const [value, label] of stats) {
    const d = document.createElement('div'),
      v = document.createElement('strong')
    v.textContent = value
    d.append(v, label)
    $('#counts').append(d)
  }
  $('#note').textContent = t(
    '单面 A4，按实际大小打印。建议使用 160–200 g/m² 卡纸。',
    'Print single-sided at 100% on A4. Try 160–200 gsm cardstock.',
  )
  $('#guide').textContent = t(
    '先检查标尺是否为 20 毫米。沿实线剪下，灰色粘贴边要保留。纸张彩面朝上，长虚线折成山峰，点线折成谷底。预折后把同号边对齐，灰边粘在内侧。先做耳朵和口鼻，最后封背。无灰边的接缝可用窄纸条从内侧连接。动画展示折痕运动，不代表实际粘合顺序。',
    'Check the 20 mm scale. Cut solid lines, keeping grey tabs. With ink facing up, fold dashes into ridges and dots into valleys. Join matching numbers with tabs inside. For the fox, form the ears and snout first, then close the back. Bridge any missing tabs with paper strips. The animation illustrates hinges, not glue order.',
  )
  $('#status').textContent = book.join.loose
    ? book.join.loose + t(' 条接缝需用纸条连接。', ' seams need separate paper strips.')
    : ''
  all('#models button').forEach((b, i) => b.classList.toggle('on', model === i))
  const menu = $('#find')
  menu.replaceChildren(new Option(t('查找接缝', 'Find seam'), '0'))
  for (const [e, f] of book.pairs)
    if (e.seam) {
      const pages = [...new Set([e.face.part.page + 1, f.face.part.page + 1])].sort((a, b) => a - b)
      menu.add(new Option('#' + e.seam + ' · P' + pages.join(' / P'), e.seam))
    }
  menu.value = seam
  showSheet()
}
function showSheet() {
  $('#paper').innerHTML = E.svg(book, page, seam, numbered)
  $('#page').textContent = page + 1 + ' / ' + book.sheets.length
  $('#prev').disabled = !page
  $('#next').disabled = page === book.sheets.length - 1
  $('#save').textContent =
    t('下载 SVG · 第 ' + (page + 1) + ' 页', 'Download SVG · Page ' + (page + 1)) + ' ↓'
}
function update(which, size) {
  try {
    const next = E.build(models[which], size)
    book = next
    seam = 0
    model = which
    page = 0
    playing = false
    $('#time').value = 1000
    labels()
    home()
  } catch (err) {
    $('#status').textContent = err.message
    $('#size').value = book.size
    $('#mm').textContent = book.size + ' mm'
  }
}
function mode(value) {
  flat = value
  playing = false
  $('#model').classList.toggle('on', !flat)
  $('#net').classList.toggle('on', flat)
  for (const el of [canvas, $('.tools'), $('#timeline'), $('#badge')]) el.hidden = flat
  $('#paper').hidden = $('#pages').hidden = !flat
  dirty = true
}
function home() {
  zoom = 1
  yaw = -0.26
  pitch = 0.08
  dirty = true
}
function resize() {
  const d = Math.min(devicePixelRatio, 1.6),
    r = $('#stage').getBoundingClientRect()
  canvas.width = r.width * d
  canvas.height = r.height * d
  canvas.style.width = r.width + 'px'
  canvas.style.height = r.height + 'px'
  dirty = true
}
// Orthographic software rasterizer. A depth buffer keeps the ear and nose facets
// correctly occluded, including intermediate poses with intersecting islands.
function render() {
  const t = Number($('#time').value) / 1000,
    frames = E.pose(book, t)
  const W = canvas.width,
    H = canvas.height
  const view = (p) => E.rotate(E.rotate(p, [0, 1, 0], yaw * t), [1, 0, 0], pitch * t)
  const pts = frames.flatMap((f) => f.p.map(view))
  const range = (i) => {
    const a = pts.map((p) => p[i])
    return [Math.min(...a), Math.max(...a)]
  }
  const [l, r] = range(0),
    [b, a] = range(1)
  const scale = zoom * Math.min((W * 0.78) / (r - l), (H * 0.65) / (a - b), (H * 0.8) / book.size)
  const proj = (p) => {
    const [x, y, z] = view(p)
    return [W / 2 + (x - (l + r) / 2) * scale, H * 0.49 - (y - (b + a) / 2) * scale, z]
  }
  const im = ctx.createImageData(W, H),
    depth = new Float32Array(W * H).fill(-Infinity)
  function triangle(A, B, C, color, light, bias = 0) {
    const [x, y, z] = A,
      dx = B[0] - x,
      dy = B[1] - y,
      ex = C[0] - x,
      ey = C[1] - y
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 0.001) return
    const i0 = Math.max(0, Math.floor(Math.min(x, B[0], C[0]))),
      i1 = Math.min(W - 1, Math.ceil(Math.max(x, B[0], C[0])))
    const j0 = Math.max(0, Math.floor(Math.min(y, B[1], C[1]))),
      j1 = Math.min(H - 1, Math.ceil(Math.max(y, B[1], C[1])))
    const [R, G, D] = color.match(/\w\w/g).map((v) => parseInt(v, 16) * light)
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const u = ((i - x) * ey - (j - y) * ex) / det,
          v = ((j - y) * dx - (i - x) * dy) / det
        if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) continue
        const h = z + (B[2] - z) * u + (C[2] - z) * v + bias,
          k = j * W + i
        if (h < depth[k]) continue
        depth[k] = h
        im.data[k * 4] = R
        im.data[k * 4 + 1] = G
        im.data[k * 4 + 2] = D
        im.data[k * 4 + 3] = 255
      }
  }
  for (const f of book.faces) {
    const frame = frames[f.i],
      p = frame.p.map(proj),
      n = view(frame.n)
    const light = 0.8 + 0.26 * E.dot(n, [-0.45, 0.58, 0.68])
    triangle(...p, n[2] < 0 ? '#DFD8CB' : f.color, n[2] < 0 ? 0.96 : light)
    if (n[2] > 0)
      for (const [layer, m] of E.art(f, p).entries())
        for (let i = 2; i < m.p.length; i++)
          triangle(m.p[0], m.p[i - 1], m.p[i], m.color, light, 0.003 * (layer + 1))
  }
  ctx.putImageData(im, 0, 0)
  if (seam) {
    ctx.save()
    ctx.strokeStyle = '#0073ff'
    ctx.lineWidth = 4
    for (const e of book.pairs.find((pair) => pair[0].seam === seam)) {
      const pts = frames[e.face.i].p
      ctx.beginPath()
      ctx.moveTo(...proj(pts[e.i]).slice(0, 2))
      ctx.lineTo(...proj(pts[(e.i + 1) % 3]).slice(0, 2))
      ctx.stroke()
    }
    ctx.restore()
  }
  if (t > 0.7) {
    ctx.save()
    ctx.globalAlpha = (t - 0.7) * 0.52
    ctx.translate(W * 0.5, H * 0.862)
    ctx.scale(Math.min(W * 0.25, H * 0.23), H * 0.023)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, '#391d0b')
    g.addColorStop(1, '#391d0b00')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  $('#progress').textContent = Math.round(t * 100) + '%'
}
function loop(now) {
  if (playing) {
    const v = Math.min(
      1000,
      Math.max(
        0,
        Number($('#time').value) + dir * Math.max(1, Math.round(Math.min(60, now - last) * 0.27)),
      ),
    )
    $('#time').value = v
    dirty = true
    if (!v || v === 1000) playing = false
  }
  last = now
  if (dirty && !flat) {
    render()
    dirty = false
    $('#play').textContent = playing ? 'Ⅱ' : '▶'
  }
  requestAnimationFrame(loop)
}
$('#play').onclick = () => {
  if (+$('#time').value === 1000) dir = -1
  if (+$('#time').value === 0) dir = 1
  playing = !playing
  dirty = true
}
$('#time').oninput = () => {
  playing = false
  dirty = true
}
$('#lang').onclick = () => {
  cn = !cn
  labels()
}
$('#model').onclick = () => mode(false)
$('#net').onclick = () => mode(true)
$('#prev').onclick = () => {
  page--
  showSheet()
}
$('#next').onclick = () => {
  page++
  showSheet()
}
all('#models button').forEach((el, i) => (el.onclick = () => update(i, +$('#size').value)))
$('#size').oninput = (e) => ($('#mm').textContent = e.target.value + ' mm')
$('#size').onchange = (e) => update(model, +e.target.value)
$('#upload').onclick = () => $('#file').click()
$('#file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    if (file.size > 2000000) throw Error('OBJ exceeds 2 MB')
    const candidate = E.obj(await file.text())
    E.build(candidate, +$('#size').value)
    models[3] = candidate
    name = file.name
    update(3, +$('#size').value)
  } catch (err) {
    $('#status').textContent = err.message
  }
  e.target.value = ''
}
function scale(k) {
  zoom = Math.max(0.35, Math.min(3, zoom * k))
  dirty = true
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY, yaw, pitch]
}
canvas.onpointermove = (e) => {
  if (drag) {
    yaw = drag[2] + (e.clientX - drag[0]) * 0.009
    pitch = drag[3] + (e.clientY - drag[1]) * 0.009
    dirty = true
  }
}
canvas.onpointerup = canvas.onpointercancel = () => (drag = null)
canvas.onwheel = (e) => {
  e.preventDefault()
  scale(Math.exp(-e.deltaY * 0.001))
}
$('#minus').onclick = () => scale(0.8)
$('#plus').onclick = () => scale(1.25)
$('#home').onclick = home
$('#save').onclick = () => {
  const url = URL.createObjectURL(
    new Blob([E.svg(book, page, 0, numbered)], { type: 'image/svg+xml' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'origami-' + book.size + 'mm-' + (page + 1) + '.svg'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
window.onbeforeprint = () =>
  ($('#printArea').innerHTML = book.sheets.map((_, i) => E.svg(book, i, 0, numbered)).join(''))
$('#print').onclick = () => window.print()
$('#find').onchange = (e) => {
  seam = +e.target.value
  if (seam) {
    const pair = book.pairs.find(([a]) => a.seam === seam)
    page = Math.min(...pair.map((edge) => edge.face.part.page))
  }
  showSheet()
  dirty = true
}
$('#nums').onchange = (e) => {
  numbered = e.target.checked
  showSheet()
}
window.onresize = resize
resize()
update(0, 180)
requestAnimationFrame(loop)
