import * as THREE from 'three';

// ==========================================
// 定数・初期データ
// ==========================================
const RACE_DURATION = 30.0;
const TRACK_RADIUS = 85;
const FULL_LAP = Math.PI * 2;

const DEFAULT_HORSES = [
  { id: 0, name: 'イクユズックス', color: 0xef4444, coat: 0x5c3a21, cssColor: '#ef4444', skill: '斜視ブースト', desc: '30%で最大1回：斜視りまくってブーストする' },
  { id: 1, name: 'イシオカテイオー', color: 0x3b82f6, coat: 0x2b1d12, cssColor: '#3b82f6', skill: 'スメルガス', desc: '40%で1回(8秒)：ガスを噴射し範囲内の馬を少し減速させる' },
  { id: 2, name: 'ツムグインパクト', color: 0xf59e0b, coat: 0x8c5a2b, cssColor: '#f59e0b', skill: 'バリカン突撃', desc: '20%で1回：器用なバリカン技術で3秒間少し加速' },
  { id: 3, name: 'セイランスカイ', color: 0x10b981, coat: 0xd9d9d9, cssColor: '#10b981', skill: 'INMUの刑', desc: '15%で2回：試合終了まで騎手が狂喜乱舞のダンスを踊り少し加速' },
  { id: 4, name: 'モンチハートボンド', color: 0xa855f7, coat: 0x3b2416, cssColor: '#a855f7', skill: 'モンチヘルメット', desc: '25%で1回(15秒)：ヘルメットを装備し妨害を1回だけガード' },
  { id: 5, name: 'ジャスティンエイト', color: 0xec4899, coat: 0x6e472b, cssColor: '#ec4899', skill: '圧倒的な代謝', desc: '20%で最大2回：体を温めて周囲の馬を3秒間少し減速させる' },
  { id: 6, name: 'カナヴァレリッツォ', color: 0x64748b, coat: 0x94a3b8, cssColor: '#64748b', skill: '魔改造', desc: '25%で1回(15秒)：体中に文鎮を巻き付けて妨害を1回のみガード' },
  { id: 7, name: 'ミヤザキムラサキ', color: 0x9333ea, coat: 0x4c1d95, cssColor: '#9333ea', skill: 'ムラサキフィールド', desc: '40%で1回(8秒)：紫オーラを放ち付近の馬を変色' },
  { id: 8, name: 'ブラックアビルホーク', color: 0x18181b, coat: 0x09090b, cssColor: '#27272a', skill: 'ブレインロスト', desc: '15%で1回(3秒)：脳を捨て右往左往しながら少し加速' },
  { id: 9, name: 'シッコクノウガジンダイマオウ', color: 0xdc2626, coat: 0x1e1b4b, cssColor: '#dc2626', skill: '邪悪な覇気', desc: '30%で最大1回：邪悪なオーラでブーストする' },
  { id: 10, name: 'ドゥレッツァネギシ', color: 0x06b6d4, coat: 0x78350f, cssColor: '#06b6d4', skill: 'カリスマ', desc: '5%で1回(5秒)：圧倒的なカリスマ性で時間内加速する' },
  { id: 11, name: 'クリスティアーノビモ', color: 0xeab308, coat: 0xfef08a, cssColor: '#eab308', skill: 'スーパープレイ', desc: '0.5%で1回(3秒)：とてつもない速度でブーストし必ず1位を超す' },
];

// ==========================================
// 状態管理 (ディーラー・メンバー・馬)
// ==========================================
let savedNames = JSON.parse(localStorage.getItem('kake_dollar_names') || 'null');

const horses = DEFAULT_HORSES.map((h, i) => ({
  ...h,
  name: savedNames?.[i] || h.name,
  odds: 2.0,
  mesh: null,
  legs: [],
  helmet: null,
  riderBody: null,
  aura: null,
  theta: 0,
  laneRadius: 72.5 + i * 2.2,
  baseRadius: 72.5 + i * 2.2,
  baseSpeed: 0.205,
  speedMult: 1.0,
  shieldUntil: 0,
  slowUntil: 0,
  purpleHit: false,
  brainLost: false,
  dancing: false,
  finishTime: null,
}));

const INITIAL_PLAYERS = [
  '忠地柚樹',
  '小暮紡久',
  '大畑瑛斗',
  '宇賀神翔太',
  '長瀬哉',
  '宮崎勃珍',
  'モンチ',
  '根岸龍佑',
  'ラハマンアビル',
  'バスネットビモチャン',
];

let members = INITIAL_PLAYERS.map((name, idx) => ({
  id: Date.now() + idx,
  name,
  present: true,
  picks: [
    { horseId: '', amount: 0 },
    { horseId: '', amount: 0 },
    { horseId: '', amount: 0 },
  ],
}));

let isTitleMode = true;
let isRacing = false;
let isPostRace = false;
let postRaceElapsed = 0;
let raceElapsed = 0;
let cornerCutinTriggered = false;
let cutinTriggered = false;
let skillFlags = {};
let lastFrameTime = performance.now();

const mainLayout = document.querySelector('.main-layout');

// ==========================================
// DOM要素
// ==========================================
const horseListEl = document.getElementById('horse-list');
const memberListEl = document.getElementById('member-list');
const newMemberNameInput = document.getElementById('new-member-name');
const addMemberBtn = document.getElementById('add-member-btn');
const startRaceBtn = document.getElementById('start-race-btn');

const raceHud = document.getElementById('race-hud');
const raceTimeEl = document.getElementById('race-time');
const cameraNameEl = document.getElementById('camera-name');
const raceProgressEl = document.getElementById('race-progress');
const liveStandingsEl = document.getElementById('live-standings');

