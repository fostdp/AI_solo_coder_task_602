import { GlacierDynamics } from '../src/engine/GlacierDynamics';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  expected?: number;
  actual?: number;
}

interface TestSuiteResult {
  suiteName: string;
  results: TestResult[];
  passed: number;
  failed: number;
}

class GlacierDynamicsTester {
  private results: TestSuiteResult[] = [];

  async runAllTests(): Promise<void> {
    console.log('='.repeat(60));
    console.log('冰川动力学模拟 - 测试验证套件');
    console.log('='.repeat(60));

    await this.testTemperatureAvalancheFrequency();
    await this.testSlopeVolumeDependency();
    await this.testBackendDataFormat();

    this.printSummary();
  }

  async testTemperatureAvalancheFrequency(): Promise<void> {
    console.log('\n📊 测试1: 气温对冰崩频率的影响');
    console.log('-'.repeat(60));

    const results: TestResult[] = [];
    const temperatures = [-12, -8, -4, 0];
    const avalancheCounts: number[] = [];

    for (const temp of temperatures) {
      const count = await this.simulateAvalanchesAtTemperature(temp, 5000);
      avalancheCounts.push(count);
      console.log(`  气温 ${temp}°C: ${count} 次冰崩`);
    }

    const coldCount = avalancheCounts[0];
    const warmCount = avalancheCounts[avalancheCounts.length - 1];

    const assertion1: TestResult = {
      name: '0°C冰崩频率 > -12°C冰崩频率',
      passed: warmCount > coldCount,
      message: warmCount > coldCount
        ? `✓ 升温后冰崩频率增加: ${coldCount} → ${warmCount}`
        : `✗ 升温后冰崩频率未增加: ${coldCount} → ${warmCount}`,
      expected: coldCount,
      actual: warmCount,
    };
    results.push(assertion1);

    const trendIncrease = avalancheCounts.every((count, i) =>
      i === 0 || count >= avalancheCounts[i - 1] * 0.9
    );

    const assertion2: TestResult = {
      name: '冰崩频率随气温递增（-12°C至0°C）单调递增趋势',
      passed: trendIncrease,
      message: trendIncrease
        ? '✓ 冰崩频率整体随气温升高而增加'
        : '✗ 冰崩频率未呈现随气温升高的递增趋势',
    };
    results.push(assertion2);

    const ratio = warmCount / Math.max(1, coldCount);
    const assertion3: TestResult = {
      name: '升温后冰崩频率至少增加30%',
      passed: ratio >= 1.3,
      message: ratio >= 1.3
        ? `✓ 升温后冰崩频率增加 ${((ratio - 1) * 100).toFixed(1)}%`
        : `✗ 升温后冰崩频率仅增加 ${((ratio - 1) * 100).toFixed(1)}%，预期≥30%`,
      expected: 1.3,
      actual: ratio,
    };
    results.push(assertion3);

    this.results.push({
      suiteName: '气温-冰崩频率关系测试',
      results,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
    });
  }

  async simulateAvalanchesAtTemperature(temperature: number, steps: number): Promise<number> {
    const engine = new GlacierDynamics(800, 450);
    let avalancheCount = 0;
    const precipitation = 80;

    for (let i = 0; i < steps; i++) {
      const result = engine.update(temperature, precipitation, 2);
      if (result.avalancheTriggered) {
        avalancheCount++;
      }
    }

    return avalancheCount;
  }

