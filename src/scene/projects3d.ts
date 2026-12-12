import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * Live 3D pictures of the three projects, drawn in the empty half of the pinned gallery.
 * One renderer, three scenes in one world. `setProgress(f)` takes the gallery position in cards
 * (0 = PermissionGuard centred, 1 = glassbox, 2 = EastWire); between two cards the outgoing scene
 * scatters and turns away while the next one assembles.
 */

type Part = { group: THREE.Group; mats: Array<{ m: THREE.Material & { opacity: number }; base: number }>; tick: (t: number, dt: number, vis: number) => void; fit?: { centre: THREE.Vector3; radius: number }; labels?: Label[]; tiltMax?: number }
// a word pinned to a point in the scene; `facing` hides it when its point turns away (the back of the globe)
type Label = { obj: THREE.Object3D; text: string | (() => string); tone?: 'ink' | 'tint' | 'red'; facing?: THREE.Object3D; side?: 'l' | 'r' | 'b' }
const anchor = (parent: THREE.Object3D, x: number, y: number, z: number) => {
  const o = new THREE.Object3D()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))

function track<T extends THREE.Material & { opacity: number }>(mats: Part['mats'], m: T, base = m.opacity): T {
  m.transparent = true
  mats.push({ m, base })
  return m
}

// ---------- 01 PermissionGuard: requests stream into a gate; allowed ones are written to a hash chain ----------
function permissionGuard(): Part {
  const group = new THREE.Group()
  const mats: Part['mats'] = []
  const GREEN = new THREE.Color('#2fb877')
  const RED = new THREE.Color('#ef4f6b')
  const AMBER = new THREE.Color('#f2b43c')
  const INK = new THREE.Color('#1c1b18')

  // the gate: a thick hexagonal ring standing in the stream
  const ringGeo = new THREE.TorusGeometry(1.05, 0.11, 18, 6)
  const ringMat = track(mats, new THREE.MeshStandardMaterial({ color: '#1f8a57', roughness: 0.35, metalness: 0.15 }), 1)
  const ring = new THREE.Mesh(ringGeo, ringMat)
  ring.rotation.y = Math.PI / 2
  ring.rotation.x = Math.PI / 6
  group.add(ring)
  const innerMat = track(mats, new THREE.MeshBasicMaterial({ color: '#7ee2a8', side: THREE.DoubleSide, opacity: 0.16 }), 0.16)
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.98, 6), innerMat)
  inner.rotation.copy(ring.rotation)
  group.add(inner)
  // scanning line on the gate
  const scanMat = track(mats, new THREE.MeshBasicMaterial({ color: '#7ee2a8', opacity: 0.85 }), 0.85)
  // it sweeps across the gate's face, in the gate's own (unspun) plane
  const scanPivot = new THREE.Group()
  scanPivot.rotation.set(ring.rotation.x, ring.rotation.y, 0)
  const scan = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.03, 0.02), scanMat)
  scanPivot.add(scan)
  group.add(scanPivot)

  // the policy rules orbiting the gate
  const ruleMat = track(mats, new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.6 }), 1)
  const rules: THREE.Mesh[] = []
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.26), ruleMat)
    group.add(r)
    rules.push(r)
  }

  // the audit log: a hash-chained column of blocks on the far side
  const blockGeo = new THREE.BoxGeometry(0.5, 0.2, 0.34)
  const blockMat = track(mats, new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.5 }), 1)
  const edgeMat = track(mats, new THREE.LineBasicMaterial({ color: INK, opacity: 0.45 }), 0.45)
  const chain = new THREE.Group()
  chain.position.set(2.15, -0.9, 0)
  chain.scale.setScalar(1.2)
  group.add(chain)
  const blocks: THREE.Object3D[] = []
  const stripes: THREE.MeshBasicMaterial[] = []
  const addBlock = () => {
    const b = new THREE.Group()
    b.add(new THREE.Mesh(blockGeo, blockMat))
    b.add(new THREE.LineSegments(new THREE.EdgesGeometry(blockGeo), edgeMat))
    const sm = track(mats, new THREE.MeshBasicMaterial({ color: stripes.length % 3 === 1 ? RED : GREEN }), 1)
    stripes.push(sm)
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.505, 0.04, 0.345), sm))
    chain.add(b)
    blocks.push(b)
  }
  for (let i = 0; i < 7; i++) addBlock()
  const linkMat = track(mats, new THREE.LineBasicMaterial({ color: '#1f8a57', opacity: 0.7 }), 0.7)
  const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 0.2, 0)])
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Line(linkGeo, linkMat)
    blocks[i].add(l)
  }

  // the stream of requests
  type Req = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; t: number; verdict: 0 | 1 | 2; lane: THREE.Vector3; hold: number }
  const reqGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18)
  const reqs: Req[] = []
  const spawn = (r?: Req) => {
    const verdict = (Math.random() < 0.62 ? 0 : Math.random() < 0.55 ? 1 : 2) as 0 | 1 | 2
    const mat = r?.mat ?? track(mats, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, emissive: '#000000' }), 1)
    const mesh = r?.mesh ?? new THREE.Mesh(reqGeo, mat)
    if (!r) {
      mesh.userData.noShadow = true
      group.add(mesh)
    }
    const q: Req = { mesh, mat, t: r ? 0 : Math.random(), verdict, lane: new THREE.Vector3(0, rand(-0.55, 0.55), rand(-0.5, 0.5)), hold: 0 }
    mat.color.set('#1c1b18') // ink until the gate gives its verdict
    return q
  }
  for (let i = 0; i < 18; i++) reqs.push(spawn())

  let pulse = 0
  let head = 0
  const landed = new THREE.Color(GREEN)
  const lastY: number[] = []
  const tick = (t: number, dt: number, vis: number) => {
    ring.rotation.z = t * 0.25
    inner.rotation.z = t * 0.25
    const sy = Math.sin(t * 2.2) * 0.85
    scan.position.y = sy
    scan.scale.x = Math.sqrt(Math.max(0.02, 1 - (sy / 1.0) ** 2)) // stays inside the ring
    rules.forEach((r, i) => {
      const a = t * 0.6 + (i * Math.PI * 2) / 3
      r.position.set(Math.sin(a) * 0.35, Math.cos(a) * 1.2, Math.cos(a) * 0.8)
      r.rotation.set(a, a * 0.5, 0)
    })
    pulse = Math.max(0, pulse - dt * 2.4)
    ringMat.emissive.setRGB(0.1 * pulse, 0.5 * pulse, 0.3 * pulse)

    for (const q of reqs) {
      if (q.hold > 0) {
        q.hold -= dt
        const a = t * 5
        q.mesh.position.set(-0.05 + Math.sin(a) * 0.05, q.lane.y + Math.cos(a) * 0.05, q.lane.z)
        q.mesh.rotation.y += dt * 6
        if (q.hold <= 0) {
          // the human's answer: most asks are approved, some are declined
          q.t = 0.5
          if (Math.random() < 0.3) q.verdict = 1
          q.mat.color.copy(q.verdict === 1 ? RED : GREEN)
          q.mat.emissive.copy(q.mat.color).multiplyScalar(0.35)
        }
        continue
      }
      const speed = 0.16 + vis * 0.06
      const before = q.t
      q.t += dt * speed
      // x from -3 to the gate at 0, then on to the chain (allow / ask) or back out (deny)
      const x = -2.0 + q.t * 4.0
      q.mesh.scale.setScalar(Math.min(1, q.t * 10))
      if (before < 0.5 && q.t >= 0.5) {
        // at the gate: the verdict
        q.mat.color.copy(q.verdict === 0 ? GREEN : q.verdict === 1 ? RED : AMBER)
        q.mat.emissive.copy(q.mat.color).multiplyScalar(0.35)
        if (q.verdict === 2) q.hold = 0.9
        if (q.verdict === 0) pulse = 1
      }
      if (q.t < 0.5) {
        q.mesh.position.set(x, q.lane.y * (1 - q.t * 1.2), q.lane.z * (1 - q.t * 1.2))
      } else if (q.verdict === 1) {
        // denied: knocked back off the gate, around under it, and still written to the log
        const k = (q.t - 0.5) * 2
        const b = Math.sin(k * Math.PI)
        q.mesh.position.set(-b * 0.9 + ease(k) * 2.15, q.lane.y * 0.4 * (1 - k) - b * 1.1 + ease(k) * 0.6, q.lane.z * 0.4 * (1 - k) + b * 1.1)
        q.mesh.rotation.x += dt * 8
      } else {
        // allowed / approved: through the gate and into the log
        const k = ease((q.t - 0.5) * 2)
        q.mesh.position.set(k * 2.15, q.lane.y * 0.4 * (1 - k) + k * 0.6, q.lane.z * 0.4 * (1 - k))
      }
      q.mesh.rotation.y += dt * 1.5
      if (q.t >= 1) {
        // every decision lands in the hash chain, allowed or not
        landed.copy(q.verdict === 1 ? RED : GREEN)
        head++
        pulse = Math.max(pulse, 0.5)
        Object.assign(q, spawn(q))
      }
    }
    // the chain keeps climbing as entries land
    const shift = (head % 1) + (t * 0.35) % 1
    blocks.forEach((b, i) => {
      const y = ((i + shift) % 7) * 0.26
      // a block that wraps back to the bottom is the newest entry: it takes the last decision's colour
      if (lastY[i] !== undefined && y < lastY[i] - 0.5) stripes[i].color.copy(landed)
      lastY[i] = y
      b.position.set(0, y, 0)
      b.rotation.y = Math.sin(t * 0.8 + i) * 0.12
      const bs = Math.min(1, Math.min(y / 0.26, (1.82 - y) / 0.26) + 0.05)
      b.scale.setScalar(bs)
      b.visible = bs > 0.2
    })
  }
  group.rotation.set(0.12, 0.55, 0)
  group.scale.setScalar(0.92)
  const labels: Label[] = [
    { obj: anchor(group, -1.75, 0.75, 0), text: 'tool calls', side: 'r' },
    { obj: anchor(group, 0, 1.3, 0), text: 'policy gate: allow · deny · ask', tone: 'tint' },
    { obj: anchor(chain, 0.1, 2.15, 0), text: 'audit log, hash-chained' },
  ]
  // frame the gate and the log
  return { group, mats, tick, labels, fit: { centre: new THREE.Vector3(0.45, -0.05, 0), radius: 2.2 } }
}