const cutinStack = document.getElementById('cutin-stack');

const resultOverlay = document.getElementById('result-overlay');
const winnerBanner = document.getElementById('winner-banner');
const resultRanking = document.getElementById('result-ranking');
const memberResultsEl = document.getElementById('member-results');
const nextRaceBtn = document.getElementById('next-race-btn');

const editNamesBtn = document.getElementById('edit-names-btn');
const nameModal = document.getElementById('name-modal');
const nameInputsEl = document.getElementById('name-inputs');
const cancelNamesBtn = document.getElementById('cancel-names-btn');
const saveNamesBtn = document.getElementById('save-names-btn');

const titleScreen = document.getElementById('title-screen');
const enterGameBtn = document.getElementById('enter-game-btn');
const setupOverlay = document.getElementById('setup-overlay');
const toggleCutin = document.getElementById('toggle-cutin');
const toggleMiniCutin = document.getElementById('toggle-mini-cutin');

if (toggleMiniCutin && cutinStack) {
  toggleMiniCutin.addEventListener('change', () => {
    cutinStack.classList.toggle('mini-mode', toggleMiniCutin.checked);
  });
}
const commentaryText = document.getElementById('commentary-text');

// 結果画面タブ切り替え
document.querySelectorAll('.result-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.result-tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.result-tab-content').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.rtab).classList.add('active');
  });
});

// タブ切り替え
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

// ==========================================
// Three.js シーン構築
// ==========================================
const canvas = document.getElementById('race-canvas');
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 80, 340);

const camera = new THREE.PerspectiveCamera(
  65,
  container.clientWidth / container.clientHeight,
  0.1,
  500
);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x2e5a27, 0.85);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
dirLight.position.set(40, 80, 30);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 250;
const d = 60;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

function getTrackPoint(theta, radius) {
  return {
    x: Math.cos(theta) * radius,
    z: Math.sin(theta) * radius,
  };
}

function buildTrack() {
  // 全体の芝生グラウンド
  const groundGeo = new THREE.CircleGeometry(220, 64);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 1 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  scene.add(ground);

  // 円形芝コース (リング状)
  const turfGeo = new THREE.RingGeometry(71, 99, 96);
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x2d7a31, roughness: 0.85, side: THREE.DoubleSide });
  const turf = new THREE.Mesh(turfGeo, turfMat);
  turf.rotation.x = -Math.PI / 2;
  turf.receiveShadow = true;
  scene.add(turf);

  // 内馬場ダート風リング
  const dirtGeo = new THREE.RingGeometry(58, 70.5, 80);
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.95, side: THREE.DoubleSide });
  const dirt = new THREE.Mesh(dirtGeo, dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = -0.01;
  scene.add(dirt);

  // 内ラチ・外ラチ（円形柵）
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const postGeo = new THREE.BoxGeometry(0.25, 1.2, 0.25);

  [71, 99].forEach((r) => {
    const torusGeo = new THREE.TorusGeometry(r, 0.1, 8, 96);
    const rail = new THREE.Mesh(torusGeo, railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 1.0;
    scene.add(rail);

    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(Math.cos(a) * r, 0.6, Math.sin(a) * r);
      post.castShadow = true;
      scene.add(post);
    }
  });

  // ゴール板 (theta = 0 地点)
  const goalGroup = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.25, 0.25, 7, 12);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const innerPole = new THREE.Mesh(poleGeo, poleMat);
  innerPole.position.set(70.5, 3.5, 0);
  const outerPole = new THREE.Mesh(poleGeo, poleMat);
  outerPole.position.set(99.5, 3.5, 0);

  const bannerGeo = new THREE.BoxGeometry(29.5, 1.5, 0.4);
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(85, 6.5, 0);

  const lineGeo = new THREE.PlaneGeometry(28, 0.9);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const line = new THREE.Mesh(lineGeo, lineMat);
  line.rotation.x = -Math.PI / 2;
  line.position.set(85, 0.03, 0);

  goalGroup.add(innerPole, outerPole, banner, line);
  scene.add(goalGroup);

  // 白色のコロッセオ風 観客スタンド（外周を囲む多層スタンド）
  const colosseumWhite = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.45 });
  const colosseumTier = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.6 });
  const colosseumRoof = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    const r = 114;
    const block = new THREE.Group();

    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 21), colosseumTier);
    tier1.position.set(0, 2, 0);
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 21), colosseumWhite);
    tier2.position.set(3, 6.5, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 13, 8), colosseumWhite);
    pillar.position.set(6.5, 6.5, -9.5);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 22), colosseumRoof);
    roof.position.set(1, 13, 0);

    block.add(tier1, tier2, pillar, roof);
    block.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    block.rotation.y = -ang;
    scene.add(block);
  }

  // コース周囲の木々
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.9 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (Math.abs(a) < 0.45 || a > Math.PI * 2 - 0.45) continue;
    const r = 108 + (i % 3) * 4;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.8, 6), trunkMat);
    trunk.position.y = 1.4;
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6, 7), leafMat);
    leaves.position.y = 4.8;
    leaves.castShadow = true;
    tree.add(trunk, leaves);
    tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(tree);
  }
}

