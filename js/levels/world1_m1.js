window.ECHO = window.ECHO || {};
window.ECHO.Levels = window.ECHO.Levels || {};

window.ECHO.Levels.world1Mission1 = {
  id: 'world1_mission1',
  sectionNumber: 1,
  title: 'WORLD 1-1 : THE AWAKENING',
  sectionName: 'SECTION 01 : THE SILENT ARRIVAL',

  openingEndX: 1940,
  worldWidth: 1940,
  worldHeight: 460,

  spawn: { x: 220, y: 310 },

  platforms: [
    { x: -40, y: -200, w: 40, h: 900, hidden: true },
    { x: 1940, y: -200, w: 40, h: 900, hidden: true },

    { x: 0, y: 360, w: 960, h: 34, style: 'bridge' },
    { x: 960, y: 368, w: 72, h: 28, style: 'bridge' },
    { x: 1140, y: 372, w: 320, h: 140, style: 'stone' },
    { x: 1460, y: 356, w: 480, h: 160, style: 'stone' }
  ],

  grassZones: [
    { x: 1175, y: 372, w: 265, step: 56, scale: 0.95 },
    { x: 1495, y: 356, w: 380, step: 54, scale: 1.0 }
  ],

  bridgeArches: [
    { x: 110, y: 388, w: 220, h: 108 },
    { x: 420, y: 388, w: 220, h: 108 },
    { x: 730, y: 388, w: 220, h: 108 }
  ],

  brokenBell: {
    x: 690,
    y: 86,
    chainLen: 92,
    size: 74,
    swayAmp: 0.085,
    impulse: 0,
    vel: 0,
    hitCooldown: 0
  },

  lanterns: [
    { x: 148, y: 360, height: 108, phase: 0.4 },
    { x: 515, y: 360, height: 112, phase: 1.8 },
    { x: 895, y: 360, height: 104, phase: 3.1 },
    { x: 1315, y: 372, height: 110, phase: 4.5 }
  ],

  ruinedArchway: {
    x: 1710,
    y: 356,
    w: 175,
    h: 225
  },

  trees: [
    { x: 1230, y: 372, scale: 0.92, flip: false },
    { x: 1560, y: 356, scale: 1.05, flip: true }
  ],

  crystals: [
    { x: 395, y: 360, size: 0.72 },
    { x: 925, y: 360, size: 0.80 },
    { x: 1255, y: 372, size: 0.85 },
    { x: 1555, y: 356, size: 0.90 },
    { x: 1785, y: 356, size: 1.05 }
  ],

  // Passing through the Ruined Archway launches the Section 02 Loading Screen!
  sectionExit: { x: 1810, y: 356, w: 72, h: 150, triggered: false }
};