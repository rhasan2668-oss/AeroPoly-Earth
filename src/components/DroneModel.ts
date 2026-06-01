import * as THREE from 'three';

export interface ProceduralDrone {
  group: THREE.Group;
  propellers: THREE.Mesh[];
  lightMaterial: THREE.MeshBasicMaterial;
  thrusterFlame?: THREE.Mesh;
}

/**
 * Creates a low-poly drone dynamically using Three.js primitives
 */
export function createProceduralDrone(
  modelType: 'quad' | 'racer' | 'heavy' | 'stealth' | 'hexa' | 'quantum',
  accentColorHex: string
): ProceduralDrone {
  const group = new THREE.Group();
  const propellers: THREE.Mesh[] = [];

  // Materials
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x2d3748, // dark grey carbon
    roughness: 0.5,
    metalness: 0.8,
    flatShading: true,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColorHex),
    roughness: 0.3,
    metalness: 0.9,
    flatShading: true,
  });

  const rotorMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a202c,
    roughness: 0.7,
    flatShading: true,
  });

  const bladeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColorHex),
    opacity: 0.85,
    transparent: true,
    flatShading: true,
  });

  // Flashing LED material
  const lightMaterial = new THREE.MeshBasicMaterial({
    color: 0x00ff00,
  });

  if (modelType === 'quad') {
    // --- STANDARD QUADCOPTER ---
    // Core Central Pod
    const podGeo = new THREE.BoxGeometry(1.2, 0.4, 1.2);
    const pod = new THREE.Mesh(podGeo, bodyMaterial);
    pod.castShadow = true;
    pod.receiveShadow = true;
    group.add(pod);

    // Camera Lens on front (+Z)
    const lensGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.4, 8);
    lensGeo.rotateX(Math.PI / 2);
    const lens = new THREE.Mesh(lensGeo, accentMaterial);
    lens.position.set(0, 0, 0.7);
    group.add(lens);

    // Frame Arms (X shaped)
    const armGeo = new THREE.BoxGeometry(1.8, 0.12, 0.12);
    
    const arm1 = new THREE.Mesh(armGeo, bodyMaterial);
    arm1.rotation.y = Math.PI / 4;
    arm1.castShadow = true;
    group.add(arm1);

    const arm2 = new THREE.Mesh(armGeo, bodyMaterial);
    arm2.rotation.y = -Math.PI / 4;
    arm2.castShadow = true;
    group.add(arm2);

    // Motors & Propellers at the ends of arms
    const motorPositions = [
      { x: 0.63, y: 0.1, z: 0.63 },
      { x: -0.63, y: 0.1, z: 0.63 },
      { x: 0.63, y: 0.1, z: -0.63 },
      { x: -0.63, y: 0.1, z: -0.63 },
    ];

    motorPositions.forEach((pos, index) => {
      // Motor mount Cylinder
      const mGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.25, 6);
      const motor = new THREE.Mesh(mGeo, accentMaterial);
      motor.position.set(pos.x, pos.y, pos.z);
      group.add(motor);

      // Blades
      const bladeGeo = new THREE.BoxGeometry(1.0, 0.02, 0.08);
      const bladeLeft = new THREE.Mesh(bladeGeo, bladeMaterial);
      bladeLeft.position.set(pos.x, pos.y + 0.14, pos.z);
      bladeLeft.rotation.y = (index * Math.PI) / 4; // offset starting angle
      bladeLeft.castShadow = true;
      group.add(bladeLeft);
      propellers.push(bladeLeft);
    });

  } else if (modelType === 'racer') {
    // --- STINGER RACER ---
    // Aerodynamic Central capsule
    const podGeo = new THREE.ConeGeometry(0.6, 2.2, 5);
    podGeo.rotateX(Math.PI / 2); // align forward along Z
    const pod = new THREE.Mesh(podGeo, bodyMaterial);
    pod.position.set(0, 0, -0.2);
    pod.castShadow = true;
    group.add(pod);

    // Nose cone / cockpit glass
    const canopyGeo = new THREE.BoxGeometry(0.45, 0.35, 0.8);
    const canopy = new THREE.Mesh(canopyGeo, accentMaterial);
    canopy.position.set(0, 0.22, 0.35);
    group.add(canopy);

    // Swept side wings for rotors
    const wingLeftGeo = new THREE.BoxGeometry(1.2, 0.08, 0.4);
    wingLeftGeo.rotateY(Math.PI / 8);
    const wingLeft = new THREE.Mesh(wingLeftGeo, bodyMaterial);
    wingLeft.position.set(-0.8, 0, 0.1);
    group.add(wingLeft);

    const wingRightGeo = new THREE.BoxGeometry(1.2, 0.08, 0.4);
    wingRightGeo.rotateY(-Math.PI / 8);
    const wingRight = new THREE.Mesh(wingRightGeo, bodyMaterial);
    wingRight.position.set(0.8, 0, 0.1);
    group.add(wingRight);

    // Rear exhaust/booster nozzle
    const boosterGeo = new THREE.CylinderGeometry(0.2, 0.3, 0.4, 6);
    boosterGeo.rotateX(Math.PI / 2);
    const booster = new THREE.Mesh(boosterGeo, rotorMaterial);
    booster.position.set(0, 0, -1.2);
    group.add(booster);

    // Add a glowing thruster flame cone at back
    const flameGeo = new THREE.ConeGeometry(0.18, 0.6, 6);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa500, transparent: true, opacity: 0.9 });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0, -1.5);
    flame.visible = false; // toggle when boosting
    group.add(flame);

    // Rotors at the tips of the wing elements
    const rotorPoints = [
      { x: -1.33, y: 0.08, z: 0.2 },
      { x: 1.33, y: 0.08, z: 0.2 },
      { x: -0.6, y: 0.08, z: -0.8 },
      { x: 0.6, y: 0.08, z: -0.8 },
    ];

    rotorPoints.forEach((pos, idx) => {
      const motGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.2, 6);
      const mot = new THREE.Mesh(motGeo, rotorMaterial);
      mot.position.set(pos.x, pos.y, pos.z);
      group.add(mot);

      const blGeo = new THREE.BoxGeometry(0.85, 0.02, 0.06);
      const bl = new THREE.Mesh(blGeo, bladeMaterial);
      bl.position.set(pos.x, pos.y + 0.11, pos.z);
      bl.rotation.y = idx * 1.2;
      group.add(bl);
      propellers.push(bl);
    });

  } else if (modelType === 'heavy') {
    // --- MAMMOTH CARGO HELIDRONE ---
    // Bulkier split hull design
    const hullGeo = new THREE.BoxGeometry(1.6, 0.8, 2.2);
    const hull = new THREE.Mesh(hullGeo, bodyMaterial);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Heavy landing skids
    const skidGeo = new THREE.BoxGeometry(0.12, 0.12, 2.5);
    const strutGeo = new THREE.BoxGeometry(0.1, 0.5, 0.12);

    const skidLeft = new THREE.Mesh(skidGeo, rotorMaterial);
    skidLeft.position.set(-0.8, -0.65, 0);
    group.add(skidLeft);

    const skidRight = new THREE.Mesh(skidGeo, rotorMaterial);
    skidRight.position.set(0.8, -0.65, 0);
    group.add(skidRight);

    for (let offsetZ = -0.7; offsetZ <= 0.7; offsetZ += 1.4) {
      const strutL = new THREE.Mesh(strutGeo, rotorMaterial);
      strutL.position.set(-0.8, -0.4, offsetZ);
      group.add(strutL);

      const strutR = new THREE.Mesh(strutGeo, rotorMaterial);
      strutR.position.set(0.8, -0.4, offsetZ);
      group.add(strutR);
    }

    // Secondary Deck for cargo carry on bottom Z=0
    const cargoHookGeo = new THREE.BoxGeometry(0.6, 0.15, 0.6);
    const cargoHook = new THREE.Mesh(cargoHookGeo, accentMaterial);
    cargoHook.position.set(0, -0.42, 0);
    group.add(cargoHook);

    // Thick structural dual rotor gantry
    const gantry1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 0.3), bodyMaterial);
    gantry1.position.set(0, 0.3, 0.7);
    group.add(gantry1);

    const gantry2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 0.3), bodyMaterial);
    gantry2.position.set(0, 0.3, -0.7);
    group.add(gantry2);

    // 4 big rotors at extreme ends
    const heavyRotorPoints = [
      { x: -1.5, y: 0.4, z: 0.7 },
      { x: 1.5, y: 0.4, z: 0.7 },
      { x: -1.5, y: 0.4, z: -0.7 },
      { x: 1.5, y: 0.4, z: -0.7 },
    ];

    heavyRotorPoints.forEach((pos, idx) => {
      // Motor casing
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 6), accentMaterial);
      casing.position.set(pos.x, pos.y, pos.z);
      group.add(casing);

      // Props (3-blade super props)
      const bladeContainer = new THREE.Group();
      bladeContainer.position.set(pos.x, pos.y + 0.18, pos.z);

      for (let b = 0; b < 3; b++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.09), bladeMaterial);
        bl.rotation.y = (b * Math.PI * 2) / 3;
        // offset center to simulate shaft
        bl.geometry.translate(0.5, 0, 0);
        bladeContainer.add(bl);
      }
      group.add(bladeContainer);
      propellers.push(bladeContainer as any); // dynamic spinning rotation handled
    });

  } else if (modelType === 'stealth') {
    // --- AERO-STEALTH JETDRONE ---
    // Wedge-shaped futuristic delta body
    const stealthBodyGeo = new THREE.BoxGeometry(1.8, 0.25, 2.6);
    // Taper the front
    const pos = stealthBodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const x = pos.getX(i);
      if (z > 0.5) {
        // scale narrow at front
        pos.setX(i, x * 0.2);
      }
    }
    stealthBodyGeo.computeVertexNormals();

    const stealthBody = new THREE.Mesh(stealthBodyGeo, bodyMaterial);
    stealthBody.castShadow = true;
    stealthBody.receiveShadow = true;
    group.add(stealthBody);

    // Twin tail fins angled outwards
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.6), accentMaterial);
    tailL.position.set(-0.7, 0.4, -1.0);
    tailL.rotation.z = -Math.PI / 6;
    group.add(tailL);

    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.6), accentMaterial);
    tailR.position.set(0.7, 0.4, -1.0);
    tailR.rotation.z = Math.PI / 6;
    group.add(tailR);

    // Enclosed Internal circular fan ducts (cutouts/cylinders mock)
    // Left duct
    const fanCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.26, 8), rotorMaterial);
    fanCapL.position.set(-0.5, 0.01, 0);
    group.add(fanCapL);

    // Right duct
    const fanCapR = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.26, 8), rotorMaterial);
    fanCapR.position.set(0.5, 0.01, 0);
    group.add(fanCapR);

    // Rotors inside the ducts
    const bladeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.1), bladeMaterial);
    bladeLeft.position.set(-0.5, 0.15, 0);
    group.add(bladeLeft);
    propellers.push(bladeLeft);

    const bladeRight = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.1), bladeMaterial);
    bladeRight.position.set(0.5, 0.15, 0);
    group.add(bladeRight);
    propellers.push(bladeRight);

    // Two auxiliary stabilizing rotor nozzles
    const auxPoints = [
      { x: -0.85, y: -0.05, z: -0.9 },
      { x: 0.85, y: -0.05, z: -0.9 },
    ];
    auxPoints.forEach((pos, idx) => {
      const aux = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 6), rotorMaterial);
      aux.position.set(pos.x, pos.y, pos.z);
      group.add(aux);

      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.05), bladeMaterial);
      bl.position.set(pos.x, pos.y + 0.09, pos.z);
      bl.rotation.y = idx * 2.2;
      group.add(bl);
      propellers.push(bl);
    });
  } else if (modelType === 'hexa') {
    // --- HEXACOPTER NEBULA ---
    // Central hexagonal lattice module
    const mainGeo = new THREE.CylinderGeometry(0.8, 0.9, 0.45, 6);
    const body = new THREE.Mesh(mainGeo, bodyMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const coreRingGeo = new THREE.TorusGeometry(0.55, 0.08, 6, 12);
    coreRingGeo.rotateX(Math.PI / 2);
    const coreRing = new THREE.Mesh(coreRingGeo, accentMaterial);
    coreRing.position.y = 0.28;
    group.add(coreRing);

    // 6 symmetrical carbon composite arm structures
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const armLength = 1.35;
      const armGeo = new THREE.BoxGeometry(armLength, 0.1, 0.1);
      armGeo.translate(armLength / 2, 0, 0); // shift center
      const arm = new THREE.Mesh(armGeo, bodyMaterial);
      arm.position.y = 0.05;
      arm.rotation.y = angle;
      group.add(arm);

      // Motor head
      const mx = Math.cos(angle) * armLength;
      const mz = Math.sin(angle) * armLength;
      const motorGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.22, 6);
      const motor = new THREE.Mesh(motorGeo, accentMaterial);
      motor.position.set(mx, 0.15, mz);
      group.add(motor);

      // Neon-tipped Propellers
      const propGeo = new THREE.BoxGeometry(0.85, 0.015, 0.06);
      const prop = new THREE.Mesh(propGeo, bladeMaterial);
      prop.position.set(mx, 0.26, mz);
      prop.rotation.y = i * 0.8;
      group.add(prop);
      propellers.push(prop);
    }

  } else if (modelType === 'quantum') {
    // --- QUANTUM REPLUSSOR SHIP ---
    // Floating spherical / oval plasma core
    const coreGeo = new THREE.DodecahedronGeometry(0.7, 1);
    const core = new THREE.Mesh(coreGeo, accentMaterial);
    core.castShadow = true;
    group.add(core);

    // Twin giant aerodynamic orbital warp rings around the core
    const innerRingGeo = new THREE.TorusGeometry(1.4, 0.1, 6, 24);
    innerRingGeo.rotateX(Math.PI / 2);
    const ring1 = new THREE.Mesh(innerRingGeo, bodyMaterial);
    ring1.rotation.z = Math.PI / 6;
    group.add(ring1);

    const outerRingGeo = new THREE.TorusGeometry(1.8, 0.08, 5, 24);
    outerRingGeo.rotateX(Math.PI / 2);
    const ring2 = new THREE.Mesh(outerRingGeo, bodyMaterial);
    ring2.rotation.z = -Math.PI / 6;
    group.add(ring2);

    // Dynamic central spinning energetic blades (quantum hyper-drive)
    const rotorPoints = [
      { x: -1.4, y: 0, z: 0 },
      { x: 1.4, y: 0, z: 0 },
      { x: 0, y: 0, z: -1.4 },
      { x: 0, y: 0, z: 1.4 },
    ];

    rotorPoints.forEach((pos, idx) => {
      // Spinning quantum hyper-discs instead of propellers for futuristic feel
      const discGeo = new THREE.CylinderGeometry(0.35, 0.03, 0.35, 8);
      const disc = new THREE.Mesh(discGeo, bladeMaterial);
      disc.position.set(pos.x, 0, pos.z);
      group.add(disc);
      propellers.push(disc);
    });

    // Rear vector thruster port
    const thrusterGeo = new THREE.CylinderGeometry(0.25, 0.15, 0.5, 6);
    thrusterGeo.rotateX(Math.PI / 2);
    const thruster = new THREE.Mesh(thrusterGeo, bodyMaterial);
    thruster.position.set(0, 0, -0.8);
    group.add(thruster);
  }

  // Flashing Navigation Strobe Lights (Blinking effects are driven in loop by toggling visibilty)
  const bulbGeo = new THREE.SphereGeometry(0.08, 4, 4);
  const strobeLeft = new THREE.Mesh(bulbGeo, lightMaterial);
  strobeLeft.position.set(-0.9, 0.1, -0.6);
  group.add(strobeLeft);

  const strobeRight = new THREE.Mesh(bulbGeo, lightMaterial);
  strobeRight.position.set(0.9, 0.1, -0.6);
  group.add(strobeRight);

  // Scale the entire group slightly to fit perfect bounds
  group.scale.set(0.9, 0.9, 0.9);

  return {
    group,
    propellers,
    lightMaterial,
    thrusterFlame: group.children.find((c: any) => c.material && c.material.color && c.material.color.getHex() === 0xffa500) as any,
  };
}

