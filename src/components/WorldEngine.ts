import * as THREE from 'three';

// A lightweight, high-performance pseudo-random 2D Noise algorithm
// using fractal Brownian motion (fBm) for beautiful landscape ridges.
export class NoiseGenerator {
  private seed: number;

  constructor(seed = 42) {
    this.seed = seed;
  }

  // Linear congruential generator style hash
  private hash(x: number, z: number): number {
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453123;
    return h - Math.floor(h);
  }

  // 2D bilinear-interpolated smooth noise
  public noise(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;

    // Smoothstep interpolation curves
    const ux = fx * fx * (3.0 - 2.0 * fx);
    const uz = fz * fz * (3.0 - 2.0 * fz);

    const a = this.hash(ix, iz);
    const b = this.hash(ix + 1, iz);
    const c = this.hash(ix, iz + 1);
    const d = this.hash(ix + 1, iz + 1);

    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(a, b, ux),
      THREE.MathUtils.lerp(c, d, ux),
      uz
    );
  }

  // Fractal brownian motion: stack octaves for detail
  public fbm(x: number, z: number, octaves = 4): number {
    let value = 0.0;
    let amplitude = 1.0;
    let frequency = 0.015;
    let maxValue = 0.0;

    for (let i = 0; i < octaves; i++) {
      value += this.noise(x * frequency, z * frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= 0.45;
      frequency *= 2.1;
    }

    return value / maxValue;
  }
}

// Global noise instance
const noiseGen = new NoiseGenerator();

/**
 * Calculates height map elevation at any coordinate (X, Z).
 * Extremely helpful for local physics, hover, and drone distance checks.
 * Modified to support high mountain ridges, deep coastal waters, and urban center bases.
 */
export function getTerrainHeight(x: number, z: number): number {
  const baseNoise = noiseGen.fbm(x, z, 4);
  const distFromCenter = Math.sqrt(x * x + z * z);
  let terrainVal = baseNoise * 45; // base peak amplitude 45m

  // 1. Southeast Mountains Sector (x > 80, z < -80)
  // Elevates terrain into dramatic rocky snowy peaks up to ~110m
  if (x > 80 && z < -80) {
    const mountainFactor = Math.min(1.0, ((x - 80) * (-80 - z)) / 4500);
    terrainVal += baseNoise * 65 * mountainFactor;
  }

  // 2. Southwest Deep Ocean Sector (x < -80, z > 80)
  // Submerges terrain below sea level (Y=3.2m) to create deep oceanic bays
  if (x < -80 && z > 80) {
    const seaFactor = Math.min(1.0, ((-80 - x) * (z - 80)) / 4000);
    terrainVal = THREE.MathUtils.lerp(terrainVal, 1.0, seaFactor);
  }

  // 3. Northeast City Plain (x: 90 to 240, z: -140 to 40)
  // High-density skyscrapers sit on a flat urban development concrete plaza 
  if (x > 90 && x < 230 && z > -140 && z < 40) {
    terrainVal = THREE.MathUtils.lerp(terrainVal, 6.0, 0.85);
  }

  // Valley restriction around home camp (0,0) - radius 45m - keeps runway clean and flat
  const valleyGrip = Math.max(0, Math.min(1, (distFromCenter - 45) / 185));
  terrainVal = terrainVal * valleyGrip;

  // Ocean floor baseline clip (prevent extreme drops elsewhere)
  if (terrainVal < 1.8 && !(x < -80 && z > 80)) {
    return terrainVal * 0.4;
  }
  return terrainVal;
}

// Generate height colors for Vertex Coloring with ocean bed and snowy caps
export function getColorForHeight(height: number): THREE.Color {
  const color = new THREE.Color();
  if (height < 2.0) {
    color.setHex(0x192736); // Submarine dark teal sea-bed
  } else if (height < 3.4) {
    color.setHex(0xefdca3); // Lucid sandy beach shores
  } else if (height < 15.0) {
    // Meadows and woodlands (rich low-poly flora greens)
    color.setHSL(0.35, 0.45, 0.28 + (height / 15.0) * 0.08);
  } else if (height < 32.0) {
    // Highlands and steep crags (stony gray brown tones)
    const t = (height - 15.0) / 17.0;
    color.lerpColors(new THREE.Color(0x355e3b), new THREE.Color(0x6e625a), t);
  } else {
    // Alpine Snowy Peaks
    const t = Math.min(1.0, (height - 32.0) / 45.0);
    color.lerpColors(new THREE.Color(0x6e625a), new THREE.Color(0xfffefe), t);
  }
  return color;
}

