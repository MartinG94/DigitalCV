import {
  AmbientLight, BoxGeometry, BufferGeometry, Color, DirectionalLight, EdgesGeometry,
  ExtrudeGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, Shape, SRGBColorSpace, Texture, WebGLRenderer
} from 'three';
import { plates, textureUrl } from './plateArt.js';

function plateGeometry() {
  const shape = new Shape();
  const r = 26;
  shape.moveTo(-134, -160);
  for (let corner = 0; corner < 4; corner++) {
    const angle = corner * Math.PI / 2;
    shape.absarc(corner < 2 ? 134 : -134, corner === 0 || corner === 3 ? -134 : 134,
      r, angle - Math.PI / 2, angle, false);
  }
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: 24, bevelSize: 1.5, bevelThickness: 2, bevelSegments: 3, curveSegments: 8
  });
  geometry.translate(0, 0, -24);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / 320 + 0.5, position.getY(i) / 320 + 0.5);
  }
  return geometry;
}

// Reflejos en el bisel, luz en las juntas y pequeños indicadores en cada canto.
function edgeMaterial(color) {
  return new ShaderMaterial({
    uniforms: { tint: { value: new Color(color).convertLinearToSRGB() }, time: { value: 0 } },
    vertexShader: `varying vec3 p;
      void main() {
        p = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `varying vec3 p;
      uniform vec3 tint;
      uniform float time;
      void main() {
        float x = min(abs(p.x), abs(p.y));
        float y = -p.z;
        float corner = smoothstep(128., 159., x);
        float edge = smoothstep(21., 25., y) + 1. - smoothstep(-1., 4., y);
        float stripe = exp(-abs(7.-y)*1.1);
        float shine = pow(.5 + .5*cos(p.x*.024 + p.y*.022 + time*.4), 7.);
        float led = (1.-smoothstep(1.6,2.6,length(vec2(mod(x,10.)-5.,y-15.))))
                  * step(12.,x) * step(x,60.);
        vec3 color = tint*(.09+.18*shine+.48*corner+stripe*.87+edge*.92+led);
        color += vec3(.025,.04,.08)+.75*pow(corner,4.)*(edge+.15)+.6*led;
        gl_FragColor = vec4(color, 1.);
      }`
  });
}

function glowMaterial(color) {
  return new ShaderMaterial({
    uniforms: { tint: { value: new Color(color).convertLinearToSRGB() } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 tint;
      void main(){
        vec2 q = abs(vUv-.5)*448. - 134.;
        float d = length(max(q,0.)) + min(max(q.x,q.y),0.) - 26.;
        gl_FragColor = vec4(tint, .52*exp(-abs(d)*.064));
      }`
  });
}

function connectingLines() {
  const vertices = [];
  for (const x of [-138, 138]) {
    for (const y of [-138, 138]) {
      for (let z = -156; z < 132; z += 9) vertices.push(x,y,z, x,y,z+4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  return new LineSegments(geometry, new LineBasicMaterial({ color: 0x92daff, transparent: true, opacity: 0.65 }));
}

async function loadFace(index) {
  const image = new Image();
  image.src = textureUrl(index);
  await image.decode();
  return image;
}

export async function createStack(canvas, context, signal) {
  const images = await Promise.all(plates.map((_, i) => loadFace(i)));
  if (signal.aborted) return null;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-320, 320, 280, -280, 1, 2400);
  camera.position.z = 1000;
  const stack = new Group();
  scene.add(stack, new AmbientLight(0xcbd7ff, 1.5));
  const light = new DirectionalLight(0xffffff, 2.8);
  light.position.set(-2, 4, 1);
  scene.add(light);

  const slab = plateGeometry();
  const halo = new PlaneGeometry(448, 448);
  const layers = plates.map(({ light }, i) => {
    const texture = new Texture(images[i]);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    const face = new MeshBasicMaterial({ map: texture, alphaTest: 0.15 });
    const edge = edgeMaterial(light);
    const layer = new Group();
    const glow = new Mesh(halo, glowMaterial(light));
    glow.position.z = -26;
    layer.add(new Mesh(slab, [face, edge]), glow);
    stack.add(layer);
    return { layer, edge, face };
  });
  const wires = connectingLines();
  stack.add(wires);
  const cube = new BoxGeometry(1, 1, 1);
  const edges = new EdgesGeometry(cube);
  const satellites = [[192, 193, 21], [-233, 69, 16], [214, -152, 27], [-165, -201, 11]].map(([x, y, size], i) => {
    const { light, shade } = plates[i % 3];
    const mesh = new Mesh(cube, new MeshStandardMaterial({ color: shade, metalness: 0.35, roughness: 0.2 }));
    mesh.add(new LineSegments(edges, new LineBasicMaterial({ color: light })));
    mesh.scale.setScalar(size);
    scene.add(mesh);
    return { mesh, x, y };
  });

  function resize(surface) {
    // En miniatura conviene suavizar los bordes incluso en pantallas de baja densidad.
    const ratio = surface.clientWidth < 160 ? 2 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setSize(Math.max(1, surface.clientWidth * ratio), Math.max(1, surface.clientHeight * ratio), false);
  }

  function render({ time, x, y, spread, active }) {
    const wave = Math.sin(time * 0.94);
    stack.position.x = x * 23 + Math.sin(time * 0.65) * 4;
    stack.position.y = 5 + wave * 8 - y * 12;
    stack.rotation.x = -1.09 + y * 0.1 + Math.sin(time * 0.55) * 0.03;
    stack.rotation.y = x * 0.1;
    stack.rotation.z = -Math.PI / 4 + x * 0.3 + Math.sin(time * 0.48) * 0.1 + spread * 0.22;
    stack.scale.setScalar(1 - 0.09 * spread);
    wires.scale.z = 1 + spread * 0.25;
    layers.forEach(({ layer, edge, face }, i) => {
      const offset = active[i];
      layer.position.z = (1 - i) * (130 + spread * 38 + wave * 3) + 6 + offset * 18;
      layer.rotation.z = (i - 1) * spread * 0.18 + offset * 0.13;
      layer.scale.setScalar(1 + offset * 0.05);
      face.color.setScalar(1 + offset * 0.7);
      edge.uniforms.time.value = time;
    });
    satellites.forEach(({ mesh, x: left, y: top }, i) => {
      mesh.rotation.set(time * 0.22 + i, time * 0.3, 0.55 + i);
      mesh.position.set(left + x * 34, top + Math.sin(time + i) * 10 - y * 22, 55);
    });
    renderer.render(scene, camera);
  }

  function dispose() {
    const resources = new Set();
    scene.traverse(object => {
      if (object.geometry) resources.add(object.geometry);
      for (const material of [object.material].flat()) {
        if (material?.map) resources.add(material.map);
        if (material) resources.add(material);
      }
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
  }

  return { render, resize, dispose };
}
