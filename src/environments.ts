import * as THREE from 'three';

export interface Environment {
  sphere: THREE.Texture;
  blob: THREE.Texture;
}

const ENVIRONMENT_PATHS: ReadonlyArray<{ sphere: string; blob: string }> = [
  { sphere: 'assets/background/sphere0', blob: 'assets/background/nucleus0.jpeg' },
  { sphere: 'assets/background/sphere1', blob: 'assets/background/nucleus1' },
  { sphere: 'assets/background/sphere2', blob: 'assets/background/nucleus2' },
];

const TEXTURE_ANISOTROPY = 16;

function loadTexture(loader: THREE.TextureLoader, path: string): THREE.Texture {
  const texture = loader.load(path);
  texture.anisotropy = TEXTURE_ANISOTROPY;
  return texture;
}

export function loadEnvironments(): Environment[] {
  const loader = new THREE.TextureLoader();
  return ENVIRONMENT_PATHS.map(({ sphere, blob }) => ({
    sphere: loadTexture(loader, sphere),
    blob: loadTexture(loader, blob),
  }));
}
