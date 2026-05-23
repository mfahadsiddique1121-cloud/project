export interface AcademicPaper {
  id: string;
  title: string;
  authors: string;
  year: number;
  journal: string;
  sampleSize: string;
  methodology: string;
  focusVariableIndependent: string;
  focusVariableDependent: string;
  focusCoefficient: number;
  focusCoefficientCI: string; // e.g., "[-0.15, -0.05]"
  focusCoefficientPValue: number;
  focusCoefficientTStat: number;
  rSquared: number;
  keyFinding: string;
  endogeneityConcerns: string;
  limitations: string;
  citationCount: number;
  sourceUrl?: string;
  sourceDomain?: string;
}

export interface ResearchSynthesis {
  topic: string;
  overview: string;
  consensusSummary: string;
  commonMethodologies: string;
  gapsInLiterature: string;
  themes: string[];
  policyRecommendations: string[];
  papers: AcademicPaper[];
  isFallback?: boolean;
  isFallbackReason?: string;
  metaAnalysisResult?: {
    pooledEstimate: number;
    pooledSE: number;
    heterogeneityQ: number;
    heterogeneityI2: number;
    interpretation: string;
  };
}

export interface ResearchQuestionAnalysis {
  question: string;
  analysisType: "qualitative" | "quantitative" | "econometric";
  answer: string;
  evidence: string[];
  quantitativeFindings: string[];
  econometricNotes: string[];
  limitations: string[];
  nextSteps: string[];
  isFallback?: boolean;
  isFallbackReason?: string;
}

export interface SiteDataRow {
  sourceSite: string;
  sourceUrl: string;
  date: string;
  title: string;
  metric: string;
  value: string;
  unit: string;
  geography: string;
  category: string;
  notes: string;
}

export interface SiteDataExtraction {
  topic: string;
  dateScope: string;
  summary: string;
  columns: string[];
  rows: SiteDataRow[];
  csv: string;
  limitations: string[];
}

export interface RegressionDataPoint {
  label: string; // e.g., "Year 2022", "Paper 1", "Obs 1"
  x: number;
  y: number;
}

export interface RegressionResult {
  independentVarName: string;
  dependentVarName: string;
  dataPoints: RegressionDataPoint[];
  beta0: number; // Intercept
  beta1: number; // Slope
  se_beta0: number;
  se_beta1: number;
  t_beta0: number;
  t_beta1: number;
  p_beta0: number;
  p_beta1: number;
  rSquared: number;
  adjustedRSquared: number;
  fStatistic: number;
  pValueF: number;
  durbinWatson: number;
  totalSumOfSquares: number;
  residualSumOfSquares: number;
  regressionSumOfSquares: number;
  residualStdError: number;
  sampleSize: number;
  confidenceBands: {
    x: number;
    yLower: number;
    yUpper: number;
  }[];
}
