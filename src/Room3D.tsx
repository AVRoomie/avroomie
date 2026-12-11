// Real-time 3D room with orbit controls and hover labels, built from the room plan with three.js.
// Loaded lazily (only when the 3D tab opens) so the main page stays light.
// Axes: three.x = across the display wall, three.z = away from it (room length), three.y = up. Units: feet.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { ASSUMPTIONS, type Mode, type RoomPlan } from './engine/layout'
import { TIER_COLOURS } from './RoomScene'

export interface Room3DProps {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  displaySizeIn: number
  displayWidthFt: number
  displayHeightFt: number
  barName: string
  controllerName?: string | null
  tableConnName?: string | null
  podName?: string | null
  micPodPositionsFt?: number[]
  barRangeFt?: number | null
  podRangeFt?: number | null
  showCoverage?: boolean
}

const WALL_H = 8.5
const TABLE_TOP = 2.45
const DISPLAY_BOTTOM = 51 / 12
const LENS = 48 / 12

interface Reveal {
  obj: THREE.Object3D
  delay: number
  kind: 'rise' | 'drop'
  y: number
}

export default function Room3D(props: Room3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const key = JSON.stringify(props)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const p = props
    const L = p.plan.lengthFt.value
    const W = p.plan.widthFt.value
    const t = p.plan.table
    const colours = TIER_COLOURS[p.plan.tier.id] ?? TIER_COLOURS.medium
    const cx = W / 2

    // Renderer, scene, camera
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.localClippingEnabled = true
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 400)
    const target = new THREE.Vector3(cx, 2.2, L / 2)
    const span = Math.max(L, W)
    const rest = new THREE.Vector3(W + span * 0.75, span * 0.85 + 6, L + span * 0.55)
    const start = rest.clone().add(new THREE.Vector3(span * 0.6, span * 0.5, span * 0.4))
    camera.position.copy(start)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.copy(target)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minDistance = span * 0.6
    controls.maxDistance = span * 3
    controls.minPolarAngle = 0.25
    controls.maxPolarAngle = 1.35
    // Keep the camera on the open side of the room (the two walls stay behind the furniture).
    const az = Math.atan2(rest.x - target.x, rest.z - target.z)
    controls.minAzimuthAngle = az - 0.95
    controls.maxAzimuthAngle = az + 0.95

    // Lights
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 1.1))
    const sun = new THREE.DirectionalLight(0xffffff, 2.2)
    sun.position.set(W + 12, 22, L * 0.35 + 10)
    sun.target.position.set(cx, 0, L / 2)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera
    sc.left = -span
    sc.right = span
    sc.top = span
    sc.bottom = -span
    sc.far = 120
    sun.shadow.radius = 4
    sun.shadow.bias = -0.0005
    scene.add(sun, sun.target)

    // Materials
    const mat = (color: string | number, opts: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts })
    const m = {
      floor: mat('#e6e2dc', { roughness: 0.95 }),
      wall: mat(colours.wall, { roughness: 0.95 }),
      wallSide: mat(colours.wallSide, { roughness: 0.95 }),
      cap: mat('#3a3f47'),
      wood: mat('#d8bf9b', { roughness: 0.7 }),
      woodDark: mat('#c3a57d', { roughness: 0.7 }),
      white: mat('#f6f6f3', { roughness: 0.45 }),
      tableTop: mat('#fafafa', { roughness: 0.35 }),
      dark: mat('#24272d', { roughness: 0.5 }),
      bar: mat('#2b2f36', { roughness: 0.4, metalness: 0.2 }),
      metal: mat('#8a9099', { roughness: 0.35, metalness: 0.7 }),
      seat: mat(colours.seat, { roughness: 0.9 }),
      seatBack: mat(colours.seat, { roughness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: '#b9d6e3', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1 }),
      pod: mat('#33363d', { roughness: 0.6 }),
      podRing: mat('#f6a648', { emissive: '#f6a648', emissiveIntensity: 0.6 }),
      usb: mat('#5b6af0', { emissive: '#5b6af0', emissiveIntensity: 0.25 }),
    }

    const reveals: Reveal[] = []
    const labelled: THREE.Object3D[] = []
    const add = (obj: THREE.Object3D, delay: number, kind: Reveal['kind'] = 'drop', label?: string) => {
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true
          o.receiveShadow = true
        }
      })
      if (label) {
        obj.userData.label = label
        labelled.push(obj)
      }
      scene.add(obj)
      reveals.push({ obj, delay, kind, y: obj.position.y })
      return obj
    }
    const boxMesh = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, radius = 0) => {
      const g = radius > 0 ? new RoundedBoxGeometry(w, h, d, 3, radius) : new THREE.BoxGeometry(w, h, d)
      const mesh = new THREE.Mesh(g, material)
      mesh.position.set(x, y, z)
      return mesh
    }

    // Floor and walls
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), m.floor)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(cx, 0, L / 2)
    floor.receiveShadow = true
    scene.add(floor)

    const backWall = new THREE.Group()
    backWall.add(boxMesh(W + 0.35, WALL_H, 0.35, m.wall, cx - 0.175, WALL_H / 2, -0.175))
    backWall.add(boxMesh(W + 0.35, 0.06, 0.37, m.cap, cx - 0.175, WALL_H, -0.175))
    for (let x = 4; x < W - 0.5; x += 4) backWall.add(boxMesh(0.04, WALL_H - 0.2, 0.02, m.wallSide, x, WALL_H / 2, 0.005))
    add(backWall, 0, 'rise')
    const sideWall = new THREE.Group()
    sideWall.add(boxMesh(0.35, WALL_H, L, m.wallSide, -0.175, WALL_H / 2, L / 2))
    sideWall.add(boxMesh(0.37, 0.06, L, m.cap, -0.175, WALL_H, L / 2))
    for (let z = 4; z < L - 0.5; z += 4) sideWall.add(boxMesh(0.02, WALL_H - 0.2, 0.04, m.wall, 0.005, WALL_H / 2, z))
    add(sideWall, 60, 'rise')

    // Wood accent wall with slats
    const dispW = p.displayWidthFt
    const totalDisp = p.displays * dispW + (p.displays - 1) * 0.35
    const accentW = Math.min(W - 0.6, totalDisp + 2.4)
    const accent = new THREE.Group()
    accent.add(boxMesh(accentW, WALL_H - 0.02, 0.06, m.woodDark, cx, WALL_H / 2, 0.03))
    for (let x = cx - accentW / 2 + 0.15; x < cx + accentW / 2; x += 0.3) accent.add(boxMesh(0.16, WALL_H - 0.1, 0.08, m.wood, x, WALL_H / 2, 0.1))
    add(accent, 160, 'rise', 'Acoustic wood slat wall')

    // Whiteboard
    const wbLen = Math.min(6, L * 0.35)
    const wbZ = Math.min(L * 0.5, L - wbLen - 1) + wbLen / 2
    add(boxMesh(0.06, 3.2, wbLen, m.white, 0.03, 4.6, wbZ, 0.02), 220, 'drop', 'Whiteboard')

    // Credenza
    const credW = Math.min(W - 1.2, Math.max(totalDisp + 0.6, 4))
    const cred = new THREE.Group()
    cred.add(boxMesh(credW, 1.25, 1.3, m.white, cx, 1.72, 0.8, 0.05))
    for (let x = cx - credW / 2 + 0.2; x < cx + credW / 2 - 0.1; x += 0.22) cred.add(boxMesh(0.03, 1.0, 0.02, m.woodDark, x, 1.72, 1.46))
    add(cred, 280, 'drop', 'Floating credenza')

    // Displays with a video-call picture
    const screenTex = videoCallTexture()
    const screenMat = new THREE.MeshStandardMaterial({ map: screenTex, emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 0.55, roughness: 0.25 })
    const xs = p.displays === 1 ? [cx] : [cx - dispW / 2 - 0.18, cx + dispW / 2 + 0.18]
    xs.forEach((x, i) => {
      const d = new THREE.Group()
      d.add(boxMesh(dispW, p.displayHeightFt, 0.12, m.dark, x, DISPLAY_BOTTOM + p.displayHeightFt / 2, 0.2))
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(dispW - 0.08, p.displayHeightFt - 0.08), screenMat)
      screen.position.set(x, DISPLAY_BOTTOM + p.displayHeightFt / 2, 0.265)
      d.add(screen)
      add(d, 360 + i * 80, 'drop', `${p.displaySizeIn}" display · bottom at 51" AFF`)
    })

    // Video bar
    const bar = new THREE.Group()
    bar.add(boxMesh(3.2, 0.34, 0.34, m.bar, cx, LENS, 0.35, 0.12))
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), mat('#0d0f12', { roughness: 0.1, metalness: 0.6 }))
    lens.position.set(cx, LENS, 0.525)
    bar.add(lens)
    add(bar, 440, 'drop', `${p.barName} · lens at 48" AFF`)

    // Mic coverage, clipped to the room
    const clip = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), W),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), L),
    ]
    const covMat = new THREE.MeshBasicMaterial({ color: '#f6a648', transparent: true, opacity: 0.2, clippingPlanes: clip, depthWrite: false, side: THREE.DoubleSide })
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#e07f1f', transparent: true, opacity: 0.75, clippingPlanes: clip, depthWrite: false, side: THREE.DoubleSide })
    const coverage = (r: number, z: number, half: boolean, y: number, label: string) => {
      const g = new THREE.Group()
      const arc = half ? Math.PI : Math.PI * 2
      g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 72, 0, arc), covMat))
      g.add(new THREE.Mesh(new THREE.RingGeometry(r - 0.07, r, 72, 1, 0, arc), edgeMat))
      g.rotation.x = Math.PI / 2
      g.position.set(cx, y, z)
      add(g, 520, 'drop', label)
    }
    if (p.showCoverage && p.barRangeFt) coverage(p.barRangeFt, 0.4, true, 0.02, `Bar mic pickup: ${p.barRangeFt} ft`)
    if (p.showCoverage && p.podRangeFt) {
      ;(p.micPodPositionsFt ?? []).forEach((z) => coverage(p.podRangeFt!, z, false, 0.03, `Mic pod pickup: ${p.podRangeFt} ft`))
    }

    // Table
    const halfW = t.widthFt / 2
    const halfL = t.lengthFt / 2
    const tcz = t.frontGapFt + halfL
    const seats = p.plan.seats.value
    const shape = new THREE.Shape()
    tableOutline(halfW, halfL, seats <= 4 ? 2.4 : 7).forEach(([a, b], i) => (i ? shape.lineTo(a, b) : shape.moveTo(a, b)))
    const topGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 })
    topGeo.rotateX(Math.PI / 2)
    const table = new THREE.Group()
    const top = new THREE.Mesh(topGeo, m.tableTop)
    top.position.set(cx, TABLE_TOP, tcz)
    table.add(top)
    const peds = Math.max(1, Math.round(t.lengthFt / 7))
    for (let i = 0; i < peds; i++) {
      const z = t.frontGapFt + (t.lengthFt * (i + 0.5)) / peds
      table.add(boxMesh(halfW * 0.7, TABLE_TOP - 0.1, 1.2, m.dark, cx, (TABLE_TOP - 0.1) / 2, z, 0.05))
    }
    add(table, 560, 'drop', `Table · ${seats} seats · ${t.lengthFt.toFixed(1)} × ${t.widthFt} ft`)

    // Table devices
    const cubbyZ = t.frontGapFt + t.lengthFt * 0.25
    add(boxMesh(0.7, 0.05, 0.4, m.usb, cx, TABLE_TOP + 0.04, cubbyZ, 0.02), 700, 'drop', p.tableConnName ? `${p.tableConnName} · laptop USB-C` : 'Laptop USB-C')
    if (p.mode === 'MTR' && p.controllerName) {
      const tap = boxMesh(0.95, 0.12, 0.65, m.dark, cx, TABLE_TOP + 0.12, cubbyZ + 0.8, 0.04)
      tap.rotation.x = -0.35
      add(tap, 720, 'drop', `${p.controllerName} · touch controller`)
    }
    ;(p.micPodPositionsFt ?? []).forEach((z, i) => {
      const pod = new THREE.Group()
      pod.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.08, 32), m.pod))
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 24), m.podRing)
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.05
      pod.add(ring)
      pod.position.set(cx, TABLE_TOP + 0.08, z)
      add(pod, 760 + i * 60, 'drop', `${p.podName ?? 'Mic pod'}${p.podRangeFt ? ` · ${p.podRangeFt} ft pickup` : ''}`)
    })

    // Chairs
    const left = Math.ceil(seats / 2)
    const right = seats - left
    const seatZ = (i: number) => t.frontGapFt + ASSUMPTIONS.tableEndFt / 2 + ASSUMPTIONS.seatWidthFt * (i + 0.5)
    const off = halfW + 1.05
    for (let i = 0; i < left; i++) add(chair(m, cx - off, seatZ(i), 1), 620 + i * 45)
    for (let i = 0; i < right; i++) add(chair(m, cx + off, seatZ(i), -1), 650 + i * 45)

    // Glass partition at the open corner
    const gl = Math.min(3, L * 0.25)
    const glass = new THREE.Group()
    glass.add(boxMesh(0.05, WALL_H, gl, m.glass, W, WALL_H / 2, gl / 2))
    glass.add(boxMesh(0.1, WALL_H, 0.1, m.cap, W, WALL_H / 2, gl))
    glass.add(boxMesh(0.1, 0.1, gl, m.cap, W, WALL_H, gl / 2))
    add(glass, 120, 'rise', 'Glass partition')

    // Hover labels
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const onMove = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(labelled, true).find((h) => labelOf(h.object))
      const text = hit ? labelOf(hit.object) : null
      renderer.domElement.style.cursor = text ? 'help' : 'grab'
      setTip(text ? { x: e.clientX - r.left, y: e.clientY - r.top, text } : null)
    }
    const onLeave = () => setTip(null)
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerleave', onLeave)

    // Size to the container
    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // Intro: walls rise, furniture drops in, camera glides to its resting view
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3)
    let raf = 0
    let introDone = reduce
    const tick = (now: number) => {
      const el2 = now - t0
      if (!introDone) {
        let pending = false
        for (const r of reveals) {
          const k = ease((el2 - r.delay) / 650)
          if (k < 1) pending = true
          if (r.kind === 'rise') r.obj.scale.y = Math.max(k, 0.001)
          else {
            r.obj.position.y = r.y + (1 - k) * 4
            r.obj.visible = k > 0
          }
        }
        camera.position.lerpVectors(start, rest, ease(el2 / 1600))
        if (!pending && el2 > 1600) introDone = true
      }
      controls.update()
      renderer.render(scene, camera)
      raf = requestAnimationFrame(tick)
    }
    if (reduce) camera.position.copy(rest)
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerleave', onLeave)
      controls.dispose()
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh) mesh.geometry.dispose()
      })
      Object.values(m).forEach((x) => x.dispose())
      screenTex.dispose()
      screenMat.dispose()
      covMat.dispose()
      edgeMat.dispose()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
    // Rebuild the scene whenever any prop changes (key is the serialized props).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <div className="room3d" ref={host}>
      {tip && (
        <div className="tip3d" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </div>
      )}
      <span className="hint3d">Drag to orbit · scroll to zoom · hover for details</span>
    </div>
  )
}

