export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  mass: number;
  life: number;
  maxLife: number;
  rotation: number;
  rotationSpeed: number;
}

export interface Crack {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  growth: number;
}

export interface GlacierCell {
  x: number;
  iceThickness: number;
  stress: number;
  temperature: number;
  velocity: number;
}

export interface AvalancheEvent {
  id: number;
  timestamp: number;
  volume: number;
  startX: number;
  startY: number;
  severity: 'low' | 'medium' | 'high';
}

export interface SimulationState {
  isRunning: boolean;
  temperature: number;
  precipitation: number;
  riskLevel: number;
  score: number;
  totalAvalanches: number;
  warningIssued: boolean;
  warningTime: number;
  simulationSpeed: number;
}

export interface ClimateRecord {
  id: number;
  timestamp: number;
  temperature: number;
  precipitation: number;
}

export interface AvalancheRecord {
  id: number;
  timestamp: number;
  temperature: number;
  precipitation: number;
  stressLevel: number;
  score: number;
  warningTime: number;
  iceVolume: number;
}
