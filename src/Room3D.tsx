// Real-time 3D room with orbit controls, hover labels and click-to-inspect devices, built with three.js.
// Loaded lazily (only when the 3D tab opens) so the main page stays light.
// Axes: three.x = across the display wall, three.z = away from it (room length), three.y = up. Units: feet.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { DeviceInfo, DeviceKey } from './deviceInfo'
import { ASSUMPTIONS, type Mode, type RoomPlan } from './engine/layout'
import { TIER_COLOURS } from './RoomScene'

export interface Room3DProps {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  displayWidthFt: number
  displayHeightFt: number
  info: Record<DeviceKey, DeviceInfo>
  hasController: boolean
  /** Show a laptop with its USB-C cable at the table. */
  laptop: boolean
  micPodPositionsFt?: number[]
  barRangeFt?: number | null
  podRangeFt?: number | null
  showCoverage?: boolean
}

const WALL_H = 8.5
const TABLE_TOP = 2.45
const DISPLAY_BOTTOM = 51 / 12
const LENS = 48 / 12
/** How far in front of the camera a clicked device is shown, in feet. */
const FOCUS_DIST = 9

interface Reveal {
  obj: THREE.Object3D
  delay: number
  kind: 'rise' | 'drop'
  y: number
}

export default function Room3D(props: Room3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const coverageRef = useRef<THREE.Group | null>(null)
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const [picked, setPicked] = useState<DeviceInfo | null>(null)
  const { showCoverage, ...sceneProps } = props
  const key = JSON.stringify(sceneProps)

  // The coverage toggle shows/hides the zones without rebuilding the room.
  const showCoverageRef = useRef(showCoverage)
  useEffect(() => {
    showCoverageRef.current = showCoverage
    if (coverageRef.current) coverageRef.current.visible = showCoverage ?? true
  }, [showCoverage])

  useEffect(() => {
    const el = host.current
    if (!el) return
    const p = sceneProps
    const L = p.plan.lengthFt.value
    const W = p.plan.widthFt.value
    const t = p.plan.table
    const colours = TIER_COLOURS[p.plan.tier.id] ?? TIER_COLOURS.medium
    const cx = W / 2
    setPicked(null)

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
      floor: mat('#d3d6da', { roughness: 0.95 }), // neutral grey carpet so the amber mic coverage stands out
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
      silver: mat('#b8bcc3', { roughness: 0.3, metalness: 0.6 }),
      seat: mat(colours.seat, { roughness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: '#b9d6e3', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1 }),
      pod: mat('#33363d', { roughness: 0.6 }),
      podRing: mat('#f6a648', { emissive: '#f6a648', emissiveIntensity: 0.6 }),
      usb: mat('#5b6af0', { emissive: '#5b6af0', emissiveIntensity: 0.25 }),
      cable: mat('#1f2227', { roughness: 0.6 }),
      laptopScreen: mat('#9fb7ff', { emissive: '#6d8cf5', emissiveIntensity: 0.5, roughness: 0.3 }),
      lens: mat('#0d0f12', { roughness: 0.1, metalness: 0.6 }),
    }

    // Invisible, slightly larger click targets for thin or small devices
    const hitMat = new THREE.MeshBasicMaterial({ visible: false })
    const hitPad = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat)
      mesh.position.set(x, y, z)
      return mesh
    }

    const reveals: Reveal[] = []
    const pickable: THREE.Object3D[] = []
    const add = (obj: THREE.Object3D, delay: number, kind: Reveal['kind'] = 'drop', device?: DeviceKey, parent: THREE.Object3D = scene) => {
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true
          o.receiveShadow = true
        }
      })
      if (device) {
        obj.userData.info = p.info[device]
        // wall: faces you as is; desk: tips toward you so its top shows; none: too big to fly, card only
        obj.userData.lift = device === 'bar' || device === 'display' ? 'wall' : device === 'table' ? 'none' : 'desk'
        pickable.push(obj)
      }
      parent.add(obj)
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
    add(accent, 160, 'rise')

    // Whiteboard
    const wbLen = Math.min(6, L * 0.35)
    const wbZ = Math.min(L * 0.5, L - wbLen - 1) + wbLen / 2
    add(boxMesh(0.06, 3.2, wbLen, m.white, 0.03, 4.6, wbZ, 0.02), 220)

    // Credenza
    const credW = Math.min(W - 1.2, Math.max(totalDisp + 0.6, 4))
    const cred = new THREE.Group()
    cred.add(boxMesh(credW, 1.25, 1.3, m.white, cx, 1.72, 0.8, 0.05))
    for (let x = cx - credW / 2 + 0.2; x < cx + credW / 2 - 0.1; x += 0.22) cred.add(boxMesh(0.03, 1.0, 0.02, m.woodDark, x, 1.72, 1.46))
    add(cred, 280)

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
      add(d, 360 + i * 80, 'drop', 'display')
    })

    // Video bar
    const bar = new THREE.Group()
    bar.add(boxMesh(3.2, 0.34, 0.34, m.bar, cx, LENS, 0.35, 0.12))
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), m.lens)
    lens.position.set(cx, LENS, 0.525)
    bar.add(lens)
    bar.add(hitPad(3.6, 0.9, 0.9, cx, LENS, 0.45))
    add(bar, 440, 'drop', 'bar')

    // Mic coverage: filled zones, crisp edges, a sonar pulse and labels. Clipped to the room.
    const clip = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), W),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), L),
    ]
    const zoneMat = (opacity: number, color = '#f59f3a') =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, clippingPlanes: clip, depthWrite: false, side: THREE.DoubleSide })
    const covMat = zoneMat(0.26)
    const edgeMat = zoneMat(0.95, '#d9700f')
    const extraMats: THREE.Material[] = [covMat, edgeMat]
    const pulses: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = []
    const coverageGroup = new THREE.Group()
    coverageGroup.visible = showCoverage ?? true
    coverageRef.current = coverageGroup
    scene.add(coverageGroup)
    const labelTextures: THREE.Texture[] = []
    const coverage = (r: number, z: number, half: boolean, y: number, text: string, labelAt: THREE.Vector3, phase: number) => {
      const g = new THREE.Group()
      const arc = half ? Math.PI : Math.PI * 2
      g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 72, 0, arc), covMat))
      g.add(new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 72, 1, 0, arc), edgeMat))
      const pulseMat = zoneMat(0)
      extraMats.push(pulseMat)
      const pulse = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 72, 1, 0, arc), pulseMat)
      g.add(pulse)
      pulses.push({ mesh: pulse, mat: pulseMat, phase })
      g.rotation.x = Math.PI / 2
      g.position.set(cx, y, z)
      add(g, 520, 'drop', undefined, coverageGroup)
      const { sprite, texture } = zoneLabel(text)
      labelTextures.push(texture)
      extraMats.push(sprite.material)
      sprite.position.copy(labelAt)
      add(sprite, 900, 'drop', undefined, coverageGroup)
    }
    if (p.barRangeFt) {
      const r = p.barRangeFt
      coverage(r, 0.4, true, 0.02, `BAR MICS · ${r} FT`, new THREE.Vector3(cx, 0.6, Math.min(0.4 + r, L - 0.8)), 0)
    }
    if (p.podRangeFt) {
      const r = p.podRangeFt
      ;(p.micPodPositionsFt ?? []).forEach((z, i) =>
        coverage(r, z, false, 0.03, `MIC POD · ${r} FT`, new THREE.Vector3(cx + Math.min(r, W / 2 - 1.4), 0.6, z), 0.5 + i * 0.25),
      )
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
    add(table, 560, 'drop', 'table')

    // Table devices
    const cubbyZ = t.frontGapFt + t.lengthFt * 0.25
    add(boxMesh(0.7, 0.05, 0.4, m.usb, cx, TABLE_TOP + 0.04, cubbyZ, 0.02), 700, 'drop', 'tableConn')
    if (p.mode === 'MTR' && p.hasController) {
      const tap = boxMesh(0.95, 0.12, 0.65, m.dark, cx - 0.1, TABLE_TOP + 0.12, cubbyZ + 0.85, 0.04)
      tap.rotation.x = -0.35
      add(tap, 720, 'drop', 'controller')
    }
    ;(p.micPodPositionsFt ?? []).forEach((z, i) => {
      const pod = new THREE.Group()
      pod.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.08, 32), m.pod))
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 24), m.podRing)
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.05
      pod.add(ring)
      pod.add(hitPad(1.1, 0.5, 1.1, 0, 0.15, 0))
      pod.position.set(cx, TABLE_TOP + 0.08, z)
      add(pod, 760 + i * 60, 'drop', 'pod')
    })

    // Laptop on the near (right) side, facing the person in that chair, with its USB-C cable to the table connection
    if (p.laptop) {
      const lx = cx + halfW * 0.55
      const lz = cubbyZ + ASSUMPTIONS.seatWidthFt + 0.6 // one seat further down, so the touch controller stays visible
      const lap = new THREE.Group()
      lap.add(boxMesh(1.15, 0.05, 0.8, m.silver, 0, 0.025, 0, 0.02))
      lap.add(boxMesh(1.0, 0.01, 0.4, m.dark, 0, 0.055, 0.12))
      const lid = new THREE.Group()
      lid.add(boxMesh(1.15, 0.78, 0.03, m.silver, 0, 0.39, 0, 0.02))
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.68), m.laptopScreen)
      glow.position.set(0, 0.39, 0.016)
      lid.add(glow)
      lid.position.set(0, 0.05, -0.4)
      lid.rotation.x = -0.32
      lap.add(lid)
      lap.position.set(lx, TABLE_TOP + 0.01, lz)
      lap.rotation.y = Math.PI / 2 // keyboard toward the right-hand chair, screen toward the table centre
      add(lap, 820, 'drop', 'laptop')

      // USB-C cable from the laptop's side port across the table to the connection
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(lx - 0.1, TABLE_TOP + 0.05, lz - 0.6),
        new THREE.Vector3(lx - 0.1, TABLE_TOP + 0.035, lz - 1.2),
        new THREE.Vector3(cx + 0.9, TABLE_TOP + 0.035, cubbyZ + 0.6),
        new THREE.Vector3(cx + 0.7, TABLE_TOP + 0.035, cubbyZ + 0.05),
        new THREE.Vector3(cx + 0.3, TABLE_TOP + 0.06, cubbyZ),
      ])
      add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.025, 8, false), m.cable), 860)
    }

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
    add(glass, 120, 'rise')

    // Focus mode: a dark veil in front of the room; the selected device flies in front of it toward the viewer.
    const veilMat = new THREE.MeshBasicMaterial({ color: '#0b1018', transparent: true, opacity: 0, depthWrite: false })
    extraMats.push(veilMat)
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), veilMat)
    veil.position.z = -FOCUS_DIST - 3
    veil.renderOrder = 5
    camera.add(veil)
    scene.add(camera)

    // Hover labels and click-to-inspect
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let selected: THREE.Object3D | null = null
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(pickable, true)[0]
      return { obj: hit ? owner(hit.object) : null, x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const onMove = (e: PointerEvent) => {
      const { obj, x, y } = pick(e)
      renderer.domElement.style.cursor = obj ? 'pointer' : 'grab'
      setTip(obj && obj !== selected ? { x, y, text: (obj.userData.info as DeviceInfo).title } : null)
    }
    let down = { x: 0, y: 0 }
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY }
    }
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return // that was an orbit drag, not a click
      const { obj } = pick(e)
      select(obj && obj !== selected ? obj : null)
    }
    const select = (obj: THREE.Object3D | null) => {
      selected = obj
      controls.enabled = !obj // hold the view while a device is in focus
      setPicked(obj ? (obj.userData.info as DeviceInfo) : null)
      setTip(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selected) select(null)
    }
    window.addEventListener('keydown', onKey)
    const onLeave = () => setTip(null)
    const onClose = () => select(null)
    el.addEventListener('room3d-close', onClose)
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointerup', onUp)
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

    // Animation: intro (walls rise, furniture drops in, camera glides), then device lift and the sonar pulse
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3)
    const goal = new THREE.Vector3()
    const goalScale = new THREE.Vector3()
    const focusLocal = new THREE.Vector3()
    const focusQuat = new THREE.Quaternion()
    const focusEuler = new THREE.Euler()
    let raf = 0
    let introDone = false
    const finishIntro = () => {
      introDone = true
      for (const r of reveals) {
        r.obj.visible = true
        if (r.kind === 'rise') r.obj.scale.y = 1
        else r.obj.position.y = r.y
      }
      for (const o of pickable) {
        o.userData.base = { pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() }
        o.userData.k = 0
        // Centre and size in the device's own frame, for placing it in front of the camera
        o.position.set(0, 0, 0)
        o.quaternion.identity()
        o.scale.set(1, 1, 1)
        o.updateMatrixWorld(true)
        const b = new THREE.Box3().setFromObject(o)
        o.userData.centre = b.getCenter(new THREE.Vector3())
        o.userData.size = b.getSize(new THREE.Vector3())
        o.position.copy(o.userData.base.pos)
        o.quaternion.copy(o.userData.base.quat)
        o.scale.copy(o.userData.base.scale)
      }
    }
    if (reduce) {
      camera.position.copy(rest)
      finishIntro()
    }
    const tick = (now: number) => {
      const elapsed = now - t0
      if (!introDone) {
        let pending = false
        for (const r of reveals) {
          const k = ease((elapsed - r.delay) / 650)
          if (k < 1) pending = true
          if (r.kind === 'rise') r.obj.scale.y = Math.max(k, 0.001)
          else {
            r.obj.position.y = r.y + (1 - k) * 4
            r.obj.visible = k > 0
          }
        }
        camera.position.lerpVectors(start, rest, ease(elapsed / 1600))
        if (!pending && elapsed > 1600) finishIntro()
      } else {
        camera.updateMatrixWorld()
        for (const o of pickable) {
          const base = o.userData.base as { pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3 }
          const target = o === selected && o.userData.lift !== 'none' ? 1 : 0
          const k = (o.userData.k as number) + (target - (o.userData.k as number)) * 0.12
          o.userData.k = Math.abs(k - target) < 0.001 ? target : k
          if (o.userData.k === 0) {
            o.position.copy(base.pos)
            o.quaternion.copy(base.quat)
            o.scale.copy(base.scale)
            continue
          }
          // Where the device goes: left of centre in front of the camera, turned to face the viewer, scaled to fill the view
          const viewH = 2 * FOCUS_DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
          const viewW = viewH * camera.aspect
          const size = o.userData.size as THREE.Vector3
          const fit = Math.min((viewW * 0.34) / Math.max(size.x, size.z, 0.01), (viewH * 0.42) / Math.max(size.y, 0.01), 2.4)
          const focus = camera.localToWorld(focusLocal.set(-viewW * 0.16, -viewH * 0.02, -FOCUS_DIST))
          const yaw = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z)
          const tilt = o.userData.lift === 'desk' ? 0.55 : 0.12 // table devices tip toward you so their tops show
          focusQuat.setFromEuler(focusEuler.set(tilt, yaw, 0, 'YXZ'))
          const centre = o.userData.centre as THREE.Vector3
          const focusPos = focus.sub(goal.copy(centre).multiplyScalar(fit).applyQuaternion(focusQuat))
          const e = k * k * (3 - 2 * k)
          o.position.lerpVectors(base.pos, focusPos, e)
          o.quaternion.slerpQuaternions(base.quat, focusQuat, e)
          o.scale.lerpVectors(base.scale, goalScale.set(fit, fit, fit), e)
        }
        veilMat.opacity = 0.55 * Math.max(0, ...pickable.map((o) => o.userData.k as number))
        if (selected?.userData.lift === 'none') veilMat.opacity = 0
        // Coverage zones and their labels would draw over the focused device, so hide them while one is in focus
        coverageGroup.visible = (showCoverageRef.current ?? true) && veilMat.opacity < 0.05
      }
      if (!reduce) {
        for (const pl of pulses) {
          const k = (now / 2400 + pl.phase) % 1
          pl.mesh.scale.setScalar(0.08 + k * 0.92)
          pl.mat.opacity = 0.7 * (1 - k)
        }
      }
      controls.update()
      renderer.render(scene, camera)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      el.removeEventListener('room3d-close', onClose)
      window.removeEventListener('keydown', onKey)
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointerup', onUp)
      renderer.domElement.removeEventListener('pointerleave', onLeave)
      controls.dispose()
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.isMesh) mesh.geometry.dispose()
      })
      Object.values(m).forEach((x) => x.dispose())
      hitMat.dispose()
      extraMats.forEach((x) => x.dispose())
      labelTextures.forEach((x) => x.dispose())
      screenTex.dispose()
      screenMat.dispose()
      renderer.dispose()
      coverageRef.current = null
      el.removeChild(renderer.domElement)
    }
    // Rebuild the scene whenever a scene prop changes (key is the serialized props, minus the coverage toggle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const close = () => {
    setPicked(null)
    host.current?.dispatchEvent(new Event('room3d-close'))
  }

  return (
    <div className="room3d" ref={host}>
      {tip && (
        <div className="tip3d" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
          <small>click for details</small>
        </div>
      )}
      {picked && (
        <aside className="card3d" role="dialog" aria-label={picked.title}>
          <button className="close3d" onClick={close} aria-label="Close">
            ×
          </button>
          <h4>{picked.title}</h4>
          <ul>
            {picked.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </aside>
      )}
      <span className="hint3d">Drag to orbit · scroll to zoom · click a device for details</span>
    </div>
  )
}

/** The pickable ancestor that carries device info. */
function owner(o: THREE.Object3D | null): THREE.Object3D | null {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.info) return x
  return null
}

/** A pill label that always faces the camera, for the coverage zones. */
function zoneLabel(text: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(217, 112, 15, 0.92)'
  g.beginPath()
  g.roundRect(4, 8, 504, 96, 48)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = '700 46px Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 256, 58)
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }))
  sprite.scale.set(3.4, 0.75, 1)
  sprite.renderOrder = 10
  return { sprite, texture }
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
  const back = rb(0.22, 1.5, 1.45, m.seat, -0.82, 2.35, 0, 0.09)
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
