import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Navigation, Compass } from 'lucide-react';
import { getTerrainHeight } from './WorldEngine';
import { Mission } from '../types';

interface MinimapProps {
  droneX: number;
  droneZ: number;
  droneYaw: number; // in degrees
  activeMission: Mission | null;
  landingPads?: { id: string; name: string; x: number; z: number }[];
  allCheckpoints?: { id: string; position: [number, number, number] }[];
  isCompact?: boolean;
  botDrones?: { name: string; x: number; y: number; z: number; color: string }[];
  hostileDrones?: { id: string; name: string; type: 'hunter' | 'bird'; x: number; y: number; z: number; state: string }[];
}

// Pre-defined static coordinates in case they are not resolved dynamically
const DEFAULT_LANDING_PADS = [
  { id: 'home', name: 'Valley Camp HQ', x: 0, z: -10 },
  { id: 'pad_north', name: 'Ridge Peak Shelter', x: 120, z: -150 },
  { id: 'pad_east', name: 'Coastal Delta Dock', x: 180, z: 120 },
  { id: 'pad_west', name: 'Sunset Ravine Base', x: -160, z: -60 },
  { id: 'pad_south', name: 'Ancient Forest Outpost', x: -80, z: 190 },
];

const DEFAULT_CHECKPOINTS = [
  { id: 'ring_1', position: [-40, 15, -50] as [number, number, number] },
  { id: 'ring_2', position: [-90, 22, -110] as [number, number, number] },
  { id: 'ring_3', position: [-140, 30, -170] as [number, number, number] },
  { id: 'ring_4', position: [-50, 44, -210] as [number, number, number] },
  { id: 'ring_5', position: [40, 35, -160] as [number, number, number] },
  { id: 'ring_6', position: [100, 32, -90] as [number, number, number] },
  { id: 'ring_7', position: [60, 20, -20] as [number, number, number] },
  { id: 'ring_8', position: [-10, 12, 20] as [number, number, number] },
];

