"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uRippleCenter;
  uniform float uRippleAge;

  varying vec2 vUv;
  varying float vElevation;
  varying vec3 vWorldPos;
  varying float vMouseGlow;

  // Hàm sóng mượt nhiều tầng
  float waveHeight(vec2 p, float t) {
    float w = 0.0;
    w += sin(p.x * 0.55 + t * 0.95) * 0.34;
    w += cos(p.y * 0.62 + t * 0.82) * 0.30;
    w += sin((p.x * 0.42 + p.y * 0.48) - t * 1.15) * 0.24;
    w += cos((p.x * 0.88 - p.y * 0.72) + t * 1.45) * 0.13;
    w += sin((p.x * 1.65 + p.y * 1.35) + t * 2.1) * 0.055;
    return w;
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    float elev = waveHeight(pos.xy, uTime);

    // Gợn sóng nhẹ theo con trỏ chuột trên mặt phẳng
    vec2 mouseWorld = vec2(uMouse.x * 12.0, uMouse.y * 7.5);
    float distMouse = length(pos.xy - mouseWorld);
    float mouseWave = sin(distMouse * 2.6 - uTime * 4.5) * exp(-distMouse * 0.34) * 0.28;
    elev += mouseWave;
    vMouseGlow = exp(-distMouse * 0.28);

    // Vòng sóng lan tỏa 3D khi người dùng click/chạm vào nền nước
    if (uRippleAge < 5.0) {
      vec2 ripWorld = vec2(uRippleCenter.x * 12.0, uRippleCenter.y * 7.5);
      float distRip = length(pos.xy - ripWorld);
      float radius = uRippleAge * 4.6;
      float ring = exp(-pow(distRip - radius, 2.0) * 1.4);
      float decay = exp(-uRippleAge * 0.85);
      elev += sin((distRip - radius) * 5.2) * ring * decay * 0.75;
    }

    pos.z += elev;
    vElevation = elev;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;

  varying vec2 vUv;
  varying float vElevation;
  varying vec3 vWorldPos;
  varying float vMouseGlow;

  // Hiệu ứng ánh sáng caustics khúc xạ dưới nước
  float causticPattern(vec2 uv, float t) {
    vec2 p = uv * 9.0;
    float a = sin(p.x + sin(p.y + t * 0.9)) + cos(p.y + cos(p.x - t * 0.8));
    float b = sin(p.x * 1.4 - t * 1.1 + cos(p.y * 1.3 + t * 0.7));
    float c = abs(a + b) * 0.35;
    return pow(clamp(1.0 - c, 0.0, 1.0), 3.6);
  }

  void main() {
    // Pháp tuyến bề mặt nước động
    vec3 dx = dFdx(vWorldPos);
    vec3 dy = dFdy(vWorldPos);
    vec3 normal = normalize(cross(dx, dy));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

    // Bảng màu đại dương thương hiệu An Viet Media
    vec3 deepAbyss = vec3(0.024, 0.082, 0.165);   // #06152A
    vec3 oceanNavy = vec3(0.063, 0.195, 0.335);   // #103255
    vec3 aquaMid   = vec3(0.145, 0.520, 0.595);   // #258598
    vec3 cyanGlow  = vec3(0.365, 0.855, 0.880);   // #5DDAA0 / #4DC0C4
    vec3 goldSpark = vec3(0.956, 0.816, 0.247);   // #F4D03F

    float hFactor = smoothstep(-0.75, 0.9, vElevation);
    vec3 baseColor = mix(deepAbyss, oceanNavy, hFactor);
    baseColor = mix(baseColor, aquaMid, smoothstep(0.15, 0.95, hFactor) * 0.75);

    // Ánh sáng Caustics khúc xạ lung linh
    float caustics = causticPattern(vUv + vec2(uTime * 0.015, -uTime * 0.01), uTime);
    baseColor += cyanGlow * caustics * 0.34;

    // 2 nguồn sáng Specular tạo độ bóng ướt trên đỉnh sóng
    vec3 lightDir1 = normalize(vec3(-0.55 + uMouse.x * 0.35, 0.65, 0.75));
    vec3 half1 = normalize(lightDir1 + viewDir);
    float spec1 = pow(max(dot(normal, half1), 0.0), 68.0);

    vec3 lightDir2 = normalize(vec3(0.7, 0.5, 0.45));
    vec3 half2 = normalize(lightDir2 + viewDir);
    float spec2 = pow(max(dot(normal, half2), 0.0), 54.0);

    vec3 color = baseColor;
    color += cyanGlow * fresnel * 0.62;
    color += vec3(0.82, 0.98, 1.0) * spec1 * 0.95;
    color += goldSpark * spec2 * 0.35;

    // Hào quang tương tác ngay vùng con trỏ chuột
    color += cyanGlow * vMouseGlow * 0.22;

    // Phai mềm về chân trời tối để chữ nổi bật tuyệt đối
    float horizonFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y) * 0.58);
    color = mix(deepAbyss, color, 0.42 + horizonFade * 0.58);

    gl_FragColor = vec4(color, 0.96);
  }
