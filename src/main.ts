import './styles.css';
import * as THREE from 'three';
import * as dat from 'dat.gui';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DragControls } from 'three/examples/jsm/controls/DragControls.js';
import SimplexNoise from 'simplex-noise';

class SpaceBlobApp {
  private readonly canvas: HTMLCanvasElement;

  textureLoader = new THREE.TextureLoader();
  sphereTexture0 = this.textureLoader.load('assets/background/sphere0');
  blobTexture0 = this.textureLoader.load('assets/background/nucleus0.jpeg');
  sphereTexture1 = this.textureLoader.load('assets/background/sphere1');
  blobTexture1 = this.textureLoader.load('assets/background/nucleus1');
  sphereTexture2 = this.textureLoader.load('assets/background/sphere2');
  blobTexture2 = this.textureLoader.load('assets/background/nucleus2');

  environments = [
    {
      index: 0,
      sphere: this.sphereTexture0,
      blob: this.blobTexture0,
    },
    {
      index: 1,
      sphere: this.sphereTexture1,
      blob: this.blobTexture1,
    },
    {
      index: 2,
      sphere: this.sphereTexture2,
      blob: this.blobTexture2,
    },
  ];

  currentEnvIndex = 0;
  currentEnvironment = this.environments[this.currentEnvIndex];

  scene!: THREE.Scene;

  cameraZ = 10;
  fov = 55;
  nearClippingPlane = 0.1;
  farClippingPlane = 1000;
  camera!: THREE.PerspectiveCamera;

  renderer!: THREE.WebGLRenderer;

  readonly gui = new dat.GUI({ closed: true });

  dragControls!: DragControls;

  directionalLight!: THREE.DirectionalLight;
  ambientLight!: THREE.AmbientLight;

  icosahedronGeometry = new THREE.IcosahedronBufferGeometry(30, 10);
  lambertMaterial = new THREE.MeshPhongMaterial({ map: this.currentEnvironment.blob });
  blob = new THREE.Mesh(this.icosahedronGeometry, this.lambertMaterial);

