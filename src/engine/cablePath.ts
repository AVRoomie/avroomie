// Cable path from the table to the display wall (spec v0.3): the default route and the alternatives an
// integrator would weigh. Pure logic. Every length is an estimate from the room plan plus the allowances below;
// the real route depends on the building (slab, floor below, ceiling, furniture), so it is field verified.
import { ELEVATION } from './display'
import { tableConnFt, type RoomPlan } from './layout'

export type RouteId = 'floor-box' | 'poke-thru' | 'raised-floor' | 'floor-and-wall' | 'ceiling'

/**
 * Route allowances, in feet. Typical field values, not from a datasheet (reviewed with Jonathan, 2026-12-16).
 */
export const ROUTE_ASSUMPTIONS = {
  tableHeightFt: 2.5, // 30" table top
  serviceLoopFt: 4, // 2 ft at each end, so the table box and the wall devices can be pulled out for service
  raisedFloorFt: 1, // depth of the access floor cavity
  floorBelowFt: 3, // through the slab and across the ceiling space of the floor below, each way
}

export interface Segment {
  label: string
  ft: number
}

export interface CableRoute {
  id: RouteId
  name: string
  /** The path in one line, table end first. */
  path: string
  segments: Segment[]
  /** Sum of the segments, rounded up to the next foot. */
  lengthFt: number
  /** What the building trades provide for this route. */
  infrastructure: string[]
  goodFor: string
  watchOut: string
  isDefault: boolean
}

/** Where the cable path starts: the table connection, measured from the display wall, on the table's centre line. */
export const pathStartFt = (plan: RoomPlan) => tableConnFt(plan.table)

const round1 = (x: number) => Math.round(x * 10) / 10

function route(r: Omit<CableRoute, 'lengthFt' | 'isDefault'>): CableRoute {
  const segments = r.segments.map((s) => ({ ...s, ft: round1(s.ft) }))
  return { ...r, segments, lengthFt: Math.ceil(segments.reduce((sum, s) => sum + s.ft, 0)), isDefault: r.id === 'floor-box' }
}

/**
 * The cable routes from the table connection to the box behind the display, default first.
 * boxAffIn: height of that box above the floor; ceilingAffIn: ceiling height.
 */
export function cableRoutes(plan: RoomPlan, boxAffIn: number, ceilingAffIn = ELEVATION.ceilingAffIn): CableRoute[] {
  const A = ROUTE_ASSUMPTIONS
  const toWall = pathStartFt(plan)
  const box = boxAffIn / 12
  const ceiling = ceilingAffIn / 12
  const toSideWall = plan.widthFt.value / 2 // the table sits on the room's centre line
  const drop: Segment = { label: 'Down through the table base', ft: A.tableHeightFt }
  const loops: Segment = { label: `Service loops (${A.serviceLoopFt / 2} ft each end)`, ft: A.serviceLoopFt }

  return [
    route({
      id: 'floor-box',
      name: 'Floor box (default)',
      path: 'Table → floor box under the table → conduit in the floor → up inside the display wall → box behind the display',
      segments: [drop, { label: 'Floor box to display wall, in the floor', ft: toWall }, { label: 'Up inside the wall to the box', ft: box }, loops],
      infrastructure: ['Floor box with power and data under the table', 'Conduit in the floor slab to the display wall', 'Conduit or open path up inside the wall'],
      goodFor: 'New builds and full renovations: nothing visible, nothing to trip over.',
      watchOut: 'The floor has to be cut or the conduit placed before the slab is poured. The table must sit over the box.',
    }),
    route({
      id: 'poke-thru',
      name: 'Poke-thru',
      path: 'Table → poke-thru device cored through the slab → ceiling space of the floor below → back up into the display wall → box',
      segments: [
        drop,
        { label: 'Down through the slab', ft: A.floorBelowFt },
        { label: 'Across the ceiling of the floor below', ft: toWall },
        { label: 'Back up into the display wall', ft: A.floorBelowFt },
        { label: 'Up inside the wall to the box', ft: box },
        loops,
      ],
      infrastructure: ['Fire-rated poke-thru device under the table', 'Core drill through the slab', 'Access to the ceiling of the floor below'],
      goodFor: 'Existing buildings with a concrete slab where no conduit was cast in.',
      watchOut: 'Needs the floor below (often another tenant) and approval to core the slab. Longest route.',
    }),
    route({
      id: 'raised-floor',
      name: 'Raised floor',
      path: 'Table → floor tile with a box → under the access floor → up inside the display wall → box',
      segments: [
        drop,
        { label: 'Down into the floor cavity', ft: A.raisedFloorFt },
        { label: 'Under the raised floor to the display wall', ft: toWall },
        { label: 'Up from the cavity, inside the wall, to the box', ft: A.raisedFloorFt + box },
        loops,
      ],
      infrastructure: ['Floor tile with a box under the table', 'Open cavity under the access floor'],
      goodFor: 'Buildings that already have an access floor: easy to change later, cables lay in.',
      watchOut: 'Only where the access floor exists. Keep data and power apart in the cavity.',
    }),
    route({
      id: 'floor-and-wall',
      name: 'Along the floor and wall',
      path: 'Table → low-profile floor raceway to the side wall → raceway along the side wall → across the display wall → box',
      segments: [
        drop,
        { label: 'Floor raceway to the side wall', ft: toSideWall },
        { label: 'Along the side wall to the display wall', ft: toWall },
        { label: 'Along the display wall to the display', ft: toSideWall },
        { label: 'Up the wall to the box', ft: box },
        loops,
      ],
      infrastructure: ['Low-profile floor raceway (surface)', 'Surface raceway along the walls'],
      goodFor: 'Retrofits and leased spaces where the floor cannot be cut.',
      watchOut: 'Visible, and the floor raceway crosses a walkway: keep it low-profile and taped down. Long run.',
    }),
    route({
      id: 'ceiling',
      name: 'Ceiling drop',
      path: 'Table → power pole or cable drop up to the ceiling → above the ceiling to the display wall → down inside the wall → box',
      segments: [
        { label: 'Up a pole from the table to the ceiling', ft: ceiling - A.tableHeightFt },
        { label: 'Above the ceiling to the display wall', ft: toWall },
        { label: 'Down inside the wall to the box', ft: ceiling - box },
        loops,
      ],
      infrastructure: ['Power pole or ceiling cable drop at the table', 'Access above the ceiling'],
      goodFor: 'Rooms where the floor is off limits but the ceiling is open.',
      watchOut: 'The pole is in the room and can block sightlines to the display. Least tidy option.',
    }),
  ]
}
