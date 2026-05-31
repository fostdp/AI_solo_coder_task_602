import express, { type Request, type Response } from 'express';

interface TimeSeriesPoint {
  time: number;
  volume: number;
  position: { x: number; y: number };
  velocity: number;
  distance: number;
}

interface AvalancheRecord {
  id: number;
  timestamp: number;
  temperature: number;
  precipitation: number;
  stressLevel: number;
  score: number;
  warningTime: number;
  iceVolume: number;
  startPosition: { x: number; y: number };
  severity: 'low' | 'medium' | 'high';
  timeSeries: TimeSeriesPoint[];
  totalTravelDistance: number;
  maxVelocity: number;
}

interface AvalancheEvent {
  id: number;
  timestamp: number;
  volume: number;
  startX: number;
  startY: number;
  severity: 'low' | 'medium' | 'high';
}

interface ClimateRecord {
  id: number;
  timestamp: number;
  temperature: number;
  precipitation: number;
}

let avalancheRecords: AvalancheRecord[] = [];
let climateRecords: ClimateRecord[] = [];
let idCounter = 1;

const router = express.Router();

router.get('/avalanche', (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const records = avalancheRecords.slice(-limit).reverse();
  
  res.json({
    success: true,
    data: records,
  });
});

function generateTimeSeries(
  startX: number,
  startY: number,
  totalVolume: number,
  slope: number = 30
): { timeSeries: TimeSeriesPoint[]; totalDistance: number; maxVelocity: number } {
  const timeSeries: TimeSeriesPoint[] = [];
  const dt = 0.1;
  const g = 9.8;
  const friction = 0.15;
  const duration = 8;
  
  let velocity = 0;
  let distance = 0;
  let x = startX;
  let y = startY;
  let remainingVolume = totalVolume;
  let maxVelocity = 0;
  
  const slopeRad = (slope * Math.PI) / 180;
  const accel = g * Math.sin(slopeRad) - g * Math.cos(slopeRad) * friction;
  
  for (let t = 0; t <= duration; t += dt) {
    velocity = Math.max(0, velocity + accel * dt);
    velocity = Math.min(velocity, 35);
    maxVelocity = Math.max(maxVelocity, velocity);
    
    const moveDistance = velocity * dt;
    distance += moveDistance;
    x += moveDistance * Math.cos(slopeRad);
    y += moveDistance * Math.sin(slopeRad);
    
    const decay = Math.exp(-t * 0.3);
    remainingVolume = totalVolume * decay;
    
    timeSeries.push({
      time: Math.round(t * 10) / 10,
      volume: Math.round(remainingVolume),
      position: { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 },
      velocity: Math.round(velocity * 10) / 10,
      distance: Math.round(distance * 10) / 10,
    });
  }
  
  return {
    timeSeries,
    totalDistance: Math.round(distance * 10) / 10,
    maxVelocity: Math.round(maxVelocity * 10) / 10,
  };
}

router.post('/avalanche', (req: Request, res: Response) => {
  const {
    temperature,
    precipitation,
    stressLevel,
    score,
    warningTime,
    iceVolume,
    startPosition,
    slope,
  } = req.body;
  
  if (
    temperature === undefined ||
    precipitation === undefined ||
    stressLevel === undefined ||
    score === undefined ||
    iceVolume === undefined
  ) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields',
    });
  }

  const pos = startPosition || { x: 0, y: 0 };
  const { timeSeries, totalDistance, maxVelocity } = generateTimeSeries(
    pos.x,
    pos.y,
    iceVolume,
    slope || 25
  );

  const severity: 'low' | 'medium' | 'high' =
    iceVolume < 1500 ? 'low' : iceVolume < 3000 ? 'medium' : 'high';

  const record: AvalancheRecord = {
    id: idCounter++,
    timestamp: Date.now(),
    temperature: parseFloat(temperature),
    precipitation: parseFloat(precipitation),
    stressLevel: parseFloat(stressLevel),
    score: parseInt(score),
    warningTime: parseFloat(warningTime) || 0,
    iceVolume: parseFloat(iceVolume),
    startPosition: pos,
    severity,
    timeSeries,
    totalTravelDistance: totalDistance,
    maxVelocity,
  };

  avalancheRecords.push(record);

  res.json({
    success: true,
    data: record,
  });
});

router.get('/climate', (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const records = climateRecords.slice(-limit);
  
  res.json({
    success: true,
    data: records,
  });
});

router.post('/climate', (req: Request, res: Response) => {
  const { temperature, precipitation } = req.body;
  
  if (temperature === undefined || precipitation === undefined) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields',
    });
  }

  const record: ClimateRecord = {
    id: idCounter++,
    timestamp: Date.now(),
    temperature: parseFloat(temperature),
    precipitation: parseFloat(precipitation),
  };

  climateRecords.push(record);

  res.json({
    success: true,
    data: record,
  });
});

router.get('/highscores', (req: Request, res: Response) => {
  const sorted = [...avalancheRecords]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((r) => ({ score: r.score, timestamp: r.timestamp }));

  res.json({
    success: true,
    data: sorted,
  });
});

