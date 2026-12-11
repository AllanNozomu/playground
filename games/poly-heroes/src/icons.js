// Renders each item's 3D model once into a small PNG used as its inventory icon.
import * as THREE from 'three';
import { itemPreview } from './items.js';

export class IconRenderer {
  constructor(size = 96) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 3, 4);
    this.scene.add(key);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
    this.cache = new Map();
    this._box = new THREE.Box3();
    this._sphere = new THREE.Sphere();
  }

  get(id) {
    if (this.cache.has(id)) return this.cache.get(id);

    const obj = itemPreview(id);
    obj.updateMatrixWorld(true);
    this._box.setFromObject(obj).getBoundingSphere(this._sphere);
    obj.position.sub(this._sphere.center);
    this.scene.add(obj);

    const dist = this._sphere.radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.95;
    this.camera.position.set(0.45, 0.4, 1).normalize().multiplyScalar(dist);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);

    const url = this.renderer.domElement.toDataURL('image/png');
    this.scene.remove(obj);
    this.cache.set(id, url);
    return url;
  }
}
