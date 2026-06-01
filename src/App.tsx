import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { 
  Play, RotateCcw, Volume2, Shield, Coins, Sparkles, Navigation, 
  Award, Battery, HelpCircle, ShieldAlert, Wrench, AlertTriangle
} from 'lucide-react';

import { createProceduralDrone, ProceduralDrone, createHostileHunter, createRaptorBird } from './components/DroneModel';
import { createWorld, getTerrainHeight, getColorForHeight, WorldObjects } from './components/WorldEngine';
import { audioEngine } from './components/AudioEngine';
import { useFlightPhysics } from './hooks/useFlightPhysics';
import { HUD } from './components/HUD';
import { Minimap } from './components/Minimap';
import { DroneShop } from './components/DroneShop';
import { VirtualController } from './components/VirtualController';
import { FlightTelemetry, PlayerStats, DroneSpec, Mission, DroneUpgrades } from './types';

// Drones specification database
const INITIAL_DRONES: DroneSpec[] = [
  {
    id: 'phantom_x',
    name: 'Phantom X',
    description: 'The standard multi-role quadcopter chassis. Features balanced thrust engines, robust carbon composite chassis, and stable landing gear.',
    speed: 1.0,
    handling: 1.0,
    stability: 1.0,
    battery: 100,
    price: 0,
    unlocked: true,
    color: '#10b981', // emerald
    modelType: 'quad'
  },
  {
    id: 'stinger_racer',
    name: 'Stinger FPV Racer',
    description: 'Angled engine nozzles and ultra-thin high-RPM blades designed for lightning velocity time-trial racing. High pitch scaling.',
    speed: 1.55,
    handling: 1.45,
    stability: 0.75,
    battery: 80,
    price: 80,
    unlocked: false,
    color: '#f59e0b', // orange
    modelType: 'racer'
  },
  {
    id: 'mammoth_cargo',
    name: 'Mammoth Helidrone',
    description: 'Heavy duty split gantry and high-torque dual prop arrays for transporting cargo loads securely on landing platforms.',
    speed: 0.78,
    handling: 0.76,
    stability: 1.6,
    battery: 140,
    price: 150,
    unlocked: false,
    color: '#06b6d4', // cyan
    modelType: 'heavy'
  },
  {
    id: 'aero_stealth',
    name: 'Aero-Stealth Delta',
    description: 'Radar-deflecting delta carbon hull equipped with enclosed fans, military gyroscopes, and zero wind-drift attributes.',
    speed: 1.3,
    handling: 1.25,
    stability: 1.45,
    battery: 110,
    price: 250,
    unlocked: false,
    color: '#3b82f6', // blue
    modelType: 'stealth'
  },
  {
    id: 'vortex_nebula',
    name: 'Vortex Nebula Hex',
    description: 'Futuristic hybrid hexacopter powered by six counter-rotating high-flux motors for absolute spatial tracking and extreme altitude climbing velocity.',
    speed: 1.75,
    handling: 1.6,
    stability: 1.25,
    battery: 125,
    price: 380,
    unlocked: false,
    color: '#ec4899', // pink/magenta
    modelType: 'hexa'
  },
  {
    id: 'hyperion_quantum',
    name: 'Hyperion Quantum Overlord',
    description: 'An elite experimental vessel utilizing standard antigravity plasma rings and double-concentric quantum magnetic induction propulsors. Truly next-generation.',
    speed: 2.25,
    handling: 1.95,
    stability: 1.85,
    battery: 160,
    price: 600,
    unlocked: false,
    color: '#a855f7', // purple
    modelType: 'quantum'
  }
];

const computeSceneryObstacles = (worldSize = 800) => {
  const list: { x: number; y: number; z: number; radius: number; type: string }[] = [];
  const objCount = 280;
  for (let i = 0; i < objCount; i++) {
    const angle = i * 2.39996;
    const radiusVal = Math.sqrt(i) * 22 + 15;
    if (radiusVal > worldSize / 2 - 15) continue;

    const x = Math.cos(angle) * radiusVal;
    const z = Math.sin(angle) * radiusVal;
    const y = getTerrainHeight(x, z);

    if (y < 3.3) continue;

    const category = i % 10;
    if (category < 5) {
      list.push({ x, y, z, radius: 1.3, type: 'tree' });
    } else if (category === 5 || category === 6) {
      list.push({ x, y, z, radius: 2.4, type: 'rock' });
    } else if (category === 7) {
      list.push({ x, y, z, radius: 1.1, type: 'turbine' });
    }
  }
  return list;
};

