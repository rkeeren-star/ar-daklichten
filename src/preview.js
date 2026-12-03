import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildSkylight, disposeObject } from './skylight.js';

// 3D-voorbeeldkamer voor als AR niet beschikbaar is (desktop) of als startscherm.
export class PreviewRoom {
  constructor(renderer, camera, domElement) {
    this.renderer = renderer;
    this.camera = camera;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdedad3);
    this.ceilingHeight = 2.6;
    this.roomSize = 4.5;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc7b39a, 1.6));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const sun = new THREE.DirectionalLight(0xfff1dc, 5);
    sun.position.set(2.0, 12, 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6;
    sun.shadow.camera.bottom = -6;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(sun.target);

    this.roomGroup = new THREE.Group();
    this.scene.add(this.roomGroup);

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.0;
    this.controls.maxDistance = 3.4;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minPolarAngle = Math.PI * 0.05;
  }

  buildRoom() {
    disposeObject(this.roomGroup);
    this.roomGroup.clear();
    const S = this.roomSize;
    const H = this.ceilingHeight;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xb48a5e, roughness: 0.75 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), floorMat);
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    const wall = (rotY, x, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(S, H), wallMat);
      m.rotation.y = rotY;
      m.position.set(x, H / 2, z);
      m.receiveShadow = true;
      this.roomGroup.add(m);
    };
    wall(0, 0, -S / 2);
    wall(Math.PI, 0, S / 2);
    wall(Math.PI / 2, -S / 2, 0);
    wall(-Math.PI / 2, S / 2, 0);

    // Wat meubels voor de schaal
    const furn = new THREE.MeshStandardMaterial({ color: 0x55606a, roughness: 0.8 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a5534, roughness: 0.6 });
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      this.roomGroup.add(m);
    };
    // bank tegen de achterwand
    add(new THREE.BoxGeometry(2.0, 0.42, 0.9), furn, 0, 0.21, -S / 2 + 0.5);
    add(new THREE.BoxGeometry(2.0, 0.45, 0.2), furn, 0, 0.62, -S / 2 + 0.12);
    // salontafel
    add(new THREE.BoxGeometry(1.0, 0.05, 0.6), wood, 0, 0.42, -S / 2 + 1.55);
    for (const [x, z] of [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]]) {
      add(new THREE.BoxGeometry(0.04, 0.4, 0.04), wood, x, 0.2, -S / 2 + 1.55 + z);
    }
    // plantenbak
    add(new THREE.CylinderGeometry(0.2, 0.16, 0.45, 24), new THREE.MeshStandardMaterial({ color: 0xe6e1d8 }), S / 2 - 0.45, 0.225, -S / 2 + 0.45);
    add(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4f7a44, roughness: 0.9 }), S / 2 - 0.45, 0.8, -S / 2 + 0.45);
  }

  setSkylight(cfg) {
    const w = cfg.w / 100;
    const d = cfg.d / 100;
    const needed = Math.max(4.5, Math.max(w, d) + 2.2);
    const roomChanged = Math.abs(needed - this.roomSize) > 0.01 || !this.roomGroup.children.length;
    this.roomSize = needed;
    if (roomChanged) {
      this.buildRoom();
      const S = this.roomSize;
      this.camera.position.set(S / 2 - 0.7, 1.55, S / 2 - 0.7);
      this.controls.target.set(0, this.ceilingHeight - 0.15, 0);
      this.controls.update();
    }
    if (this.skylight) {
      this.scene.remove(this.skylight);
      disposeObject(this.skylight);
    }
    this.skylight = buildSkylight(cfg, { mode: 'preview', ceilingSize: this.roomSize });
    this.skylight.position.y = this.ceilingHeight;
    this.scene.add(this.skylight);
  }

  update() {
    this.controls.update();
    // camera binnen de kamer houden
    const p = this.camera.position;
    const lim = this.roomSize / 2 - 0.15;
    p.x = THREE.MathUtils.clamp(p.x, -lim, lim);
    p.z = THREE.MathUtils.clamp(p.z, -lim, lim);
    p.y = THREE.MathUtils.clamp(p.y, 0.4, this.ceilingHeight - 0.15);
  }
}
