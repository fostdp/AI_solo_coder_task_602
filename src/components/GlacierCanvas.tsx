import { useEffect, useRef, useCallback } from 'react';
import { GlacierDynamics } from '@/engine/GlacierDynamics';
import type { Particle, Crack } from '@/types/simulation';

interface GlacierCanvasProps {
  isRunning: boolean;
  temperature: number;
  precipitation: number;
  simulationSpeed: number;
  onRiskUpdate: (risk: number) => void;
  onAvalanche: (volume: number) => void;
}

export function GlacierCanvas({
  isRunning,
  temperature,
  precipitation,
  simulationSpeed,
  onRiskUpdate,
  onAvalanche,
}: GlacierCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GlacierDynamics | null>(null);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  const initEngine = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const width = Math.max(800, rect.width || 800);
    const height = Math.max(450, rect.height || 450);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    if (!engineRef.current) {
      engineRef.current = new GlacierDynamics(width, height);
    } else {
      engineRef.current.resize(width, height);
    }
  }, []);

  const render = useCallback((ctx: CanvasRenderingContext2D, engine: GlacierDynamics, width: number, height: number, time: number) => {
    ctx.clearRect(0, 0, width, height);

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#0a1628');
    gradient.addColorStop(0.4, '#1a365d');
    gradient.addColorStop(0.7, '#2d5a87');
    gradient.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    drawStars(ctx, width, height, time);

    const bedrock = engine.getBedrock();
    const iceSurface = engine.getIceSurface();
    const snow = engine.getAccumulatedSnow();
    const debris = engine.getDebrisPile();
    const cracks = engine.getCracks();
    const particles = engine.getParticles();
    const cells = engine.getGlacierCells();
    const velocities = engine.getVelocities();
    const waterTable = engine.getWaterTable();

    drawBedrock(ctx, bedrock, width, height);
    drawWaterTable(ctx, bedrock, waterTable, width, height, time);
    drawDebris(ctx, bedrock, debris, width, height);
    drawGlacier(ctx, bedrock, iceSurface, cells, velocities, width, height, time);
    drawSnow(ctx, iceSurface, snow, width, height, time);
    drawCracks(ctx, cracks, time);
    drawParticles(ctx, particles);
    drawStressOverlay(ctx, cells, width, height);
    drawFlowArrows(ctx, cells, velocities, width, height);
  }, []);

  const drawStars = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
    for (let i = 0; i < 50; i++) {
      const x = (i * 137.5) % width;
      const y = (i * 73.3) % (height * 0.4);
      const size = ((i * 0.7) % 2) + 0.5;
      const twinkle = Math.sin(time * 2 + i) * 0.3 + 0.7;
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.5})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawWaterTable = (
    ctx: CanvasRenderingContext2D,
    bedrock: number[],
    waterTable: number[],
    width: number,
    _height: number,
    time: number
  ) => {
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      const y = (bedrock[x] || 0) - (waterTable[x] || 0) * 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = width - 1; x >= 0; x--) {
      ctx.lineTo(x, bedrock[x] || 0);
    }
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, _height * 0.5, 0, _height);
    gradient.addColorStop(0, `rgba(100, 180, 255, ${0.4 + Math.sin(time * 3) * 0.1})`);
    gradient.addColorStop(1, 'rgba(50, 120, 200, 0.6)');
    ctx.fillStyle = gradient;
    ctx.fill();
  };

  const drawBedrock = (ctx: CanvasRenderingContext2D, bedrock: number[], width: number, height: number) => {
    ctx.beginPath();
    ctx.moveTo(0, height);

    for (let x = 0; x < width; x++) {
      ctx.lineTo(x, bedrock[x] || height);
    }

    ctx.lineTo(width, height);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, height * 0.3, 0, height);
    gradient.addColorStop(0, '#4a5568');
    gradient.addColorStop(0.3, '#2d3748');
    gradient.addColorStop(0.6, '#1a202c');
    gradient.addColorStop(1, '#171923');
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.strokeStyle = '#718096';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      if (x === 0) ctx.moveTo(x, bedrock[x] || height);
      else ctx.lineTo(x, bedrock[x] || height);
    }
    ctx.stroke();
  };

  const drawDebris = (ctx: CanvasRenderingContext2D, bedrock: number[], debris: number[], width: number, _height: number) => {
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      const y = (bedrock[x] || 0) - (debris[x] || 0);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(width, (bedrock[width - 1] || 0));
    ctx.lineTo(0, (bedrock[0] || 0));
    ctx.closePath();

    ctx.fillStyle = 'rgba(160, 174, 192, 0.6)';
    ctx.fill();
  };

  const drawGlacier = (
    ctx: CanvasRenderingContext2D,
    bedrock: number[],
    iceSurface: number[],
    cells: { stress: number; iceThickness: number }[],
    velocities: number[],
    width: number,
    _height: number,
    time: number
  ) => {
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      if (x === 0) ctx.moveTo(x, iceSurface[x] || bedrock[x] || 0);
      else ctx.lineTo(x, iceSurface[x] || bedrock[x] || 0);
    }
    for (let x = width - 1; x >= 0; x--) {
      ctx.lineTo(x, bedrock[x] || 0);
    }
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, 0, 0, _height);
    gradient.addColorStop(0, 'rgba(220, 240, 255, 0.95)');
    gradient.addColorStop(0.3, 'rgba(160, 210, 250, 0.9)');
    gradient.addColorStop(0.6, 'rgba(100, 170, 230, 0.85)');
    gradient.addColorStop(1, 'rgba(60, 130, 200, 0.8)');
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      if (x === 0) ctx.moveTo(x, iceSurface[x] || bedrock[x] || 0);
      else ctx.lineTo(x, iceSurface[x] || bedrock[x] || 0);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'overlay';
    for (let i = 0; i < 50; i++) {
      const x = (i * 47 + time * (velocities[i % width] || 0.1) * 20) % width;
      const idx = Math.floor(x) % width;
      if (cells[idx] && cells[idx].iceThickness > 10) {
        const y = iceSurface[idx] + 5 + (i * 17) % Math.max(20, cells[idx].iceThickness - 20);
        const bubbleAlpha = 0.08 + Math.sin(time * 2 + i) * 0.04;
        ctx.fillStyle = `rgba(255, 255, 255, ${bubbleAlpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawSnow = (
    ctx: CanvasRenderingContext2D,
    iceSurface: number[],
    snow: number[],
    width: number,
    _height: number,
    time: number
  ) => {
    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      const y = (iceSurface[x] || 0) - (snow[x] || 0) * 0.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = width - 1; x >= 0; x--) {
      ctx.lineTo(x, iceSurface[x] || 0);
    }
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, 0, 0, 30);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${0.7 + Math.sin(time) * 0.05})`);
    gradient.addColorStop(1, 'rgba(230, 240, 255, 0.5)');
    ctx.fillStyle = gradient;
    ctx.fill();

    for (let i = 0; i < 20; i++) {
      const x = (i * 53 + time * 2) % width;
      const idx = Math.floor(x) % width;
      const snowHeight = (snow[idx] || 0) * 0.5;
      if (snowHeight > 2) {
        const y = (iceSurface[idx] || 0) - snowHeight + (i % 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc(x, y, 2 + Math.sin(time * 3 + i) * 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const drawCracks = (ctx: CanvasRenderingContext2D, cracks: Crack[], time: number) => {
    cracks.sort((a, b) => a.growth - b.growth);

    cracks.forEach((crack) => {
      const pulse = Math.sin(time * 4 + crack.id) * 0.1 + 1;
      const glowIntensity = crack.growth * 0.6 * pulse;

      ctx.shadowColor = 'rgba(100, 150, 255, 0.8)';
      ctx.shadowBlur = crack.growth > 0.5 ? 8 : 0;

      ctx.strokeStyle = `rgba(30, 60, 100, ${crack.growth * 0.9})`;
      ctx.lineWidth = crack.width * crack.growth * pulse;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(crack.startX, crack.startY);

      const segments = 5;
      let prevX = crack.startX;
      let prevY = crack.startY;
      for (let s = 1; s <= segments; s++) {
        const t = (s / segments) * crack.growth;
        const x = crack.startX + (crack.endX - crack.startX) * t;
        const y = crack.startY + (crack.endY - crack.startY) * t;
        const noiseX = Math.sin(crack.id * 2 + s * 3) * 3 * t;
        const noiseY = Math.cos(crack.id * 3 + s * 2) * 2 * t;
        ctx.quadraticCurveTo(
          (prevX + x) / 2 + noiseX,
          (prevY + y) / 2 + noiseY,
          x + noiseX * 0.5,
          y + noiseY * 0.5
        );
        prevX = x;
        prevY = y;
      }
      ctx.stroke();

      if (crack.growth > 0.3) {
        ctx.strokeStyle = `rgba(150, 200, 255, ${glowIntensity})`;
        ctx.lineWidth = crack.width * crack.growth * 2;
        ctx.stroke();
      }

      ctx.shadowBlur = 0;

      if (crack.growth > 0.7) {
        const tipX = crack.startX + (crack.endX - crack.startX) * crack.growth;
        const tipY = crack.startY + (crack.endY - crack.startY) * crack.growth;
        const tipGlow = Math.sin(time * 8 + crack.id) * 0.3 + 0.7;
        
        const gradient = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 10);
        gradient.addColorStop(0, `rgba(255, 100, 100, ${tipGlow})`);
        gradient.addColorStop(0.5, `rgba(255, 150, 100, ${tipGlow * 0.5})`);
        gradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  };

  const drawFlowArrows = (
    ctx: CanvasRenderingContext2D,
    cells: { x: number; stress: number; iceThickness: number }[],
    velocities: number[],
    width: number,
    _height: number
  ) => {
    const spacing = 60;
    for (let x = spacing; x < width - spacing; x += spacing) {
      const idx = Math.floor(x);
      if (cells[idx] && cells[idx].iceThickness > 30) {
        const velocity = velocities[idx] || 0;
        const arrowLength = Math.min(30, velocity * 5000 + 10);
        const arrowY = (cells[idx].iceThickness || 100) / 2 + 50;

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 + velocity * 10})`;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + velocity * 10})`;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(x - arrowLength / 2, arrowY);
        ctx.lineTo(x + arrowLength / 2, arrowY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x + arrowLength / 2, arrowY);
        ctx.lineTo(x + arrowLength / 2 - 6, arrowY - 4);
        ctx.lineTo(x + arrowLength / 2 - 6, arrowY + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  const drawParticles = (ctx: CanvasRenderingContext2D, particles: Particle[]) => {
    particles.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      const alpha = Math.min(1, p.life);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
      gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      gradient.addColorStop(0.5, `rgba(200, 230, 255, ${alpha * 0.8})`);
      gradient.addColorStop(1, `rgba(150, 200, 255, ${alpha * 0})`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(0, -p.size * 0.6);
      ctx.lineTo(p.size, 0);
      ctx.lineTo(0, p.size * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    });
  };

  const drawStressOverlay = (
    ctx: CanvasRenderingContext2D,
    cells: { x: number; stress: number; iceThickness: number }[],
    width: number,
    _height: number
  ) => {
    ctx.globalCompositeOperation = 'overlay';
    
    cells.forEach((cell) => {
      if (cell.iceThickness > 10 && cell.stress > 20) {
        const intensity = Math.min(1, cell.stress / 80);
        ctx.fillStyle = `rgba(255, 100, 50, ${intensity * 0.15})`;
        ctx.fillRect(cell.x - 1, _height * 0.2, 2, _height * 0.6);
      }
    });
    
    ctx.globalCompositeOperation = 'source-over';
  };

  useEffect(() => {
    initEngine();

    const handleResize = () => {
      initEngine();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [initEngine]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let startTime = 0;

    const animate = (currentTime: number) => {
      if (!engineRef.current) {
        animationRef.current = requestAnimationFrame(animate);
        return;
      }

      if (startTime === 0) startTime = currentTime;
      const elapsed = (currentTime - startTime) / 1000;

      const deltaTime = lastTimeRef.current ? (currentTime - lastTimeRef.current) / 1000 : 0.016;
      lastTimeRef.current = currentTime;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const displayWidth = rect.width;
      const displayHeight = rect.height;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (isRunning) {
        const result = engineRef.current.update(
          temperature,
          precipitation,
          deltaTime * simulationSpeed * 60
        );

        onRiskUpdate(result.riskLevel);

        if (result.avalancheTriggered) {
          onAvalanche(result.avalancheTriggered.volume);
        }
      }

      render(ctx, engineRef.current, displayWidth, displayHeight, elapsed);

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isRunning, temperature, precipitation, simulationSpeed, render, onRiskUpdate, onAvalanche]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full rounded-lg shadow-2xl"
      style={{ aspectRatio: '16/9' }}
    />
  );
}
