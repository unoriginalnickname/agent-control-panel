import * as THREE from 'three'

/** An object's material(s), whatever kind of object it is. */
function materialsOf(o: THREE.Object3D): THREE.Material[] {
  const m: unknown = 'material' in o ? o.material : null
  return (Array.isArray(m) ? (m as unknown[]) : [m]).filter((x): x is THREE.Material => x instanceof THREE.Material)
}

/** Frees every geometry, material and material texture under `root` (the GPU keeps them until told). */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ('geometry' in o && o.geometry instanceof THREE.BufferGeometry) o.geometry.dispose()
    for (const m of materialsOf(o)) {
      if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose()
      m.dispose()
    }
  })
}
