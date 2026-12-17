// Real-time 3D room with orbit controls, hover labels and click-to-inspect devices, built with three.js.
// Loaded lazily so the rest of the page doesn't wait for three.js.
// Axes: three.x = across the display wall, three.z = away from it (room length), three.y = up. Units: feet.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DeviceSpotlight, type Spotlight } from './DeviceSpotlight'
import type { DeviceInfo, DeviceKey } from './deviceInfo'
import { frameOnFloor } from './engine/camera'
import { len, type Units } from './engine/units'
import { ASSUMPTIONS, tableConnFt, type Mode, type RoomPlan } from './engine/layout'
import { TIER_COLOURS } from './RoomScene'

export interface Room3DProps {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  displayWidthFt: number
  displayHeightFt: number
  /** Bottom of the display above the floor; raised to clear the bar (task D4). */
  displayBottomFt?: number
  info: Record<DeviceKey, DeviceInfo>
  hasController: boolean
  /** Show a laptop with its USB-C cable at the table. */
  laptop: boolean
  micPodPositionsFt?: number[]
  barRangeFt?: number | null
  /** The bar camera's horizontal field of view, degrees (drawn on the floor with the mic coverage). */
  cameraHfovDeg?: number | null
  units?: Units
  podRangeFt?: number | null
  showCoverage?: boolean
  /** Default cable path, table to display wall: its estimated length and the height of the box behind the display. */
  cablePath?: { lengthFt: number; wallBoxFt: number }
  showCablePath?: boolean
}

const WALL_H = 8.5
const TABLE_TOP = 2.45
/** Phones and tablets: no mouse to hover or scroll-zoom with. */
const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/** Below this width the view is a phone's, where the toolbars sit over the top of the room. */
const PHONE_PX = 600
/** Share of the view height the room is moved down on phones. */
const PHONE_DROP = 0.12

/** Vertical field of view on a desktop-shaped view. */
const BASE_FOV = 35
/** Width-to-height of the 3D view on a computer; narrower views (phones) widen the angle to keep the room in frame. */
const BASE_ASPECT = 1.05

/** Vertical field of view that keeps the desktop's horizontal view on narrower screens (capped so it stays natural). */
function fovFor(aspect: number): number {
  if (aspect >= BASE_ASPECT) return BASE_FOV
  const halfH = Math.atan((Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * BASE_ASPECT) / aspect)
  return Math.min(THREE.MathUtils.radToDeg(halfH * 2), 70)
}

const DISPLAY_BOTTOM = 51 / 12
const LENS = 48 / 12

/** Where the close-up camera stands, relative to the device (x across, y up, z away from the display wall). */
const SNAPSHOT_FROM: Partial<Record<DeviceKey, [number, number, number]>> = {
  bar: [0.35, 0.15, 1],
  display: [0.35, 0.08, 1],
  laptop: [1, 0.6, 0.55],
}

interface Reveal {
  obj: THREE.Object3D
  delay: number
  kind: 'rise' | 'drop'
  y: number
}

