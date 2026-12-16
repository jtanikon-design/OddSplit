export type FacialExpression =
  | 'happy'
  | 'excited'
  | 'curious'
  | 'laughing'
  | 'shocked'
  | 'sad'
  | 'proud'
  | 'sleepy';

export interface FacialPose {
  // Eyes & eyelids
  lidRotX: number;       // -1.28 = wide open, 0.15 = half-closed sleepy, 1.5 = closed
  happyEyeScale: number; // 0.001..1.0 for ^ ^ closed laughing arcs
  irisScale: number;     // 0.78..1.10 pupil/iris expressiveness
  eyeScaleY: number;     // vertical eye roundness/bounce
  sparkleBoost: number;  // 0.8..1.35 sparkle highlight pop
  // Eyebrows (soft curved beans)
  browLiftLeft: number;
  browLiftRight: number;
  browTiltLeft: number;  // positive = inner corner lifts (sweet/soft)
  browTiltRight: number; // negative = inner corner lifts (sweet/soft)
  // Mouth mode cross-fade scales
  smileScaleX: number;
  smileScaleY: number;
  oMouthScale: number;   // tiny O for shocked / sleepy yawn
  poutScale: number;     // small soft pout arc for sad
  // Head tilt & blush
  headTiltZ: number;
  headNodX: number;
  blushOpacity: number;
}

export const EXPRESSION_PRESETS: Record<FacialExpression, FacialPose> = {
  happy: {
    lidRotX: -1.28,
    happyEyeScale: 0.001,
    irisScale: 1.0,
    eyeScaleY: 1.0,
    sparkleBoost: 1.0,
    browLiftLeft: 0,
    browLiftRight: 0,
    browTiltLeft: 0.14,
    browTiltRight: -0.14,
    smileScaleX: 1.0,
    smileScaleY: 0.96,
    oMouthScale: 0.001,
    poutScale: 0.001,
    headTiltZ: 0,
    headNodX: 0,
    blushOpacity: 0.88,
  },
  excited: {
    lidRotX: -1.36,
    happyEyeScale: 0.001,
    irisScale: 1.08,
    eyeScaleY: 1.06,
    sparkleBoost: 1.25,
    browLiftLeft: 0.045,
    browLiftRight: 0.045,
    browTiltLeft: 0.18,
    browTiltRight: -0.18,
    smileScaleX: 1.12,
    smileScaleY: 1.15,
    oMouthScale: 0.001,
    poutScale: 0.001,
    headTiltZ: 0.03,
    headNodX: -0.04,
    blushOpacity: 0.95,
  },
  curious: {
    lidRotX: -1.26,
    happyEyeScale: 0.001,
    irisScale: 1.04,
    eyeScaleY: 1.02,
    sparkleBoost: 1.1,
    browLiftLeft: 0.055,
    browLiftRight: -0.01,
    browTiltLeft: 0.16,
    browTiltRight: -0.04,
    smileScaleX: 0.72,
    smileScaleY: 0.65,
    oMouthScale: 0.001,
    poutScale: 0.001,
    headTiltZ: 0.18,
    headNodX: 0.04,
    blushOpacity: 0.82,
  },
  laughing: {
    lidRotX: 1.5,
    happyEyeScale: 1.0,
    irisScale: 1.0,
    eyeScaleY: 1.0,
    sparkleBoost: 1.15,
    browLiftLeft: 0.04,
    browLiftRight: 0.04,
    browTiltLeft: 0.18,
    browTiltRight: -0.18,
    smileScaleX: 1.18,
    smileScaleY: 1.18,
    oMouthScale: 0.001,
    poutScale: 0.001,
    headTiltZ: -0.05,
    headNodX: -0.08,
    blushOpacity: 0.98,
  },
  shocked: {
    lidRotX: -1.42,
    happyEyeScale: 0.001,
    irisScale: 0.82,
    eyeScaleY: 1.1,
    sparkleBoost: 1.3,
    browLiftLeft: 0.08,
    browLiftRight: 0.08,
    browTiltLeft: 0.22,
    browTiltRight: -0.22,
    smileScaleX: 0.001,
    smileScaleY: 0.001,
    oMouthScale: 0.95,
    poutScale: 0.001,
    headTiltZ: 0,
    headNodX: -0.08,
    blushOpacity: 0.75,
  },
  sad: {
    lidRotX: -0.82,
    happyEyeScale: 0.001,
    irisScale: 1.06,
    eyeScaleY: 0.96,
    sparkleBoost: 1.35, // big watery puppy eyes!
    browLiftLeft: 0.02,
    browLiftRight: 0.02,
    browTiltLeft: 0.32,
    browTiltRight: -0.32,
    smileScaleX: 0.001,
    smileScaleY: 0.001,
    oMouthScale: 0.001,
    poutScale: 1.0,
    headTiltZ: 0.06,
    headNodX: 0.1,
    blushOpacity: 0.9,
  },
  proud: {
    lidRotX: -1.16,
    happyEyeScale: 0.001,
    irisScale: 1.04,
    eyeScaleY: 0.98,
    sparkleBoost: 1.2,
    browLiftLeft: 0.045,
    browLiftRight: 0.045,
    browTiltLeft: 0.12,
    browTiltRight: -0.12,
    smileScaleX: 1.1,
    smileScaleY: 1.02,
    oMouthScale: 0.001,
    poutScale: 0.001,
    headTiltZ: -0.06,
    headNodX: -0.06,
    blushOpacity: 0.92,
  },
  sleepy: {
    lidRotX: 0.18, // cozy half-closed dreamy eyelids
    happyEyeScale: 0.001,
    irisScale: 0.95,
    eyeScaleY: 0.94,
    sparkleBoost: 0.7,
    browLiftLeft: -0.025,
    browLiftRight: -0.025,
    browTiltLeft: 0.18,
    browTiltRight: -0.18,
    smileScaleX: 0.001,
    smileScaleY: 0.001,
    oMouthScale: 0.72, // tiny sleepy yawn
    poutScale: 0.001,
    headTiltZ: 0.12,
    headNodX: 0.08,
    blushOpacity: 0.92,
  },
};