// 2関節のリアルな脚を持つ3D馬＋騎手モデル
function createHorseMesh(horse) {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: horse.coat, roughness: 0.55 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });
  const jockeyMat = new THREE.MeshStandardMaterial({ color: horse.color, roughness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.4, 8, 12), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 1.45, 0);
  body.castShadow = true;
  group.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.0, 10), coatMat);
  neck.position.set(0, 2.0, 0.95);
  neck.rotation.x = Math.PI / 5;
  neck.castShadow = true;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.45, 6, 10), coatMat);
  head.rotation.x = Math.PI / 2.6;
  head.position.set(0, 2.35, 1.38);
  head.castShadow = true;
  group.add(head);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.18), maneMat);
  mane.position.set(0, 2.15, 0.8);
  mane.rotation.x = Math.PI / 5;
  group.add(mane);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.85, 6), maneMat);
  tail.position.set(0, 1.35, -1.15);
  tail.rotation.x = -Math.PI / 4;
  group.add(tail);

  // 2関節の脚 (大腿/上腕 -> 膝 -> 脛/前腕 -> 蹄)
  const upperGeo = new THREE.CylinderGeometry(0.11, 0.08, 0.62, 8);
  const lowerGeo = new THREE.CylinderGeometry(0.075, 0.055, 0.62, 8);
  const hoofGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.12, 8);

  const legPositions = [
    [-0.26, 1.18, 0.68],
    [0.26, 1.18, 0.68],
    [-0.26, 1.18, -0.68],
    [0.26, 1.18, -0.68],
  ];

  const legs = legPositions.map(([x, y, z]) => {
    const upperPivot = new THREE.Group();
    upperPivot.position.set(x, y, z);

    const upperMesh = new THREE.Mesh(upperGeo, coatMat);
    upperMesh.position.y = -0.31;
    upperMesh.castShadow = true;
    upperPivot.add(upperMesh);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.y = -0.6;

    const lowerMesh = new THREE.Mesh(lowerGeo, coatMat);
    lowerMesh.position.y = -0.31;
    lowerMesh.castShadow = true;
    lowerPivot.add(lowerMesh);

    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.y = -0.62;
    lowerPivot.add(hoof);

    upperPivot.add(lowerPivot);
    group.add(upperPivot);

    return { upper: upperPivot, lower: lowerPivot };
  });

  // 騎手
  const riderBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 10), jockeyMat);
  riderBody.position.set(0, 2.15, 0.05);
  riderBody.rotation.x = Math.PI / 4;
  riderBody.castShadow = true;
  group.add(riderBody);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), jockeyMat);
  helmet.position.set(0, 2.55, 0.32);
  group.add(helmet);

  const saddleCloth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.65), whiteMat);
  saddleCloth.position.set(0, 1.55, -0.05);
  group.add(saddleCloth);

  // 馬のオーラ（足元の光るリング）
  const auraGeo = new THREE.RingGeometry(0.85, 1.25, 24);
  const auraMat = new THREE.MeshBasicMaterial({
    color: horse.color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.06;
  group.add(aura);

  // ガード用バリア球
  const shieldGeo = new THREE.SphereGeometry(1.65, 16, 16);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.28,
    wireframe: true,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 1.5;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  const pos = getTrackPoint(0, horse.laneRadius);
  group.position.set(pos.x, 0, pos.z);
  group.rotation.y = 0;
  scene.add(group);

  horse.mesh = group;
  horse.legs = legs;
  horse.helmet = helmet;
  horse.riderBody = riderBody;
  horse.aura = aura;
  horse.shieldMesh = shieldMesh;
}

buildTrack();
horses.forEach(createHorseMesh);

// 2関節ギャロップアニメーション
function animateHorseLegs(horse, phase) {
  const offsets = [0, 0.6, Math.PI, Math.PI + 0.6];
  horse.legs.forEach((leg, idx) => {
    const p = phase + offsets[idx];
    const swing = Math.sin(p) * 0.65;
    leg.upper.rotation.x = swing;
    // 膝が後ろに曲がる自然な動き
    const kneeBend = Math.max(0, -Math.cos(p)) * 0.85;
    leg.lower.rotation.x = kneeBend;
  });
}

// 選手紹介タブの生成 (SVG馬＋騎手アイコン付き)
const profileGridEl = document.getElementById('profile-grid');
function renderProfiles() {
  if (!profileGridEl) return;
  profileGridEl.innerHTML = horses
    .map(
      (h, i) => `
      <div class="profile-card">
        <div class="profile-avatar">
          <svg viewBox="0 0 64 64" width="54" height="54">
            <circle cx="32" cy="32" r="28" fill="${h.cssColor}" opacity="0.22"/>
            <ellipse cx="32" cy="40" rx="16" ry="9" fill="#5c3a21"/>
            <circle cx="44" cy="28" r="6" fill="#5c3a21"/>
            <rect x="26" y="20" width="10" height="14" rx="4" fill="${h.cssColor}"/>
            <circle cx="31" cy="16" r="5" fill="${h.cssColor}"/>
            <text x="10" y="18" fill="#fff" font-size="11" font-weight="900">${i + 1}</text>
          </svg>
        </div>
        <div class="profile-info">
          <h4>${i + 1}. ${h.name}</h4>
          <span class="profile-skill-name">★ ${h.skill}</span>
          <p class="profile-skill-desc">${h.desc}</p>
        </div>
      </div>`
    )
    .join('');
}
renderProfiles();
function renderHorseList() {
  horseListEl.innerHTML = '';
  horses.forEach((h, idx) => {
    const card = document.createElement('div');
    card.className = 'horse-card';
    card.innerHTML = `
      <div class="horse-info">
        <span class="horse-gate" style="background:${h.cssColor}">${idx + 1}</span>
        <span class="horse-name">${h.name}</span>
      </div>
      <div class="odds-edit-wrap">
        <input type="number" class="odds-input" data-id="${h.id}" value="${h.odds}" min="1.1" max="99" step="0.1" />
        <span>倍</span>
      </div>
    `;
    const input = card.querySelector('.odds-input');
    input.addEventListener('change', (e) => {
      const val = Math.max(1.1, Number(e.target.value) || 2.0);
      h.odds = Number(val.toFixed(1));
      e.target.value = h.odds;
    });
    horseListEl.appendChild(card);
  });
}

// 日本語の漢字単位フォーマット (万・億・兆・京)
function formatKanjiAmount(num) {
  const abs = Math.abs(Math.floor(num));
  if (abs === 0) return '0';
  const units = [
    { val: 1e16, label: '京' },
    { val: 1e12, label: '兆' },
    { val: 1e8, label: '億' },
    { val: 1e4, label: '万' },
  ];
  let rem = abs;
  let str = '';
  for (const u of units) {
    if (rem >= u.val) {
      const q = Math.floor(rem / u.val);
      rem = rem % u.val;
      str += `${q}${u.label}`;
    }
  }
  if (rem > 0) str += `${rem}`;
  return (num < 0 ? '-' : '') + str;
}

function renderMembers() {
  memberListEl.innerHTML = '';
  const horseOptions = `<option value="">未選択</option>` +
    horses.map((h, i) => `<option value="${h.id}">${i + 1}. ${h.name}</option>`).join('');

  members.forEach((m) => {
    const card = document.createElement('div');
    card.className = `member-card ${m.present ? '' : 'absent'}`;
    card.innerHTML = `
      <div class="member-card-header">
        <input type="text" class="member-name-input" value="${m.name}" maxlength="12" />
        <button class="btn-attendance ${m.present ? '' : 'is-absent'}">${m.present ? '出席' : '欠席'}</button>
        <button class="btn-remove-member" data-id="${m.id}" title="削除">✕</button>
      </div>
      ${[0, 1, 2].map((idx) => `
        <div class="pick-row">
          <span class="pick-label">第${idx + 1}希望</span>
          <select class="pick-select" data-mid="${m.id}" data-pick="${idx}">
            ${horseOptions}
          </select>
          <div class="pick-amount-wrap">
            <input type="number" class="pick-amount" data-mid="${m.id}" data-pick="${idx}" value="${m.picks[idx].amount}" min="0" step="100" placeholder="賭けドル" />
            <span class="pick-kanji">${formatKanjiAmount(m.picks[idx].amount)}</span>
          </div>
        </div>
      `).join('')}
    `;

    card.querySelector('.member-name-input').addEventListener('change', (e) => {
      const val = e.target.value.trim();
      if (val) m.name = val;
      else e.target.value = m.name;
    });

    card.querySelector('.btn-attendance').addEventListener('click', () => {
      m.present = !m.present;
      renderMembers();
    });

    card.querySelector('.btn-remove-member').addEventListener('click', () => {
      members = members.filter((x) => x.id !== m.id);
      renderMembers();
    });

    card.querySelectorAll('.pick-select').forEach((sel) => {
      const pIdx = Number(sel.dataset.pick);
      sel.value = m.picks[pIdx].horseId;
      sel.addEventListener('change', (e) => {
        m.picks[pIdx].horseId = e.target.value === '' ? '' : Number(e.target.value);
      });
    });

    card.querySelectorAll('.pick-amount').forEach((inp) => {
      const pIdx = Number(inp.dataset.pick);
      const kanjiEl = inp.parentElement.querySelector('.pick-kanji');
      inp.addEventListener('input', (e) => {
        m.picks[pIdx].amount = Math.max(0, Number(e.target.value) || 0);
        if (kanjiEl) kanjiEl.textContent = formatKanjiAmount(m.picks[pIdx].amount);
      });
    });

    memberListEl.appendChild(card);
  });
}

addMemberBtn.addEventListener('click', () => {
  const name = newMemberNameInput.value.trim();
  if (!name) return;
  members.push({
    id: Date.now(),
    name,
    present: true,
    picks: [
      { horseId: '', amount: 0 },
      { horseId: '', amount: 0 },
      { horseId: '', amount: 0 },
    ],
  });
  newMemberNameInput.value = '';
  renderMembers();
});

// ==========================================
// レース進行 & カメラワーク & カットイン
// ==========================================
function startRace() {
  if (isRacing || isPostRace) return;
  isRacing = true;
  isPostRace = false;
  raceElapsed = 0;
  cornerCutinTriggered = false;
  cutinTriggered = false;

  setupOverlay.classList.add('hidden');

  // レーン位置を毎回ランダムにシャッフル
  const shuffledLanes = [...Array(horses.length).keys()].sort(() => Math.random() - 0.5);
  horses.forEach((h, idx) => {
    h.theta = 0;
    h.finishTime = null;
    h.laneRadius = 72.5 + shuffledLanes[idx] * 2.2;
    h.baseRadius = h.laneRadius;
    h.speedMult = 1.0;
    h.shieldUntil = 0;
    h.slowUntil = 0;
    h.purpleHit = false;
    h.brainLost = false;
    h.dancing = false;
    h.helmet.visible = true;
    h.aura.material.color.setHex(h.color);
    const pos = getTrackPoint(0, h.laneRadius);
    h.mesh.position.set(pos.x, 0, pos.z);
    h.mesh.rotation.y = 0;
    h.baseSpeed = 0.205 + (Math.random() - 0.5) * 0.002;
  });

  skillFlags = {
    lastCheck: 2.0,
    counts: Array(12).fill(0),
  };

  startRaceBtn.disabled = true;
  resultOverlay.classList.add('hidden');
  raceHud.classList.remove('hidden');
}

function triggerCutin(horse, tag = 'LAST SPURT!!', sub = '驚異の末脚が炸裂！！') {
  if (!cutinStack) return;
  const banner = document.createElement('div');
  banner.className = 'cutin-banner';
  banner.style.borderColor = horse.cssColor;
  banner.innerHTML = `
    <div class="cutin-tag">${tag}</div>
    <div class="cutin-horse-name">${horse.name}</div>
    <div class="cutin-sub">${sub}</div>
  `;
  cutinStack.appendChild(banner);

  setTimeout(() => {
    banner.remove();
  }, 2400);
}

function updateCamera(t, leaderTheta) {
  let camName = '';
  const avgTheta = horses.reduce((sum, h) => sum + h.theta, 0) / horses.length;
  const cp = getTrackPoint(avgTheta, TRACK_RADIUS);
  const nx = Math.cos(avgTheta);
  const nz = Math.sin(avgTheta);
  const tx = -Math.sin(avgTheta);
  const tz = Math.cos(avgTheta);

  if (t < 27.5) {
    camName = 'CAM 1: 全体並走ビュー';
    camera.position.lerp(new THREE.Vector3(cp.x - nx * 28 - tx * 10, 22, cp.z - nz * 28 - tz * 10), 0.08);
    camera.lookAt(cp.x, 1.5, cp.z);
  } else {
    camName = 'CAM 2: ゴール前ビュー';
    camera.position.lerp(new THREE.Vector3(56, 18, 20), 0.08);
    camera.lookAt(85, 1.5, 0);
  }

  cameraNameEl.textContent = camName;
}

function finishRace() {
  isRacing = false;
  isPostRace = true;
  postRaceElapsed = 0;
  raceHud.classList.add('hidden');
  commentaryText.textContent = 'ゴール！ウイニングランに入ります！';
}

function showResultOverlay() {
  isPostRace = false;
  startRaceBtn.disabled = false;

  const sorted = [...horses].sort((a, b) => a.finishTime - b.finishTime);
  const winner = sorted[0];

  winnerBanner.textContent = `1着: ${winner.name} (${winner.odds}倍)`;

  resultRanking.innerHTML = sorted
    .map(
      (h, i) => `
      <div class="rank-row">
        <span>${i + 1}着: ${h.name}</span>
        <span>${(h.finishTime ?? raceElapsed).toFixed(2)}s</span>
      </div>`
    )
    .join('');

  // メンバー別 収支集計 (勝てば +賭け金×馬倍率、負ければ -賭け金×負けマイナス倍率)
  const loseMultInput = document.getElementById('lose-mult-input');
  const loseMult = Math.max(0, Number(loseMultInput?.value ?? 2.0));

  memberResultsEl.innerHTML = members
    .map((m) => {
      if (!m.present) {
        return `<div class="member-result-row"><span>${m.name}</span><span class="member-result-lose">欠席</span></div>`;
      }
      let totalBet = 0;
      let netProfit = 0;
      m.picks.forEach((p) => {
        if (p.horseId !== '' && p.amount > 0) {
          totalBet += p.amount;
          if (p.horseId === winner.id) {
            netProfit += Math.floor(p.amount * winner.odds);
          } else {
            netProfit -= Math.floor(p.amount * loseMult);
          }
        }
      });

      if (totalBet === 0) {
        return `<div class="member-result-row"><span>${m.name}</span><span class="member-result-lose">参加なし</span></div>`;
      }

      if (netProfit >= 0) {
        return `
          <div class="member-result-row win">
            <span>${m.name} (賭け: ${formatKanjiAmount(totalBet)})</span>
            <span class="member-result-mult">+${netProfit.toLocaleString()} 賭けドル (+${formatKanjiAmount(netProfit)})</span>
          </div>`;
      }
      return `
        <div class="member-result-row lose">
          <span>${m.name} (賭け: ${formatKanjiAmount(totalBet)})</span>
          <span class="member-result-lose-val">${netProfit.toLocaleString()} 賭けドル (${formatKanjiAmount(netProfit)})</span>
        </div>`;
    })
    .join('');

  resultOverlay.classList.remove('hidden');
}

// ==========================================
// メインアニメーションループ
// ==========================================
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;

  if (isRacing) {
    raceElapsed += dt;
    raceTimeEl.textContent = `${raceElapsed.toFixed(1)}s`;

    let maxTheta = 0;
    let allFinished = true;

function applyAttack(target, mult, duration, label) {
  if (raceElapsed < target.shieldUntil) {
    target.shieldUntil = 0; // 1回だけガード
    triggerCutin(target, 'GUARD!!', `${label} をガードした！`);
    return;
  }
  target.speedMult = mult;
  target.slowUntil = raceElapsed + duration;
}

function processSkills(sorted) {
  // 3秒ごとに抽選（全体的に確率を上げてスキル効果をしっかり体感できるように）
  if (raceElapsed < skillFlags.lastCheck + 3.0) return;
  skillFlags.lastCheck = raceElapsed;

  const specs = [
    { prob: 0.30, max: 1 }, // 0: 斜視ブースト
    { prob: 0.50, max: 1 }, // 1: スメルガス
    { prob: 0.20, max: 1 }, // 2: バリカン突撃
    { prob: 0.15, max: 2 }, // 3: INMUの刑
    { prob: 0.40, max: 1 }, // 4: モンチヘルメット
    { prob: 0.40, max: 2 }, // 5: 圧倒的な代謝
    { prob: 0.40, max: 1 }, // 6: 魔改造
    { prob: 0.40, max: 1 }, // 7: ムラサキフィールド
    { prob: 0.15, max: 1 }, // 8: ブレインロスト
    { prob: 0.30, max: 1 }, // 9: 邪悪な覇気
    { prob: 0.25, max: 1 }, // 10: カリスマ
    { prob: 0.08, max: 1 }, // 11: スーパープレイ
  ];

  let triggeredThisTick = 0;
  const shuffledHorses = [...horses].sort(() => Math.random() - 0.5);

  shuffledHorses.forEach((h) => {
    if (triggeredThisTick >= 1) return;
    const spec = specs[h.id];
    if (skillFlags.counts[h.id] >= spec.max) return;
    if (Math.random() > spec.prob) return;
    skillFlags.counts[h.id]++;
    triggeredThisTick++;

    switch (h.id) {
      case 0: // 斜視ブースト
        h.speedMult = 1.05;
        h.slowUntil = raceElapsed + 2.5;
        triggerCutin(h, 'SKILL: 斜視ブースト', '斜視りまくってブースト！！');
        break;
      case 1: // スメルガス (8秒間)
        triggerCutin(h, 'SKILL: スメルガス', 'ガスを噴射し範囲内の馬を少し減速！！');
        horses.forEach((other) => {
          if (other.id !== 1 && Math.abs(other.theta - h.theta) < 0.45) {
            applyAttack(other, 0.99, 8.0, 'スメルガス');
          }
        });
        break;
      case 2: // バリカン突撃 (3秒間少し加速)
        h.speedMult = 1.04;
        h.slowUntil = raceElapsed + 3.0;
        triggerCutin(h, 'SKILL: バリカン突撃', '毛1本残さない繊細な走りで加速！！');
        break;
      case 3: // INMUの刑 (試合終了までダンス＆少し加速)
        h.dancing = true;
        h.speedMult = 1.02;
        h.slowUntil = 999;
        triggerCutin(h, 'SKILL: INMUの刑', '騎手が狂喜乱舞のダンスを踊りだした！！');
        break;
      case 4: // モンチヘルメット (15秒間1回ガード)
        h.shieldUntil = raceElapsed + 15.0;
        triggerCutin(h, 'SKILL: モンチヘルメット', '15秒間妨害を1回だけガード！！');
        break;
      case 5: // 圧倒的な代謝 (周囲を3秒間減速)
        triggerCutin(h, 'SKILL: 圧倒的な代謝', '熱気で周囲の馬を3秒間少し減速！！');
        horses.forEach((other) => {
          if (other.id !== 5 && Math.abs(other.theta - h.theta) < 0.45) {
            applyAttack(other, 0.988, 3.0, '圧倒的な代謝');
          }
        });
        break;
      case 6: // 魔改造 (15秒間1回ガード)
        h.shieldUntil = raceElapsed + 15.0;
        h.aura.material.color.setHex(0xef4444);
        triggerCutin(h, 'SKILL: 魔改造', '文鎮を巻き付けて15秒間1回ガード！！');
        break;
      case 7: // ムラサキフィールド (10秒間紫オーラ＆2秒減速)
        h.aura.material.color.setHex(0xa855f7);
        triggerCutin(h, 'SKILL: ムラサキフィールド', '紫のオーラで付近の馬を変色＆2秒減速！！');
        horses.forEach((other) => {
          if (other.id !== 7 && Math.abs(other.theta - h.theta) < 0.45) {
            other.purpleHit = true;
            other.aura.material.color.setHex(0xa855f7);
            applyAttack(other, 0.985, 2.5, 'ムラサキフィールド');
          }
        });
        break;
      case 8: // ブレインロスト (3秒間右往左往＆少し加速)
        h.brainLost = true;
        h.speedMult = 1.04;
        h.slowUntil = raceElapsed + 3.0;
        setTimeout(() => { h.brainLost = false; }, 3000);
        triggerCutin(h, 'SKILL: ブレインロスト', '脳を捨て3秒間右往左往しながら加速！！');
        break;
      case 9: // 邪悪な覇気 (ブースト)
        h.speedMult = 1.05;
        h.slowUntil = raceElapsed + 2.5;
        triggerCutin(h, 'SKILL: 邪悪な覇気', '邪悪なオーラでブースト！！');
        break;
      case 10: // カリスマ (5秒間加速)
        h.speedMult = 1.055;
        h.slowUntil = raceElapsed + 4.0;
        triggerCutin(h, 'SKILL: カリスマ', '圧倒的なカリスマ性で加速！！');
        break;
      case 11: // スーパープレイ (3秒間ブーストし1位を超す)
        h.theta = Math.max(h.theta, sorted[0].theta + 0.015);
        h.speedMult = 1.10;
        h.slowUntil = raceElapsed + 3.0;
        triggerCutin(h, 'SKILL: スーパープレイ', 'とてつもない速度で1位を抜き去った！！');
        break;
    }
  });
}

    horses.forEach((h) => {
      if (h.finishTime === null) {
        if (raceElapsed > h.slowUntil) h.speedMult = 1.0;
        const wobble = Math.sin(raceElapsed * 3 + h.id) * 0.009 + (Math.random() - 0.5) * 0.004;
        const omega = h.baseSpeed * h.speedMult + wobble;
        h.theta += omega * dt;

        // ランダムな横揺れ＋ブレインロスト
        // 横揺れを抑え、必ずコース内(72〜98)に収める
        const sway = h.brainLost
          ? Math.sin(raceElapsed * 12) * 1.6
          : Math.sin(raceElapsed * 1.5 + h.id * 2) * 0.45;
        h.laneRadius = Math.max(72.0, Math.min(98.0, h.baseRadius + sway));

        if (h.theta >= FULL_LAP) {
          h.finishTime = raceElapsed;
        } else {
          allFinished = false;
        }
      } else {
        h.theta += 0.08 * dt;
      }

      if (h.theta > maxTheta) maxTheta = h.theta;
      const pos = getTrackPoint(h.theta, h.laneRadius);
      h.mesh.position.x = pos.x;
      h.mesh.position.z = pos.z;
      h.mesh.rotation.y = -h.theta;
      if (h.dancing) {
        h.riderBody.rotation.z = Math.sin(raceElapsed * 28) * 1.1;
        h.riderBody.rotation.x = Math.PI / 4 + Math.cos(raceElapsed * 24) * 0.7;
        h.riderBody.position.y = 2.15 + Math.abs(Math.sin(raceElapsed * 20)) * 0.6;
        h.helmet.position.y = 2.55 + Math.abs(Math.sin(raceElapsed * 20)) * 0.6;
        h.helmet.rotation.y += dt * 18;
      }

      // スキル効果の3D視覚演出
      h.shieldMesh.visible = raceElapsed < h.shieldUntil;
      if (h.shieldMesh.visible) h.shieldMesh.rotation.y += dt * 2.5;

      if (h.speedMult > 1.05) {
        h.aura.scale.setScalar(1.45 + Math.sin(raceElapsed * 15) * 0.15);
        h.aura.material.color.setHex(0xfacc15);
      } else if (h.speedMult < 0.95) {
        h.aura.scale.setScalar(1.2);
        h.aura.material.color.setHex(0x22c55e);
      } else if (!h.purpleHit) {
        h.aura.scale.setScalar(1.0);
        h.aura.material.color.setHex(h.color);
      }

      const gallop = raceElapsed * 16 + h.id;
      h.mesh.position.y = Math.abs(Math.sin(gallop)) * 0.25;
      animateHorseLegs(h, gallop);
    });

    const progress = Math.min((maxTheta / FULL_LAP) * 100, 100);
    raceProgressEl.style.width = `${progress}%`;

    const sorted = [...horses].sort((a, b) => b.theta - a.theta);
    processSkills(sorted);
    liveStandingsEl.innerHTML = sorted
      .map(
        (h, i) => `
        <div class="standing-item">
          <span class="standing-rank">${i + 1}</span>
          <span class="standing-color" style="background:${h.cssColor}"></span>
          <span>${h.name}</span>
        </div>`
      )
      .join('');

    if (!cornerCutinTriggered && raceElapsed >= 12.5 && toggleCutin.checked) {
      cornerCutinTriggered = true;
      triggerCutin(sorted[1] || sorted[0], 'CORNER CHARGE!!', 'コーナーを鋭く差した！！');
    }

    if (!cutinTriggered && raceElapsed >= 20.5 && toggleCutin.checked) {
      cutinTriggered = true;
      triggerCutin(sorted[0], 'LAST SPURT!!', '驚異の末脚が炸裂！！');
    }

    if (raceElapsed < 4) {
      commentaryText.textContent = '一斉にスタート！各馬きれいな飛び出しです！';
    } else if (raceElapsed < 12) {
      commentaryText.textContent = `先頭は ${sorted[0].name}！ ${sorted[1].name} が続きます。`;
    } else if (raceElapsed < 19.5) {
      commentaryText.textContent = `中間点を通過！ ${sorted[0].name} がレースを引っ張る！`;
    } else if (raceElapsed < 25) {
      commentaryText.textContent = `さあ最後の直線！ ${sorted[0].name} に ${sorted[1].name} が迫る！`;
    } else {
      commentaryText.textContent = `ゴール目前！！ ${sorted[0].name} 押し切るか！？`;
    }

    updateCamera(raceElapsed, Math.min(maxTheta, FULL_LAP));

    if (allFinished || raceElapsed >= 36) {
      finishRace();
    }
  } else if (isPostRace) {
    // 試合後の余韻（騎手・馬のウイニングランを3.5秒見せてから結果表示）
    postRaceElapsed += dt;
    const sorted = [...horses].sort((a, b) => (a.finishTime ?? 99) - (b.finishTime ?? 99));
    const winner = sorted[0];

    horses.forEach((h) => {
      h.theta += 0.06 * dt;
      const pos = getTrackPoint(h.theta, h.laneRadius);
      h.mesh.position.set(pos.x, Math.abs(Math.sin(postRaceElapsed * 10 + h.id)) * 0.15, pos.z);
      h.mesh.rotation.y = -h.theta;
      animateHorseLegs(h, postRaceElapsed * 10 + h.id);
    });

    const wp = getTrackPoint(winner.theta, winner.laneRadius);
    camera.position.lerp(new THREE.Vector3(wp.x + 5, 2.8, wp.z + 6), 0.08);
    camera.lookAt(wp.x, 2.0, wp.z);

    if (postRaceElapsed >= 3.5) {
      showResultOverlay();
    }
  } else if (isTitleMode) {
    const mvTime = now * 0.001;
    let leadTheta = 0;
    horses.forEach((h, i) => {
      h.theta = (mvTime * (0.18 + (i % 3) * 0.012) + i * 0.08) % FULL_LAP;
      const pos = getTrackPoint(h.theta, h.laneRadius);
      h.mesh.position.set(pos.x, Math.abs(Math.sin(mvTime * 15 + h.id)) * 0.25, pos.z);
      h.mesh.rotation.y = -h.theta;
      animateHorseLegs(h, mvTime * 15 + h.id);
      if (i === 0) leadTheta = h.theta;
    });
    const lp = getTrackPoint(leadTheta, TRACK_RADIUS);
    camera.position.set(lp.x + Math.cos(leadTheta) * 22, 6, lp.z + Math.sin(leadTheta) * 22);
    camera.lookAt(lp.x, 1.5, lp.z);
  } else {
    const angle = now * 0.0003;
    camera.position.set(85 + Math.sin(angle) * 18, 7, Math.cos(angle) * 18);
    camera.lookAt(85, 1.5, 0);
  }

  renderer.render(scene, camera);
}

