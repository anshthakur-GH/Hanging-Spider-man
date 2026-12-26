// Limb directions in the hero's own frame (y toward the head, z out of the chest, +x their left).
// Dusk Weaver hangs like an aerial-silk acrobat: strand round one ankle, other leg folded.
const silkLegs = {
  legR: [-0.05, -1, 0.04], shinR: [0.02, -1, -0.04], footR: [0, -0.95, 0.3],
  legL: [0.72, -0.62, 0.42], shinL: [-0.86, -0.42, -0.2], footL: [-0.55, -0.7, 0.3]
};
// Both knees tucked over the side edge of the screen, shins out of sight behind it
const sideLegs = { legL: [0.1, -1, -0.2], shinL: [0.04, -0.12, -1], footL: [0, 0.5, -0.85], legR: [-0.1, -1, -0.14], shinR: [-0.04, -0.12, -1], footR: [0, 0.5, -0.85] };
const flat = { footL: [0.1, -0.45, 0.9], footR: [-0.1, -0.45, 0.9] };
const standLegs = { legL: [0.13, -1, 0.05], shinL: [0.04, -1, -0.06], legR: [-0.13, -1, 0.02], shinR: [-0.04, -1, -0.04], ...flat };
export const POSES = {
  // Asleep on their back in the hammock, one arm behind the head
  sleep: { legL: [0.12, -0.8, 0.62], shinL: [0.02, -0.98, -0.12], footL: [0.05, -0.8, 0.55], legR: [-0.1, -0.95, 0.3], shinR: [0.02, -0.96, 0.26], footR: [-0.05, -0.75, 0.6],
    armL: [0.45, -0.8, 0.42], foreL: [-0.75, -0.3, 0.55], handL: [-0.9, -0.2, 0.2], armR: [-0.72, 0.62, 0.05], foreR: [0.72, 0.62, -0.3], handR: [0.9, 0.2, -0.3], torso: [0.5, 0, 0], head: [0.25, 0.1, 0.08] },
  stand: { ...standLegs, armL: [0.34, -0.94, 0], foreL: [0.05, -0.95, 0.3], handL: [0, -1, 0.2], armR: [-0.34, -0.94, 0], foreR: [-0.05, -0.95, 0.3], handR: [0, -1, 0.2], torso: [0, 0, 0], head: [0, 0, 0] },
  walk: { ...standLegs, armL: [0.24, -0.97, 0], foreL: [0.02, -0.85, 0.5], handL: [0, -0.8, 0.5], armR: [-0.24, -0.97, 0], foreR: [-0.02, -0.85, 0.5], handR: [0, -0.8, 0.5], torso: [0.08, 0, 0], head: [-0.04, 0, 0] },
  // Right arm up, ready to shoot a line at the top of the screen
  aim: { ...standLegs, armR: [-0.12, 1, 0.12], foreR: [0.08, 1, 0.05], handR: [0, 1, 0], armL: [0.5, -0.82, -0.15], foreL: [0.3, -0.85, 0.35], handL: [0.1, -1, 0.2], torso: [-0.1, 0, 0], head: [-0.35, 0, 0] },
  // Heavy landing: one knee and one hand down
  land: { legL: [0.28, -0.12, 0.95], shinL: [0.06, -1, -0.08], footL: [0.1, -0.45, 0.9], legR: [-0.28, -0.95, 0.02], shinR: [-0.08, -0.12, -1], footR: [0, -0.75, -0.6],
    armR: [-0.2, -0.95, 0.3], foreR: [0.04, -1, 0.12], handR: [0, -1, 0.2], armL: [0.75, 0.1, -0.65], foreL: [0.45, 0.35, -0.8], handL: [0.4, 0.3, -0.8], torso: [1.05, 0, 0], head: [-0.6, 0, 0] },
  // Falling with nothing to hold
  flail: { armL: [0.75, 0.65, 0.1], foreL: [0.4, 0.9, 0.2], handL: [0.2, 1, 0], armR: [-0.75, 0.65, 0.1], foreR: [-0.4, 0.9, 0.2], handR: [-0.2, 1, 0],
    legL: [0.3, -0.7, 0.6], shinL: [0.1, -0.85, -0.5], footL: [0, -0.8, 0.5], legR: [-0.3, -0.9, 0.15], shinR: [-0.1, -0.75, -0.65], footR: [0, -0.8, 0.3], torso: [-0.1, 0, 0], head: [-0.1, 0, 0] },
  // Riding the strand upward, body long and straight
  rise: { armR: [-0.14, 0.98, 0.08], foreR: [0.1, 0.99, 0.05], handR: [0, 1, 0], armL: [0.28, -0.95, 0.1], foreL: [0.05, -0.98, 0.15], handL: [0, -1, 0.1],
    legL: [0.12, -0.8, 0.6], shinL: [0.03, -0.8, -0.6], footL: [0, -1, 0.1], legR: [-0.06, -1, 0], shinR: [0, -1, -0.08], footR: [0, -1, 0.15], torso: [-0.06, 0, 0], head: [-0.25, 0, 0] },
  side: { ...sideLegs, armL: [0.42, 0.85, 0.3], foreL: [0.05, 0.92, 0.4], handL: [0, 1, 0.2], armR: [-0.42, 0.88, 0.1], foreR: [-0.08, 0.95, 0.3], handR: [0, 1, 0.2], torso: [-0.12, 0, 0], head: [-0.12, 0, 0] },
  sideFolded: { ...sideLegs, armL: [0.5, -0.75, 0.42], foreL: [-0.88, 0.18, 0.42], handL: [-0.9, 0.3, 0.1], armR: [-0.5, -0.72, 0.42], foreR: [0.86, 0.02, 0.52], handR: [0.9, 0.25, 0.15], torso: [0.08, 0, 0], head: [0.1, 0, 0] },
  // Hooked over the top of the monitor by both knees
  knees: { legL: [0.12, -1, 0.12], shinL: [0.05, -0.55, -0.85], footL: [0, -0.6, -0.8], legR: [-0.12, -1, 0.12], shinR: [-0.05, -0.55, -0.85], footR: [0, -0.6, -0.8],
    armL: [0.6, 0.78, 0.15], foreL: [0.1, 0.95, 0.3], handL: [0, 1, 0.2], armR: [-0.6, 0.78, 0.15], foreR: [-0.1, 0.95, 0.3], handR: [0, 1, 0.2], torso: [-0.06, 0, 0], head: [-0.05, 0, 0] },
  // Sitting on a window with the legs dangling
  sit: { legL: [0.2, -0.15, 1], shinL: [0.06, -1, 0.1], footL: [0.05, -0.5, 0.85], legR: [-0.2, -0.1, 1], shinR: [-0.04, -1, 0.15], footR: [-0.05, -0.5, 0.85],
    armL: [0.5, -0.86, -0.25], foreL: [0.05, -0.98, 0.1], handL: [0.3, -0.7, 0.5], armR: [-0.45, -0.75, 0.35], foreR: [0.35, -0.5, 0.8], handR: [0.3, -0.5, 0.8], torso: [0.12, 0, 0.03], head: [0.05, 0, 0.05] },
  // Ladder-style climbing stance against the side of the screen
  climb: { armL: [0.45, 0.55, 0.7], foreL: [-0.05, 0.6, 0.8], handL: [0, 0.9, 0.45], armR: [-0.45, 0.1, 0.85], foreR: [0.05, 0.6, 0.8], handR: [0, 0.9, 0.45],
    legL: [0.45, -0.15, 0.8], shinL: [0.05, -0.95, 0.12], footL: [0.1, -0.2, 1], legR: [-0.4, -0.55, 0.62], shinR: [-0.05, -0.85, 0.36], footR: [-0.1, -0.2, 1], torso: [0.05, 0, 0], head: [-0.1, 0, 0] },
  folded: { ...silkLegs, armL: [0.5, -0.75, 0.42], foreL: [-0.88, 0.18, 0.42], handL: [-0.9, 0.3, 0.1],
    armR: [-0.5, -0.72, 0.42], foreR: [0.86, 0.02, 0.52], handR: [0.9, 0.25, 0.15], torso: [0.03, 0, 0], head: [0.05, 0, 0] },
  relaxed: { ...silkLegs, armL: [0.62, 0.76, 0.12], foreL: [0.22, 0.95, 0.25], handL: [0.05, 1, 0.2],
    armR: [-0.55, 0.8, 0.2], foreR: [-0.25, 0.92, 0.3], handR: [0, 1, 0.25], torso: [-0.05, 0, 0.02], head: [0, 0, 0] },
  stretch: { ...silkLegs, legL: [0.35, -0.93, 0.1], shinL: [0.25, -0.95, -0.15], footL: [0.1, -1, 0.2],
    armL: [0.3, 0.95, -0.05], foreL: [0.08, 1, 0], handL: [0, 1, 0], armR: [-0.3, 0.95, -0.05], foreR: [-0.08, 1, 0], handR: [0, 1, 0],
    torso: [-0.16, 0, 0], head: [-0.2, 0, 0] },
  look: { ...silkLegs, armL: [0.72, -0.55, 0.3], foreL: [0.15, -0.9, 0.35], handL: [0, -1, 0.2],
    armR: [-0.6, 0.6, 0.5], foreR: [0.45, 0.6, 0.65], handR: [0.8, 0.4, 0.3], torso: [0.05, 0.25, 0.05], head: [0.1, 0.45, 0.1] },
  wave: { ...silkLegs, armL: [0.85, 0.3, 0.3], foreL: [0.35, 0.9, 0.2], handL: [0.2, 1, 0.1],
    armR: [-0.5, -0.72, 0.42], foreR: [0.86, 0.02, 0.52], handR: [0.9, 0.25, 0.15], torso: [0, 0.1, 0.06], head: [0, 0.1, 0.12] },
  swing: { armR: [-0.2, 0.96, 0.12], foreR: [0.16, 0.98, 0.1], handR: [0, 1, 0], armL: [0.72, -0.25, -0.5], foreL: [0.6, -0.6, -0.3], handL: [0.5, -0.8, -0.1],
    legL: [0.22, -0.5, 0.82], shinL: [0.05, -0.72, -0.68], footL: [0, -0.9, 0.2], legR: [-0.12, -0.92, -0.32], shinR: [0, -0.62, -0.78], footR: [0, -0.75, -0.6],
    torso: [-0.08, 0.15, 0.04], head: [-0.05, 0.2, 0] },
  fly: { armR: [-0.82, 0.5, 0.2], foreR: [-0.5, 0.82, 0.25], handR: [-0.3, 0.9, 0.2], armL: [0.9, 0.2, -0.25], foreL: [0.8, 0.45, 0.1], handL: [0.8, 0.4, 0.2],
    legL: [0.32, -0.42, 0.85], shinL: [0.1, -0.78, -0.6], footL: [0, -0.9, 0.3], legR: [-0.28, -0.75, 0.58], shinR: [-0.08, -0.55, -0.82], footR: [0, -0.8, -0.4],
    torso: [0.12, 0, 0], head: [-0.15, 0, 0] }
};

