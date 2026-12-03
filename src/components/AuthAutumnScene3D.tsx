"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/* ============================================================================
   SHADERS: CÂY PHONG/NGÂN HẠNH ĐUNG ĐƯA THEO GIÓ & LÁ THU BAY QUA PHẢI
============================================================================ */

// Shader vòm lá cây trên cành (Instanced Foliage Clusters với Subsurface Sun Glow)
const CANOPY_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uGust;
  uniform vec2 uMouse;

  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aSwayWeight;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vSunLit;

  void main() {
    vUv = uv;
    vColor = aColor;

    // Tâm cụm lá trong thế giới thông qua instanceMatrix
    vec4 instWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

    // Gió mùa thu thổi từ TRÁI sang PHẢI (+X): cành cao đung đưa mạnh hơn gốc
    float gustWave = sin(uTime * 0.85 + instWorld.x * 0.25 + aPhase) * 0.5 + 0.5;
    float breeze = (0.28 + gustWave * 0.34 + uGust * 0.48) * aSwayWeight;
    float flutter = sin(uTime * 3.1 + aPhase * 2.3 + position.x * 2.5) * 0.065 * aSwayWeight;
    float verticalBob = -abs(breeze) * 0.16 + cos(uTime * 1.65 + aPhase) * 0.05 * aSwayWeight;

    // Tương tác nhẹ khi chuột lướt ngang tán cây
    vec2 mouseWorld = vec2(uMouse.x * 9.5, uMouse.y * 5.5 + 0.5);
    float distMouse = length(instWorld.xy - mouseWorld);
    float mousePush = exp(-distMouse * 0.45) * 0.32 * aSwayWeight;

    // Billboard hướng mặt về camera nhưng giữ độ nghiêng tự nhiên theo gió
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

    float scaleX = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
    float scaleY = length(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]));

    float rotAngle = aPhase + breeze * 0.35 + flutter;
    float c = cos(rotAngle);
    float s = sin(rotAngle);
    vec2 rotatedPos = vec2(
      position.x * c - position.y * s,
      position.x * s + position.y * c
    );

    vec3 worldPos = instWorld.xyz
      + right * (rotatedPos.x * scaleX)
      + up * (rotatedPos.y * scaleY);

    worldPos.x += breeze + flutter + mousePush;
    worldPos.y += verticalBob;
    worldPos.z += sin(uTime * 1.2 + aPhase) * 0.09 * aSwayWeight;

    // Độ bắt nắng chiều thu (cao hơn & hướng nắng trên-trái sẽ rực vàng hơn)
    vSunLit = clamp((instWorld.y + 1.5) * 0.16 + rotatedPos.y * 0.35, 0.0, 1.0);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const CANOPY_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vSunLit;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Tạo hình cụm lá phong nhiều thùy tự nhiên
    float lobes = 0.72
      + 0.16 * cos(angle * 5.0)
      + 0.09 * sin(angle * 10.0 + 0.8)
      + 0.05 * cos(angle * 15.0);

    if (r > lobes) discard;

    float edgeSoft = smoothstep(lobes, lobes - 0.18, r);
    // Tán xạ ánh nắng xuyên qua lá (Subsurface Scattering)
    vec3 sunTint = vec3(1.0, 0.86, 0.45);
    vec3 shadowTint = vec3(0.32, 0.11, 0.08);

    vec3 shaded = mix(vColor * 0.68 + shadowTint * 0.22, vColor, smoothstep(-0.6, 0.5, p.y));
    shaded = mix(shaded, sunTint * 0.55 + vColor * 0.65, vSunLit * 0.62);

    // Điểm gân sáng nhẹ ở tâm lá
    float centerRim = smoothstep(0.55, 0.0, r) * 0.12;
    shaded += vec3(1.0, 0.78, 0.42) * centerRim;

    gl_FragColor = vec4(shaded, edgeSoft * 0.94);
  }
