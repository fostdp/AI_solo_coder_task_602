import { Thermometer, CloudRain, Play, Pause, RotateCcw, Gauge } from 'lucide-react';
import { useSimulationStore } from '@/store/useSimulationStore';

export function ControlPanel() {
  const {
    isRunning,
    temperature,
    precipitation,
    simulationSpeed,
    setTemperature,
    setPrecipitation,
    setSimulationSpeed,
    setIsRunning,
    resetSimulation,
  } = useSimulationStore();

  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-xl p-5 shadow-xl border border-slate-700/50">
      <h2 className="text-lg font-bold text-cyan-400 mb-5 flex items-center gap-2">
        <Gauge className="w-5 h-5" />
        气候控制面板
      </h2>

      <div className="space-y-6">
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-slate-300 font-medium">
            <Thermometer className="w-4 h-4 text-orange-400" />
            气温调节
          </label>
          <div className="relative">
            <input
              type="range"
              min="-20"
              max="10"
              step="0.5"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #3b82f6 0%, #06b6d4 50%, #f97316 100%)`,
              }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-xs text-blue-400">-20°C</span>
              <span className="text-lg font-bold text-white">
                {temperature > 0 ? '+' : ''}{temperature}°C
              </span>
              <span className="text-xs text-orange-400">+10°C</span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            较高温度会加速冰川融化，增加冰崩风险
          </p>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-slate-300 font-medium">
            <CloudRain className="w-4 h-4 text-blue-400" />
            降水/降雪量
          </label>
          <div className="relative">
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={precipitation}
              onChange={(e) => setPrecipitation(parseFloat(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #1e3a5f 0%, #3b82f6 100%)`,
              }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-xs text-slate-400">0</span>
              <span className="text-lg font-bold text-white">{precipitation} mm</span>
              <span className="text-xs text-slate-400">100</span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            降雪增加冰川积累，但也会增加上部压力
          </p>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-slate-300 font-medium">
            <Gauge className="w-4 h-4 text-cyan-400" />
            模拟速度
          </label>
          <div className="relative">
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.5"
              value={simulationSpeed}
              onChange={(e) => setSimulationSpeed(parseFloat(e.target.value))}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #0891b2 0%, #06b6d4 100%)`,
              }}
            />
            <div className="flex justify-between mt-1">
              <span className="text-xs text-slate-400">0.5x</span>
              <span className="text-lg font-bold text-white">{simulationSpeed}x</span>
              <span className="text-xs text-slate-400">3x</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-semibold transition-all duration-300 ${
              isRunning
                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                : 'bg-cyan-500 hover:bg-cyan-600 text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" />
                暂停
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                开始模拟
              </>
            )}
          </button>
          <button
            onClick={resetSimulation}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-semibold bg-slate-700 hover:bg-slate-600 text-white transition-all duration-300"
          >
            <RotateCcw className="w-5 h-5" />
            重置
          </button>
        </div>
      </div>
    </div>
  );
}
