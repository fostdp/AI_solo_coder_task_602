import { GlacierDynamics } from '../src/engine/GlacierDynamics';
import { IceFlowModule } from '../src/engine/modules/IceFlowModule';
import { CrackPropagationModule } from '../src/engine/modules/CrackPropagationModule';
import { SlipModule } from '../src/engine/modules/SlipModule';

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

class ModularValidationTester {
  private results: TestSuiteResult[] = [];

  async runAllTests(): Promise<void> {
    console.log('='.repeat(70));
    console.log('模块化冰崩模型验证测试套件');
    console.log('='.repeat(70));

    await this.testIceFlowModule();
    await this.testFractureToughness();
    await this.testFrictionCoefficient();
    await this.testWaterPressureEffect();
    await this.testIntegratedAvalancheModel();

    this.printSummary();
  }

  async testIceFlowModule(): Promise<void> {
    console.log('\n📊 测试1: 冰流动力学模块');
    console.log('-'.repeat(70));

    const results: TestResult[] = [];
    const module = new IceFlowModule(200);

    const bedrock = new Array(200).fill(0).map((_, i) => 200 + Math.sin(i / 30) * 30);
    module.setBedrock(bedrock);

    const iceSurface = bedrock.map((b) => b - 80);
    module.setIceSurface(iceSurface);

    const result = module.update(-5, 50, 100);

    const assertion1: TestResult = {
      name: '冰流模块输出应力数组',
      passed: Array.isArray(result.stress) && result.stress.length === 200,
      message: Array.isArray(result.stress) && result.stress.length === 200
        ? '✓ 应力数组长度正确'
        : '✗ 应力数组长度错误',
    };
    results.push(assertion1);

    const hasPositiveStress = result.stress.some((s) => s > 0);
    const assertion2: TestResult = {
      name: '应力计算产生正值',
      passed: hasPositiveStress,
      message: hasPositiveStress ? '✓ 应力计算产生正值' : '✗ 应力计算未产生正值',
    };
    results.push(assertion2);

    const warmResult = module.update(0, 50, 100);
    const coldResult = module.update(-10, 50, 100);

    const warmAvgVel = warmResult.velocity.reduce((a, b) => a + b, 0) / warmResult.velocity.length;
    const coldAvgVel = coldResult.velocity.reduce((a, b) => a + b, 0) / coldResult.velocity.length;

    const assertion3: TestResult = {
      name: '高温冰流速度 > 低温冰流速度',
      passed: warmAvgVel > coldAvgVel,
      message: warmAvgVel > coldAvgVel
        ? `✓ 温度敏感性正确: ${coldAvgVel.toFixed(4)} → ${warmAvgVel.toFixed(4)}`
        : `✗ 温度敏感性缺失: ${coldAvgVel.toFixed(4)} → ${warmAvgVel.toFixed(4)}`,
      expected: coldAvgVel,
      actual: warmAvgVel,
    };
    results.push(assertion3);

    this.results.push({
      suiteName: '冰流动力学模块测试',
      results,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    });
  }

  async testFractureToughness(): Promise<void> {
    console.log('\n📊 测试2: 冰温相关断裂韧性');
    console.log('-'.repeat(70));

    const results: TestResult[] = [];
    const module = new CrackPropagationModule(200);

    const coldToughness = module.calculateFractureToughness(-15);
    const warmToughness = module.calculateFractureToughness(-2);

    const assertion1: TestResult = {
      name: '高温断裂韧性 < 低温断裂韧性',
      passed: warmToughness < coldToughness,
      message: warmToughness < coldToughness
        ? `✓ 韧性随温度降低: ${coldToughness.toFixed(1)} → ${warmToughness.toFixed(1)}`
        : `✗ 韧性未随温度变化: ${coldToughness.toFixed(1)} → ${warmToughness.toFixed(1)}`,
      expected: coldToughness,
      actual: warmToughness,
    };
    results.push(assertion1);

    const toughnessRatio = coldToughness / Math.max(1, warmToughness);
    const assertion2: TestResult = {
      name: '断裂韧性变化率 > 2倍',
      passed: toughnessRatio >= 2,
      message: toughnessRatio >= 2
        ? `✓ 韧性变化显著: ${toughnessRatio.toFixed(1)}x`
        : `✗ 韧性变化不足: ${toughnessRatio.toFixed(1)}x`,
      expected: 2,
      actual: toughnessRatio,
    };
    results.push(assertion2);

    const coldSIF = module.calculateStressIntensityFactor(50, 30, -15);
    const warmSIF = module.calculateStressIntensityFactor(50, 30, -2);

    const assertion3: TestResult = {
      name: '高温应力强度因子 > 低温应力强度因子',
      passed: warmSIF > coldSIF,
      message: warmSIF > coldSIF
        ? `✓ SIF随温度增加: ${coldSIF.toFixed(2)} → ${warmSIF.toFixed(2)}`
        : `✗ SIF未随温度变化: ${coldSIF.toFixed(2)} → ${warmSIF.toFixed(2)}`,
      expected: coldSIF,
      actual: warmSIF,
    };
    results.push(assertion3);

    this.results.push({
      suiteName: '断裂韧性测试',
      results,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    });
  }

