// Préparation de la carte graphique pendant que la ville se construit : images envoyées et matières compilées une à une,
// au lieu de tout faire attendre à la première image.
import * as THREE from 'three';

const TX = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'emissiveMap', 'alphaMap'], seul = l => ({ traverse(f) { l.forEach(f); }, traverseVisible() {} });
const genre = o => (o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : '') + (o.isSkinnedMesh ? 's' : '') + (o.morphTargetInfluences ? 'm' : '') + (o.geometry && o.geometry.attributes.color ? 'v' : '');
let tri; const triangle = () => tri || (tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, -3, 1, -1, -3, 0, 1, -3], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)).setIndex([0, 1, 2]));

export class Chauffe {
  constructor(r, scene) { this.r = r; this.sc = scene; this.vus = new WeakMap(); this.tex = new WeakSet(); this.images = []; this.file = []; this.cours = 0; this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.cible = null; }
  // `cible` : même format que l'image du jeu (null = l'écran)
  format(cible) { this.cible = cible; if (cible && !this.rt) this.rt = new THREE.WebGLRenderTarget(4, 4, { type: cible.texture.type, format: cible.texture.format, samples: cible.samples }); }
  vu(m, g) { let s = this.vus.get(m); if (!s) { this.vus.set(m, s = new Set()); this.images.push(m); } if (s.has(g)) return true; s.add(g); return false; }
  matiere(m) { if (!m || this.vu(m, '')) return; const o = new THREE.Mesh(triangle(), m); o.receiveShadow = true; this.file.push(o); }
  objet(o) { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; let neuf = false; for (const m of [].concat(o.material)) if (!this.vu(m, genre(o))) neuf = true; if (neuf) this.file.push(o); }
  image() { while (this.images.length) { const m = this.images[this.images.length - 1]; for (const k of TX) { const t = m[k]; if (!t || this.tex.has(t) || !t.version || t.isRenderTargetTexture || !t.image || t.image.complete === false) continue; this.tex.add(t); this.r.initTexture(t); return true; } this.images.pop(); if (TX.some(k => m[k] && !m[k].version)) (this.tard || (this.tard = [])).push(m); } return false; }
  compile() {
    const o = this.file.shift(); if (!o) return false; const r = this.r, old = r.getRenderTarget(), sc = this.sc; let p; r.setRenderTarget(this.cible ? this.rt : null); sc.traverseVisible = f => { for (const l of sc.children) if (l.isLight) f(l); }; /* seules les lumières comptent ici : inutile de parcourir toute la ville */ try { p = r.compileAsync(seul([o]), this.cam, this.sc); } catch (e) { console.warn(e); } finally { delete sc.traverseVisible; r.setRenderTarget(old); }
    if (p) { this.cours++; p.catch(() => {}).then(() => { this.cours--; }); } return true;
  }
  // un peu de travail, jusqu'à `ms`
  pas(ms = 8) { const t = performance.now(); let q; do q = [this.image(), this.compile()].some(Boolean); while (q && performance.now() - t < ms); return q; }
  reprend() { if (this.tard) { this.images.push(...this.tard); this.tard = null; } }
}