`;

const BUBBLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  attribute float aScale;
  attribute float aSpeed;
  attribute float aPhase;
  varying float vAlpha;
  varying float vGold;

  void main() {
    vec3 pos = position;
    // Bong bóng trôi lên liên tục và lắc lư theo dòng nước
    float rise = mod(pos.y + uTime * aSpeed + 7.0, 14.0) - 7.0;
    pos.y = rise;
    pos.x += sin(uTime * 0.7 + aPhase) * 0.42;
    pos.z += cos(uTime * 0.55 + aPhase) * 0.28;

    vAlpha = smoothstep(-7.0, -4.5, rise) * (1.0 - smoothstep(4.5, 7.0, rise));
    vGold = step(0.82, fract(aPhase * 1.73));

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (210.0 / -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BUBBLE_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vGold;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;

    // Bong bóng viền sáng trong suốt như bọt nước thật
    float core = smoothstep(0.5, 0.08, d);
    float rim = smoothstep(0.25, 0.45, d) * (1.0 - smoothstep(0.45, 0.5, d));
    vec3 tint = mix(vec3(0.46, 0.91, 0.94), vec3(0.96, 0.83, 0.30), vGold);
    vec3 col = tint * (core * 0.55 + rim * 1.25) + vec3(1.0) * smoothstep(0.18, 0.0, length(gl_PointCoord - vec2(0.36, 0.34))) * 0.7;
    gl_FragColor = vec4(col, vAlpha * (core * 0.42 + rim * 0.72));
  }
`;

