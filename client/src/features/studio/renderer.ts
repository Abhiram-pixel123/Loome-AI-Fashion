import type { GarmentSpec } from './GarmentArt';

/**
 * GarmentRenderer contract — the seam between Loome Studio's state and
 * whatever draws the garment.
 *
 * CURRENTLY IMPLEMENTED: "svg-2d" (GarmentArt) — front/back schematic, zoom,
 * live colour/fabric/pattern/neckline/sleeve/length/fit/embroidery updates.
 *
 * PLANNED (Phase 3): "three-3d" — React Three Fiber + drei, GLB garment
 * bases per garmentType (uploaded as ASSET_3D files), PBR materials whose
 * baseColor/normal/roughness maps come from the selected fabric, morph
 * targets or swappable meshes for neckline/sleeve/length, OrbitControls for
 * 360° rotation. It will consume the exact same GarmentSpec.
 */
export interface GarmentRenderer {
  id: 'svg-2d' | 'three-3d';
  label: string;
  supports: { rotate360: boolean; views: ('front' | 'back' | 'side')[]; zoom: boolean };
}

export const RENDERERS: Record<GarmentRenderer['id'], GarmentRenderer & { available: boolean }> = {
  'svg-2d': { id: 'svg-2d', label: '2D schematic preview', supports: { rotate360: false, views: ['front', 'back'], zoom: true }, available: true },
  'three-3d': { id: 'three-3d', label: '3D preview', supports: { rotate360: true, views: ['front', 'back', 'side'], zoom: true }, available: false },
};

export type StudioSpec = GarmentSpec;
