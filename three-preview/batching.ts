import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake static objects into world space; never traverse interactive subtrees.
export function batchStatic(scene: THREE.Scene, excluded: THREE.Object3D[]) {
  const skip = new Set(excluded);
  const meshes = new Map<string, { material: THREE.Material; cast: boolean; receive: boolean; geometries: THREE.BufferGeometry[] }>();
  const lines = new Map<string, { material: THREE.LineBasicMaterial; positions: number[] }>();
  const originals: THREE.Object3D[] = [];
  const geometries = new Set<THREE.BufferGeometry>(), lineMaterials = new Set<THREE.Material>();
  scene.updateMatrixWorld(true);
  function visit(object: THREE.Object3D) {
    if (skip.has(object)) return;
    if (object instanceof THREE.Mesh && !Array.isArray(object.material)) {
      const source = object.geometry;
      const geometry = source.index ? source.toNonIndexed() : source.clone();
      geometry.applyMatrix4(object.matrixWorld);
      // These untextured materials only need a common position/normal/UV layout.
      for (const name of Object.keys(geometry.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
      }
      if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
      if (!geometry.hasAttribute('uv')) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
      geometry.clearGroups();
      const key = `${object.material.uuid}/${object.castShadow}/${object.receiveShadow}`;
      let batch = meshes.get(key);
      if (!batch) {
        batch = { material: object.material, cast: object.castShadow, receive: object.receiveShadow, geometries: [] };
        meshes.set(key, batch);
      }
      batch.geometries.push(geometry);
      geometries.add(source); originals.push(object);
    } else if (object instanceof THREE.Line && object.material instanceof THREE.LineBasicMaterial) {
      const material = object.material;
      const key = `${material.color.getHex()}/${material.opacity}/${material.transparent}`;
      let batch = lines.get(key);
      if (!batch) {
        batch = { material: material.clone(), positions: [] };
        lines.set(key, batch);
      }
      const positions = object.geometry.getAttribute('position'), index = object.geometry.index;
      const count = index ? index.count : positions.count;
      const step = object instanceof THREE.LineSegments ? 2 : 1;
      const point = new THREE.Vector3();
      for (let i = 0; i + 1 < count; i += step) {
        for (const j of [i, i + 1]) {
          point.fromBufferAttribute(positions, index ? index.getX(j) : j).applyMatrix4(object.matrixWorld);
          batch.positions.push(point.x, point.y, point.z);
        }
      }
      geometries.add(object.geometry); lineMaterials.add(material); originals.push(object);
    }
    for (const child of object.children) visit(child);
  }
  visit(scene);
  for (const batch of meshes.values()) {
    const geometry = mergeGeometries(batch.geometries, false);
    if (!geometry) throw new Error('Static scenery geometry mismatch');
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, batch.material);
    mesh.castShadow = batch.cast; mesh.receiveShadow = batch.receive;
    scene.add(mesh);
    for (const source of batch.geometries) source.dispose();
  }
  for (const batch of lines.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
    geometry.computeBoundingSphere();
    scene.add(new THREE.LineSegments(geometry, batch.material));
  }
  for (const object of originals) object.removeFromParent();
  for (const geometry of geometries) geometry.dispose();
  for (const material of lineMaterials) material.dispose();
  function prune(object: THREE.Object3D) {
    if (skip.has(object)) return;
    for (const child of [...object.children]) {
      prune(child);
      if (child instanceof THREE.Group && child.children.length === 0 && !skip.has(child)) child.removeFromParent();
    }
  }
  prune(scene);
}
