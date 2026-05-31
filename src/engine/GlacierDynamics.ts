import type { Particle, Crack, GlacierCell, AvalancheEvent } from '@/types/simulation';
import { IceFlowModule } from './modules/IceFlowModule';
import { CrackPropagationModule } from './modules/CrackPropagationModule';
import { SlipModule } from './modules/SlipModule';

export class GlacierDynamics {
  private width: number;
  private height: number;
  private bedrock: number[];
  private glacier: GlacierCell[];
  private particles: Particle[];
  private avalancheEvents: AvalancheEvent[];
  private iceSurface: number[];
  private accumulatedSnow: number[];
  private debrisPile: number[];
  private particleIdCounter: number;
  private avalancheIdCounter: number;

  private iceFlowModule: IceFlowModule;
  private crackModule: CrackPropagationModule;
  private slipModule: SlipModule;

  private slidingProbability: number[];
  private waterTable: number[];

  constructor(width: number, height: number) {
    this.width = Math.max(100, width);
    this.height = Math.max(100, height);
    this.bedrock = [];
    this.glacier = [];
    this.particles = [];
    this.avalancheEvents = [];
    this.iceSurface = [];
    this.accumulatedSnow = [];
    this.debrisPile = [];
    this.particleIdCounter = 0;
    this.avalancheIdCounter = 0;
    this.slidingProbability = [];
    this.waterTable = [];

    this.iceFlowModule = new IceFlowModule(this.width);
    this.crackModule = new CrackPropagationModule(this.width);
    this.slipModule = new SlipModule(this.width);

    this.initializeBedrock();
    this.initializeGlacier();
    this.initializeModules();
  }

  private initializeBedrock(): void {
    this.bedrock = new Array(this.width).fill(0);
    this.debrisPile = new Array(this.width).fill(0);

    for (let x = 0; x < this.width; x++) {
      const normalizedX = x / this.width;

      let baseHeight = this.height * 0.55;

      baseHeight += Math.sin(normalizedX * Math.PI * 0.8) * 30;
      baseHeight += Math.sin(normalizedX * Math.PI * 2.3) * 15;
      baseHeight += Math.sin(normalizedX * Math.PI * 5.7) * 8;

      if (normalizedX < 0.2) {
        const edge = normalizedX / 0.2;
        baseHeight -= (1 - edge) * 80;
      }
      if (normalizedX > 0.85) {
        const edge = (1 - normalizedX) / 0.15;
        baseHeight -= (1 - edge) * 50;
      }

      this.bedrock[x] = Math.max(this.height * 0.25, Math.min(this.height * 0.75, baseHeight));
    }
  }

  private initializeGlacier(): void {
    this.iceSurface = new Array(this.width).fill(0);
    this.accumulatedSnow = new Array(this.width).fill(0);
    this.glacier = [];

    for (let x = 0; x < this.width; x++) {
      const normalizedX = x / this.width;
      let iceThickness = 0;

      if (normalizedX > 0.05 && normalizedX < 0.95) {
        const centerDist = Math.abs(normalizedX - 0.45);
        const thicknessProfile = Math.max(0, 1 - centerDist * 1.8);
        iceThickness = thicknessProfile * 120;
        iceThickness += Math.sin(normalizedX * Math.PI * 3) * 15;
        iceThickness = Math.max(0, iceThickness);
      }

      this.iceSurface[x] = this.bedrock[x] - iceThickness;
      this.glacier.push({
        x,
        iceThickness,
        stress: 0,
        temperature: -10,
        velocity: 0,
      });
    }

    this.slidingProbability = new Array(this.width).fill(0);
    this.waterTable = new Array(this.width).fill(0);
  }

  private initializeModules(): void {
    this.iceFlowModule.setBedrock(this.bedrock);
    this.iceFlowModule.setIceSurface(this.iceSurface);

    this.crackModule.resize(this.width);

    this.slipModule.setBedrock(this.bedrock);
    this.slipModule.resize(this.width);
  }

