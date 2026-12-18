export type LandUseCategory =
  | 'سطح مبنى خرساني'
  | 'موقف سيارات مظلل'
  | 'سقف معدني واسع'
  | 'أرض فضاء داخل الحرم'
  | 'محور طريق وممر جامعي';

export type MapLayerMode =
  | 'suitability'
  | 'lighting'
  | 'solar'
  | 'grid';

export type GoogleMapTypeMode = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';

export type WeighteClass = 1 | 2 | 3 | 4;

export interface CriteriaWeights {
  solarRadiation: number;
  slope: number;
  aspect: number;
  roadProximity: number;
  shadowAnalysis: number;
  gridProximity: number;
}

export interface PoleCalculatorParams {
  poleCount: number;
  poleHeightM: number;
  panelAreaSqm: number;
  efficiency: number; // e.g. 0.20
  performanceRatio: number; // e.g. 0.75
  avgSolarRadiation: number; // kWh/m2/yr
}

export interface SuitabilityClassStats {
  weighteClass: WeighteClass;
  label: string;
  description: string;
  poleCount: number;
  sharePct: number;
  totalEnergyKwh: number;
  avgEnergyPerPoleKwh: number;
  avgSolarRadiationKwhM2: number;
  colorHex: string;
}

export interface LightingCorridor {
  id: string;
  code: string;
  name: string;
  weighteClass: WeighteClass;
  poleCount: number;
  avgSolarRadiation: number; // kWh/m2/year
  totalEnergyKwh: number; // Energy_KWh = SolarRad * 2 * 0.20 * 0.75
  avgEnergyPerPoleKwh: number;
  elevationM: number;
  slopeDeg: number;
  utmX: number;
  utmY: number;
  nearestTransformer: string;
  path: { lat: number; lng: number }[];
  notes: string;
}

export interface CampusSiteRaw {
  id: string;
  name: string;
  code: string;
  landUse: LandUseCategory;
  areaSqm: number;
  usableAreaSqm: number;
  solarRadiation: number; // kWh/m2/year
  slopeDeg: number; // degrees
  aspect: string;
  aspectScore: number; // 0-100
  roadDistanceM: number; // meters to internal road network
  gridDistanceM: number; // meters to nearest 11/0.4 kV transformer
  nearestTransformer: string;
  shadowFreePct: number; // 0-100%
  elevationM: number;
  utmX: number;
  utmY: number;
  capacityKw: number; // kWp
  annualOutputMwh: number; // MWh/year
  lat: number;
  lng: number;
  polygon?: { lat: number; lng: number }[];
  sourceType?: 'sw_maps' | 'gis_proposed';
  surveyMethod?: string;
  isTopChoice?: boolean;
  recommendationReason?: string;
  notes: string;
}

export interface CriterionSubScores {
  solarScore: number;
  slopeScore: number;
  aspectScore: number;
  roadScore: number;
  shadowScore: number;
  gridScore: number;
}

export type SuitabilityTier =
  | 'عالية الملاءمة جداً'
  | 'عالية الملاءمة'
  | 'متوسطة الملاءمة'
  | 'منخفضة الملاءمة';

export interface ScoredCampusSite extends CampusSiteRaw {
  subScores: CriterionSubScores;
  suitabilityScore: number;
  weighteClass: WeighteClass;
  tier: SuitabilityTier;
  rank: number;
  baselineRank: number;
  rankDelta: number;
  estimatedConnectionCostUsd: number;
  annualCo2SavingsTons: number;
}

export interface GridTransformer {
  id: string;
  name: string;
  capacityMva: number;
  voltageKv: string;
  lat: number;
  lng: number;
}

export interface GridLine {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number }[];
}

export interface ScenarioPreset {
  id: string;
  label: string;
  description: string;
  weights: CriteriaWeights;
}

export interface ClimateMonthPoint {
  month: string;
  avgTempC: number;
  maxTempC: number;
  pshHours: number;
  windMs: number;
  soilingLossPct: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface TechnicalReportData {
  siteName: string;
  siteCode: string;
  generatedAt: string;
  suitabilityScore: number;
  executiveSummary: string;
  spatialEvaluation: string;
  climateAndTopographyNotes: string;
  engineeringStrengths: string[];
  environmentalChallenges: string[];
  gridIntegrationPlan: string;
  financialAndCarbonImpact: string;
  recommendations: string[];
}
