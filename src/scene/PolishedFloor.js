import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

const floorShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    stoneMap: { value: null },
    stoneNormal: { value: null },
    stoneRough: { value: null }
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 reflectedUv;
    varying vec3 worldPosition;
    void main() {
      reflectedUv = textureMatrix * vec4(position, 1.0);
      worldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D stoneMap;
    uniform sampler2D stoneNormal;
    uniform sampler2D stoneRough;
    varying vec4 reflectedUv;
    varying vec3 worldPosition;
    float tileHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec2 grid = worldPosition.xz / vec2(1.35, 0.86);
      grid.x += mod(floor(grid.y), 2.0) * 0.5;
      vec2 cell = floor(grid);
      vec2 local = fract(grid);
      float edge = min(min(local.x, 1.0 - local.x), min(local.y, 1.0 - local.y));
      float aa = max(fwidth(edge), 0.001);
      float joint = smoothstep(0.003 - aa, 0.013 + aa, edge);
      float seed = tileHash(cell);
      vec2 source = floor(vec2(seed, tileHash(cell + 19.7)) * 5.0);
      vec2 sampleUv = (source + vec2(0.04) + local * vec2(0.72)) / 5.0;
      vec3 stone = texture2D(stoneMap, sampleUv).rgb;
      vec3 normal = texture2D(stoneNormal, sampleUv).rgb * 2.0 - 1.0;
      float rough = texture2D(stoneRough, sampleUv).r;
      vec2 uv = reflectedUv.xy / reflectedUv.w + normal.xy * 0.0009;
      vec2 blur = vec2(0.0035, 0.0055) * (0.6 + rough);
      vec3 reflection = texture2D(tDiffuse, uv).rgb * 0.40;
      reflection += texture2D(tDiffuse, uv + vec2(blur.x, 0.0)).rgb * 0.15;
      reflection += texture2D(tDiffuse, uv - vec2(blur.x, 0.0)).rgb * 0.15;
      reflection += texture2D(tDiffuse, uv + vec2(0.0, blur.y)).rgb * 0.15;
      reflection += texture2D(tDiffuse, uv - vec2(0.0, blur.y)).rgb * 0.15;
      vec3 eye = normalize(cameraPosition - worldPosition);
      float fresnel = pow(1.0 - max(eye.y, 0.0), 2.0);
      float reflectance = (0.13 + 0.32 * fresnel) * joint;
      float daylight = 0.85 + 0.18 * (1.0 - smoothstep(-10.0, 9.0, worldPosition.x));
      float gray = dot(stone, vec3(0.2126, 0.7152, 0.0722));
      vec3 base = mix(stone, vec3(gray), 0.55) * vec3(1.12, 1.00, 0.88) * daylight;
      base *= (0.92 + seed * 0.13) * mix(0.42, 1.0, joint);
      gl_FragColor = vec4(mix(base, reflection, reflectance), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

export function createPolishedFloor(width, depth, maps) {
  const floor = new Reflector(new THREE.PlaneGeometry(width, depth), {
    textureWidth: 768, textureHeight: 512, multisample: 0,
    clipBias: 0.003, shader: floorShader
  })
  floor.rotation.x = -Math.PI / 2
  floor.material.uniforms.stoneMap.value = maps.map
  floor.material.uniforms.stoneNormal.value = maps.normalMap
  floor.material.uniforms.stoneRough.value = maps.roughnessMap
  const renderReflection = floor.onBeforeRender
  const lastCamera = new THREE.Matrix4()
  floor.userData.dirty = true
  floor.onBeforeRender = function (renderer, scene, camera, ...args) {
    if (!this.userData.dirty && lastCamera.equals(camera.matrixWorld)) return
    renderReflection.call(this, renderer, scene, camera, ...args)
    lastCamera.copy(camera.matrixWorld)
    this.userData.dirty = false
  }
  return floor
}
