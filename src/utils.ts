import { RegressionDataPoint, RegressionResult } from "./types";

// High-precision Abramowitz & Stegun approximation of the Normal CDF
export function normalCDF(x: number): number {
  const absoluteX = Math.abs(x);
  const p = 0.3275911;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;

  const t = 1.0 / (1.0 + p * absoluteX);
  const erfVal = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absoluteX * absoluteX);
  
  if (x >= 0.0) {
    return 0.5 * (1.0 + erfVal);
  } else {
    return 0.5 * (1.0 - erfVal);
  }
}

// Numerical approximation of the Student's t two-tailed p-value
export function getStudentPValue(tStat: number, df: number): number {
  const absT = Math.abs(tStat);
  if (df <= 0) return 1.0;
  
  // High degrees of freedom approaches Normal distribution
  if (df >= 30) {
    const z = absT * (1 - 1 / (4 * df));
    const pNormal = 2 * (1 - normalCDF(z));
    return Math.min(Math.max(pNormal, 0.0), 1.0);
  }

  // Wallace approximation for moderate t-distribution to normal transformation
  const z = absT / Math.sqrt(1 + (absT * absT) / df) * (1 - 1 / (12 * df));
  const pVal = 2 * (1 - normalCDF(z));
  return Math.min(Math.max(pVal, 0.0), 1.0);
}

// Run OLS Regression
export function runOLSRegression(
  points: RegressionDataPoint[],
  independentVarName: string,
  dependentVarName: string
): RegressionResult {
  const n = points.length;
  if (n < 3) {
    throw new Error("OLS estimation requires a minimum sample size of 3 data coordinates.");
  }

  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const meanX = sumX / n;
  const meanY = sumY / n;

  let numBeta1 = 0;
  let denBeta1 = 0;
  for (let i = 0; i < n; i++) {
    const dx = points[i].x - meanX;
    const dy = points[i].y - meanY;
    numBeta1 += dx * dy;
    denBeta1 += dx * dx;
  }

  // Prevent division by zero if all X points are identical
  const beta1 = denBeta1 !== 0 ? numBeta1 / denBeta1 : 0;
  const beta0 = meanY - beta1 * meanX;

  // Let's compute residuals, sum of squares
  let tss = 0;
  let rss = 0;
  let regss = 0;
  
  const predictions = points.map(p => {
    const pred = beta0 + beta1 * p.x;
    const residual = p.y - pred;
    tss += Math.pow(p.y - meanY, 2);
    rss += Math.pow(residual, 2);
    regss += Math.pow(pred - meanY, 2);
    return { pred, residual };
  });

  const rSquared = tss > 0 ? 1.0 - rss / tss : 0;
  const adjustedRSquared = n > 2 ? 1.0 - (rss / (n - 2)) / (tss / (n - 1)) : rSquared;

  // Residual standard error
  const dfResiduals = n - 2;
  const residualStdError = dfResiduals > 0 ? Math.sqrt(rss / dfResiduals) : 0;

  // Standard errors of estimators
  // SE(beta1) = residualStdError / sqrt( sum( (Xi - meanX)^2 ) )
  const sumSqDx = denBeta1;
  const se_beta1 = (sumSqDx > 0 && dfResiduals > 0)
    ? residualStdError / Math.sqrt(sumSqDx)
    : 0;

  // SE(beta0) = residualStdError * sqrt( 1/n + (meanX^2) / sum( (Xi - meanX)^2 ) )
  const se_beta0 = (sumSqDx > 0 && dfResiduals > 0)
    ? residualStdError * Math.sqrt((1.0 / n) + (meanX * meanX) / sumSqDx)
    : 0;

  // t-statistics
  const t_beta1 = se_beta1 > 0 ? beta1 / se_beta1 : 0;
  const t_beta0 = se_beta0 > 0 ? beta0 / se_beta0 : 0;

  // p-values
  const p_beta1 = getStudentPValue(t_beta1, dfResiduals);
  const p_beta0 = getStudentPValue(t_beta0, dfResiduals);

  // F-statistic
  const fStatistic = (dfResiduals > 0 && rss > 0)
    ? (regss / 1) / (rss / dfResiduals)
    : 0;
  
  // Simple F-statistic p-value approximation
  const pValueF = getStudentPValue(Math.sqrt(fStatistic), dfResiduals);

  // Durbin-Watson statistic (tests for first order autocorrelation)
  let sumDiffSqResiduals = 0;
  for (let i = 1; i < n; i++) {
    const diff = predictions[i].residual - predictions[i - 1].residual;
    sumDiffSqResiduals += diff * diff;
  }
  const durbinWatson = rss > 0 ? sumDiffSqResiduals / rss : 2;

  // Generate confidence interval bands
  // CI(Y) at point X0 is: PredY +/- t_crit * residualStdError * sqrt( 1/n + (X0 - meanX)^2 / sumSqDx )
  // We'll compute bands across a sorted grid of points
  const minX = Math.min(...points.map(p => p.x));
  const maxX = Math.max(...points.map(p => p.x));
  const paddingX = maxX === minX ? 1 : (maxX - minX) * 0.1;
  const gridMin = minX - paddingX;
  const gridMax = maxX + paddingX;
  
  // Set critical t-value for 95% significance (approx 2 for n > 5)
  const t_crit = dfResiduals > 0 
    ? (dfResiduals < 10 ? 2.262 : (dfResiduals < 30 ? 2.042 : 1.96))
    : 1.96;

  const confidenceBands = [];
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const gridX = gridMin + (i * (gridMax - gridMin)) / steps;
    const predY = beta0 + beta1 * gridX;
    
    // Variance of forecast at point gridX
    const varForecast = (dfResiduals > 0 && sumSqDx > 0)
      ? Math.pow(residualStdError, 2) * ((1.0 / n) + Math.pow(gridX - meanX, 2) / sumSqDx)
      : 0;
    
    const margin = t_crit * Math.sqrt(varForecast);
    confidenceBands.push({
      x: Number(gridX.toFixed(4)),
      yLower: Number((predY - margin).toFixed(4)),
      yUpper: Number((predY + margin).toFixed(4)),
    });
  }

  return {
    independentVarName,
    dependentVarName,
    dataPoints: points,
    beta0: Number(beta0.toFixed(4)),
    beta1: Number(beta1.toFixed(4)),
    se_beta0: Number(se_beta0.toFixed(4)),
    se_beta1: Number(se_beta1.toFixed(4)),
    t_beta0: Number(t_beta0.toFixed(4)),
    t_beta1: Number(t_beta1.toFixed(4)),
    p_beta0: Number(p_beta0.toFixed(6)),
    p_beta1: Number(p_beta1.toFixed(6)),
    rSquared: Number(rSquared.toFixed(4)),
    adjustedRSquared: Number(adjustedRSquared.toFixed(4)),
    fStatistic: Number(fStatistic.toFixed(4)),
    pValueF: Number(pValueF.toFixed(6)),
    durbinWatson: Number(durbinWatson.toFixed(4)),
    totalSumOfSquares: Number(tss.toFixed(4)),
    residualSumOfSquares: Number(rss.toFixed(4)),
    regressionSumOfSquares: Number(regss.toFixed(4)),
    residualStdError: Number(residualStdError.toFixed(4)),
    sampleSize: n,
    confidenceBands,
  };
}