// ---------- 02 glassbox: applicants in a glass cube, a decision plane, the reasons as bars ----------
function glassbox(): Part {
  const group = new THREE.Group()
  const mats: Part['mats'] = []
  const S = 1.5
  const box = new THREE.BoxGeometry(S * 2, S * 2, S * 2)
  group.scale.setScalar(0.86)
  const glass = track(mats, new THREE.MeshPhysicalMaterial({ color: '#dfe5ff', roughness: 0.1, metalness: 0, opacity: 0.12, depthWrite: false, side: THREE.BackSide }), 0.12)
  group.add(new THREE.Mesh(box, glass))
  const edges = track(mats, new THREE.LineBasicMaterial({ color: '#3c4fc4', opacity: 0.55 }), 0.55)
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), edges))

  // 420 applicants: x and z are two features, height is the model's default risk (PD).
  // The flat plane is the 14.3% cut-off: above it the application is declined.
  const N = 420
  const CUT = 0.143
  const pos = new Float32Array(N * 3)
  const base = new Float32Array(N * 3)
  const col = new Float32Array(N * 3)
  const pd = new Float32Array(N)
  const lo = new THREE.Color('#3c4fc4')
  const hi = new THREE.Color('#ef4f6b')
  const c = new THREE.Color()
  const yOf = (p: number) => (Math.sqrt(p) * 2 - 1) * S * 0.9 // stretch the low end, where most applicants sit
  for (let i = 0; i < N; i++) {
    const x = rand(-1, 1)
    const z = rand(-1, 1)
    const logit = -2.3 + x * 1.3 + z * 0.8 + (Math.random() + Math.random() + Math.random() - 1.5) * 1.4
    const p = 1 / (1 + Math.exp(-logit))
    pd[i] = p
    base.set([x * S * 0.9, yOf(p), z * S * 0.9], i * 3)
    c.copy(p > CUT ? hi : lo)
    if (p <= CUT) c.lerp(new THREE.Color('#8fa2ff'), 1 - p / CUT)
    col.set([c.r, c.g, c.b], i * 3)
  }
  pos.set(base)
  const ptsGeo = new THREE.BufferGeometry()
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const dot = (() => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 64
    const g = cv.getContext('2d')!
    g.beginPath()
    g.arc(32, 32, 26, 0, Math.PI * 2)
    g.fillStyle = '#fff'
    g.fill()
    return new THREE.CanvasTexture(cv)
  })()
  const ptsMat = track(mats, new THREE.PointsMaterial({ size: 0.14, vertexColors: true, map: dot, alphaTest: 0.4, opacity: 1 }), 1)
  group.add(new THREE.Points(ptsGeo, ptsMat))

  // the cut-off: a level plane at PD 14.3%, with a fine grid
  const planeMat = track(mats, new THREE.MeshBasicMaterial({ color: '#3c4fc4', side: THREE.DoubleSide, opacity: 0.18, depthWrite: false }), 0.18)
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), planeMat)
  plane.rotation.x = -Math.PI / 2
  plane.position.y = yOf(CUT)
  group.add(plane)
  const gridMat = track(mats, new THREE.LineBasicMaterial({ color: '#3c4fc4', opacity: 0.35 }), 0.35)
  const grid = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(S * 2, S * 2, 6, 6)), gridMat)
  plane.add(grid)
  const cutEdge = track(mats, new THREE.LineBasicMaterial({ color: '#c8284c', opacity: 0.9 }), 0.9)
  plane.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-S, -S, 0), new THREE.Vector3(S, -S, 0), new THREE.Vector3(S, S, 0), new THREE.Vector3(-S, S, 0)]), cutEdge))
  const gridLines: THREE.Vector3[] = []
  for (let i = 1; i < 6; i++) {
    const u = -S + (i * S * 2) / 6
    gridLines.push(new THREE.Vector3(u, -S, 0), new THREE.Vector3(u, S, 0), new THREE.Vector3(-S, u, 0), new THREE.Vector3(S, u, 0))
  }
  plane.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridLines), gridMat))

  // one applicant's reasons: signed SHAP bars beside the cube, pushing its risk up (red) or down (blue)
  const bars = new THREE.Group()
  bars.position.set(S + 1.35, 0, 0)
  group.add(bars)
  const axisMat = track(mats, new THREE.LineBasicMaterial({ color: '#1c1b18', opacity: 0.5 }), 0.5)
  bars.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.9, 0), new THREE.Vector3(0, 0.9, 0)]), axisMat))
  const posMat = track(mats, new THREE.MeshStandardMaterial({ color: '#ef4f6b', roughness: 0.45 }), 1)
  const negMat = track(mats, new THREE.MeshStandardMaterial({ color: '#3c4fc4', roughness: 0.45 }), 1)
  const barMeshes: THREE.Mesh[] = []
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.24, 0.24), negMat)
    m.position.y = 0.6 - i * 0.4
    bars.add(m)
    barMeshes.push(m)
  }
  const shap = [0, 0, 0, 0]
  // the applicant being explained: a ring that hops between points
  const pickMat = track(mats, new THREE.MeshBasicMaterial({ color: '#1c1b18' }), 1)
  const pick = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 32), pickMat)
  group.add(pick)
  const tmp = new THREE.Vector3()
  let target = 0
  let nextPick = 0
  group.position.x = -0.45

  const tick = (t: number, _dt: number, vis: number) => {
    // points rise from the floor to their risk as the scene arrives
    const rise = ease(vis)
    for (let i = 0; i < N; i++) {
      const j = i * 3
      pos[j] = base[j]
      pos[j + 1] = -S * 0.9 + (base[j + 1] + S * 0.9) * rise + Math.sin(t * 0.8 + i) * 0.015
      pos[j + 2] = base[j + 2]
    }
    ptsGeo.attributes.position.needsUpdate = true
    if (t > nextPick) {
      target = Math.floor(Math.random() * N)
      nextPick = t + 2.4
      // reasons that add up to this applicant's side of the cut-off: the biggest one points that way
      const side = pd[target] > CUT ? 1 : -1
      const w = [rand(0.7, 1), rand(0.35, 0.65), rand(0.2, 0.45), rand(0.1, 0.3)]
      for (let i = 0; i < 4; i++) shap[i] = w[i] * (i === 0 || Math.random() < 0.65 ? side : -side)
    }
    pick.position.lerp(tmp.fromArray(pos, target * 3), 0.12)
    pick.scale.setScalar(1 + Math.sin(t * 6) * 0.15)
    pickMat.color.set(pd[target] > CUT ? '#c8284c' : '#1c1b18')
    barMeshes.forEach((m, i) => {
      const w = THREE.MathUtils.lerp(m.scale.x, Math.abs(shap[i]) * 1.0, 0.08)
      m.scale.x = Math.max(w, 0.01)
      m.material = shap[i] > 0 ? posMat : negMat
      m.position.x = (shap[i] > 0 ? 1 : -1) * m.scale.x * 0.5
    })
  }
  const labels: Label[] = [
    { obj: anchor(group, -S, yOf(CUT), S), text: '14.3% cut-off', tone: 'red', side: 'l' },
    { obj: anchor(group, -S, S * 0.92, S), text: 'declined above', tone: 'red', side: 'l' },
    { obj: anchor(group, -S, -S * 0.92, S), text: 'approved below', tone: 'tint', side: 'l' },
    { obj: pick, text: () => (pd[target] > CUT ? 'declined' : 'approved'), tone: 'ink', side: 'r' },
    { obj: anchor(bars, 0, 1.05, 0), text: 'reasons (SHAP)' },
  ]
  return { group, mats, tick, labels, tiltMax: 0.12, fit: { centre: new THREE.Vector3(0.3, 0, 0), radius: 3.1 } }
}