export interface WorldObjects {
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  windmills: { turbine: THREE.Group; blades: THREE.Mesh }[];
  checkpointRings: { id: string; group: THREE.Group; ringMesh: THREE.Mesh; light: THREE.PointLight }[];
  landingPads: { id: string; mesh: THREE.Mesh; name: string }[];
  sceneryGroup: THREE.Group;
}

/**
 * Creates the entire AeroPoly Earth 3D environment:
 * - Displaced terrain grid
 * - Water plane
 * - Animated windmills
 * - Checkpoint rings
 * - Static landscape objects (pine trees, mountains, ruins, and trees)
 */
export function createWorld(
  worldSize = 800,
  segments = 120
): WorldObjects {
  const container = new THREE.Group();
  
  // 1. TERRAIN SYSTEM
  const geo = new THREE.PlaneGeometry(worldSize, worldSize, segments, segments);
  geo.rotateX(-Math.PI / 2); // laying down
  
  const posArr = geo.attributes.position;
  const colors: number[] = [];

  for (let i = 0; i < posArr.count; i++) {
    const x = posArr.getX(i);
    const z = posArr.getZ(i);
    const y = getTerrainHeight(x, z);
    posArr.setY(i, y);

    // Apply color based on height
    const vColor = getColorForHeight(y);
    colors.push(vColor.r, vColor.g, vColor.b);
  }

  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.castShadow = true;
  terrainMesh.receiveShadow = true;
  container.add(terrainMesh);

  // 2. TRANSLUCENT WATER PLANE (ocean level Y = 3.2m)
  const waterGeo = new THREE.PlaneGeometry(worldSize, worldSize);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3182ce,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.8,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 3.2;
  waterMesh.receiveShadow = true;
  container.add(waterMesh);

  // 3. SECNERY STORAGE Groups
  const sceneryGroup = new THREE.Group();
  container.add(sceneryGroup);

  const windmills: { turbine: THREE.Group; blades: THREE.Mesh }[] = [];
  const checkpointRings: { id: string; group: THREE.Group; ringMesh: THREE.Mesh; light: THREE.PointLight }[] = [];
  const landingPads: { id: string; mesh: THREE.Mesh; name: string }[] = [];

  // Material helpers for scenery
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3728, flatShading: true });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x276749, flatShading: true });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x718096, flatShading: true });
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, metalness: 0.7, roughness: 0.2, flatShading: true });

  // 4. GENERATING LAND LANDMARKS, TREES, AND WIND TURBINES
  // Spawn obstacles at structured, repeatable spots across map so that user always has terrain objects
  const objCount = 280;
  for (let i = 0; i < objCount; i++) {
    // Distribute randomly matching world size, staying out of initial (0,0) core zone
    const angle = i * 2.39996; // Golden angle
    const radius = Math.sqrt(i) * 22 + 15; // Spiral expansion
    
    if (radius > worldSize / 2 - 15) continue;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);

    if (y < 3.3) continue; // Skip underwater points

    // Alternate scenery type
    const category = i % 10;

    if (category < 5) {
      // --- LOW-POLY PINE TREES ---
      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      
      const trunkHeight = 0.5 + Math.random() * 0.4;
      const trunkGeo = new THREE.CylinderGeometry(0.08, 0.15, trunkHeight, 5);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = trunkHeight / 2;
      tree.add(trunk);

      const fLevels = 2 + Math.floor(Math.random() * 2);
      for (let l = 0; l < fLevels; l++) {
        const rad = 0.65 - l * 0.15;
        const h = 0.7 + l * 0.2;
        const folGeo = new THREE.ConeGeometry(rad, h, 5);
        const fol = new THREE.Mesh(folGeo, foliageMat);
        fol.position.y = trunkHeight + (l * 0.4) + (h / 2);
        tree.add(fol);
      }
      
      const scale = 0.8 + Math.random() * 0.6;
      tree.scale.set(scale, scale, scale);
      sceneryGroup.add(tree);

    } else if (category === 5 || category === 6) {
      // --- MONUMENTAL CRAGGED ROCKS ---
      const rockGeo = new THREE.DodecahedronGeometry(1.5 + Math.random() * 2, 0);
      const rock = new THREE.Mesh(rockGeo, stoneMat);
      rock.position.set(x, y - 0.4, z);
      rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      rock.scale.set(1, 0.4 + Math.random(), 1);
      sceneryGroup.add(rock);

    } else if (category === 7) {
      // --- WIND POWER GENERATOR (TALL WIND TURBINE) ---
      const turbineGroup = new THREE.Group();
      turbineGroup.position.set(x, y, z);

      // Tower pylon
      const towerHeight = 15 + Math.random() * 8;
      const towerGeo = new THREE.CylinderGeometry(0.3, 0.6, towerHeight, 6);
      const tower = new THREE.Mesh(towerGeo, pylonMat);
      tower.position.y = towerHeight / 2;
      turbineGroup.add(tower);

      // Hub capsule
      const hubGeo = new THREE.BoxGeometry(0.8, 0.8, 1.4);
      const hub = new THREE.Mesh(hubGeo, pylonMat);
      hub.position.set(0, towerHeight + 0.4, 0.2);
      turbineGroup.add(hub);

      // Rotating blades group (nose cap + 3 blades)
      const spinnerGroup = new THREE.Group();
      spinnerGroup.position.set(0, towerHeight + 0.4, 1.0);

      // nose cap cone
      const coneGeo = new THREE.ConeGeometry(0.3, 0.5, 6);
      coneGeo.rotateX(Math.PI / 2);
      const nose = new THREE.Mesh(coneGeo, pylonMat);
      spinnerGroup.add(nose);

      // 3 Blades
      const bladeLength = 7.0;
      for (let b = 0; b < 3; b++) {
        const bladeGeo = new THREE.BoxGeometry(0.25, bladeLength, 0.05);
        // offset center
        bladeGeo.translate(0, bladeLength / 2, 0);
        const bladeMesh = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.1,
          flatShading: true,
        }));
        bladeMesh.rotation.z = (b * Math.PI * 2) / 3;
        spinnerGroup.add(bladeMesh);
      }

      turbineGroup.add(spinnerGroup);
      sceneryGroup.add(turbineGroup);

      // Save references so we can animate the blades rotor in flight update loop
      windmills.push({
        turbine: turbineGroup,
        blades: spinnerGroup as any,
      });

    } else if (category === 8) {
      // --- COLLIDABLE WIRE TRANSMISSION PYLON ---
      const pylon = new THREE.Group();
      pylon.position.set(x, y, z);

      const pHeight = 22;
      // Main scaffold tube
      const frameGeo = new THREE.CylinderGeometry(0.15, 0.8, pHeight, 4);
      const frame = new THREE.Mesh(frameGeo, pylonMat);
      frame.position.y = pHeight / 2;
      pylon.add(frame);

      // Cross arm trusses
      for (let h = 0.4; h < 0.9; h += 0.2) {
        const armW = 5 - (h * 2);
        const truss = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.25, 0.25), pylonMat);
        truss.position.set(0, pHeight * h, 0);
        pylon.add(truss);
      }

      sceneryGroup.add(pylon);
    }
  }

  // 4b. PROCEDURAL SKY-METROPOLIS CITY BUILDINGS (X: 90 to 230, Z: -140 to 40)
  // Generates massive architectural skyscrapers, futuristic pillars, and neon corporate towers
  const cityBuildingGroup = new THREE.Group();
  sceneryGroup.add(cityBuildingGroup);

  const cityBuildingCount = 24;
  const buildingMat = new THREE.MeshStandardMaterial({
    color: 0x181c25,
    roughness: 0.2,
    metalness: 0.8,
    flatShading: true,
  });

  const cityXStart = 100;
  const cityXEnd = 220;
  const cityZStart = -130;
  const cityZEnd = 30;

  // Track standard landing pad positions to prevent building overlapping/spawning on top of them
  const padsToCheck = [
    { x: 120, z: -150 },
    { x: 180, z: 120 },
    { x: -160, z: -60 },
    { x: -80, z: 190 },
    { x: 0, z: -10 }
  ];

  for (let b = 0; b < cityBuildingCount; b++) {
    const bx = cityXStart + Math.random() * (cityXEnd - cityXStart);
    const bz = cityZStart + Math.random() * (cityZEnd - cityZStart);

    // Skip spawning if too close to any landing pad or origin camp
    let tooClose = false;
    for (const pad of padsToCheck) {
      const dist = Math.sqrt((bx - pad.x) ** 2 + (bz - pad.z) ** 2);
      if (dist < 18) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const by = getTerrainHeight(bx, bz);
    const bHeight = 30 + Math.random() * 55; // Heights between 30m and 85m
    const bWidth = 8 + Math.random() * 8;
    const bLength = 8 + Math.random() * 8;

    const bG = new THREE.Group();
    bG.position.set(bx, by, bz);

    // Main tower volume
    const bGeo = new THREE.BoxGeometry(bWidth, bHeight, bLength);
    const bMesh = new THREE.Mesh(bGeo, buildingMat);
    bMesh.position.y = bHeight / 2;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    bG.add(bMesh);

    // Glowing corporate sign status band at the top
    const neonTrimColor = b % 3 === 0 ? 0x00ffcc : b % 3 === 1 ? 0xff385c : 0x0088ff;
    const neonTrimGeo = new THREE.BoxGeometry(bWidth + 0.3, 1.2, bLength + 0.3);
    const neonTrimMat = new THREE.MeshBasicMaterial({ color: neonTrimColor });
    const neonTrim = new THREE.Mesh(neonTrimGeo, neonTrimMat);
    neonTrim.position.y = bHeight - 0.6;
    bG.add(neonTrim);

    // Tall spire antenna with beacon
    if (Math.random() > 0.3) {
      const spireH = 8 + Math.random() * 10;
      const spireGeo = new THREE.CylinderGeometry(0.08, 0.25, spireH, 4);
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9 });
      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.position.y = bHeight + spireH / 2;
      bG.add(spire);

      // Flashing hazard warning beacon bulb
      const beaconGeo = new THREE.SphereGeometry(0.3, 4, 4);
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = bHeight + spireH;
      bG.add(beacon);
    }

    // Windows rows (on Front and Back of towers)
    const rows = Math.floor(bHeight / 6);
    const cols = Math.floor(bWidth / 2.8);
    for (let r = 0; r < rows; r++) {
      if (Math.random() > 0.8) continue; // Keep some towers dark
      const rowY = 4 + r * 5;

      for (let c = 0; c < cols; c++) {
        const offset = -bWidth / 2 + 1.2 + c * 2.6;
        if (Math.abs(offset) > bWidth / 2 - 0.8) continue;

        const wGeo = new THREE.BoxGeometry(0.7, 1.1, 0.1);
        const wColor = Math.random() > 0.5 ? 0x00f3ff : 0xffcc00;
        const wMat = new THREE.MeshBasicMaterial({ color: wColor });

        // Front window
        const winF = new THREE.Mesh(wGeo, wMat);
        winF.position.set(offset, rowY, bLength / 2 + 0.04);
        bG.add(winF);

        // Back window
        const winB = new THREE.Mesh(wGeo, wMat);
        winB.position.set(offset, rowY, -bLength / 2 - 0.04);
        bG.add(winB);
      }
    }

    cityBuildingGroup.add(bG);
  }

  // 5. CARGO DELIVERY PADS (A, B, C, D)
  // Let's create specific beautiful landing zones
  const padCoordinates: { id: string; name: string; x: number; z: number }[] = [
    { id: 'home', name: 'Valley Camp HQ', x: 0, z: -10 },
    { id: 'pad_north', name: 'Ridge Peak Shelter', x: 120, z: -150 },
    { id: 'pad_east', name: 'Coastal Delta Dock', x: 180, z: 120 },
    { id: 'pad_west', name: 'Sunset Ravine Base', x: -160, z: -60 },
    { id: 'pad_south', name: 'Ancient Forest Outpost', x: -80, z: 190 },
  ];

  padCoordinates.forEach((coord) => {
    const padY = getTerrainHeight(coord.x, coord.z);
    
    const padG = new THREE.Group();
    padG.position.set(coord.x, padY + 0.1, coord.z);

    const plateGeo = new THREE.CylinderGeometry(4.5, 4.8, 0.4, 8);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      roughness: 0.6,
      metalness: 0.8,
      flatShading: true,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.receiveShadow = true;
    padG.add(plate);

    // Glowing rim
    const rimGeo = new THREE.TorusGeometry(4.4, 0.15, 6, 24);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.21;
    padG.add(rim);

    // Dynamic marker text decal (just build procedural concentric circles or an 'H' logo in 3D boxes)
    // H geometry
    const letterGroup = new THREE.Group();
    letterGroup.position.set(0, 0.23, 0);

    const sidebarGeo = new THREE.BoxGeometry(0.4, 0.04, 1.8);
    const midbarGeo = new THREE.BoxGeometry(1.0, 0.04, 0.4);
    const letterMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const s1 = new THREE.Mesh(sidebarGeo, letterMat); s1.position.x = -0.6; letterGroup.add(s1);
    const s2 = new THREE.Mesh(sidebarGeo, letterMat); s2.position.x = 0.6; letterGroup.add(s2);
    const m = new THREE.Mesh(midbarGeo, letterMat); letterGroup.add(m);

    padG.add(letterGroup);
    sceneryGroup.add(padG);

    landingPads.push({
      id: coord.id,
      mesh: padG as any,
      name: coord.name,
    });
  });

  // 6. PROCEDURAL RACING WAYPOINT CHECKPOINTS
  // Neon hollow glowing circular rings. Since we have a game loop, they spin and pulse.
  // We can pre-generate 8 rings across the map to define custom flight tracks
  const ringRoutes = [
    { id: 'ring_1', x: -40, y: 15, z: -50 },
    { id: 'ring_2', x: -90, y: 22, z: -110 },
    { id: 'ring_3', x: -140, y: 30, z: -170 },
    { id: 'ring_4', x: -50, y: 44, z: -210 },
    { id: 'ring_5', x: 40, y: 35, z: -160 },
    { id: 'ring_6', x: 100, y: 32, z: -90 },
    { id: 'ring_7', x: 60, y: 20, z: -20 },
    { id: 'ring_8', x: -10, y: 12, z: 20 },
  ];

  const torusGeo = new THREE.TorusGeometry(3.6, 0.35, 8, 32);
  
  ringRoutes.forEach((route, index) => {
    const ringG = new THREE.Group();
    ringG.position.set(route.x, route.y, route.z);

    // Let the ring look at the next ring in sequence to naturally guide the player!
    const nextIndex = (index + 1) % ringRoutes.length;
    const nextRoute = ringRoutes[nextIndex];
    ringG.lookAt(new THREE.Vector3(nextRoute.x, nextRoute.y, nextRoute.z));

    const ringNeonMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.9,
    });

    const torusMesh = new THREE.Mesh(torusGeo, ringNeonMat);
    ringG.add(torusMesh);

    // Point Light attached to the ring for dramatic voxel coloring reflection
    const pLight = new THREE.PointLight(0x00ff88, 3.0, 15);
    pLight.position.set(0, 0, 0);
    ringG.add(pLight);

    sceneryGroup.add(ringG);

    checkpointRings.push({
      id: route.id,
      group: ringG,
      ringMesh: torusMesh,
      light: pLight,
    });
  });

  return {
    terrainMesh,
    waterMesh,
    windmills,
    checkpointRings,
    landingPads,
    sceneryGroup,
  };
}