  geometrySphereBg = new THREE.SphereBufferGeometry(5, 40, 40);
  materialSphereBg = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    map: this.currentEnvironment.sphere,
  });
  sphereBg = new THREE.Mesh(this.geometrySphereBg, this.materialSphereBg);

  controls!: OrbitControls;
  draggableObjects = [this.blob];

  noise = new SimplexNoise();
  private animate = true;

  fullscreen = false;

  private _width = window.innerWidth;
  private _height = window.innerHeight;

  vertexXAnimation = 0.0005;
  vertexYAnimation = 0.0003;
  vertexZAnimation = 0.0008;
  vertexXAnimationInit = 0.0005;
  vertexYAnimationInit = 0.0003;
  vertexZAnimationInit = 0.0008;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.init();
  }

  private get width(): number {
    return this._width;
  }

  private set width(width: number) {
    this._width = width;
  }

  private get height(): number {
    return this._height;
  }

  private set height(height: number) {
    this._height = height;
  }

  private get aspectRatio(): number {
    return this.width / this.height;
  }

  private init() {
    this.createScene();
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.8;
    this.dragControls = new DragControls(this.draggableObjects, this.camera, this.canvas);
    this.defineEvents();
    this.startRenderingLoop();
    this.createGUI();
  }

  createScene() {
    this.sphereTexture0.anisotropy = 16;
    this.blobTexture0.anisotropy = 16;
    this.icosahedronGeometry.setAttribute('basePosition', this.blob.geometry.getAttribute('position'));
    this.scene = new THREE.Scene();
    this.scene.add(this.sphereBg);
    this.scene.add(this.blob);
    this.camera = new THREE.PerspectiveCamera(
      this.fov,
      this.aspectRatio,
      this.nearClippingPlane,
      this.farClippingPlane
    );
    this.scene.add(this.camera);
    this.camera.position.z = this.cameraZ;
    this.directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    this.directionalLight.position.set(0, 50, -20);
    this.ambientLight = new THREE.AmbientLight(0xffffff, 1);
    this.ambientLight.position.set(0, 20, 20);
    this.scene.add(this.directionalLight, this.ambientLight);
  }

  defineEvents() {
    this.dragControls.addEventListener('dragstart', () => {
      this.controls.enabled = false;
    });
    this.dragControls.addEventListener('dragend', () => {
      this.controls.enabled = true;
    });
    this.canvas.addEventListener('dblclick', () => this.toggleFullscreen());
    this.canvas.addEventListener('keydown', (e) => this.onKeyPress(e));
    window.addEventListener('resize', () => this.onResize());
  }

  startRenderingLoop() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(devicePixelRatio);
    this.renderer.setSize(this.width, this.height);
    const render = () => {
      if (this.animate) {
        this.animateBlob();
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(render);
    };
    render();
  }

  createGUI() {
    this.gui.add(this.camera.position, 'z').min(0).max(1000).step(10);
  }

  onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.aspectRatio;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  animateBlob() {
    const basePositionAttribute = this.blob.geometry.getAttribute('basePosition');
    const positionAttribute = this.blob.geometry.getAttribute('position');
    const vertex = new THREE.Vector3();

    for (let vertexIndex = 0; vertexIndex < positionAttribute.count; vertexIndex++) {
      const time = Date.now();
      vertex.fromBufferAttribute(basePositionAttribute, vertexIndex);
      vertex.normalize();
      const perlin = this.noise.noise3D(
        vertex.x + time * this.vertexXAnimation,
        vertex.y + time * this.vertexYAnimation,
        vertex.z + time * this.vertexZAnimation
      );

      const ratio = perlin * 0.4 + 1;
      vertex.multiplyScalar(ratio);

      positionAttribute.setXYZ(vertexIndex, vertex.x, vertex.y, vertex.z);
      this.blob.rotation.y = 0.002;
    }

    this.blob.geometry.attributes['position'].needsUpdate = true;
    this.blob.geometry.computeBoundingSphere();
  }

  randomPointSphere(radius: number) {
    const theta = 2 * Math.PI * Math.random();
    const phi = Math.acos(2 * Math.random() - 1);
    const dx = radius * Math.sin(phi) * Math.cos(theta);
    const dy = radius * Math.sin(phi) * Math.sin(theta);
    const dz = radius * Math.cos(phi);
    return new THREE.Vector3(dx, dy, dz);
  }

  onKeyPress(e: KeyboardEvent) {
    switch (e.code) {
      case 'KeyZ':
        this.blob.material.color.set(new THREE.Color(SpaceBlobApp.generateColor()));
        break;
      case 'KeyX':
        this.blob.material.color.set(new THREE.Color());
        break;
      case 'Space':
        this.animate = !this.animate;
        this.controls.autoRotate = !this.controls.autoRotate;
        break;
      case 'ArrowRight':
        this.currentEnvIndex = (this.currentEnvIndex + 1) % 3;
        this.currentEnvironment = this.environments.filter((env) => env.index === this.currentEnvIndex)[0];
        this.blob.material.map = this.currentEnvironment.blob;
        this.sphereBg.material.map = this.currentEnvironment.sphere;
        break;
      case 'ArrowLeft':
        if (this.currentEnvIndex === 0) {
          this.currentEnvIndex = 3;
        }
        this.currentEnvIndex = (this.currentEnvIndex - 1) % 3;
        this.currentEnvironment = this.environments.filter((env) => env.index === this.currentEnvIndex)[0];
        this.blob.material.map = this.currentEnvironment.blob;
        this.sphereBg.material.map = this.currentEnvironment.sphere;
        break;
    }
  }

  private static generateColor() {
    return '#' + Math.random().toString(16).slice(2, 8);
  }

  toggleFullscreen() {
    if (!this.fullscreen) {
      document.documentElement.requestFullscreen().then();
    } else {
      document.exitFullscreen().then();
    }
    this.fullscreen = !this.fullscreen;
  }
}

const canvas = document.getElementById('canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Canvas element #canvas not found');
}

new SpaceBlobApp(canvas);
