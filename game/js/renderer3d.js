// ============================================================================
// IRONBOUND: PROTOCOL ZERO v3.0 -- True 3D Third-Person WebGL Renderer
// Powered by local Three.js r170 (./vendor/three.module.min.js)
// Coordinate map: 2D simulation (x, y) at 10px = 1m -> 3D (x/10, heightY, y/10)
// Safe headless no-op when imported in Node.js >=20 tests.
// ============================================================================

import * as THREE from './vendor/three.module.min.js';

const PX_TO_M = 0.1; // 10px = 1 meter

const BUILTIN_CVD_PALETTES = {
  default: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#F59E0B',
    cyan: '#06B6D4',
    cyanBright: '#22D3EE',
    crimson: '#EF4444',
    emerald: '#10B981',
    violet: '#C084FC',
  },
  deuteranopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#FACC15',
    cyan: '#38BDF8',
    cyanBright: '#7DD3FC',
    crimson: '#EC4899',
    emerald: '#A5F3FC',
    violet: '#E879F9',
  },
  protanopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#EAB308',
    cyan: '#60A5FA',
    cyanBright: '#93C5FD',
    crimson: '#F43F5E',
    emerald: '#C084FC',
    violet: '#F472B6',
  },
  tritanopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#22D3EE',
    cyan: '#2DD4BF',
    cyanBright: '#5EEAD4',
    crimson: '#FB7185',
    emerald: '#A3E635',
    violet: '#FACC15',
  },
};

function getBiomeVisualProfile(stageId = 'tartarus') {
  const id = String(stageId || 'tartarus').toLowerCase();
  if (id === 'helios' || id === 'cryo_catacombs') {
    return { fog: 0x0b1926, lavaHex: 0x22d3ee, lavaCss: '#22d3ee', rimLight: 0x38bdf8, floorTint: 0x162434 };
  }
  if (id === 'meridian_slums' || id === 'syndicate_vault') {
    return { fog: 0x120d1f, lavaHex: 0xd946ef, lavaCss: '#d946ef', rimLight: 0xc084fc, floorTint: 0x181726 };
  }
  if (id === 'aegis' || id === 'shipyard_void' || id === 'kestrel_citadel' || id === 'monolith_spire') {
    return { fog: 0x0c1624, lavaHex: 0xf59e0b, lavaCss: '#f59e0b', rimLight: 0x60a5fa, floorTint: 0x151e2c };
  }
  // Foundry Tartarus, Reactor Abyss, Cosmodrome, Zero Core -> Glowing Molten Foundry!
  return { fog: 0x0d1520, lavaHex: 0xff5a00, lavaCss: '#ff5a00', rimLight: 0xff7b29, floorTint: 0x171f2b };
}

export class TacticalRenderer3D {
  constructor(canvas = null, minimapCanvas = null, palette = null, externalCvdPalettes = null) {
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.miniCtx =
      minimapCanvas && typeof minimapCanvas.getContext === 'function'
        ? minimapCanvas.getContext('2d')
        : null;

    this.cvdCatalog = { ...BUILTIN_CVD_PALETTES, ...(externalCvdPalettes || {}) };
    this.cvdMode = 'default';
    this.palette = { ...BUILTIN_CVD_PALETTES.default, ...(palette || {}) };

    // Backward-compatible 2D camera state for mouse/HUD helpers & tests
    this.camera = {
      x: 1200,
      y: 1200,
      zoom: 1,
      shake: 0,
      shakeScale: 1.0,
      offsetX: 0,
      offsetY: 0,
      pitch: 0.04,
      recoilKick: 0,
    };

    this.fogOfWarEnabled = true;
    this.sonarEnabled = true;
    this.floatingTexts = [];
    this.effects = [];
    this.scorchDecals = [];
    this.acousticRipples = [];
    this.damageIndicators = [];
    this.time = 0;

    // Three.js Runtime State (null in headless Node tests)
    this.webglReady = false;
    this.renderer = null;
    this.scene = null;
    this.threeCamera = null;
    this.worldGroup = null;
    this.entityGroup = null;
    this.vfxGroup = null;
    this.textures = null;
    this.sunLight = null;
    this.muzzleLight = null;
    this.explosionLight = null;
    this.lavaLights = [];
    this.wallMeshes = new Map();
    this.crateMeshes = new Map();
    this.hazardMeshes = [];
    this.operatorMeshes = new Map();
    this.mechMeshes = new Map();
    this.deployableMeshes = new Map();
    this.activeVfxObjects = [];
    this._builtWorldId = null;
    this._walkPhase = new Map();
    this._camPos = null;
    this._camLook = null;

    if (canvas && typeof document !== 'undefined' && typeof window !== 'undefined') {
      this._initThree(canvas);
    }
  }

  _initThree(canvas) {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(canvas.clientWidth || window.innerWidth || 1280, canvas.clientHeight || window.innerHeight || 720, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b121c);
      this.scene.fog = new THREE.FogExp2(0x0d1520, 0.0145);

      const aspect = (canvas.width || 1280) / Math.max(1, canvas.height || 720);
      this.threeCamera = new THREE.PerspectiveCamera(62, aspect, 0.2, 220);

      // Base Studio Lighting
      const hemi = new THREE.HemisphereLight(0x8bb8e8, 0x381e12, 0.92);
      this.scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xdbeafe, 1.45);
      sun.position.set(22, 34, 16);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 110;
      const d = 34;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      this.scene.add(sun);
      this.scene.add(sun.target);
      this.sunLight = sun;

      // Dynamic Muzzle Flash & Explosion Lights
      this.muzzleLight = new THREE.PointLight(0x22d3ee, 0, 14, 2);
      this.scene.add(this.muzzleLight);
      this.explosionLight = new THREE.PointLight(0xff7722, 0, 22, 2);
      this.scene.add(this.explosionLight);