function labelOf(o: THREE.Object3D | null): string | null {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.label) return x.userData.label as string
  return null
}

/** Superellipse outline centred on 0: oval for huddles, rounded rectangle otherwise. x = across, y = along. */
function tableOutline(halfW: number, halfL: number, n: number, steps = 72): [number, number][] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const along = Math.sign(s) * Math.abs(s) ** (2 / n)
    const boat = 0.96 + 0.04 * Math.cos(along * (Math.PI / 2)) // nearly straight sides, like a standard table
    return [Math.sign(c) * Math.abs(c) ** (2 / n) * halfW * boat, along * halfL]
  })
}

function chair(m: Record<string, THREE.Material>, x: number, z: number, facing: 1 | -1): THREE.Group {
  const g = new THREE.Group()
  const rb = (w: number, h: number, d: number, mat: THREE.Material, px: number, py: number, pz: number, r = 0.08) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat)
    mesh.position.set(px, py, pz)
    g.add(mesh)
    return mesh
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.1), m.dark)
    leg.position.set(Math.cos(a) * 0.45, 0.22, Math.sin(a) * 0.45)
    leg.rotation.y = -a
    g.add(leg)
    const caster = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m.dark)
    caster.position.set(Math.cos(a) * 0.88, 0.07, Math.sin(a) * 0.88)
    g.add(caster)
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 12), m.metal)
  stem.position.y = 0.8
  g.add(stem)
  rb(1.6, 0.28, 1.6, m.seat, 0, 1.45, 0, 0.1)
  const back = rb(0.22, 1.5, 1.45, m.seatBack, -0.82, 2.35, 0, 0.09)
  back.rotation.z = 0.12
  g.position.set(x, 0, z)
  if (facing === -1) g.rotation.y = Math.PI
  return g
}

/** A simple "video call in progress" picture for the screens. */
function videoCallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 288
  const g = c.getContext('2d')!
  g.fillStyle = '#1b1f27'
  g.fillRect(0, 0, 512, 288)
  const tiles = ['#3d5a80', '#5c4d7d', '#2a6f6a', '#7a5c3e']
  tiles.forEach((col, i) => {
    const x = 16 + (i % 2) * 244
    const y = 16 + Math.floor(i / 2) * 132
    const grad = g.createLinearGradient(x, y, x, y + 124)
    grad.addColorStop(0, col)
    grad.addColorStop(1, '#151820')
    g.fillStyle = grad
    g.beginPath()
    g.roundRect(x, y, 236, 124, 10)
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.55)'
    g.beginPath()
    g.arc(x + 118, y + 52, 22, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.ellipse(x + 118, y + 112, 40, 26, 0, Math.PI, 0)
    g.fill()
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
