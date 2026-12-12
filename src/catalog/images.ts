// Manufacturer product photos, linked from the manufacturer's own site (never copied into this repo).
// Keys in data/device-images.json are a product id (video bars) or the exact catalog model name (accessories).
import images from '../../data/device-images.json'

export interface DeviceImage {
  src: string
  /** Manufacturer page the photo comes from; shown as the credit link. */
  page: string
  credit: string
  /**
   * How the card shows the photo: 'crop-top' hides the lower part (certification badges), 'fill' lets a photo
   * taken in a room fill the panel, 'lighten' turns a light grey studio background white.
   */
  look?: string
}

const IMAGES: Record<string, DeviceImage> = images

/**
 * The photos are copyrighted and we don't have the manufacturers' permission yet, so the live site shows the
 * 3D models. Set this to true once permission is in place. Local development always shows the photos.
 */
const PHOTOS_ON_LIVE_SITE = false
const showPhotos = import.meta.env.DEV || PHOTOS_ON_LIVE_SITE

/** undefined = no photo to show; the UI shows the 3D model instead. */
export const imageFor = (key: string | null | undefined): DeviceImage | undefined =>
  showPhotos && key ? IMAGES[key] : undefined

export const IMAGE_KEYS = Object.keys(IMAGES)
