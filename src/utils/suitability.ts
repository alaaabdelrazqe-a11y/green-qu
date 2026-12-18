import { DEFAULT_WEIGHTS, SUITABILITY_CLASSES_STATS } from '../data/qenaGraduationData';
import {
  CampusSiteRaw,
  CriteriaWeights,
  CriterionSubScores,
  PoleCalculatorParams,
  ScoredCampusSite,
  SuitabilityTier,
  WeighteClass,
} from '../types/gis';

export function normalizeWeights(weights: CriteriaWeights): CriteriaWeights {
  const total =
    weights.solarRadiation +
    weights.slope +
    weights.aspect +
    weights.roadProximity +
    weights.shadowAnalysis +
    weights.gridProximity;

  if (total <= 0) {
    return { ...DEFAULT_WEIGHTS };
  }

  return {
    solarRadiation: (weights.solarRadiation / total) * 100,
    slope: (weights.slope / total) * 100,
    aspect: (weights.aspect / total) * 100,
    roadProximity: (weights.roadProximity / total) * 100,
    shadowAnalysis: (weights.shadowAnalysis / total) * 100,
    gridProximity: (weights.gridProximity / total) * 100,
  };
}

export function computeSubScores(site: CampusSiteRaw): CriterionSubScores {
  // Qena GHI: 2150..2360 kWh/m2/yr -> 50..100
  const solarScore = Math.max(
    25,
    Math.min(100, ((site.solarRadiation - 2050) / (2360 - 2050)) * 55 + 45)
  );

  // Slope: flat urban core (<= 2 deg) = 95-100, steeper penalized
  const slopePenalty = Math.max(0, (site.slopeDeg - 1.5) * 7.5);
  const slopeScore = Math.max(25, Math.min(100, 100 - slopePenalty));

  // Aspect score
  const aspectScore = Math.max(25, Math.min(100, site.aspectScore));

  // Road proximity: <= 20m -> 100, >= 180m -> 25
  const roadScore = Math.max(
    25,
    Math.min(100, 100 - ((site.roadDistanceM - 20) / (180 - 20)) * 75)
  );

  // Shadow-free %
  const shadowScore = Math.max(15, Math.min(100, site.shadowFreePct));

  // Grid proximity: <= 30m -> 100, >= 380m -> 20
  const gridScore = Math.max(
    20,
    Math.min(100, 100 - ((site.gridDistanceM - 30) / (380 - 30)) * 80)
  );

  return {
    solarScore: Math.round(solarScore * 10) / 10,
    slopeScore: Math.round(slopeScore * 10) / 10,
    aspectScore: Math.round(aspectScore * 10) / 10,
    roadScore: Math.round(roadScore * 10) / 10,
    shadowScore: Math.round(shadowScore * 10) / 10,
    gridScore: Math.round(gridScore * 10) / 10,
  };
}

export function getWeighteClass(score: number): WeighteClass {
  if (score >= 88) return 4;
  if (score >= 76) return 3;
  if (score >= 62) return 2;
  return 1;
}

export function getSuitabilityTier(score: number): SuitabilityTier {
  if (score >= 88) return 'عالية الملاءمة جداً';
  if (score >= 76) return 'عالية الملاءمة';
  if (score >= 62) return 'متوسطة الملاءمة';
  return 'منخفضة الملاءمة';
}

export function getWeighteColorHex(cls: WeighteClass): string {
  if (cls === 4) return '#059669';
  if (cls === 3) return '#0284c7';
  if (cls === 2) return '#d97706';
  return '#dc2626';
}

export function getTierColorHex(score: number): string {
  return getWeighteColorHex(getWeighteClass(score));
}

function computeWeightedTotal(sub: CriterionSubScores, norm: CriteriaWeights): number {
  const score =
    (sub.solarScore * norm.solarRadiation +
      sub.slopeScore * norm.slope +
      sub.aspectScore * norm.aspect +
      sub.roadScore * norm.roadProximity +
      sub.shadowScore * norm.shadowAnalysis +
      sub.gridScore * norm.gridProximity) /
    100;

  return Math.round(score * 10) / 10;
}

