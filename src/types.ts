/**
 * AeroPoly Earth - Types and Definitions
 */

export interface DroneSpec {
  id: string;
  name: string;
  description: string;
  speed: number;       // Max speed multiplier
  handling: number;    // Rotation / response speed
  stability: number;   // Auto-centering strength
  battery: number;     // Energy capacity / duration
  price: number;
  unlocked: boolean;
  color: string;       // Secondary accent color (HEX)
  modelType: 'quad' | 'racer' | 'heavy' | 'stealth' | 'hexa' | 'quantum';
}

export interface DroneUpgrades {
  thrust: number;      // level 1 to 5
  agility: number;     // level 1 to 5
  battery: number;     // level 1 to 5
  gyro: number;        // level 1 to 5
}

export interface PlayerStats {
  credits: number;
  highScore: number;
  unlockedDrones: string[]; // drone ids
  equippedDrone: string;
  upgrades: { [droneId: string]: DroneUpgrades };
}

export type MissionType = 'RACE' | 'CARGO_DELIVERY' | 'EXPLORATION';

export interface Checkpoint {
  id: string;
  position: [number, number, number]; // x, y, z
  radius: number;
  completed: boolean;
}

export interface Mission {
  id: string;
  type: MissionType;
  title: string;
  description: string;
  reward: number;
  timeLimit: number; // in seconds
  timeLeft: number;
  checkpoints: Checkpoint[];
  activeCheckpointIndex: number;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'FAILED';
  cargoWeight?: number;
  cargoTarget?: [number, number, number];
}

export interface FlightTelemetry {
  speed: number;       // m/s
  altitude: number;    // meters
  battery: number;     // % remaining
  pitch: number;       // degrees
  roll: number;        // degrees
  yaw: number;         // degrees
  health: number;      // % structural integrity (0 - 100)
  isDestroyed: boolean; // if drone crash-destroyed
  targetDistance?: number; // distance to next ring/delivery spot
  posX?: number;
  posZ?: number;
  windSpeed?: number;  // m/s
  windAngle?: number;  // degrees
}