export interface HostileMesh {
  group: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  thrusterFlame?: THREE.Mesh;
}

/**
 * Creates a sinister, high-contrast stealth Cyber-Interceptor Hunter drone
 */
export function createHostileHunter(): HostileMesh {
  const group = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x111317, // stealth black carbon
    roughness: 0.25,
    metalness: 0.9,
    flatShading: true,
  });

  const glowingRedMat = new THREE.MeshBasicMaterial({
    color: 0xff0037, // menacing red neon core eye
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x4c0a10, // military red-plates
    roughness: 0.35,
    metalness: 0.75,
    flatShading: true,
  });

  // Central capsule cockpit
  const cockpitGeo = new THREE.BoxGeometry(0.75, 0.45, 1.15);
  const cockpit = new THREE.Mesh(cockpitGeo, baseMat);
  cockpit.castShadow = true;
  group.add(cockpit);

  // Red glow laser optic sensor eye
  const eyeGeo = new THREE.SphereGeometry(0.22, 6, 6);
  const eye = new THREE.Mesh(eyeGeo, glowingRedMat);
  eye.position.set(0, 0, 0.58);
  group.add(eye);

  // Crossed thruster support arms
  const armGeo = new THREE.BoxGeometry(1.5, 0.12, 0.12);
  const arm1 = new THREE.Mesh(armGeo, armorMat);
  arm1.rotation.y = Math.PI / 4;
  group.add(arm1);

  const arm2 = new THREE.Mesh(armGeo, armorMat);
  arm2.rotation.y = -Math.PI / 4;
  group.add(arm2);

  // Corners thrusters
  const corners = [
    { x: 0.5, z: 0.5 },
    { x: -0.5, z: 0.5 },
    { x: 0.5, z: -0.5 },
    { x: -0.5, z: -0.5 },
  ];
  corners.forEach((c) => {
    const nozzleGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.3, 6);
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, baseMat);
    nozzle.position.set(c.x, -0.08, c.z);
    group.add(nozzle);

    // Engine glow
    const flameGeo = new THREE.ConeGeometry(0.1, 0.22, 5);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff3b5c,
      transparent: true,
      opacity: 0.8,
    });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(c.x, -0.25, c.z);
    group.add(flame);
  });

  // Menacing antennas on back
  const antGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4);
  const antL = new THREE.Mesh(antGeo, baseMat);
  antL.position.set(-0.25, 0.25, -0.4);
  antL.rotation.z = Math.PI / 6;
  group.add(antL);

  const antR = new THREE.Mesh(antGeo, baseMat);
  antR.position.set(0.25, 0.25, -0.4);
  antR.rotation.z = -Math.PI / 6;
  group.add(antR);

  group.scale.set(0.95, 0.95, 0.95);

  return { group };
}

