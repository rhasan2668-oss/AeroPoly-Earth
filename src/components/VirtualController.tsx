import React, { useState, useEffect, useRef } from 'react';
import { KeyboardState } from '../hooks/useFlightPhysics';
import { Zap, ShieldAlert, ArrowUpCircle, ArrowDownCircle, RefreshCw } from 'lucide-react';

interface VirtualControllerProps {
  keysRef: React.MutableRefObject<KeyboardState>;
  showGamepad: boolean;
  onClose: () => void;
}

export const VirtualController: React.FC<VirtualControllerProps> = ({
  keysRef,
  showGamepad,
  onClose,
}) => {
  // Joystick positions relative to their base centers (normalized between -1 and 1)
  const [leftStick, setLeftStick] = useState({ x: 0, y: 0 });
  const [rightStick, setRightStick] = useState({ x: 0, y: 0 });

  // Refs for tracking active pointer capture IDs to support simultaneous multi-touch
  const leftPointerId = useRef<number | null>(null);
  const rightPointerId = useRef<number | null>(null);

  // Center coordinates of the bases, dynamically computed from element bounds
  const leftBaseRef = useRef<HTMLDivElement | null>(null);
  const rightBaseRef = useRef<HTMLDivElement | null>(null);

  // Active hover/touch states for visual micro-animations
  const [isBoosting, setIsBoosting] = useState(false);

  // Monitor joystick coordinates and translate to flight physics keys on changes
  useEffect(() => {
    if (!showGamepad) return;

    const keys = keysRef.current;

    // 1. LEFT STICK: Pitch/Thrust (Forward/Backward) & Yaw (Rotate Left/Right)
    // Vertical axis (Y) controls translation Forward/Backward
    if (leftStick.y < -0.15) {
      keys.forward = true;
      keys.backward = false;
    } else if (leftStick.y > 0.15) {
      keys.backward = true;
      keys.forward = false;
    } else {
      keys.forward = false;
      keys.backward = false;
    }

    // Horizontal axis (X) controls Yaw rotation Left/Right
    if (leftStick.x < -0.15) {
      keys.yawLeft = true;
      keys.yawRight = false;
    } else if (leftStick.x > 0.15) {
      keys.yawRight = true;
      keys.yawLeft = false;
    } else {
      keys.yawLeft = false;
      keys.yawRight = false;
    }

    // 2. RIGHT STICK: Heavy Elevation (Ascend/Descend) & Lateral Strafe (Slide Left/Right)
    // Vertical axis (Y) controls Ascend/Descend altitude
    if (rightStick.y < -0.15) {
      keys.ascend = true;
      keys.descend = false;
    } else if (rightStick.y > 0.15) {
      keys.descend = true;
      keys.ascend = false;
    } else {
      keys.ascend = false;
      keys.descend = false;
    }

    // Horizontal axis (X) controls Slide Left/Right
    if (rightStick.x < -0.15) {
      keys.left = true;
      keys.right = false;
    } else if (rightStick.x > 0.15) {
      keys.right = true;
      keys.left = false;
    } else {
      keys.left = false;
      keys.right = false;
    }
  }, [leftStick, rightStick, showGamepad, keysRef]);

  // Clean up all virtual pressed keys on unmount or when hidden
  useEffect(() => {
    return () => {
      const keys = keysRef.current;
      if (keys) {
        keys.forward = false;
        keys.backward = false;
        keys.left = false;
        keys.right = false;
        keys.yawLeft = false;
        keys.yawRight = false;
        keys.ascend = false;
        keys.descend = false;
        keys.boost = false;
      }
    };
  }, [keysRef]);

  // Helper calculation to update knob coordinates based on Client X/Y relative to Base bounds
  const updateStick = (
    clientX: number,
    clientY: number,
    baseEl: HTMLDivElement,
    setStickState: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  ) => {
    const rect = baseEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const radius = rect.width / 2;

    // Raw delta offset
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    // Calculate polar distance
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Normalize with outer physical barrier clamping
    if (distance === 0) {
      setStickState({ x: 0, y: 0 });
    } else {
      const clampDist = Math.min(distance, radius);
      const ratio = clampDist / radius;
      const angle = Math.atan2(dy, dx);

      setStickState({
        x: Math.cos(angle) * ratio,
        y: Math.sin(angle) * ratio,
      });
    }
  };

  // Pointer event listeners for Left Joystick Base
  const handleLeftDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftPointerId.current !== null) return;
    const baseEl = leftBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    leftPointerId.current = e.pointerId;
    baseEl.setPointerCapture(e.pointerId);

    updateStick(e.clientX, e.clientY, baseEl, setLeftStick);
  };

  const handleLeftMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftPointerId.current !== e.pointerId) return;
    const baseEl = leftBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    updateStick(e.clientX, e.clientY, baseEl, setLeftStick);
  };

  const handleLeftUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftPointerId.current !== e.pointerId) return;
    const baseEl = leftBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    baseEl.releasePointerCapture(e.pointerId);
    leftPointerId.current = null;
    setLeftStick({ x: 0, y: 0 });
  };

  // Pointer event listeners for Right Joystick Base
  const handleRightDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightPointerId.current !== null) return;
    const baseEl = rightBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    rightPointerId.current = e.pointerId;
    baseEl.setPointerCapture(e.pointerId);

    updateStick(e.clientX, e.clientY, baseEl, setRightStick);
  };

  const handleRightMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightPointerId.current !== e.pointerId) return;
    const baseEl = rightBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    updateStick(e.clientX, e.clientY, baseEl, setRightStick);
  };

  const handleRightUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightPointerId.current !== e.pointerId) return;
    const baseEl = rightBaseRef.current;
    if (!baseEl) return;

    e.preventDefault();
    baseEl.releasePointerCapture(e.pointerId);
    rightPointerId.current = null;
    setRightStick({ x: 0, y: 0 });
  };

  if (!showGamepad) return null;

  return (
    <div id="virtual-flight-controller" className="fixed inset-0 z-40 pointer-events-none select-none flex flex-col justify-end p-4 md:p-6 mb-2">
      {/* Upper informational bar context: helps newcomers understand touch binds */}
      <div className="w-full flex justify-between items-center mb-auto pt-16 px-4">
        <div className="bg-black/85 backdrop-blur-md rounded-xl border border-cyan-500/10 p-2.5 px-3 flex items-center gap-2 max-w-xs md:max-w-md pointer-events-auto">
          <Zap className="w-4 h-4 text-cyan-400 animate-pulse" />
          <div className="text-[10px] font-mono text-zinc-300 leading-tight">
            <span className="text-cyan-400 font-bold block text-[11px] uppercase">Mobile Pilot System Engaged</span>
            Left: Forward/Back & Yaw rotations. Right: Climb/Descend & Bank.
          </div>
        </div>
      </div>

      {/* Main ergonomic dual-stick and utility controls layout */}
      <div className="flex justify-between items-end w-full max-w-6xl mx-auto h-40 md:h-48 relative">
        
        {/* Left Joystick: Pitch & Yaw Thrusters */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          <div 
            ref={leftBaseRef}
            onPointerDown={handleLeftDown}
            onPointerMove={handleLeftMove}
            onPointerUp={handleLeftUp}
            onPointerCancel={handleLeftUp}
            className="w-28 h-28 md:w-32 md:h-32 rounded-full border border-zinc-800 bg-black/75 backdrop-blur-md relative flex items-center justify-center shadow-[0_0_12px_rgba(6,182,212,0.06)] cursor-crosshair touch-none"
            style={{ touchAction: 'none' }}
          >
            {/* Tactical Grid crosshairs in background */}
            <div className="absolute inset-4 rounded-full border border-dashed border-zinc-800/60 pointer-events-none" />
            <div className="absolute w-[1px] h-full bg-zinc-800/40" />
            <div className="absolute h-[1px] w-full bg-zinc-800/40" />

            {/* Glowing guide markings */}
            <div className="absolute top-1 text-[8px] font-mono text-zinc-500 font-bold">FWD</div>
            <div className="absolute bottom-1 text-[8px] font-mono text-zinc-500 font-bold">REV</div>
            <div className="absolute left-1 text-[8px] font-mono text-zinc-500 font-bold">Y-L</div>
            <div className="absolute right-1 text-[8px] font-mono text-zinc-500 font-bold">Y-R</div>

            {/* Floating mechanical joystick knob */}
            <div 
              className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-zinc-900 border-2 border-cyan-500/80 hover:border-cyan-400 active:border-cyan-300 flex items-center justify-center shadow-[0_0_10px_rgba(6,182,212,0.4)] pointer-events-none transition-all duration-75 relative"
              style={{
                transform: `translate(${leftStick.x * 45}px, ${leftStick.y * 45}px)`,
              }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-cyan-400/80 animate-pulse flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
            </div>
          </div>
          <span className="text-[9px] font-mono font-bold text-zinc-500 tracking-wider">L-THRUSTER MATRIX</span>
        </div>

        {/* Center Section: Utility Action Buttons (Boost, Brake, HUD Toggle) */}
        <div id="virtual-actions-center" className="flex flex-col items-center gap-1.5 pointer-events-auto absolute left-1/2 bottom-0 -translate-x-1/2">
          {/* Boost Trigger Button */}
          <button
            onPointerDown={() => {
              setIsBoosting(true);
              keysRef.current.boost = true;
            }}
            onPointerUp={() => {
              setIsBoosting(false);
              keysRef.current.boost = false;
            }}
            onPointerLeave={() => {
              setIsBoosting(false);
              keysRef.current.boost = false;
            }}
            className={`w-14 h-14 rounded-full border flex flex-col items-center justify-center font-bold text-[9px] font-mono transition-all active:scale-95 cursor-pointer shadow-lg select-none ${
              isBoosting
                ? 'bg-amber-500 border-amber-400 text-zinc-950 shadow-[0_0_15px_rgba(245,158,11,0.6)]'
                : 'bg-black/90 hover:bg-zinc-900 text-amber-500 border-amber-500/30 shadow-[0_0_8px_rgba(245,158,11,0.1)]'
            }`}
          >
            <Zap className={`w-5 h-5 ${isBoosting ? 'scale-125 animate-bounce' : ''}`} />
            <span>BOOST</span>
          </button>

          {/* Quick HUD Close button */}
          <button
            onClick={onClose}
            className="px-3 py-1 bg-black/90 hover:bg-zinc-900 border border-zinc-800 rounded-lg text-[9px] font-mono text-zinc-400 hover:text-white transition-all cursor-pointer active:scale-95"
          >
            Hide Pads
          </button>
        </div>

        {/* Right Joystick: Elevation (Climb) & Slide Strafe */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          <div 
            ref={rightBaseRef}
            onPointerDown={handleRightDown}
            onPointerMove={handleRightMove}
            onPointerUp={handleRightUp}
            onPointerCancel={handleRightUp}
            className="w-28 h-28 md:w-32 md:h-32 rounded-full border border-zinc-800 bg-black/75 backdrop-blur-md relative flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.06)] cursor-crosshair touch-none"
            style={{ touchAction: 'none' }}
          >
            {/* Tactical Grid crosshairs in background */}
            <div className="absolute inset-4 rounded-full border border-dashed border-zinc-800/60 pointer-events-none" />
            <div className="absolute w-[1px] h-full bg-zinc-800/40" />
            <div className="absolute h-[1px] w-full bg-zinc-800/40" />

            {/* Glowing guide markings */}
            <div className="absolute top-1 text-[8px] font-mono text-zinc-500 font-bold">CLIMB</div>
            <div className="absolute bottom-1 text-[8px] font-mono text-zinc-500 font-bold">DESC</div>
            <div className="absolute left-1 text-[8px] font-mono text-zinc-500 font-bold">S-L</div>
            <div className="absolute right-1 text-[8px] font-mono text-zinc-500 font-bold">S-R</div>

            {/* Floating mechanical joystick knob */}
            <div 
              className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-zinc-900 border-2 border-emerald-500/80 hover:border-emerald-400 active:border-emerald-300 flex items-center justify-center shadow-[0_0_10px_rgba(16,185,129,0.4)] pointer-events-none transition-all duration-75 relative"
              style={{
                transform: `translate(${rightStick.x * 45}px, ${rightStick.y * 45}px)`,
              }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-emerald-400/80 animate-pulse flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
            </div>
          </div>
          <span className="text-[9px] font-mono font-bold text-zinc-500 tracking-wider">ALT / LATERAL MATRIX</span>
        </div>

      </div>
    </div>
  );
};
