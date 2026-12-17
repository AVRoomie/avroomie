// Shape of a product file in data/products/*.json (spec §8).
// Only the fields the engine reads are typed; the files hold more (ports, power, mounting...).
// null always means "not stated by the manufacturer", never "no".

export interface TableOption {
  model: string
  part_number?: string
  included: boolean
  included_in_kit?: string
  usb_pd?: boolean | null
  usb_pd_watts?: number | null
  /** Shown after the wattage, e.g. "(with the 65W adapter in the kit)". */
  usb_pd_note?: string
  pd_requires?: string
  laptop_requires?: string
  max_run_m?: number
  max_run_requires?: string
  display_side?: { to_bar: string[]; power: string; wiring_diagram?: string; hdmi_out_rate?: string }
  /** The laptop cable that ships with the table box. */
  table_cable?: { type: string; length_m: number; included: boolean; source: string }
  max_run_by_cable?: { value: { cable: string; max_m: number }[]; source: string }
}

/** Microsoft Teams Rooms on Android certification, from Microsoft's certified-devices list. */
export interface MtrCertification {
  android_certified: boolean | null
  android_version: number | null
  /** YYYY-MM-DD */
  cert_end_date: string | null
  notes?: string
  source: string
  verified: string | null
}

export interface Product {
  id: string
  brand: string
  model: string
  /** announced = not yet shipping: hidden unless the user asks to see announced products. */
  status: 'active' | 'announced' | 'discontinued'
  /** For announced products: expected availability (YYYY-MM-DD or text), null = unconfirmed. */
  availability?: string | null
  /** Manufacturer field notices (e.g. Cisco FNs), shown as information on the card. */
  field_notices?: { id: string; title: string; date: string; url: string }[]
  coverage: {
    room_types: string[]
    max_seats: number | null
    max_room_length_ft: number | null
    max_room_width_ft?: number | null
    mic_pickup_range_ft: number | null
    /** People the built-in mics are rated for; more seats need at least one external mic (e.g. Cisco Room Bar: 5). */
    builtin_mic_max_seats?: number | null
  }
  modes: {
    byod: boolean | null
    byod_connection?: string
    mtr: boolean | null
    mtr_compute: string | null
    /** In this mode the manufacturer sells a different model (e.g. Room Bar BYOD for laptop-only rooms): product id. */
    use_instead?: { BYOD?: { id: string; model: string }; MTR?: { id: string; model: string } }
  }
  power?: { bar: string | null; controller: string | null }
  mtr_certification?: MtrCertification
  /** Datasheets and guides, by kind (URL or a short citation). */
  sources?: Record<string, string>
  /** Laptop-only setup steps from the manufacturer's admin guide, shown on the bar's card. */
  byod_setup?: { steps: string[]; source: string; verified: string | null }
  /** What mounting ships with the bar. Differs per product: some include a wall mount, some only a clamp. */
  bar_mount?: { wall_mount_included: boolean | null; in_box: string | null; notes?: string; source: string; verified: string | null }
  /** Manufacturer page listing the ports, domains and services the device needs (task D5). */
  network_requirements?: { url: string; title: string; verified: string | null }
  /**
   * Sold as a bundle (bar + controller under one part number). \`model\` stays the bar itself, for drawings and network
   * tables; cards and the parts list use the bundle name (site review 2).
   */
  bundle?: { name: string; part_number: string | null; part_note?: string; contains: string[]; source: string; verified: string | null }
  /** Camera: the widest horizontal field of view one frame sees (lens, not pan/tilt), in degrees. */
  camera?: { hfov_deg: number | null; pan_coverage_deg?: number; source: string; notes?: string; verified: string | null }
  dimensions?: { height_in: number | null; width_in: number | null; depth_in: number | null; mount_offset_in: number | null; source: string }
  /** Accessories the manufacturer lists for this bar. When present, the engine only adds mics that are on it. */
  compatible_accessories?: { value: { model: string; generation?: number }[]; source: string; verified: string | null }
  displays: {
    /** Highest output, e.g. 1080p, 4K30, 4K60; plain "4K" = frame rate not published. */
    max_resolution?: string | null
    max_in_byod: number | null
    /** Screens in a laptop-only room (no touch controller), when lower than max_in_byod (e.g. Neat Bar 2 without Neat Pad). */
    max_in_byod_only?: number | null
    max_in_mtr: number | null
  }
  companions: {
    mic_pods: {
      supported: boolean | null
      model: string | null
      max: number | null
      /** Radius: how far one pod picks up in each direction. */
      pickup_range_ft?: number | null
      /** Manufacturer placement limits: bar to first pod, and pod to pod. */
      placement?: { first_max_ft: number; spacing_max_ft: number }
      cable_ft?: number
      hub?: { model: string; part_number?: string; inputs: number; cable_ft?: number; max_count?: number }
      extension?: { model: string; part_number: string; length_ft: number; max_count: number }
      cat_coupler?: { model: string; part_number: string; max_run_ft: number; cable: string }
      topology?: string
      part_number?: string
      /** Accessory generation (Rally Mic Pod = 1, Rally Mic Pod 2 = 2): generations don't mix. */
      generation?: number
      /** Pods that daisy-chain over Cat cable from a bar port, instead of through a hub. */
      connection?: {
        bar_port: string
        cable: string
        host_max_m?: number | null
        host_max_cat5e_m?: number
        between_pods_max_m?: number | null
        notes?: string
        chain_max?: number
      }
      /** Another part the mics need, named by the manufacturer (e.g. an audio bridge); no part number unless published. */
      requires?: string
    }
    controller: {
      model: string | null
      included: boolean
      included_in_kit?: string
      connection?: string | null
      cable_note?: string
      /** How the controller takes power over its network port, as published. */
      poe?: { value: string; source: string; notes?: string; verified: string | null }
      /** Cables in the controller's box: the link to the bar and the laptop cable, in metres. */
      included_cables?: { link_m?: number; laptop_m?: number; source: string; notes?: string; verified: string | null }
      /** Minimum cable for the controller's network run, as published. */
      cable_spec?: { value: string; source: string; notes?: string; verified: string | null }
      /** How the controller finds the bar, when it pairs over the network (IT must allow it). */
      pairing?: { value: string; source: string; notes?: string; verified: string | null }
      /** A PoE injector the manufacturer sells for this controller, for a table port without PoE. */
      poe_injector?: { model: string; part_number: string | null; source: string; notes?: string; verified: string | null }
    }
    table_connectivity: {
      options: TableOption[]
      /** Last sentence of the 'no first-party kit' card line, when the bar has a better answer than a table outlet. */
      card_note?: string
    }
  }
}