/**
 * Creates an organic bird model (predatory falcon) that flaps wings on demand
 */
export function createRaptorBird(): HostileMesh {
  const group = new THREE.Group();

  const featherMat = new THREE.MeshStandardMaterial({
    color: 0x5e4538, // Alpine falcon dark plumage
    roughness: 0.95,
    flatShading: true,
  });

  const breastMat = new THREE.MeshStandardMaterial({
    color: 0xf5f1e4, // light chest plumage
    roughness: 0.95,
    flatShading: true,
  });

  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xffa500, // sharp golden beak
    roughness: 0.15,
    flatShading: true,
  });

  // Torso cylinder
  const torsoGeo = new THREE.CylinderGeometry(0.22, 0.32, 1.15, 6);
  torsoGeo.rotateX(Math.PI / 3.4);
  const torso = new THREE.Mesh(torsoGeo, featherMat);
  torso.castShadow = true;
  group.add(torso);

  // Breast
  const breastGeo = new THREE.BoxGeometry(0.3, 0.35, 0.35);
  const breast = new THREE.Mesh(breastGeo, breastMat);
  breast.position.set(0, -0.05, 0.22);
  group.add(breast);

  // Head
  const headGeo = new THREE.SphereGeometry(0.28, 6, 6);
  const head = new THREE.Mesh(headGeo, featherMat);
  head.position.set(0, 0.32, 0.42);
  group.add(head);

  // Sharp hook beak
  const beakGeo = new THREE.ConeGeometry(0.12, 0.35, 4);
  beakGeo.rotateX(Math.PI / 2.3);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, 0.26, 0.73);
  group.add(beak);

  // Fan Tail feathers
  const tailGeo = new THREE.BoxGeometry(0.32, 0.04, 0.65);
  const tail = new THREE.Mesh(tailGeo, featherMat);
  tail.position.set(0, -0.5, -0.55);
  tail.rotation.x = -Math.PI / 10;
  group.add(tail);

  // Left Wing assembly
  const wingLGroup = new THREE.Group();
  wingLGroup.position.set(-0.2, 0.1, 0.05);

  const wingLGeo = new THREE.BoxGeometry(1.5, 0.025, 0.5);
  wingLGeo.translate(-0.75, 0, 0); // shift relative to pivot pin
  const wingL = new THREE.Mesh(wingLGeo, featherMat);
  wingL.castShadow = true;
  wingLGroup.add(wingL);
  group.add(wingLGroup);

  // Right Wing assembly
  const wingRGroup = new THREE.Group();
  wingRGroup.position.set(0.2, 0.1, 0.05);

  const wingRGeo = new THREE.BoxGeometry(1.5, 0.025, 0.5);
  wingRGeo.translate(0.75, 0, 0); // shift relative to pivot pin
  const wingR = new THREE.Mesh(wingRGeo, featherMat);
  wingR.castShadow = true;
  wingRGroup.add(wingR);
  group.add(wingRGroup);

  // Menacing golden predatory eyes
  const eyeGeo = new THREE.SphereGeometry(0.045, 4, 4);
  const eyeL = new THREE.Mesh(eyeGeo, beakMat);
  eyeL.position.set(-0.16, 0.36, 0.56);
  group.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, beakMat);
  eyeR.position.set(0.16, 0.36, 0.56);
  group.add(eyeR);

  group.scale.set(1.15, 1.15, 1.15);

  return {
    group,
    wingL: wingLGroup as any,
    wingR: wingRGroup as any,
  };
}
