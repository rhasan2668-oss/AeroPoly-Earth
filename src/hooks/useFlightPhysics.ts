import { useEffect, useRef } from 'react';

export interface KeyboardState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  yawLeft: boolean;
  yawRight: boolean;
  ascend: boolean;
  descend: boolean;
  boost: boolean;
}

export function useFlightPhysics() {
  const keysRef = useRef<KeyboardState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    yawLeft: false,
    yawRight: false,
    ascend: false,
    descend: false,
    boost: false,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = keysRef.current;
      
      // Standard W/A/S/D
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') k.forward = true;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') k.backward = true;
      if (e.key === 'a' || e.key === 'A') k.left = true;
      if (e.key === 'd' || e.key === 'D') k.right = true;

      // Q/E or ArrowLeft/ArrowRight to slide yaw
      if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') k.yawLeft = true;
      if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') k.yawRight = true;

      // Ascend: Right Shift or Space, or high-accessibility keys
      if (e.key === 'Shift' && e.location === KeyboardEvent.DOM_KEY_LOCATION_RIGHT) {
        k.ascend = true;
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        k.ascend = true;
      }

      // Descend: Right Control or C
      if (e.key === 'Control' && e.location === KeyboardEvent.DOM_KEY_LOCATION_RIGHT) {
        k.descend = true;
      }
      if (e.key === 'c' || e.key === 'C') {
        k.descend = true;
      }

      // Boost: Left Shift
      if (e.key === 'Shift' && e.location === KeyboardEvent.DOM_KEY_LOCATION_LEFT) {
        k.boost = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = keysRef.current;
      
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') k.forward = false;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') k.backward = false;
      if (e.key === 'a' || e.key === 'A') k.left = false;
      if (e.key === 'd' || e.key === 'D') k.right = false;

      if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') k.yawLeft = false;
      if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') k.yawRight = false;

      if (e.key === 'Shift' && e.location === KeyboardEvent.DOM_KEY_LOCATION_RIGHT) {
        k.ascend = false;
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        k.ascend = false;
      }

      if (e.key === 'Control' && e.location === KeyboardEvent.DOM_KEY_LOCATION_RIGHT) {
        k.descend = false;
      }
      if (e.key === 'c' || e.key === 'C') {
        k.descend = false;
      }

      if (e.key === 'Shift' && e.location === KeyboardEvent.DOM_KEY_LOCATION_LEFT) {
        k.boost = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Safety fallback: if user switches focus or tabs away, clear all keys
    const handleBlur = () => {
      keysRef.current = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        yawLeft: false,
        yawRight: false,
        ascend: false,
        descend: false,
        boost: false,
      };
    };
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  return keysRef;
}
