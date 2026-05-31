import { useCallback, useEffect } from 'react';
import { Snowflake, Info } from 'lucide-react';
import { GlacierCanvas } from '@/components/GlacierCanvas';
import { ControlPanel } from '@/components/ControlPanel';
import { WarningPanel } from '@/components/WarningPanel';
import { DataPanel } from '@/components/DataPanel';
import { useSimulationStore } from '@/store/useSimulationStore';

export default function Home() {
  const {
    isRunning,
    temperature,
    precipitation,
    simulationSpeed,
    riskLevel,
    warningIssued,
    warningTime,
    score,
    setRiskLevel,
    incrementAvalanches,
    addAvalancheRecord,
    addClimateRecord,
    setWarningIssued,
    addScore,
  } = useSimulationStore();

  const handleRiskUpdate = useCallback(
    (risk: number) => {
      setRiskLevel(risk);
    },
    [setRiskLevel]
  );

  const handleAvalanche = useCallback(
    (volume: number) => {
      incrementAvalanches();

      let avalancheScore = 0;
      let timingBonus = 0;

      if (warningIssued && warningTime > 0) {
        const timeDiff = (Date.now() - warningTime) / 1000;
        if (timeDiff < 5) {
          timingBonus = 200;
        } else if (timeDiff < 10) {
          timingBonus = 150;
        } else if (timeDiff < 20) {
          timingBonus = 100;
        } else {
          timingBonus = 50;
        }

        const riskBonus = Math.floor(riskLevel * 1.5);
        avalancheScore = Math.floor(volume / 50) + riskBonus + timingBonus;

        addScore(avalancheScore);
      }

      addAvalancheRecord({
        temperature,
        precipitation,
        stressLevel: riskLevel,
        score: avalancheScore,
        warningTime: warningIssued ? (Date.now() - warningTime) / 1000 : 0,
        iceVolume: volume,
      });

      setWarningIssued(false);
    },
    [
      incrementAvalanches,
      addAvalancheRecord,
      addScore,
      setWarningIssued,
      temperature,
      precipitation,
      riskLevel,
      warningIssued,
      warningTime,
    ]
  );

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      addClimateRecord({
        temperature,
        precipitation,
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [isRunning, temperature, precipitation, addClimateRecord]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="border-b border-slate-800/50 bg-slate-900/30 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg">
                <Snowflake className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                  冰川动力学冰崩模拟
                </h1>
                <p className="text-xs text-slate-400">Glacier Dynamics Avalanche Simulator</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-slate-400 text-sm">
              <Info className="w-4 h-4" />
              <span>调节气候参数，预测冰崩发生时机</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 space-y-6">
            <ControlPanel />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-slate-900/50 backdrop-blur-md rounded-xl p-4 shadow-xl border border-slate-700/50">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-cyan-400 flex items-center gap-2">
                  <Snowflake className="w-5 h-5" />
                  冰川模拟视图
                </h2>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-slate-400">
                    状态:
                    <span className={`ml-2 font-semibold ${isRunning ? 'text-green-400' : 'text-slate-500'}`}>
                      {isRunning ? '运行中' : '已暂停'}
                    </span>
                  </span>
                </div>
              </div>
              <div className="relative rounded-lg overflow-hidden">
                <GlacierCanvas
                  isRunning={isRunning}
                  temperature={temperature}
                  precipitation={precipitation}
                  simulationSpeed={simulationSpeed}
                  onRiskUpdate={handleRiskUpdate}
                  onAvalanche={handleAvalanche}
                />
                <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-sm rounded-lg px-3 py-2 text-xs">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-gradient-to-b from-cyan-300 to-blue-500"></div>
                      <span className="text-slate-300">冰川</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-slate-500"></div>
                      <span className="text-slate-300">基岩</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-slate-700"></div>
                      <span className="text-slate-300">冰碛物</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/50 backdrop-blur-md rounded-xl p-4 border border-slate-700/50">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">游戏说明</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-400">
                <div className="flex items-start gap-2">
                  <span className="text-cyan-400 font-bold">1.</span>
                  <span>调节气温和降水参数，观察冰川变化</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-cyan-400 font-bold">2.</span>
                  <span>关注风险指数，在冰崩前发布预警</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-cyan-400 font-bold">3.</span>
                  <span>预警时机越准确，获得分数越高</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <WarningPanel />
            <DataPanel />
          </div>
        </div>
      </main>

      <footer className="mt-12 border-t border-slate-800/50 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500">
          <p>冰川动力学冰崩模拟器 — 基于简化冰流力学和断裂力学模型</p>
          <p className="mt-1">调高气温加速冰川融化，增加降水增加冰川积累，两者都会影响冰崩风险</p>
        </div>
      </footer>
    </div>
  );
}
