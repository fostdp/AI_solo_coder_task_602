export interface IceFlowCell {
  x: number;
  iceThickness: number;
  velocity: number;
  temperature: number;
  stress: number;
  strainRate: number;
}

export interface IceFlowConfig {
  glensFlowLawExponent: number;
  flowCoefficient: number;
  temperatureSensitivity: number;
  gravity: number;
  iceDensity: number;
}

const DEFAULT_CONFIG: IceFlowConfig = {
  glensFlowLawExponent: 3,
  flowCoefficient: 2.4e-24,
  temperatureSensitivity: 0.12,
  gravity: 9.81,
  iceDensity: 917,
};

export class IceFlowModule {
  private config: IceFlowConfig;
  private cells: IceFlowCell[];
  private width: number;
  private bedrock: number[];
  private iceSurface: number[];

  constructor(width: number, config?: Partial<IceFlowConfig>) {
    this.width = width;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cells = [];
    this.bedrock = [];
    this.iceSurface = [];
    this.initializeCells();
  }

  private initializeCells(): void {
    this.cells = new Array(this.width).fill(null).map((_, x) => ({
      x,
      iceThickness: 0,
      velocity: 0,
      temperature: -10,
      stress: 0,
      strainRate: 0,
    }));
  }

  public setBedrock(bedrock: number[]): void {
    this.bedrock = [...bedrock];
  }

  public setIceSurface(iceSurface: number[]): void {
    this.iceSurface = [...iceSurface];
    this.updateThicknessFromSurface();
  }

  private updateThicknessFromSurface(): void {
    for (let x = 0; x < this.width; x++) {
      this.cells[x].iceThickness = Math.max(0, this.bedrock[x] - this.iceSurface[x]);
    }
  }

  public getIceSurface(): number[] {
    return [...this.iceSurface];
  }

  public update(
    airTemperature: number,
    precipitation: number,
    dt: number
  ): { stress: number[]; velocity: number[]; iceThickness: number[] } {
    this.updateIceTemperature(airTemperature, dt);
    this.updateAccumulationAndAblation(airTemperature, precipitation, dt);
    this.calculateVelocityAndStress(dt);

    return {
      stress: this.cells.map((c) => c.stress),
      velocity: this.cells.map((c) => c.velocity),
      iceThickness: this.cells.map((c) => c.iceThickness),
    };
  }

  private updateIceTemperature(airTemp: number, dt: number): void {
    const tempDiffusion = 0.02 * dt;
    this.cells.forEach((cell) => {
      const targetTemp = Math.max(-20, Math.min(0, airTemp * 0.3 + cell.temperature * 0.7));
      cell.temperature += (targetTemp - cell.temperature) * tempDiffusion;
    });
  }

  private updateAccumulationAndAblation(
    airTemp: number,
    precipitation: number,
    dt: number
  ): void {
    const accumulationRate = precipitation * 0.0015 * dt;
    const meltFactor = Math.max(0, airTemp) * 0.008 * dt;

    for (let x = 0; x < this.width; x++) {
      const normalizedX = x / this.width;
      const altitudeFactor = Math.max(0, 1 - normalizedX * 0.7);

      const accumulation = accumulationRate * altitudeFactor;
      const ablation = meltFactor * (1 + normalizedX * 0.5);

      const netChange = accumulation - ablation;
      this.cells[x].iceThickness = Math.max(0, this.cells[x].iceThickness + netChange);

      this.iceSurface[x] = this.bedrock[x] - this.cells[x].iceThickness;
    }
  }

  private calculateVelocityAndStress(dt: number): void {
    const { gravity, iceDensity, glensFlowLawExponent, temperatureSensitivity } = this.config;
    const flowCoefficient = this.config.flowCoefficient * dt;

    for (let x = 1; x < this.width - 1; x++) {
      const cell = this.cells[x];
      if (cell.iceThickness < 5) {
        cell.velocity = 0;
        cell.stress = 0;
        cell.strainRate = 0;
        continue;
      }

      const surfaceSlope = Math.abs((this.iceSurface[x + 1] - this.iceSurface[x - 1]) / 2);

      const shearStress = gravity * iceDensity * cell.iceThickness * surfaceSlope;
      cell.stress = Math.min(100, shearStress / 1000);

      const tempFactor = Math.exp(temperatureSensitivity * (cell.temperature + 10));

      const effectiveStress = Math.max(1, shearStress);
      cell.strainRate =
        flowCoefficient *
        Math.pow(effectiveStress, glensFlowLawExponent) *
        tempFactor;

      cell.velocity = cell.strainRate * cell.iceThickness * 0.1;

      this.advection(x, dt);
    }
  }

  private advection(x: number, dt: number): void {
    const cell = this.cells[x];
    const transfer = Math.min(cell.iceThickness * 0.01, Math.abs(cell.velocity) * dt);

    if (cell.velocity > 0 && x < this.width - 2) {
      cell.iceThickness -= transfer * 0.5;
      this.cells[x + 1].iceThickness += transfer * 0.5;
    } else if (cell.velocity < 0 && x > 1) {
      cell.iceThickness -= transfer * 0.5;
      this.cells[x - 1].iceThickness += transfer * 0.5;
    }

    cell.iceThickness = Math.max(0, cell.iceThickness);
    this.iceSurface[x] = this.bedrock[x] - cell.iceThickness;
  }

  public getCells(): IceFlowCell[] {
    return this.cells.map((c) => ({ ...c }));
  }

  public getTemperatureAt(x: number): number {
    return this.cells[Math.max(0, Math.min(this.width - 1, x))]?.temperature || -10;
  }

  public resize(width: number): void {
    this.width = width;
    this.initializeCells();
  }

  public reset(): void {
    this.initializeCells();
  }
}
