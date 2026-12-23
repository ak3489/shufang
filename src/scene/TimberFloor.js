import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

const timberShader = {
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    woodMap: { value: null }, woodNormal: { value: null }, woodRough: { value: null }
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
    uniform sampler2D woodMap;
    uniform sampler2D woodNormal;
    uniform sampler2D woodRough;
    varying vec4 reflectedUv;
    varying vec3 worldPosition;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      // Long, staggered boards follow the length of the hall.
      vec2 grid = worldPosition.xz / vec2(0.34, 2.75);
      grid.y += mod(floor(grid.x), 3.0) / 3.0;
      vec2 cell = floor(grid);
      vec2 local = fract(grid);
      vec2 edge = min(local, 1.0 - local);
      float aa = max(fwidth(local.x), fwidth(local.y) * 0.16);
      float seam = smoothstep(0.0005, 0.004 + aa * 0.7, min(edge.x, edge.y * 5.0));
      float seed = hash(cell);
      vec2 uv = vec2(seed, hash(cell + 7.1)) + local * vec2(0.36, 0.91);
      vec3 wood = texture2D(woodMap, uv).rgb;
      vec3 normal = texture2D(woodNormal, uv).rgb * 2.0 - 1.0;
      float rough = texture2D(woodRough, uv).r;
      vec2 reflected = reflectedUv.xy / reflectedUv.w + normal.xy * 0.0005;
      vec2 blur = vec2(0.009, 0.013) * (0.6 + rough);
      vec3 reflection = texture2D(tDiffuse, reflected).rgb * 0.40;
      reflection += texture2D(tDiffuse, reflected + vec2(blur.x, 0.0)).rgb * 0.15;
      reflection += texture2D(tDiffuse, reflected - vec2(blur.x, 0.0)).rgb * 0.15;
      reflection += texture2D(tDiffuse, reflected + vec2(0.0, blur.y)).rgb * 0.15;
      reflection += texture2D(tDiffuse, reflected - vec2(0.0, blur.y)).rgb * 0.15;
      vec3 eye = normalize(cameraPosition - worldPosition);
      float fresnel = pow(1.0 - max(eye.y, 0.0), 3.0);
      float daylight = 0.94 + 0.14 * (1.0 - smoothstep(-10.0, 8.0, worldPosition.x));
      vec3 base = wood * vec3(1.25, 1.10, 0.96) * daylight * (0.92 + 0.13 * seed);
      base *= mix(0.76, 1.0, seam);
      float reflectance = (0.022 + 0.075 * fresnel) * seam;
      gl_FragColor = vec4(mix(base, reflection, reflectance), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

export function createTimberFloor(width, depth, maps) {
  const floor = new Reflector(new THREE.PlaneGeometry(width, depth), {
    textureWidth: 768, textureHeight: 512, multisample: 0, clipBias: 0.003, shader: timberShader
  })
  floor.rotation.x = -Math.PI / 2
  floor.material.uniforms.woodMap.value = maps.map
  floor.material.uniforms.woodNormal.value = maps.normalMap
  floor.material.uniforms.woodRough.value = maps.roughnessMap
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
