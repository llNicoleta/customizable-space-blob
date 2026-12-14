import * as THREE from 'three';
import * as dat from 'dat.gui';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DragControls } from 'three/examples/jsm/controls/DragControls.js';
import SimplexNoise from 'simplex-noise';
import { type Environment, loadEnvironments } from './environments';

const CAMERA_CONFIG = {
  fov: 55,
  near: 0.1,
  far: 1000,
  initialZ: 10,
} as const;

const NOISE_SPEED = {
  x: 0.0005,
  y: 0.0003,
  z: 0.0008,
} as const;

const NOISE_AMPLITUDE = 0.4;
const MAX_PIXEL_RATIO = 2;

export class SpaceBlobApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly environments: Environment[];
  private currentEnvIndex = 0;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly orbitControls: OrbitControls;
  private readonly dragControls: DragControls;
  private readonly gui: dat.GUI;

  private readonly blobGeometry: THREE.IcosahedronGeometry;
  private readonly blobMaterial: THREE.MeshPhongMaterial;
  private readonly blob: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshPhongMaterial>;
  private readonly baseDirections: Float32Array;

  private readonly sphereBgMaterial: THREE.MeshBasicMaterial;
  private readonly sphereBg: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;

  private readonly noise = new SimplexNoise();
  private readonly vertex = new THREE.Vector3();

  private isAnimating = true;
  private animationFrameId: number | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.environments = loadEnvironments();

    const initialEnv = this.environments[this.currentEnvIndex];

    this.blobGeometry = new THREE.IcosahedronGeometry(30, 10);
    this.baseDirections = SpaceBlobApp.computeBaseDirections(this.blobGeometry);
    this.blobMaterial = new THREE.MeshPhongMaterial({ map: initialEnv.blob });
    this.blob = new THREE.Mesh(this.blobGeometry, this.blobMaterial);
    this.blob.rotation.y = 0.002;

    const sphereBgGeometry = new THREE.SphereGeometry(5, 40, 40);
    this.sphereBgMaterial = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      map: initialEnv.sphere,
    });
    this.sphereBg = new THREE.Mesh(sphereBgGeometry, this.sphereBgMaterial);

    this.scene = this.createScene();
    this.camera = this.createCamera();
    this.scene.add(this.camera);

    this.renderer = this.createRenderer();
    this.orbitControls = this.createOrbitControls();
    this.dragControls = new DragControls([this.blob], this.camera, this.canvas);
    this.gui = this.createGUI();

    this.bindEvents();
    this.startRenderingLoop();
  }

  private static computeBaseDirections(geometry: THREE.BufferGeometry): Float32Array {
    const position = geometry.getAttribute('position');
    const directions = new Float32Array(position.count * 3);
    const v = new THREE.Vector3();

    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).normalize();
      directions[i * 3] = v.x;
      directions[i * 3 + 1] = v.y;
      directions[i * 3 + 2] = v.z;
    }

    return directions;
  }

  private static randomHexColor(): number {
    return Math.floor(Math.random() * 0xffffff);
  }

  private createScene(): THREE.Scene {
    const scene = new THREE.Scene();
    scene.add(this.sphereBg, this.blob);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(0, 50, -20);
    const ambientLight = new THREE.AmbientLight(0xffffff, 1);
    scene.add(directionalLight, ambientLight);

    return scene;
  }

  private createCamera(): THREE.PerspectiveCamera {
    const camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.fov,
      window.innerWidth / window.innerHeight,
      CAMERA_CONFIG.near,
      CAMERA_CONFIG.far
    );
    camera.position.z = CAMERA_CONFIG.initialZ;
    return camera;
  }

  private createRenderer(): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(window.innerWidth, window.innerHeight);
    return renderer;
  }

  private createOrbitControls(): OrbitControls {
    const controls = new OrbitControls(this.camera, this.canvas);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    return controls;
  }

  private createGUI(): dat.GUI {
    const gui = new dat.GUI({ closed: true });
    gui.add(this.camera.position, 'z').min(0).max(1000).step(10);
    return gui;
  }

  private bindEvents(): void {
    this.dragControls.addEventListener('dragstart', () => {
      this.orbitControls.enabled = false;
    });
    this.dragControls.addEventListener('dragend', () => {
      this.orbitControls.enabled = true;
    });

    this.canvas.addEventListener('dblclick', this.handleDoubleClick);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
  }

  private startRenderingLoop(): void {
    const render = () => {
      if (this.isAnimating) {
        this.animateBlob();
      }
      this.orbitControls.update();
      this.renderer.render(this.scene, this.camera);
      this.animationFrameId = requestAnimationFrame(render);
    };
    render();
  }

  private animateBlob(): void {
    const position = this.blobGeometry.getAttribute('position');
    const time = Date.now();
    const offsetX = time * NOISE_SPEED.x;
    const offsetY = time * NOISE_SPEED.y;
    const offsetZ = time * NOISE_SPEED.z;

    for (let i = 0; i < position.count; i++) {
      const bx = this.baseDirections[i * 3];
      const by = this.baseDirections[i * 3 + 1];
      const bz = this.baseDirections[i * 3 + 2];

      const perlin = this.noise.noise3D(bx + offsetX, by + offsetY, bz + offsetZ);
      const radius = perlin * NOISE_AMPLITUDE + 1;

      this.vertex.set(bx, by, bz).multiplyScalar(radius);
      position.setXYZ(i, this.vertex.x, this.vertex.y, this.vertex.z);
    }

    position.needsUpdate = true;
    this.blobGeometry.computeBoundingSphere();
  }

  private cycleEnvironment(delta: 1 | -1): void {
    const count = this.environments.length;
    this.currentEnvIndex = (this.currentEnvIndex + delta + count) % count;
    const env = this.environments[this.currentEnvIndex];

    this.blobMaterial.map = env.blob;
    this.blobMaterial.needsUpdate = true;
    this.sphereBgMaterial.map = env.sphere;
    this.sphereBgMaterial.needsUpdate = true;
  }

  private readonly handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  };

  private readonly handleDoubleClick = (): void => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }

    switch (event.code) {
      case 'KeyZ':
        this.blobMaterial.color.setHex(SpaceBlobApp.randomHexColor());
        break;
      case 'KeyX':
        this.blobMaterial.color.setHex(0xffffff);
        break;
      case 'Space':
        event.preventDefault();
        this.isAnimating = !this.isAnimating;
        this.orbitControls.autoRotate = !this.orbitControls.autoRotate;
        break;
      case 'ArrowRight':
        this.cycleEnvironment(1);
        break;
      case 'ArrowLeft':
        this.cycleEnvironment(-1);
        break;
    }
  };

  dispose(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleResize);
    this.orbitControls.dispose();
    this.dragControls.dispose();
    this.gui.destroy();
    this.blobGeometry.dispose();
    this.blobMaterial.dispose();
    this.sphereBg.geometry.dispose();
    this.sphereBgMaterial.dispose();
    for (const env of this.environments) {
      env.blob.dispose();
      env.sphere.dispose();
    }
    this.renderer.dispose();
  }
}
