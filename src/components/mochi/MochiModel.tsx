import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MochiMood } from '../../lib/mochiDialogue.ts';

interface MochiModelProps {
  mood: MochiMood;
  speaking: boolean;
  clickBurst: number;
  ecoMode: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onMascotClick: () => void;
}

// Module-level reusable math helpers (zero GC in useFrame)
const _vec3 = new THREE.Vector3();

function createFluffBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping brush strokes for velvety plush fur feel
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 6 + Math.random() * 10;
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
    const shade = Math.floor(105 + Math.random() * 110);
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, cx);
  grad.addColorStop(0, '#1E103C');
  grad.addColorStop(0.45, '#5B21B6');
  grad.addColorStop(0.8, '#8B5CF6');
  grad.addColorStop(1, '#3B0764');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial iris fibers
  ctx.strokeStyle = 'rgba(216, 180, 254, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.lineTo(cx + Math.cos(a) * 115, cy + Math.sin(a) * 115);
    ctx.stroke();
  }

  // Deep pupil center
  ctx.fillStyle = '#140826';
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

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
  grad.addColorStop(0, 'rgba(76, 29, 149, 0.42)');
  grad.addColorStop(0.6, 'rgba(91, 33, 182, 0.16)');
  grad.addColorStop(1, 'rgba(91, 33, 182, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
      <hemisphereLight args={['#F5F3FF', '#7C3AED', 0.85]} />
      <directionalLight position={[3.2, 4.5, 4.0]} intensity={1.35} color="#FFFDF7" />
      <directionalLight position={[-3.5, 2.0, 2.5]} intensity={0.6} color="#FBCFE8" />
      <directionalLight position={[0, 2.5, -4.0]} intensity={0.85} color="#C4B5FD" />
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
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftFootRef = useRef<THREE.Mesh>(null);
  const rightFootRef = useRef<THREE.Mesh>(null);
  const leftEarRef = useRef<THREE.Mesh>(null);
  const rightEarRef = useRef<THREE.Mesh>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);
  const mouthGroupRef = useRef<THREE.Group>(null);
  const sparksRef = useRef<THREE.Group>(null);
  const confettiRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);

  const burstTimerRef = useRef(0);
  const lastClickBurstRef = useRef(clickBurst);
  const blinkTimerRef = useRef(2.4);
  const frameAccumulatorRef = useRef(0);

  const textures = useMemo(() => {
    return {
      fluffBump: createFluffBumpTexture(),
      iris: createIrisTexture(),
      shadow: createContactShadowTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      textures.fluffBump.dispose();
      textures.iris.dispose();
      textures.shadow.dispose();
    };
  }, [textures]);

  useEffect(() => {
    if (clickBurst !== lastClickBurstRef.current) {
      lastClickBurstRef.current = clickBurst;
      burstTimerRef.current = 0.65;
    }
  }, [clickBurst]);

  // Shared materials
  const materials = useMemo(() => {
    const furMain = new THREE.MeshPhysicalMaterial({
      color: '#B794F4',
      roughness: 0.78,
      metalness: 0.0,
      bumpMap: textures.fluffBump,
      bumpScale: 0.022,
      sheen: 1.0,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#F3E8FF'),
    });

    const furTip = new THREE.MeshPhysicalMaterial({
      color: '#9F7AEA',
      roughness: 0.72,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#E9D5FF'),
    });

    const sclera = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.25,
      metalness: 0.0,
    });

    const iris = new THREE.MeshPhysicalMaterial({
      map: textures.iris,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    const catchlight = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

    const brow = new THREE.MeshStandardMaterial({
      color: '#3B0764',
      roughness: 0.5,
      metalness: 0.0,
    });

    const cheek = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
    });

    const mouthInner = new THREE.MeshStandardMaterial({
      color: '#3B0764',
      roughness: 0.6,
    });

    const tongue = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      roughness: 0.45,
    });

    const spark = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#FACC15',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });

    const confettiYellow = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      roughness: 0.3,
    });
    const confettiMint = new THREE.MeshStandardMaterial({
      color: '#6EE7B7',
      roughness: 0.3,
    });
    const confettiPink = new THREE.MeshStandardMaterial({
      color: '#F472B6',
      roughness: 0.3,
    });

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });

    return {
      furMain,
      furTip,
      sclera,
      iris,
      catchlight,
      brow,
      cheek,
      mouthInner,
      tongue,
      spark,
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

  // Fluffy silhouette tuft positions around the sphere for soft organic silhouette
  const fluffPuffs = useMemo<[number, number, number, number][]>(
    () => [
      [-0.78, 0.22, -0.1, 0.28],
      [0.78, 0.22, -0.1, 0.28],
      [-0.68, -0.35, -0.15, 0.26],
      [0.68, -0.35, -0.15, 0.26],
      [0.0, 0.84, -0.05, 0.26],
      [-0.36, 0.76, -0.12, 0.24],
      [0.36, 0.76, -0.12, 0.24],
      [0.0, -0.78, -0.18, 0.26],
    ],
    []
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.08);
    if (ecoMode) {
      frameAccumulatorRef.current += delta;
      if (frameAccumulatorRef.current < 1 / 30) return;
      frameAccumulatorRef.current = 0;
    }

    const t = state.clock.getElapsedTime();
    const root = rootRef.current;
    const body = bodyGroupRef.current;
    if (!root || !body) return;

    if (burstTimerRef.current > 0) {
      burstTimerRef.current = Math.max(0, burstTimerRef.current - delta);
    }
    const burst = burstTimerRef.current;

    // Target motion parameters based on mood
    let targetY = Math.sin(t * 2.3) * 0.08;
    let targetX = 0;
    let targetRotX = 0;
    let targetRotY = pointerRef.current.x * 0.34;
    let targetRotZ = Math.sin(t * 1.4) * 0.04;
    let squashX = 1 + Math.sin(t * 2.3) * 0.025;
    let squashY = 1 - Math.sin(t * 2.3) * 0.025;

    let leftArmRotZ = 0.35 + Math.sin(t * 2.4) * 0.08;
    let rightArmRotZ = -0.35 - Math.sin(t * 2.4) * 0.08;
    let leftArmRotX = 0;
    let rightArmRotX = 0;

    let browTilt = 0.22; // natural mischievous angle
    let lidScaleY = 0.05;
    let mouthScaleX = 1.0;
    let mouthScaleY = 0.72;
    let sparksScale = 0.001;

    if (mood === 'welcome') {
      targetY = Math.abs(Math.sin(t * 4.2)) * 0.16;
      rightArmRotZ = -1.15 + Math.sin(t * 11) * 0.42;
      rightArmRotX = 0.25;
      leftArmRotZ = 0.55;
      mouthScaleY = 0.95;
      sparksScale = 0.95;
    } else if (mood === 'excited') {
      targetY = Math.abs(Math.sin(t * 6.5)) * 0.22;
      squashY = 1 + Math.sin(t * 13) * 0.08;
      squashX = 1 - Math.sin(t * 13) * 0.06;
      leftArmRotZ = 1.1 + Math.sin(t * 12) * 0.3;
      rightArmRotZ = -1.1 - Math.sin(t * 12) * 0.3;
      mouthScaleY = 1.05;
      sparksScale = 1.1;
    } else if (mood === 'nervous') {
      targetX = Math.sin(t * 36) * 0.035;
      targetY = 0.05 + Math.abs(Math.sin(t * 9)) * 0.06;
      targetRotZ = Math.sin(t * 24) * 0.08;
      leftArmRotZ = 0.9 + Math.sin(t * 20) * 0.35;
      rightArmRotZ = -0.9 - Math.sin(t * 20) * 0.35;
      browTilt = -0.22; // worried tilt
      mouthScaleX = 0.75;
      mouthScaleY = 0.65;
    } else if (mood === 'laughing') {
      targetY = Math.abs(Math.sin(t * 10)) * 0.14;
      targetRotX = -0.08 + Math.sin(t * 14) * 0.06;
      squashX = 1.08 + Math.sin(t * 18) * 0.06;
      squashY = 0.92 - Math.sin(t * 18) * 0.05;
      lidScaleY = 0.68; // happy squinted eyes
      mouthScaleX = 1.18;
      mouthScaleY = 1.18;
      leftArmRotZ = 0.75 + Math.sin(t * 16) * 0.25;
      rightArmRotZ = -0.75 - Math.sin(t * 16) * 0.25;
      sparksScale = 1.0;
    } else if (mood === 'shocked') {
      targetY = 0.2 + Math.sin(t * 5) * 0.04;
      targetRotX = -0.1;
      squashX = 0.92;
      squashY = 1.1;
      browTilt = -0.15;
      mouthScaleX = 0.68;
      mouthScaleY = 1.25;
      leftArmRotZ = 1.25;
      rightArmRotZ = -1.25;
      sparksScale = 1.25;
    } else if (mood === 'celebration') {
      targetY = Math.abs(Math.sin(t * 5.2)) * 0.28;
      targetRotY = t * 1.8;
      squashY = 1 + Math.sin(t * 10) * 0.07;
      squashX = 1 - Math.sin(t * 10) * 0.05;
      leftArmRotZ = 1.35 + Math.sin(t * 12) * 0.25;
      rightArmRotZ = -1.35 - Math.sin(t * 12) * 0.25;
      mouthScaleX = 1.2;
      mouthScaleY = 1.2;
      sparksScale = 1.2;
    } else if (mood === 'peeking') {
      targetX = 0.16;
      targetRotY = -0.35 + pointerRef.current.x * 0.2;
      targetRotZ = -0.14;
      mouthScaleY = 0.6;
      sparksScale = 0.65;
    }

    // Periodic natural blink
    blinkTimerRef.current -= delta;
    if (blinkTimerRef.current <= 0) {
      blinkTimerRef.current = 2.8 + Math.random() * 2.4;
    }
    if (blinkTimerRef.current < 0.14 && mood !== 'shocked') {
      lidScaleY = 1.0;
    }

    // Click spring bounce overlay
    if (burst > 0) {
      const wave = Math.sin((burst / 0.65) * Math.PI * 2);
      targetY += Math.abs(wave) * 0.22;
      squashY += wave * 0.14;
      squashX -= wave * 0.11;
      sparksScale = Math.max(sparksScale, 1.25);
    }

    // Lip-sync mouth bounce when speaking
    if (speaking) {
      mouthScaleY = 0.8 + Math.abs(Math.sin(t * 18)) * 0.55;
      mouthScaleX = 0.9 + Math.cos(t * 14) * 0.15;
    }

    // Smooth exponential damping
    const k = 10;
    root.position.x = THREE.MathUtils.damp(root.position.x, targetX, k, delta);
    root.position.y = THREE.MathUtils.damp(root.position.y, targetY, k, delta);
    body.rotation.x = THREE.MathUtils.damp(
      body.rotation.x,
      targetRotX - pointerRef.current.y * 0.18,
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
      leftFootRef.current.rotation.x = Math.sin(t * 4) * 0.14;
      rightFootRef.current.rotation.x = -Math.sin(t * 4) * 0.14;
    }

    if (leftEarRef.current && rightEarRef.current) {
      leftEarRef.current.rotation.z = 0.45 + Math.sin(t * 4.5) * 0.09;
      rightEarRef.current.rotation.z = -0.45 - Math.sin(t * 4.5) * 0.09;
    }

    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.scale.y = THREE.MathUtils.damp(
        leftLidRef.current.scale.y,
        lidScaleY,
        24,
        delta
      );
      rightLidRef.current.scale.y = THREE.MathUtils.damp(
        rightLidRef.current.scale.y,
        lidScaleY,
        24,
        delta
      );
    }

    if (leftBrowRef.current && rightBrowRef.current) {
      leftBrowRef.current.rotation.z = THREE.MathUtils.damp(
        leftBrowRef.current.rotation.z,
        -browTilt,
        12,
        delta
      );
      rightBrowRef.current.rotation.z = THREE.MathUtils.damp(
        rightBrowRef.current.rotation.z,
        browTilt,
        12,
        delta
      );
    }

    if (mouthGroupRef.current) {
      mouthGroupRef.current.scale.x = THREE.MathUtils.damp(
        mouthGroupRef.current.scale.x,
        mouthScaleX,
        16,
        delta
      );
      mouthGroupRef.current.scale.y = THREE.MathUtils.damp(
        mouthGroupRef.current.scale.y,
        mouthScaleY,
        16,
        delta
      );
    }

    if (sparksRef.current) {
      const s = THREE.MathUtils.damp(sparksRef.current.scale.x, sparksScale, 14, delta);
      sparksRef.current.scale.setScalar(s);
      sparksRef.current.rotation.z = Math.sin(t * 7) * 0.12;
    }

    if (confettiRef.current) {
      const showConfetti = mood === 'celebration' ? 1 : 0.001;
      const cs = THREE.MathUtils.damp(confettiRef.current.scale.x, showConfetti, 10, delta);
      confettiRef.current.scale.setScalar(cs);
      confettiRef.current.rotation.y = t * 1.4;
    }

    if (shadowRef.current) {
      const heightFactor = Math.max(0.62, 1.0 - root.position.y * 0.65);
      _vec3.set(heightFactor * 1.08, heightFactor * 0.78, 1);
      shadowRef.current.scale.copy(_vec3);
      materials.shadowMat.opacity = heightFactor * 0.48;
    }
  });

  return (
    <group>
      {/* Ground Contact Shadow */}
      <mesh
        ref={shadowRef}
        position={[0, -1.18, 0]}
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
          {/* 1. Primary Plush Blob Body */}
          <mesh material={materials.furMain} scale={[1.05, 0.98, 0.96]}>
            <sphereGeometry args={[0.92, 36, 36]} />
          </mesh>

          {/* 2. Soft Fluff Silhouette Puffs */}
          {fluffPuffs.map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]} material={materials.furMain}>
              <sphereGeometry args={[r, 16, 16]} />
            </mesh>
          ))}

          {/* 3. Crown Swoopy Hair Tuft (3 sculpted curls) */}
          <group position={[0, 0.96, 0.06]}>
            <mesh position={[-0.08, 0.14, 0]} rotation={[0.15, 0, 0.35]} material={materials.furMain}>
              <coneGeometry args={[0.16, 0.42, 14]} />
            </mesh>
            <mesh position={[0.07, 0.18, 0.04]} rotation={[0.1, 0, -0.25]} material={materials.furMain}>
              <coneGeometry args={[0.14, 0.46, 14]} />
            </mesh>
            <mesh position={[0.16, 0.08, -0.02]} rotation={[0, 0, -0.58]} material={materials.furTip}>
              <coneGeometry args={[0.11, 0.3, 12]} />
            </mesh>
          </group>

          {/* 4. Floppy Ear Nubbins */}
          <mesh
            ref={leftEarRef}
            position={[-0.68, 0.78, -0.04]}
            rotation={[0, 0, 0.45]}
            material={materials.furTip}
          >
            <capsuleGeometry args={[0.11, 0.22, 8, 14]} />
          </mesh>
          <mesh
            ref={rightEarRef}
            position={[0.68, 0.78, -0.04]}
            rotation={[0, 0, -0.45]}
            material={materials.furTip}
          >
            <capsuleGeometry args={[0.11, 0.22, 8, 14]} />
          </mesh>

          {/* 5. Large Glossy Violet Eyes */}
          {[-0.31, 0.31].map((eyeX, idx) => (
            <group key={idx} position={[eyeX, 0.12, 0.78]} rotation={[0, idx === 0 ? -0.18 : 0.18, 0]}>
              {/* Sclera */}
              <mesh material={materials.sclera} scale={[1, 1.08, 0.55]}>
                <sphereGeometry args={[0.25, 24, 24]} />
              </mesh>
              {/* Glossy Iris */}
              <mesh position={[idx === 0 ? 0.025 : -0.025, 0, 0.115]} material={materials.iris}>
                <sphereGeometry args={[0.165, 22, 22]} />
              </mesh>
              {/* Bright Specular Catchlights */}
              <mesh position={[idx === 0 ? -0.03 : -0.07, 0.075, 0.27]} material={materials.catchlight}>
                <sphereGeometry args={[0.042, 10, 10]} />
              </mesh>
              <mesh position={[idx === 0 ? 0.07 : 0.03, -0.055, 0.265]} material={materials.catchlight}>
                <sphereGeometry args={[0.022, 8, 8]} />
              </mesh>
              {/* Animated Eyelid */}
              <mesh
                ref={idx === 0 ? leftLidRef : rightLidRef}
                position={[0, 0.22, 0.04]}
                scale={[1.04, 0.05, 0.62]}
                material={materials.furTip}
              >
                <sphereGeometry args={[0.25, 16, 16]} />
              </mesh>
            </group>
          ))}

          {/* 6. Mischievous Eyebrows */}
          <mesh
            ref={leftBrowRef}
            position={[-0.32, 0.41, 0.86]}
            rotation={[0, -0.15, -0.22]}
            material={materials.brow}
          >
            <capsuleGeometry args={[0.032, 0.22, 6, 10]} />
          </mesh>
          <mesh
            ref={rightBrowRef}
            position={[0.32, 0.41, 0.86]}
            rotation={[0, 0.15, 0.22]}
            material={materials.brow}
          >
            <capsuleGeometry args={[0.032, 0.22, 6, 10]} />
          </mesh>

          {/* 7. Rosy Pink Cheeks */}
          <mesh position={[-0.56, -0.12, 0.72]} rotation={[0, -0.45, 0]} material={materials.cheek} scale={[1.25, 0.75, 0.4]}>
            <sphereGeometry args={[0.14, 14, 14]} />
          </mesh>
          <mesh position={[0.56, -0.12, 0.72]} rotation={[0, 0.45, 0]} material={materials.cheek} scale={[1.25, 0.75, 0.4]}>
            <sphereGeometry args={[0.14, 14, 14]} />
          </mesh>

          {/* 8. Expressive Mouth & Tongue */}
          <group ref={mouthGroupRef} position={[0, -0.18, 0.86]}>
            <mesh material={materials.mouthInner} scale={[1.15, 1.0, 0.45]}>
              <sphereGeometry args={[0.14, 18, 18]} />
            </mesh>
            <mesh position={[0, -0.05, 0.04]} material={materials.tongue} scale={[0.9, 0.65, 0.45]}>
              <sphereGeometry args={[0.095, 14, 14]} />
            </mesh>
          </group>

          {/* 9. Tiny Stubby Arms */}
          <group ref={leftArmRef} position={[-0.92, -0.12, 0.18]} rotation={[0, 0, 0.35]}>
            <mesh position={[-0.12, -0.05, 0]} rotation={[0, 0, Math.PI / 2.4]} material={materials.furTip}>
              <capsuleGeometry args={[0.12, 0.22, 8, 14]} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.92, -0.12, 0.18]} rotation={[0, 0, -0.35]}>
            <mesh position={[0.12, -0.05, 0]} rotation={[0, 0, -Math.PI / 2.4]} material={materials.furTip}>
              <capsuleGeometry args={[0.12, 0.22, 8, 14]} />
            </mesh>
          </group>

          {/* 10. Tiny Plump Feet */}
          <mesh
            ref={leftFootRef}
            position={[-0.34, -0.9, 0.16]}
            rotation={[Math.PI / 2.5, 0, 0.15]}
            material={materials.furTip}
          >
            <capsuleGeometry args={[0.13, 0.16, 8, 14]} />
          </mesh>
          <mesh
            ref={rightFootRef}
            position={[0.34, -0.9, 0.16]}
            rotation={[Math.PI / 2.5, 0, -0.15]}
            material={materials.furTip}
          >
            <capsuleGeometry args={[0.13, 0.16, 8, 14]} />
          </mesh>

          {/* 11. Mischief Sparks */}
          <group ref={sparksRef} position={[0.95, 0.88, 0.15]} scale={0.001}>
            <mesh position={[0, 0.12, 0]} rotation={[0, 0, -0.35]} material={materials.spark}>
              <capsuleGeometry args={[0.04, 0.16, 6, 8]} />
            </mesh>
            <mesh position={[0.18, -0.02, 0]} rotation={[0, 0, -0.85]} material={materials.spark}>
              <capsuleGeometry args={[0.035, 0.14, 6, 8]} />
            </mesh>
          </group>

          {/* 12. Celebration Orbiting Confetti Spheres */}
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
                  <octahedronGeometry args={[0.09, 0]} />
                </mesh>
              );
            })}
          </group>
        </group>
      </group>
    </group>
  );
};