export function scoreAndRankSites(
  sites: CampusSiteRaw[],
  weights: CriteriaWeights,
  baselineWeights: CriteriaWeights = DEFAULT_WEIGHTS
): ScoredCampusSite[] {
  const normCurrent = normalizeWeights(weights);
  const normBaseline = normalizeWeights(baselineWeights);

  const baselineScored = sites
    .map((site) => ({
      id: site.id,
      score: computeWeightedTotal(computeSubScores(site), normBaseline),
    }))
    .sort((a, b) => b.score - a.score);

  const baselineRankRecord: Record<string, number> = {};
  baselineScored.forEach((item, index) => {
    baselineRankRecord[item.id] = index + 1;
  });

  const scored = sites.map((site) => {
    const subScores = computeSubScores(site);
    const suitabilityScore = computeWeightedTotal(subScores, normCurrent);
    const weighteClass = getWeighteClass(suitabilityScore);
    const tier = getSuitabilityTier(suitabilityScore);
    const baselineRank = baselineRankRecord[site.id] ?? 1;
    const estimatedConnectionCostUsd = Math.round(4500 + site.gridDistanceM * 185);
    const annualCo2SavingsTons = Math.round(site.annualOutputMwh * 0.64);

    return {
      ...site,
      subScores,
      suitabilityScore,
      weighteClass,
      tier,
      rank: 0,
      baselineRank,
      rankDelta: 0,
      estimatedConnectionCostUsd,
      annualCo2SavingsTons,
    };
  });

  scored.sort((a, b) => b.suitabilityScore - a.suitabilityScore);

  return scored.map((site, idx) => {
    const rank = idx + 1;
    return {
      ...site,
      rank,
      rankDelta: site.baselineRank - rank,
    };
  });
}

/**
 * Exact Equation: Energy_KWh = Solar Radiation (kWh/m²) × PanelArea (m²) × Efficiency × PR
 */
export function calculatePoleEnergyOutput(params: PoleCalculatorParams) {
  const factor = params.panelAreaSqm * params.efficiency * params.performanceRatio;
  const baselineFactor = 2 * 0.2 * 0.75; // 0.30
  const scaleRatio = params.poleCount / 2034;

  const perPoleEnergyKwh = params.avgSolarRadiation * factor;
  const totalEnergyKwh = perPoleEnergyKwh * params.poleCount;
  const totalEnergyMwh = totalEnergyKwh / 1000;
  const annualCo2SavingsTons = totalEnergyMwh * 0.64;

  const classBreakdown = SUITABILITY_CLASSES_STATS.map((cls) => {
    const adjustedPoles = Math.round(cls.poleCount * scaleRatio);
    const adjustedPerPole = cls.avgSolarRadiationKwhM2 * factor;
    const adjustedTotal = adjustedPoles * adjustedPerPole;
    const baselineTotal = cls.totalEnergyKwh;
    return {
      ...cls,
      adjustedPoles,
      adjustedPerPoleKwh: Math.round(adjustedPerPole * 100) / 100,
      adjustedTotalKwh: Math.round(adjustedTotal * 100) / 100,
      deltaPct:
        baselineTotal > 0
          ? Math.round(((adjustedTotal - baselineTotal) / baselineTotal) * 1000) / 10
          : 0,
      factorDiffRatio: factor / baselineFactor,
    };
  });

  return {
    factor: Math.round(factor * 1000) / 1000,
    perPoleEnergyKwh: Math.round(perPoleEnergyKwh * 100) / 100,
    totalEnergyKwh: Math.round(totalEnergyKwh * 100) / 100,
    totalEnergyMwh: Math.round(totalEnergyMwh * 100) / 100,
    annualCo2SavingsTons: Math.round(annualCo2SavingsTons * 10) / 10,
    classBreakdown,
  };
}

export function createSquarePolygonAround(
  lat: number,
  lng: number,
  areaSqm: number
): { lat: number; lng: number }[] {
  const sideMeters = Math.max(30, Math.sqrt(areaSqm));
  const halfLat = (sideMeters / 2) / 111320;
  const halfLng = (sideMeters / 2) / (111320 * Math.cos((lat * Math.PI) / 180));
  return [
    { lat: lat + halfLat, lng: lng - halfLng },
    { lat: lat + halfLat, lng: lng + halfLng },
    { lat: lat - halfLat, lng: lng + halfLng },
    { lat: lat - halfLat, lng: lng - halfLng },
  ];
}