// Mission generator helper
const GENERATE_MISSIONS = (): Mission[] => [
  {
    id: 'mission_race_valley',
    type: 'RACE',
    title: 'Camp Valley Time Trial',
    description: 'Follow the 8 neon rings hovering around base valley to prove pilot agility! Clear under 80s.',
    reward: 50,
    timeLimit: 80,
    timeLeft: 80,
    status: 'PENDING',
    activeCheckpointIndex: 0,
    checkpoints: [
      { id: 'ring_1', position: [-40, 15, -50], radius: 4.5, completed: false },
      { id: 'ring_2', position: [-90, 22, -110], radius: 4.5, completed: false },
      { id: 'ring_3', position: [-140, 30, -170], radius: 4.5, completed: false },
      { id: 'ring_4', position: [-50, 44, -210], radius: 4.5, completed: false },
      { id: 'ring_5', position: [40, 35, -160], radius: 4.5, completed: false },
      { id: 'ring_6', position: [100, 32, -90], radius: 4.5, completed: false },
      { id: 'ring_7', position: [60, 20, -20], radius: 4.5, completed: false },
      { id: 'ring_8', position: [-10, 12, 20], radius: 4.5, completed: false },
    ],
  },
  {
    id: 'mission_cargo_peak',
    type: 'CARGO_DELIVERY',
    title: 'Ridge Peak Supply Run',
    description: 'Acquire energy capsules and transport them onto the Ridge Peak Shelter pad (North-East, 120m, -150m). Must land gently!',
    reward: 120,
    timeLimit: 110,
    timeLeft: 110,
    status: 'PENDING',
    activeCheckpointIndex: 0,
    checkpoints: [],
    cargoTarget: [120, getTerrainHeight(120, -150) + 0.3, -150],
  },
  {
    id: 'mission_cargo_coastal',
    type: 'CARGO_DELIVERY',
    title: 'Coastal Delta Cargo Haul',
    description: 'Fly emergency cargo tubes to the Coastal Delta maritime dock platform (East, 180m, 120m). Watch the ocean altitude level!',
    reward: 150,
    timeLimit: 120,
    timeLeft: 120,
    status: 'PENDING',
    activeCheckpointIndex: 0,
    checkpoints: [],
    cargoTarget: [180, getTerrainHeight(180, 120) + 0.3, 120],
  },
  {
    id: 'mission_explore_stealth',
    type: 'EXPLORATION',
    title: 'Ancient Forest Survey',
    description: 'Fly into the deep canopy and locate the quiet Ancient Forest Outpost on South West (-80m, 190m) and rest on pad for 3s.',
    reward: 185,
    timeLimit: 130,
    timeLeft: 130,
    status: 'PENDING',
    activeCheckpointIndex: 0,
    checkpoints: [],
    cargoTarget: [-80, getTerrainHeight(-80, 190) + 0.3, 190],
  }
];

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const keysRef = useFlightPhysics(); // keyboard layout state

  // Webgl element refs to bypass react state updates at 60fps
  const sceneRef = useRef<THREE.Scene | null>(null);
  const droneRef = useRef<ProceduralDrone | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const worldRef = useRef<WorldObjects | null>(null);

  // Flight Physics variables
  const dronePosition = useRef(new THREE.Vector3(0, 10, 0));
  const droneVelocity = useRef(new THREE.Vector3(0, 0, 0));
  const droneRotation = useRef(new THREE.Vector3(0, 0, 0)); // Pitch (X), Roll (Z), Yaw (Y)
  const currentBattery = useRef(100.0);
  const droneHealth = useRef(100.0);
  const isDestroyedState = useRef(false);
  const cameraShakeAmount = useRef(0.0);
  const hoverCheckTimer = useRef<number>(0); // exploration timing count
  const obstaclesRef = useRef<{ x: number; y: number; z: number; radius: number; type: string }[]>([]);

  useEffect(() => {
    obstaclesRef.current = computeSceneryObstacles();
  }, []);

  // Interactive UI overlay triggers
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDroneDead, setIsDroneDead] = useState(false);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isHudCompact, setIsHudCompact] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotification, setShowNotification] = useState<string | null>(null);
  const [notificationColor, setNotificationColor] = useState<'success' | 'alert' | 'info'>('info');

  // Virtual Gamepad controller toggle, defaulting to true on mobile/touch screens
  const [showVirtualGamepad, setShowVirtualGamepad] = useState(() => {
    if (typeof window === 'undefined') return false;
    return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  });

  const handleToggleFullscreen = () => {
    const element = document.documentElement;
    if (!document.fullscreenElement) {
      element.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(() => {
        // Fallback stretch theater view if inside sandbox frame blocking
        setIsFullscreen(!isFullscreen);
        triggerAlert("CINEMATIC THEATER MODE: Window stretched to fill frame bounds!", "info");
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  const [playerStats, setPlayerStats] = useState<PlayerStats>(() => {
    const saved = localStorage.getItem('aeropoly_earth_stats');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.unlockedDrones && parsed.upgrades) return parsed;
      } catch {
        // fallback
      }
    }
    return {
      credits: 0,
      highScore: 0,
      unlockedDrones: ['phantom_x'],
      equippedDrone: 'phantom_x',
      upgrades: {
        phantom_x: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
        stinger_racer: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
        mammoth_cargo: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
        aero_stealth: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
      }
    };
  });

  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [missionsList, setMissionsList] = useState<Mission[]>(GENERATE_MISSIONS());
  const [telemetry, setTelemetry] = useState<FlightTelemetry>({
    speed: 0,
    altitude: 10,
    battery: 100,
    pitch: 0,
    roll: 0,
    yaw: 0,
    health: 100,
    isDestroyed: false,
  });

  // Display Specs databases with unlocked values
  const [droneSpecs, setDroneSpecs] = useState<DroneSpec[]>(() => {
    return INITIAL_DRONES.map((d) => ({
      ...d,
      unlocked: playerStats.unlockedDrones.includes(d.id),
    }));
  });

  // Track coordinates for AI drones orbiting the scene
  const botDrones = useRef<{
    name: string;
    mesh: THREE.Group;
    propellers: THREE.Mesh[];
    targetSpeed: number;
    phaseOffset: number;
    radius: number;
    color: string;
  }[]>([]);

  // State to hold projected 3D to 2D screen coordinates of AI Bots for HUD overlay tags
  const [aiBotsData, setAiBotsData] = useState<{
    name: string;
    x: number;
    y: number;
    z: number;
    speed: number;
    dist: number;
    color: string;
    screenX: number;
    screenY: number;
    visible: boolean;
  }[]>([]);

  // Ref container holding active air-wake propeller ring trails
  const trailParticles = useRef<{
    mesh: THREE.Mesh;
    age: number;
    maxAge: number;
    velocity: THREE.Vector3;
  }[]>([]);

  // Active hostile threats: Drone Hunters and Mountain Raptor birds
  const hostileEntities = useRef<{
    id: string;
    name: string;
    type: 'hunter' | 'bird';
    mesh: THREE.Group;
    wingL?: THREE.Mesh;
    wingR?: THREE.Mesh;
    basePosition: THREE.Vector3;
    position: THREE.Vector3;
    angleOffset: number;
    phase: number;
    speed: number;
    state: 'PATROL' | 'LOCK' | 'COOLDOWN';
    cooldown: number;
    shootTimer: number;
  }[]>([]);

  // Red plasma bullet projectiles fired by Drone Hunters
  const hostileProjectiles = useRef<{
    mesh: THREE.Mesh;
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    age: number;
    maxAge: number;
  }[]>([]);

  // Local sync to browser database
  useEffect(() => {
    localStorage.setItem('aeropoly_earth_stats', JSON.stringify(playerStats));
    setDroneSpecs(INITIAL_DRONES.map((d) => ({
      ...d,
      unlocked: playerStats.unlockedDrones.includes(d.id),
    })));
  }, [playerStats]);

  // Support press 'r' to respawn
  useEffect(() => {
    const handleKeyDownRespawn = (e: KeyboardEvent) => {
      if (isPlaying && (e.key === 'r' || e.key === 'R') && !isShopOpen) {
        handleRespawn();
      }
    };
    window.addEventListener('keydown', handleKeyDownRespawn);
    return () => window.removeEventListener('keydown', handleKeyDownRespawn);
  }, [isPlaying, isShopOpen, isDroneDead]);

  // Audio mute sync
  useEffect(() => {
    audioEngine.setMute(isMuted);
  }, [isMuted]);

  // Trigger brief alert notifications on overlay HUD
  const triggerAlert = (text: string, style: 'success' | 'alert' | 'info' = 'info') => {
    setNotificationColor(style);
    setShowNotification(text);
    setTimeout(() => {
      setShowNotification((curr) => (curr === text ? null : curr));
    }, 4500);
  };

  /**
   * Spawns a new procedural drone mesh into the loaded scene
   */
  const setupDroneInScene = (scene: THREE.Scene, type: DroneSpec['modelType']) => {
    // If there's an existing drone, dispose of its components from parent
    if (droneRef.current) {
      scene.remove(droneRef.current.group);
    }

    const equippedSpec = droneSpecs.find((d) => d.id === playerStats.equippedDrone) || droneSpecs[0];
    const newDrone = createProceduralDrone(type, equippedSpec.color);
    newDrone.group.position.copy(dronePosition.current);
    scene.add(newDrone.group);
    droneRef.current = newDrone;
  };

  /**
   * Primary Three.js setup & viewport binding
   */
  useEffect(() => {
    if (!isPlaying) return;

    const width = mountRef.current?.clientWidth || window.innerWidth;
    const height = mountRef.current?.clientHeight || window.innerHeight;

    // A. Create Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0c10); // Extreme dark stormy tempest
    scene.fog = new THREE.FogExp2(0x0a0c10, 0.008); // dense weather storm fog
    sceneRef.current = scene;

    // B. Create Camera
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 1000);
    camera.position.set(0, 15, -15);
    cameraRef.current = camera;

    // C. Create Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (mountRef.current) {
      mountRef.current.innerHTML = '';
      mountRef.current.appendChild(renderer.domElement);
    }
    rendererRef.current = renderer;

    // D. Atmosphere Lights
    const ambientLight = new THREE.AmbientLight(0xdcefff, 0.2); // dim bluish storm ambient
    ambientLight.name = 'ambientLight';
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x111118, 0.15);
    hemiLight.position.set(0, 200, 0);
    scene.add(hemiLight);

    const directionalLight = new THREE.DirectionalLight(0x738da8, 0.65); // steel blue moonlight storm sun
    directionalLight.name = 'directionalLight';
    directionalLight.position.set(-60, 120, -50);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 1024;
    directionalLight.shadow.mapSize.height = 1024;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 350;
    const d = 150;
    directionalLight.shadow.camera.left = -d;
    directionalLight.shadow.camera.right = d;
    directionalLight.shadow.camera.top = d;
    directionalLight.shadow.camera.bottom = -d;
    scene.add(directionalLight);

    // E. Setup Procedural Landscape (continuous map)
    const worldObjects = createWorld(600, 100);
    scene.add(worldObjects.terrainMesh);
    scene.add(worldObjects.waterMesh);
    scene.add(worldObjects.sceneryGroup);
    worldRef.current = worldObjects;

    // F. Setup Rain Particles
    const rainCount = 5000;
    const rainGeo = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(rainCount * 3);
    const rainSpeeds = new Float32Array(rainCount);

    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 350;
      rainPositions[i * 3 + 1] = Math.random() * 100;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 350;
      rainSpeeds[i] = 30.0 + Math.random() * 15.0; // falling speeds
    }

    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x7a93b0, // rain drops steel blue color
      size: 0.15,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const rainParticles = new THREE.Points(rainGeo, rainMat);
    (rainParticles as any).rainSpeeds = rainSpeeds;
    (rainParticles as any).rainCount = rainCount;
    scene.add(rainParticles);

    // F. Setup Player Drone
    const currentSpec = droneSpecs.find((d) => d.id === playerStats.equippedDrone) || droneSpecs[0];
    setupDroneInScene(scene, currentSpec.modelType);

    // Reset physics position to starting runway camp pad (X: 0, Z: -10)
    dronePosition.current.set(0, getTerrainHeight(0, -10) + 0.8, -10);
    droneVelocity.current.set(0, 0, 0);
    droneRotation.current.set(0, 0, 0);
    currentBattery.current = 100.0;

    // G. Create AI Rival Drones with Solid Distinct Chassis Shapes
    const botList = [
      { name: 'Helix_Vectra', model: 'hexa', speed: 0.007, phase: 0, rad: 120, color: '#3b82f6' },
      { name: 'Aero_Spitfire', model: 'racer', speed: 0.005, phase: Math.PI / 3, rad: 180, color: '#ec4899' },
      { name: 'StealthGhost_99', model: 'stealth', speed: 0.006, phase: (Math.PI * 2) / 3, rad: 220, color: '#a855f7' },
    ];

    botDrones.current = botList.map((botInfo) => {
      // Create actual physical solid drone models to serve as active sky rivals
      const botGhost = createProceduralDrone(botInfo.model as any, botInfo.color);
      scene.add(botGhost.group);

      return {
        name: botInfo.name,
        mesh: botGhost.group,
        propellers: botGhost.propellers,
        targetSpeed: botInfo.speed,
        phaseOffset: botInfo.phase,
        radius: botInfo.rad,
        color: botInfo.color,
      };
    });

    // G2. Generate Hostile NPCs: Drone Hunters & Raptor Birds
    const hunterList = [
      { id: 'h1', name: 'Z-100 Interceptor', type: 'hunter' as const, bx: 150, bz: -40, speed: 10.5 },
      { id: 'h2', name: 'Sentinel-9 Scout', type: 'hunter' as const, bx: 180, bz: -95, speed: 8.5 },
      { id: 'h3', name: 'Odin Aegis Drone', type: 'hunter' as const, bx: -40, bz: 50, speed: 7.5 },
    ];

    const falconList = [
      { id: 'f1', name: 'Grand Mountain Harpy', type: 'bird' as const, bx: 165, bz: -145, speed: 12.0 },
      { id: 'f2', name: 'Serrano Golden Falcon', type: 'bird' as const, bx: 125, bz: -125, speed: 14.5 },
    ];

    const createdHostiles: any[] = [];

    // Spawn cyber hunters
    hunterList.forEach((h) => {
      const hunterModel = createHostileHunter();
      const hY = getTerrainHeight(h.bx, h.bz) + 12; // hover elevated
      hunterModel.group.position.set(h.bx, hY, h.bz);
      scene.add(hunterModel.group);

      createdHostiles.push({
        id: h.id,
        name: h.name,
        type: h.type,
        mesh: hunterModel.group,
        basePosition: new THREE.Vector3(h.bx, hY, h.bz),
        position: hunterModel.group.position,
        angleOffset: Math.random() * Math.PI * 2,
        phase: 0,
        speed: h.speed,
        state: 'PATROL',
        cooldown: 0,
        shootTimer: 0,
      });
    });

    // Spawn organic mountain raptors
    falconList.forEach((f) => {
      const birdModel = createRaptorBird();
      const bY = getTerrainHeight(f.bx, f.bz) + 36; // Nesting heights on mountains
      birdModel.group.position.set(f.bx, bY, f.bz);
      scene.add(birdModel.group);

      createdHostiles.push({
        id: f.id,
        name: f.name,
        type: f.type,
        mesh: birdModel.group,
        wingL: birdModel.wingL,
        wingR: birdModel.wingR,
        basePosition: new THREE.Vector3(f.bx, bY, f.bz),
        position: birdModel.group.position,
        angleOffset: Math.random() * Math.PI * 2,
        phase: 0,
        speed: f.speed,
        state: 'PATROL',
        cooldown: 0,
        shootTimer: 0,
      });
    });

    hostileEntities.current = createdHostiles;

    // Handle viewport resize
    const handleResize = () => {
      if (!cameraRef.current || !rendererRef.current || !mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (mountRef.current) mountRef.current.innerHTML = '';

      // Clean up Hostiles
      hostileEntities.current.forEach((he) => {
        scene.remove(he.mesh);
      });
      hostileEntities.current = [];

      // Clean up outstanding hostile plasma bullets
      hostileProjectiles.current.forEach((proj) => {
        scene.remove(proj.mesh);
        proj.mesh.geometry.dispose();
        if (Array.isArray(proj.mesh.material)) {
          proj.mesh.material.forEach((m) => m.dispose());
        } else {
          proj.mesh.material.dispose();
        }
      });
      hostileProjectiles.current = [];
      
      // Clean up outstanding propeller path trail ring remnants
      trailParticles.current.forEach((tp) => {
        scene.remove(tp.mesh);
        tp.mesh.geometry.dispose();
        if (Array.isArray(tp.mesh.material)) {
          tp.mesh.material.forEach((m) => m.dispose());
        } else {
          tp.mesh.material.dispose();
        }
      });
      trailParticles.current = [];
    };
  }, [isPlaying]);

  // Hook into Hangar chassis swap
  const handleEquipDrone = (id: string) => {
    setPlayerStats((prev) => ({ ...prev, equippedDrone: id }));
    const spec = droneSpecs.find((d) => d.id === id);
    if (spec && sceneRef.current) {
      setupDroneInScene(sceneRef.current, spec.modelType);
      triggerAlert(`Equipped carbon fighter model: ${spec.name}`, 'info');
    }
  };

  const handleUnlockDrone = (id: string) => {
    const spec = droneSpecs.find((d) => d.id === id);
    if (!spec) return;

    if (playerStats.credits >= spec.price) {
      setPlayerStats((prev) => {
        // Double safety check
        if (prev.unlockedDrones.includes(id)) return prev;
        return {
          ...prev,
          credits: prev.credits - spec.price,
          unlockedDrones: [...prev.unlockedDrones, id],
          equippedDrone: id, // auto-equip
        };
      });
      // Delay slightly for React state sync to catch up
      setTimeout(() => {
        if (sceneRef.current) {
          setupDroneInScene(sceneRef.current, spec.modelType);
          triggerAlert(`Successfully unlocked and deployed: ${spec.name}!`, 'success');
        }
      }, 50);
    }
  };

  const handleUpgradeSpecs = (droneId: string, upgradeType: keyof DroneUpgrades) => {
    const prevUpgrades = playerStats.upgrades[droneId] || { thrust: 1, agility: 1, battery: 1, gyro: 1 };
    const curLevel = prevUpgrades[upgradeType];
    
    if (curLevel >= 5) return; // already maxed

    const cost = curLevel * 25 + 15;
    if (playerStats.credits >= cost) {
      setPlayerStats((prev) => {
        const dUpgrades = { ...prev.upgrades[droneId] };
        dUpgrades[upgradeType] = curLevel + 1;

        return {
          ...prev,
          credits: prev.credits - cost,
          upgrades: {
            ...prev.upgrades,
            [droneId]: dUpgrades as any,
          }
        };
      });
      triggerAlert(`Upraded ${upgradeType.toUpperCase()} module to Level ${curLevel + 1}!`, 'success');
    }
  };

  // Start selected training contract
  const handleStartMission = (missionId: string) => {
    const mission = missionsList.find((m) => m.id === missionId);
    if (!mission) return;

    // Reset checklist items
    const freshMissions = GENERATE_MISSIONS();
    const targeted = freshMissions.find((m) => m.id === missionId)!;
    targeted.status = 'ACTIVE';

    setActiveMission(targeted);
    triggerAlert(`ACCEPTED: ${targeted.title}. Objectives highlighted!`, 'info');

    // Teleport drone back to camp starting platform to begin missions cleanly
    dronePosition.current.set(0, getTerrainHeight(0, -10) + 0.8, -10);
    droneVelocity.current.set(0, 0, 0);
    droneRotation.current.set(0, 0, 0);
    currentBattery.current = 100.0;
  };

  const handleAbortMission = () => {
    if (activeMission) {
      triggerAlert(`MISSION ABORTED: Flight contract cancelled.`, 'alert');
      setActiveMission(null);
    }
  };

  // Primary requestAnimationFrame Loop runs at 60fps
  useEffect(() => {
    if (!isPlaying) return;

    let animFrameId: number;
    let clock = new THREE.Clock();
    let frameTriggerCount = 0;

    // Pulse blink flag for LEDs
    let ledBlinkTimer = 0;
    let ledStateOn = true;

    // Meteorological storm memory state variables
    let lightningTimer = 6.0;
    let lightningFlashStrength = 0.0;

    const gameLoop = () => {
      animFrameId = requestAnimationFrame(gameLoop);

      const delta = Math.min(0.04, clock.getDelta()); // guard high delta caps
      const time = clock.getElapsedTime();

      // Procedural wind calculations
      const windSpeed = 8.0 + Math.sin(time * 0.25) * 5.0 + Math.cos(time * 0.5) * 2.5;
      const windAngle = ((time * 12.0) % 360);
      const windRad = windAngle * (Math.PI / 180);
      const windForceX = Math.sin(windRad) * windSpeed;
      const windForceZ = Math.cos(windRad) * windSpeed;

      // Override control keys if drone is completely destroyed
      const keys = isDestroyedState.current ? {
        forward: false,
        backward: false,
        left: false,
        right: false,
        yawLeft: false,
        yawRight: false,
        ascend: false,
        descend: false,
        boost: false,
      } : keysRef.current;
      const drone = droneRef.current;
      const scene = sceneRef.current;
      const world = worldRef.current;
      const camera = cameraRef.current;
      const renderer = rendererRef.current;

      if (!drone || !scene || !world || !camera || !renderer) return;

      // 1. DOCK & PERFORMANCE COEFFICIENTS
      const dSpec = droneSpecs.find((s) => s.id === playerStats.equippedDrone) || droneSpecs[0];
      const dUpgrades = playerStats.upgrades[dSpec.id] || { thrust: 1, agility: 1, battery: 1, gyro: 1 };

      // Base scaling with fitted hardware upgrades
      const thrustCoef = dSpec.speed * (1.0 + (dUpgrades.thrust - 1) * 0.12);
      const handlingCoef = dSpec.handling * (1.0 + (dUpgrades.agility - 1) * 0.12);
      const gyroCoef = dSpec.stability * (1.0 + (dUpgrades.gyro - 1) * 0.12);
      const batteryEfficiency = 1.0 - (dUpgrades.battery - 1) * 0.12; // 12% reduced dissipation per tier

      // 2. KEYBOARD AND FLIGHT PHYSICS ENGINE
      // Compute yaw rotation based on left/right keys
      let targetYawSpeed = 0;
      if (keys.yawLeft) targetYawSpeed = 2.4 * handlingCoef;
      if (keys.yawRight) targetYawSpeed = -2.4 * handlingCoef;
      
      droneRotation.current.y += targetYawSpeed * delta; // Adjust heading

      // Speed multipliers
      const isBoosting = keys.boost && currentBattery.current > 5;
      const speedScale = isBoosting ? 1.5 : 1.0;
      const forwardPush = 35.0 * thrustCoef * speedScale;

      // Calculate directional vector relative to Yaw heading
      const forwardVec = new THREE.Vector3(0, 0, 1);
      forwardVec.applyAxisAngle(new THREE.Vector3(0, 1, 0), droneRotation.current.y);

      const rightVec = new THREE.Vector3(1, 0, 0);
      rightVec.applyAxisAngle(new THREE.Vector3(0, 1, 0), droneRotation.current.y);

      // Forces computation
      const force = new THREE.Vector3(0, 0, 0);

      // Apply weather storm wind-drift forces (Stealth drone delta model has zero wind-drift attribute)
      const windResistanceFactor = dSpec.id === 'aero_stealth' ? 0.08 : 0.42;
      force.x += windForceX * windResistanceFactor;
      force.z += windForceZ * windResistanceFactor;

      // Pitch tilting forward/backward pushes horizontal velocities
      if (keys.forward) {
        force.addScaledVector(forwardVec, forwardPush);
        // Tilt drone nose (-Z) forward along local pitch
        droneRotation.current.x = THREE.MathUtils.lerp(droneRotation.current.x, 0.42 * speedScale, 8 * delta);
      } else if (keys.backward) {
        force.addScaledVector(forwardVec, -forwardPush * 0.6);
        // Tilt drone scale back
        droneRotation.current.x = THREE.MathUtils.lerp(droneRotation.current.x, -0.32, 8 * delta);
      } else {
        // Auto-level pitch stabilizer
        droneRotation.current.x = THREE.MathUtils.lerp(droneRotation.current.x, 0, 5 * gyroCoef * delta);
      }

      // Roll tilting side-to-side pushes lateral velocities (strafe)
      if (keys.left) {
        force.addScaledVector(rightVec, forwardPush * 0.7);
        droneRotation.current.z = THREE.MathUtils.lerp(droneRotation.current.z, -0.42 * speedScale, 8 * delta);
      } else if (keys.right) {
        force.addScaledVector(rightVec, -forwardPush * 0.7);
        droneRotation.current.z = THREE.MathUtils.lerp(droneRotation.current.z, 0.42 * speedScale, 8 * delta);
      } else {
        // Auto-level roll stabilizer
        droneRotation.current.z = THREE.MathUtils.lerp(droneRotation.current.z, 0, 5 * gyroCoef * delta);
      }

      // Altitude Vertical climbs
      const verticalPush = 28.0 * thrustCoef;
      if (keys.ascend && currentBattery.current > 0) {
        force.y += verticalPush;
      } else if (keys.descend && currentBattery.current > 0) {
        force.y -= verticalPush * 0.8;
      }

      // Environmental Forces: Gravity pull & air resistance drag
      const gravity = -12.0; // gravity pull
      force.y += gravity;

      // Apply air friction / fluid dampening
      const dragCoef = new THREE.Vector3(1.3, 1.4, 1.3);
      droneVelocity.current.x += force.x * delta;
      droneVelocity.current.y += force.y * delta;
      droneVelocity.current.z += force.z * delta;

      // Dampen velocity kinetics
      droneVelocity.current.x *= Math.exp(-dragCoef.x * delta);
      droneVelocity.current.y *= Math.exp(-dragCoef.y * delta);
      droneVelocity.current.z *= Math.exp(-dragCoef.z * delta);

      // Accumulate velocity to position
      dronePosition.current.addScaledVector(droneVelocity.current, delta);

      // 2.2 SCENERY OBSTACLE COLLISIONS CHECKER
      if (!isDestroyedState.current) {
        const d_pos = dronePosition.current;
        for (let j = 0; j < obstaclesRef.current.length; j++) {
          const obs = obstaclesRef.current[j];
          const distXZ = Math.sqrt((d_pos.x - obs.x) ** 2 + (d_pos.z - obs.z) ** 2);
          
          if (distXZ < obs.radius) {
            let hit = false;
            if (obs.type === 'tree' && d_pos.y >= obs.y && d_pos.y <= obs.y + 6.0) {
              hit = true;
            } else if (obs.type === 'rock' && d_pos.y >= obs.y - 0.4 && d_pos.y <= obs.y + 2.8) {
              hit = true;
            } else if (obs.type === 'turbine' && d_pos.y >= obs.y && d_pos.y <= obs.y + 24.0) {
              hit = true;
            }

            if (hit) {
              // Push drone outward
              const pushDir = new THREE.Vector3(d_pos.x - obs.x, 0, d_pos.z - obs.z).normalize();
              dronePosition.current.addScaledVector(pushDir, 0.45);
              
              // Deflect velocity and damp
              droneVelocity.current.reflect(pushDir).multiplyScalar(0.25);
              
              const relativeSpeed = droneVelocity.current.length() + 3.5;
              const dmg = Math.round(Math.max(5, relativeSpeed * 3.8));
              
              droneHealth.current = Math.max(0, droneHealth.current - dmg);
              cameraShakeAmount.current = relativeSpeed * 0.18;
              audioEngine.playCrashImpact();

              if (droneHealth.current <= 0) {
                isDestroyedState.current = true;
                setIsDroneDead(true);
                audioEngine.playCrashImpact();
                triggerAlert("🚨 COMBAT ZONE BUMP: Core shield disintegrated! Drone destroyed!", "alert");
              } else {
                triggerAlert(`💥 OBSTACLE IMPACT: Bumped a ${obs.type}! Took ${dmg}% damage. integrity: ${Math.round(droneHealth.current)}%`, "alert");
              }
              break; // process one impact per loop
            }
          }
        }
      }

      // Terrain bounding height colliders check
      const currentHeight = getTerrainHeight(dronePosition.current.x, dronePosition.current.z);
      const groundOffset = 0.38; // offset from ground matching model structure

      if (dronePosition.current.y < currentHeight + groundOffset) {
        // Drone hit the ground!
        const impactSpeed = droneVelocity.current.length();
        
        dronePosition.current.y = currentHeight + groundOffset;
        droneVelocity.current.y = 0; // stop falling velocity

        // Bounce and take damage if impact is high
        if (impactSpeed > 4.5) {
          droneVelocity.current.y = impactSpeed * 0.26; // rebound bounce
          audioEngine.playCrashImpact();
          
          const dmg = Math.round(Math.max(2, (impactSpeed - 3.8) * 8.2));
          droneHealth.current = Math.max(0, droneHealth.current - dmg);
          cameraShakeAmount.current = impactSpeed * 0.14;

          if (droneHealth.current <= 0 && !isDestroyedState.current) {
            isDestroyedState.current = true;
            setIsDroneDead(true);
            audioEngine.playCrashImpact();
            triggerAlert("🚨 GROUND COLLISION: Core structural integrity reached 0%. Drone destroyed!", "alert");
          } else if (droneHealth.current > 0) {
            triggerAlert(`🔥 HARD IMPACT: Took ${dmg}% kinetic damage! [Core Integrity: ${Math.round(droneHealth.current)}%]`, 'alert');
          }
        } else {
          // Gentle friction slide deceleration on floor
          droneVelocity.current.x *= 0.85;
          droneVelocity.current.z *= 0.85;
        }
      }

      // 2.5 INFINITE OPEN WORLD TERRAIN RECENTERING & DYNAMIC GENERATION
      const segmentSize = 6.0;
      const targetCenterX = Math.round(dronePosition.current.x / segmentSize) * segmentSize;
      const targetCenterZ = Math.round(dronePosition.current.z / segmentSize) * segmentSize;

      if (world.terrainMesh && (world.terrainMesh.position.x !== targetCenterX || world.terrainMesh.position.z !== targetCenterZ)) {
        world.terrainMesh.position.x = targetCenterX;
        world.terrainMesh.position.z = targetCenterZ;

        // Reposition water mesh under drone for endless ocean
        if (world.waterMesh) {
          world.waterMesh.position.x = dronePosition.current.x;
          world.waterMesh.position.z = dronePosition.current.z;
        }

        // Dynamically displace the PlaneGeometry vertices to match absolute world coordinates
        const geometry = world.terrainMesh.geometry as THREE.PlaneGeometry;
        if (geometry && geometry.attributes.position) {
          const posAttr = geometry.attributes.position;
          const colorAttr = geometry.attributes.color;

          for (let i = 0; i < posAttr.count; i++) {
            const localX = posAttr.getX(i);
            const localZ = posAttr.getZ(i);

            const absX = targetCenterX + localX;
            const absZ = targetCenterZ + localZ;

            const newY = getTerrainHeight(absX, absZ);
            posAttr.setY(i, newY);

            // Recompute gradient coloring matching height of procedural node
            if (colorAttr) {
              const newCol = getColorForHeight(newY);
              colorAttr.setX(i, newCol.r);
              colorAttr.setY(i, newCol.g);
              colorAttr.setZ(i, newCol.b);
            }
          }

          posAttr.needsUpdate = true;
          if (colorAttr) {
            colorAttr.needsUpdate = true;
          }

          geometry.computeVertexNormals();
        }
      }

      // 3. APPLY ROTATIONAL SYNC TO 3D DRONE MODELMESH
      drone.group.position.copy(dronePosition.current);
      // Pitch/Roll are relative to heading orientation
      drone.group.rotation.set(0, 0, 0); // clear
      drone.group.rotation.y = droneRotation.current.y;
      drone.group.rotateX(droneRotation.current.x);
      drone.group.rotateZ(droneRotation.current.z);

      // Spin propellers visually based on thrust energy values
      const currentSpeed = droneVelocity.current.length();
      const spinSpeed = 16.0 + currentSpeed * 2.5 + (isBoosting ? 12.0 : 0);
      
      drone.propellers.forEach((prop, idx) => {
        // Spin clockwise or counter-clockwise
        prop.rotation.y += (idx % 2 === 0 ? 1 : -1) * spinSpeed * delta;
      });

      // Flashing LED beacons timer
      ledBlinkTimer += delta;
      if (ledBlinkTimer > 0.45) {
        ledBlinkTimer = 0;
        ledStateOn = !ledStateOn;
        drone.lightMaterial.color.setHex(ledStateOn ? 0x10b981 : 0xef4444);
      }

      // 3.5 PROCEDURAL DRONE SPOTLIGHT AND SHADOW REFLECTOR
      if (!scene.getObjectByName('droneScannerLight')) {
        const scannerLight = new THREE.PointLight(0x00f3ff, 2.5, 35);
        scannerLight.name = 'droneScannerLight';
        scene.add(scannerLight);
      }
      const scannerLight = scene.getObjectByName('droneScannerLight') as THREE.PointLight;
      if (scannerLight) {
        scannerLight.position.copy(dronePosition.current);
        scannerLight.position.y -= 0.65;
        const dColor = new THREE.Color(dSpec.color);
        scannerLight.color.lerp(dColor, 0.1);
        scannerLight.intensity = isBoosting ? 5.0 : 2.5;
      }

      // Synthesize backend engine pitch drone sound
      const soundThrottle = 0.2 + (currentSpeed / 20.0) + (keys.ascend ? 0.3 : 0);
      audioEngine.updateSoundValues(soundThrottle, isBoosting);

      // Handle rocket flame visual cone on boosters (Racer model spec)
      if (drone.thrusterFlame) {
        drone.thrusterFlame.visible = isBoosting;
      }

      // 4. DECAY BATTERY PACK
      const drainRate = (isBoosting ? 4.5 : 1.25) * batteryEfficiency * delta;
      currentBattery.current = Math.max(0, currentBattery.current - drainRate);

      if (currentBattery.current <= 0) {
        // Out of juice, pull down violently
        droneVelocity.current.y = Math.max(-10, droneVelocity.current.y + gravity * delta);
        if (frameTriggerCount % 120 === 0) {
          triggerAlert("BATTERY EXHAUSTED: Glide to a landing pad marker to recharge safely!", "alert");
        }
      }

      // Check for landing on pads to recharge battery and repair core
      let landsOnAnyPad = false;
      world.landingPads.forEach((pad) => {
        const dist = dronePosition.current.distanceTo(pad.mesh.position);
        if (dist < 4.8 && dronePosition.current.y < pad.mesh.position.y + 0.9) {
          landsOnAnyPad = true;
          // Slowly fill batteries up!
          currentBattery.current = Math.min(100.0, currentBattery.current + 36.0 * delta);
          // Gently rebuild structural health core!
          if (droneHealth.current < 100.0) {
            droneHealth.current = Math.min(100.0, droneHealth.current + 20.0 * delta);
          }
        }
      });

      // 5. ANIMATE ENVIRONMENT (TURBINES)
      world.windmills.forEach((wind) => {
        wind.blades.rotation.z += 1.3 * delta; // lazy spin
      });

      // Update lightning storm timers
      lightningTimer -= delta;
      if (lightningTimer <= 0) {
        lightningTimer = 8.0 + Math.random() * 15.0;
        lightningFlashStrength = 1.0;
        // play environmental strike thunder crash sound
        audioEngine.playCrashImpact();
        
        // Electrostatic EMP damage to drone if flying too high
        const relativeAlt = dronePosition.current.y - currentHeight;
        if (relativeAlt > 42.0 && !isDestroyedState.current) {
          const dmg = Math.round(25.0 + Math.random() * 20.0);
          droneHealth.current = Math.max(0, droneHealth.current - dmg);
          cameraShakeAmount.current = 1.5;
          audioEngine.playCrashImpact();
          
          if (droneHealth.current <= 0) {
            isDestroyedState.current = true;
            setIsDroneDead(true);
            triggerAlert("⚡ DIRECT LIGHTNING STRIKE! Avionics fried at high altitude! Drone destroyed!", "alert");
          } else {
            triggerAlert(`⚡ DIRECT LIGHTNING STRIKE! High altitude ionization hit! Took ${dmg}% EMP damage! integrity: ${Math.round(droneHealth.current)}%`, "alert");
          }
        } else {
          triggerAlert("METEOROLOGICAL WARNING: Electrostatic lightning bolt grounded in flight sector!", "alert");
        }
      }

      if (lightningFlashStrength > 0) {
        lightningFlashStrength -= delta * 4.0; // quickly decay flash glow
        if (lightningFlashStrength < 0) lightningFlashStrength = 0;
      }

      // Modulate background & fog colors for dynamic flash simulator
      const stormCol = new THREE.Color(0x0a0c10);
      const flashCol = new THREE.Color(0x384a6c); // sharp blue/purple lightning highlight
      stormCol.lerp(flashCol, lightningFlashStrength);

      scene.background = stormCol;
      if (scene.fog) {
        scene.fog.color = stormCol;
      }

      // Temporarily expand atmosphere lights intensity
      const sceneAmbient = scene.getObjectByName('ambientLight') as THREE.AmbientLight;
      const sceneDir = scene.getObjectByName('directionalLight') as THREE.DirectionalLight;
      if (sceneAmbient) {
        sceneAmbient.intensity = 0.2 + lightningFlashStrength * 2.4;
      }
      if (sceneDir) {
        sceneDir.intensity = 0.65 + lightningFlashStrength * 3.5;
      }

      // Animate infinite rain points relative to player coordinates
      const rainParticles = scene.getObjectByProperty('type', 'Points') as any;
      if (rainParticles) {
        const rGeometry = rainParticles.geometry;
        const positions = rGeometry.attributes.position.array as Float32Array;
        const dPos = dronePosition.current;
        const rSpeeds = rainParticles.rainSpeeds || [];
        const rCount = rainParticles.rainCount || 0;

        for (let i = 0; i < rCount; i++) {
          positions[i * 3 + 1] -= (rSpeeds[i] || 35.0) * delta; // drop down

          // Drift slightly with wind direction
          positions[i * 3] += windForceX * 0.06 * delta;
          positions[i * 3 + 2] += windForceZ * 0.06 * delta;

          // If drops fall below surface, wrap back up around drone vertical dome
          if (positions[i * 3 + 1] < 0) {
            positions[i * 3 + 1] = 80 + Math.random() * 30;
            positions[i * 3] = dPos.x + (Math.random() - 0.5) * 350;
            positions[i * 3 + 2] = dPos.z + (Math.random() - 0.5) * 350;
          }
        }
        rGeometry.attributes.position.needsUpdate = true;
      }

      // 5.5 UPDATE DRONE PROPELLER WIND TRAILS
      for (let i = trailParticles.current.length - 1; i >= 0; i--) {
        const p = trailParticles.current[i];
        p.age += delta;
        if (p.age >= p.maxAge) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          if (Array.isArray(p.mesh.material)) {
            p.mesh.material.forEach((m) => m.dispose());
          } else {
            p.mesh.material.dispose();
          }
          trailParticles.current.splice(i, 1);
        } else {
          const progress = p.age / p.maxAge;
          // Fade opacity of the vortex air wake ring
          if (!Array.isArray(p.mesh.material)) {
            p.mesh.material.opacity = (1.0 - progress) * 0.45;
          }
          // Expand diameter of the vortex ring
          p.mesh.scale.setScalar(1.0 + progress * 1.5);
          // Apply velocity (downwash falling speed + drag drift)
          p.mesh.position.addScaledVector(p.velocity, delta);
        }
      }

      // Spawn Player Drone Propeller air trails
      const isBoostingState = keys.boost && currentBattery.current > 0 && !isDestroyedState.current;
      const playerTrailColor = dSpec.color;
      if (droneRef.current && frameTriggerCount % 2 === 0) {
        droneRef.current.propellers.forEach((prop) => {
          const worldPos = new THREE.Vector3();
          prop.getWorldPosition(worldPos);

          const downwashSpeed = isBoostingState ? -6.0 : -3.0;
          const trailSize = isBoostingState ? 0.62 : 0.40;

          const geom = new THREE.RingGeometry(trailSize * 0.7, trailSize, 8);
          // High thrust generates high-temp orange exhaust trails
          const activeColor = isBoostingState ? '#ff5500' : playerTrailColor;
          const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(activeColor),
            transparent: true,
            opacity: isBoostingState ? 0.8 : 0.42,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const mesh = new THREE.Mesh(geom, mat);
          mesh.position.copy(worldPos);
          mesh.rotation.x = Math.PI / 2;
          scene.add(mesh);

          trailParticles.current.push({
            mesh,
            age: 0,
            maxAge: 0.35,
            velocity: new THREE.Vector3(0, downwashSpeed, 0),
          });
        });
      }

      // 6. CLIENT-SIDE MULTIPLAYER GHOST BEHAVIORS (BOTS LOOP)
      botDrones.current.forEach((bot, index) => {
        // Evaluate complex continuous flight coordinate
        const tOffset = time * bot.targetSpeed + bot.phaseOffset;
        const bx = Math.sin(tOffset) * bot.radius;
        const bz = Math.cos(tOffset * 0.7) * (bot.radius * 0.8) + 30;
        const by = 16 + Math.sin(tOffset * 2.2) * 8 + getTerrainHeight(bx, bz);

        const currentBotPos = bot.mesh.position;
        const targetBotPos = new THREE.Vector3(bx, by, bz);

        // Smoothly steer towards calculated coordinates (interpolation slide)
        currentBotPos.lerp(targetBotPos, 2 * delta);

        // Look forward along heading vector
        const lookVector = targetBotPos.clone().sub(currentBotPos).normalize();
        if (lookVector.lengthSq() > 0.001) {
          const targetHeading = Math.atan2(lookVector.x, lookVector.z);
          bot.mesh.rotation.y = THREE.MathUtils.lerp(bot.mesh.rotation.y, targetHeading, 4 * delta);
          
          // Mimic tilt depending on side steering
          bot.mesh.rotation.z = Math.sin(time + index) * 0.15;
          bot.mesh.rotation.x = Math.max(-0.2, Math.min(0.2, lookVector.y * 0.4));
        }

        // Spin propellers of AI drones
        bot.mesh.traverse((m: any) => {
          if (m.geometry && (m.geometry.type === 'BoxGeometry' || m.geometry.type === 'BufferGeometry') && m !== bot.mesh) {
            m.rotation.y += 18.0 * delta;
          }
        });

        // Spawn wind trails for the AI drone rotors
        if (frameTriggerCount % 3 === 0 && bot.propellers) {
          bot.propellers.forEach((prop) => {
            const worldPos = new THREE.Vector3();
            prop.getWorldPosition(worldPos);

            const geom = new THREE.RingGeometry(0.22, 0.35, 6);
            const mat = new THREE.MeshBasicMaterial({
              color: new THREE.Color(bot.color),
              transparent: true,
              opacity: 0.38,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            });
            const mesh = new THREE.Mesh(geom, mat);
            mesh.position.copy(worldPos);
            mesh.rotation.x = Math.PI / 2;
            scene.add(mesh);

            trailParticles.current.push({
              mesh,
              age: 0,
              maxAge: 0.3,
              velocity: new THREE.Vector3(0, -3.0, 0),
            });
          });
        }

        // Active Player-to-AI-Drone physical collision detection and Core Damage system
        if (!isDestroyedState.current) {
          const colliderDist = dronePosition.current.distanceTo(currentBotPos);
          if (colliderDist < 2.1) {
            // Deflect player away
            const pushVector = dronePosition.current.clone().sub(currentBotPos).normalize();
            if (pushVector.lengthSq() === 0) pushVector.set(1, 0, 0); // fallback

            dronePosition.current.addScaledVector(pushVector, 0.45);
            droneVelocity.current.reflect(pushVector).multiplyScalar(0.35); // kinetic rebound deflection

            // Siphon player integrity core health points
            const impactDamage = 15;
            droneHealth.current = Math.max(0, droneHealth.current - impactDamage);
            cameraShakeAmount.current = 1.25; // Shake cameras vigorously
            audioEngine.playCrashImpact();

            if (droneHealth.current <= 0) {
              isDestroyedState.current = true;
              setIsDroneDead(true);
              triggerAlert(`🚨 CRITICAL AVIONICS FAULT: Mid-air kinetic clash with drone ${bot.name} split the fuselage core!`, 'alert');
            } else {
              triggerAlert(`💥 MID-AIR COLLISION: Deflected off AI drone ${bot.name}! Core integrity depreciated by -15%!`, 'alert');
            }
          }
        }
      });

      // 6b. HOSTILE INTERCEPTOR DRONES AND WILD RAPTOR BIRDS BEHAVIOR ENGINE
      hostileEntities.current.forEach((he) => {
        const hMesh = he.mesh;
        const playerPos = dronePosition.current;
        const hPos = hMesh.position;
        const dist = hPos.distanceTo(playerPos);

        // Slow countdowns
        if (he.cooldown > 0) he.cooldown -= delta;
        he.shootTimer += delta;

        // Animate organic flap motions for Raptors
        if (he.type === 'bird' && he.wingL && he.wingR) {
          // Normal sinusoidal high-speed flap depending on state
          const flapSpeed = he.state === 'LOCK' ? 22 : 9;
          const flapAngle = Math.sin(time * flapSpeed) * 0.45;
          he.wingL.rotation.z = flapAngle;
          he.wingR.rotation.z = -flapAngle;
        }

        // Behavior Finite State Machine (FSM)
        if (he.type === 'hunter') {
          // --- CYBER HUNTER INTERCEPTOR ---
          const detectionRange = 85.0;

          if (dist < detectionRange && !isDestroyedState.current && currentBattery.current > 0) {
            if (he.state === 'PATROL') {
              he.state = 'LOCK';
              triggerAlert(`⚠️ DETECTED INTERCEPT: ${he.name} security drone locked! Intrusion alert!`, 'alert');
            }

            // Fly and steer directly towards the player drone
            const flyDir = playerPos.clone().sub(hPos).normalize();
            hPos.addScaledVector(flyDir, he.speed * delta);

            // Look menacingly towards the target path
            hMesh.lookAt(playerPos.x, playerPos.y, playerPos.z);

            // Periodic plasma weapon firing
            if (he.shootTimer > 2.0) {
              he.shootTimer = 0;
              // Generate glowing red light plasma bullet projectile!
              const bGeo = new THREE.SphereGeometry(0.35, 6, 6);
              const bMat = new THREE.MeshBasicMaterial({ color: 0xff0037 });
              const bulletMesh = new THREE.Mesh(bGeo, bMat);
              bulletMesh.position.copy(hPos).add(flyDir.clone().multiplyScalar(1.2)); // offset fire origin
              scene.add(bulletMesh);

              hostileProjectiles.current.push({
                mesh: bulletMesh,
                position: bulletMesh.position,
                velocity: flyDir.clone().multiplyScalar(30.0), // Fast kinetic speed
                age: 0,
                maxAge: 4.0,
              });
            }
          } else {
            // Patrol around original base coordinates inside circular pathing
            he.state = 'PATROL';
            he.phase += delta * 0.8;
            const patrolX = he.basePosition.x + Math.sin(he.phase) * 16.0;
            const patrolZ = he.basePosition.z + Math.cos(he.phase) * 16.0;
            const patrolY = he.basePosition.y + Math.sin(he.phase * 1.5) * 4.0;

            const targetPos = new THREE.Vector3(patrolX, patrolY, patrolZ);
            hPos.lerp(targetPos, 2.5 * delta);

            // Face patrol direction
            hMesh.lookAt(patrolX, patrolY, patrolZ);
          }

          // Collide with player core directly
          if (dist < 3.2 && !isDestroyedState.current) {
            // Deflect player immediately
            const pushVec = playerPos.clone().sub(hPos).normalize().setY(0.4).normalize();
            dronePosition.current.addScaledVector(pushVec, 0.5);
            droneVelocity.current.addScaledVector(pushVec, 4.0);

            droneHealth.current = Math.max(0, droneHealth.current - 12);
            cameraShakeAmount.current = 1.15;
            audioEngine.playCrashImpact();

            if (droneHealth.current <= 0) {
              isDestroyedState.current = true;
              setIsDroneDead(true);
              triggerAlert(`🚨 AVIONICS FAIL: Smashed to pieces by kinetic intercept from ${he.name}!`, 'alert');
            } else {
              triggerAlert(`💥 INTERCEPT DIRECT REBOUND: Rammed by hostile ${he.name}! Core depleted -12%!`, 'alert');
            }
          }
        } else {
          // --- PREY/TERRITORIAL RAPTOR MOUNTAIN FALCON ---
          const territoryNestGate = 50.0;

          if (dist < territoryNestGate && !isDestroyedState.current && currentBattery.current > 0) {
            if (he.state === 'PATROL') {
              he.state = 'LOCK';
              triggerAlert(`🦅 RAPTOR DIVING STRIKE: Predatory falcon ${he.name} swooping down to protect its ridge nests!`, 'info');
            }

            // Swoop down directly at the player!
            const diveDir = playerPos.clone().sub(hPos).normalize();
            hPos.addScaledVector(diveDir, he.speed * delta);

            // Face pointing vector
            hMesh.lookAt(playerPos.x, playerPos.y, playerPos.z);
          } else {
            // Hawk gliding in high orbits around peaks
            he.state = 'PATROL';
            he.phase += delta * 0.95;
            const orbitX = he.basePosition.x + Math.sin(he.phase) * 22.0;
            const orbitZ = he.basePosition.z + Math.cos(he.phase) * 22.0;
            const orbitY = he.basePosition.y + Math.sin(he.phase * 0.7) * 3.0; // lazy altitude drift

            const targetPos = new THREE.Vector3(orbitX, orbitY, orbitZ);
            hPos.lerp(targetPos, 2.0 * delta);

            // Look forward smoothly
            hMesh.lookAt(orbitX, orbitY, orbitZ);
          }

          // Falcon physical claw swipe collision
          if (dist < 3.4 && !isDestroyedState.current) {
            const pushVec = playerPos.clone().sub(hPos).normalize().setY(-0.3).normalize();
            // Aerodynamic wind buffet destabilizes drone roll!
            dronePosition.current.addScaledVector(pushVec, 0.4);
            droneVelocity.current.addScaledVector(pushVec, 3.5);
            droneRotation.current.z += (Math.random() - 0.5) * 1.5; // wild spin hit!

            droneHealth.current = Math.max(0, droneHealth.current - 8);
            cameraShakeAmount.current = 0.85;
            audioEngine.playCrashImpact();

            if (droneHealth.current <= 0) {
              isDestroyedState.current = true;
              setIsDroneDead(true);
              triggerAlert(`🚨 SYSTEM DESTRUCTION: Fatal damage inflicted by mountain predator ${he.name}!`, 'alert');
            } else {
              triggerAlert(`💥 TERRITORIAL MAUL: Predatory falcon ${he.name} claws struck! Health -8% & flight destabilized!`, 'alert');
            }
          }
        }
      });

      // 6c. PHYSICAL BULLETS AND PROJECTILE UPDATE LOOP
      for (let pIdx = hostileProjectiles.current.length - 1; pIdx >= 0; pIdx--) {
        const proj = hostileProjectiles.current[pIdx];
        proj.age += delta;

        // Apply projectile constant kinetic speed
        proj.position.addScaledVector(proj.velocity, delta);

        const distToPlayer = proj.position.distanceTo(dronePosition.current);

        // Collision with player drone
        if (distToPlayer < 2.5 && !isDestroyedState.current) {
          // Apply shield defense mitigation if applicable!
          const activeSpec = droneSpecs.find((d) => d.id === playerStats.equippedDrone) || droneSpecs[0];
          // heavy / elite chassis absorbs some hits
          const dmgFactor = activeSpec.id === 'hyperion_quantum' ? 0.5 : activeSpec.id === 'mammoth_cargo' ? 0.7 : 1.0;
          const hitDamage = Math.round(14 * dmgFactor);

          droneHealth.current = Math.max(0, droneHealth.current - hitDamage);
          cameraShakeAmount.current = 1.0;
          audioEngine.playCrashImpact();

          triggerAlert(`💥 PLASMA IMPACT DETECTED: Patrol drone projectile struck! Took -${hitDamage}% core damage!`, 'alert');

          if (droneHealth.current <= 0) {
            isDestroyedState.current = true;
            setIsDroneDead(true);
            triggerAlert(`🚨 AVIONICS SYSTEM CRASH: Searing plasma direct injection destroyed the main flight deck!`, 'alert');
          }

          // Remove bullet
          scene.remove(proj.mesh);
          proj.mesh.geometry.dispose();
          if (Array.isArray(proj.mesh.material)) {
            proj.mesh.material.forEach((m) => m.dispose());
          } else {
            proj.mesh.material.dispose();
          }
          hostileProjectiles.current.splice(pIdx, 1);
          continue;
        }

        // Out of bounds / Age dissolution
        if (proj.age >= proj.maxAge) {
          scene.remove(proj.mesh);
          proj.mesh.geometry.dispose();
          if (Array.isArray(proj.mesh.material)) {
            proj.mesh.material.forEach((m) => m.dispose());
          } else {
            proj.mesh.material.dispose();
          }
          hostileProjectiles.current.splice(pIdx, 1);
        }
      }

      // 7. ACTIVE MISSION OBJECTIVES MONITOR SYSTEM
      if (activeMission && activeMission.status === 'ACTIVE') {
        const updatedM = { ...activeMission };
        
        // Count down clocks
        updatedM.timeLeft = Math.max(0, updatedM.timeLeft - delta);

        if (updatedM.timeLeft <= 0) {
          updatedM.status = 'FAILED';
          setActiveMission(null);
          audioEngine.playCrashImpact();
          triggerAlert(`MISSION FAILED: Time limit expired for "${updatedM.title}"!`, 'alert');
        } else {
          // --- MISSION TRIAL CLASSIFICATIONS ---
          if (updatedM.type === 'RACE') {
            const activeIdx = updatedM.activeCheckpointIndex;
            const currentRing = updatedM.checkpoints[activeIdx];

            if (currentRing) {
              const ringVec = new THREE.Vector3(...currentRing.position);
              const distToRing = dronePosition.current.distanceTo(ringVec);

              // Update telemetry target distance for HUD tracker
              setTelemetry((prev) => ({ ...prev, targetDistance: distToRing }));

              // Animate ring lights visually pulsing
              const activeVisualGroup = world.checkpointRings.find((r) => r.id === currentRing.id);
              if (activeVisualGroup) {
                // Pulse size
                const ringScale = 1.0 + Math.sin(time * 5) * 0.08;
                activeVisualGroup.group.scale.set(ringScale, ringScale, ringScale);
                
                // Color green for active ring and gray for others
                (activeVisualGroup.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0x00ff88);
                activeVisualGroup.light.intensity = 4.0;
              }

              // Color rest of the rings as neutral dim white
              world.checkpointRings.forEach((r) => {
                if (r.id !== currentRing.id) {
                  (r.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0x3e4a56);
                  r.light.intensity = 0.5;
                }
              });

              if (distToRing < 5.8) {
                // Completed this ring marker!
                audioEngine.playCheckpointBeep();
                currentRing.completed = true;
                
                if (activeIdx + 1 >= updatedM.checkpoints.length) {
                  // ALL RINGS CLEARED! MISSION COMPLETED SUCCESS!
                  updatedM.status = 'COMPLETED';
                  setPlayerStats((pts) => ({
                    ...pts,
                    credits: pts.credits + updatedM.reward,
                    highScore: Math.max(pts.highScore, pts.credits + updatedM.reward),
                  }));
                  triggerAlert(`TIMRIAL CLEAR! Earned +${updatedM.reward} Credits!`, 'success');
                  setActiveMission(null);
                } else {
                  updatedM.activeCheckpointIndex += 1;
                  triggerAlert(`CLEARED RING ${activeIdx + 1}/${updatedM.checkpoints.length}! Next ring highlighted.`, 'success');
                  setActiveMission(updatedM);
                }
              }
            }
          } else if (updatedM.type === 'CARGO_DELIVERY') {
            const targetPos = new THREE.Vector3(...updatedM.cargoTarget!);
            const distToTarget = dronePosition.current.distanceTo(targetPos);

            setTelemetry((prev) => ({ ...prev, targetDistance: distToTarget }));

            // Target landing pad coordinates details
            world.landingPads.forEach((pad) => {
              const disc = dronePosition.current.distanceTo(pad.mesh.position);
              if (disc < 5.4) {
                // Check if drone has landed safely: slow speed, level vertical angle
                const velocityM = droneVelocity.current.length();
                const totalTilt = Math.abs(droneRotation.current.x) + Math.abs(droneRotation.current.z);

                if (velocityM < 2.5 && totalTilt < 0.22) {
                  // SAFE SECURE DOCK!
                  updatedM.status = 'COMPLETED';
                  setPlayerStats((pts) => ({
                    ...pts,
                    credits: pts.credits + updatedM.reward,
                    highScore: Math.max(pts.highScore, pts.credits + updatedM.reward),
                  }));
                  audioEngine.playCheckpointBeep();
                  triggerAlert(`PAYLOAD SECURELY DOCKED! Earned +${updatedM.reward} Credits!`, 'success');
                  setActiveMission(null);
                } else if (frameTriggerCount % 120 === 0 && dronePosition.current.y < pad.mesh.position.y + 0.8) {
                  triggerAlert("AVIONICS WARN: Stabilise pitch & slow down velocity to trigger cargo locking clamps!", "alert");
                }
              }
            });
          } else if (updatedM.type === 'EXPLORATION') {
            const targetPos = new THREE.Vector3(...updatedM.cargoTarget!);
            const distToTarget = dronePosition.current.distanceTo(targetPos);

            setTelemetry((prev) => ({ ...prev, targetDistance: distToTarget }));

            if (distToTarget < 6.5) {
              // Hover lock timer count
              hoverCheckTimer.current += delta;
              if (frameTriggerCount % 30 === 0) {
                triggerAlert(`SCANNING FOREST: Keep hovering... ${Math.round(4 - hoverCheckTimer.current)}s`, 'info');
              }

              if (hoverCheckTimer.current >= 3.0) {
                hoverCheckTimer.current = 0;
                updatedM.status = 'COMPLETED';
                setPlayerStats((pts) => ({
                  ...pts,
                  credits: pts.credits + updatedM.reward,
                  highScore: Math.max(pts.highScore, pts.credits + updatedM.reward),
                }));
                audioEngine.playCheckpointBeep();
                triggerAlert(`RECON CLASSIFIED COMPLETE: Earned +${updatedM.reward} Credits!`, 'success');
                setActiveMission(null);
              }
            } else {
              hoverCheckTimer.current = 0;
            }
          }
        }
      } else {
        // No mission active: clear telemetry target
        if (frameTriggerCount % 60 === 0) {
          setTelemetry((prev) => ({ ...prev, targetDistance: undefined }));
        }
      }

      // 8. THIRD-PERSON CAMERA SPRINGARM LERP CALCULATIONS
      const idealOffset = new THREE.Vector3(0, 4.4, -9.5); // follow trailing coordinates
      idealOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), droneRotation.current.y);
      const idealLook = new THREE.Vector3(0, 0.4, 2.5);
      idealLook.applyAxisAngle(new THREE.Vector3(0, 1, 0), droneRotation.current.y);

      const targetCameraPos = dronePosition.current.clone().add(idealOffset);
      camera.position.lerp(targetCameraPos, 6.2 * delta); // lerping following springarm

      const targetCameraLook = dronePosition.current.clone().add(idealLook);

      // Apply tactile camera shaking if there's active impact kinetics
      if (cameraShakeAmount.current > 0.01) {
        const shakeX = (Math.random() - 0.5) * cameraShakeAmount.current;
        const shakeY = (Math.random() - 0.5) * cameraShakeAmount.current;
        const shakeZ = (Math.random() - 0.5) * cameraShakeAmount.current;
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        camera.position.z += shakeZ;
        cameraShakeAmount.current *= Math.exp(-4.5 * delta); // decay decay strength
      }

      camera.lookAt(targetCameraLook);

      // Render updated Frame viewport
      renderer.render(scene, camera);

      // React integration throttler: update statistics state at 12Hz to prevent bottlenecks
      frameTriggerCount++;
      if (frameTriggerCount % 5 === 0) {
        setTelemetry({
          speed: currentSpeed,
          altitude: Math.max(0, dronePosition.current.y - currentHeight),
          battery: currentBattery.current,
          pitch: droneRotation.current.x * (180 / Math.PI),
          roll: droneRotation.current.z * (180 / Math.PI),
          yaw: droneRotation.current.y * (180 / Math.PI),
          health: Math.round(droneHealth.current),
          isDestroyed: isDestroyedState.current,
          targetDistance: activeMission ? telemetry.targetDistance : undefined,
          posX: dronePosition.current.x,
          posZ: dronePosition.current.z,
          windSpeed: windSpeed,
          windAngle: windAngle,
        });

        // Compute projected screen-coordinates of active AI Drones for hovering name indicators
        if (botDrones.current && botDrones.current.length > 0 && camera) {
          const list = botDrones.current.map((bot) => {
            const pos = bot.mesh.position.clone();
            const dist = dronePosition.current.distanceTo(pos);
            
            // project onto 2D screen coordinates
            const tempV = pos.clone();
            tempV.y += 1.4; // float name tags 1.4m above drone body base
            tempV.project(camera);
            
            const visible = tempV.z <= 1.0;
            const screenX = (tempV.x * 0.5 + 0.5) * 100;
            const screenY = (-(tempV.y * 0.5) + 0.5) * 100;
            
            const approxSpeed = Math.round(bot.targetSpeed * bot.radius * 75);

            return {
              name: bot.name,
              x: pos.x,
              y: pos.y,
              z: pos.z,
              speed: approxSpeed + Math.round(Math.sin(time * 4) * 2),
              dist: Math.round(dist),
              color: bot.color,
              screenX,
              screenY,
              visible
            };
          });
          setAiBotsData(list);
        }
      }
    };

    gameLoop();

    return () => {
      cancelAnimationFrame(animFrameId);
    };
  }, [isPlaying, activeMission, playerStats.equippedDrone]);

  // Restart back to starting strip runway Camp base
  const handleRespawn = () => {
    dronePosition.current.set(0, getTerrainHeight(0, -10) + 0.8, -10);
    droneVelocity.current.set(0, 0, 0);
    // Orient look north
    droneRotation.current.set(0, 0, 0);
    currentBattery.current = 100.0;
    droneHealth.current = 100.0;
    isDestroyedState.current = false;
    setIsDroneDead(false);
    triggerAlert('DRONE RESET: Avionics restored & carbon cell recharged at HQ runway.', 'info');
  };

  // Immediate nanorobotic repair that deducts credits and repairs on the coordinates
  const handleFieldRepair = () => {
    if (playerStats.credits >= 50) {
      setPlayerStats((pts) => ({
        ...pts,
        credits: Math.max(0, pts.credits - 50),
      }));
      droneHealth.current = 100.0;
      currentBattery.current = 100.0;
      isDestroyedState.current = false;
      setIsDroneDead(false);
      
      // Gentle altitude hoist to avoid repeating collision triggers
      dronePosition.current.y += 1.2;
      droneVelocity.current.set(0, 1.5, 0);
      
      triggerAlert('FIELD REPAIR: Nanobots hotwired avionics! -50 Credits.', 'success');
    } else {
      triggerAlert('REPAIR FAULT: Field rebuilding cost requires 50 Credits!', 'alert');
    }
  };

  // Reset entire statistics progress
  const handleSuperReset = () => {
    if (window.confirm('Do you want to reset all earned Credits, fleet unlocks, and modular upgrades?')) {
      const defState: PlayerStats = {
        credits: 0,
        highScore: 0,
        unlockedDrones: ['phantom_x'],
        equippedDrone: 'phantom_x',
        upgrades: {
          phantom_x: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
          stinger_racer: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
          mammoth_cargo: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
          aero_stealth: { thrust: 1, agility: 1, battery: 1, gyro: 1 },
        }
      };
      setPlayerStats(defState);
      localStorage.setItem('aeropoly_earth_stats', JSON.stringify(defState));
      setActiveMission(null);
      setIsShopOpen(false);
      triggerAlert('System memory formatted successfully.', 'alert');
      setTimeout(() => {
        window.location.reload();
      }, 500);
    }
  };

  // Click handler to lock pointer and sound triggering context
  const handleInitiateGame = () => {
    setIsPlaying(true);
    setIsMuted(false);
    // Start audio synthetic nodes
    setTimeout(() => {
      audioEngine.init();
      audioEngine.setMute(false);
      triggerAlert("SYSTEM RECEPTORS BOUND: Keyboard navigation connected.", 'success');
    }, 150);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-zinc-950 font-sans flex flex-col justify-between">
      
      {/* 3D CANVAS PORT ELEMENT COVERING SCREEN */}
      <div 
        ref={mountRef} 
        id="threejs-canvas-viewport"
        className="absolute inset-0 z-10 w-full h-full cursor-crosshair select-none"
      />

      {/* REACT FLOATING DESIGN OVERLAYS / UI GLASS */}
      {isPlaying && (
        <>
          {/* 🔮 HOVERING AI DRONE PROJECTED TAGS */}
          {aiBotsData.map((bot) => {
            if (!bot.visible) return null;
            const opacity = Math.max(0, Math.min(1, (280 - bot.dist) / 100));
            if (opacity <= 0) return null;

            return (
              <div
                key={bot.name}
                className="absolute pointer-events-none z-20 font-mono -translate-x-1/2 -translate-y-full flex flex-col items-center select-none"
                style={{
                  left: `${bot.screenX}%`,
                  top: `${bot.screenY}%`,
                  opacity: opacity,
                }}
              >
                <div className="relative flex flex-col items-center">
                  <div 
                    className="px-2 py-1 bg-zinc-950/90 border border-solid rounded-xl text-[8.5px] font-bold flex flex-col gap-0.5 shadow-2xl min-w-[95px]"
                    style={{ borderColor: bot.color }}
                  >
                    <div className="flex justify-between items-center gap-1.5">
                      <span className="font-extrabold truncate max-w-[55px]" style={{ color: bot.color }}>{bot.name}</span>
                      <span className="text-zinc-500 text-[6.5px] bg-zinc-900 border border-zinc-800 px-0.5 rounded leading-none">RIVAL</span>
                    </div>
                    <div className="h-[1px] w-full bg-zinc-900 my-0.5" />
                    <div className="flex justify-between text-[7px] text-zinc-400">
                      <span>DIS:</span>
                      <span className="text-yellow-400 font-bold">{bot.dist}m</span>
                    </div>
                    <div className="flex justify-between text-[7px] text-zinc-400">
                      <span>SPD:</span>
                      <span className="text-cyan-400 font-bold">{bot.speed} m/s</span>
                    </div>
                  </div>
                  <div 
                    className="w-0 h-1 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-4" 
                    style={{ borderTopColor: bot.color }}
                  />
                  <div className="w-1 h-1 rounded-full animate-ping opacity-75" style={{ backgroundColor: bot.color }} />
                </div>
              </div>
            );
          })}

          <HUD
            telemetry={telemetry}
            activeMission={activeMission}
            missions={missionsList}
            isMuted={isMuted}
            onToggleMute={() => setIsMuted(!isMuted)}
            onOpenShop={() => setIsShopOpen(true)}
            onStartMission={handleStartMission}
            onAbortMission={handleAbortMission}
            credits={playerStats.credits}
            isHudCompact={isHudCompact}
            onToggleCompact={() => setIsHudCompact(!isHudCompact)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            showGamepad={showVirtualGamepad}
            onToggleGamepad={() => setShowVirtualGamepad(!showVirtualGamepad)}
          />
          {showVirtualGamepad && !isShopOpen && !isDroneDead && (
            <VirtualController
              keysRef={keysRef}
              showGamepad={showVirtualGamepad}
              onClose={() => setShowVirtualGamepad(false)}
            />
          )}
          <div className="absolute top-20 right-6 z-30 pointer-events-auto select-none mt-2">
            <Minimap
              droneX={telemetry.posX ?? 0}
              droneZ={telemetry.posZ ?? -10}
              droneYaw={telemetry.yaw ?? 0}
              activeMission={activeMission}
              isCompact={isHudCompact}
              botDrones={aiBotsData}
              hostileDrones={hostileEntities.current.map((he) => ({
                id: he.id,
                name: he.name,
                type: he.type,
                x: he.mesh.position.x,
                y: he.mesh.position.y,
                z: he.mesh.position.z,
                state: he.state
              }))}
            />
          </div>
        </>
      )}

      {/* FLYING GENTLE ALERTS DRAWER FOR TELEMETRY OR NOTICES */}
      {showNotification && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-40 pointer-events-none select-none max-w-sm w-full animate-bounce">
          <div className={`p-4 rounded-xl border backdrop-blur-md shadow-2xl text-center text-xs font-bold leading-5 tracking-wide flex items-center justify-center gap-2 font-mono ${
            notificationColor === 'success' 
              ? 'bg-emerald-950/90 border-emerald-500/55 text-emerald-400' 
              : notificationColor === 'alert'
              ? 'bg-rose-950/90 border-rose-500/55 text-rose-400'
              : 'bg-zinc-900/90 border-zinc-700/55 text-sky-400'
          }`}>
            <Sparkles className="w-4 h-4 animate-spin" />
            <span>{showNotification}</span>
          </div>
        </div>
      )}

      {/* RE-SPAWN ACTION BAR FOR QUICK CORRECTIONS */}
      {isPlaying && (
        <div className="absolute bottom-6 left-1/4 -translate-x-1/2 z-30 pointer-events-auto flex gap-2">
          <button
            onClick={handleRespawn}
            className="px-4 py-2 bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg select-none cursor-pointer transition-all"
            title="Teleport drone back directly to startup valley campaign platform"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Respawn [R]</span>
          </button>
        </div>
      )}

      {/* INITIAL START WELCOME DISPLAY PORTAL */}
      {!isPlaying && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-950/98 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-zinc-900/95 border border-zinc-800/80 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-2xl relative overflow-hidden">
            
            {/* Visual aesthetic decoration layout (Grid lines) */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.1),transparent_70%)] pointer-events-none" />
            
            {/* Floating logo/drone decoration */}
            <div className="p-4 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl mb-5 flex items-center justify-center animate-bounce shadow-[0_0_15px_rgba(6,182,212,0.2)]">
              <Navigation className="w-9 h-9 text-cyan-400 rotate-45" />
            </div>

            <h1 className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 tracking-tight font-sans uppercase drop-shadow-[0_0_15px_rgba(14,165,233,0.3)]">
              Globe Runners
            </h1>
            <div className="text-amber-500 font-mono tracking-[0.25em] text-[11px] sm:text-xs uppercase bg-amber-500/10 px-4 py-1 rounded-full border border-amber-500/30 animate-pulse mt-1 mb-5">
              🚀 AERO DRIVE
            </div>

            <p className="text-xs sm:text-sm text-zinc-350 leading-relaxed max-w-lg mb-8">
              Take helm of revolutionary dual-core quantum fighter drones in an infinite open-world archipelago where real-time meteorological wind storms, ocean tides, and sudden lightning strikes shift flight coefficients. Clear racing rings and complete dangerous cargo hauls to expand your custom hangar!
            </p>

            <div className="flex flex-col sm:flex-row gap-4 w-full justify-center mb-8">
              <button
                onClick={handleInitiateGame}
                className="w-full sm:w-auto px-8 py-3.5 bg-cyan-500 hover:bg-cyan-400 text-zinc-950 text-xs font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.35)] active:scale-95 transition-all duration-300"
              >
                <Play className="w-4 h-4 fill-current text-zinc-950" />
                <span>Begin Simulation</span>
              </button>

              <button
                onClick={handleSuperReset}
                className="w-full sm:w-auto px-6 py-3 border border-zinc-800 hover:border-zinc-700 bg-zinc-900/50 hover:bg-zinc-800/80 text-zinc-400 hover:text-zinc-200 text-xs font-semibold rounded-2xl cursor-pointer transition-colors"
                title="Clears all saved progress of high scores and unlocked parts"
              >
                Format Statistics
              </button>
            </div>

            {/* Quick Reference guides */}
            <div className="border-t border-zinc-800/80 pt-6 w-full text-left">
              <h3 className="text-[10px] font-black text-cyan-400 uppercase tracking-widest font-mono mb-2 text-center">Avionics Keys & Flight Controllers</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-zinc-400 font-mono">
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Pitch (Forward/Backward):</span>
                  <span className="text-zinc-300 font-bold">W / S</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Strafe / Roll Tilting:</span>
                  <span className="text-zinc-300 font-bold">A / D</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Yaw Axis Rotation:</span>
                  <span className="text-zinc-300 font-bold">Q / E</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Climb Altitude:</span>
                  <span className="text-zinc-300 font-bold">Space / R-Shift</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Descend Altitude:</span>
                  <span className="text-zinc-300 font-bold">C / R-Ctrl</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900/50 py-1">
                  <span>Speed Turbo Burner:</span>
                  <span className="text-zinc-300 font-bold">Hold L-Shift</span>
                </div>
              </div>
              <div className="mt-4 text-[10px] text-zinc-500 font-mono text-center">
                * Note: Enable sound context to drive the real-time procedural motor acoustics synthesizer.
              </div>
            </div>

          </div>
        </div>
      )}

      {/* DYNAMIC HANGAR PARTS/UPGRADE SHOP OVERLAY MODAL */}
      {isShopOpen && (
        <DroneShop
          playerStats={playerStats}
          droneSpecs={droneSpecs}
          onEquip={handleEquipDrone}
          onUnlock={handleUnlockDrone}
          onUpgrade={handleUpgradeSpecs}
          onClose={() => setIsShopOpen(false)}
        />
      )}

      {/* 🛑 CRITICAL DESTROYED SYSTEM DIALOG OVERLAY */}
      {isDroneDead && (
        <div id="destroyed-viewport-dialog" className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in pointer-events-auto">
          <div className="w-full max-w-sm bg-zinc-900 border border-rose-500/60 rounded-3xl p-6 flex flex-col items-center text-center shadow-[0_0_50px_rgba(239,68,68,0.25)] relative overflow-hidden">
            
            {/* Pulsing red background flare indicator */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-rose-500 to-transparent animate-pulse" />
            <div className="absolute -top-12 w-48 h-48 bg-rose-500/10 blur-[80px] rounded-full pointer-events-none" />

            <div className="w-14 h-14 bg-rose-500/10 border border-rose-500/30 text-rose-500 rounded-full flex items-center justify-center mb-4 animate-pulse">
              <ShieldAlert className="w-8 h-8" />
            </div>

            <span className="text-[10px] font-black uppercase tracking-widest text-rose-500 mb-1 font-mono">AVIONICS CRITICAL FAILURE</span>
            <h2 className="text-xl font-bold tracking-tight text-white mb-2 uppercase">
              Chassis Core Fractured
            </h2>
            
            <p className="text-xs text-zinc-400 mb-5 leading-relaxed max-w-xs">
              Your drone fuselage suffered complete structural collapse due to high-stress kinetic impacts. System telemetry has halted.
            </p>

            {/* Error metadata details */}
            <div className="w-full bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3 mb-6 font-mono text-left space-y-1.5 text-[11px] text-zinc-400">
              <div className="flex justify-between">
                <span className="text-zinc-500">Avionics integrity:</span>
                <span className="text-rose-500 font-bold">0% (FRACTURED)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Failure Axis:</span>
                <span className="text-sky-400">X: {Math.round(dronePosition.current.x)} / Z: {Math.round(dronePosition.current.z)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Available Credits:</span>
                <span className="text-yellow-500 font-bold">{playerStats.credits} CR</span>
              </div>
            </div>

            {/* Actions for players */}
            <div className="flex flex-col gap-2.5 w-full">
              {/* Field repair button */}
              <button
                disabled={playerStats.credits < 50}
                onClick={handleFieldRepair}
                className={`w-full py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 tracking-wide transition-all uppercase select-none ${
                  playerStats.credits >= 50
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-lg shadow-emerald-500/10 active:scale-98 cursor-pointer'
                    : 'bg-zinc-800 border border-zinc-700 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Nanorobotic Field Repair (-50 CR)</span>
              </button>

              {/* Respawn button */}
              <button
                onClick={handleRespawn}
                className="w-full py-3 px-4 bg-zinc-950 hover:bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-zinc-700 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all active:scale-98 uppercase select-none cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-rose-500" />
                <span>Reset to Camp Basin Runway (FREE)</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