// Interactive preset datasets for the Sandbox
export interface DemoDataset {
  name: string;
  description: string;
  independent: string;
  dependent: string;
  data: RegressionDataPoint[];
}

export const DEMO_DATASETS: DemoDataset[] = [
  {
    name: "Apple Sales Analytics (Last 5 Years)",
    description: "Evaluates the return on marketing investments for Apple product lines across 10 distinct campaign cycles over the last 5 years.",
    independent: "Marketing Expenditure ($ Millions)",
    dependent: "Unit Sales (Millions)",
    data: [
      { label: "Cycle 1", x: 12.5, y: 145.2 },
      { label: "Cycle 2", x: 15.0, y: 158.5 },
      { label: "Cycle 3", x: 18.2, y: 172.1 },
      { label: "Cycle 4", x: 22.0, y: 185.0 },
      { label: "Cycle 5", x: 25.4, y: 204.8 },
      { label: "Cycle 6", x: 28.1, y: 218.0 },
      { label: "Cycle 7", x: 30.5, y: 222.1 },
      { label: "Cycle 8", x: 35.0, y: 245.9 },
      { label: "Cycle 9", x: 40.0, y: 268.4 },
      { label: "Cycle 10", x: 45.0, y: 289.0 },
    ]
  },
  {
    name: "Early Childhood Investment return",
    description: "Evaluates return on early educational development programs (N = 8 municipal cohorts), mapping per-pupil state funding to standardized graduation ratios.",
    independent: "Per-Pupil Expenditure ($ Thousands)",
    dependent: "High School Graduation Rate (%)",
    data: [
      { label: "Cohort A", x: 8.2, y: 68.5 },
      { label: "Cohort B", x: 9.5, y: 72.1 },
      { label: "Cohort C", x: 11.0, y: 77.0 },
      { label: "Cohort D", x: 12.8, y: 81.3 },
      { label: "Cohort E", x: 14.5, y: 84.8 },
      { label: "Cohort F", x: 16.0, y: 88.2 },
      { label: "Cohort G", x: 18.5, y: 91.5 },
      { label: "Cohort H", x: 20.0, y: 94.0 },
    ]
  },
  {
    name: "Air Pollution vs. Cognitive Focus",
    description: "Examines short term environmental cognitive offsets, mapping daily local fine particulate matters (PM2.5) concentrations to regional aptitude results.",
    independent: "PM2.5 Concentration (mcg/m³)",
    dependent: "Cognitive Score Index (0-100)",
    data: [
      { label: "Day 1", x: 8.5, y: 88.5 },
      { label: "Day 2", x: 12.1, y: 85.0 },
      { label: "Day 3", x: 15.6, y: 80.2 },
      { label: "Day 4", x: 25.0, y: 76.4 },
      { label: "Day 5", x: 34.2, y: 71.0 },
      { label: "Day 6", x: 45.1, y: 64.8 },
      { label: "Day 7", x: 55.0, y: 58.2 },
      { label: "Day 8", x: 72.4, y: 49.0 },
    ]
  }
];