`;

// Shader thân cây & cành cây uốn cong theo gió
const BARK_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uGust;
  uniform vec2 uMouse;
  uniform float uPhase;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
    vec3 worldPos = worldPos4.xyz;

    // Trọng số chiều cao tính từ mặt đất (y = -3.6) -> gốc đứng vững, ngọn đung đưa
    float h = clamp((worldPos.y + 3.6) / 8.2, 0.0, 1.0);
    float swayFactor = pow(h, 1.75);

    float gustWave = sin(uTime * 0.85 + worldPos.x * 0.25 + uPhase) * 0.5 + 0.5;
    float swayX = (0.28 + gustWave * 0.34 + uGust * 0.48) * swayFactor;
    float subBranch = sin(uTime * 2.2 + uPhase * 1.7 + worldPos.y * 0.9) * 0.045 * swayFactor;

    vec2 mouseWorld = vec2(uMouse.x * 9.5, uMouse.y * 5.5 + 0.5);
    float distMouse = length(worldPos.xy - mouseWorld);
    swayX += exp(-distMouse * 0.45) * 0.28 * swayFactor;

    worldPos.x += swayX + subBranch;
    worldPos.y -= abs(swayX) * 0.14;
    worldPos.z += sin(uTime * 1.15 + uPhase) * 0.07 * swayFactor;

    vWorldPos = worldPos;
    vNormal = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BARK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 sunDir = normalize(vec3(-0.35, 0.65, 0.68));
    vec3 rimDir = normalize(vec3(-0.85, 0.35, -0.35));

    float diff = max(dot(n, sunDir), 0.0);
    float rim = pow(max(dot(n, rimDir), 0.0), 2.4);

    // Vân vỏ cây tự nhiên nhẹ
    float grain = sin(vUv.y * 42.0 + sin(vUv.x * 14.0) * 2.0) * 0.04;

    vec3 darkBark = vec3(0.16, 0.09, 0.07);
    vec3 warmBark = vec3(0.34, 0.19, 0.13);
    vec3 goldRim  = vec3(0.96, 0.68, 0.32);

    vec3 col = mix(darkBark, warmBark, diff * 0.85 + 0.15) + grain;
    col += goldRim * rim * 0.42;

    // Mờ sương thu nhẹ theo chiều sâu Z
    float fogFactor = clamp((-vWorldPos.z + 2.0) / 14.0, 0.0, 0.55);
    vec3 horizonMist = vec3(0.42, 0.22, 0.16);
    col = mix(col, horizonMist, fogFactor);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Shader những chiếc lá phong 3D uốn cong rơi nhẹ & bay theo gió sang phải
const FALLING_LEAF_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aLeafColor;
  varying vec2 vUv;
  varying vec3 vLeafColor;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vLeafColor = aLeafColor;

    // Uốn cong nhẹ phiến lá 3D để nhìn tự nhiên khi xoay lật trong không trung
    vec3 pos = position;
    pos.z += sin(uv.x * 3.14159) * 0.08 - pow(uv.y - 0.5, 2.0) * 0.12;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FALLING_LEAF_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLeafColor;
  varying vec3 vNormal;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    // Điều chỉnh tỉ lệ cuống và mũi lá phong / lá thu
    p.y -= 0.08;
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Hình chiếc lá phong 5 cánh + cuống nhỏ tinh tế
    float mapleShape = 0.58
      + 0.24 * pow(max(0.0, sin(angle * 2.5 + 0.35)), 1.4)
      + 0.14 * cos(angle * 5.0 - 1.57)
      - 0.12 * smoothstep(0.2, -0.9, p.y);

    // Cuống lá nhỏ phía dưới
    bool isStem = (abs(p.x) < 0.045 && p.y < -0.35 && p.y > -0.88);
    if (r > mapleShape && !isStem) discard;

    if (isStem) {
      gl_FragColor = vec4(0.36, 0.18, 0.10, 0.92);
      return;
    }

    vec3 lightDir = normalize(vec3(-0.3, 0.8, 0.6));
    float lit = abs(dot(normalize(vNormal), lightDir)) * 0.45 + 0.65;

    // Gân lá mảnh ở giữa
    float vein = smoothstep(0.035, 0.0, abs(p.x)) * smoothstep(0.7, -0.4, p.y) * 0.18;
    vec3 col = vLeafColor * lit + vec3(1.0, 0.85, 0.48) * vein;

    float alpha = smoothstep(mapleShape, mapleShape - 0.07, r);
    gl_FragColor = vec4(col, alpha * 0.96);
  }
`;

