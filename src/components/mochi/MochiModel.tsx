import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MochiMood } from '../../lib/mochiDialogue.ts';
import { EXPRESSION_PRESETS, type FacialExpression } from './mochiExpressions.ts';

interface MochiModelProps {
  mood: MochiMood;
  speaking: boolean;
  clickBurst: number;
  ecoMode: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onMascotClick: () => void;
  expressionOverride?: FacialExpression;
}

// Module-level reusable math helpers (zero GC in useFrame)
const _vec3 = new THREE.Vector3();

function moodToExpression(mood: MochiMood): FacialExpression {
  switch (mood) {
    case 'excited':
      return 'excited';
    case 'peeking':
    case 'curious':
      return 'curious';
    case 'laughing':
      return 'laughing';
    case 'shocked':
      return 'shocked';
    case 'nervous':
    case 'sad':
      return 'sad';
    case 'celebration':
    case 'proud':
      return 'proud';
    case 'sleepy':
      return 'sleepy';
    case 'welcome':
    case 'idle':
    default:
      return 'happy';
  }
}

function createBodyColorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft pastel lavender-lilac marshmallow gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#F5EEFF');
  grad.addColorStop(0.28, '#E4CCFF');
  grad.addColorStop(0.66, '#C4A1FF');
  grad.addColorStop(1.0, '#9B6BF2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle plush fur dapple speckles
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.4 + Math.random() * 3.0;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(109, 40, 217, 0.05)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createToonRampTexture(): THREE.DataTexture {
  // Ultra-soft 4-step cartoon shading ramp for plush warmth
  const colors = new Uint8Array([
    162, 162, 162, 255,
    202, 202, 202, 255,
    238, 238, 238, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createCuteEyeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Deep starry midnight-violet base filling the full adorable eye
  const outerGrad = ctx.createRadialGradient(cx, cy + 20, 14, cx, cy, cx);
  outerGrad.addColorStop(0.0, '#13052A');
  outerGrad.addColorStop(0.5, '#3B0764');
  outerGrad.addColorStop(0.78, '#6D28D9');
  outerGrad.addColorStop(0.95, '#4C1D95');
  outerGrad.addColorStop(1.0, '#240948');
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, size, size);

  // Luminous violet-orchid lower iris glow (gives that warm magical anime depth)
  const lowerGlow = ctx.createRadialGradient(cx, cy + 56, 6, cx, cy + 58, 72);
  lowerGlow.addColorStop(0.0, 'rgba(232, 121, 249, 0.85)');
  lowerGlow.addColorStop(0.45, 'rgba(168, 85, 247, 0.55)');
  lowerGlow.addColorStop(1.0, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.fillRect(0, 0, size, size);

  // Soft upper eyelid shadow tint for cozy warmth
  const topShade = ctx.createLinearGradient(0, 0, 0, size * 0.52);
  topShade.addColorStop(0, 'rgba(12, 3, 28, 0.68)');
  topShade.addColorStop(1, 'rgba(12, 3, 28, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, size, size * 0.52);

  // Expressive glossy pupil center
  ctx.fillStyle = '#0B021C';
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 52, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheekBlushTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft pillowy rosy-pink blush cloud
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0.0, 'rgba(251, 113, 133, 0.88)');
  grad.addColorStop(0.48, 'rgba(244, 114, 182, 0.45)');
  grad.addColorStop(1.0, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(109, 40, 217, 0.34)');
  grad.addColorStop(0.6, 'rgba(124, 58, 237, 0.12)');
  grad.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSculptedBlobGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.92, 48, 36);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Extra chubby, squishy marshmallow cheek & bottom fullness
    const cheekFullness =
      y < 0.2 ? 1 + Math.sin(((0.2 - y) / 1.12) * Math.PI * 0.72) * 0.12 : 1;
    x *= 1.1 * cheekFullness;
    y *= y < 0 ? 0.91 : 1.01;
    z *= 0.97 * cheekFullness;

    // Gentle soft plush silhouette contour
    const ang = Math.atan2(y, x);
    const edgeWeight = Math.max(0, 1 - Math.abs(z) * 0.95);
    const wave =
      (Math.sin(ang * 7) * 0.015 + Math.cos(ang * 5 + 1.1) * 0.012) * edgeWeight;
    x *= 1 + wave;
    y *= 1 + wave;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedTube(
  points: [number, number, number][],
  radius: number,
  tubularSegments = 20
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 12, false);
}

function createScallopedSmileGeometry(): THREE.ExtrudeGeometry {
  // Adorable :3 scalloped top lip opening into a joyful rounded smile pocket
  const shape = new THREE.Shape();
  shape.moveTo(-0.145, 0.045);
  shape.quadraticCurveTo(-0.068, -0.008, 0, 0.018);
  shape.quadraticCurveTo(0.068, -0.008, 0.145, 0.045);
  shape.quadraticCurveTo(0.14, -0.145, 0, -0.155);
  shape.quadraticCurveTo(-0.14, -0.145, -0.145, 0.045);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geo.center();
  return geo;
}

function createOMouthGeometry(): THREE.ExtrudeGeometry {
  // Tiny cute rounded 'O' mouth for shocked or sleepy yawn
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, 0.085, 0.105, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}

function createSweatDropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = (t - 0.35) * 0.26;
    const r = Math.sin(Math.pow(t, 0.65) * Math.PI) * (1 - t * 0.45) * 0.09;
    pts.push(new THREE.Vector2(Math.max(0, r), y));
  }
  return new THREE.LatheGeometry(pts, 18);
}

export const StudioEnvironment: React.FC<{ ecoMode: boolean }> = ({ ecoMode }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const rt = pmrem.fromScene(env, 0.04);
    scene.environment = rt.texture;
    env.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      rt.dispose();
    };
  }, [gl, scene, ecoMode]);

  return (
    <>
      <hemisphereLight args={['#FDF8FF', '#8B5CF6', 1.15]} />
      <directionalLight position={[2.8, 4.2, 4.5]} intensity={1.3} color="#FFFDF9" />
      <directionalLight position={[-3.5, 1.5, 2.8]} intensity={0.75} color="#FBCFE8" />
      <directionalLight position={[0, 2.5, -4.0]} intensity={0.85} color="#E9D5FF" />
    </>
  );
};