export const Minimap: React.FC<MinimapProps> = ({
  droneX,
  droneZ,
  droneYaw,
  activeMission,
  landingPads = DEFAULT_LANDING_PADS,
  allCheckpoints = DEFAULT_CHECKPOINTS,
  isCompact = false,
  botDrones = [],
  hostileDrones = [],
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dronePosRef = useRef({ x: droneX, z: droneZ, yaw: droneYaw });
  const [hoveredMarker, setHoveredMarker] = useState<any | null>(null);

  // Update refs to prevent React state commit cycle lag in the main loop
  useEffect(() => {
    dronePosRef.current = { x: droneX, z: droneZ, yaw: droneYaw };
  }, [droneX, droneZ, droneYaw]);

  // Parameters for the orthographic viewport
  const mapScale = 85; // diameter viewed in viewport (how many meters seen)
  const radius = 80; // pixel radius from map center

  // Three.js instances
  useEffect(() => {
    if (!canvasRef.current || !mountRef.current) return;

    const canvasWidth = radius * 2;
    const canvasHeight = radius * 2;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040508); // pitch-black radar color

    // Orthographic top-down camera
    const camera = new THREE.OrthographicCamera(
      -mapScale, mapScale,
      mapScale, -mapScale,
      1, 1000
    );
    camera.position.set(0, 150, 0);
    camera.lookAt(0, 0, 0);
    camera.up.set(0, 0, -1); // Negative Z is North (UP in map)

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: false,
    });
    renderer.setSize(canvasWidth, canvasHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Holographic topographical scan grid mesh
    const gridSegments = 14;
    const gridGeom = new THREE.PlaneGeometry(mapScale * 2.2, mapScale * 2.2, gridSegments, gridSegments);
    gridGeom.rotateX(-Math.PI / 2); // Lay flat on XZ plane

    const posAttr = gridGeom.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < posAttr.count; i++) {
      colors.push(0, 0.4, 0.5); // Default dark cyan shade
    }
    gridGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const gridMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const gridMesh = new THREE.Mesh(gridGeom, gridMat);
    scene.add(gridMesh);

    // Animating state
    let animId = 0;

    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);

      const dPos = dronePosRef.current;

      // Position camera directly over drone coordinates
      camera.position.set(dPos.x, 150, dPos.z);
      camera.lookAt(dPos.x, 0, dPos.z);

      // Centering and deforming topographical scanning grid
      gridMesh.position.set(dPos.x, 0, dPos.z);

      // Procedural terrain mesh deformation under camera lens
      const positions = gridGeom.attributes.position;
      const colAttr = gridGeom.attributes.color;

      for (let i = 0; i < positions.count; i++) {
        const localX = positions.getX(i);
        const localZ = positions.getZ(i);

        const worldX = dPos.x + localX;
        const worldZ = dPos.z + localZ;

        // Fetch land elevation from procedural world generator
        const height = getTerrainHeight(worldX, worldZ);
        positions.setY(i, height);

        // Grid Coloring: map elevation to color tone (Teal topographical scan theme)
        const baseCol = new THREE.Color(0x06b6d4); // light cyan
        const deepCol = new THREE.Color(0x08172c); // dark space blue
        const interp = Math.min(1, Math.max(0, height / 32));
        const valColor = deepCol.clone().lerp(baseCol, interp);

        // Highlight sea-coastal lines
        if (height < 3.3) {
          valColor.setHex(0x003d6d); // blue sea bed grid
        }

        colAttr.setXYZ(i, valColor.r, valColor.g, valColor.b);
      }

      positions.needsUpdate = true;
      colAttr.needsUpdate = true;

      // Render view-port frames
      renderer.render(scene, camera);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      gridGeom.dispose();
      gridMat.dispose();
    };
  }, []);

  // Compute absolute CSS positioning and boundary edge clamping coordinates for HTML overlays
  const getOverlayMarkers = () => {
    const list: {
      id: string;
      label: string;
      fullName: string;
      type: 'hq' | 'pad' | 'checkpoint' | 'active_checkpoint' | 'bot';
      left: number; // css percentage or exact px
      top: number;
      dist: number;
      isClamped: boolean;
      clampedAngle: number;
      color?: string;
    }[] = [];

    // Local positions helper
    const calculateCoordinates = (
      tx: number, 
      tz: number, 
      id: string, 
      name: string, 
      fullName: string, 
      markerType: 'hq' | 'pad' | 'checkpoint' | 'active_checkpoint' | 'bot'
    ) => {
      const dx = tx - droneX;
      const dz = tz - droneZ;
      const dist = Math.sqrt(dx * dx + dz * dz);

      let px = (dx / mapScale) * radius;
      let py = (dz / mapScale) * radius;
      let isClamped = false;
      let clampedAngle = 0;

      // Bound clamping around our circular edge
      const maxRadiusDist = radius - 8;
      if (Math.sqrt(px * px + py * py) > maxRadiusDist) {
        isClamped = true;
        clampedAngle = Math.atan2(py, px);
        px = Math.cos(clampedAngle) * maxRadiusDist;
        py = Math.sin(clampedAngle) * maxRadiusDist;
      }

      list.push({
        id,
        label: name,
        fullName,
        type: markerType,
        left: radius + px,
        top: radius + py,
        dist,
        isClamped,
        clampedAngle,
      });
    };

    // 1. Map Landing Pads
    landingPads.forEach((pad) => {
      const isHome = pad.id === 'home';
      calculateCoordinates(
        pad.x,
        pad.z,
        pad.id,
        isHome ? 'HQ' : pad.name.split(' ')[0], // abbreviation for tight map spaces
        isHome ? 'Valley Camp HQ' : pad.name,   // descriptive full name for tooltips
        isHome ? 'hq' : 'pad'
      );
    });

    // 2. Map Checkpoint Rings
    if (activeMission && activeMission.status === 'ACTIVE') {
      if (activeMission.type === 'RACE') {
        // Race mode: Map out only checkpoints
        activeMission.checkpoints.forEach((cp, idx) => {
          const isActive = idx === activeMission.activeCheckpointIndex;
          if (cp.completed) return; // skip completed

          calculateCoordinates(
            cp.position[0],
            cp.position[2],
            cp.id,
            isActive ? `R${idx + 1}` : `${idx + 1}`,
            isActive ? `Active Race Checkpoint #${idx + 1}` : `Standby Race Checkpoint #${idx + 1}`,
            isActive ? 'active_checkpoint' : 'checkpoint'
          );
        });
      } else if (activeMission.cargoTarget) {
        // Cargo/Delivery/Explorations have a single target pad coordinate
        const t = activeMission.cargoTarget;
        calculateCoordinates(
          t[0],
          t[2],
          'active_mission_target',
          'PAYLOAD',
          'Payload Landing Spot',
          'active_checkpoint'
        );
      }
    }

    // 3. Map AI Drones
    if (botDrones && botDrones.length > 0) {
      botDrones.forEach((bot) => {
        calculateCoordinates(
          bot.x,
          bot.z,
          `bot_${bot.name}`,
          'AI',
          bot.name,
          'bot'
        );
        const last = list[list.length - 1];
        if (last) {
          last.color = bot.color;
        }
      });
    }

    // 3b. Map Hostile Threat NPCs (Red Blips on Radar)
    if (hostileDrones && hostileDrones.length > 0) {
      hostileDrones.forEach((threat) => {
        calculateCoordinates(
          threat.x,
          threat.z,
          `threat_${threat.id}`,
          threat.type === 'hunter' ? 'TRT' : 'BIRD',
          threat.name,
          'threat' as any
        );
        const last = list[list.length - 1];
        if (last) {
          last.color = '#ff1d45'; // Alarm glowing crimson red
        }
      });
    }

    return list;
  };

  const markers = getOverlayMarkers();

  return (
    <div
      id="minisec-radar-deck"
      className={`relative select-none pointer-events-auto flex flex-col items-center bg-black/92 backdrop-blur-md rounded-2xl border border-cyan-500/30 p-2.5 shadow-[0_0_18px_rgba(6,182,212,0.18)] transition-all duration-300 ${
        isCompact ? 'w-48' : 'w-52'
      }`}
    >
      {/* Top Banner Details */}
      <div className="flex justify-between items-center w-full mb-1 border-b border-zinc-900 pb-1 text-[8px] font-mono tracking-widest text-zinc-500">
        <span className="flex items-center gap-1">
          <Compass className="w-3 h-3 text-cyan-400 animate-spin" style={{ animationDuration: '8s' }} /> RADAR VECTOR
        </span>
        <span className="text-cyan-400 font-bold">1X RANGE</span>
      </div>

      {/* Radar Main Circle Element */}
      <div
        ref={mountRef}
        className="relative rounded-full border border-zinc-800 bg-zinc-950 flex items-center justify-center overflow-hidden shadow-[inset_0_0_15px_rgba(0,0,0,0.85)]"
        style={{ width: radius * 2, height: radius * 2 }}
      >
        {/* ThreeJS Sub-canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 rounded-full select-none"
          style={{ width: radius * 2, height: radius * 2 }}
        />

        {/* Tactical Crosshairs & Sonar Rings visual layers */}
        <div className="absolute inset-0 border border-zinc-800/40 rounded-full scale-50 pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-cyan-500/10 pointer-events-none" />
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-cyan-500/10 pointer-events-none" />

        {/* Sonar sweep rotating line */}
        <div 
          className="absolute inset-0 pointer-events-none bg-[conic-gradient(from_0deg,rgba(6,182,212,0.15)_0deg,transparent_60deg)] rounded-full animate-spin" 
          style={{ animationDuration: '3.5s' }}
        />

        {/* COMPASS HEADING DIALS */}
        <div className="absolute top-1 text-[7px] font-black font-mono text-zinc-500 text-center tracking-tighter">N</div>
        <div className="absolute bottom-1 text-[7px] font-black font-mono text-zinc-500 text-center tracking-tighter">S</div>
        <div className="absolute left-1 text-[7px] font-black font-mono text-zinc-500 text-center tracking-tighter">W</div>
        <div className="absolute right-1 text-[7px] font-black font-mono text-zinc-500 text-center tracking-tighter">E</div>

        {/* DYNAMIC HTML SCROLLING WAYPOINTS & CLAMPED EDGE BADGES */}
        {markers.map((marker) => {
          const isClamped = marker.isClamped;

          // CSS offsets for exact projection alignment
          const style: React.CSSProperties = {
            position: 'absolute',
            left: `${marker.left}px`,
            top: `${marker.top}px`,
            transform: 'translate(-50%, -50%)',
          };

          if (marker.type === 'active_checkpoint') {
            return (
              <div 
                key={marker.id} 
                className="z-10 cursor-help" 
                style={style}
                onMouseEnter={() => setHoveredMarker(marker)}
                onMouseLeave={() => setHoveredMarker(null)}
              >
                {isClamped ? (
                  // Clamped pointer
                  <div
                    className="relative flex items-center justify-center text-[8px] font-black font-mono h-4 w-4 rounded-full bg-emerald-500 text-zinc-950"
                    style={{ transform: `rotate(${marker.clampedAngle * (180 / Math.PI) + 90}deg)` }}
                  >
                    <div className="absolute -top-1 w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[4px] border-b-emerald-500 transform rotate-180" />
                    <span className="text-[7px]" style={{ transform: `rotate(${-marker.clampedAngle * (180 / Math.PI) - 90}deg)` }}>
                      R
                    </span>
                  </div>
                ) : (
                  // Actual waypoint position (pulsating node)
                  <div className="flex flex-col items-center">
                    <div className="h-4 w-4 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]">
                      <span className="text-[7px] font-black text-emerald-300 font-mono tracking-tighter">R</span>
                    </div>
                    <span className="text-[6px] font-mono font-bold text-emerald-400 bg-zinc-950/70 scale-90 px-0.5 rounded mt-0.5">
                      {Math.round(marker.dist)}m
                    </span>
                  </div>
                )}
              </div>
            );
          }

          if (marker.type === 'checkpoint') {
            // Dormant / Standby future race checkpoints
            if (isClamped) return null; // do not crowd clamp dormant rings
            return (
              <div 
                key={marker.id} 
                className="z-10 cursor-help" 
                style={style}
                onMouseEnter={() => setHoveredMarker(marker)}
                onMouseLeave={() => setHoveredMarker(null)}
              >
                <div className="h-2.5 w-2.5 rounded-full border border-emerald-500/70 bg-emerald-950/60 flex items-center justify-center opacity-60">
                  <span className="text-[5px] text-emerald-400 font-mono">{marker.label}</span>
                </div>
              </div>
            );
          }

          if (marker.type === 'hq' || marker.type === 'pad') {
            // Landing bases
            const isHome = marker.type === 'hq';
            const colorClass = isHome ? 'bg-sky-500 text-zinc-950' : 'bg-cyan-500 text-zinc-950';
            const ringColors = isHome ? 'border-sky-400/80' : 'border-cyan-400/80';

            return (
              <div 
                key={marker.id} 
                className="z-10 cursor-help" 
                style={style}
                onMouseEnter={() => setHoveredMarker(marker)}
                onMouseLeave={() => setHoveredMarker(null)}
              >
                {isClamped ? (
                  // Tiny clamp indicator
                  <div
                    className={`relative h-2 w-2 rounded-full ${colorClass} text-[5px] font-bold flex items-center justify-center`}
                  >
                    <div className="absolute -top-[3px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[2px] border-l-transparent border-r-[2px] border-r-transparent border-b-[3px] border-b-cyan-400" 
                         style={{ transform: `rotate(${marker.clampedAngle * (180 / Math.PI) + 90}deg)` }}/>
                  </div>
                ) : (
                  // Glowing pad badge
                  <div className="flex flex-col items-center">
                    <div className={`h-3.5 w-3.5 rounded-full border ${ringColors} bg-zinc-900 flex items-center justify-center shadow-[0_0_4px_rgba(6,182,212,0.3)]`}>
                      <span className="text-[7px] font-black text-white">{isHome ? 'H' : 'L'}</span>
                    </div>
                    <span className="text-[5.5px] font-mono tracking-tight font-extrabold text-cyan-400 uppercase bg-zinc-950/60 px-0.5 rounded scale-90 whitespace-nowrap mt-0.5">
                      {isHome ? 'CAMP' : marker.label}
                    </span>
                  </div>
                )}
              </div>
            );
          }

          if (marker.type === 'bot') {
            return (
              <div 
                key={marker.id} 
                className="z-20 cursor-help" 
                style={style}
                onMouseEnter={() => setHoveredMarker(marker)}
                onMouseLeave={() => setHoveredMarker(null)}
              >
                {isClamped ? (
                  // Tiny clamp indicator for out-of-range bot drone
                  <div
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: marker.color || '#3b82f6' }}
                  />
                ) : (
                  // Pulse arrow pointer for AI rival inside radar zone bounds
                  <div className="flex flex-col items-center">
                    <div 
                      className="w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[5.5px] border-b-solid animate-pulse"
                      style={{ borderBottomColor: marker.color || '#3b82f6' }}
                    />
                    <span className="text-[5px] font-bold font-mono tracking-tighter leading-none mt-0.5" style={{ color: marker.color }}>
                      AI
                    </span>
                  </div>
                )}
              </div>
            );
          }

          if (marker.type === ('threat' as any)) {
            return (
              <div 
                key={marker.id} 
                className="z-30 cursor-help" 
                style={style}
                onMouseEnter={() => setHoveredMarker(marker)}
                onMouseLeave={() => setHoveredMarker(null)}
              >
                {isClamped ? (
                  // Flashing indicator for far threats
                  <div className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
                ) : (
                  // Hazard flashing warning blip on active combat tracking radar
                  <div className="flex flex-col items-center animate-pulse">
                    <div className="h-2.5 w-2.5 rounded-full bg-red-600 border border-red-300 flex items-center justify-center shadow-[0_0_6px_#ff003c]">
                      <span className="text-[5px] font-black leading-none text-white font-mono">!</span>
                    </div>
                    <span className="text-[5px] font-black font-mono tracking-tighter text-red-500 mt-0.5 whitespace-nowrap">
                      TRT
                    </span>
                  </div>
                )}
              </div>
            );
          }

          return null;
        })}

        {/* STATIONARY PLAYER DRONE ARROW INDICATOR (Exactly Centered) */}
        <div
          className="absolute z-20 pointer-events-none flex flex-col items-center justify-center"
          style={{
            left: `${radius}px`,
            top: `${radius}px`,
            transform: `translate(-50%, -50%) rotate(${droneYaw}deg)`,
          }}
        >
          <Navigation className="w-4.5 h-4.5 text-amber-500 fill-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
          <div className="absolute w-2 h-2 rounded-full border border-amber-400 animate-ping opacity-75" />
        </div>
      </div>

      {/* Floating Tactical Hover Tooltip overlay */}
      {hoveredMarker && (
        <div 
          className="absolute z-50 bg-zinc-950/95 border border-cyan-400 rounded-xl px-2.5 py-1.5 font-mono text-[9px] pointer-events-none shadow-[0_0_15px_rgba(6,182,212,0.25)] animate-fade-in text-cyan-400 w-44"
          style={{
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            marginBottom: '10px',
          }}
        >
          <div className="font-extrabold text-white text-[9.5px] uppercase tracking-wide truncate border-b border-zinc-800 pb-1 mb-1">
            {hoveredMarker.fullName}
          </div>
          <div className="flex justify-between items-center text-[7.5px] text-zinc-400">
            <span>TYPE:</span>
            <span className="font-black text-sky-400 uppercase">
              {hoveredMarker.type === 'hq' || hoveredMarker.type === 'pad' 
                ? 'Landing Pad' 
                : hoveredMarker.type === 'bot' 
                  ? 'AI Rival Drone' 
                  : hoveredMarker.type === 'threat'
                    ? 'HOSTILE NPC THREAT'
                    : 'Objective Ring'}
            </span>
          </div>
          <div className="flex justify-between items-center text-[7.5px] text-zinc-400 mt-0.5">
            <span>STATE:</span>
            <span className="font-semibold text-zinc-300">
              {hoveredMarker.type === 'hq' || hoveredMarker.type === 'pad' 
                ? 'DOCK REPAIR / FUEL' 
                : hoveredMarker.type === 'bot' 
                  ? 'ACTIVE ORBIT FLIGHT' 
                  : hoveredMarker.type === 'threat'
                    ? 'COMBAT ENGAGED'
                    : 'RACE WAYPOINT'}
            </span>
          </div>
          <div className="flex justify-between items-center mt-1 border-t border-zinc-900 pt-1 text-[8.5px]">
            <span className="text-zinc-500">RANGE:</span>
            <span className="font-black text-yellow-500">{Math.round(hoveredMarker.dist)} M</span>
          </div>
        </div>
      )}

      {/* Grid status telemetry bar under radar */}
      <div className="w-full mt-1.5 pt-1 border-t border-zinc-900 flex justify-between text-[7.5px] font-mono text-zinc-500 leading-tight">
        <span>X: {Math.round(droneX)}</span>
        <span>Z: {Math.round(droneZ)}</span>
      </div>
    </div>
  );
};