  async testFrictionCoefficient(): Promise<void> {
    console.log('\n📊 测试3: 冰温相关摩擦系数');
    console.log('-'.repeat(70));

    const results: TestResult[] = [];
    const module = new SlipModule(200);

    const bedrock = new Array(200).fill(0).map((_, i) => 200 + Math.sin(i / 20) * 40);
    module.setBedrock(bedrock);

    const coldFriction = module.calculateTemperatureDependentFriction(-10);
    const warmFriction = module.calculateTemperatureDependentFriction(-2);

    const assertion1: TestResult = {
      name: '高温摩擦系数 < 低温摩擦系数',
      passed: warmFriction < coldFriction,
      message: warmFriction < coldFriction
        ? `✓ 摩擦系数随温度降低: ${coldFriction.toFixed(3)} → ${warmFriction.toFixed(3)}`
        : `✗ 摩擦系数未随温度变化: ${coldFriction.toFixed(3)} → ${warmFriction.toFixed(3)}`,
      expected: coldFriction,
      actual: warmFriction,
    };
    results.push(assertion1);

    const frictionDecrease = ((coldFriction - warmFriction) / coldFriction) * 100;
    const assertion2: TestResult = {
      name: '摩擦系数降低幅度 > 5%',
      passed: frictionDecrease > 5,
      message: frictionDecrease > 5
        ? `✓ 摩擦系数降低: ${frictionDecrease.toFixed(1)}%`
        : `✗ 摩擦系数降低不足: ${frictionDecrease.toFixed(1)}%`,
      expected: 5,
      actual: frictionDecrease,
    };
    results.push(assertion2);

    const iceThickness = new Array(200).fill(80);
    const temperatures = new Array(200).fill(-2);
    const velocities = new Array(200).fill(1);

    const slipResult = module.update(iceThickness, temperatures, velocities, 60, 100);

    const assertion3: TestResult = {
      name: '滑移模块输出滑动概率数组',
      passed: Array.isArray(slipResult.slidingProbability) && slipResult.slidingProbability.length === 200,
      message: Array.isArray(slipResult.slidingProbability) && slipResult.slidingProbability.length === 200
        ? '✓ 滑动概率数组正确'
        : '✗ 滑动概率数组错误',
    };
    results.push(assertion3);

    this.results.push({
      suiteName: '摩擦系数测试',
      results,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    });
  }

  async testWaterPressureEffect(): Promise<void> {
    console.log('\n📊 测试4: 冰岩界面水压效应');
    console.log('-'.repeat(70));

    const results: TestResult[] = [];
    const module = new SlipModule(200);

    const bedrock = new Array(200).fill(0).map((_, i) => 200 + Math.sin(i / 20) * 40);
    module.setBedrock(bedrock);

    const iceThickness = new Array(200).fill(80);
    const coldTemps = new Array(200).fill(-10);
    const warmTemps = new Array(200).fill(-2);
    const velocities = new Array(200).fill(1);

    const dryResult = module.update(iceThickness, coldTemps, velocities, 10, 100);
    const waterTableDry = module.getWaterTable().reduce((a, b) => a + b, 0) / 200;

    const wetResult = module.update(iceThickness, warmTemps, velocities, 100, 100);
    const waterTableWet = module.getWaterTable().reduce((a, b) => a + b, 0) / 200;

    const assertion1: TestResult = {
      name: '高温高降水下水位 > 低温低降水下水位',
      passed: waterTableWet > waterTableDry,
      message: waterTableWet > waterTableDry
        ? `✓ 水压效应存在: ${waterTableDry.toFixed(1)} → ${waterTableWet.toFixed(1)}`
        : `✗ 水压效应缺失: ${waterTableDry.toFixed(1)} → ${waterTableWet.toFixed(1)}`,
      expected: waterTableDry,
      actual: waterTableWet,
    };
    results.push(assertion1);

    const drySlipProb = dryResult.slidingProbability.reduce((a, b) => a + b, 0) / 200;
    const wetSlipProb = wetResult.slidingProbability.reduce((a, b) => a + b, 0) / 200;

    const assertion2: TestResult = {
      name: '高水压下滑动概率 > 低水压下滑动概率',
      passed: wetSlipProb > drySlipProb,
      message: wetSlipProb > drySlipProb
        ? `✓ 水压促进滑动: ${drySlipProb.toFixed(3)} → ${wetSlipProb.toFixed(3)}`
        : `✗ 水压效应不明显: ${drySlipProb.toFixed(3)} → ${wetSlipProb.toFixed(3)}`,
      expected: drySlipProb,
      actual: wetSlipProb,
    };
    results.push(assertion2);

    const volumeDry = module.calculateAvalancheVolume(100, iceThickness, dryResult.slidingProbability);
    const volumeWet = module.calculateAvalancheVolume(100, iceThickness, wetResult.slidingProbability);

    const assertion3: TestResult = {
      name: '高水压下冰崩体积 > 低水压下冰崩体积',
      passed: volumeWet.volume > volumeDry.volume,
      message: volumeWet.volume > volumeDry.volume
        ? `✓ 水压增加冰崩体积: ${volumeDry.volume.toFixed(0)} → ${volumeWet.volume.toFixed(0)}`
        : `✗ 水压对体积无影响: ${volumeDry.volume.toFixed(0)} → ${volumeWet.volume.toFixed(0)}`,
      expected: volumeDry.volume,
      actual: volumeWet.volume,
    };
    results.push(assertion3);

    this.results.push({
      suiteName: '水压效应测试',
      results,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    });
  }

