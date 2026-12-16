import React from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { MochiMood } from '../../lib/mochiDialogue.ts';
import { MochiModel, StudioEnvironment } from './MochiModel.tsx';

interface MochiStageProps {
  mood: MochiMood;
  speaking: boolean;
  clickBurst: number;
  ecoMode: boolean;
  isSoftwareGl: boolean;
  effectiveDpr: [number, number];
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onMascotClick: () => void;
  onWebglFailed: (failed: boolean) => void;
}

const MochiStage: React.FC<MochiStageProps> = ({
  mood,
  speaking,
  clickBurst,
  ecoMode,
  isSoftwareGl,
  effectiveDpr,
  pointerRef,
  onMascotClick,
  onWebglFailed,
}) => {
  return (
    <Canvas
      dpr={effectiveDpr}
      camera={{ position: [0, 0.08, 4.1], fov: 38 }}
      style={{ background: 'transparent' }}
      gl={{
        alpha: true,
        antialias: !isSoftwareGl && !ecoMode,
        powerPreference: ecoMode ? 'low-power' : 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.domElement.addEventListener('webglcontextlost', (ev) => {
          ev.preventDefault();
          onWebglFailed(true);
        });
        gl.domElement.addEventListener('webglcontextrestored', () => {
          onWebglFailed(false);
        });
      }}
    >
      <StudioEnvironment ecoMode={ecoMode || isSoftwareGl} />
      <MochiModel
        mood={mood}
        speaking={speaking}
        clickBurst={clickBurst}
        ecoMode={ecoMode || isSoftwareGl}
        pointerRef={pointerRef}
        onMascotClick={onMascotClick}
      />
    </Canvas>
  );
};

export default MochiStage;