export const MochiModel: React.FC<MochiModelProps> = ({
  mood,
  speaking,
  clickBurst,
  ecoMode,
  pointerRef,
  onMascotClick,
  expressionOverride,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftFootRef = useRef<THREE.Group>(null);
  const rightFootRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Group>(null);
  const rightEarRef = useRef<THREE.Group>(null);
  const tuftRef = useRef<THREE.Group>(null);
  const leftEyeGroupRef = useRef<THREE.Group>(null);
  const rightEyeGroupRef = useRef<THREE.Group>(null);
  const leftIrisTrackRef = useRef<THREE.Group>(null);
  const rightIrisTrackRef = useRef<THREE.Group>(null);
  const leftSparkleRef = useRef<THREE.Group>(null);
  const rightSparkleRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const leftHappyEyeRef = useRef<THREE.Mesh>(null);
  const rightHappyEyeRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Group>(null);
  const rightBrowRef = useRef<THREE.Group>(null);
  const smileGroupRef = useRef<THREE.Group>(null);
  const oMouthGroupRef = useRef<THREE.Group>(null);
  const poutRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Group>(null);
  const sweatRef = useRef<THREE.Mesh>(null);
  const confettiRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  const burstTimerRef = useRef(0);
  const lastClickBurstRef = useRef(clickBurst);
  const blinkTimerRef = useRef(2.4);
  const frameAccumulatorRef = useRef(0);
  const animTimer = useMemo(() => new THREE.Timer(), []);

  const textures = useMemo(() => {
    return {
      bodyColor: createBodyColorTexture(),
      toonRamp: createToonRampTexture(),
      cuteEye: createCuteEyeTexture(),
      cheek: createCheekBlushTexture(),
      shadow: createContactShadowTexture(),
    };
  }, []);

  const geometries = useMemo(() => {
    return {
      body: createSculptedBlobGeometry(),
      curlCenter: createCurvedTube(
        [
          [0, 0, 0],
          [0.02, 0.19, 0.04],
          [0.14, 0.34, -0.02],
        ],
        0.095,
        18
      ),
      curlLeft: createCurvedTube(
        [
          [-0.08, -0.02, 0],
          [-0.18, 0.14, 0.03],
          [-0.27, 0.22, -0.04],
        ],
        0.082,
        16
      ),
      curlRight: createCurvedTube(
        [
          [0.08, -0.04, 0],
          [0.2, 0.08, 0.02],
          [0.29, 0.11, -0.03],
        ],
        0.07,
        16
      ),
      earStalkLeft: createCurvedTube(
        [
          [0, 0, 0],
          [-0.14, 0.16, 0.02],
          [-0.26, 0.12, -0.04],
        ],
        0.085,
        16
      ),
      earStalkRight: createCurvedTube(
        [
          [0, 0, 0],
          [0.14, 0.16, 0.02],
          [0.26, 0.12, -0.04],
        ],
        0.085,
        16
      ),
      browBean: createCurvedTube(
        [
          [-0.06, -0.008, 0],
          [0, 0.014, 0.008],
          [0.06, -0.008, 0],
        ],
        0.025,
        12
      ),
      smileMouth: createScallopedSmileGeometry(),
      oMouth: createOMouthGeometry(),
      sweat: createSweatDropGeometry(),
      eyelidDome: new THREE.SphereGeometry(0.282, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [textures, geometries]);

  const materials = useMemo(() => {
    const furMain = new THREE.MeshToonMaterial({
      color: '#FFFFFF',
      map: textures.bodyColor,
      gradientMap: textures.toonRamp,
    });

    const furTip = new THREE.MeshToonMaterial({
      color: '#B794F4',
      gradientMap: textures.toonRamp,
    });

    const lidLavender = new THREE.MeshToonMaterial({
      color: '#D8B4FE',
      gradientMap: textures.toonRamp,
    });

    // Soft dreamy plum-violet cartoon outline (subtle, never harsh)
    const outline = new THREE.MeshBasicMaterial({
      color: '#6D28D9',
      side: THREE.BackSide,
    });

    // Glossy jewel-violet eye material
    const cuteEye = new THREE.MeshPhysicalMaterial({
      map: textures.cuteEye,
      roughness: 0.05,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });

    const eyeRim = new THREE.MeshToonMaterial({
      color: '#3B0764',
      gradientMap: textures.toonRamp,
    });

    const catchlight = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

    // Soft warm berry-plum eyebrows (friendly and gentle)
    const softBrow = new THREE.MeshToonMaterial({
      color: '#7E22CE',
      gradientMap: textures.toonRamp,
    });

    const cheekDecal = new THREE.MeshBasicMaterial({
      map: textures.cheek,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const mouthInner = new THREE.MeshBasicMaterial({
      color: '#4C1D95',
    });

    const tongue = new THREE.MeshToonMaterial({
      color: '#FB7185',
      gradientMap: textures.toonRamp,
    });

    const poutInk = new THREE.MeshToonMaterial({
      color: '#5B21B6',
      gradientMap: textures.toonRamp,
    });

    const pawPad = new THREE.MeshToonMaterial({
      color: '#F9A8D4',
      gradientMap: textures.toonRamp,
    });

    const spark = new THREE.MeshBasicMaterial({
      color: '#FDE047',
    });

    const sweat = new THREE.MeshPhysicalMaterial({
      color: '#60A5FA',
      roughness: 0.1,
      clearcoat: 1.0,
    });

    const confettiYellow = new THREE.MeshToonMaterial({
      color: '#FDE047',
      gradientMap: textures.toonRamp,
    });
    const confettiMint = new THREE.MeshToonMaterial({
      color: '#6EE7B7',
      gradientMap: textures.toonRamp,
    });
    const confettiPink = new THREE.MeshToonMaterial({
      color: '#F472B6',
      gradientMap: textures.toonRamp,
    });

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    });

    return {
      furMain,
      furTip,
      lidLavender,
      outline,
      cuteEye,
      eyeRim,
      catchlight,
      softBrow,
      cheekDecal,
      mouthInner,
      tongue,
      poutInk,
      pawPad,
      spark,
      sweat,
      confettiYellow,
      confettiMint,
      confettiPink,
      shadowMat,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useEffect(() => {
    if (clickBurst !== lastClickBurstRef.current) {
      lastClickBurstRef.current = clickBurst;
      burstTimerRef.current = 0.65;
    }
  }, [clickBurst]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      animTimer.connect(document);
    }
    return () => {
      animTimer.dispose();
    };
  }, [animTimer]);

  // Soft peripheral fluff nubbins for plush body silhouette
  const sidePuffs = useMemo<[number, number, number, number][]>(
    () => [
      [-0.86, 0.15, -0.14, 0.25],
      [0.86, 0.15, -0.14, 0.25],
      [-0.78, -0.34, -0.18, 0.23],
      [0.78, -0.34, -0.18, 0.23],
    ],
    []
  );

  useFrame(() => {
    animTimer.update();
    const delta = Math.min(animTimer.getDelta(), 0.08);
    if (ecoMode) {
      frameAccumulatorRef.current += delta;
      if (frameAccumulatorRef.current < 1 / 30) return;
      frameAccumulatorRef.current = 0;
    }

    const t = animTimer.getElapsed();
    const root = rootRef.current;
    const body = bodyGroupRef.current;
    if (!root || !body) return;

    if (burstTimerRef.current > 0) {
      burstTimerRef.current = Math.max(0, burstTimerRef.current - delta);
    }
    const burst = burstTimerRef.current;

    // Resolve active facial expression preset
    const expression = expressionOverride ?? moodToExpression(mood);
    const pose = EXPRESSION_PRESETS[expression];

    // Base body bounce & pose animation
    let targetY = Math.sin(t * 2.4) * 0.08;
    let targetX = 0;
    let targetRotX = pose.headNodX;
    let targetRotY = pointerRef.current.x * 0.34;
    let targetRotZ = pose.headTiltZ + Math.sin(t * 1.5) * 0.04;
    let squashX = 1 + Math.sin(t * 2.4) * 0.03;
    let squashY = 1 - Math.sin(t * 2.4) * 0.03;

    let leftArmRotZ = 0.34 + Math.sin(t * 2.5) * 0.08;
    let rightArmRotZ = -0.34 - Math.sin(t * 2.5) * 0.08;
    let leftArmRotX = 0;
    let rightArmRotX = 0;

    let lidRotX = pose.lidRotX;
    let happyEyeScale = pose.happyEyeScale;
    let smileScaleX = pose.smileScaleX;
    let smileScaleY = pose.smileScaleY;
    let oMouthScale = pose.oMouthScale;
    const poutScale = pose.poutScale;
    let sparksScale = 0.001;
    let sweatScale = 0.001;

    if (mood === 'welcome') {
      targetY = Math.abs(Math.sin(t * 4.4)) * 0.16;
      rightArmRotZ = -1.25 + Math.sin(t * 11.5) * 0.44;
      rightArmRotX = 0.25;
      leftArmRotZ = 0.55;
      sparksScale = 0.9;
    } else if (mood === 'excited') {
      targetY = Math.abs(Math.sin(t * 6.6)) * 0.22;
      squashY = 1 + Math.sin(t * 13.2) * 0.085;
      squashX = 1 - Math.sin(t * 13.2) * 0.065;
      leftArmRotZ = 1.15 + Math.sin(t * 12) * 0.32;
      rightArmRotZ = -1.15 - Math.sin(t * 12) * 0.32;
      sparksScale = 1.12;
    } else if (mood === 'nervous') {
      targetX = Math.sin(t * 36) * 0.032;
      targetY = 0.04 + Math.abs(Math.sin(t * 9)) * 0.055;
      targetRotZ += Math.sin(t * 22) * 0.07;
      leftArmRotZ = 0.92 + Math.sin(t * 20) * 0.34;
      rightArmRotZ = -0.92 - Math.sin(t * 20) * 0.34;
      sweatScale = 1.0;
    } else if (mood === 'laughing') {
      targetY = Math.abs(Math.sin(t * 10)) * 0.14;
      targetRotX += Math.sin(t * 14) * 0.06;
      squashX = 1.08 + Math.sin(t * 18) * 0.055;
      squashY = 0.92 - Math.sin(t * 18) * 0.045;
      leftArmRotZ = 0.8 + Math.sin(t * 16) * 0.26;
      rightArmRotZ = -0.8 - Math.sin(t * 16) * 0.26;
      sparksScale = 1.0;
    } else if (mood === 'shocked') {
      targetY = 0.19 + Math.sin(t * 5) * 0.04;
      squashX = 0.92;
      squashY = 1.1;
      leftArmRotZ = 1.28;
      rightArmRotZ = -1.28;
      sparksScale = 1.22;
    } else if (mood === 'celebration' || mood === 'proud') {
      targetY = Math.abs(Math.sin(t * 5.2)) * 0.24;
      if (mood === 'celebration') targetRotY = t * 1.75;
      squashY = 1 + Math.sin(t * 10.4) * 0.07;
      squashX = 1 - Math.sin(t * 10.4) * 0.05;
      leftArmRotZ = 1.32 + Math.sin(t * 12) * 0.25;
      rightArmRotZ = -1.32 - Math.sin(t * 12) * 0.25;
      sparksScale = 1.15;
    } else if (mood === 'peeking' || mood === 'curious') {
      targetX = mood === 'peeking' ? 0.14 : 0;
      targetRotY = (mood === 'peeking' ? -0.32 : 0) + pointerRef.current.x * 0.24;
      sparksScale = 0.65;
    } else if (mood === 'sleepy') {
      targetY = Math.sin(t * 1.4) * 0.04;
      oMouthScale = 0.68 + Math.sin(t * 2.2) * 0.12;
    }

    // Natural gentle blink (disabled during shocked/laughing)
    blinkTimerRef.current -= delta;
    if (blinkTimerRef.current <= 0) {
      blinkTimerRef.current = 2.8 + Math.random() * 2.5;
    }
    if (
      blinkTimerRef.current < 0.13 &&
      expression !== 'shocked' &&
      expression !== 'laughing'
    ) {
      lidRotX = 1.52;
    }

    // Click spring bounce overlay
    if (burst > 0) {
      const wave = Math.sin((burst / 0.65) * Math.PI * 2);
      targetY += Math.abs(wave) * 0.24;
      squashY += wave * 0.15;
      squashX -= wave * 0.12;
      sparksScale = Math.max(sparksScale, 1.25);
    }

    // Lip-sync mouth bounce when speaking
    if (speaking && smileScaleX > 0.1) {
      smileScaleY = 0.85 + Math.abs(Math.sin(t * 18)) * 0.45;
      smileScaleX = 0.94 + Math.cos(t * 14) * 0.14;
    }

    // Smooth exponential damping for fluid facial & body transitions
    const k = 10.5;
    root.position.x = THREE.MathUtils.damp(root.position.x, targetX, k, delta);
    root.position.y = THREE.MathUtils.damp(root.position.y, targetY, k, delta);
    body.rotation.x = THREE.MathUtils.damp(
      body.rotation.x,
      targetRotX - pointerRef.current.y * 0.16,
      k,
      delta
    );
    body.rotation.y = THREE.MathUtils.damp(body.rotation.y, targetRotY, k, delta);
    body.rotation.z = THREE.MathUtils.damp(body.rotation.z, targetRotZ, k, delta);

    body.scale.x = THREE.MathUtils.damp(body.scale.x, squashX, 12, delta);
    body.scale.y = THREE.MathUtils.damp(body.scale.y, squashY, 12, delta);
    body.scale.z = THREE.MathUtils.damp(body.scale.z, squashX, 12, delta);

    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.z = THREE.MathUtils.damp(
        leftArmRef.current.rotation.z,
        leftArmRotZ,
        12,
        delta
      );
      rightArmRef.current.rotation.z = THREE.MathUtils.damp(
        rightArmRef.current.rotation.z,
        rightArmRotZ,
        12,
        delta
      );
      leftArmRef.current.rotation.x = THREE.MathUtils.damp(
        leftArmRef.current.rotation.x,
        leftArmRotX,
        12,
        delta
      );
      rightArmRef.current.rotation.x = THREE.MathUtils.damp(
        rightArmRef.current.rotation.x,
        rightArmRotX,
        12,
        delta
      );
    }

    if (leftFootRef.current && rightFootRef.current) {
      const footKick = mood === 'excited' || mood === 'celebration' ? 0.26 : 0.14;
      leftFootRef.current.rotation.x = Math.sin(t * 4.2) * footKick;
      rightFootRef.current.rotation.x = -Math.sin(t * 4.2) * footKick;
    }

    if (leftEarRef.current && rightEarRef.current) {
      leftEarRef.current.rotation.z = 0.25 + Math.sin(t * 4.6) * 0.1;
      rightEarRef.current.rotation.z = -0.25 - Math.sin(t * 4.6) * 0.1;
    }

    if (tuftRef.current) {
      tuftRef.current.rotation.z = Math.sin(t * 3.8) * 0.08;
    }

    // Soft gaze tracking & sparkle pop on jewel eyes
    const gazeX = THREE.MathUtils.clamp(pointerRef.current.x * 0.18, -0.2, 0.2);
    const gazeY = THREE.MathUtils.clamp(-pointerRef.current.y * 0.14, -0.15, 0.15);

    if (leftIrisTrackRef.current && rightIrisTrackRef.current) {
      leftIrisTrackRef.current.rotation.y = THREE.MathUtils.damp(
        leftIrisTrackRef.current.rotation.y,
        gazeX,
        12,
        delta
      );
      rightIrisTrackRef.current.rotation.y = THREE.MathUtils.damp(
        rightIrisTrackRef.current.rotation.y,
        gazeX,
        12,
        delta
      );
      leftIrisTrackRef.current.rotation.x = THREE.MathUtils.damp(
        leftIrisTrackRef.current.rotation.x,
        -gazeY,
        12,
        delta
      );
      rightIrisTrackRef.current.rotation.x = THREE.MathUtils.damp(
        rightIrisTrackRef.current.rotation.x,
        -gazeY,
        12,
        delta
      );

      const isc = THREE.MathUtils.damp(
        leftIrisTrackRef.current.scale.x,
        pose.irisScale,
        14,
        delta
      );
      leftIrisTrackRef.current.scale.setScalar(isc);
      rightIrisTrackRef.current.scale.setScalar(isc);
    }

    if (leftEyeGroupRef.current && rightEyeGroupRef.current) {
      const ey = THREE.MathUtils.damp(
        leftEyeGroupRef.current.scale.y,
        pose.eyeScaleY,
        14,
        delta
      );
      leftEyeGroupRef.current.scale.y = ey;
      rightEyeGroupRef.current.scale.y = ey;
    }

    if (leftSparkleRef.current && rightSparkleRef.current) {
      const twinkle = pose.sparkleBoost * (1 + Math.sin(t * 5.5) * 0.06);
      const sp = THREE.MathUtils.damp(leftSparkleRef.current.scale.x, twinkle, 12, delta);
      leftSparkleRef.current.scale.setScalar(sp);
      rightSparkleRef.current.scale.setScalar(sp);
    }

    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.rotation.x = THREE.MathUtils.damp(
        leftLidRef.current.rotation.x,
        lidRotX,
        22,
        delta
      );
      rightLidRef.current.rotation.x = THREE.MathUtils.damp(
        rightLidRef.current.rotation.x,
        lidRotX,
        22,
        delta
      );
    }

    if (leftHappyEyeRef.current && rightHappyEyeRef.current) {
      const hs = THREE.MathUtils.damp(
        leftHappyEyeRef.current.scale.x,
        happyEyeScale,
        18,
        delta
      );
      leftHappyEyeRef.current.scale.setScalar(hs);
      rightHappyEyeRef.current.scale.setScalar(hs);
    }

    if (leftBrowRef.current && rightBrowRef.current) {
      leftBrowRef.current.rotation.z = THREE.MathUtils.damp(
        leftBrowRef.current.rotation.z,
        pose.browTiltLeft,
        12,
        delta
      );
      rightBrowRef.current.rotation.z = THREE.MathUtils.damp(
        rightBrowRef.current.rotation.z,
        pose.browTiltRight,
        12,
        delta
      );
      leftBrowRef.current.position.y = THREE.MathUtils.damp(
        leftBrowRef.current.position.y,
        0.42 + pose.browLiftLeft,
        12,
        delta
      );
      rightBrowRef.current.position.y = THREE.MathUtils.damp(
        rightBrowRef.current.position.y,
        0.42 + pose.browLiftRight,
        12,
        delta
      );
    }

    if (smileGroupRef.current) {
      smileGroupRef.current.scale.x = THREE.MathUtils.damp(
        smileGroupRef.current.scale.x,
        smileScaleX,
        16,
        delta
      );
      smileGroupRef.current.scale.y = THREE.MathUtils.damp(
        smileGroupRef.current.scale.y,
        smileScaleY,
        16,
        delta
      );
      const sz = smileScaleX > 0.05 ? 1 : 0.001;
      smileGroupRef.current.scale.z = THREE.MathUtils.damp(
        smileGroupRef.current.scale.z,
        sz,
        16,
        delta
      );
    }

    if (oMouthGroupRef.current) {
      const om = THREE.MathUtils.damp(oMouthGroupRef.current.scale.x, oMouthScale, 16, delta);
      oMouthGroupRef.current.scale.setScalar(om);
    }

    if (poutRef.current) {
      const ps = THREE.MathUtils.damp(poutRef.current.scale.x, poutScale, 16, delta);
      poutRef.current.scale.setScalar(ps);
    }

    materials.cheekDecal.opacity = THREE.MathUtils.damp(
      materials.cheekDecal.opacity,
      pose.blushOpacity,
      10,
      delta
    );

    if (sparksRef.current) {
      const s = THREE.MathUtils.damp(sparksRef.current.scale.x, sparksScale, 14, delta);
      sparksRef.current.scale.setScalar(s);
      sparksRef.current.rotation.z = Math.sin(t * 7) * 0.14;
    }

    if (sweatRef.current) {
      const sw = THREE.MathUtils.damp(sweatRef.current.scale.x, sweatScale, 14, delta);
      sweatRef.current.scale.setScalar(sw);
      sweatRef.current.position.y = 0.52 - ((t * 0.35) % 0.12);
    }

    if (confettiRef.current) {
      const showConfetti = mood === 'celebration' ? 1 : 0.001;
      const cs = THREE.MathUtils.damp(confettiRef.current.scale.x, showConfetti, 10, delta);
      confettiRef.current.scale.setScalar(cs);
      confettiRef.current.rotation.y = t * 1.4;
    }

    if (shadowRef.current) {
      const heightFactor = Math.max(0.62, 1.0 - root.position.y * 0.65);
      _vec3.set(heightFactor * 1.12, heightFactor * 0.8, 1);
      shadowRef.current.scale.copy(_vec3);
      materials.shadowMat.opacity = heightFactor * 0.42;
    }
  });

  return (
    <group>
      {/* Ground Contact Shadow */}
      <mesh
        ref={shadowRef}
        position={[0, -1.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.shadowMat}
      >
        <planeGeometry args={[1.9, 1.9]} />
      </mesh>

      {/* Main Animated Mascot Root */}
      <group
        ref={rootRef}
        onClick={(e) => {
          e.stopPropagation();
          onMascotClick();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <group ref={bodyGroupRef}>
          {/* 1. Sculpted Plush Chubby Lavender Blob Body + Soft Violet Outline */}
          <mesh geometry={geometries.body} material={materials.furMain} />
          <mesh
            geometry={geometries.body}
            material={materials.outline}
            scale={1.024}
          />

          {/* 2. Soft Peripheral Cheek/Hip Fluff Nubbins */}
          {sidePuffs.map(([x, y, z, r], i) => (
            <group key={i} position={[x, y, z]}>
              <mesh material={materials.furMain}>
                <sphereGeometry args={[r, 18, 18]} />
              </mesh>
              <mesh material={materials.outline} scale={1.036}>
                <sphereGeometry args={[r, 14, 14]} />
              </mesh>
            </group>
          ))}

          {/* 3. Sculpted Swoopy Hair Curls */}
          <group ref={tuftRef} position={[0, 0.91, 0.05]}>
            <mesh geometry={geometries.curlCenter} material={materials.furMain} />
            <mesh geometry={geometries.curlCenter} material={materials.outline} scale={1.045} />
            <mesh position={[0.14, 0.34, -0.02]} material={materials.furMain}>
              <sphereGeometry args={[0.092, 14, 14]} />
            </mesh>

            <mesh geometry={geometries.curlLeft} material={materials.furMain} />
            <mesh geometry={geometries.curlLeft} material={materials.outline} scale={1.045} />
            <mesh position={[-0.27, 0.22, -0.04]} material={materials.furMain}>
              <sphereGeometry args={[0.08, 14, 14]} />
            </mesh>

            <mesh geometry={geometries.curlRight} material={materials.furTip} />
            <mesh geometry={geometries.curlRight} material={materials.outline} scale={1.045} />
            <mesh position={[0.29, 0.11, -0.03]} material={materials.furTip}>
              <sphereGeometry args={[0.068, 14, 14]} />
            </mesh>
          </group>

          {/* 4. Curved Floppy Antenna-Ears */}
          <group ref={leftEarRef} position={[-0.64, 0.72, -0.04]} rotation={[0, 0, 0.25]}>
            <mesh geometry={geometries.earStalkLeft} material={materials.furTip} />
            <mesh geometry={geometries.earStalkLeft} material={materials.outline} scale={1.05} />
            <mesh position={[-0.27, 0.1, -0.04]} material={materials.furTip}>
              <sphereGeometry args={[0.135, 16, 16]} />
            </mesh>
            <mesh position={[-0.27, 0.1, -0.04]} material={materials.outline} scale={1.06}>
              <sphereGeometry args={[0.135, 14, 14]} />
            </mesh>
          </group>
          <group ref={rightEarRef} position={[0.64, 0.72, -0.04]} rotation={[0, 0, -0.25]}>
            <mesh geometry={geometries.earStalkRight} material={materials.furTip} />
            <mesh geometry={geometries.earStalkRight} material={materials.outline} scale={1.05} />
            <mesh position={[0.27, 0.1, -0.04]} material={materials.furTip}>
              <sphereGeometry args={[0.135, 16, 16]} />
            </mesh>
            <mesh position={[0.27, 0.1, -0.04]} material={materials.outline} scale={1.06}>
              <sphereGeometry args={[0.135, 14, 14]} />
            </mesh>
          </group>

          {/* 5. Enormous, Rounder, Sparkling Jewel-Violet Eyes */}
          {[-0.35, 0.35].map((eyeX, idx) => (
            <group
              key={idx}
              ref={idx === 0 ? leftEyeGroupRef : rightEyeGroupRef}
              position={[eyeX, 0.08, 0.82]}
              rotation={[0, idx === 0 ? -0.18 : 0.18, 0]}
            >
              {/* Soft subtle dark-violet socket rim */}
              <mesh position={[0, 0, -0.01]} material={materials.eyeRim} scale={[1.03, 1.07, 0.45]}>
                <sphereGeometry args={[0.278, 26, 26]} />
              </mesh>

              {/* Tracking Glossy Jewel-Violet Eye & Multiple Sparkling Catchlights */}
              <group ref={idx === 0 ? leftIrisTrackRef : rightIrisTrackRef}>
                <mesh material={materials.cuteEye} scale={[1.0, 1.04, 0.54]}>
                  <sphereGeometry args={[0.272, 28, 28]} />
                </mesh>

                <group ref={idx === 0 ? leftSparkleRef : rightSparkleRef}>
                  {/* Primary big warm oval catchlight */}
                  <mesh
                    position={[0.082, 0.09, 0.14]}
                    scale={[1.15, 1.0, 0.48]}
                    material={materials.catchlight}
                  >
                    <sphereGeometry args={[0.056, 14, 14]} />
                  </mesh>
                  {/* Lower-outer magical star sparkle */}
                  <group position={[idx === 0 ? -0.105 : 0.105, -0.09, 0.138]}>
                    <mesh scale={[1.0, 1.0, 0.5]} material={materials.catchlight}>
                      <sphereGeometry args={[0.03, 10, 10]} />
                    </mesh>
                    <mesh scale={[2.6, 0.35, 0.35]} material={materials.catchlight}>
                      <sphereGeometry args={[0.02, 8, 8]} />
                    </mesh>
                    <mesh scale={[0.35, 2.6, 0.35]} material={materials.catchlight}>
                      <sphereGeometry args={[0.02, 8, 8]} />
                    </mesh>
                  </group>
                  {/* Tiny stardust micro-highlights */}
                  <mesh position={[-0.075, 0.065, 0.146]} material={materials.catchlight}>
                    <sphereGeometry args={[0.02, 10, 10]} />
                  </mesh>
                  <mesh position={[0.055, -0.1, 0.141]} material={materials.catchlight}>
                    <sphereGeometry args={[0.015, 8, 8]} />
                  </mesh>
                </group>
              </group>

              {/* Smooth Rotating Lavender Eyelid Dome (blinks & sleepy expression) */}
              <mesh
                ref={idx === 0 ? leftLidRef : rightLidRef}
                position={[0, 0, 0.01]}
                rotation={[-1.28, 0, 0]}
                scale={[1.04, 1.08, 0.57]}
                geometry={geometries.eyelidDome}
                material={materials.lidLavender}
              />

              {/* Soft Curved ^ ^ Laughing Cartoon Eye Arc */}
              <mesh
                ref={idx === 0 ? leftHappyEyeRef : rightHappyEyeRef}
                position={[0, -0.025, 0.18]}
                scale={0.001}
                material={materials.eyeRim}
              >
                <torusGeometry args={[0.135, 0.028, 10, 24, Math.PI]} />
              </mesh>
            </group>
          ))}

          {/* 6. Soft, Small, Cute Curved Bean Eyebrows */}
          <group
            ref={leftBrowRef}
            position={[-0.35, 0.42, 0.85]}
            rotation={[0, -0.16, 0.14]}
          >
            <mesh geometry={geometries.browBean} material={materials.softBrow} />
            <mesh position={[-0.06, -0.008, 0]} material={materials.softBrow}>
              <sphereGeometry args={[0.025, 10, 10]} />
            </mesh>
            <mesh position={[0.06, -0.008, 0]} material={materials.softBrow}>
              <sphereGeometry args={[0.025, 10, 10]} />
            </mesh>
          </group>
          <group
            ref={rightBrowRef}
            position={[0.35, 0.42, 0.85]}
            rotation={[0, 0.16, -0.14]}
          >
            <mesh geometry={geometries.browBean} material={materials.softBrow} />
            <mesh position={[-0.06, -0.008, 0]} material={materials.softBrow}>
              <sphereGeometry args={[0.025, 10, 10]} />
            </mesh>
            <mesh position={[0.06, -0.008, 0]} material={materials.softBrow}>
              <sphereGeometry args={[0.025, 10, 10]} />
            </mesh>
          </group>

          {/* 7. Soft Pillowy Rosy Pink Blush Cheeks */}
          <mesh
            position={[-0.55, -0.14, 0.78]}
            rotation={[0, -0.45, 0]}
            material={materials.cheekDecal}
            scale={[1.35, 0.98, 1]}
          >
            <planeGeometry args={[0.36, 0.32]} />
          </mesh>
          <mesh
            position={[0.55, -0.14, 0.78]}
            rotation={[0, 0.45, 0]}
            material={materials.cheekDecal}
            scale={[1.35, 0.98, 1]}
          >
            <planeGeometry args={[0.36, 0.32]} />
          </mesh>

          {/* 8. Multi-Expression Mouth Rig (:3 Joyful Smile + Tongue, Tiny 'O', Soft Pout) */}
          <group position={[0, -0.14, 0.91]}>
            {/* Joyful :3 Open Smile + Tiny Pink Tongue */}
            <group ref={smileGroupRef}>
              <mesh geometry={geometries.smileMouth} material={materials.mouthInner} />
              <mesh
                position={[0, -0.045, 0.028]}
                scale={[1.02, 0.82, 0.48]}
                material={materials.tongue}
              >
                <sphereGeometry args={[0.082, 16, 16]} />
              </mesh>
            </group>

            {/* Tiny Cute 'O' Mouth (Shocked / Sleepy Yawn) */}
            <group ref={oMouthGroupRef} scale={0.001}>
              <mesh geometry={geometries.oMouth} material={materials.mouthInner} />
              <mesh
                position={[0, -0.032, 0.026]}
                scale={[0.85, 0.65, 0.45]}
                material={materials.tongue}
              >
                <sphereGeometry args={[0.046, 12, 12]} />
              </mesh>
            </group>

            {/* Soft Little Puppy Pout (Sad) */}
            <mesh
              ref={poutRef}
              position={[0, -0.02, 0.01]}
              scale={0.001}
              material={materials.poutInk}
            >
              <torusGeometry args={[0.078, 0.022, 10, 20, Math.PI]} />
            </mesh>
          </group>

          {/* 9. Chubby Stubby Arms */}
          <group ref={leftArmRef} position={[-0.96, -0.1, 0.18]} rotation={[0, 0, 0.34]}>
            <mesh position={[-0.12, -0.04, 0]} rotation={[0, 0, Math.PI / 2.3]} material={materials.furTip}>
              <capsuleGeometry args={[0.135, 0.22, 10, 16]} />
            </mesh>
            <mesh
              position={[-0.12, -0.04, 0]}
              rotation={[0, 0, Math.PI / 2.3]}
              material={materials.outline}
              scale={1.05}
            >
              <capsuleGeometry args={[0.135, 0.22, 8, 14]} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.96, -0.1, 0.18]} rotation={[0, 0, -0.34]}>
            <mesh position={[0.12, -0.04, 0]} rotation={[0, 0, -Math.PI / 2.3]} material={materials.furTip}>
              <capsuleGeometry args={[0.135, 0.22, 10, 16]} />
            </mesh>
            <mesh
              position={[0.12, -0.04, 0]}
              rotation={[0, 0, -Math.PI / 2.3]}
              material={materials.outline}
              scale={1.05}
            >
              <capsuleGeometry args={[0.135, 0.22, 8, 14]} />
            </mesh>
          </group>

          {/* 10. Tiny Plump Feet with Cute Pink Paw Pads */}
          <group ref={leftFootRef} position={[-0.36, -0.88, 0.18]} rotation={[Math.PI / 2.5, 0, 0.16]}>
            <mesh material={materials.furTip}>
              <capsuleGeometry args={[0.14, 0.16, 10, 16]} />
            </mesh>
            <mesh material={materials.outline} scale={1.05}>
              <capsuleGeometry args={[0.14, 0.16, 8, 14]} />
            </mesh>
            <mesh position={[0, 0.14, 0.08]} scale={[0.95, 0.5, 0.95]} material={materials.pawPad}>
              <sphereGeometry args={[0.085, 12, 12]} />
            </mesh>
          </group>
          <group ref={rightFootRef} position={[0.36, -0.88, 0.18]} rotation={[Math.PI / 2.5, 0, -0.16]}>
            <mesh material={materials.furTip}>
              <capsuleGeometry args={[0.14, 0.16, 10, 16]} />
            </mesh>
            <mesh material={materials.outline} scale={1.05}>
              <capsuleGeometry args={[0.14, 0.16, 8, 14]} />
            </mesh>
            <mesh position={[0, 0.14, 0.08]} scale={[0.95, 0.5, 0.95]} material={materials.pawPad}>
              <sphereGeometry args={[0.085, 12, 12]} />
            </mesh>
          </group>

          {/* 11. Cartoon Mischief Sparks */}
          <group ref={sparksRef} position={[0.98, 0.88, 0.15]} scale={0.001}>
            <mesh position={[0, 0.12, 0]} rotation={[0, 0, -0.35]} material={materials.spark}>
              <capsuleGeometry args={[0.042, 0.17, 6, 10]} />
            </mesh>
            <mesh position={[0.19, -0.02, 0]} rotation={[0, 0, -0.88]} material={materials.spark}>
              <capsuleGeometry args={[0.036, 0.14, 6, 10]} />
            </mesh>
          </group>

          {/* 12. Cartoon Sweat Drop (for nervous/worried countdown) */}
          <mesh
            ref={sweatRef}
            position={[-0.78, 0.52, 0.56]}
            rotation={[0, 0, 0.18]}
            geometry={geometries.sweat}
            material={materials.sweat}
            scale={0.001}
          />

          {/* 13. Celebration Orbiting Confetti */}
          <group ref={confettiRef} scale={0.001}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const ang = (i / 6) * Math.PI * 2;
              const mat =
                i % 3 === 0
                  ? materials.confettiYellow
                  : i % 3 === 1
                    ? materials.confettiMint
                    : materials.confettiPink;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(ang) * 1.35, 0.45 + (i % 2) * 0.45, Math.sin(ang) * 1.1]}
                  material={mat}
                >
                  <octahedronGeometry args={[0.095, 0]} />
                </mesh>
              );
            })}
          </group>
        </group>
      </group>
    </group>
  );
};
