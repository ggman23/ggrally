// Ambiance de chaque lieu : lumière, sols, barrières, décor.
export const THEMES = {
  port: { // fin de journée orangée
    sun: ['#ffc58a', 3.3, [-0.62, 0.62, -0.42]], hemi: ['#9db7d6', '#5a4636', 0.75], bg: '#5d5a58', expo: 1.05,
    env: { top: '#6d86ab', mid: '#ffc894', low: '#54443a', sun: '#ffd9a0', sunI: 14, sunDir: [-0.62, 0.55, -0.42] },
    ground: ['concrete', 'gravel', 'gravel'], asph: '#8f8d8e', water: ['south', '#1d3a42'], wall: 'jersey', wall2: 'rail', kerb: ['#d9531e', '#ece6d8'],
    lamps: 0.35, night: 0.25, grade: [1.03, 1, 0.95], weather: 'dust', dustCol: '#a8937a',
  },
  quarry: {
    sun: ['#fff1d6', 3.9, [0.5, 0.78, -0.36]], hemi: ['#bcd6ef', '#8f8468', 0.85], bg: '#b9b19c', expo: 0.86,
    env: { top: '#5f92c9', mid: '#dfe9ee', low: '#a89f88', sun: '#fff4dc', sunI: 16, sunDir: [0.5, 0.75, -0.36] },
    ground: ['chalk', 'gravel', 'chalk'], asph: '#9a968e', water: ['pocket', '#1f8f97'], wall: 'jersey', wall2: 'rockwall', kerb: ['#2f6f8f', '#ece6d8'],
    hills: 'bench', hillH: 9, rock: '#d8cfba', lamps: 0, night: 0, grade: [1.02, 1, 0.97], weather: 'dust', dustCol: '#e3dac4',
  },
  forest: {
    sun: ['#ffd9a3', 3.6, [-0.5, 0.66, 0.4]], hemi: ['#a8c0cf', '#5d4a2c', 0.72], bg: '#4c3b22', expo: 1.0,
    env: { top: '#7fa3c2', mid: '#ffe2b4', low: '#4c3b24', sun: '#ffe3b0', sunI: 13, sunDir: [-0.5, 0.6, 0.4] },
    ground: ['leaves', 'grass', 'dirt'], asph: '#87837f', water: ['pocket', '#26423c'], wall: 'log', wall2: 'rail', kerb: ['#b8391f', '#e9dcc0'],
    hills: 'soft', hillH: 7, rock: '#7d766a', leaf: [['#d9731a', '#b5481a', '#f0a02c'], ['#c9a022', '#e8bd3a', '#9c7a1c'], ['#8a9a30', '#6c7d28', '#b0aa3c']], lamps: 0, night: 0, grade: [1.04, 1, 0.94], weather: 'leaves', dustCol: '#8a6b48',
  },
  neon: {
    sun: ['#7f95d6', 0.75, [0.4, 0.8, 0.3]], hemi: ['#5a6cc0', '#3a2850', 1.0], bg: '#0d1022', expo: 1.18,
    env: { top: '#1c2350', mid: '#4a2f6b', low: '#141020', sun: '#8fa4ff', sunI: 3, sunDir: [0.4, 0.8, 0.3], strips: [{ size: [16, 1.2, 1.2], pos: [-8, 24, -10], color: '#ff2f8e', i: 7 }, { size: [1.2, 1.2, 18], pos: [14, 22, 4], color: '#19d8ff', i: 7 }, { size: [10, 1, 1], pos: [6, 26, 13], color: '#ffb02e', i: 6 }, { size: [1, 1, 9], pos: [-18, 20, 8], color: '#8b5cff', i: 7 }] },
    ground: ['concrete', 'sand', 'concrete'], asph: '#62636e', wet: 0.85, water: ['south', '#10254a'], beach: true, wall: 'jersey', wall2: 'rail', kerb: ['#e8327c', '#e9ecff'],
    lamps: 1, lampCol: '#ffd9a0', night: 1, grade: [0.98, 0.97, 1.06], weather: 'rain', dustCol: '#8b93b8', leaf: [['#2f6b45', '#3d8a55', '#255238']],
  },
  desert: {
    sun: ['#fff0cf', 4.2, [0.46, 0.8, 0.34]], hemi: ['#a9cdee', '#a8875c', 0.8], bg: '#cdb389', expo: 0.84,
    env: { top: '#4a86c5', mid: '#f3e2c0', low: '#a98a5e', sun: '#fff4dc', sunI: 18, sunDir: [0.46, 0.78, 0.34] },
    ground: ['salt', 'sand', 'sand'], asph: '#9b9084', wall: 'jersey', wall2: 'rail', kerb: ['#c8701c', '#f3ead8'],
    hills: 'dune', hillH: 5, rock: '#b58a5c', lamps: 0, night: 0, grade: [1.04, 1, 0.94], weather: 'dust', dustCol: '#e0c79a',
  },
  snow: {
    sun: ['#ffe9cf', 3.4, [-0.56, 0.56, -0.44]], hemi: ['#a9c8f0', '#7f93b5', 0.95], bg: '#c9d8ea', expo: 0.84,
    env: { top: '#3f74b8', mid: '#e6eef8', low: '#9fb2cc', sun: '#fff0dc', sunI: 15, sunDir: [-0.56, 0.5, -0.44] },
    ground: ['snow', 'snow', 'snow'], asph: '#7d828c', wall: 'snowbank', wall2: 'rail', kerb: ['#c8321a', '#f3f6fa'],
    hills: 'alpine', hillH: 26, rock: '#6d7078', lamps: 0.2, night: 0.1, grade: [0.98, 1, 1.04], weather: 'snow', dustCol: '#eef4fb',
  },
  refinery: {
    sun: ['#8fa0c8', 0.8, [-0.4, 0.8, 0.36]], hemi: ['#6a7da6', '#5a4028', 0.95], bg: '#15130f', expo: 1.15,
    env: { top: '#1d2436', mid: '#7a4a24', low: '#1a140e', sun: '#ffb066', sunI: 4, sunDir: [-0.4, 0.8, 0.36], strips: [{ size: [14, 1, 1], pos: [-6, 24, -10], color: '#ff8a2a', i: 6 }, { size: [1, 1, 12], pos: [14, 22, 2], color: '#bfe3ff', i: 5 }] },
    ground: ['concrete', 'dirt', 'gravel'], asph: '#75726f', wet: 0.35, wall: 'jersey', wall2: 'rail', kerb: ['#e2a21a', '#25262a'],
    lamps: 1, lampCol: '#ffc27a', night: 1, grade: [1.05, 1, 0.93], weather: 'embers', dustCol: '#6d6050',
  },
  arena: { // crépuscule sous les projecteurs
    sun: ['#ff9d6b', 1.7, [-0.7, 0.46, -0.3]], hemi: ['#8b98d6', '#6a4a46', 1.1], bg: '#37303a', expo: 1.1,
    env: { top: '#3d4a86', mid: '#e58a62', low: '#3b2f34', sun: '#ffb07a', sunI: 9, sunDir: [-0.7, 0.4, -0.3], strips: [{ size: [8, 1.4, 1.4], pos: [6, 24, 10], color: '#fff3dc', i: 8 }, { size: [8, 1.4, 1.4], pos: [-10, 24, 8], color: '#fff3dc', i: 8 }] },
    ground: ['cobble', 'grass', 'dirt'], asph: '#807a78', wall: 'stone', wall2: 'jersey', kerb: ['#a5281a', '#ffc93c'],
    lamps: 0.8, lampCol: '#ffe6bd', night: 0.7, grade: [1.03, 0.99, 1], weather: 'confetti', dustCol: '#a08f7c', leaf: [['#4d6b2f', '#67853d', '#3b5424']],
  },
};
// Variantes d'heure et de saison, appliquées par-dessus le lieu.
export const LOOKS = {
  nuit: { sun: ['#8ea6dc', 0.85, [0.42, 0.8, 0.34]], hemi: ['#5d72b4', '#33302e', 0.95], bg: '#10141f', expo: 1.16, env: { top: '#18203a', mid: '#3d4a6b', low: '#15161a', sun: '#9fb4ff', sunI: 3, sunDir: [0.42, 0.8, 0.34], strips: [{ size: [14, 1, 1], pos: [-6, 24, -10], color: '#ffd9a0', i: 6 }, { size: [1, 1, 12], pos: [14, 22, 2], color: '#bfe3ff', i: 5 }] }, lamps: 1, lampCol: '#ffd9a0', night: 0.95, grade: [0.98, 0.99, 1.05] },
  ete: { sun: ['#fff0cf', 3.9, [0.52, 0.74, 0.32]], hemi: ['#b4d2ee', '#5c6a34', 0.85], bg: '#7f9a86', expo: 0.92, env: { top: '#5f97cf', mid: '#e4eef0', low: '#5a6a40', sun: '#fff2d6', sunI: 15, sunDir: [0.5, 0.7, 0.3] }, ground: ['grass', 'grass', 'dirt'], leaf: [['#4d6b2f', '#67853d', '#3b5424'], ['#6d7a35', '#8a9444', '#525c28'], ['#45643a', '#5a7f48', '#33502b']], grade: [1, 1.02, 0.96], weather: 'dust', dustCol: '#a59a72' },
  soir: { sun: ['#ff9a5a', 2.9, [-0.74, 0.42, 0.3]], hemi: ['#9a8fc4', '#7a5140', 0.85], bg: '#7a5a52', expo: 1.04, env: { top: '#4b5a94', mid: '#ff9f66', low: '#5a4036', sun: '#ffb070', sunI: 15, sunDir: [-0.74, 0.34, 0.3] }, lamps: 0.3, night: 0.3, grade: [1.06, 0.98, 0.96] },
  jour: { sun: ['#fff4e0', 3.5, [0.44, 0.8, -0.38]], hemi: ['#b9d2ea', '#7a7264', 0.85], bg: '#9aa6ac', expo: 0.9, env: { top: '#5b8fc6', mid: '#e6edf1', low: '#7d766a', sun: '#fff5e2', sunI: 15, sunDir: [0.44, 0.75, -0.38] }, lamps: 0, night: 0, wet: 0, grade: [1.01, 1, 0.98], weather: 'dust' },
  gris: { sun: ['#cfd8e2', 1.9, [-0.4, 0.86, 0.3]], hemi: ['#aebccb', '#5d5c58', 1.15], bg: '#76808a', expo: 1.0, env: { top: '#8996a3', mid: '#c2cad1', low: '#5c5d5c', sun: '#dfe6ec', sunI: 4, sunDir: [-0.4, 0.8, 0.3] }, lamps: 0, night: 0.1, wet: 0.7, grade: [0.98, 1, 1.02], weather: 'rain' },
};