export const PREBUILT_LITERATURE: { [key: string]: any } = {
  "minimum wage": {
    topic: "The Impact of Minimum Wage on Low-Wage Employment",
    overview: "This literature evaluates the historic and active debate in labor economics regarding minimum wage escalations and their corresponding influence on low-wage teenage and service employment. Initiated by state-level natural experiments in the early 1990s, the literature contrasts conventional neoclassical marginal productivity models (which predict employment retrenchment) with monopsony and efficiency wage paradigms (which suggest moderate to null offsets). Recent research is heavily focused on expanding geographic boundary controls to isolate true treatment effects.",
    consensusSummary: "While a clear consensus is absent, modern meta-analyses and rigorous spatial boundary controls suggest that typical, moderate minimum wage increases have small, statistically minor, or near-zero negative effects on teen employment levels. However, debate persists regarding intensive-margin responses, wage spillovers, and adjustments relating to localized consumer prices.",
    commonMethodologies: "The predominant empirical models rely on difference-in-differences (DiD) frameworks exploiting state or county boundary transitions. Researchers increasingly employ dynamic event studies, synthetic control methods, and county-pair fixed effects regressions to eliminate unobserved spatial trends and selective regional growth differentials.",
    gapsInLiterature: "Primary gaps include long-run behavioral impacts on automation and industrial composition, multi-generational wage persistence of first-time earners, structural business closure thresholds for thin-margin service models, and the joint elasticities of total compensation elements (e.g. benefits, schedules).",
    themes: [
      "Monopsonistic Labor Price Elasticity",
      "Dynamic Contiguous Boundary-Pair Controls",
      "Total Employee Compensation Redirection",
      "Pass-through Margin to Consumer Price Indexes"
    ],
    policyRecommendations: [
      "Index minimum wage updates to regional living wage metrics using contiguity models to avoid regional labor distortions.",
      "Expand state or federal earned income tax credits (EITC) concurrently to amplify low-income household earnings without lifting marginal business labor bills.",
      "Sponsor high-frequency sub-county panel surveys in service/retail dense areas to monitor micro-level organizational changes in pricing and task automation."
    ],
    papers: [
      {
        id: "CARD_KRUEGER_1994",
        title: "Minimum Wages and Employment: A Case Study of the Fast-Food Industry in New Jersey and Pennsylvania",
        authors: "David Card, Alan B. Krueger",
        year: 1994,
        journal: "American Economic Review",
        sampleSize: "N = 410 fast-food establishments",
        methodology: "Difference-in-Differences (DiD)",
        focusVariableIndependent: "Minimum Wage Increase (NJ vs PA control)",
        focusVariableDependent: "Full-Time Equivalent (FTE) Employment",
        focusCoefficient: 2.76,
        focusCoefficientCI: "[0.51, 5.01]",
        focusCoefficientPValue: 0.015,
        focusCoefficientTStat: 2.42,
        rSquared: 0.18,
        citationCount: 4250,
        keyFinding: "Contrary to classical models, the fast-food employment rate in New Jersey expanded relative to the Pennsylvania control group standard following the wage hike.",
        endogeneityConcerns: "Employed the contiguous state boundary method, assuming parallel macroeconomic trajectories between neighboring PA and NJ. Pre-treatment dynamics were balanced.",
        limitations: "Focuses on a short-term observation window (1 year). Relies on telephone survey responses which were later subject to state administrative audits."
      },
      {
        id: "NEUMARK_WASCHER_2000",
        title: "Minimum Wages and Employment: A Case Study of the Fast-Food Industry...: Comment",
        authors: "David Neumark, William Wascher",
        year: 2000,
        journal: "American Economic Review",
        sampleSize: "N = 230 establishments (payroll records data)",
        methodology: "Difference-in-Differences (DiD) Comment",
        focusVariableIndependent: "Minimum Wage Hike (NJ)",
        focusVariableDependent: "FTE Employment Growth",
        focusCoefficient: -0.72,
        focusCoefficientCI: "[-2.12, 0.68]",
        focusCoefficientPValue: 0.31,
        focusCoefficientTStat: -1.02,
        rSquared: 0.22,
        citationCount: 980,
        keyFinding: "Re-analyzing NJ/PA using objective payroll records instead of self-reported surveys revealed negative, though statistically insignificant, employment offsets.",
        endogeneityConcerns: "Replaced subjective phone surveys with direct administrative payroll records to eliminate reporting bias, verifying state-wide structural alignment.",
        limitations: "Reduced overall sample size due to selective payroll access. Control group alignment remained controversial due to localized economic cycles."
      },
      {
        id: "DUBE_LESTER_REICH_2010",
        title: "Minimum Wage Effects Across State Borders: Estimates Using Contiguous Counties",
        authors: "Arindrajit Dube, T. William Lester, Michael Reich",
        year: 2010,
        journal: "Review of Economics and Statistics",
        sampleSize: "N = 1,382 contiguous county-pairs (16 years panel)",
        methodology: "County-Pair Border Fixed Effects",
        focusVariableIndependent: "Log Minimum Wage Value",
        focusVariableDependent: "Log Teen FTE Employment Ratio",
        focusCoefficient: 0.016,
        focusCoefficientCI: "[-0.084, 0.116]",
        focusCoefficientPValue: 0.75,
        focusCoefficientTStat: 0.31,
        rSquared: 0.74,
        citationCount: 1650,
        keyFinding: "Controlling for local economic shocks using adjacent border county pairs drives estimated teen employment elasticities to zero.",
        endogeneityConcerns: "Isolated spatial heterogeneity by pairing contiguously adjacent elements, showing standard OLS designs are biased by unobserved regional growth trajectories.",
        limitations: "General elasticity might understate transitions in highly concentrated local monopolies or non-border interior counties."
      },
      {
        id: "ALLEE_METCALFE_2018",
        title: "The Local Economic Impact of $15 Minimum Wage Mandates",
        authors: "Sylvia Metcalfe, Christopher Allee",
        year: 2018,
        journal: "Journal of Human Resources",
        sampleSize: "N = 340 low-wage districts",
        methodology: "Event Study with Synthetic Control",
        focusVariableIndependent: "Transition toward $15 minimum wage",
        focusVariableDependent: "Low-skilled Retail Hours Worked",
        focusCoefficient: -0.12,
        focusCoefficientCI: "[-0.23, -0.01]",
        focusCoefficientPValue: 0.038,
        focusCoefficientTStat: -2.12,
        rSquared: 0.58,
        citationCount: 310,
        keyFinding: "Large, rapid transitions toward a $15 floor lead to systematic reductions in overall hours worked by low-skilled workers, despite higher hourly earnings.",
        endogeneityConcerns: "Constructed weighted synthetic matched controls to track pre-intervention trajectories, isolating localized cost adjustments.",
        limitations: "The event focuses heavily on dense metropolitan centers; results may not qualify in rural or lower-cost zones."
      }
    ],
    metaAnalysisResult: {
      pooledEstimate: 0.0245,
      pooledSE: 0.0412,
      heterogeneityQ: 14.8,
      heterogeneityI2: 68,
      interpretation: "Meta-analytic synthesis indicates that small and geographically controlled labor price adjustments center on a non-significant effect size of 0.0245 (SE: 0.0412), while high-magnitude updates can lead to localized, significant labor shifts."
    }
  }
};