// ==========================================
// イベントリスナー
// ==========================================
startRaceBtn.addEventListener('click', startRace);

enterGameBtn.addEventListener('click', () => {
  isTitleMode = false;
  titleScreen.classList.add('fade-out');
  setupOverlay.classList.remove('hidden');
});

nextRaceBtn.addEventListener('click', () => {
  resultOverlay.classList.add('hidden');
  setupOverlay.classList.remove('hidden');
  horses.forEach((h) => {
    h.theta = 0;
    const pos = getTrackPoint(0, h.laneRadius);
    h.mesh.position.set(pos.x, 0, pos.z);
    h.mesh.rotation.y = 0;
  });
});

editNamesBtn.addEventListener('click', () => {
  if (isRacing) return;
  nameInputsEl.innerHTML = horses
    .map(
      (h, i) => `
      <div class="name-input-row">
        <span class="horse-gate" style="background:${h.cssColor}">${i + 1}</span>
        <input type="text" data-id="${h.id}" value="${h.name}" maxlength="16" />
      </div>`
    )
    .join('');
  nameModal.classList.remove('hidden');
});

cancelNamesBtn.addEventListener('click', () => nameModal.classList.add('hidden'));

saveNamesBtn.addEventListener('click', () => {
  const inputs = nameInputsEl.querySelectorAll('input');
  inputs.forEach((inp) => {
    const id = Number(inp.dataset.id);
    const val = inp.value.trim();
    if (val) horses[id].name = val;
  });
  localStorage.setItem('kake_dollar_names', JSON.stringify(horses.map((h) => h.name)));
  nameModal.classList.add('hidden');
  renderHorseList();
  renderMembers();
});

