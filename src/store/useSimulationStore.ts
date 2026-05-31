import { create } from 'zustand';
import type { SimulationState, AvalancheRecord, ClimateRecord } from '@/types/simulation';

interface SimulationStore extends SimulationState {
  avalancheRecords: AvalancheRecord[];
  climateHistory: ClimateRecord[];
  highScore: number;
  setTemperature: (temp: number) => void;
  setPrecipitation: (precip: number) => void;
  setSimulationSpeed: (speed: number) => void;
  setIsRunning: (running: boolean) => void;
  setRiskLevel: (risk: number) => void;
  addScore: (points: number) => void;
  incrementAvalanches: () => void;
  setWarningIssued: (issued: boolean) => void;
  setWarningTime: (time: number) => void;
  addAvalancheRecord: (record: Omit<AvalancheRecord, 'id' | 'timestamp'>) => void;
  addClimateRecord: (record: Omit<ClimateRecord, 'id' | 'timestamp'>) => void;
  resetSimulation: () => void;
}

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  isRunning: false,
  temperature: -5,
  precipitation: 50,
  riskLevel: 0,
  score: 0,
  totalAvalanches: 0,
  warningIssued: false,
  warningTime: 0,
  simulationSpeed: 1,
  avalancheRecords: [],
  climateHistory: [],
  highScore: 0,

  setTemperature: (temp) => set({ temperature: temp }),
  setPrecipitation: (precip) => set({ precipitation: precip }),
  setSimulationSpeed: (speed) => set({ simulationSpeed: speed }),
  setIsRunning: (running) => set({ isRunning: running }),
  setRiskLevel: (risk) => set({ riskLevel: risk }),
  
  addScore: (points) => set((state) => {
    const newScore = state.score + points;
    return {
      score: newScore,
      highScore: Math.max(state.highScore, newScore),
    };
  }),
  
  incrementAvalanches: () => set((state) => ({ totalAvalanches: state.totalAvalanches + 1 })),
  
  setWarningIssued: (issued) => set({ warningIssued: issued }),
  setWarningTime: (time) => set({ warningTime: time }),
  
  addAvalancheRecord: (record) => set((state) => ({
    avalancheRecords: [
      ...state.avalancheRecords,
      { ...record, id: Date.now(), timestamp: Date.now() },
    ].slice(-50),
  })),
  
  addClimateRecord: (record) => set((state) => ({
    climateHistory: [
      ...state.climateHistory,
      { ...record, id: Date.now(), timestamp: Date.now() },
    ].slice(-100),
  })),
  
  resetSimulation: () => set({
    isRunning: false,
    temperature: -5,
    precipitation: 50,
    riskLevel: 0,
    score: 0,
    totalAvalanches: 0,
    warningIssued: false,
    warningTime: 0,
    simulationSpeed: 1,
  }),
}));
