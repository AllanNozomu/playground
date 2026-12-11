// A small turntable view of one building, shown in the landmark window.
// It gets its own WebGL context only while the window is open, and gives it
// back on close, so it costs nothing the rest of the time.

import * as THREE from 'three';
import { getModel } from './models.js';

export class ModelPreview {
  constructor(container, mats) {
    this.container = container;
    this.mats = mats;
    this.renderer = null;
  }

  show(b) {
    this.stop();
    const canvas = document.createElement('canvas');
    this.container.replaceChildren(canvas);
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#dff1ff', '#7a6a4f', 0.9));
    const sun = new THREE.DirectionalLight('#fff1d6', 2);
    sun.position.set(-3, 5, 4);
    scene.add(sun);

    // The model, centred on the origin so it spins in place.
    const model = getModel(b);
    const spin = new THREE.Group();
    const box = new THREE.Box3();
    for (const k of ['plain', 'wall', 'glass']) {
      if (!model[k]) continue;
      model[k].computeBoundingBox();
      box.union(model[k].boundingBox);
      spin.add(new THREE.Mesh(model[k], this.mats[k]));
    }
    const center = box.getCenter(new THREE.Vector3());
    for (const m of spin.children) m.position.set(-center.x, -box.min.y, -center.z);
    scene.add(spin);

    // Frame the whole building, looking slightly down at it.
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(0.5, size.length() / 2);
    const camera = new THREE.PerspectiveCamera(30, w / h, 0.05, 500);
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05;
    const midY = size.y / 2;
    camera.position.set(0, midY + dist * 0.45, dist);
    camera.lookAt(0, midY, 0);

    renderer.setAnimationLoop((t) => {
      spin.rotation.y = t * 0.0005;
      renderer.render(scene, camera);
    });
  }

  stop() {
    if (!this.renderer) return;
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer = null;
    this.container.replaceChildren();
  }
}