router.get('/statistics', (req: Request, res: Response) => {
  const totalEvents = avalancheRecords.length;
  
  const totalVolume = avalancheRecords.reduce((sum, r) => sum + r.iceVolume, 0);
  const avgVolume = totalEvents > 0 ? totalVolume / totalEvents : 0;
  const maxVolume = totalEvents > 0 ? Math.max(...avalancheRecords.map(r => r.iceVolume)) : 0;
  const minVolume = totalEvents > 0 ? Math.min(...avalancheRecords.map(r => r.iceVolume)) : 0;

  const lowVolumeCount = avalancheRecords.filter(r => r.iceVolume < 1500).length;
  const mediumVolumeCount = avalancheRecords.filter(r => r.iceVolume >= 1500 && r.iceVolume < 3000).length;
  const highVolumeCount = avalancheRecords.filter(r => r.iceVolume >= 3000).length;

  const avgTemp = totalEvents > 0 
    ? avalancheRecords.reduce((sum, r) => sum + r.temperature, 0) / totalEvents 
    : 0;
  const avgPrecip = totalEvents > 0 
    ? avalancheRecords.reduce((sum, r) => sum + r.precipitation, 0) / totalEvents 
    : 0;
  const avgStress = totalEvents > 0 
    ? avalancheRecords.reduce((sum, r) => sum + r.stressLevel, 0) / totalEvents 
    : 0;

  res.json({
    success: true,
    data: {
      totalEvents,
      totalVolume: Math.round(totalVolume),
      avgVolume: Math.round(avgVolume),
      maxVolume: Math.round(maxVolume),
      minVolume: Math.round(minVolume),
      volumeDistribution: {
        low: lowVolumeCount,
        medium: mediumVolumeCount,
        high: highVolumeCount,
      },
      avgConditions: {
        temperature: Math.round(avgTemp * 10) / 10,
        precipitation: Math.round(avgPrecip),
        stressLevel: Math.round(avgStress),
      },
    },
  });
});

router.get('/volume-history', (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const history = avalancheRecords.slice(-limit).map(r => ({
    id: r.id,
    timestamp: r.timestamp,
    iceVolume: r.iceVolume,
    severity: r.severity,
    totalTravelDistance: r.totalTravelDistance,
    maxVelocity: r.maxVelocity,
  }));

  res.json({
    success: true,
    data: history,
  });
});

router.get('/avalanche/:id/timeseries', (req: Request, res: Response) => {
  const id = parseInt(req.params.id);
  const record = avalancheRecords.find(r => r.id === id);

  if (!record) {
    return res.status(404).json({
      success: false,
      error: 'Avalanche record not found',
    });
  }

  res.json({
    success: true,
    data: {
      id: record.id,
      timestamp: record.timestamp,
      iceVolume: record.iceVolume,
      severity: record.severity,
      startPosition: record.startPosition,
      totalTravelDistance: record.totalTravelDistance,
      maxVelocity: record.maxVelocity,
      timeSeries: record.timeSeries,
    },
  });
});

router.get('/avalanche/:id/trajectory', (req: Request, res: Response) => {
  const id = parseInt(req.params.id);
  const record = avalancheRecords.find(r => r.id === id);

  if (!record) {
    return res.status(404).json({
      success: false,
      error: 'Avalanche record not found',
    });
  }

  const trajectory = record.timeSeries.map(p => ({
    time: p.time,
    x: p.position.x,
    y: p.position.y,
    velocity: p.velocity,
    volume: p.volume,
  }));

  res.json({
    success: true,
    data: {
      id: record.id,
      trajectory,
      totalDistance: record.totalTravelDistance,
      maxVelocity: record.maxVelocity,
    },
  });
});

router.get('/distance-statistics', (req: Request, res: Response) => {
  const totalEvents = avalancheRecords.length;

  if (totalEvents === 0) {
    return res.json({
      success: true,
      data: {
        totalEvents: 0,
        avgDistance: 0,
        maxDistance: 0,
        minDistance: 0,
        avgVelocity: 0,
        maxVelocity: 0,
      },
    });
  }

  const distances = avalancheRecords.map(r => r.totalTravelDistance);
  const velocities = avalancheRecords.map(r => r.maxVelocity);

  const avgDistance = distances.reduce((a, b) => a + b, 0) / totalEvents;
  const maxDistance = Math.max(...distances);
  const minDistance = Math.min(...distances);
  const avgVelocity = velocities.reduce((a, b) => a + b, 0) / totalEvents;
  const maxVelocity = Math.max(...velocities);

  const distanceDistribution = {
    short: avalancheRecords.filter(r => r.totalTravelDistance < 50).length,
    medium: avalancheRecords.filter(r => r.totalTravelDistance >= 50 && r.totalTravelDistance < 100).length,
    long: avalancheRecords.filter(r => r.totalTravelDistance >= 100).length,
  };

  res.json({
    success: true,
    data: {
      totalEvents,
      avgDistance: Math.round(avgDistance * 10) / 10,
      maxDistance: Math.round(maxDistance * 10) / 10,
      minDistance: Math.round(minDistance * 10) / 10,
      avgVelocity: Math.round(avgVelocity * 10) / 10,
      maxVelocity: Math.round(maxVelocity * 10) / 10,
      distanceDistribution,
    },
  });
});

export default router;
