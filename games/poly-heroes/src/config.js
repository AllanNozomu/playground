// Global tuning constants.

// The map is generated from a seed (see mapgen.js).
export const MAP_W = 96;
export const MAP_H = 96;

export const SKY_COLOR = 0x9fd3f0;

export const PLAYER_SPEED = 3.2; // walking, tiles per second
export const PLAYER_RUN_SPEED = 5.2; // running (on by default, toggle with R)

export const CAMERA = {
  fov: 45,
  startYaw: Math.PI / 4,
  startPitch: 0.95, // elevation angle in radians (0 = horizon, PI/2 = straight down)
  minPitch: 0.5,
  maxPitch: 1.45,
  startDist: 16,
  minDist: 6,
  maxDist: 30,
  zoomStep: 1.15,
  dragSpeed: 0.006, // radians per pixel
  keySpeed: 2.0, // radians per second
  focusHeight: 0.8, // look at the player's chest, not feet
};