export function AuthWaterScene3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      // Fallback sang nền CSS gradient nếu thiết bị không bật WebGL
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06152a, 0.042);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 3.1, 10.6);
    camera.lookAt(0, -0.4, 0);

    // Ánh sáng 3 điểm điện ảnh
    const ambient = new THREE.AmbientLight(0x74d8dc, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x6ce8ec, 2.2);
    keyLight.position.set(-6, 9, 8);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xf4d03f, 3.2, 28);
    rimLight.position.set(7.5, 4.5, 5.5);
    scene.add(rimLight);

    const aquaFill = new THREE.PointLight(0x4dc0c4, 3.0, 26);
    aquaFill.position.set(-7.5, 2.2, 4.0);
    scene.add(aquaFill);

    // 1. Mặt đại dương 3D với Custom Shader + Caustics + Mouse Ripple
    const waterGeo = new THREE.PlaneGeometry(34, 22, 136, 96);
    const waterUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uRippleCenter: { value: new THREE.Vector2(0, 0) },
      uRippleAge: { value: 99 },
    };
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: waterUniforms,
      transparent: true,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI * 0.41;
    waterMesh.position.set(0, -1.75, -0.8);
    scene.add(waterMesh);

    // 2. Các Giọt Nước / Khối Cầu Thủy Tinh Lỏng 3D nổi lơ lửng
    const orbConfigs = [
      { pos: [-5.4, 1.45, 0.8], radius: 1.05, speed: 0.85, color: 0x5be3e8 },
      { pos: [5.9, 2.3, -1.6], radius: 0.78, speed: 1.05, color: 0x4dc0c4 },
      { pos: [-2.1, -0.15, 2.5], radius: 0.42, speed: 1.35, color: 0xf4d03f },
      { pos: [3.4, -0.45, 2.2], radius: 0.52, speed: 1.15, color: 0x8af3f7 },
    ];

    const orbGeos: THREE.BufferGeometry[] = [];
    const orbMats: THREE.Material[] = [];
    const orbs: Array<{
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
      speed: number;
      phase: number;
    }> = [];

    orbConfigs.forEach((cfg, idx) => {
      const geo = new THREE.IcosahedronGeometry(cfg.radius, 5);
      const mat = new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.14,
        metalness: 0.08,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.52,
        iridescence: 0.85,
        iridescenceIOR: 1.33,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      scene.add(mesh);
      orbGeos.push(geo);
      orbMats.push(mat);
      orbs.push({
        mesh,
        basePos: new THREE.Vector3(cfg.pos[0], cfg.pos[1], cfg.pos[2]),
        speed: cfg.speed,
        phase: idx * 1.7,
      });
    });

    // Vòng ánh sáng tinh tế xoay quanh giọt pha lê chính bên trái
    const ringGeo = new THREE.TorusGeometry(1.55, 0.018, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x7ef2f5,
      transparent: true,
      opacity: 0.38,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(-5.4, 1.45, 0.8);
    ringMesh.rotation.x = Math.PI * 0.36;
    scene.add(ringMesh);

    // 3. 240 Hạt Bong Bóng Nước 3D lơ lửng
    const bubbleCount = 240;
    const bubblePositions = new Float32Array(bubbleCount * 3);
    const bubbleScales = new Float32Array(bubbleCount);
    const bubbleSpeeds = new Float32Array(bubbleCount);
    const bubblePhases = new Float32Array(bubbleCount);

    for (let i = 0; i < bubbleCount; i++) {
      bubblePositions[i * 3] = (Math.random() - 0.5) * 24;
      bubblePositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      bubblePositions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1;
      bubbleScales[i] = 0.45 + Math.random() * 1.35;
      bubbleSpeeds[i] = 0.25 + Math.random() * 0.55;
      bubblePhases[i] = Math.random() * Math.PI * 2;
    }

    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(bubblePositions, 3)
    );
    bubbleGeo.setAttribute(
      "aScale",
      new THREE.BufferAttribute(bubbleScales, 1)
    );
    bubbleGeo.setAttribute(
      "aSpeed",
      new THREE.BufferAttribute(bubbleSpeeds, 1)
    );
    bubbleGeo.setAttribute(
      "aPhase",
      new THREE.BufferAttribute(bubblePhases, 1)
    );

    const bubbleUniforms = { uTime: { value: 0 } };
    const bubbleMat = new THREE.ShaderMaterial({
      vertexShader: BUBBLE_VERTEX_SHADER,
      fragmentShader: BUBBLE_FRAGMENT_SHADER,
      uniforms: bubbleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
    scene.add(bubbles);

    // Theo dõi con trỏ chuột mượt (lerp) + tạo sóng tròn khi click vào nền
    const targetMouse = new THREE.Vector2(0, 0);
    const smoothMouse = new THREE.Vector2(0, 0);

    function onPointerMove(e: PointerEvent) {
      targetMouse.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetMouse.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    }

    function onPointerDown(e: PointerEvent) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("form, button, input, a")) return;
      waterUniforms.uRippleCenter.value.set(
        (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
        -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1)
      );
      waterUniforms.uRippleAge.value = 0;
    }

    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    let paused = false;
    function onVisibilityChange() {
      paused = document.hidden;
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibilityChange);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (paused) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      smoothMouse.lerp(targetMouse, 0.06);
      waterUniforms.uTime.value = elapsed;
      waterUniforms.uMouse.value.copy(smoothMouse);
      if (waterUniforms.uRippleAge.value < 6.0) {
        waterUniforms.uRippleAge.value += dt;
      }
      bubbleUniforms.uTime.value = elapsed;

      // Camera parallax dịu theo chuột tạo chiều sâu 3D
      camera.position.x = smoothMouse.x * 0.9;
      camera.position.y = 3.1 + smoothMouse.y * 0.45;
      camera.lookAt(smoothMouse.x * 0.25, -0.45, 0);

      // Chuyển động hữu cơ của các giọt pha lê lỏng
      for (const item of orbs) {
        const t = elapsed * item.speed + item.phase;
        item.mesh.position.y = item.basePos.y + Math.sin(t) * 0.28;
        item.mesh.position.x = item.basePos.x + Math.cos(t * 0.65) * 0.16;
        item.mesh.rotation.y = t * 0.35;
        item.mesh.rotation.x = Math.sin(t * 0.5) * 0.25;
        const wobble = 1 + Math.sin(t * 1.4) * 0.04;
        item.mesh.scale.set(wobble, 1 / Math.sqrt(wobble), wobble);
      }

      ringMesh.position.copy(orbs[0].mesh.position);
      ringMesh.rotation.z = elapsed * 0.35;
      ringMesh.rotation.y = Math.sin(elapsed * 0.4) * 0.28;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      waterGeo.dispose();
      waterMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
      orbGeos.forEach((g) => g.dispose());
      orbMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
