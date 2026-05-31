export interface Crack {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  growth: number;
  depth: number;
  maxDepth: number;
  stressIntensity: number;
}

export interface FractureToughnessConfig {
  baseToughness: number;
  temperatureSensitivity: number;
  criticalStressIntensity: number;
  crackGrowthRate: number;
  minCrackSpacing: number;
}

const DEFAULT_CONFIG: FractureToughnessConfig = {
  baseToughness: 100,
  temperatureSensitivity: 0.15,
  criticalStressIntensity: 50,
  crackGrowthRate: 0.05,
  minCrackSpacing: 15,
};

export class CrackPropagationModule {
  private config: FractureToughnessConfig;
  private cracks: Crack[];
  private width: number;
  private crackIdCounter: number;

  constructor(width: number, config?: Partial<FractureToughnessConfig>) {
    this.width = width;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cracks = [];
    this.crackIdCounter = 0;
  }

  public calculateFractureToughness(temperature: number): number {
    const { baseToughness, temperatureSensitivity } = this.config;
    const tempFactor = Math.exp(temperatureSensitivity * (temperature + 10));
    return baseToughness / tempFactor;
  }

  public calculateStressIntensityFactor(
    stress: number,
    crackDepth: number,
    temperature: number
  ): number {
    const geometricFactor = Math.sqrt(Math.PI);
    const toughness = this.calculateFractureToughness(temperature);
    const toughnessFactor = 1 / Math.max(1, toughness);
    const effectiveStress = stress * (1 + toughnessFactor * 10);
    return effectiveStress * Math.sqrt(crackDepth) * geometricFactor;
  }

  public update(
    stress: number[],
    temperature: number[],
    iceSurface: number[],
    iceThickness: number[],
    dt: number
  ): { totalCrackLength: number; maxCrackDepth: number } {
    const activeCracks: Crack[] = [];
    let totalCrackLength = 0;
    let maxCrackDepth = 0;

    for (let x = 5; x < this.width - 5; x += 3) {
      if (iceThickness[x] < 20) continue;

      const cellStress = stress[x];
      const cellTemp = temperature[x];
      const toughness = this.calculateFractureToughness(cellTemp);

      const stressThreshold = toughness * 0.3;
      if (cellStress < stressThreshold) continue;

      const existingCrack = this.findNearbyCrack(x);

      if (existingCrack) {
        this.propagateCrack(existingCrack, cellStress, cellTemp, iceThickness[x], dt);
        activeCracks.push(existingCrack);
        totalCrackLength += existingCrack.growth;
        maxCrackDepth = Math.max(maxCrackDepth, existingCrack.depth);
      } else {
        const initiationProb = this.calculateInitiationProbability(
          cellStress,
          cellTemp,
          toughness
        );

        if (Math.random() < initiationProb * dt) {
          const newCrack = this.initiateCrack(
            x,
            iceSurface[x],
            iceThickness[x],
            cellStress,
            cellTemp
          );
          activeCracks.push(newCrack);
        }
      }
    }

    this.cracks = activeCracks;
    return { totalCrackLength, maxCrackDepth };
  }

  private findNearbyCrack(x: number): Crack | undefined {
    return this.cracks.find((c) => Math.abs(c.startX - x) < this.config.minCrackSpacing);
  }

  private calculateInitiationProbability(
    stress: number,
    temperature: number,
    toughness: number
  ): number {
    const stressRatio = stress / Math.max(1, toughness);
    const tempFactor = Math.exp(0.1 * (temperature + 5));
    return Math.min(0.1, 0.02 * stressRatio * tempFactor);
  }

  private initiateCrack(
    x: number,
    surfaceY: number,
    iceThickness: number,
    stress: number,
    temperature: number
  ): Crack {
    const depth = 15 + Math.random() * 10;
    const stressIntensity = this.calculateStressIntensityFactor(stress, depth, temperature);

    return {
      id: this.crackIdCounter++,
      startX: x + (Math.random() - 0.5) * 4,
      startY: surfaceY,
      endX: x + (Math.random() - 0.5) * 8,
      endY: surfaceY + depth,
      width: 1 + Math.random() * 2,
      growth: 0.1,
      depth,
      maxDepth: iceThickness * 0.9,
      stressIntensity,
    };
  }

  private propagateCrack(
    crack: Crack,
    stress: number,
    temperature: number,
    iceThickness: number,
    dt: number
  ): void {
    const toughness = this.calculateFractureToughness(temperature);
    const stressIntensity = this.calculateStressIntensityFactor(stress, crack.depth, temperature);

    crack.stressIntensity = stressIntensity;

    const kRatio = stressIntensity / this.config.criticalStressIntensity;

    if (kRatio > 1) {
      const growthRate = this.config.crackGrowthRate * Math.pow(kRatio - 0.5, 2);
      const tempAcceleration = Math.exp(0.12 * (temperature + 10));

      crack.growth = Math.min(1, crack.growth + growthRate * tempAcceleration * dt);

      const depthGrowth = growthRate * tempAcceleration * 20 * dt;
      crack.depth = Math.min(crack.maxDepth, crack.depth + depthGrowth);
      crack.endY = crack.startY + crack.depth;

      crack.width = Math.min(5, crack.width + dt * 0.1);
    }

    crack.maxDepth = iceThickness * 0.9;
  }

  public getCracks(): Crack[] {
    return this.cracks.map((c) => ({ ...c }));
  }

  public getCrackAt(x: number): Crack | undefined {
    return this.cracks.find((c) => Math.abs(c.startX - x) < this.config.minCrackSpacing);
  }

  public checkAvalancheCondition(): { triggered: boolean; criticalX: number } {
    for (const crack of this.cracks) {
      if (crack.growth > 0.7 && crack.depth > crack.maxDepth * 0.7) {
        return { triggered: true, criticalX: Math.round(crack.startX) };
      }
    }
    return { triggered: false, criticalX: -1 };
  }

  public clearCracksNear(x: number, radius: number): void {
    this.cracks = this.cracks.filter((c) => Math.abs(c.startX - x) > radius);
  }

  public resize(width: number): void {
    this.width = width;
  }

  public reset(): void {
    this.cracks = [];
    this.crackIdCounter = 0;
  }
}
