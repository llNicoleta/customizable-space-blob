import './styles.css';
import { SpaceBlobApp } from './space-blob';

const canvas = document.getElementById('canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #canvas not found');
}

new SpaceBlobApp(canvas);