// Arm gestures layered over any pose. move(t) returns small offsets per limb.
const S = Math.sin;
export const GESTURES = {
  // Being petted: a happy full-body wiggle
  wiggle: { torso: [0, 0, 0], head: [-0.1, 0, 0], armL: [0.6, -0.7, 0.35], foreL: [0.35, 0.8, 0.45], handL: [0, 1, 0.2], armR: [-0.6, -0.7, 0.35], foreR: [-0.35, 0.8, 0.45], handR: [0, 1, 0.2],
    move: t => ({ torso: [0, S(t * 11) * 0.3, S(t * 11) * 0.16], head: [0, -S(t * 11) * 0.25, S(t * 5.5) * 0.25], foreL: [S(t * 11) * 0.3, 0, 0], foreR: [S(t * 11) * 0.3, 0, 0] }) },
  // Poked once too often: arms folded, chin up
  sulk: { armL: [0.5, -0.75, 0.42], foreL: [-0.88, 0.18, 0.42], handL: [-0.9, 0.3, 0.1], armR: [-0.5, -0.72, 0.42], foreR: [0.86, 0.02, 0.52], handR: [0.9, 0.25, 0.15], torso: [-0.05, 0, 0], head: [-0.22, 0, 0],
    move: t => ({ head: [0, t < 1.2 ? S(t * 10) * 0.35 : 0, 0] }) },
  yawn: { armL: [0.5, 0.85, 0.1], foreL: [0.12, 1, 0], handL: [0, 1, 0], armR: [-0.5, 0.85, 0.1], foreR: [-0.12, 1, 0], handR: [0, 1, 0], torso: [-0.12, 0, 0], head: [-0.3, 0, 0],
    move: t => ({ armL: [S(t * 2) * 0.15, 0, 0], armR: [-S(t * 2) * 0.15, 0, 0] }) },
  wave: { armL: [0.85, 0.35, 0.3], foreL: [0.35, 0.9, 0.2], handL: [0.2, 1, 0.1], move: t => ({ foreL: [S(t * 8) * 0.5, 0, 0] }) },
  salute: { armR: [-0.85, 0.12, 0.45], foreR: [0.6, 0.72, 0.25], handR: [0.8, 0.5, 0], move: t => ({ foreR: [t > 1.3 ? -0.7 : 0, 0, t > 1.3 ? 0.5 : 0] }) },
  point: { armL: [0.35, 0, 1], foreL: [0.12, 0.05, 1], handL: [0, 0, 1], move: t => ({ foreL: [S(t * 6) * 0.12, S(t * 6) * 0.25, 0] }) },
  shrug: { armL: [0.65, -0.7, 0.2], foreL: [0.8, 0.35, 0.5], handL: [1, 0.1, 0.3], armR: [-0.65, -0.7, 0.2], foreR: [-0.8, 0.35, 0.5], handR: [-1, 0.1, 0.3],
    move: t => ({ armL: [0, S(t * 5) * 0.16, 0], armR: [0, S(t * 5) * 0.16, 0] }) },
  beckon: { armL: [0.45, -0.25, 0.85], foreL: [0.05, 0.55, 0.8], handL: [0, 0.8, 0.4], move: t => ({ foreL: [0, S(t * 7) * 0.5, 0], handL: [0, S(t * 7 - 0.6) * 0.7, 0] }) },
  cheer: { armL: [0.55, 0.8, 0.1], foreL: [0.05, 1, 0.1], handL: [0, 1, 0], armR: [-0.55, 0.8, 0.1], foreR: [-0.05, 1, 0.1], handR: [0, 1, 0],
    move: t => ({ armL: [0, S(t * 9) * 0.35, 0], armR: [0, S(t * 9 + 1.5) * 0.35, 0] }) },
  think: { armL: [0.45, -0.8, 0.4], foreL: [-0.9, 0.12, 0.42], handL: [-1, 0.1, 0.1], armR: [-0.35, -0.75, 0.55], foreR: [0.42, 0.8, 0.45], handR: [0.4, 0.9, 0.1],
    move: t => ({ handR: [S(t * 5) * 0.3, 0, 0] }) }
};
