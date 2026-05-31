import { useEffect, useRef } from 'react';
import { History, TrendingUp, Calendar, Mountain } from 'lucide-react';
import { useSimulationStore } from '@/store/useSimulationStore';

export function DataPanel() {
  const { avalancheRecords, climateHistory, temperature, precipitation } = useSimulationStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || climateHistory.length < 2) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 20;

    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(100, 116, 139, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding + (i * (height - 2 * padding)) / 4;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }

    const data = climateHistory.slice(-30);
    const xStep = (width - 2 * padding) / Math.max(data.length - 1, 1);

    const tempMin = -20;
    const tempMax = 10;
    const precipMin = 0;
    const precipMax = 100;

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach((record, i) => {
      const x = padding + i * xStep;
      const normalizedTemp = (record.temperature - tempMin) / (tempMax - tempMin);
      const y = height - padding - normalizedTemp * (height - 2 * padding);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach((record, i) => {
      const x = padding + i * xStep;
      const normalizedPrecip = (record.precipitation - precipMin) / (precipMax - precipMin);
      const y = height - padding - normalizedPrecip * (height - 2 * padding);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [climateHistory]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-xl p-5 shadow-xl border border-slate-700/50">
      <h2 className="text-lg font-bold text-cyan-400 mb-5 flex items-center gap-2">
        <History className="w-5 h-5" />
        数据记录
      </h2>

      <div className="mb-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <TrendingUp className="w-4 h-4" />
          气候参数趋势
        </h3>
        <div className="bg-slate-800/50 rounded-lg p-3">
          <canvas
            ref={canvasRef}
            width={280}
            height={100}
            className="w-full"
          />
          <div className="flex justify-center gap-6 mt-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500"></div>
              <span className="text-slate-400">气温</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <span className="text-slate-400">降水</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-slate-800/50 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">当前气温</div>
          <div className={`text-xl font-bold ${temperature > 0 ? 'text-orange-400' : 'text-blue-400'}`}>
            {temperature > 0 ? '+' : ''}{temperature}°C
          </div>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">当前降水</div>
          <div className="text-xl font-bold text-blue-400">{precipitation} mm</div>
        </div>
      </div>

      {avalancheRecords.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            灾害体积统计
          </h3>
          <div className="bg-slate-800/50 rounded-lg p-3">
            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="text-center">
                <div className="text-xs text-slate-400">总崩落</div>
                <div className="text-lg font-bold text-cyan-400">
                  {Math.round(avalancheRecords.reduce((sum, r) => sum + r.iceVolume, 0))}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-400">平均体量</div>
                <div className="text-lg font-bold text-amber-400">
                  {Math.round(avalancheRecords.reduce((sum, r) => sum + r.iceVolume, 0) / avalancheRecords.length)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-400">最大体量</div>
                <div className="text-lg font-bold text-red-400">
                  {Math.round(Math.max(...avalancheRecords.map(r => r.iceVolume)))}
                </div>
              </div>
            </div>
            <div className="flex justify-around text-xs">
              <span className="text-green-400">
                小型: {avalancheRecords.filter(r => r.iceVolume < 1500).length}
              </span>
              <span className="text-orange-400">
                中型: {avalancheRecords.filter(r => r.iceVolume >= 1500 && r.iceVolume < 3000).length}
              </span>
              <span className="text-red-400">
                大型: {avalancheRecords.filter(r => r.iceVolume >= 3000).length}
              </span>
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
          <Mountain className="w-4 h-4" />
          冰崩事件记录
        </h3>
        <div className="bg-slate-800/50 rounded-lg max-h-48 overflow-y-auto">
          {avalancheRecords.length === 0 ? (
            <div className="p-4 text-center text-slate-500 text-sm">
              暂无冰崩事件记录
            </div>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {avalancheRecords.slice().reverse().slice(0, 10).map((record, index) => (
                <div key={record.id} className="p-3 hover:bg-slate-700/30 transition-colors">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatTime(record.timestamp)}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                      record.iceVolume > 3000
                        ? 'bg-red-500/20 text-red-400'
                        : record.iceVolume > 1500
                          ? 'bg-orange-500/20 text-orange-400'
                          : 'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {record.iceVolume > 3000 ? '大型' : record.iceVolume > 1500 ? '中型' : '小型'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">
                      体量: <span className="text-white font-medium">{Math.round(record.iceVolume)}</span>
                    </span>
                    <span className="text-amber-400 font-semibold">
                      +{record.score} 分
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {record.temperature > 0 ? '+' : ''}{record.temperature}°C · {record.precipitation}mm
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