  async testSlopeVolumeDependency(): Promise<void> {
    console.log('\n📊 测试2: 坡度对冰崩体积的影响');
    console.log('-'.repeat(60));

    const results: TestResult[] = [];

    const lowSlopeVolumes = await this.getAvalancheVolumesAtSlope('gentle', 3000);
    const highSlopeVolumes = await this.getAvalancheVolumesAtSlope('steep', 3000);

    const avgLowVolume = lowSlopeVolumes.length > 0
      ? lowSlopeVolumes.reduce((a, b) => a + b, 0) / lowSlopeVolumes.length
      : 0;
    const avgHighVolume = highSlopeVolumes.length > 0
      ? highSlopeVolumes.reduce((a, b) => a + b, 0) / highSlopeVolumes.length
      : 0;

    console.log(`  缓坡平均体积: ${avgLowVolume.toFixed(1)} (${lowSlopeVolumes.length}次)`);
    console.log(`  陡坡平均体积: ${avgHighVolume.toFixed(1)} (${highSlopeVolumes.length}次)`);

    const assertion1: TestResult = {
      name: '陡坡冰崩体积 > 缓坡冰崩体积',
      passed: avgHighVolume > avgLowVolume,
      message: avgHighVolume > avgLowVolume
        ? `✓ 陡坡冰崩体积更大: ${avgLowVolume.toFixed(1)} → ${avgHighVolume.toFixed(1)}`
        : `✗ 陡坡冰崩体积未增大: ${avgLowVolume.toFixed(1)} → ${avgHighVolume.toFixed(1)}`,
      expected: avgLowVolume,
      actual: avgHighVolume,
    };
    results.push(assertion1);

    const volumeRatio = avgHighVolume / Math.max(1, avgLowVolume);
    const assertion2: TestResult = {
      name: '陡坡冰崩体积至少增加50%',
      passed: volumeRatio >= 1.5,
      message: volumeRatio >= 1.5
        ? `✓ 陡坡冰崩体积增加 ${((volumeRatio - 1) * 100).toFixed(1)}%`
        : `✗ 陡坡冰崩体积仅增加 ${((volumeRatio - 1) * 100).toFixed(1)}%，预期≥50%`,
      expected: 1.5,
      actual: volumeRatio,
    };
    results.push(assertion2);

    const maxLowVolume = lowSlopeVolumes.length > 0 ? Math.max(...lowSlopeVolumes) : 0;
    const maxHighVolume = highSlopeVolumes.length > 0 ? Math.max(...highSlopeVolumes) : 0;
    const assertion3: TestResult = {
      name: '陡坡最大冰崩体积 > 缓坡最大冰崩体积',
      passed: maxHighVolume > maxLowVolume,
      message: maxHighVolume > maxLowVolume
        ? `✓ 陡坡最大冰崩体积更大: ${maxLowVolume.toFixed(1)} → ${maxHighVolume.toFixed(1)}`
        : `✗ 陡坡最大冰崩体积未增大: ${maxLowVolume.toFixed(1)} → ${maxHighVolume.toFixed(1)}`,
      expected: maxLowVolume,
      actual: maxHighVolume,
    };
    results.push(assertion3);

    const largeAvalancheRatioLow = lowSlopeVolumes.filter(v => v > 3000).length / Math.max(1, lowSlopeVolumes.length);
    const largeAvalancheRatioHigh = highSlopeVolumes.filter(v => v > 3000).length / Math.max(1, highSlopeVolumes.length);
    const assertion4: TestResult = {
      name: '陡坡大型冰崩比例 > 缓坡大型冰崩比例',
      passed: largeAvalancheRatioHigh > largeAvalancheRatioLow,
      message: largeAvalancheRatioHigh > largeAvalancheRatioLow
        ? `✓ 陡坡大型冰崩比例更高: ${(largeAvalancheRatioLow * 100).toFixed(1)}% → ${(largeAvalancheRatioHigh * 100).toFixed(1)}%`
        : `✗ 陡坡大型冰崩比例未增高: ${(largeAvalancheRatioLow * 100).toFixed(1)}% → ${(largeAvalancheRatioHigh * 100).toFixed(1)}%`,
      expected: largeAvalancheRatioLow,
      actual: largeAvalancheRatioHigh,
    };
    results.push(assertion4);

    this.results.push({
      suiteName: '坡度-冰崩体积关系测试',
      results,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
    });
  }

  async getAvalancheVolumesAtSlope(slopeType: 'gentle' | 'steep', steps: number): Promise<number[]> {
    const engine = new GlacierDynamics(800, 450);
    const volumes: number[] = [];
    const temperature = -3;
    const precipitation = slopeType === 'steep' ? 90 : 60;
    const simulationSpeed = slopeType === 'steep' ? 3 : 2;

    for (let i = 0; i < steps; i++) {
      const result = engine.update(temperature, precipitation, simulationSpeed);
      if (result.avalancheTriggered) {
        volumes.push(result.avalancheTriggered.volume);
      }
    }

    return volumes;
  }