// ---------- 03 EastWire: a dotted globe, 170 cities in four countries, stories flowing to the wire ----------
function eastwire(): Part {
  const group = new THREE.Group()
  const mats: Part['mats'] = []
  const R = 1.55
  const ll = (lat: number, lon: number, r = R) => {
    const phi = THREE.MathUtils.degToRad(90 - lat)
    const th = THREE.MathUtils.degToRad(lon + 180)
    return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th))
  }
  const globe = new THREE.Group()
  group.add(globe)
  // fibonacci dot shell
  const D = 2600
  const gp = new Float32Array(D * 3)
  for (let i = 0; i < D; i++) {
    const y = 1 - (i / (D - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = i * Math.PI * (3 - Math.sqrt(5))
    gp.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3)
  }
  // the four countries read darker on the shell, in rough boxes of latitude and longitude
  const boxes = [[18, 46, 97, 123], [8, 31, 68, 89], [34, 38.6, 126, 129.6], [31, 45.5, 129.5, 146]]
  const gc = new Float32Array(D * 3)
  const inkC = new THREE.Color('#1c1b18')
  const faint = new THREE.Color('#c9c2b5')
  for (let i = 0; i < D; i++) {
    const x = gp[i * 3], y = gp[i * 3 + 1], z = gp[i * 3 + 2]
    const lat = THREE.MathUtils.radToDeg(Math.asin(y / R))
    const lon = THREE.MathUtils.radToDeg(Math.atan2(z, -x)) - 180
    const L = lon < -180 ? lon + 360 : lon
    const inside = boxes.some(([a, b, c, d]) => lat >= a && lat <= b && L >= c && L <= d)
    const cc = inside ? inkC : faint
    gc.set([cc.r, cc.g, cc.b], i * 3)
  }
  const gGeo = new THREE.BufferGeometry()
  gGeo.setAttribute('position', new THREE.BufferAttribute(gp, 3))
  gGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3))
  const gMat = track(mats, new THREE.PointsMaterial({ vertexColors: true, size: 0.032, opacity: 0.85, depthWrite: false }), 0.85)
  globe.add(new THREE.Points(gGeo, gMat))
  // a few graticule rings, so the sphere reads as round
  const gratMat = track(mats, new THREE.LineBasicMaterial({ color: '#c8284c', opacity: 0.16 }), 0.16)
  for (const lat of [-40, -15, 15, 40]) {
    const r = R * Math.cos(THREE.MathUtils.degToRad(lat)) * 1.002
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, r, r).getPoints(96).map((p) => new THREE.Vector3(p.x, R * Math.sin(THREE.MathUtils.degToRad(lat)), p.y))), gratMat)
    globe.add(ring)
  }
  for (let k = 0; k < 6; k++) {
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, R * 1.002, R * 1.002).getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0))), gratMat)
    ring.rotation.y = (k * Math.PI) / 6
    globe.add(ring)
  }
  const coreMat = track(mats, new THREE.MeshStandardMaterial({ color: '#f1ebe0', roughness: 0.9, opacity: 1 }), 1)
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 48, 32), coreMat))

  // cities: real anchors per country, with neighbours around them, 170 in all
  const anchors: Array<[number, number, number]> = [
    // China
    [39.9, 116.4, 14], [31.2, 121.5, 14], [23.1, 113.3, 12], [30.6, 104.1, 10], [34.3, 108.9, 8], [29.6, 106.5, 8], [36.1, 120.4, 6], [45.8, 126.6, 6],
    // India
    [28.6, 77.2, 12], [19.1, 72.9, 12], [13.1, 80.3, 8], [12.97, 77.6, 8], [22.6, 88.4, 8], [17.4, 78.5, 6], [26.9, 75.8, 4],
    // South Korea
    [37.6, 127.0, 8], [35.2, 129.1, 4],
    // Japan
    [35.7, 139.7, 10], [34.7, 135.5, 6], [43.1, 141.4, 2], [33.6, 130.4, 4],
  ]
  const cities: THREE.Vector3[] = []
  anchors.forEach(([la, lo, n]) => {
    for (let i = 0; i < n; i++) cities.push(ll(la + (i ? rand(-1.6, 1.6) : 0), lo + (i ? rand(-1.6, 1.6) : 0), R * 1.005))
  })
  const cGeo = new THREE.BufferGeometry().setFromPoints(cities)
  const cMat = track(mats, new THREE.PointsMaterial({ color: '#ff5f7e', size: 0.06, opacity: 1, depthWrite: false }), 1)
  globe.add(new THREE.Points(cGeo, cMat))

  // face the region at rest: turn the globe so the cities' centre looks at the camera, a little above centre
  const centre = cities.reduce((a, c) => a.add(c), new THREE.Vector3()).normalize()
  // yaw the region's longitude to the front, then tip its latitude down, so north stays up
  const yaw = Math.atan2(centre.x, centre.z)
  const flat = Math.hypot(centre.x, centre.z)
  globe.rotation.set(Math.atan2(centre.y, flat) - 0.12, -yaw - 0.16, 0, 'XYZ')
  const spin = new THREE.Group()
  group.remove(globe)
  spin.add(globe)
  group.add(spin)
  // the wire: a hub above the region; arcs from cities up to it, with stories travelling along them
  // the hub sits off the globe, up and to the right, so every arc reads on its way in
  globe.updateMatrixWorld(true)
  const hub = globe.worldToLocal(new THREE.Vector3(R * 1.2, R * 0.95, R * 0.35))
  const hubMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), track(mats, new THREE.MeshStandardMaterial({ color: '#c8284c', roughness: 0.3 }), 1))
  hubMesh.position.copy(hub)
  globe.add(hubMesh)
  const arcMat = track(mats, new THREE.LineBasicMaterial({ color: '#c8284c', opacity: 0.5 }), 0.5)
  type Story = { curve: THREE.QuadraticBezierCurve3; mesh: THREE.Mesh; t: number; speed: number }
  const stories: Story[] = []
  const sGeo = new THREE.SphereGeometry(0.045, 10, 10)
  const sMat = track(mats, new THREE.MeshBasicMaterial({ color: '#ff5f7e' }), 1)
  for (let i = 0; i < 26; i++) {
    const from = cities[Math.floor((i / 26) * cities.length)]
    const mid = from.clone().add(hub).multiplyScalar(0.5)
    mid.setLength(Math.max(mid.length(), R) * 1.18)
    const curve = new THREE.QuadraticBezierCurve3(from, mid, hub)
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)), arcMat))
    const mesh = new THREE.Mesh(sGeo, sMat)
    mesh.userData.noShadow = true
    globe.add(mesh)
    stories.push({ curve, mesh, t: Math.random(), speed: rand(0.25, 0.5) })
  }
  // pulse rings where stories land
  const ringMat = track(mats, new THREE.MeshBasicMaterial({ color: '#ff5f7e', side: THREE.DoubleSide, opacity: 0.6 }), 0.6)
  const rings: Array<{ m: THREE.Mesh; t: number }> = []
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.045, 24), track(mats, ringMat.clone(), 0.6))
    globe.add(m)
    rings.push({ m, t: Math.random() })
  }
  let ri = 0
  const tick = (t: number, dt: number) => {
    spin.rotation.y = Math.sin(t * 0.25) * 0.12
    spin.rotation.x = Math.sin(t * 0.17) * 0.08
    hubMesh.rotation.y = t * 1.4
    for (const s of stories) {
      s.t += dt * s.speed
      if (s.t >= 1) {
        s.t = 0
        const r = rings[ri++ % rings.length]
        r.t = 0
        r.m.position.copy(s.curve.v0)
        r.m.lookAt(0, 0, 0)
      }
      s.curve.getPoint(s.t, s.mesh.position)
      s.mesh.scale.setScalar(1 - s.t * 0.55)
    }
    for (const r of rings) {
      r.t = Math.min(r.t + dt * 0.9, 1)
      r.m.scale.setScalar(1 + r.t * 3)
      ;(r.m.material as THREE.MeshBasicMaterial).opacity *= 1 - r.t
      r.m.visible = r.t < 1
    }
  }
  const country = (la: number, lo: number, text: string, side: Label['side']) => {
    const o = anchor(globe, 0, 0, 0)
    o.position.copy(ll(la, lo, R * 1.02))
    return { obj: o, text, facing: globe, side }
  }
  const labels: Label[] = [
    country(31, 106, 'China', 'b'),
    country(21, 78, 'India', 'l'),
    country(36.5, 127.8, 'South Korea', undefined),
    country(36, 139, 'Japan', 'r'),
    { obj: hubMesh, text: 'the wire · source kept', tone: 'red' },
  ]
  return { group, mats, tick, labels, fit: { centre: new THREE.Vector3(0.35, 0.3, 0), radius: R * 1.55 } }
}