  public update(
    temperature: number,
    precipitation: number,
    dt: number
  ): { riskLevel: number; avalancheTriggered: AvalancheEvent | null } {
    this.updateAccumulation(precipitation, dt);

    const flowResult = this.iceFlowModule.update(temperature, precipitation, dt);
    this.updateFromIceFlow(flowResult);

    const iceTemperatures = this.glacier.map((c) => c.temperature);
    const iceThicknesses = this.glacier.map((c) => c.iceThickness);

    const crackResult = this.crackModule.update(
      flowResult.stress,
      iceTemperatures,
      this.iceSurface,
      iceThicknesses,
      dt
    );

    const slipResult = this.slipModule.update(
      iceThicknesses,
      iceTemperatures,
      flowResult.velocity,
      precipitation,
      dt
    );

    this.slidingProbability = slipResult.slidingProbability;
    this.waterTable = this.slipModule.getWaterTable();

    const avalanche = this.checkAvalancheTrigger(crackResult, slipResult);

    if (avalanche) {
      this.triggerAvalanche(avalanche);
    }

    this.updateParticles(dt);
    const riskLevel = this.calculateRiskLevel(crackResult, slipResult);

    return { riskLevel, avalancheTriggered: avalanche };
  }

  private updateAccumulation(precipitation: number, dt: number): void {
    const accumulationRate = precipitation * 0.0015 * dt;

    for (let x = 0; x < this.width; x++) {
      const normalizedX = x / this.width;
      const altitudeFactor = Math.max(0, 1 - normalizedX * 0.7);
      this.accumulatedSnow[x] += accumulationRate * altitudeFactor;

      if (this.glacier[x].temperature > -2) {
        const meltRate = (this.glacier[x].temperature + 2) * 0.008 * dt;
        this.accumulatedSnow[x] = Math.max(0, this.accumulatedSnow[x] - meltRate);

        if (this.accumulatedSnow[x] <= 0) {
          this.glacier[x].iceThickness = Math.max(0, this.glacier[x].iceThickness - meltRate * 0.5);
        }
      }

      if (this.accumulatedSnow[x] > 10) {
        const compaction = (this.accumulatedSnow[x] - 10) * 0.1;
        this.accumulatedSnow[x] -= compaction;
        this.glacier[x].iceThickness += compaction * 0.6;
      }

      this.iceSurface[x] = this.bedrock[x] - this.glacier[x].iceThickness;
    }

    this.iceFlowModule.setIceSurface(this.iceSurface);
  }

  private updateFromIceFlow(flowResult: {
    stress: number[];
    velocity: number[];
    iceThickness: number[];
  }): void {
    for (let x = 0; x < this.width; x++) {
      this.glacier[x].stress = flowResult.stress[x];
      this.glacier[x].velocity = flowResult.velocity[x];
      this.glacier[x].iceThickness = flowResult.iceThickness[x];
    }
    this.iceSurface = this.iceFlowModule.getIceSurface();
  }

  private checkAvalancheTrigger(
    crackResult: { totalCrackLength: number; maxCrackDepth: number },
    slipResult: { maxSlipVelocity: number; slidingProbability: number[] }
  ): AvalancheEvent | null {
    const crackCondition = this.crackModule.checkAvalancheCondition();

    if (crackCondition.triggered) {
      const criticalX = crackCondition.criticalX;
      const slipProb = slipResult.slidingProbability[criticalX] || 0;

      const combinedProb = crackResult.totalCrackLength * 0.5 + slipProb * 50;
      if (combinedProb > 30 && Math.random() < 0.01) {
        const { volume } = this.slipModule.calculateAvalancheVolume(
          criticalX,
          this.glacier.map((c) => c.iceThickness),
          slipResult.slidingProbability
        );

        const severity =
          volume < 1500 ? 'low' : volume < 3000 ? 'medium' : 'high';

        return {
          id: this.avalancheIdCounter++,
          timestamp: Date.now(),
          volume,
          startX: criticalX,
          startY: this.iceSurface[criticalX],
          severity,
        };
      }
    }

    return null;
  }

  private calculateRiskLevel(
    crackResult: { totalCrackLength: number; maxCrackDepth: number },
    slipResult: { maxSlipVelocity: number; slidingProbability: number[] }
  ): number {
    const avgStress =
      this.glacier.reduce((sum, c) => sum + c.stress, 0) / this.width;

    const crackRisk = Math.min(100, crackResult.totalCrackLength * 3);
    const slipRisk = Math.min(100, slipResult.maxSlipVelocity * 10);
    const stressRisk = Math.min(100, avgStress);

    const riskLevel = crackRisk * 0.4 + slipRisk * 0.3 + stressRisk * 0.3;
    return Math.min(100, riskLevel);
  }