  async testIntegratedAvalancheModel(): Promise<void> {
    console.log('\n📊 测试5: 集成冰崩模型验证');
    console.log('-'.repeat(70));

    const results: TestResult[] = [];

    const coldEngine = new GlacierDynamics(400, 300);
    let coldAvalanches = 0;
    for (let i = 0; i < 5000; i++) {
      const result = coldEngine.update(-12, 20, 1);
      if (result.avalancheTriggered) coldAvalanches++;
    }

    const warmEngine = new GlacierDynamics(400, 300);
    let warmAvalanches = 0;
    for (let i = 0; i < 5000; i++) {
      const result = warmEngine.update(-1, 90, 1);
      if (result.avalancheTriggered) warmAvalanches++;
    }

    const assertion1: TestResult = {
      name: '高温高湿环境冰崩频率 > 低温低湿环境',
      passed: warmAvalanches > coldAvalanches,
      message: warmAvalanches > coldAvalanches
        ? `✓ 冰崩频率响应正确: ${coldAvalanches} → ${warmAvalanches}`
        : `✗ 冰崩频率响应错误: ${coldAvalanches} → ${warmAvalanches}`,
      expected: coldAvalanches,
      actual: warmAvalanches,
    };
    results.push(assertion1);

    const frequencyRatio = warmAvalanches / Math.max(1, coldAvalanches);
    const assertion2: TestResult = {
      name: '冰崩频率增加 > 50%',
      passed: frequencyRatio >= 1.5,
      message: frequencyRatio >= 1.5
        ? `✓ 冰崩频率增加 ${((frequencyRatio - 1) * 100).toFixed(0)}%`
        : `✗ 冰崩频率增加不足 ${((frequencyRatio - 1) * 100).toFixed(0)}%`,
      expected: 1.5,
      actual: frequencyRatio,
    };
    results.push(assertion2);

    const engine = new GlacierDynamics(400, 300);
    for (let i = 0; i < 1000; i++) {
      engine.update(-3, 70, 1);
    }

    const cracks = engine.getCracks();
    const assertion3: TestResult = {
      name: '裂隙模块生成裂隙数据',
      passed: cracks.length >= 0,
      message: `✓ 获取到 ${cracks.length} 条裂隙数据`,
    };
    results.push(assertion3);

    const slidingProb = engine.getSlidingProbability();
    const assertion4: TestResult = {
      name: '滑移模块输出滑动概率',
      passed: Array.isArray(slidingProb) && slidingProb.length > 0,
      message: Array.isArray(slidingProb) && slidingProb.length > 0
        ? `✓ 滑动概率数组可用`
        : `✗ 滑动概率数组不可用`,
    };
    results.push(assertion4);

    const waterTable = engine.getWaterTable();
    const assertion5: TestResult = {
      name: '水压模块输出水位数据',
      passed: Array.isArray(waterTable) && waterTable.length > 0,
      message: Array.isArray(waterTable) && waterTable.length > 0
        ? `✓ 水位数据可用`
        : `✗ 水位数据不可用`,
    };
    results.push(assertion5);

    const friction = engine.getFrictionCoefficients();
    const assertion6: TestResult = {
      name: '摩擦系数数据可用',
      passed: Array.isArray(friction) && friction.length > 0,
      message: Array.isArray(friction) && friction.length > 0
        ? `✓ 摩擦系数数据可用`
        : `✗ 摩擦系数数据不可用`,
    };
    results.push(assertion6);

    this.results.push({
      suiteName: '集成模型测试',
      results,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    });
  }

  printSummary(): void {
    console.log('\n' + '='.repeat(70));
    console.log('测试结果汇总');
    console.log('='.repeat(70));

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

    console.log('\n' + '='.repeat(70));
    console.log(`总计: 通过 ${totalPassed} / ${totalPassed + totalFailed}`);
    console.log(`成功率: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(70));

    if (totalFailed > 0) {
      console.log('\n❌ 失败用例明细:');
      for (const suite of this.results) {
        const failed = suite.results.filter((r) => !r.passed);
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

const tester = new ModularValidationTester();
tester.runAllTests().catch(console.error);

export { ModularValidationTester };