export default function Room3D(props: Room3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const coverageRef = useRef<THREE.Group | null>(null)
  const cableRef = useRef<THREE.Group | null>(null)
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const [picked, setPicked] = useState<Spotlight | null>(null)
  const { showCoverage, showCablePath, ...sceneProps } = props
  const key = JSON.stringify(sceneProps)

  // The coverage toggle shows/hides the zones without rebuilding the room.
  useEffect(() => {
    if (coverageRef.current) coverageRef.current.visible = showCoverage ?? true
  }, [showCoverage])
  useEffect(() => {
    if (cableRef.current) cableRef.current.visible = showCablePath ?? false
  }, [showCablePath])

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
    const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.5, 400)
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
    // This is the first thing on the page, so scrolling past it must work: the wheel zooms only after a click
    // in the room, and a vertical swipe scrolls the page (a sideways one orbits).
    controls.enableZoom = false
    renderer.domElement.style.touchAction = 'pan-y'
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
      floor: mat('#d3d6da', { roughness: 0.95 }), // neutral grey carpet so the mic coverage stands out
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

    const coverageGroup = new THREE.Group()
    const reveals: Reveal[] = []
    const pickable: THREE.Object3D[] = []
    const add = (obj: THREE.Object3D, delay: number, kind: Reveal['kind'] = 'drop', device?: DeviceKey, parent: THREE.Object3D = scene) => {
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = parent !== coverageGroup // light zones on the floor, not objects
          o.receiveShadow = true
        }
      })
      if (device) {
        obj.userData.info = p.info[device]
        obj.userData.device = device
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
      d.add(boxMesh(dispW, p.displayHeightFt, 0.12, m.dark, x, (p.displayBottomFt ?? DISPLAY_BOTTOM) + p.displayHeightFt / 2, 0.2))
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(dispW - 0.08, p.displayHeightFt - 0.08), screenMat)
      screen.position.set(x, (p.displayBottomFt ?? DISPLAY_BOTTOM) + p.displayHeightFt / 2, 0.265)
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

    // Mic coverage: a soft circle that fades with distance, faint range rings, a sonar pulse and a label. Clipped to the room.
    const clip = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), W),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), L),
    ]
    const zoneMat = (opacity: number, color: string) =>
      new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity, clippingPlanes: clip, depthWrite: false, side: THREE.DoubleSide })
    const fadeTex = radialFade()
    const extraMats: THREE.Material[] = []
    const zoneMats = (color: string) => {
      const fill = zoneMat(0.34, color)
      fill.map = fadeTex
      const set = { fill, ring: zoneMat(0.4, color), edge: zoneMat(0.85, color), color }
      extraMats.push(fill, set.ring, set.edge)
      return set
    }
    // Two colours, so overlapping circles can be told apart: blue = the bar's own mics, orange = mic pods
    const barZone = zoneMats('#1f86d1')
    const podZone = zoneMats('#e8780c')
    const pulses: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = []
    coverageGroup.visible = showCoverage ?? true
    coverageRef.current = coverageGroup
    scene.add(coverageGroup)
    const labelTextures: THREE.Texture[] = []
    const coverage = (zone: typeof barZone, r: number, z: number, half: boolean, y: number, text: string, labelAt: THREE.Vector3, phase: number) => {
      const g = new THREE.Group()
      const arc = half ? Math.PI : Math.PI * 2
      g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 72, 0, arc), zone.fill))
      g.add(new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 96, 1, 0, arc), zone.edge))
      // Inner rings keep the circle readable when its outer edge is beyond the walls
      for (const f of [1 / 3, 2 / 3]) g.add(new THREE.Mesh(new THREE.RingGeometry(r * f - 0.04, r * f, 72, 1, 0, arc), zone.ring))
      const pulseMat = zoneMat(0, zone.color)
      extraMats.push(pulseMat)
      const pulse = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 72, 1, 0, arc), pulseMat)
      g.add(pulse)
      pulses.push({ mesh: pulse, mat: pulseMat, phase })
      g.rotation.x = Math.PI / 2
      g.position.set(cx, y, z)
      add(g, 520, 'drop', undefined, coverageGroup)
      const { sprite, texture } = zoneLabel(text, zone.color)
      labelTextures.push(texture)
      extraMats.push(sprite.material)
      sprite.position.copy(labelAt)
      add(sprite, 900, 'drop', undefined, coverageGroup)
    }
    // Camera: the published horizontal field of view, a violet wedge on the floor from the lens to the walls
    if (p.cameraHfovDeg) {
      const pts = frameOnFloor(cx, 0.5, W, L, p.cameraHfovDeg)
      const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))
      const camMat = zoneMat(0.13, '#8b5cf6')
      extraMats.push(camMat)
      const wedge = new THREE.Mesh(new THREE.ShapeGeometry(shape), camMat)
      wedge.rotation.x = Math.PI / 2
      wedge.position.y = 0.012
      add(wedge, 500, 'drop', undefined, coverageGroup)
      const { sprite, texture } = zoneLabel(`CAMERA · ${p.cameraHfovDeg}°`, '#8b5cf6')
      labelTextures.push(texture)
      extraMats.push(sprite.material)
      sprite.position.set(cx, 0.6, Math.min(L - 0.8, t.frontGapFt - 1))
      add(sprite, 900, 'drop', undefined, coverageGroup)
    }
    if (p.barRangeFt) {
      const r = p.barRangeFt
      coverage(barZone, r, 0.4, true, 0.02, `BAR MICS · ${len(r, p.units).toUpperCase()}`, new THREE.Vector3(cx, 0.6, Math.min(0.4 + r, L - 0.8)), 0)
    }
    if (p.podRangeFt) {
      const r = p.podRangeFt
      ;(p.micPodPositionsFt ?? []).forEach((z, i) =>
        coverage(podZone, r, z, false, 0.03, `MIC POD · ${len(r, p.units).toUpperCase()}`, new THREE.Vector3(cx + Math.min(r, W / 2 - 1.4), 0.6, z), 0.5 + i * 0.25),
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
    const cubbyZ = tableConnFt(t)
    const conn = new THREE.Group()
    conn.add(boxMesh(0.7, 0.05, 0.4, m.usb, 0, 0, 0, 0.02), hitPad(1, 0.3, 0.6, 0, 0.1, 0))
    conn.position.set(cx, TABLE_TOP + 0.04, cubbyZ)
    add(conn, 700, 'drop', 'tableConn')
    if (p.mode === 'MTR' && p.hasController) {
      // Tilted away from the display wall, so the screen faces the people at the table
      const tap = new THREE.Group()
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), m.laptopScreen)
      screen.rotation.x = -Math.PI / 2
      screen.position.y = 0.062
      tap.add(boxMesh(0.95, 0.12, 0.65, m.dark, 0, 0, 0, 0.04), screen, hitPad(1.3, 0.35, 0.95, 0, 0.1, 0))
      tap.position.set(cx - 0.1, TABLE_TOP + 0.19, cubbyZ + 0.85)
      tap.rotation.x = 0.35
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

    // Cable path (hidden until switched on): table connection → floor box → along the floor → up the display wall.
    // One line for the whole bundle; the drawing set has the cable-by-cable detail.
    const cableGroup = new THREE.Group()
    cableGroup.visible = showCablePath ?? false
    cableRef.current = cableGroup
    scene.add(cableGroup)
    if (p.cablePath) {
      // Drawn through the table and chairs, like a hidden line on a drawing: the route is under the floor anyway.
      const pathMat = new THREE.MeshBasicMaterial({ color: '#0fa597', toneMapped: false, transparent: true, opacity: 0.9, depthTest: false })
      const boxMat = new THREE.MeshBasicMaterial({ color: '#0c8a80', toneMapped: false, transparent: true, opacity: 0.55, depthTest: false })
      extraMats.push(pathMat, boxMat)
      const r = 0.08
      const wallZ = 0.12 // just in front of the wall, behind the credenza and the display
      const runs: [THREE.Vector3, THREE.Vector3][] = [
        [new THREE.Vector3(cx, TABLE_TOP, cubbyZ), new THREE.Vector3(cx, r, cubbyZ)],
        [new THREE.Vector3(cx, r, cubbyZ), new THREE.Vector3(cx, r, wallZ)],
        [new THREE.Vector3(cx, r, wallZ), new THREE.Vector3(cx, p.cablePath.wallBoxFt, wallZ)],
      ]
      for (const [a, b] of runs) {
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, 10, false), pathMat)
        tube.renderOrder = 8
        add(tube, 0, 'drop', undefined, cableGroup)
        const joint = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), pathMat)
        joint.position.copy(b)
        joint.renderOrder = 8
        add(joint, 0, 'drop', undefined, cableGroup)
      }
      const floorBox = boxMesh(1, 0.04, 1, boxMat, cx, 0.02, cubbyZ)
      const wallBox = boxMesh(0.4, 0.5, 0.04, boxMat, cx, p.cablePath.wallBoxFt, 0.1)
      for (const b of [floorBox, wallBox]) {
        b.renderOrder = 7
        add(b, 0, 'drop', undefined, cableGroup)
      }
      const { sprite, texture } = zoneLabel(`CABLE PATH · ≈ ${len(p.cablePath.lengthFt, p.units).toUpperCase()}`, '#0c8a80')
      labelTextures.push(texture)
      extraMats.push(sprite.material)
      sprite.position.set(cx + 2.2, 0.7, Math.max(cubbyZ / 2, 1.6))
      add(sprite, 0, 'drop', undefined, cableGroup)
    }

    // Laptop on the near (right) side, facing the person in that chair, with its USB-C cable to the table connection
    if (p.laptop) {
      const lx = cx + halfW * 0.55
      // One seat further down so the touch controller stays visible, or more if the screen would hide a mic pod
      const spots = [1, 2, 3].map((n) => cubbyZ + ASSUMPTIONS.seatWidthFt * n + 0.6).filter((z) => z < t.frontGapFt + t.lengthFt - 0.8)
      const hidesPod = (z: number) => (p.micPodPositionsFt ?? []).some((pod) => pod > z - 2.2 && pod < z + 0.4)
      const lz = spots.find((z) => !hidesPod(z)) ?? cubbyZ + ASSUMPTIONS.seatWidthFt + 0.6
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

    // Hover labels and click-to-inspect
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let selected: THREE.Object3D | null = null
    // A close-up picture of one device's 3D model, for the card when there is no manufacturer photo
    const snapshot = (obj: THREE.Object3D) => {
      const copy = obj.clone(true)
      copy.visible = true
      const pads: THREE.Object3D[] = []
      copy.traverse((o) => {
        if ((o as THREE.Mesh).material === hitMat) pads.push(o)
      })
      pads.forEach((o) => o.removeFromParent())
      const studio = new THREE.Scene()
      const key = new THREE.DirectionalLight(0xffffff, 2.4)
      key.position.set(4, 8, 10)
      studio.add(copy, key, new THREE.HemisphereLight(0xffffff, 0xb9b2a6, 1.6))
      const ball = new THREE.Box3().setFromObject(copy).getBoundingSphere(new THREE.Sphere())
      const cam = new THREE.PerspectiveCamera(30, 3 / 2, 0.01, 200)
      const dir = SNAPSHOT_FROM[obj.userData.device as DeviceKey] ?? [0.5, 0.8, 1]
      key.target.position.copy(ball.center)
      key.position.add(ball.center)
      studio.add(key.target)
      cam.position.copy(ball.center).addScaledVector(new THREE.Vector3(...dir).normalize(), ball.radius * 3.6)
      cam.lookAt(ball.center)
      const ratio = renderer.getPixelRatio()
      renderer.setPixelRatio(1)
      renderer.setSize(960, 640, false)
      renderer.render(studio, cam)
      const url = renderer.domElement.toDataURL()
      renderer.setPixelRatio(ratio)
      resize()
      return url
    }
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hits = ray.intersectObjects(pickable, true).map((h) => ({ obj: owner(h.object), pad: (h.object as THREE.Mesh).material === hitMat }))
      // A small device wins over its neighbour's click area, and both win over the big surface behind them
      const big = (o: THREE.Object3D | null) => o?.userData.device === 'table' || o?.userData.device === 'display'
      const hit = hits.find((h) => !h.pad && !big(h.obj)) ?? hits.find((h) => h.pad) ?? hits[0]
      return { obj: hit?.obj ?? null, x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const onMove = (e: PointerEvent) => {
      const { obj, x, y } = pick(e)
      renderer.domElement.style.cursor = obj ? 'pointer' : 'grab'
      setTip(obj ? { x, y, text: (obj.userData.info as DeviceInfo).title } : null)
    }
    let down = { x: 0, y: 0 }
    const onDown = (e: PointerEvent) => {
      controls.enableZoom = true
      down = { x: e.clientX, y: e.clientY }
    }
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return // that was an orbit drag, not a click
      const { obj } = pick(e)
      if (obj) select(obj)
    }
    const select = (obj: THREE.Object3D | null) => {
      selected = obj
      controls.enabled = !obj // hold the view while a device is in focus
      setPicked(obj ? { info: obj.userData.info as DeviceInfo, model: snapshot(obj) } : null)
      setTip(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selected) select(null)
    }
    window.addEventListener('keydown', onKey)
    const onLeave = () => {
      controls.enableZoom = false
      setTip(null)
    }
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
      camera.fov = fovFor(camera.aspect)
      // On phones the toolbars cover the top of the view: draw the room a little lower so they don't overlap it
      const drop = w < PHONE_PX ? Math.round(h * PHONE_DROP) : 0
      if (drop) camera.setViewOffset(w, h, 0, -drop, w, h)
      else camera.clearViewOffset()
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // Animation: intro (walls rise, furniture drops in, camera glides), then device lift and the sonar pulse
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3)
    let raf = 0
    let introDone = false
    const finishIntro = () => {
      introDone = true
      for (const r of reveals) {
        r.obj.visible = true
        if (r.kind === 'rise') r.obj.scale.y = 1
        else r.obj.position.y = r.y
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
      }
      if (!reduce) {
        for (const pl of pulses) {
          const k = (now / 2400 + pl.phase) % 1
          pl.mesh.scale.setScalar(0.08 + k * 0.92)
          pl.mat.opacity = 0.7 * (1 - k)
        }
      }
      // The room is blurred behind the card, so hold the last frame until it closes
      if (!selected) {
        controls.update()
        renderer.render(scene, camera)
      }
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
      fadeTex.dispose()
      screenTex.dispose()
      screenMat.dispose()
      renderer.dispose()
      coverageRef.current = null
      cableRef.current = null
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
    <div className={`room3d${picked ? ' spotlit' : ''}`} ref={host}>
      {tip && (
        <div className="tip3d" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
          <small>click for details</small>
        </div>
      )}
      <span className="hint3d">
        {TOUCH ? 'Swipe sideways to orbit · tap a device for details' : 'Drag to orbit · click, then scroll to zoom · click a device for details'}
      </span>
      {picked && <DeviceSpotlight {...picked} onClose={close} />}
    </div>
  )
}

/** White in the middle fading to almost nothing at the rim: gives the coverage circles their soft falloff. */
function radialFade(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.5, 'rgba(255,255,255,0.5)')
  grad.addColorStop(1, 'rgba(255,255,255,0.18)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

/** The pickable ancestor that carries device info. */
function owner(o: THREE.Object3D | null): THREE.Object3D | null {
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.info) return x
  return null
}

/** A pill label that always faces the camera, for the coverage zones. */
function zoneLabel(text: string, color: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const g = c.getContext('2d')!
  g.fillStyle = color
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
