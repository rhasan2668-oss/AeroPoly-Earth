import React from 'react';
import { 
  Compass, ArrowUp, Activity, Battery, Flame, RefreshCw, 
  MapPin, Clock, Award, ShoppingBag, Volume2, VolumeX, Navigation,
  Minimize2, Maximize2, Expand, Wind, ShieldAlert, Gamepad2
} from 'lucide-react';
import { FlightTelemetry, Mission, MissionType } from '../types';

interface HUDProps {
  telemetry: FlightTelemetry;
  activeMission: Mission | null;
  missions: Mission[];
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onStartMission: (id: string) => void;
  onAbortMission: () => void;
  credits: number;
  isHudCompact: boolean;
  onToggleCompact: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showGamepad?: boolean;
  onToggleGamepad?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  telemetry,
  activeMission,
  missions,
  isMuted,
  onToggleMute,
  onOpenShop,
  onStartMission,
  onAbortMission,
  credits,
  isHudCompact,
  onToggleCompact,
  isFullscreen,
  onToggleFullscreen,
  showGamepad = false,
  onToggleGamepad = () => {},
}) => {
  // Safe helper to evaluate battery indicator color
  const getBatteryColor = (lvl: number) => {
    if (lvl > 50) return 'bg-emerald-500 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]';
    if (lvl > 20) return 'bg-yellow-500 border-yellow-400';
    return 'bg-rose-500 border-rose-400 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.7)]';
  };

  const getWindAngleString = (angleDeg: number = 0) => {
    if (angleDeg >= 337.5 || angleDeg < 22.5) return 'N ⬆';
    if (angleDeg >= 22.5 && angleDeg < 67.5) return 'NE ↗';
    if (angleDeg >= 67.5 && angleDeg < 112.5) return 'E ➡';
    if (angleDeg >= 112.5 && angleDeg < 157.5) return 'SE ↘';
    if (angleDeg >= 157.5 && angleDeg < 202.5) return 'S ⬇';
    if (angleDeg >= 202.5 && angleDeg < 247.5) return 'SW ↙';
    if (angleDeg >= 247.5 && angleDeg < 292.5) return 'W ⬅';
    return 'NW ↖';
  };

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 font-sans select-none text-zinc-100">
      
      {/* Top Banner (Credits + Active System States) */}
      <div className="flex justify-between items-start w-full">
        <div id="telemetry-top-left" className="flex flex-col gap-2 pointer-events-auto">
          {/* Brand/State */}
          <div className="flex items-center gap-2 bg-black/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-sky-500/30 shadow-[0_0_12px_rgba(14,165,233,0.15)]">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-sky-400">GLOBE RUNNERS</span>
            <span className="text-[8px] text-zinc-500 border-l border-zinc-800 pl-2 font-mono hidden sm:inline">WEATHER: TEMP SECTOR STORM</span>
          </div>

          {/* Credits Counter with shop open */}
          {!isHudCompact && (
            <div className="flex items-center gap-3 bg-zinc-950/90 backdrop-blur-md p-2 pl-3.5 pr-2 rounded-2xl border border-zinc-800/80 shadow-md">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]" />
                <div className="font-bold text-yellow-500 font-mono tracking-tight text-sm">
                  {credits} <span className="text-[9px] font-medium text-zinc-400">CR</span>
                </div>
              </div>
              <button
                onClick={onOpenShop}
                className="flex items-center gap-1 px-2.5 py-1 bg-yellow-500 hover:bg-yellow-400 text-zinc-950 rounded-xl text-[10px] font-black uppercase transition-all duration-300 shadow hover:shadow-yellow-500/20 active:scale-95 cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Hangar</span>
              </button>
            </div>
          )}
        </div>

        {/* Top Center: Mission Objective HUD overlay */}
        {activeMission ? (
          <div id="mission-overlay-card" className="flex flex-col items-center max-w-sm w-full bg-black/92 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-emerald-500/40 text-center shadow-[0_0_15px_rgba(16,185,129,0.2)] animate-fade-in pointer-events-auto">
            <div className="flex items-center gap-1.5 text-[9px] tracking-wider uppercase font-black text-emerald-400 mb-0.5">
              <Compass className="w-3.5 h-3.5 text-emerald-400 animate-spin" style={{ animationDuration: '6s' }} />
              <span>{activeMission.type === 'RACE' ? 'Race Checkpoint' : 'Supply Delivery'}</span>
            </div>
            
            <h4 className="text-xs font-bold tracking-tight text-white mb-0.5">
              {activeMission.title}
            </h4>

            {/* Target Distance indicator */}
            {telemetry.targetDistance !== undefined && (
              <div className="flex items-center gap-1 text-[10px] text-sky-400 font-mono my-1 font-bold bg-sky-500/10 border border-sky-400/25 px-2 py-0.5 rounded-full">
                <Navigation className="w-2.5 h-2.5 text-sky-400 animate-pulse rotate-45" />
                <span>Range: {Math.round(telemetry.targetDistance)}m</span>
              </div>
            )}

            {/* Timer and score bars */}
            <div className="flex gap-3 items-center mt-2 pt-1.5 border-t border-zinc-900 w-full justify-center text-[10px]">
              <div className="flex items-center gap-0.5 text-zinc-200">
                <Clock className="w-3 h-3 text-rose-500 animate-pulse" />
                <span className={`font-mono font-bold ${activeMission.timeLeft < 15 ? 'text-rose-500 animate-bounce' : ''}`}>
                  {Math.max(0, Math.round(activeMission.timeLeft))}s
                </span>
              </div>
              <div className="font-semibold text-yellow-500">
                +{activeMission.reward} CR
              </div>
              <button
                onClick={onAbortMission}
                className="text-[9px] font-black text-rose-400 hover:text-rose-300 uppercase hover:underline cursor-pointer"
              >
                Abort
              </button>
            </div>
          </div>
        ) : (
          !isHudCompact && (
            <div className="hidden lg:flex flex-col items-center bg-black/60 backdrop-blur-sm px-4 py-1.5 rounded-xl border border-zinc-800/40 text-center max-w-xs">
              <span className="text-[8px] text-cyan-400 uppercase tracking-widest font-black">SYSTEM DECK ACTIVE</span>
              <p className="text-[10px] text-zinc-400 mt-0.5">Initiate flight contracts in bottom board</p>
            </div>
          )
        )}

        {/* Top Right: System controls, mute, fullscreen & COMPACT toggle */}
        <div className="flex gap-1.5 pointer-events-auto">
          {/* HUD Minimizer/Compact Switch */}
          <button
            onClick={onToggleCompact}
            className={`p-2 rounded-xl border backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
              isHudCompact 
                ? 'bg-cyan-500 border-cyan-400 text-zinc-950 shadow-[0_0_8px_rgba(6,182,212,0.4)]' 
                : 'bg-black/85 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
            }`}
            title={isHudCompact ? "Expand full HUD cockpit layout" : "Minimize and compact HUD panels"}
          >
            {isHudCompact ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Full Screen Mode */}
          <button
            onClick={onToggleFullscreen}
            className={`p-2 rounded-xl border backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
              isFullscreen 
                ? 'bg-sky-500 border-sky-400 text-zinc-950 shadow-[0_0_8px_rgba(14,165,233,0.4)]' 
                : 'bg-black/85 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
            }`}
            title="Toggle Cinematic Fullscreen View"
          >
            <Expand className="w-3.5 h-3.5" />
          </button>

          {/* Virtual Flight Joystick Controller */}
          <button
            onClick={onToggleGamepad}
            className={`p-2 rounded-xl border backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
              showGamepad 
                ? 'bg-emerald-500 border-emerald-400 text-zinc-950 shadow-[0_0_8px_rgba(16,185,129,0.4)] md:animate-pulse' 
                : 'bg-black/85 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
            }`}
            title={showGamepad ? "Disable virtual on-screen flight sticks" : "Enable virtual on-screen flight sticks"}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleMute}
            className="p-2 bg-black/85 backdrop-blur-md rounded-xl border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer active:scale-95"
            title={isMuted ? 'Unmute Sound synthesizer' : 'Mute Sound synthesizer'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-400" />}
          </button>
          
          {!isHudCompact && (
            <button
              onClick={onOpenShop}
              className="p-2 bg-black/85 backdrop-blur-md rounded-xl border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer active:scale-95"
              title="Custom Drone Hangar"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-zinc-300 hover:text-yellow-400" />
            </button>
          )}
        </div>
      </div>

      {/* Main Body Middle: Visual Attitude Crosshairs for piloting */}
      <div className="flex absolute inset-0 items-center justify-center pointer-events-none opacity-50">
        <div className="relative w-40 h-40 flex items-center justify-center">
          {/* Static reticle pitch markers */}
          <div className="absolute w-6 h-0.5 bg-cyan-400/80 -left-8 shadow-[0_0_6px_rgba(6,182,212,0.4)]" />
          <div className="absolute w-6 h-0.5 bg-cyan-400/80 -right-8 shadow-[0_0_6px_rgba(6,182,212,0.4)]" />
          <div className="absolute w-1.5 h-1.5 border border-cyan-400/80 rounded-full" />
          
          {/* Tilting roll indicator brackets */}
          <div 
            className="absolute inset-0 border border-t-0 border-b-0 border-zinc-650/20 rounded-full transition-transform duration-75"
            style={{ transform: `rotate(${-telemetry.roll}deg)` }}
          >
            <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[5px] border-b-cyan-400" />
            <div className="absolute top-1/2 -left-2 -translate-y-1/2 w-2 h-0.5 bg-cyan-400" />
            <div className="absolute top-1/2 -right-2 -translate-y-1/2 w-2 h-0.5 bg-cyan-400" />
          </div>

          {/* Electronic flight instrument pitch lines */}
          <div 
            className="absolute w-16 flex flex-col gap-3 items-center justify-center transform transition-transform duration-75"
            style={{ transform: `translateY(${telemetry.pitch * 0.7}px) rotate(${-telemetry.roll}deg)` }}
          >
            <div className="w-12 h-0.5 bg-zinc-400/30 relative">
              <div className="absolute -top-1.5 left-0 text-[7px] text-zinc-500 font-mono">-10°</div>
            </div>
            <div className="w-16 h-0.5 bg-cyan-400/50 relative">
              <div className="absolute -top-1.5 left-0 text-[7px] text-cyan-400 font-mono">0°</div>
            </div>
            <div className="w-12 h-0.5 bg-zinc-400/30 relative">
              <div className="absolute -top-1.5 left-0 text-[7px] text-zinc-500 font-mono">+10°</div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Control Overlay containing Telemetry (Speed, Height, Throttle) and Mission Picker Drawer */}
      <div className="flex flex-col lg:flex-row justify-between items-end gap-3 w-full mt-auto">
        
        {/* Bottom Left: Mission Contract Terminals (hidden if compact HUD is on) */}
        {!isHudCompact ? (
          <div className="w-full lg:max-w-xs pointer-events-auto">
            {!activeMission ? (
              <div className="bg-zinc-950/92 backdrop-blur-md rounded-2xl border border-zinc-800/80 p-3.5 shadow-lg flex flex-col">
                <div className="flex justify-between items-center mb-2 border-b border-zinc-900 pb-1">
                  <span className="text-[9px] font-black tracking-widest text-zinc-300 uppercase flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-cyan-400" /> FLIGHT CONTRACTS
                  </span>
                  <span className="px-1 py-0.2 bg-zinc-900 text-sky-400 font-mono text-[8px] rounded font-bold">
                    {missions.length} AVAILABLE
                  </span>
                </div>

                <div className="space-y-1.5 max-h-[110px] overflow-y-auto pr-1">
                  {missions.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onStartMission(m.id)}
                      className="w-full text-left p-2 rounded-lg border border-zinc-800 hover:border-cyan-500/40 bg-zinc-900/50 hover:bg-black/60 transition-all flex justify-between items-center group cursor-pointer"
                    >
                      <div>
                        <div className="font-bold text-[11px] text-zinc-200 group-hover:text-cyan-400 transition-colors flex items-center gap-1">
                          <span className={`w-1 h-1 rounded-full ${m.type === 'RACE' ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]' : 'bg-sky-500'}`} />
                          {m.title}
                        </div>
                        <div className="text-[9px] text-zinc-500 mt-0.5 truncate max-w-[155px]">{m.description}</div>
                      </div>
                      <div className="text-right flex-shrink-0 font-mono">
                        <div className="font-bold text-[10px] text-yellow-500">{m.reward} CR</div>
                        <div className="text-[8px] text-zinc-650">{m.timeLimit}s</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-black/85 backdrop-blur-sm rounded-xl border border-zinc-800/60 p-3 text-zinc-400 text-[10px] leading-relaxed max-w-sm">
                <span className="font-black text-cyan-400 uppercase tracking-widest text-[9px] block mb-0.5">PILOT VECTOR STRATEGY</span>
                Hovering low reduces air resistance and stabilizes thruster output. Clear racing nodes as fast as possible to optimize payouts!
              </div>
            )}
          </div>
        ) : (
          /* Minimal micro mission readout during Compact HUD mode */
          activeMission ? (
            <div className="bg-black/85 border border-emerald-500/30 px-3 py-1.5 rounded-lg text-xs pointer-events-auto flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-mono font-bold text-[10px] text-zinc-400">{activeMission.title}</span>
              <span className="text-zinc-600">|</span>
              <span className="font-mono text-[10px] text-rose-400 font-bold">{Math.round(activeMission.timeLeft)}s</span>
            </div>
          ) : (
            <div className="bg-black/85 border border-zinc-800 px-3 py-1.5 rounded-lg text-[10px] pointer-events-auto text-zinc-500 uppercase tracking-widest font-bold">
              CINEMATIC CAMERA FLIGHT
            </div>
          )
        )}

        {/* Bottom Center: Standard Visual Key Controls Overlay (hidden if compact) */}
        {!isHudCompact && (
          <div className="hidden md:flex flex-col gap-1 bg-black/75 backdrop-blur-sm px-4.5 py-2.5 rounded-2xl border border-zinc-900 text-[9px] text-zinc-500 w-auto text-center font-mono select-none">
            <div className="text-zinc-300 font-black tracking-wider uppercase mb-0.5">AVIONICS DECK KEYBOARD BINDINGS</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-left text-zinc-400 text-[8.5px]">
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">W</kbd><span className="text-zinc-600">/</span><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">S</kbd> - Pitch (Forward/Back)</div>
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">Q</kbd><span className="text-zinc-600">/</span><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">E</kbd> - Yaw (Heading Rotate)</div>
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">A</kbd><span className="text-zinc-600">/</span><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">D</kbd> - Roll Tilting Strafe (Side)</div>
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">Space</kbd> - Lift Ascend</div>
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">L-Shift</kbd> - Turbo Nitro Burner</div>
              <div><kbd className="px-1 bg-zinc-900 border border-zinc-800 rounded text-[9px]">C</kbd> - Drop Descend</div>
            </div>
          </div>
        )}

        {/* Bottom Right: Avionics Dashboard Telemetry details - streamlined and compact */}
        <div id="telemetry-bar-right" className={`bg-zinc-950/92 backdrop-blur-md rounded-2xl border border-zinc-800 p-3 flex flex-col pointer-events-auto transition-all ${
          isHudCompact ? 'w-64 gap-1.5' : 'w-full lg:max-w-sm gap-2.5'
        }`}>
          <div className="flex justify-between items-center border-b border-zinc-900 pb-1">
            <span className="text-[9px] font-black tracking-widest text-zinc-400 uppercase flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" /> ENGINE AVIONICS
            </span>
            <span className="font-mono text-[8px] text-zinc-600">GPS GRID ONLINE</span>
          </div>

          <div className={`grid gap-1.5 ${isHudCompact ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {/* Speedometer */}
            <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-1.5 px-2 flex justify-between items-center">
              <div>
                <div className="text-[7.5px] text-zinc-500 uppercase font-mono">VELOCITY</div>
                <div className="text-[13px] md:text-sm font-bold font-mono text-cyan-400 flex items-baseline truncate">
                  {Math.round(telemetry.speed * 10) / 10}
                  <span className="text-[8px] font-normal text-zinc-500 ml-0.5">m/s</span>
                </div>
              </div>
            </div>

            {/* Altimeter */}
            <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-1.5 px-2 flex justify-between items-center">
              <div>
                <div className="text-[7.5px] text-zinc-500 uppercase font-mono font-medium">ALTITUDE</div>
                <div className="text-[13px] md:text-sm font-bold font-mono text-white flex items-baseline truncate">
                  {Math.round(telemetry.altitude * 10) / 10}
                  <span className="text-[8px] font-normal text-zinc-500 ml-0.5">m</span>
                </div>
              </div>
            </div>

            {/* Coordinates Tracker (hidden if compact) */}
            {!isHudCompact && (
              <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-1.5 px-2 flex flex-col justify-center">
                <div className="text-[7.5px] text-zinc-500 uppercase font-mono font-medium">COORDINATES</div>
                <div className="text-[9px] font-bold font-mono text-sky-400 truncate flex justify-between">
                  <span>X: {Math.round(telemetry.posX || 0)}</span>
                  <span>Z: {Math.round(telemetry.posZ || 0)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Wind & Micro climate stats (Wind gauge!) */}
          <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-2 px-2.5 flex justify-between items-center text-[10px] font-mono">
            <div className="flex items-center gap-1 text-zinc-400">
              <Wind className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>STORM WIND</span>
            </div>
            <div className="text-cyan-400 font-bold flex items-center gap-1">
              <span>{getWindAngleString(telemetry.windAngle)}</span>
              <span>{Math.round((telemetry.windSpeed || 0) * 10) / 10} m/s</span>
            </div>
          </div>

          {/* Drone Nano-Integrity Health Core display */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-[9px] font-bold text-zinc-400 font-mono">
              <div className="flex items-center gap-1">
                <ShieldAlert className={`w-3.5 h-3.5 ${(telemetry.health !== undefined ? telemetry.health : 100) < 30 ? 'text-rose-500 animate-bounce' : 'text-emerald-400'}`} />
                <span>NANO-STRUCTURAL INTEGRITY</span>
              </div>
              <span className={(telemetry.health !== undefined ? telemetry.health : 100) < 30 ? 'text-rose-500 font-black animate-pulse' : 'text-emerald-400'}>
                {telemetry.health !== undefined ? telemetry.health : 100}%
              </span>
            </div>
            
            <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/80 p-[1px]">
              <div 
                className={`h-full rounded-full transition-all duration-100 ${
                  (telemetry.health !== undefined ? telemetry.health : 100) > 50 
                    ? 'bg-emerald-500 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                    : (telemetry.health !== undefined ? telemetry.health : 100) > 20 
                      ? 'bg-yellow-500 border-yellow-400' 
                      : 'bg-rose-500 border-rose-400 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.7)]'
                }`}
                style={{ width: `${telemetry.health !== undefined ? telemetry.health : 100}%` }}
              />
            </div>
          </div>

          {/* Battery range display */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-[9px] font-bold text-zinc-400 font-mono">
              <div className="flex items-center gap-1">
                <Battery className="w-3.5 h-3.5 text-cyan-400" />
                <span>PROPULSOR POWER CELL</span>
              </div>
              <span className="text-cyan-400">{Math.round(telemetry.battery)}%</span>
            </div>
            
            <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/80 p-[1px]">
              <div 
                className={`h-full rounded-full transition-all duration-100 ${getBatteryColor(telemetry.battery)}`}
                style={{ width: `${telemetry.battery}%` }}
              />
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
};
