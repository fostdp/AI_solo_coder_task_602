export interface SlipState {
  x: number;
  frictionCoefficient: number;
  waterPressure: number;
  effectiveNormalStress: number;
  shearStress: number;
  slipVelocity: number;
  slipDistance: number;
  isSliding: boolean;
}

export interface SlipConfig {
  baseFriction: number;
  temperatureSensitivity: number;
  waterPressureCoefficient: number;
  criticalShearStress: number;
  meltRateFactor: number;
  drainageRate: number;
}

const DEFAULT_CONFIG: SlipConfig = {
  baseFriction: 0.6,
  temperatureSensitivity: 0.02,
  waterPressureCoefficient: 0.8,
  criticalShearStress: 100,
  meltRateFactor: 0.01,
  drainageRate: 0.005,
};

export class SlipModule {
  private config: SlipConfig;
  private states: SlipState[];
  private width: number;
  private bedrock: number[];
  private waterTable: number[];

  constructor(width: number, config?: Partial<SlipConfig>) {
    this.width = width;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.states = [];
    this.bedrock = [];
    this.waterTable = [];
    this.initializeStates();
  }

  private initializeStates(): void {
    this.states = new Array(this.width).fill(null).map((_, x) => ({
      x,
      frictionCoefficient: this.config.baseFriction,
      waterPressure: 0,
      effectiveNormalStress: 0,
      shearStress: 0,
      slipVelocity: 0,
      slipDistance: 0,
      isSliding: false,
    }));
    this.waterTable = new Array(this.width).fill(0);
  }

  public setBedrock(bedrock: number[]): void {
    this.bedrock = [...bedrock];
  }

  public calculateTemperatureDependentFriction(temperature: number): number {
    const { baseFriction, temperatureSensitivity } = this.config;
    const tempFactor = 1 + temperatureSensitivity * Math.max(0, temperature + 5);
    return baseFriction / tempFactor;
  }

  public calculateWaterPressure(
    x: number,
    iceThickness: number,
    temperature: number,
    precipitation: number,
    dt: number
  ): number {
    const gravity = 9.81;
    const iceDensity = 917;
    const waterDensity = 1000;

    const normalStress = gravity * iceDensity * iceThickness;

    const meltRate = this.config.meltRateFactor * Math.max(0, temperature + 2) * dt;
    const recharge = precipitation * 0.001 * dt;

    this.waterTable[x] += meltRate + recharge;
    this.waterTable[x] -= this.config.drainageRate * this.waterTable[x] * dt;
    this.waterTable[x] = Math.max(0, Math.min(iceThickness * 0.8, this.waterTable[x]));

    const waterPressure = waterDensity * gravity * this.waterTable[x];
    const maxPorePressure = normalStress * this.config.waterPressureCoefficient;

    return Math.min(waterPressure, maxPorePressure);
  }

  public update(
    iceThickness: number[],
    temperature: number[],
    velocity: number[],
    precipitation: number,
    dt: number
  ): {
    maxSlipVelocity: number;
    totalSlipDistance: number;
    slidingProbability: number[];
  } {
    let maxSlipVelocity = 0;
    let totalSlipDistance = 0;
    const slidingProbability: number[] = new Array(this.width).fill(0);

    for (let x = 1; x < this.width - 1; x++) {
      const state = this.states[x];
      const thickness = iceThickness[x];

      if (thickness < 10) {
        state.frictionCoefficient = this.config.baseFriction;
        state.waterPressure = 0;
        state.effectiveNormalStress = 0;
        state.shearStress = 0;
        state.slipVelocity = 0;
        state.isSliding = false;
        slidingProbability[x] = 0;
        continue;
      }

      state.frictionCoefficient = this.calculateTemperatureDependentFriction(temperature[x]);

      state.waterPressure = this.calculateWaterPressure(
        x,
        thickness,
        temperature[x],
        precipitation,
        dt
      );

      const gravity = 9.81;
      const iceDensity = 917;
      const normalStress = gravity * iceDensity * thickness;
      state.effectiveNormalStress = normalStress - state.waterPressure;

      const slope = Math.abs(this.bedrock[x + 1] - this.bedrock[x - 1]) / 2;
      state.shearStress = state.effectiveNormalStress * Math.sin(slope) + velocity[x] * 10;

      const criticalShearStress = state.effectiveNormalStress * state.frictionCoefficient;
      state.isSliding = state.shearStress > criticalShearStress;

      if (state.isSliding) {
        const excessStress = state.shearStress - criticalShearStress;
        state.slipVelocity = Math.min(10, excessStress * 0.01);
        state.slipDistance += state.slipVelocity * dt;
      } else {
        state.slipVelocity *= 0.95;
      }

      maxSlipVelocity = Math.max(maxSlipVelocity, state.slipVelocity);
      totalSlipDistance += state.slipDistance;

      const stressRatio = state.shearStress / Math.max(1, criticalShearStress);
      const pressureRatio = state.waterPressure / Math.max(1, normalStress);
      slidingProbability[x] = Math.min(1, stressRatio * 0.5 + pressureRatio * 0.5);
    }

    return {
      maxSlipVelocity,
      totalSlipDistance,
      slidingProbability,
    };
  }

  public calculateAvalancheVolume(
    criticalX: number,
    iceThickness: number[],
    slidingProbability: number[]
  ): { volume: number; affectedWidth: number } {
    const slope = this.calculateLocalSlope(criticalX);
    const slopeAngle = Math.atan(slope) * (180 / Math.PI);

    const baseWidth = 15;
    const slopeMultiplier = 1 + (slopeAngle - 15) * 0.025;
    const affectedWidth = Math.floor(baseWidth * slopeMultiplier);

    let totalVolume = 0;
    for (let dx = -affectedWidth; dx <= affectedWidth; dx++) {
      const xi = criticalX + dx;
      if (xi >= 0 && xi < this.width) {
        const slipFactor = 1 + slidingProbability[xi];
        const localSlope = this.calculateLocalSlope(xi);
        const friction = this.states[xi]?.frictionCoefficient || this.config.baseFriction;
        const volumeFactor = 1 / Math.max(0.3, friction);

        totalVolume += iceThickness[xi] * slipFactor * volumeFactor * 0.5;
      }
    }

    return {
      volume: totalVolume * slopeMultiplier,
      affectedWidth: affectedWidth * 2,
    };
  }

  private calculateLocalSlope(x: number): number {
    const left = Math.max(0, x - 1);
    const right = Math.min(this.width - 1, x + 1);
    return Math.abs(this.bedrock[right] - this.bedrock[left]) / 2;
  }

  public getStates(): SlipState[] {
    return this.states.map((s) => ({ ...s }));
  }

  public getWaterTable(): number[] {
    return [...this.waterTable];
  }

  public resize(width: number): void {
    this.width = width;
    this.initializeStates();
  }

  public reset(): void {
    this.initializeStates();
  }
}