window.addEventListener('resize', () => {
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
});

// ベット全リセット & 一括倍率変更
const resetBetsBtn = document.getElementById('reset-bets-btn');
const bulkOddsInput = document.getElementById('bulk-odds-input');
const applyBulkOddsBtn = document.getElementById('apply-bulk-odds-btn');

if (resetBetsBtn) {
  resetBetsBtn.addEventListener('click', () => {
    members.forEach((m) => {
      m.picks = [
        { horseId: '', amount: 0 },
        { horseId: '', amount: 0 },
        { horseId: '', amount: 0 },
      ];
    });
    renderMembers();
  });
}

if (applyBulkOddsBtn) {
  applyBulkOddsBtn.addEventListener('click', () => {
    const val = Math.max(1.1, Number(bulkOddsInput.value) || 2.0);
    horses.forEach((h) => {
      h.odds = Number(val.toFixed(1));
    });
    renderHorseList();
  });
}

// Googleドキュメント用にHTML表＆TSVをクリップボードへコピー
const copyGdocsBtn = document.getElementById('copy-gdocs-btn');
if (copyGdocsBtn) {
  copyGdocsBtn.addEventListener('click', async () => {
    const rows = members.map((m) => {
      if (!m.present) return [m.name, '欠席', '0', '0'];
      let totalBet = 0;
      let netProfit = 0;
      const loseMult = Math.max(0, Number(document.getElementById('lose-mult-input')?.value ?? 2.0));
      const winner = [...horses].sort((a, b) => (a.finishTime ?? 99) - (b.finishTime ?? 99))[0];
      m.picks.forEach((p) => {
        if (p.horseId !== '' && p.amount > 0) {
          totalBet += p.amount;
          if (p.horseId === winner.id) netProfit += Math.floor(p.amount * winner.odds);
          else netProfit -= Math.floor(p.amount * loseMult);
        }
      });
      return [
        m.name,
        totalBet === 0 ? '参加なし' : '参加',
        totalBet.toLocaleString(),
        (netProfit >= 0 ? '+' : '') + netProfit.toLocaleString() + ' 賭けドル',
      ];
    });

    const htmlTable = `
      <table border="1" style="border-collapse:collapse;">
        <thead><tr><th>プレイヤー</th><th>状態</th><th>合計賭け金</th><th>収支 (賭けドル)</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>`;
    const tsv = ['プレイヤー\t状態\t合計賭け金\t収支 (賭けドル)', ...rows.map((r) => r.join('\t'))].join('\n');

    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([htmlTable], { type: 'text/html' }),
          'text/plain': new Blob([tsv], { type: 'text/plain' }),
        }),
      ]);
      copyGdocsBtn.textContent = 'コピー完了！Docsに貼り付けできます';
      setTimeout(() => { copyGdocsBtn.textContent = 'Googleドキュメント用に表をコピー'; }, 2500);
    } catch {
      await navigator.clipboard.writeText(tsv);
      copyGdocsBtn.textContent = 'テキストをコピーしました';
    }
  });
}

const abortRaceBtn = document.getElementById('abort-race-btn');
if (abortRaceBtn) {
  abortRaceBtn.addEventListener('click', () => {
    isRacing = false;
    isPostRace = false;
    raceHud.classList.add('hidden');
    if (cutinStack) cutinStack.innerHTML = '';
    setupOverlay.classList.remove('hidden');
    horses.forEach((h) => {
      h.theta = 0;
      const pos = getTrackPoint(0, h.laneRadius);
      h.mesh.position.set(pos.x, 0, pos.z);
      h.mesh.rotation.y = 0;
    });
  });
}

// 初期化
renderHorseList();
renderMembers();
requestAnimationFrame(animate);