      // 3 Warm Molten Corridor Floor Accent Lights
      for (let i = 0; i < 3; i++) {
        const pl = new THREE.PointLight(0xff6200, 4.5, 28, 1.6);
        pl.position.set(0, 1.2, 0);
        this.scene.add(pl);
        this.lavaLights.push(pl);
      }

      this.worldGroup = new THREE.Group();
      this.entityGroup = new THREE.Group();
      this.vfxGroup = new THREE.Group();
      this.scene.add(this.worldGroup);
      this.scene.add(this.entityGroup);
      this.scene.add(this.vfxGroup);

      this.textures = this._createProceduralTextures();
      this._camPos = new THREE.Vector3(0, 3, 0);
      this._camLook = new THREE.Vector3(10, 1.5, 0);
      this.webglReady = true;
    } catch (_err) {
      this.webglReady = false;
    }
  }

  _createProceduralTextures() {
    // 1. Slatted Steel Floor Grate (512x512 Diffuse + Bump)
    const gCanvas = document.createElement('canvas');
    gCanvas.width = 512;
    gCanvas.height = 512;
    const gctx = gCanvas.getContext('2d');
    gctx.fillStyle = '#0c121c';
    gctx.fillRect(0, 0, 512, 512);
    // Steel framing plates
    gctx.fillStyle = '#1b2433';
    for (let y = 0; y < 512; y += 32) {
      gctx.fillRect(0, y, 512, 18);
      gctx.fillStyle = '#273449';
      gctx.fillRect(0, y, 512, 3);
      gctx.fillStyle = '#1b2433';
    }
    // Cross girders & bolt heads
    gctx.fillStyle = '#243044';
    gctx.fillRect(0, 0, 26, 512);
    gctx.fillRect(243, 0, 26, 512);
    gctx.fillRect(0, 0, 512, 26);
    gctx.fillRect(0, 243, 512, 26);
    gctx.fillStyle = '#475569';
    for (const bx of [13, 256]) {
      for (let by = 16; by < 512; by += 64) {
        gctx.beginPath();
        gctx.arc(bx, by, 4, 0, Math.PI * 2);
        gctx.fill();
      }
    }
    const grateDiffuse = new THREE.CanvasTexture(gCanvas);
    grateDiffuse.wrapS = THREE.RepeatWrapping;
    grateDiffuse.wrapT = THREE.RepeatWrapping;
    grateDiffuse.colorSpace = THREE.SRGBColorSpace;

    // 2. Yellow-Black Diagonal Hazard Stripes (512x512)
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 512;
    hCanvas.height = 512;
    const hctx = hCanvas.getContext('2d');
    hctx.fillStyle = '#11161f';
    hctx.fillRect(0, 0, 512, 512);
    hctx.fillStyle = '#f59e0b';
    for (let i = -512; i < 1024; i += 96) {
      hctx.beginPath();
      hctx.moveTo(i, 0);
      hctx.lineTo(i + 48, 0);
      hctx.lineTo(i - 464, 512);
      hctx.lineTo(i - 512, 512);
      hctx.closePath();
      hctx.fill();
    }
    // Industrial dark trim border
    hctx.strokeStyle = '#0b0e14';
    hctx.lineWidth = 28;
    hctx.strokeRect(0, 0, 512, 512);
    const hazardTex = new THREE.CanvasTexture(hCanvas);
    hazardTex.wrapS = THREE.RepeatWrapping;
    hazardTex.wrapT = THREE.RepeatWrapping;
    hazardTex.colorSpace = THREE.SRGBColorSpace;

    // 3. Riveted Dark Steel Bulkhead Wall (512x512)
    const wCanvas = document.createElement('canvas');
    wCanvas.width = 512;
    wCanvas.height = 512;
    const wctx = wCanvas.getContext('2d');
    wctx.fillStyle = '#161e2b';
    wctx.fillRect(0, 0, 512, 512);
    wctx.strokeStyle = '#0b0f17';
    wctx.lineWidth = 8;
    wctx.strokeRect(8, 8, 240, 240);
    wctx.strokeRect(264, 8, 240, 240);
    wctx.strokeRect(8, 264, 240, 240);
    wctx.strokeRect(264, 264, 240, 240);
    // Horizontal steel conduit rib + amber industrial stripe
    wctx.fillStyle = '#253247';
    wctx.fillRect(0, 240, 512, 32);
    wctx.fillStyle = '#f59e0b';
    wctx.fillRect(0, 468, 512, 16);
    wctx.fillStyle = '#334155';
    for (let rx = 28; rx < 512; rx += 64) {
      for (const ry of [28, 224, 288, 444]) {
        wctx.beginPath();
        wctx.arc(rx, ry, 4, 0, Math.PI * 2);
        wctx.fill();
      }
    }
    const wallTex = new THREE.CanvasTexture(wCanvas);
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.colorSpace = THREE.SRGBColorSpace;

    // 4. Glowing Molten Magma / Energy Channel Texture (512x512)
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 512;
    mCanvas.height = 512;
    const mctx = mCanvas.getContext('2d');
    const grad = mctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#ff4500');
    grad.addColorStop(0.5, '#ff9800');
    grad.addColorStop(1, '#ff3d00');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 512, 512);
    // Dark cooled slag crust fissures
    mctx.fillStyle = 'rgba(30, 12, 6, 0.52)';
    for (let i = 0; i < 42; i++) {
      const fx = ((i * 137) % 480) + 16;
      const fy = ((i * 211) % 480) + 16;
      mctx.fillRect(fx, fy, 44, 14);
    }
    const moltenTex = new THREE.CanvasTexture(mCanvas);
    moltenTex.wrapS = THREE.RepeatWrapping;
    moltenTex.wrapT = THREE.RepeatWrapping;
    moltenTex.colorSpace = THREE.SRGBColorSpace;

    return { grateDiffuse, hazardTex, wallTex, moltenTex };
  }

  // ==========================================================================
  // 3D ARENA WORLD CONSTRUCTION
  // ==========================================================================
  buildWorldScene(world) {
    if (!this.webglReady || !world) return;
    this._builtWorldId = `${world.id}_${world.walls?.length || 0}`;

    // Clear previous world geometry cleanly
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.wallMeshes.clear();
    this.crateMeshes.clear();
    this.hazardMeshes = [];

    const profile = getBiomeVisualProfile(world.id);
    this.scene.background = new THREE.Color(profile.fog);
    this.scene.fog = new THREE.FogExp2(profile.fog, 0.014);
    this.lavaLights.forEach((l) => l.color.setHex(profile.rimLight));

    const ww = (world.width || 2400) * PX_TO_M;
    const wh = (world.height || 2400) * PX_TO_M;

    // 1. Tiled Steel-Grate PBR Floor Plane
    const floorTex = this.textures.grateDiffuse.clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(ww / 4.2, wh / 4.2);

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorTex,
      bumpScale: 0.06,
      color: 0xd0dce8,
      metalness: 0.76,
      roughness: 0.38,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.set(ww * 0.5, 0, wh * 0.5);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    // 2. Recessed Glowing Molten / Energy Floor Channels + Yellow-Black Hazard Trim
    const moltenMat = new THREE.MeshStandardMaterial({
      map: this.textures.moltenTex,
      emissive: new THREE.Color(profile.lavaHex),
      emissiveMap: this.textures.moltenTex,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      map: this.textures.hazardTex,
      metalness: 0.45,
      roughness: 0.5,
    });

    // Twin industrial molten channels flanking the central Foundry corridor
    const channelOffsetsZ = [wh * 0.5 - 12, wh * 0.5 + 12, wh * 0.22, wh * 0.78];
    for (const cz of channelOffsetsZ) {
      const ch = new THREE.Mesh(new THREE.PlaneGeometry(ww - 8, 2.2), moltenMat);
      ch.rotation.x = -Math.PI * 0.5;
      ch.position.set(ww * 0.5, 0.025, cz);
      this.worldGroup.add(ch);
      this.hazardMeshes.push(ch);

      const stripN = new THREE.Mesh(new THREE.PlaneGeometry(ww - 8, 0.45), trimMat);
      stripN.rotation.x = -Math.PI * 0.5;
      stripN.position.set(ww * 0.5, 0.03, cz - 1.35);
      this.worldGroup.add(stripN);

      const stripS = new THREE.Mesh(new THREE.PlaneGeometry(ww - 8, 0.45), trimMat);
      stripS.rotation.x = -Math.PI * 0.5;
      stripS.position.set(ww * 0.5, 0.03, cz + 1.35);
      this.worldGroup.add(stripS);
    }

    // 3. Overhead Industrial Ceiling Truss Arches (Height 8.2m -- Zero Camera Clipping!)
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.82,
      roughness: 0.34,
    });
    const lightBarMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });
    for (let tx = 14; tx < ww - 10; tx += 22) {
      for (const tz of [wh * 0.5, wh * 0.22, wh * 0.78]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 24), trussMat);
        beam.position.set(tx, 8.4, tz);
        this.worldGroup.add(beam);

        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 4.2), lightBarMat);
        lamp.position.set(tx, 7.95, tz);
        this.worldGroup.add(lamp);

        // Side stanchions
        const colA = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.4, 0.85), trussMat);
        colA.position.set(tx, 4.2, tz - 12);
        this.worldGroup.add(colA);
        const colB = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.4, 0.85), trussMat);
        colB.position.set(tx, 4.2, tz + 12);
        this.worldGroup.add(colB);
      }
    }

    // 4. Outer Arena Perimeter Walls
    const perimMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallTex,
      metalness: 0.72,
      roughness: 0.42,
    });
    const perims = [
      [ww * 0.5, 3.5, 0, ww, 7, 1.2],
      [ww * 0.5, 3.5, wh, ww, 7, 1.2],
      [0, 3.5, wh * 0.5, 1.2, 7, wh],
      [ww, 3.5, wh * 0.5, 1.2, 7, wh],
    ];
    for (const [px, py, pz, bw, bh, bd] of perims) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), perimMat);
      m.position.set(px, py, pz);
      this.worldGroup.add(m);
    }

    // 5. 4-Tier Destructible Cover Barricades, Crates & Bulkhead Walls
    const crateMat = new THREE.MeshStandardMaterial({
      map: this.textures.hazardTex,
      metalness: 0.52,
      roughness: 0.45,
    });
    const bulkMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallTex,
      metalness: 0.74,
      roughness: 0.38,
    });

    for (const w of world.walls || []) {
      const bw = Math.max(0.6, w.w * PX_TO_M);
      const bd = Math.max(0.6, w.h * PX_TO_M);
      const tier = w.tier || 2;
      const bh = tier === 1 ? 1.25 : tier === 2 ? 1.55 : tier === 3 ? 3.6 : 5.2;
      const mat = tier <= 2 ? crateMat : bulkMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      mesh.position.set(w.x * PX_TO_M + bw * 0.5, bh * 0.5, w.y * PX_TO_M + bd * 0.5);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
      this.wallMeshes.set(w.id, { mesh, baseH: bh });
    }

    // 6. <2.6m Infantry-Only ZPC Vault Entrance Frames & Spinning Golden Cores
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      metalness: 0.6,
      roughness: 0.25,
    });
    for (const v of world.zpcVaults || []) {
      const vx = (v.w ? v.x + v.w * 0.5 : v.x) * PX_TO_M;
      const vz = (v.h ? v.y + v.h * 0.5 : v.y) * PX_TO_M;
      const vw = (v.w || 180) * PX_TO_M;
      const vd = (v.h || 180) * PX_TO_M;

      // Glowing 2.5m overhead lintel frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(vw, 0.25, vd), new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
        transparent: true,
        opacity: 0.32,
      }));
      frame.position.set(vx, 2.5, vz);
      this.worldGroup.add(frame);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), amberGlowMat);
      core.position.set(vx, 1.45, vz);
      core.userData.spin = true;
      this.worldGroup.add(core);
      this.hazardMeshes.push(core);
    }

    // 7. T-Watt Power Relays
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.3,
    });
    for (const r of world.tWattRelays || []) {
      const rx = (r.x || 0) * PX_TO_M;
      const rz = (r.y || 0) * PX_TO_M;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 4.2, 8), trussMat);
      tower.position.set(rx, 2.1, rz);
      tower.castShadow = true;
      this.worldGroup.add(tower);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.1, 8, 24), cyanGlowMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(rx, 3.6, rz);
      this.worldGroup.add(ring);
    }

    // 8. Extraction Drop-Ship Beacons
    const extractMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    for (const ex of world.extractionZones || []) {
      const exX = (ex.x || 0) * PX_TO_M;
      const exZ = (ex.y || 0) * PX_TO_M;
      const rad = (ex.radius || 85) * PX_TO_M;
      const pad = new THREE.Mesh(new THREE.RingGeometry(rad * 0.72, rad, 24), extractMat);
      pad.rotation.x = -Math.PI * 0.5;
      pad.position.set(exX, 0.06, exZ);
      this.worldGroup.add(pad);

      const beam = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.35, rad * 0.35, 18, 16, 1, true), extractMat);
      beam.position.set(exX, 9, exZ);
      this.worldGroup.add(beam);
    }

    // 9. Stage-Specific Dynamic Hazard Floor Plates
    for (const h of world.hazards || []) {
      if (h.w && h.h) {
        const hw = h.w * PX_TO_M;
        const hd = h.h * PX_TO_M;
        const hm = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), moltenMat);
        hm.rotation.x = -Math.PI * 0.5;
        hm.position.set(h.x * PX_TO_M + hw * 0.5, 0.04, h.y * PX_TO_M + hd * 0.5);
        this.worldGroup.add(hm);
      }
    }
  }

  // ==========================================================================
  // ARTICULATED 3D CHARACTER & MECH MESH FACTORIES
  // ==========================================================================
  _createSoldierMesh(isEnemy = false, isPlayer = false) {
    const group = new THREE.Group();
    const armorColor = isEnemy ? 0x2a1820 : (isPlayer ? 0x2b3648 : 0x223042);
    const accentColor = isEnemy ? 0xef4444 : (isPlayer ? 0xf59e0b : 0x06b6d4);
    const visorColor = isEnemy ? 0xff2a2a : 0x22d3ee;

    const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, metalness: 0.72, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.55 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.5, roughness: 0.4 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: visorColor,
      emissive: visorColor,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });

    // Articulated Legs
    const legGeo = new THREE.BoxGeometry(0.24, 0.78, 0.24);
    const leftLeg = new THREE.Mesh(legGeo, darkMat);
    leftLeg.position.set(0, 0.42, -0.17);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, darkMat);
    rightLeg.position.set(0, 0.42, 0.17);
    rightLeg.castShadow = true;
    group.add(leftLeg, rightLeg);

    // Armored Torso + Chestplate + Tactical Backpack
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.56), armorMat);
    torso.position.set(0, 1.12, 0);
    torso.castShadow = true;
    group.add(torso);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.38), darkMat);
    pack.position.set(-0.3, 1.16, 0);
    group.add(pack);

    // Pack Core Strip
    const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.12), visorMat);
    packGlow.position.set(-0.42, 1.18, 0);
    group.add(packGlow);

    // Amber / Faction Shoulder Pauldrons
    const pauldronGeo = new THREE.BoxGeometry(0.32, 0.24, 0.22);
    const shL = new THREE.Mesh(pauldronGeo, trimMat);
    shL.position.set(0.02, 1.38, -0.36);
    const shR = new THREE.Mesh(pauldronGeo, trimMat);
    shR.position.set(0.02, 1.38, 0.36);
    group.add(shL, shR);

    // Helmet + Glowing Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.32), armorMat);
    head.position.set(0.04, 1.66, 0);
    head.castShadow = true;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.28), visorMat);
    visor.position.set(0.18, 1.67, 0);
    group.add(visor);

    // Two-Handed Sci-Fi Assault Rifle pointing +X
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.1), darkMat);
    rifle.position.set(0.54, 1.14, 0.24);
    rifle.castShadow = true;
    group.add(rifle);

    const barrelGlow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.12), visorMat);
    barrelGlow.position.set(0.74, 1.16, 0.24);
    group.add(barrelGlow);

    // Directional Hard-Light Shield Mesh (visible when Breacher shieldActive!)
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.45, 1.25),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.35 })
    );
    shield.position.set(0.85, 1.0, 0);
    shield.visible = false;
    group.add(shield);

    group.userData = { leftLeg, rightLeg, shield, rifle };
    return group;
  }

  _createMechMesh(isEnemy = false, scale = 1.0) {
    const group = new THREE.Group();
    const bodyCol = isEnemy ? 0x2b1d22 : 0x263447;
    const glowCol = isEnemy ? 0xff2222 : 0xf59e0b;

    const hullMat = new THREE.MeshStandardMaterial({ color: bodyCol, metalness: 0.78, roughness: 0.32 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.68, roughness: 0.48 });
    const stripeMat = new THREE.MeshStandardMaterial({
      map: this.textures?.hazardTex || null,
      color: 0xf59e0b,
      metalness: 0.45,
      roughness: 0.42,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: glowCol,
      emissive: glowCol,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });

    // Heavy Bipedal Hydraulic Legs
    const legGeo = new THREE.BoxGeometry(0.95, 2.2, 0.85);
    const leftLeg = new THREE.Mesh(legGeo, darkMat);
    leftLeg.position.set(0, 1.1, -0.95);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, darkMat);
    rightLeg.position.set(0, 1.1, 0.95);
    rightLeg.castShadow = true;
    group.add(leftLeg, rightLeg);

    // Massive Armored Reactor Torso (Boxy Siege Chassis)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.2, 2.55), hullMat);
    torso.position.set(0, 3.3, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    // Yellow-Black Striped Shoulder Armor Pods
    const shL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.85), stripeMat);
    shL.position.set(0.1, 4.45, -1.55);
    shL.castShadow = true;
    const shR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.85), stripeMat);
    shR.position.set(0.1, 4.45, 1.55);
    shR.castShadow = true;
    group.add(shL, shR);

    // Glowing Red/Amber Optical Visor + Chest Reactor Core
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 1.45), glowMat);
    visor.position.set(1.18, 3.75, 0);
    group.add(visor);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
    core.position.set(1.16, 2.95, 0);
    group.add(core);

    // Twin Heavy Rotary Autocannon Arms pointing +X
    const gunGeo = new THREE.CylinderGeometry(0.18, 0.22, 2.6, 8);
    gunGeo.rotateZ(Math.PI * 0.5);
    const armL = new THREE.Mesh(gunGeo, darkMat);
    armL.position.set(1.55, 3.15, -1.65);
    armL.castShadow = true;
    const armR = new THREE.Mesh(gunGeo, darkMat);
    armR.position.set(1.55, 3.15, 1.65);
    armR.castShadow = true;
    group.add(armL, armR);

    const tipGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const tipL = new THREE.Mesh(tipGeo, glowMat);
    tipL.position.set(2.85, 3.15, -1.65);
    const tipR = new THREE.Mesh(tipGeo, glowMat);
    tipR.position.set(2.85, 3.15, 1.65);
    group.add(tipL, tipR);

    group.scale.setScalar(scale);
    group.userData = { leftLeg, rightLeg };
    return group;
  }

  // ==========================================================================
  // PUBLIC API (BACKWARD-COMPATIBLE WITH 2D RENDERER & NODE TESTS)
  // ==========================================================================
  setCvdMode(mode = 'default') {
    const key = String(mode || 'default').toLowerCase();
    this.cvdMode = this.cvdCatalog[key] ? key : 'default';
    const selected = this.cvdCatalog[this.cvdMode] || BUILTIN_CVD_PALETTES.default;
    this.palette = {
      ...BUILTIN_CVD_PALETTES.default,
      ...selected,
      cyanBright: selected.cyanBright || selected.cyan || '#22D3EE',
      violet: selected.violet || '#C084FC',
    };
    return this.palette;
  }

  setShakeScale(scale = 1.0) {
    this.camera.shakeScale = Math.max(0, Math.min(1.5, Number(scale) || 0));
  }

  resize(width, height) {
    const w = Math.max(640, Math.floor(width));
    const h = Math.max(360, Math.floor(height));
    if (this.canvas) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.webglReady && this.renderer && this.threeCamera) {
      this.renderer.setSize(w, h, false);
      this.threeCamera.aspect = w / h;
      this.threeCamera.updateProjectionMatrix();
    }
  }

  addShake(amount = 6) {
    this.camera.shake = Math.min(26, this.camera.shake + amount * this.camera.shakeScale);
    this.camera.recoilKick = Math.min(0.45, this.camera.recoilKick + amount * 0.02);
  }

  addScorch(x, y, radius = 32, kind = 'blast') {
    this.scorchDecals.push({ x, y, radius, kind, alpha: 0.55 });
    if (this.scorchDecals.length > 60) this.scorchDecals.shift();
  }

  addDamageIndicator(fromWorldX, fromWorldY) {
    this.damageIndicators.push({ x: fromWorldX, y: fromWorldY, life: 0.85, maxLife: 0.85 });
  }

  addFloatingText(x, y, text, color = null, duration = 0.95) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color: color || this.palette.amber,
      life: duration,
      maxLife: duration,
    });
  }

  addEffect(effect) {
    this.effects.push({
      type: effect.type || 'ring',
      x: effect.x || 0,
      y: effect.y || 0,
      x2: effect.x2 ?? effect.x ?? 0,
      y2: effect.y2 ?? effect.y ?? 0,
      points: Array.isArray(effect.points) ? effect.points : null,
      radius: effect.radius || 60,
      color: effect.color || this.palette.amber,
      life: effect.duration || 0.45,
      maxLife: effect.duration || 0.45,
    });
    if (this.webglReady && this.explosionLight && (effect.type === 'orbital' || effect.type === 'vortex')) {
      this.explosionLight.position.set((effect.x || 0) * PX_TO_M, 2.2, (effect.y || 0) * PX_TO_M);
      this.explosionLight.intensity = 18;
    }
  }

  updateCamera(targetX, targetY, dt, worldWidth = 2400, worldHeight = 2400) {
    this.time += dt;
    const lerp = Math.min(1, dt * 10);
    this.camera.x += (targetX - this.camera.x) * lerp;
    this.camera.y += (targetY - this.camera.y) * lerp;
    this.camera.x = Math.max(80, Math.min(worldWidth - 80, this.camera.x));
    this.camera.y = Math.max(80, Math.min(worldHeight - 80, this.camera.y));

    if (this.camera.shake > 0.08) {
      this.camera.offsetX = (Math.random() - 0.5) * 0.25 * this.camera.shake;
      this.camera.offsetY = (Math.random() - 0.5) * 0.25 * this.camera.shake;
      this.camera.shake *= Math.pow(0.03, dt);
    } else {
      this.camera.shake = 0;
      this.camera.offsetX = 0;
      this.camera.offsetY = 0;
    }
    this.camera.recoilKick *= Math.pow(0.01, dt);

    if (this.muzzleLight) this.muzzleLight.intensity *= Math.pow(0.001, dt);
    if (this.explosionLight) this.explosionLight.intensity *= Math.pow(0.02, dt);

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].life -= dt;
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].life -= dt;
      if (this.damageIndicators[i].life <= 0) this.damageIndicators.splice(i, 1);
    }
  }

  screenToWorld(screenX, screenY) {
    const w = this.canvas ? this.canvas.width : 1280;
    const h = this.canvas ? this.canvas.height : 720;
    return {
      x: (screenX - w * 0.5) / this.camera.zoom + this.camera.x,
      y: (screenY - h * 0.5) / this.camera.zoom + this.camera.y,
    };
  }

  worldToScreen(worldX, worldY) {
    const w = this.canvas ? this.canvas.width : 1280;
    const h = this.canvas ? this.canvas.height : 720;
    return {
      x: (worldX - this.camera.x) * this.camera.zoom + w * 0.5,
      y: (worldY - this.camera.y) * this.camera.zoom + h * 0.5,
    };
  }

  isTargetVisibleToSquad(target, world, squad = [], visionRadiusPx = 760) {
    if (!this.fogOfWarEnabled || !world || !target) return true;
    if (
      target.painted ||
      target.revealed ||
      target.statusEffects?.laserPaintedTimer > 0 ||
      target.statusEffects?.painted > 0
    ) {
      return true;
    }
    const observers = squad.filter((s) => s && s.alive !== false);
    if (observers.length === 0) return true;
    if (typeof world.isPointVisibleToSquad === 'function') {
      return Boolean(world.isPointVisibleToSquad(target.x, target.y, observers, visionRadiusPx));
    }
    return true;
  }

  // ==========================================================================
  // PER-FRAME 3D SYNC & RENDER
  // ==========================================================================
  render(state) {
    if (!state) return;
    const {
      world,
      player,
      squad = [],
      enemies = [],
      mechs = [],
      ballistics,
      adsZoom = false,
      pitch = 0,
    } = state;

    if (this.webglReady && world) {
      const worldKey = `${world.id}_${world.walls?.length || 0}`;
      if (this._builtWorldId !== worldKey) {
        this.buildWorldScene(world);
      }

      // Animate molten texture scroll & spinning vault cores
      if (this.textures?.moltenTex) {
        this.textures.moltenTex.offset.x = (this.time * 0.06) % 1;
      }
      for (const hm of this.hazardMeshes) {
        if (hm.userData?.spin) {
          hm.rotation.y = this.time * 2.1;
          hm.position.y = 1.45 + Math.sin(this.time * 3) * 0.16;
        }
      }

      // Sync destructible wall destruction
      for (const w of world.walls || []) {
        const entry = this.wallMeshes.get(w.id);
        if (entry) {
          entry.mesh.visible = !(w.destroyed || (w.destructible && w.hp <= 0));
        }
      }

      this._syncLootCrates(world);
      this._syncOperators(squad, false, player);
      this._syncOperators(enemies, true, player);
      this._syncMechs(mechs);
      this._syncVfx(ballistics, player);
      this._updateOverTheShoulderCamera(player, mechs, adsZoom, pitch);

      this.renderer.render(this.scene, this.threeCamera);
    }

    this.renderMinimap(state, enemies);
  }

  _updateOverTheShoulderCamera(player, mechs, adsZoom, pitch = 0) {
    if (!player || !this.threeCamera) return;
    const pilotedMech = player.inMechId
      ? (mechs || []).find((m) => m && m.id === player.inMechId && m.alive)
      : null;

    const anchor = pilotedMech || player;
    const ax = anchor.x * PX_TO_M;
    const az = anchor.y * PX_TO_M;
    const yaw = anchor.angle || 0;

    const fwdX = Math.cos(yaw);
    const fwdZ = Math.sin(yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const dist = pilotedMech ? 8.4 : (adsZoom ? 3.2 : 5.5);
    const height = pilotedMech ? 4.5 : (adsZoom ? 2.15 : 2.65);
    const shoulder = pilotedMech ? 1.35 : (adsZoom ? 0.68 : 0.88);

    const speed = Math.hypot(anchor.vx || 0, anchor.vy || 0);
    const bob = speed > 10 ? Math.sin(this.time * 11) * 0.055 : 0;

    const desiredX = ax - fwdX * (dist + this.camera.recoilKick) + rightX * shoulder + this.camera.offsetX * 0.12;
    const desiredY = height + bob + this.camera.offsetY * 0.1;
    const desiredZ = az - fwdZ * (dist + this.camera.recoilKick) + rightZ * shoulder;

    this._camPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), 0.24);
    this.threeCamera.position.copy(this._camPos);

    const lookDist = 30;
    const lookY = (pilotedMech ? 2.8 : 1.55) + Math.max(-0.35, Math.min(0.32, pitch)) * 12;
    const targetVec = new THREE.Vector3(
      ax + fwdX * lookDist + rightX * 0.35,
      lookY,
      az + fwdZ * lookDist + rightZ * 0.35
    );
    this._camLook.lerp(targetVec, 0.35);
    this.threeCamera.lookAt(this._camLook);

    const targetFov = adsZoom ? 44 : (pilotedMech ? 66 : 62);
    if (Math.abs(this.threeCamera.fov - targetFov) > 0.2) {
      this.threeCamera.fov += (targetFov - this.threeCamera.fov) * 0.2;
      this.threeCamera.updateProjectionMatrix();
    }

    // Keep shadow directional light & warm floor lights centered around the player
    if (this.sunLight) {
      this.sunLight.position.set(ax + 18, 32, az + 14);
      this.sunLight.target.position.set(ax, 0, az);
      this.sunLight.target.updateMatrixWorld();
    }
    for (let i = 0; i < this.lavaLights.length; i++) {
      const ahead = (i + 1) * 11;
      this.lavaLights[i].position.set(ax + fwdX * ahead, 1.3, az + fwdZ * ahead);
    }
  }

  _syncLootCrates(world) {
    const crates = (world && (world.lootCrates || world.contrabandCrates)) || [];
    const seen = new Set();
    for (const c of crates) {
      if (!c || c.looted || c.pickedUp || c.alive === false) continue;
      const id = c.id || `${c.x}_${c.y}`;
      seen.add(id);
      let mesh = this.crateMeshes.get(id);
      if (!mesh) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: 0xa855f7,
          emissiveIntensity: 1.5,
          metalness: 0.5,
          roughness: 0.25,
        });
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.65), mat);
        this.worldGroup.add(mesh);
        this.crateMeshes.set(id, mesh);
      }
      mesh.position.set(c.x * PX_TO_M, 0.75 + Math.sin(this.time * 4) * 0.14, c.y * PX_TO_M);
      mesh.rotation.y = this.time * 1.8;
    }
    for (const [id, mesh] of this.crateMeshes.entries()) {
      if (!seen.has(id)) {
        this.worldGroup.remove(mesh);
        this.crateMeshes.delete(id);
      }
    }
  }

  _syncOperators(list, isEnemy, player) {
    const prefix = isEnemy ? 'E_' : 'A_';
    const seen = new Set();

    for (const op of list || []) {
      if (!op || op.alive === false || op.inMechId) continue;
      const key = `${prefix}${op.id}`;
      seen.add(key);

      let mesh = this.operatorMeshes.get(key);
      if (!mesh) {
        const isBoss = Boolean(op.isBoss);
        mesh = isBoss
          ? this._createMechMesh(true, 1.15)
          : this._createSoldierMesh(isEnemy, Boolean(player && op.id === player.id));
        this.entityGroup.add(mesh);
        this.operatorMeshes.set(key, mesh);
      }

      mesh.position.set(op.x * PX_TO_M, 0, op.y * PX_TO_M);
      mesh.rotation.y = -(op.angle || 0);

      // Walk leg swing animation
      const spd = Math.hypot(op.vx || 0, op.vy || 0);
      const prevPhase = this._walkPhase.get(key) || 0;
      const nextPhase = spd > 4 ? prevPhase + 0.18 : prevPhase * 0.85;
      this._walkPhase.set(key, nextPhase);
      if (mesh.userData?.leftLeg && mesh.userData?.rightLeg) {
        const swing = spd > 4 ? Math.sin(nextPhase) * 0.45 : 0;
        mesh.userData.leftLeg.rotation.z = swing;
        mesh.userData.rightLeg.rotation.z = -swing;
      }
      if (mesh.userData?.shield) {
        mesh.userData.shield.visible = Boolean(op.shieldActive || op.statusEffects?.shield > 0);
      }
    }

    for (const [key, mesh] of this.operatorMeshes.entries()) {
      if (key.startsWith(prefix) && !seen.has(key)) {
        this.entityGroup.remove(mesh);
        this.operatorMeshes.delete(key);
      }
    }
  }

  _syncMechs(mechs) {
    const seen = new Set();
    for (const m of mechs || []) {
      if (!m || m.alive === false || m.hp <= 0) continue;
      const key = m.id;
      seen.add(key);

      let mesh = this.mechMeshes.get(key);
      if (!mesh) {
        const isEnemy = (m.hijackedTeam || m.team) !== 'PLAYER';
        const scale = m.frameType === 'GOLIATH' ? 0.35 : m.frameType === 'STRIDER' ? 0.82 : 1.0;
        mesh = this._createMechMesh(isEnemy, scale);
        this.entityGroup.add(mesh);
        this.mechMeshes.set(key, mesh);
      }

      mesh.position.set(m.x * PX_TO_M, 0, m.y * PX_TO_M);
      mesh.rotation.y = -(m.angle || 0);

      const spd = Math.hypot(m.vx || 0, m.vy || 0);
      const prevPhase = this._walkPhase.get(key) || 0;
      const nextPhase = spd > 4 ? prevPhase + 0.14 : prevPhase * 0.85;
      this._walkPhase.set(key, nextPhase);
      if (mesh.userData?.leftLeg && mesh.userData?.rightLeg) {
        const swing = spd > 4 ? Math.sin(nextPhase) * 0.32 : 0;
        mesh.userData.leftLeg.rotation.z = swing;
        mesh.userData.rightLeg.rotation.z = -swing;
      }
    }

    for (const [key, mesh] of this.mechMeshes.entries()) {
      if (!seen.has(key)) {
        this.entityGroup.remove(mesh);
        this.mechMeshes.delete(key);
      }
    }
  }

  _syncVfx(ballistics, player) {
    // Clear ephemeral frame VFX meshes
    while (this.vfxGroup.children.length > 0) {
      const child = this.vfxGroup.children[0];
      this.vfxGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }

    if (ballistics) {
      // 3D Glowing Laser Tracer Beams (Hitscan & Ricochets)
      for (const t of ballistics.traces || []) {
        const p1 = new THREE.Vector3(t.x1 * PX_TO_M, 1.35, t.y1 * PX_TO_M);
        const p2 = new THREE.Vector3(t.x2 * PX_TO_M, 1.35, t.y2 * PX_TO_M);
        const dist = p1.distanceTo(p2);
        if (dist < 0.05) continue;
        const isEnemy = t.team === 'ENEMY' || t.team === 'enemy' || t.team === 'SWARM' || String(t.team || '').startsWith('KESTREL');
        const hex = t.color ? new THREE.Color(t.color) : new THREE.Color(isEnemy ? 0xef4444 : 0x22d3ee);
        const geo = new THREE.CylinderGeometry(0.055, 0.055, dist, 6);
        const mat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
        });
        const beam = new THREE.Mesh(geo, mat);
        beam.position.copy(p1).add(p2).multiplyScalar(0.5);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        this.vfxGroup.add(beam);

        if (!isEnemy && player && this.muzzleLight) {
          this.muzzleLight.color.setHex(0x22d3ee);
          this.muzzleLight.position.copy(p1);
          this.muzzleLight.intensity = 7;
        }
      }

      // 3D Ballistic Projectiles (>25m)
      for (const p of ballistics.projectiles || []) {
        const isEnemy = p.team !== 'PLAYER' && p.team !== 'player';
        const geo = new THREE.SphereGeometry(isEnemy ? 0.16 : 0.14, 6, 6);
        const mat = new THREE.MeshBasicMaterial({
          color: p.isExotic ? 0xc084fc : (isEnemy ? 0xff3b3b : 0x22d3ee),
          blending: THREE.AdditiveBlending,
        });
        const bolt = new THREE.Mesh(geo, mat);
        bolt.position.set(p.x * PX_TO_M, 1.35, p.y * PX_TO_M);
        this.vfxGroup.add(bolt);
      }

      // 3D Sparks
      for (const sp of ballistics.sparks || []) {
        const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
        const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, blending: THREE.AdditiveBlending });
        const spark = new THREE.Mesh(geo, mat);
        spark.position.set((sp.x || 0) * PX_TO_M, 1.15, (sp.y || 0) * PX_TO_M);
        this.vfxGroup.add(spark);
      }

      // Exotic Singularity Vortex Spheres
      for (const vf of ballistics.vortexFields || []) {
        const geo = new THREE.SphereGeometry((vf.radius || 100) * PX_TO_M * 0.35, 14, 14);
        const mat = new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          wireframe: true,
          transparent: true,
          opacity: 0.7,
        });
        const sph = new THREE.Mesh(geo, mat);
        sph.position.set((vf.x || 0) * PX_TO_M, 1.5, (vf.y || 0) * PX_TO_M);
        this.vfxGroup.add(sph);
      }
    }

    // 3D Orbital Sky-Column Beams & Shockwave Rings
    for (const e of this.effects) {
      const t = 1 - Math.max(0, e.life / e.maxLife);
      const ex = (e.x || 0) * PX_TO_M;
      const ez = (e.y || 0) * PX_TO_M;
      if (e.type === 'orbital') {
        const geo = new THREE.CylinderGeometry(1.4 * (1 - t * 0.5), 1.8 * (1 - t * 0.5), 36, 12);
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: Math.max(0, 0.85 * (1 - t)),
          blending: THREE.AdditiveBlending,
        });
        const col = new THREE.Mesh(geo, mat);
        col.position.set(ex, 18, ez);
        this.vfxGroup.add(col);
      } else {
        const rad = Math.max(0.5, (e.radius || 60) * PX_TO_M * (0.25 + 0.75 * t));
        const geo = new THREE.RingGeometry(rad * 0.82, rad, 24);
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(e.color || '#22d3ee'),
          transparent: true,
          opacity: Math.max(0, 0.75 * (1 - t)),
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(geo, mat);
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(ex, 0.12, ez);
        this.vfxGroup.add(ring);
      }
    }
  }

  // ==========================================================================
  // COMPACT CORNER 2D TACTICAL RADAR MINIMAP
  // ==========================================================================
  renderMinimap(state, visibleEnemies = null) {
    if (!this.miniCtx || !this.minimapCanvas || !state || !state.world) return;
    const ctx = this.miniCtx;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;
    const world = state.world;
    const sx = mw / (world.width || 2400);
    const sy = mh / (world.height || 2400);

    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, mw, mh);

    ctx.fillStyle = '#1E293B';
    for (const w of world.walls || []) {
      if (w.destroyed || (w.destructible && w.hp <= 0)) continue;
      ctx.fillRect(w.x * sx, w.y * sy, Math.max(1.5, w.w * sx), Math.max(1.5, w.h * sy));
    }

    ctx.fillStyle = this.palette.amber;
    for (const v of world.zpcVaults || []) {
      const vx = (v.w ? v.x + v.w * 0.5 : v.x) * sx;
      const vy = (v.h ? v.y + v.h * 0.5 : v.y) * sy;
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
    }

    ctx.strokeStyle = this.palette.emerald;
    ctx.lineWidth = 1.5;
    for (const ex of world.extractionZones || []) {
      ctx.beginPath();
      ctx.arc(ex.x * sx, ex.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const enemySet = visibleEnemies || (state.enemies || []);
    ctx.fillStyle = this.palette.crimson;
    for (const e of enemySet) {
      if (!e || e.alive === false) continue;
      const sz = e.isBoss ? 6 : 3;
      ctx.fillRect(e.x * sx - sz * 0.5, e.y * sy - sz * 0.5, sz, sz);
    }

    ctx.strokeStyle = this.palette.amber;
    for (const m of state.mechs || []) {
      if (!m || m.alive === false) continue;
      ctx.strokeRect(m.x * sx - 3.5, m.y * sy - 3.5, 7, 7);
    }

    for (const s of state.squad || []) {
      if (!s || s.alive === false) continue;
      const isPlayer = state.player && s.id === state.player.id;
      ctx.fillStyle = isPlayer ? '#FFFFFF' : this.palette.cyanBright;
      ctx.beginPath();
      ctx.arc(s.x * sx, s.y * sy, isPlayer ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (isPlayer) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x * sx, s.y * sy);
        ctx.lineTo(s.x * sx + Math.cos(s.angle || 0) * 10, s.y * sy + Math.sin(s.angle || 0) * 10);
        ctx.stroke();
      }
    }
  }
}
