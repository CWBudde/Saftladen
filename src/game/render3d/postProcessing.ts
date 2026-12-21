import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

export type PostProcessing = {
  render: (deltaSeconds: number) => void
  setSize: (width: number, height: number, pixelRatio: number) => void
  dispose: () => void
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.55 },
    uGrain: { value: 0.022 },
    uAberration: { value: 0.006 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float distanceFromCenter = length(centered);
      vec2 offset = centered * distanceFromCenter * uAberration;

      vec3 color;
      color.r = texture2D(tDiffuse, vUv - offset).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv + offset).b;

      // Warm cinematic grade: lift the highlights, cool the shadows a touch.
      color = mix(color, color * vec3(1.05, 1.0, 0.93), 0.55);
      color = pow(color, vec3(0.96));

      // Vignette.
      float vignette = smoothstep(0.95, 0.28, distanceFromCenter);
      color *= mix(1.0, vignette, uVignette);

      // Animated film grain.
      float grain = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 137.0) - 0.5;
      color += grain * uGrain;

      gl_FragColor = vec4(color, 1.0);
    }
  `,
}

export function createPostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): PostProcessing {
  const composer = new EffectComposer(renderer)

  const renderPass = new RenderPass(scene, camera)
  composer.addPass(renderPass)

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.7, 0.9)
  composer.addPass(bloomPass)

  const outputPass = new OutputPass()
  composer.addPass(outputPass)

  const gradePass = new ShaderPass(GradeShader)
  composer.addPass(gradePass)

  const setSize = (width: number, height: number, pixelRatio: number) => {
    composer.setPixelRatio(Math.min(pixelRatio, 2))
    composer.setSize(width, height)
  }

  const render = (deltaSeconds: number) => {
    gradePass.uniforms.uTime.value += deltaSeconds
    composer.render(deltaSeconds)
  }

  const dispose = () => {
    renderPass.dispose()
    bloomPass.dispose()
    outputPass.dispose()
    gradePass.dispose()
    composer.dispose()
  }

  return { render, setSize, dispose }
}
