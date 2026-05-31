import { useEffect, useState, useRef } from 'react';
import { AlertTriangle, Trophy, Target, Zap } from 'lucide-react';
import { useSimulationStore } from '@/store/useSimulationStore';

export function WarningPanel() {
  const {
    riskLevel,
    score,
    totalAvalanches,
    highScore,
    warningIssued,
    isRunning,
    addScore,
    setWarningIssued,
    setWarningTime,
  } = useSimulationStore();

  const [flashEffect, setFlashEffect] = useState(false);
  const warningTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (riskLevel > 60) {
      setFlashEffect(true);
      const timer = setTimeout(() => setFlashEffect(false), 200);
      return () => clearTimeout(timer);
    }
  }, [Math.floor(riskLevel / 10)]);

  const getRiskColor = (risk: number) => {
    if (risk < 30) return 'text-green-400';
    if (risk < 50) return 'text-yellow-400';
    if (risk < 70) return 'text-orange-400';
    return 'text-red-500';
  };

  const getRiskBg = (risk: number) => {
    if (risk < 30) return 'from-green-500 to-green-600';
    if (risk < 50) return 'from-yellow-500 to-yellow-600';
    if (risk < 70) return 'from-orange-500 to-orange-600';
    return 'from-red-500 to-red-600';
  };

  const getRiskLabel = (risk: number) => {
    if (risk < 30) return '安全';
    if (risk < 50) return '注意';
    if (risk < 70) return '警告';
    return '危险';
  };

  const handleWarning = () => {
    if (!isRunning || warningIssued) return;

    setWarningIssued(true);
    warningTimeRef.current = Date.now();
    setWarningTime(Date.now());

    const baseScore = Math.floor(riskLevel * 2);
    const timingBonus = riskLevel > 70 ? 100 : riskLevel > 50 ? 50 : 20;
    addScore(baseScore + timingBonus);
  };

  const circleRadius = 50;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circleCircumference - (riskLevel / 100) * circleCircumference;

  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-xl p-5 shadow-xl border border-slate-700/50">
      <h2 className="text-lg font-bold text-cyan-400 mb-5 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5" />
        灾害预警系统
      </h2>

      <div className="flex flex-col items-center mb-6">
        <div className={`relative w-32 h-32 ${flashEffect ? 'animate-pulse' : ''}`}>
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="64"
              cy="64"
              r={circleRadius}
              fill="none"
              stroke="#334155"
              strokeWidth="8"
            />
            <circle
              cx="64"
              cy="64"
              r={circleRadius}
              fill="none"
              stroke="url(#riskGradient)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circleCircumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500"
            />
            <defs>
              <linearGradient id="riskGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold ${getRiskColor(riskLevel)}`}>
              {Math.round(riskLevel)}
            </span>
            <span className="text-xs text-slate-400">风险指数</span>
          </div>
        </div>

        <div
          className={`mt-3 px-4 py-1.5 rounded-full text-sm font-semibold bg-gradient-to-r ${getRiskBg(riskLevel)} text-white`}
        >
          {getRiskLabel(riskLevel)}
        </div>
      </div>

      <button
        onClick={handleWarning}
        disabled={!isRunning || warningIssued}
        className={`w-full py-4 px-6 rounded-xl font-bold text-lg transition-all duration-300 flex items-center justify-center gap-3 ${
          warningIssued
            ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
            : !isRunning
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : riskLevel > 50
                ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white hover:from-red-600 hover:to-orange-600 animate-pulse shadow-lg shadow-red-500/30'
                : 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white hover:from-amber-600 hover:to-yellow-600'
        }`}
      >
        <Zap className="w-6 h-6" />
        {warningIssued ? '预警已发送' : !isRunning ? '等待模拟开始' : '发布冰崩预警'}
      </button>

      {warningIssued && (
        <p className="mt-2 text-center text-sm text-green-400">
          ✓ 预警已记录，等待冰崩发生后计算得分
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="bg-slate-800/50 rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-2 text-amber-400 mb-1">
            <Trophy className="w-4 h-4" />
            <span className="text-xs text-slate-400">当前得分</span>
          </div>
          <div className="text-2xl font-bold text-white">{score}</div>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-2 text-cyan-400 mb-1">
            <Target className="w-4 h-4" />
            <span className="text-xs text-slate-400">最高记录</span>
          </div>
          <div className="text-2xl font-bold text-cyan-300">{highScore}</div>
        </div>
      </div>

      <div className="mt-4 bg-slate-800/50 rounded-lg p-3 text-center">
        <span className="text-xs text-slate-400">冰崩事件数</span>
        <div className="text-xl font-bold text-orange-400">{totalAvalanches} 次</div>
      </div>
    </div>
  );
}