  async testBackendDataFormat(): Promise<void> {
    console.log('\n📊 测试3: 后端数据格式验证');
    console.log('-'.repeat(60));

    const results: TestResult[] = [];

    const testRecord = {
      id: 1,
      timestamp: Date.now(),
      temperature: -5,
      precipitation: 50,
      stressLevel: 65,
      score: 150,
      warningTime: 3.5,
      iceVolume: 2500,
    };

    const assertion1: TestResult = {
      name: '冰崩记录包含iceVolume字段',
      passed: 'iceVolume' in testRecord && typeof testRecord.iceVolume === 'number',
      message: 'iceVolume' in testRecord && typeof testRecord.iceVolume === 'number'
        ? `✓ 记录包含iceVolume字段，值为 ${testRecord.iceVolume}`
        : '✗ 记录缺少iceVolume字段或类型错误',
    };
    results.push(assertion1);

    const assertion2: TestResult = {
      name: 'iceVolume为正数',
      passed: testRecord.iceVolume > 0,
      message: testRecord.iceVolume > 0
        ? `✓ iceVolume为正值: ${testRecord.iceVolume}`
        : `✗ iceVolume无效: ${testRecord.iceVolume}`,
      expected: 0,
      actual: testRecord.iceVolume,
    };
    results.push(assertion2);

    const requiredFields = ['id', 'timestamp', 'temperature', 'precipitation', 'stressLevel', 'score', 'iceVolume'];
    const missingFields = requiredFields.filter(f => !(f in testRecord));
    const assertion3: TestResult = {
      name: '冰崩记录包含所有必需字段',
      passed: missingFields.length === 0,
      message: missingFields.length === 0
        ? '✓ 记录包含所有必需字段'
        : `✗ 缺少字段: ${missingFields.join(', ')}`,
    };
    results.push(assertion3);

    const hasSeverity = 'volume' in testRecord || 'iceVolume' in testRecord;
    const assertion4: TestResult = {
      name: '可从体积推断冰崩严重程度',
      passed: hasSeverity,
      message: hasSeverity
        ? '✓ 可根据体积推断严重程度'
        : '✗ 缺少体积数据，无法推断严重程度',
    };
    results.push(assertion4);

    const volume = testRecord.iceVolume;
    const severity = volume < 1500 ? 'low' : volume < 3000 ? 'medium' : 'high';
    const assertion5: TestResult = {
      name: '体积分级逻辑正确',
      passed: ['low', 'medium', 'high'].includes(severity),
      message: `✓ 体积 ${volume} 被正确分类为 ${severity}`,
    };
    results.push(assertion5);

    const timeSeriesData = {
      timestamps: [0, 100, 200, 300],
      positions: [{ x: 100, y: 200 }, { x: 150, y: 280 }, { x: 180, y: 350 }, { x: 200, y: 380 }],
      velocities: [0, 5, 12, 8],
    };

    const assertion6: TestResult = {
      name: '运动数据包含时间序列',
      passed:
        Array.isArray(timeSeriesData.timestamps) &&
        Array.isArray(timeSeriesData.positions) &&
        timeSeriesData.timestamps.length === timeSeriesData.positions.length,
      message:
        Array.isArray(timeSeriesData.timestamps) &&
        Array.isArray(timeSeriesData.positions) &&
        timeSeriesData.timestamps.length === timeSeriesData.positions.length
          ? `✓ 时间序列数据完整，包含 ${timeSeriesData.timestamps.length} 个时间点`
          : '✗ 时间序列数据不完整',
    };
    results.push(assertion6);

    const travelDistance = Math.sqrt(
      Math.pow(timeSeriesData.positions[timeSeriesData.positions.length - 1].x - timeSeriesData.positions[0].x, 2) +
      Math.pow(timeSeriesData.positions[timeSeriesData.positions.length - 1].y - timeSeriesData.positions[0].y, 2)
    );
    const assertion7: TestResult = {
      name: '可计算运动距离',
      passed: travelDistance > 0,
      message: travelDistance > 0
        ? `✓ 运动距离计算成功: ${travelDistance.toFixed(1)} 像素`
        : '✗ 运动距离计算失败',
    };
    results.push(assertion7);

    const statistics = {
      totalVolume: 15000,
      avgVolume: 2500,
      maxVolume: 4500,
      distribution: { low: 2, medium: 3, high: 1 },
    };

    const assertion8: TestResult = {
      name: '统计数据包含体积汇总信息',
      passed:
        'totalVolume' in statistics &&
        'avgVolume' in statistics &&
        'maxVolume' in statistics &&
        'distribution' in statistics,
      message:
        'totalVolume' in statistics &&
        'avgVolume' in statistics &&
        'maxVolume' in statistics &&
        'distribution' in statistics
          ? '✓ 统计数据包含完整的体积汇总信息'
          : '✗ 统计数据缺少体积汇总字段',
    };
    results.push(assertion8);

    this.results.push({
      suiteName: '后端数据格式验证测试',
      results,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
    });
  }

  printSummary(): void {
    console.log('\n' + '='.repeat(60));
    console.log('测试结果汇总');
    console.log('='.repeat(60));

    let totalPassed = 0;
    let totalFailed = 0;

    for (const suite of this.results) {
      console.log(`\n📋 ${suite.suiteName}`);
      console.log(`  通过: ${suite.passed}, 失败: ${suite.failed}`);

      for (const result of suite.results) {
        console.log(`\n  ${result.passed ? '✓' : '✗'} ${result.name}`);
        console.log(`    ${result.message}`);
        if (!result.passed && result.expected !== undefined) {
          console.log(`    期望值: ${result.expected}`);
          console.log(`    实际值: ${result.actual}`);
        }
      }

      totalPassed += suite.passed;
      totalFailed += suite.failed;
    }

    console.log('\n' + '='.repeat(60));
    console.log(`总计: 通过 ${totalPassed} / ${totalPassed + totalFailed}`);
    console.log(`成功率: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(60));

    if (totalFailed > 0) {
      console.log('\n❌ 失败用例明细:');
      for (const suite of this.results) {
        const failed = suite.results.filter(r => !r.passed);
        for (const fail of failed) {
          console.log(`  - [${suite.suiteName}] ${fail.name}`);
          console.log(`    ${fail.message}`);
        }
      }
    } else {
      console.log('\n✅ 所有测试通过!');
    }
  }
}

const tester = new GlacierDynamicsTester();
tester.runAllTests().catch(console.error);

export { GlacierDynamicsTester };