  private triggerAvalanche(event: AvalancheEvent): void {
    this.avalancheEvents.push(event);

    const particleCount =
      event.severity === 'low' ? 40 : event.severity === 'medium' ? 80 : 150;

    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 0.5;
      const speed = 2 + Math.random() * 5;

      this.particles.push({
        id: this.particleIdCounter++,
        x: event.startX + (Math.random() - 0.5) * 40,
        y: event.startY + Math.random() * 30,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
        vy: -Math.random() * 3,
        size: 3 + Math.random() * 10,
        mass: 1 + Math.random() * 2,
        life: 1,
        maxLife: 3 + Math.random() * 2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.3,
      });
    }

    for (let dx = -20; dx <= 20; dx++) {
      const xi = Math.floor(event.startX) + dx;
      if (xi >= 0 && xi < this.width) {
        const removal = this.glacier[xi].iceThickness * (0.3 + Math.random() * 0.3);
        this.glacier[xi].iceThickness = Math.max(5, this.glacier[xi].iceThickness - removal);
        this.iceSurface[xi] = this.bedrock[xi] - this.glacier[xi].iceThickness;
      }
    }

    this.iceFlowModule.setIceSurface(this.iceSurface);
    this.crackModule.clearCracksNear(event.startX, 30);
  }

  private updateParticles(dt: number): void {
    const gravity = 0.3 * dt;
    const friction = 0.98;

    this.particles = this.particles.filter((p) => {
      p.vy += gravity * p.mass;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;
      p.life -= dt / p.maxLife;

      const xi = Math.floor(Math.min(this.width - 1, Math.max(0, p.x)));
      const bedrockY = this.bedrock[xi];
      const debrisY = this.debrisPile[xi];

      if (p.y > bedrockY - debrisY) {
        p.y = bedrockY - debrisY;
        p.vy *= -0.3;
        p.vx *= friction;

        if (Math.abs(p.vy) < 0.5) {
          this.debrisPile[xi] += p.size * 0.3;
          return false;
        }
      }

      if (p.x < 0 || p.x >= this.width) {
        return false;
      }

      return p.life > 0;
    });
  }

  public getBedrock(): number[] {
    return this.bedrock;
  }

  public getIceSurface(): number[] {
    return this.iceSurface;
  }

  public getAccumulatedSnow(): number[] {
    return this.accumulatedSnow;
  }

  public getDebrisPile(): number[] {
    return this.debrisPile;
  }

  public getParticles(): Particle[] {
    return this.particles;
  }

  public getCracks(): Crack[] {
    return this.crackModule.getCracks();
  }

  public getGlacierCells(): GlacierCell[] {
    return this.glacier.map((c) => ({ ...c }));
  }

  public getAvalancheEvents(): AvalancheEvent[] {
    return this.avalancheEvents;
  }

  public getSlidingProbability(): number[] {
    return [...this.slidingProbability];
  }

  public getWaterTable(): number[] {
    return [...this.waterTable];
  }

  public getFrictionCoefficients(): number[] {
    return this.slipModule.getStates().map((s) => s.frictionCoefficient);
  }

  public getVelocities(): number[] {
    return this.iceFlowModule.getCells().map((c) => c.velocity);
  }

  public reset(): void {
    this.particles = [];
    this.avalancheEvents = [];
    this.debrisPile = new Array(this.width).fill(0);
    this.initializeGlacier();
    this.iceFlowModule.reset();
    this.iceFlowModule.setIceSurface(this.iceSurface);
    this.crackModule.reset();
    this.slipModule.reset();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(100, width);
    this.height = Math.max(100, height);
    this.initializeBedrock();
    this.initializeGlacier();
    this.iceFlowModule.resize(this.width);
    this.iceFlowModule.setBedrock(this.bedrock);
    this.iceFlowModule.setIceSurface(this.iceSurface);
    this.crackModule.resize(this.width);
    this.slipModule.resize(this.width);
    this.slipModule.setBedrock(this.bedrock);
  }
}