// Shader cỏ thu vàng đung đưa bên đồi trái
const GRASS_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uGust;

  attribute float aPhase;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float bend = pow(uv.y, 1.8);
    float wind = (0.38 + sin(uTime * 1.6 + aPhase) * 0.22 + uGust * 0.45) * bend;
    pos.x += wind;
    pos.y -= abs(wind) * 0.18;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GRASS_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    // Mũi cỏ thon nhọn ở đỉnh
    float halfWidth = (1.0 - vUv.y) * 0.5;
    if (abs(vUv.x - 0.5) > halfWidth) discard;

    vec3 baseCol = vec3(0.32, 0.16, 0.09);
    vec3 tipCol  = vec3(0.95, 0.72, 0.34);
    vec3 col = mix(baseCol, tipCol, pow(vUv.y, 1.2));
    gl_FragColor = vec4(col, 0.88);
  }
`;

/* ============================================================================
   HÀM TẠO HÌNH HỌC CÀNH CÂY THÔN DẦN (TAPERED TUBE)
============================================================================ */
function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 22,
  radialSegments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Thôn mượt tự nhiên từ gốc lên ngọn cành
    const radius = THREE.MathUtils.lerp(
      radiusStart,
      radiusEnd,
      Math.pow(t, 0.82)
    );

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = p.x + radius * normal.x;
      vertex.y = p.y + radius * normal.y;
      vertex.z = p.z + radius * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

interface CanopySpot {
  pos: THREE.Vector3;
  radius: number;
  paletteBias: number; // 0: đỏ phong, 0.5: cam thu, 1: vàng ngân hạnh
}

interface FallingLeafState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  flutterPhase: number;
  flutterFreq: number;
}

const AUTUMN_PALETTE = [
  new THREE.Color("#D93829"), // Đỏ lá phong thẫm
  new THREE.Color("#E85D2A"), // Cam đỏ rực
  new THREE.Color("#F28C28"), // Hổ phách mùa thu
  new THREE.Color("#F6B93B"), // Vàng ngân hạnh ấm
  new THREE.Color("#C44536"), // Đỏ gạch thu
  new THREE.Color("#FFCC5C"), // Vàng nắng chiếu
];

export function AuthAutumnScene3D() {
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
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 0.65, 11.5);
    camera.lookAt(0, 0.25, 0);

    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Gò đồi mùa thu thoai thoải bên TRÁI (nơi rặng cây tụ tập)
    const hillGeo = new THREE.SphereGeometry(7.2, 42, 28);
    hillGeo.scale(1.55, 0.34, 1.05);
    const hillMat = new THREE.MeshBasicMaterial({
      color: 0x26120d,
    });
    const hillLeft = new THREE.Mesh(hillGeo, hillMat);
    hillLeft.position.set(-6.2, -5.35, -1.2);
    scene.add(hillLeft);

    const hillFarGeo = new THREE.SphereGeometry(8.5, 36, 24);
    hillFarGeo.scale(1.8, 0.28, 1.1);
    const hillFarMat = new THREE.MeshBasicMaterial({
      color: 0x381b14,
      transparent: true,
      opacity: 0.72,
    });
    const hillFar = new THREE.Mesh(hillFarGeo, hillFarMat);
    hillFar.position.set(-2.5, -5.85, -4.8);
    scene.add(hillFar);
    disposables.push(hillGeo, hillMat, hillFarGeo, hillFarMat);

    // 2. CỤM RỪNG THU BÊN TRÁI (3 cây phong & ngân hạnh xếp lớp có chiều sâu)
    const sharedWindUniforms = {
      uTime: { value: 0 },
      uGust: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };

    const canopySpots: CanopySpot[] = [];

    function buildAutumnTree({
      baseX,
      baseY,
      baseZ,
      heightScale,
      trunkRadius,
      leanRight,
      phase,
      paletteBias,
    }: {
      baseX: number;
      baseY: number;
      baseZ: number;
      heightScale: number;
      trunkRadius: number;
      leanRight: number;
      phase: number;
      paletteBias: number;
    }) {
      const barkMat = new THREE.ShaderMaterial({
        vertexShader: BARK_VERTEX_SHADER,
        fragmentShader: BARK_FRAGMENT_SHADER,
        uniforms: {
          uTime: sharedWindUniforms.uTime,
          uGust: sharedWindUniforms.uGust,
          uMouse: sharedWindUniforms.uMouse,
          uPhase: { value: phase },
        },
      });
      disposables.push(barkMat);

      const h = heightScale;
      // Thân chính uốn cong tự nhiên hơi vươn nhẹ sang phải theo hướng gió thu
      const trunkPts = [
        new THREE.Vector3(baseX, baseY, baseZ),
        new THREE.Vector3(baseX - 0.12 * h, baseY + 1.5 * h, baseZ + 0.08),
        new THREE.Vector3(
          baseX + 0.18 * h * leanRight,
          baseY + 3.2 * h,
          baseZ - 0.05
        ),
        new THREE.Vector3(
          baseX + 0.65 * h * leanRight,
          baseY + 4.9 * h,
          baseZ + 0.06
        ),
        new THREE.Vector3(
          baseX + 1.25 * h * leanRight,
          baseY + 6.3 * h,
          baseZ - 0.1
        ),
      ];
      const trunkGeo = createTaperedBranchGeometry(
        trunkPts,
        trunkRadius,
        trunkRadius * 0.18,
        24,
        9
      );
      scene.add(new THREE.Mesh(trunkGeo, barkMat));
      disposables.push(trunkGeo);

      // Các nhánh lớn tỏa tán lá thu sum suê
      const branchDefs = [
        // Cành vươn dài duyên dáng sang phải (theo chiều gió)
        {
          pts: [
            new THREE.Vector3(
              baseX + 0.08 * h * leanRight,
              baseY + 2.7 * h,
              baseZ
            ),
            new THREE.Vector3(
              baseX + 1.15 * h,
              baseY + 3.45 * h,
              baseZ + 0.35
            ),
            new THREE.Vector3(
              baseX + 2.35 * h,
              baseY + 3.85 * h,
              baseZ + 0.22
            ),
            new THREE.Vector3(
              baseX + 3.25 * h,
              baseY + 3.72 * h,
              baseZ + 0.1
            ),
          ],
          r0: trunkRadius * 0.52,
          r1: trunkRadius * 0.08,
          foliageRadius: 1.35 * h,
        },
        // Cành vươn cao giữa-phải
        {
          pts: [
            new THREE.Vector3(
              baseX + 0.42 * h * leanRight,
              baseY + 4.1 * h,
              baseZ + 0.04
            ),
            new THREE.Vector3(
              baseX + 1.45 * h,
              baseY + 5.05 * h,
              baseZ - 0.25
            ),
            new THREE.Vector3(
              baseX + 2.55 * h,
              baseY + 5.55 * h,
              baseZ - 0.15
            ),
          ],
          r0: trunkRadius * 0.44,
          r1: trunkRadius * 0.07,
          foliageRadius: 1.45 * h,
        },
        // Cành tỏa sang trái tạo tán cây đầy đặn
        {
          pts: [
            new THREE.Vector3(baseX - 0.02 * h, baseY + 3.1 * h, baseZ + 0.05),
            new THREE.Vector3(
              baseX - 1.05 * h,
              baseY + 3.95 * h,
              baseZ + 0.3
            ),
            new THREE.Vector3(
              baseX - 1.95 * h,
              baseY + 4.45 * h,
              baseZ + 0.12
            ),
          ],
          r0: trunkRadius * 0.46,
          r1: trunkRadius * 0.08,
          foliageRadius: 1.35 * h,
        },
        // Cành đỉnh vòm cao
        {
          pts: [
            new THREE.Vector3(
              baseX + 0.55 * h * leanRight,
              baseY + 4.7 * h,
              baseZ
            ),
            new THREE.Vector3(
              baseX - 0.35 * h,
              baseY + 5.75 * h,
              baseZ - 0.28
            ),
            new THREE.Vector3(
              baseX - 0.85 * h,
              baseY + 6.45 * h,
              baseZ - 0.12
            ),
          ],
          r0: trunkRadius * 0.38,
          r1: trunkRadius * 0.07,
          foliageRadius: 1.4 * h,
        },
      ];

      // Đỉnh ngọn chính cũng có tán lá dày
      canopySpots.push({
        pos: trunkPts[4].clone(),
        radius: 1.55 * h,
        paletteBias,
      });
      canopySpots.push({
        pos: trunkPts[3].clone(),
        radius: 1.3 * h,
        paletteBias,
      });

      for (const b of branchDefs) {
        const bGeo = createTaperedBranchGeometry(b.pts, b.r0, b.r1, 16, 7);
        scene.add(new THREE.Mesh(bGeo, barkMat));
        disposables.push(bGeo);

        // Đặt cụm vòm lá dọc nửa ngoài của cành
        canopySpots.push({
          pos: b.pts[b.pts.length - 1].clone(),
          radius: b.foliageRadius,
          paletteBias,
        });
        canopySpots.push({
          pos: b.pts[b.pts.length - 2].clone(),
          radius: b.foliageRadius * 0.88,
          paletteBias,
        });
      }
    }

    // Cây 1: Cây Phong Đỏ-Cam chủ đạo tiền cảnh bên trái
    buildAutumnTree({
      baseX: -6.35,
      baseY: -3.75,
      baseZ: 0.4,
      heightScale: 1.12,
      trunkRadius: 0.34,
      leanRight: 1.05,
      phase: 0.2,
      paletteBias: 0.15,
    });

    // Cây 2: Cây Ngân Hạnh Vàng-Hổ Phách trung cảnh lệch trái-giữa
    buildAutumnTree({
      baseX: -3.85,
      baseY: -3.95,
      baseZ: -1.65,
      heightScale: 0.96,
      trunkRadius: 0.26,
      leanRight: 1.2,
      phase: 1.6,
      paletteBias: 0.78,
    });

    // Cây 3: Cây Phong cao phía xa sát rìa trái tạo chiều sâu rừng thu
    buildAutumnTree({
      baseX: -8.9,
      baseY: -3.85,
      baseZ: -2.6,
      heightScale: 1.22,
      trunkRadius: 0.36,
      leanRight: 0.9,
      phase: 3.1,
      paletteBias: 0.45,
    });

    // 3. TẠO TÁN LÁ THU BỒNG BỀNH BẰNG INSTANCED MESH (760 cụm lá bắt nắng)
    const clustersPerSpot = 34;
    const totalClusters = canopySpots.length * clustersPerSpot;
    const clusterGeo = new THREE.PlaneGeometry(1, 1);

    const clusterColors = new Float32Array(totalClusters * 3);
    const clusterPhases = new Float32Array(totalClusters);
    const clusterWeights = new Float32Array(totalClusters);

    const canopyMat = new THREE.ShaderMaterial({
      vertexShader: CANOPY_VERTEX_SHADER,
      fragmentShader: CANOPY_FRAGMENT_SHADER,
      uniforms: {
        uTime: sharedWindUniforms.uTime,
        uGust: sharedWindUniforms.uGust,
        uMouse: sharedWindUniforms.uMouse,
      },
      transparent: true,
      depthWrite: true,
      alphaTest: 0.35,
    });

    const canopyMesh = new THREE.InstancedMesh(
      clusterGeo,
      canopyMat,
      totalClusters
    );
    const dummy = new THREE.Object3D();

    let cIdx = 0;
    for (const spot of canopySpots) {
      for (let k = 0; k < clustersPerSpot; k++) {
        // Phân bố cầu dẹt tự nhiên quanh đầu cành
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const rad = spot.radius * Math.cbrt(Math.random());

        const px = spot.pos.x + rad * Math.sin(phi) * Math.cos(theta) * 1.18;
        const py = spot.pos.y + rad * Math.cos(phi) * 0.76;
        const pz = spot.pos.z + rad * Math.sin(phi) * Math.sin(theta) * 0.9;

        const size = (0.52 + Math.random() * 0.56) * (spot.radius * 0.75);
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(size, size, size);
        dummy.updateMatrix();
        canopyMesh.setMatrixAt(cIdx, dummy.matrix);

        // Pha màu lá thu hài hòa theo từng cây + nắng chiếu trên đỉnh tán
        const sunTopBoost = THREE.MathUtils.clamp((py - 0.5) / 4.5, 0, 1);
        let palIdx = Math.floor(
          THREE.MathUtils.clamp(
            spot.paletteBias * 3.2 +
              (Math.random() - 0.35) * 2.2 +
              sunTopBoost * 1.2,
            0,
            AUTUMN_PALETTE.length - 1
          )
        );
        if (Math.random() < 0.16) {
          palIdx = Math.floor(Math.random() * AUTUMN_PALETTE.length);
        }
        const col = AUTUMN_PALETTE[palIdx];
        clusterColors[cIdx * 3] = col.r;
        clusterColors[cIdx * 3 + 1] = col.g;
        clusterColors[cIdx * 3 + 2] = col.b;

        clusterPhases[cIdx] = Math.random() * Math.PI * 2;
        clusterWeights[cIdx] = Math.pow(
          THREE.MathUtils.clamp((py + 3.6) / 8.2, 0.15, 1.2),
          1.55
        );
        cIdx++;
      }
    }

    clusterGeo.setAttribute(
      "aColor",
      new THREE.InstancedBufferAttribute(clusterColors, 3)
    );
    clusterGeo.setAttribute(
      "aPhase",
      new THREE.InstancedBufferAttribute(clusterPhases, 1)
    );
    clusterGeo.setAttribute(
      "aSwayWeight",
      new THREE.InstancedBufferAttribute(clusterWeights, 1)
    );
    canopyMesh.instanceMatrix.needsUpdate = true;
    scene.add(canopyMesh);
    disposables.push(clusterGeo, canopyMat);

    // 4. THẢM CỎ THU VÀNG ĐUNG ĐƯA DƯỚI GỐC CÂY BÊN TRÁI
    const grassCount = 220;
    const grassGeo = new THREE.PlaneGeometry(0.11, 0.85, 1, 4);
    grassGeo.translate(0, 0.425, 0);
    const grassPhases = new Float32Array(grassCount);
    const grassMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VERTEX_SHADER,
      fragmentShader: GRASS_FRAGMENT_SHADER,
      uniforms: {
        uTime: sharedWindUniforms.uTime,
        uGust: sharedWindUniforms.uGust,
      },
      transparent: true,
      side: THREE.DoubleSide,
    });
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);

    for (let i = 0; i < grassCount; i++) {
      const gx = -9.8 + Math.random() * 8.4; // Tụ tập bên đồi trái (-9.8 -> -1.4)
      const gz = -2.8 + Math.random() * 4.2;
      // Nương theo độ cong mặt đồi bên trái
      const dxHill = (gx + 6.2) / 1.55;
      const dzHill = (gz + 1.2) / 1.05;
      const rSq = Math.max(0, 7.2 * 7.2 - dxHill * dxHill - dzHill * dzHill);
      const gy = -5.35 + Math.sqrt(rSq) * 0.34 - 0.08;

      const s = 0.65 + Math.random() * 0.85;
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, (Math.random() - 0.5) * 0.8, -0.12);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
      grassPhases[i] = Math.random() * Math.PI * 2;
    }
    grassGeo.setAttribute(
      "aPhase",
      new THREE.InstancedBufferAttribute(grassPhases, 1)
    );
    grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(grassMesh);
    disposables.push(grassGeo, grassMat);

    // 5. 185 CHIẾC LÁ THU 3D RƠI NHẸ NHÀNG TỪ RẶNG CÂY TRÁI BAY QUA PHẢI
    const leafCount = 185;
    const leafGeo = new THREE.PlaneGeometry(0.42, 0.42, 4, 4);
    const leafColorAttr = new Float32Array(leafCount * 3);

    const leafMat = new THREE.ShaderMaterial({
      vertexShader: FALLING_LEAF_VERTEX_SHADER,
      fragmentShader: FALLING_LEAF_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: true,
      alphaTest: 0.25,
    });

    const fallingLeavesMesh = new THREE.InstancedMesh(
      leafGeo,
      leafMat,
      leafCount
    );
    const leafStates: FallingLeafState[] = [];

    function spawnLeaf(initialSpreadAcrossScreen: boolean): FallingLeafState {
      // Sinh ra từ các tán cây bên trái; lúc khởi tạo rải đều khắp màn hình để vừa vào đã thấy lá bay đẹp ngay!
      const spot =
        canopySpots[Math.floor(Math.random() * canopySpots.length)];
      let x = spot.pos.x + (Math.random() - 0.5) * 2.2;
      let y = spot.pos.y + (Math.random() - 0.4) * 1.8;
      const z = -3.2 + Math.random() * 6.4;

      if (initialSpreadAcrossScreen) {
        const progress = Math.random();
        x = THREE.MathUtils.lerp(x, 11.5, progress);
        y -= progress * (2.5 + Math.random() * 3.5);
      }

      return {
        x,
        y,
        z,
        // Gió thu thổi êm ái từ trái sang phải (+X), lá hạ độ cao từ từ (-Y)
        vx: 1.05 + Math.random() * 1.35,
        vy: -(0.38 + Math.random() * 0.46),
        vz: (Math.random() - 0.5) * 0.25,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 1.8,
        vry: (Math.random() - 0.5) * 2.1,
        vrz: (Math.random() - 0.5) * 1.5,
        scale: 0.55 + Math.random() * 0.78,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterFreq: 1.4 + Math.random() * 1.6,
      };
    }

    for (let i = 0; i < leafCount; i++) {
      leafStates.push(spawnLeaf(true));
      const c =
        AUTUMN_PALETTE[Math.floor(Math.random() * AUTUMN_PALETTE.length)];
      leafColorAttr[i * 3] = c.r;
      leafColorAttr[i * 3 + 1] = c.g;
      leafColorAttr[i * 3 + 2] = c.b;
    }

    leafGeo.setAttribute(
      "aLeafColor",
      new THREE.InstancedBufferAttribute(leafColorAttr, 3)
    );
    scene.add(fallingLeavesMesh);
    disposables.push(leafGeo, leafMat);

    // 6. HẠT NẮNG BỤI THU LẤP LÁNH TRÔI THEO GIÓ SANG PHẢI
    const dustCount = 130;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustSpeeds = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 24;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      dustSpeeds[i] = 0.35 + Math.random() * 0.55;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(dustPositions, 3)
    );
    const dustMat = new THREE.PointsMaterial({
      color: 0xffdf8e,
      size: 0.065,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);
    disposables.push(dustGeo, dustMat);

    // Tương tác chuột & cơn gió nhẹ khi chạm/click vào nền
    const targetMouse = new THREE.Vector2(0, 0);
    const smoothMouse = new THREE.Vector2(0, 0);
    let targetGust = 0;

    function onPointerMove(e: PointerEvent) {
      targetMouse.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetMouse.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    }

    function onPointerDown(e: PointerEvent) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("form, button, input, a")) return;
      // Chạm vào không gian tạo một làn gió thu thổi rào rạt qua tán cây!
      targetGust = 1.0;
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

      smoothMouse.lerp(targetMouse, 0.05);
      targetGust = Math.max(0, targetGust - dt * 0.55);

      // Nhịp gió mùa thu tự nhiên lúc thoảng nhẹ lúc mơn man
      const naturalGust =
        (Math.sin(elapsed * 0.52) * 0.5 + 0.5) * 0.45 +
        Math.max(0, Math.sin(elapsed * 0.23 - 0.8)) * 0.35;
      const effectiveGust = Math.min(1.35, naturalGust + targetGust);

      sharedWindUniforms.uTime.value = elapsed;
      sharedWindUniforms.uGust.value = effectiveGust;
      sharedWindUniforms.uMouse.value.copy(smoothMouse);

      // Camera parallax cực êm
      camera.position.x = smoothMouse.x * 0.55;
      camera.position.y = 0.65 + smoothMouse.y * 0.32;
      camera.lookAt(smoothMouse.x * 0.18, 0.25, 0);

      // Cập nhật chuyển động lượn gió trái -> phải của 185 chiếc lá thu
      for (let i = 0; i < leafCount; i++) {
        const lf = leafStates[i];
        const t = elapsed * lf.flutterFreq + lf.flutterPhase;

        // Chuyển động chao liệng khí động học (lá lướt ngang thì rơi chậm lại nhẹ nhàng)
        const glideLift = Math.sin(t) * 0.26;
        const sideSway = Math.cos(t * 0.85) * 0.45;

        lf.x += (lf.vx + effectiveGust * 1.45 + Math.abs(sideSway) * 0.25) * dt;
        lf.y += (lf.vy + glideLift * 0.22) * dt;
        lf.z += (lf.vz + Math.sin(t * 0.6) * 0.18) * dt;

        lf.rx += (lf.vrx + Math.cos(t) * 0.8) * dt;
        lf.ry += (lf.vry + Math.sin(t * 0.7) * 0.9) * dt;
        lf.rz += (lf.vrz + sideSway * 0.7) * dt;

        // Bay qua hết mép phải hoặc chạm đất -> tái sinh tự nhiên từ tán cây bên trái
        if (lf.x > 12.2 || lf.y < -5.2) {
          Object.assign(lf, spawnLeaf(false));
        }

        dummy.position.set(lf.x, lf.y, lf.z);
        dummy.rotation.set(lf.rx, lf.ry, lf.rz);
        dummy.scale.set(lf.scale, lf.scale, lf.scale);
        dummy.updateMatrix();
        fallingLeavesMesh.setMatrixAt(i, dummy.matrix);
      }
      fallingLeavesMesh.instanceMatrix.needsUpdate = true;

      // Bụi nắng vàng trôi nhẹ sang phải
      const dAttr = dustGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        let dx = dAttr.getX(i) + (dustSpeeds[i] + effectiveGust * 0.5) * dt;
        let dy =
          dAttr.getY(i) + Math.sin(elapsed * 0.8 + i) * 0.12 * dt;
        if (dx > 12.5) dx = -12.5;
        dAttr.setXY(i, dx, dy);
      }
      dAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      disposables.forEach((d) => d.dispose());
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