export function createProjectScenes(canvas: HTMLCanvasElement, slots: HTMLElement[], opts: { reduce: boolean }) {
  const fadingShadow = () => {
    const m = new THREE.ShadowMaterial({ opacity: 0.16 })
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec2 vFloor;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloor = position.xy;')
      sh.fragmentShader = 'varying vec2 vFloor;\n' + sh.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.a *= 1.0 - smoothstep(1.1, 3.3, length(vFloor));\n  #include <fog_fragment>')
    }
    return m
  }
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1 : 1.25))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  // shadows are redrawn only while a scene moves into place, and every third frame after that
  renderer.shadowMap.autoUpdate = false
  let frameNo = 0
  renderer.shadowMap.type = THREE.PCFShadowMap
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)

  const parts = [permissionGuard(), glassbox(), eastwire()]
  const views = parts.map((p) => {
    const scene = new THREE.Scene()
    scene.environment = env
    scene.environmentIntensity = 0.55
    scene.add(new THREE.HemisphereLight('#ffffff', '#d9d4c8', 0.5))
    // warm key from the upper left with a soft shadow, cool rim from behind
    const key = new THREE.DirectionalLight('#fff1de', 2.2)
    key.position.set(-3, 5, 4)
    key.castShadow = true
    key.shadow.mapSize.setScalar(coarse ? 256 : 512)
    key.shadow.radius = 3
    const sc = key.shadow.camera as THREE.OrthographicCamera
    sc.left = sc.bottom = -4
    sc.right = sc.top = 4
    sc.near = 0.5
    sc.far = 20
    scene.add(key)
    const rim = new THREE.DirectionalLight('#d6deff', 0.8)
    rim.position.set(2, 1.5, -4)
    scene.add(rim)
    const holder = new THREE.Group()
    holder.add(p.group)
    scene.add(holder)
    p.group.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const mat = m.material as THREE.Material & { opacity: number }
      m.castShadow = !o.userData.noShadow && mat.depthWrite !== false && mat.opacity >= 0.5
    })
    // a round floor that only shows the shadow and fades out before the edge of the card
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), fadingShadow())
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1.85
    floor.receiveShadow = true
    scene.add(floor)
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60)
    return { scene, holder, camera, hover: 0, radius: 0, centre: new THREE.Vector3(), scatter: null as THREE.Vector3[] | null, applied: [] as THREE.Vector3[] }
  })

  // labels: plain DOM words over each slot, moved to their projected points every frame
  // one layer over the canvas, so words can sit on top of what the scenes draw
  const layer = document.createElement('div')
  layer.className = 'wk-labels'
  layer.setAttribute('aria-hidden', 'true')
  canvas.after(layer)
  const labelEls = parts.map((p) =>
    (p.labels ?? []).map((l) => {
      const el = document.createElement('span')
      el.className = `wk-label wk-label-${l.tone ?? 'ink'} wk-label-${l.side ?? 'c'}`
      if (typeof l.text === 'string') el.textContent = l.text
      layer.appendChild(el)
      return el
    }),
  )
  const lp = new THREE.Vector3()
  const lc = new THREE.Vector3()
  const labelW = new WeakMap<HTMLElement, number>()
  const boxes: { el: HTMLElement; x: number; y: number; w: number; o: number }[] = []
  const placeLabels = (i: number, cam: THREE.PerspectiveCamera, ox: number, oy: number, w: number, h: number, vis: number) => {
    const ls = parts[i].labels
    if (!ls) return
    ls.forEach((l, k) => {
      const el = labelEls[i][k]
      l.obj.getWorldPosition(lp)
      let o = vis > 0.85 ? (vis - 0.85) / 0.15 : 0 // only once the scene has turned to face you
      if (l.facing) {
        // hide a label whose point has turned to the far side
        l.facing.getWorldPosition(lc)
        const n = lp.clone().sub(lc).normalize()
        const toCam = cam.position.clone().sub(lp).normalize()
        o *= Math.min(1, Math.max(0, n.dot(toCam) * 4 - 0.4))
      }
      lp.project(cam)
      if (typeof l.text === 'function') {
        const tx = l.text()
        if (el.textContent !== tx) el.textContent = tx
      }
      if (typeof l.text === 'function' || !labelW.has(el)) labelW.set(el, el.offsetWidth || 90)
      boxes.push({ el, x: ox + ((lp.x + 1) / 2) * w, y: oy + ((1 - lp.y) / 2) * h, w: labelW.get(el)!, o })
    })
    // nudge labels apart so no two pills overlap, and keep them inside the scene's frame
    boxes.sort((a, b) => a.y - b.y)
    for (let a = 0; a < boxes.length; a++) {
      const A = boxes[a]
      A.x = Math.min(Math.max(A.x, ox + A.w / 2 + 6), ox + w - A.w / 2 - 6)
      A.y = Math.min(Math.max(A.y, oy + 56), oy + h - 8)
      for (let b = 0; b < a; b++) {
        const B = boxes[b]
        if (B.o < 0.05 || A.o < 0.05) continue
        if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 + 4 && Math.abs(A.y - B.y) < 26) A.y = B.y + 26
      }
    }
    boxes.forEach((B) => {
      B.el.style.transform = `translate3d(${B.x.toFixed(1)}px, ${B.y.toFixed(1)}px, 0)`
      B.el.style.opacity = B.o.toFixed(2)
    })
    boxes.length = 0
  }

  let visible = false
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, cx: -1e4, cy: -1e4 }
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    pointer.cx = e.clientX
    pointer.cy = e.clientY
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  const onLeave = () => {
    pointer.cx = -1e4
    pointer.cy = -1e4
  }
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('blur', onLeave)

  let cw = 0
  let ch = 0
  const resize = () => {
    cw = canvas.clientWidth
    ch = canvas.clientHeight
    if (cw && ch) renderer.setSize(cw, ch, false)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  const vis0 = (d: number) => 1 - ease(Math.min(Math.max(Math.abs(d) - 0.15, 0) / 0.9, 1))
  const box3 = new THREE.Box3()
  const sphere = new THREE.Sphere()
  const clock = new THREE.Clock()
  let raf = 0
  let t = 0
  const lastX: number[] = slots.map(() => 0)
  const vel: number[] = slots.map(() => 0)
  const loop = () => {
    frameNo++
    raf = requestAnimationFrame(loop)
    if (!visible || !cw) return
    const dt = Math.min(clock.getDelta(), 0.05)
    t += opts.reduce ? 0 : dt
    pointer.sx += (pointer.x - pointer.sx) * 0.06
    pointer.sy += (pointer.y - pointer.sy) * 0.06
    const box = canvas.getBoundingClientRect()
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    parts.forEach((p, i) => {
      const r = slots[i].getBoundingClientRect()
      const x = r.left - box.left
      const y = r.top - box.top
      // signed distance of the slot from its resting place, in slot widths (0 = settled, <0 = arriving)
      const d = (Math.max(0, r.right - box.left - cw) - Math.max(0, box.left - r.left)) / Math.max(r.width, 1)
      // sideways speed of the card, for a lean into the motion
      vel[i] += ((r.left - lastX[i]) / Math.max(dt, 0.001) / 2400 - vel[i]) * 0.15
      lastX[i] = r.left
      if (x > cw || x + r.width < 0 || r.width < 2) {
        labelEls[i].forEach((el) => (el.style.opacity = '0'))
        return
      }
      const v = views[i]
      const inside = coarse ? vis0(d) > 0.9 : pointer.cx > r.left && pointer.cx < r.right && pointer.cy > r.top && pointer.cy < r.bottom
      v.hover += ((inside ? 1 : 0) - v.hover) * 0.08
      const vis = 1 - ease(Math.min(Math.max(Math.abs(d) - 0.15, 0) / 0.9, 1))
      // only blend while fading; settled, the solid parts draw as opaque and sort cleanly
      const fading = vis < 0.995
      for (const { m, base } of p.mats) {
        m.opacity = base * (0.25 + 0.75 * vis)
        if (base >= 1 && m.transparent !== fading) m.transparent = fading
      }
      // arriving from the right the scene turns in and assembles; leaving left it turns away
      const touchSwing = coarse ? Math.sin(window.scrollY / 600 + i) * 0.6 : 0
      // blend from the page-wide pointer to the card-local one, so entering a card doesn't snap the scene
      const loc = (a: number, lo: number, size: number) => Math.max(-1, Math.min(1, ((a - lo) / size) * 2 - 1))
      const lx = coarse ? touchSwing : pointer.sx * 0.4 + (loc(pointer.cx, r.left, r.width) - pointer.sx * 0.4) * v.hover
      const ly = coarse ? 0 : pointer.sy * 0.4 + (loc(pointer.cy, r.top, r.height) - pointer.sy * 0.4) * v.hover
      const tx = ly * 0.25 + d * 0.3
      const tm = p.tiltMax ?? 0.3
      v.holder.rotation.set(Math.max(-tm, Math.min(tm, tx)), lx * 0.38 - d * 1.5 + vel[i] * 0.6, d * 0.2 - vel[i] * 0.25)
      v.holder.position.set(0, -Math.abs(d) * 0.4, -Math.abs(d) * 3)
      v.holder.scale.setScalar((0.82 + 0.18 * vis) * (1 + v.hover * 0.08))
      // hovering slows the scene down, so one request, applicant or story can be followed
      // take back last frame's scatter, let the scene move, then scatter again by how far off it is
      const kids = p.group.children
      if (!v.scatter) v.scatter = kids.map((_, k) => new THREE.Vector3(Math.sin(k * 12.9 + i * 3.1), Math.sin(k * 78.2 + i), Math.sin(k * 37.7 + i * 1.7)).multiplyScalar(1.6))
      kids.forEach((c, k) => v.scatter![k] && v.applied[k] && c.position.sub(v.applied[k]))
      p.tick(t, opts.reduce ? 0 : dt * (coarse ? 1 : 1 - v.hover * 0.65), vis)
      const spread = opts.reduce ? 0 : Math.pow(1 - vis, 1.6) * (d > 0 ? 1 : 0.7)
      kids.forEach((c, k) => {
        if (!v.scatter![k]) return
        const off = (v.applied[k] ||= new THREE.Vector3()).copy(v.scatter![k]).multiplyScalar(spread)
        c.position.add(off)
      })
      if (!v.radius) {
        // fit the camera to the scene's own size once
        // measured at rest, so the fit doesn't depend on where the card was when it first showed
        if (p.fit) {
          v.radius = p.fit.radius
          v.centre.copy(p.fit.centre)
        } else {
          const rot = v.holder.rotation.clone(), pos = v.holder.position.clone(), sc = v.holder.scale.clone()
          v.holder.rotation.set(0, 0, 0)
          v.holder.position.set(0, 0, 0)
          v.holder.scale.setScalar(1)
          v.holder.updateMatrixWorld(true)
          box3.setFromObject(p.group).getBoundingSphere(sphere)
          v.radius = sphere.radius
          v.centre.copy(sphere.center)
          v.holder.rotation.copy(rot)
          v.holder.position.copy(pos)
          v.holder.scale.copy(sc)
        }
      }
      v.camera.aspect = r.width / Math.max(r.height, 1)
      const half = THREE.MathUtils.degToRad(v.camera.fov / 2)
      const fit = (v.radius / Math.sin(half)) * 0.92 / Math.min(v.camera.aspect, 1)
      v.camera.position.set(v.centre.x, v.centre.y + 0.35, v.centre.z + fit - v.hover * 0.9)
      v.camera.lookAt(v.centre.x, v.centre.y, v.centre.z)
      v.camera.updateProjectionMatrix()
      renderer.setViewport(x, ch - y - r.height, r.width, r.height)
      renderer.setScissor(x, ch - y - r.height, r.width, r.height)
      renderer.shadowMap.needsUpdate = fading || (frameNo + i) % 3 === 0
      renderer.render(v.scene, v.camera)
      placeLabels(i, v.camera, x, y, r.width, r.height, vis)
    })
  }
  raf = requestAnimationFrame(loop)

  return {
    setVisible(v: boolean) {
      if (v && !visible) clock.getDelta()
      visible = v
      layer.style.visibility = v ? '' : 'hidden'
      if (!v) {
        renderer.setScissorTest(false)
        renderer.clear()
      }
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      renderer.dispose()
      layer.remove()
    },
  }
}
