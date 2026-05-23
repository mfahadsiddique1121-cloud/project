import React, { useState, useEffect, FormEvent } from "react";
import * as XLSX from "xlsx";
import { 
  Search, 
  BookOpen, 
  LineChart, 
  FileText, 
  Plus, 
  Trash2, 
  Info, 
  Sparkles, 
  FileDown, 
  HelpCircle, 
  Sliders, 
  TrendingUp, 
  Scale, 
  CornerDownRight,
  Database,
  ArrowRight
} from "lucide-react";
import { 
  ResponsiveContainer, 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  ZAxis,
  CartesianGrid, 
  Tooltip, 
  Line, 
  Area, 
  ComposedChart,
  ReferenceLine
} from "recharts";
import { AcademicPaper, ResearchQuestionAnalysis, ResearchSynthesis, RegressionDataPoint, RegressionResult, SiteDataExtraction } from "./types";
import { runOLSRegression, DEMO_DATASETS, PREBUILT_LITERATURE, DemoDataset } from "./utils";

export default function App() {
  // Topic search state
  const [researchTopic, setResearchTopic] = useState("Impact of Minimum Wage on Low-Wage Employment");
  const [searchScope, setSearchScope] = useState("Google Scholar, Semantic Scholar, NBER, SSRN, journal and DOI pages");
  const [paperCount, setPaperCount] = useState<number>(5);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [analysisQuestion, setAnalysisQuestion] = useState("What do these papers imply, and which evidence is strongest?");
  const [analysisType, setAnalysisType] = useState<"qualitative" | "quantitative" | "econometric">("econometric");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [questionAnalysis, setQuestionAnalysis] = useState<ResearchQuestionAnalysis | null>(null);
  const [isGeneratingGap, setIsGeneratingGap] = useState(false);
  const [literatureGap, setLiteratureGap] = useState<ResearchQuestionAnalysis | null>(null);
  const [financeXSymbol, setFinanceXSymbol] = useState("^IXIC");
  const [financeYSymbol, setFinanceYSymbol] = useState("AAPL");
  const [financePeriod, setFinancePeriod] = useState<"6m" | "1y" | "2y">("1y");
  const [isFetchingFinance, setIsFetchingFinance] = useState(false);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [financeSummary, setFinanceSummary] = useState<string | null>(null);
  const [siteDataTopic, setSiteDataTopic] = useState("US inflation CPI latest and historical data");
  const [siteDataSites, setSiteDataSites] = useState("bls.gov");
  const [siteDataScope, setSiteDataScope] = useState<"latest" | "historical" | "latest and historical">("latest and historical");
  const [siteDataRowLimit, setSiteDataRowLimit] = useState<number>(20);
  const [isExtractingSiteData, setIsExtractingSiteData] = useState(false);
  const [siteDataError, setSiteDataError] = useState<string | null>(null);
  const [siteDataResult, setSiteDataResult] = useState<SiteDataExtraction | null>(null);
  
  // Loaded Literature state starts with prebuilt minimum wage topic
  const [synthesis, setSynthesis] = useState<ResearchSynthesis>(PREBUILT_LITERATURE["minimum wage"]);
  const [selectedPaper, setSelectedPaper] = useState<AcademicPaper | null>(PREBUILT_LITERATURE["minimum wage"].papers[0]);

  // Econometric Regression Sandbox state
  const [activeDatasetIndex, setActiveDatasetIndex] = useState(0);
  const [activeDataset, setActiveDataset] = useState<DemoDataset>(DEMO_DATASETS[0]);
  const [regressionResult, setRegressionResult] = useState<RegressionResult | null>(null);
  
  // Form coordinates input state
  const [newPointLabel, setNewPointLabel] = useState("");
  const [newPointX, setNewPointX] = useState<number | "">("");
  const [newPointY, setNewPointY] = useState<number | "">("");
  const [sandboxError, setSandboxError] = useState<string | null>(null);

  // Simulation state
  const [counterfactualX, setCounterfactualX] = useState<number>(30);

  // Active workspace tab
  // "sandbox" | "academic" | "synthesis"
  const [activeTab, setActiveTab] = useState<"sandbox" | "academic" | "synthesis">("sandbox");

  // Run initial regression calculation when active dataset changes
  useEffect(() => {
    try {
      const result = runOLSRegression(
        activeDataset.data,
        activeDataset.independent,
        activeDataset.dependent
      );
      setRegressionResult(result);
      
      // Seed counterfactual estimate default to mean of X dataset
      const meanX = activeDataset.data.reduce((s, p) => s + p.x, 0) / activeDataset.data.length;
      setCounterfactualX(Number(meanX.toFixed(1)));
      setSandboxError(null);
    } catch (err: any) {
      setSandboxError(err.message || "Failed to calculate OLS regression.");
    }
  }, [activeDataset]);

  // Sourcing & analysis of library via Gemini backend
  const handlePerformResearch = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!researchTopic.trim()) return;

    setIsSearching(true);
    setSearchError(null);
    setQuestionAnalysis(null);
    setLiteratureGap(null);
    setAnalysisError(null);

    // If pre-built trigger
    const queryLower = researchTopic.toLowerCase().trim();
    if (queryLower.includes("minimum wage")) {
      const data = PREBUILT_LITERATURE["minimum wage"];
      setSynthesis(data);
      setSelectedPaper(data.papers[0]);
      setIsSearching(false);
      return;
    }

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: researchTopic, searchScope, paperCount }),
      });

      if (!response.ok) {
        let errMsg = "Sourcing session timed out or returned error. Please verify your internet link.";
        try {
          const errData = await response.json();
          if (errData && errData.error) {
            errMsg = `${errData.error}`;
          }
        } catch (e) {
          // ignore parsing error
        }
        throw new Error(errMsg);
      }

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error);
      }

      setSynthesis(result);
      if (result.papers && result.papers.length > 0) {
        setSelectedPaper(result.papers[0]);
      }
      setActiveTab("academic"); // Direct to literature insights on complete
    } catch (err: any) {
      setSearchError(err.message || "Academic database connection failure. Showing prebuilt statistics.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleAnalyzeQuestion = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!analysisQuestion.trim()) {
      setAnalysisError("Enter a question to analyze against the loaded paper set.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: analysisQuestion,
          analysisType,
          synthesis
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.error || "Question analysis failed.");
      }

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error);
      }

      setQuestionAnalysis(result);
      setActiveTab("synthesis");
    } catch (err: any) {
      setAnalysisError(err.message || "Question analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const buildLiteratureGapDocument = (gap: ResearchQuestionAnalysis) => {
    const list = (title: string, items: string[]) => `
      <h2>${escapeHtml(title)}</h2>
      <ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    `;

    return `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Literature Gap Report - ${escapeHtml(synthesis.topic)}</title>
          <style>
            body { font-family: Georgia, "Times New Roman", serif; color: #111; line-height: 1.55; margin: 40px; }
            h1 { font-size: 24px; text-transform: uppercase; border-bottom: 2px solid #111; padding-bottom: 8px; }
            h2 { font-size: 16px; margin-top: 22px; text-transform: uppercase; }
            p, li { font-size: 12px; }
            .meta { font-family: Arial, sans-serif; font-size: 11px; color: #555; margin-bottom: 20px; }
            .paper { margin-bottom: 6px; }
          </style>
        </head>
        <body>
          <h1>Literature Gap Report</h1>
          <div class="meta">
            Topic: ${escapeHtml(synthesis.topic)}<br />
            Paper set: ${synthesis.papers.length} papers<br />
            Analysis type: ${escapeHtml(gap.analysisType)}
          </div>
          <h2>Research Question</h2>
          <p>${escapeHtml(gap.question)}</p>
          <h2>Gap Summary</h2>
          <p>${escapeHtml(gap.answer)}</p>
          ${list(`Evidence From The ${synthesis.papers.length} Included Papers`, gap.evidence)}
          ${list("Quantitative Gaps", gap.quantitativeFindings)}
          ${list("Econometric And Identification Gaps", gap.econometricNotes)}
          ${list("Limitations", gap.limitations)}
          ${list("Recommended Future Research", gap.nextSteps)}
          <h2>Included Papers</h2>
          ${synthesis.papers.map((paper, idx) => `
            <p class="paper">
              ${idx + 1}. <strong>${escapeHtml(paper.title)}</strong>
              (${escapeHtml(String(paper.year))}) - ${escapeHtml(paper.authors)}.
              ${paper.sourceUrl ? `Source: ${escapeHtml(paper.sourceUrl)}` : ""}
            </p>
          `).join("")}
        </body>
      </html>`;
  };

  const handleGenerateLiteratureGap = async () => {
    if (!synthesis.papers || synthesis.papers.length === 0) {
      setAnalysisError("Load papers before generating a literature gap.");
      return;
    }

    setIsGeneratingGap(true);
    setAnalysisError(null);

    const gapQuestion = `Make a literature gap analysis from all ${synthesis.papers.length} papers currently loaded in the synthesis. Do not assume a fixed five-paper set; use every paper provided in the context. Identify unresolved theoretical, qualitative, quantitative, data, measurement, econometric, identification, external-validity, and policy gaps. End with precise future research questions and model/data recommendations.`;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: gapQuestion,
          analysisType: "econometric",
          synthesis
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.error || "Literature gap generation failed.");
      }

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error);
      }

      setLiteratureGap(result);
      setActiveTab("synthesis");
    } catch (err: any) {
      setAnalysisError(err.message || "Literature gap generation failed.");
    } finally {
      setIsGeneratingGap(false);
    }
  };

  const handleDownloadLiteratureGapDoc = () => {
    if (!literatureGap) return;

    const html = buildLiteratureGapDocument(literatureGap);
    const blob = new Blob([html], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${synthesis.topic.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}-literature-gap.doc`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLiteratureGapPdf = () => {
    if (!literatureGap) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setAnalysisError("Popup blocked. Allow popups for this app to export the PDF.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(buildLiteratureGapDocument(literatureGap));
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleRunFinanceRegression = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!financeXSymbol.trim() || !financeYSymbol.trim()) {
      setFinanceError("Enter both ticker symbols.");
      return;
    }

    setIsFetchingFinance(true);
    setFinanceError(null);
    setFinanceSummary(null);

    try {
      const response = await fetch("/api/finance-regression", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          independentSymbol: financeXSymbol,
          dependentSymbol: financeYSymbol,
          period: financePeriod
        })
      });

      const result = await response.json();
      if (!response.ok || result.error) {
        throw new Error(result.error || "Finance regression request failed.");
      }

      setActiveDatasetIndex(-1);
      setActiveDataset({
        name: result.name,
        description: result.description,
        independent: result.independent,
        dependent: result.dependent,
        data: result.data
      });
      setFinanceSummary(`${result.observations} aligned trading days loaded (${result.dateStart} to ${result.dateEnd}).`);
      setActiveTab("sandbox");
    } catch (err: any) {
      setFinanceError(err.message || "Failed to fetch Yahoo Finance data.");
    } finally {
      setIsFetchingFinance(false);
    }
  };

  const handleExtractSiteData = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!siteDataTopic.trim() || !siteDataSites.trim()) {
      setSiteDataError("Enter a topic and at least one site.");
      return;
    }

    setIsExtractingSiteData(true);
    setSiteDataError(null);
    setSiteDataResult(null);

    try {
      const response = await fetch("/api/site-data-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: siteDataTopic,
          sites: siteDataSites,
          dateScope: siteDataScope,
          rowLimit: siteDataRowLimit
        })
      });

      const result = await response.json();
      if (!response.ok || result.error) {
        throw new Error(result.error || "Site data extraction failed.");
      }

      setSiteDataResult(result);
    } catch (err: any) {
      setSiteDataError(err.message || "Site data extraction failed.");
    } finally {
      setIsExtractingSiteData(false);
    }
  };

  const handleDownloadSiteDataExcel = () => {
    if (!siteDataResult?.rows?.length) return;

    const worksheet = XLSX.utils.json_to_sheet(siteDataResult.rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Site Data");
    const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });

    const blob = new Blob([wbout], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${siteDataTopic.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}-site-data.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // Change preset dataset
  const handleSelectDataset = (index: number) => {
    setActiveDatasetIndex(index);
    setActiveDataset(DEMO_DATASETS[index]);
  };

  // Add coordinate to sandbox
  const handleAddDataPoint = (e: FormEvent) => {
    e.preventDefault();
    if (newPointX === "" || newPointY === "") {
      setSandboxError("Please specify numeric X and Y parameters.");
      return;
    }
    const label = newPointLabel.trim() || `Obs #${activeDataset.data.length + 1}`;
    
    const updatedPoints = [
      ...activeDataset.data,
      { label, x: Number(newPointX), y: Number(newPointY) }
    ];

    setActiveDataset({
      ...activeDataset,
      data: updatedPoints
    });

    setNewPointLabel("");
    setNewPointX("");
    setNewPointY("");
    setSandboxError(null);
  };

  // Delete coordinate from sandbox
  const handleDeleteDataPoint = (indexToDelete: number) => {
    if (activeDataset.data.length <= 3) {
      setSandboxError("OLS estimation requires a minimum of 3 observations for degrees of freedom controls.");
      return;
    }

    const updatedPoints = activeDataset.data.filter((_, idx) => idx !== indexToDelete);
    setActiveDataset({
      ...activeDataset,
      data: updatedPoints
    });
    setSandboxError(null);
  };

  // Format p-value styling
  const formatPValue = (pval: number) => {
    if (pval < 0.001) return `< 0.001 ***`;
    if (pval < 0.01) return `${pval.toFixed(4)} **`;
    if (pval < 0.05) return `${pval.toFixed(4)} *`;
    return `${pval.toFixed(4)} (n.s.)`;
  };

  // Open formatted print reporting page
  const handlePrintReport = () => {
    window.print();
  };

  // Prepare chart series: combining Scatter raw data, regression line, and confidence interval bounds
  const getChartData = () => {
    if (!regressionResult) return [];
    
    // Sort raw points to avoid erratic drawing of line
    const rawPoints = [...regressionResult.dataPoints].sort((a, b) => a.x - b.x);
    const confidenceBands = regressionResult.confidenceBands;

    // Combine them along a shared coordinate grid for recharts
    return confidenceBands.map(cb => {
      // Find matches or proximity in raw points to display scatters correctly
      const pointsInRange = rawPoints.filter(rp => Math.abs(rp.x - cb.x) < 1.0);
      return {
        x: cb.x,
        yLine: regressionResult.beta0 + regressionResult.beta1 * cb.x,
        yLower: cb.yLower,
        yUpper: cb.yUpper,
        rawPoints: pointsInRange
      };
    });
  };

  const chartData = getChartData();

  // Prepare flat data points solely for scatter rendering to keep them crisp
  const getRawScatters = () => {
    return activeDataset.data.map(p => ({
      x: p.x,
      y: p.y,
      label: p.label
    }));
  };

  return (
    <div className="flex flex-col min-h-screen w-full bg-[#E4E3E0] text-[#141414] font-sans text-xs select-none antialiased">
      
      {/* Top Header/Utility rail */}
      <header className="flex flex-wrap items-center justify-between px-4 py-2 border-b border-[#141414] bg-[#F0EFED] gap-2">
        <div className="flex items-center gap-3">
          <span className="font-serif italic text-lg font-bold uppercase tracking-tighter">
            EconoResearch AI v2.5
          </span>
          <div className="h-4 w-[1px] bg-[#141414] opacity-20"></div>
          <span className="font-mono opacity-60 text-[10px]">
            SESSION_ID: 884-ACADEMIC-DATA-24
          </span>
          <span className="hidden md:inline bg-emerald-50 text-emerald-800 border border-emerald-400 px-1 text-[9px] font-mono leading-none rounded">
            SERVER CORES ACTIVE
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden lg:flex items-center gap-1.5 font-mono text-[9px] opacity-60">
            <span>REGRESSION RESIDUALS TYPE:</span>
            <span className="font-bold underline text-[#141414]">ROBUST SE_0</span>
          </div>
          <span className="bg-[#141414] text-[#E4E3E0] px-2 py-0.5 font-bold uppercase tracking-wide text-[9px]">
            {isSearching ? "Searching Literature..." : "Synthesis Complete"}
          </span>
          <span className="font-mono text-[10px] opacity-60">
            Latency ~0.64s
          </span>
        </div>
      </header>

      {/* Primary Workspace container */}
      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        
        {/* Left Sidebar Pane: Controlled literature searching & datasets Selection */}
        <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-[#141414] flex flex-col bg-[#F0EFED] p-3 gap-4">
          
          {/* Section: Literature search input */}
          <section className="flex flex-col gap-1.5">
            <h3 className="font-serif italic opacity-60 mb-1 uppercase text-[10px] tracking-widest flex items-center gap-1">
              <Search className="w-3 h-3" /> Search Academic Literature
            </h3>
            <form onSubmit={handlePerformResearch} className="flex flex-col gap-2">
              <input
                type="text"
                value={researchTopic}
                onChange={(e) => setResearchTopic(e.target.value)}
                placeholder="Topic or command: best papers on climate finance"
                className="w-full p-2 border border-[#141414] bg-white text-[#141414] font-mono text-[10px] outline-none placeholder-[#141414]/40 focus:ring-1 focus:ring-[#141414]"
              />
              <input
                type="text"
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value)}
                placeholder="Sources: Google Scholar, NBER, SSRN, site:journal.org"
                className="w-full p-2 border border-[#141414]/60 bg-white text-[#141414] font-mono text-[10px] outline-none placeholder-[#141414]/40 focus:ring-1 focus:ring-[#141414]"
              />
              <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
                <label className="font-mono text-[9px] uppercase opacity-60 tracking-wider">
                  Papers to source
                </label>
                <input
                  type="number"
                  min={3}
                  max={8}
                  value={paperCount}
                  onChange={(e) => setPaperCount(Number(e.target.value))}
                  className="w-16 p-1.5 border border-[#141414]/60 bg-white text-[#141414] font-mono text-[10px] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="w-full py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] hover:bg-transparent hover:text-[#141414] transition-all font-mono font-bold leading-none cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isSearching ? (
                  <>
                    <span className="animate-spin text-xs">⟳</span>
                    SOURCING COGNITIVE BANDS...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    SOURCE & SYNTHESIZE
                  </>
                )}
              </button>
            </form>
            {searchError && (
              <div className="mt-1.5 p-1.5 border border-amber-600 bg-amber-50 uppercase font-mono text-[9px] text-amber-900 leading-tight">
                {searchError}
              </div>
            )}
            
            {/* Quick Sourcing Prompts */}
            <div className="mt-2">
              <span className="text-[9px] font-mono opacity-50 uppercase tracking-widest">Quick Literature Presets:</span>
              <div className="flex flex-wrap gap-1 mt-1">
                <button
                  onClick={() => {
                    setResearchTopic("The Impact of Minimum Wage on Low-Wage Employment");
                    setResearchTopic("The Impact of Minimum Wage on Low-Wage Employment");
                    // Trigger immediate prebuilt simulation
                    const data = PREBUILT_LITERATURE["minimum wage"];
                    setSynthesis(data);
                    setSelectedPaper(data.papers[0]);
                  }}
                  className="px-1.5 py-0.5 border border-[#141414]/30 text-[9px] hover:border-[#141414] hover:bg-white font-mono cursor-pointer"
                >
                  "Minimum Wage"
                </button>
                <button
                  onClick={() => {
                    setResearchTopic("Global Trade Tariffs and Semiconductor Pricing");
                    setSearchScope("Google Scholar, NBER, SSRN, and journal publisher pages");
                  }}
                  className="px-1.5 py-0.5 border border-[#141414]/30 text-[9px] hover:border-[#141414] hover:bg-white font-mono cursor-pointer"
                >
                  "Silicon Tariffs"
                </button>
                <button
                  onClick={() => {
                    setResearchTopic("Ecosystem and Lock-In Effects of Mobile Platforms");
                    setSearchScope("Google Scholar, Semantic Scholar, ACM, SSRN, and journal publisher pages");
                  }}
                  className="px-1.5 py-0.5 border border-[#141414]/30 text-[9px] hover:border-[#141414] hover:bg-white font-mono cursor-pointer"
                >
                  "Apple Ecosystem"
                </button>
              </div>
            </div>
          </section>

          {/* Section: Finance regression data sourcing */}
          <section className="flex flex-col gap-1.5 border-t border-[#141414] pt-3">
            <h3 className="font-serif italic opacity-60 mb-1 uppercase text-[10px] tracking-widest flex items-center gap-1">
              <LineChart className="w-3 h-3" /> Yahoo Finance Regression
            </h3>
            <form onSubmit={handleRunFinanceRegression} className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-mono text-[8px] uppercase opacity-50 tracking-wider block mb-1">
                    X Independent
                  </label>
                  <input
                    type="text"
                    value={financeXSymbol}
                    onChange={(e) => setFinanceXSymbol(e.target.value.toUpperCase())}
                    className="w-full p-2 border border-[#141414] bg-white text-[#141414] font-mono text-[10px] outline-none focus:ring-1 focus:ring-[#141414]"
                  />
                </div>
                <div>
                  <label className="font-mono text-[8px] uppercase opacity-50 tracking-wider block mb-1">
                    Y Dependent
                  </label>
                  <input
                    type="text"
                    value={financeYSymbol}
                    onChange={(e) => setFinanceYSymbol(e.target.value.toUpperCase())}
                    className="w-full p-2 border border-[#141414] bg-white text-[#141414] font-mono text-[10px] outline-none focus:ring-1 focus:ring-[#141414]"
                  />
                </div>
              </div>
              <div className="flex border border-[#141414] bg-[#F0EFED] p-0.5">
                {(["6m", "1y", "2y"] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setFinancePeriod(period)}
                    className={`flex-1 py-1 font-mono text-[9px] uppercase font-bold ${
                      financePeriod === period
                        ? "bg-[#141414] text-[#E4E3E0]"
                        : "text-[#141414] hover:bg-white"
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={isFetchingFinance}
                className="w-full py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] hover:bg-transparent hover:text-[#141414] transition-all font-mono font-bold leading-none cursor-pointer flex items-center justify-center gap-1.5"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                {isFetchingFinance ? "FETCHING PRICES..." : "RUN PRICE REGRESSION"}
              </button>
            </form>
            {financeSummary && (
              <div className="mt-1.5 p-1.5 border border-emerald-600 bg-emerald-50 uppercase font-mono text-[9px] text-emerald-900 leading-tight">
                {financeSummary}
              </div>
            )}
            {financeError && (
              <div className="mt-1.5 p-1.5 border border-amber-600 bg-amber-50 uppercase font-mono text-[9px] text-amber-900 leading-tight">
                {financeError}
              </div>
            )}
          </section>

          {/* Section: site-specific data extraction */}
          <section className="flex flex-col gap-1.5 border-t border-[#141414] pt-3">
            <h3 className="font-serif italic opacity-60 mb-1 uppercase text-[10px] tracking-widest flex items-center gap-1">
              <Database className="w-3 h-3" /> Site Data to Excel
            </h3>
            <form onSubmit={handleExtractSiteData} className="flex flex-col gap-2">
              <input
                type="text"
                value={siteDataTopic}
                onChange={(e) => setSiteDataTopic(e.target.value)}
                placeholder="Topic/data to extract"
                className="w-full p-2 border border-[#141414] bg-white text-[#141414] font-mono text-[10px] outline-none placeholder-[#141414]/40 focus:ring-1 focus:ring-[#141414]"
              />
              <textarea
                value={siteDataSites}
                onChange={(e) => setSiteDataSites(e.target.value)}
                rows={2}
                placeholder="Sites/domains, one per line or comma-separated"
                className="w-full p-2 border border-[#141414]/60 bg-white text-[#141414] font-mono text-[10px] outline-none placeholder-[#141414]/40 focus:ring-1 focus:ring-[#141414] resize-y"
              />
              <div className="flex border border-[#141414] bg-[#F0EFED] p-0.5">
                {(["latest", "historical", "latest and historical"] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setSiteDataScope(scope)}
                    className={`flex-1 py-1 font-mono text-[8px] uppercase font-bold ${
                      siteDataScope === scope
                        ? "bg-[#141414] text-[#E4E3E0]"
                        : "text-[#141414] hover:bg-white"
                    }`}
                  >
                    {scope === "latest and historical" ? "both" : scope}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
                <label className="font-mono text-[9px] uppercase opacity-60 tracking-wider">
                  Max rows
                </label>
                <input
                  type="number"
                  min={3}
                  max={50}
                  value={siteDataRowLimit}
                  onChange={(e) => setSiteDataRowLimit(Number(e.target.value))}
                  className="w-16 p-1.5 border border-[#141414]/60 bg-white text-[#141414] font-mono text-[10px] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isExtractingSiteData}
                className="w-full py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] hover:bg-transparent hover:text-[#141414] transition-all font-mono font-bold leading-none cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" />
                {isExtractingSiteData ? "EXTRACTING DATA..." : "EXTRACT SITE DATA"}
              </button>
            </form>
            {siteDataError && (
              <div className="mt-1.5 p-1.5 border border-amber-600 bg-amber-50 uppercase font-mono text-[9px] text-amber-900 leading-tight">
                {siteDataError}
              </div>
            )}
            {siteDataResult && (
              <div className="mt-1.5 p-2 border border-emerald-700 bg-emerald-50 text-emerald-950 space-y-2">
                <div className="font-mono text-[9px] uppercase leading-tight">
                  {siteDataResult.rows.length} rows extracted. {siteDataResult.summary}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSiteDataExcel}
                  className="w-full py-1.5 bg-white border border-emerald-800 hover:bg-emerald-900 hover:text-white transition-all font-mono font-bold uppercase text-[9px] cursor-pointer flex items-center justify-center gap-1"
                >
                  <FileDown className="w-3 h-3" />
                  Download Excel
                </button>
                <div className="max-h-28 overflow-y-auto space-y-1 custom-scrollbar">
                  {siteDataResult.rows.slice(0, 4).map((row, idx) => (
                    <div key={`${row.sourceUrl}-${idx}`} className="bg-white/70 border border-emerald-200 p-1.5 font-mono text-[8.5px] leading-tight">
                      <div className="font-bold">{row.metric || row.title}</div>
                      <div>{row.value} {row.unit} {row.date ? `(${row.date})` : ""}</div>
                      <div className="opacity-60 truncate">{row.sourceSite}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Section: Selected Academic Library */}
          <section className="flex flex-col flex-1 min-h-0 border-t border-[#141414] pt-3">
            <h3 className="font-serif italic opacity-60 mb-2 uppercase text-[10px] tracking-widest flex items-center gap-1">
              <BookOpen className="w-3 h-3" /> Literature Index (N={synthesis.papers.length})
            </h3>
            
            <div className="overflow-y-auto space-y-2 max-h-48 lg:max-h-none flex-1 pr-1 custom-scrollbar">
              {synthesis.papers.map((paper) => {
                const isSelected = selectedPaper?.id === paper.id;
                return (
                  <div
                    key={paper.id}
                    onClick={() => setSelectedPaper(paper)}
                    className={`p-2 border cursor-pointer transition-all ${
                      isSelected 
                        ? "border-[#141414] bg-white text-[#141414] shadow-[2px_2px_0px_#141414]" 
                        : "border-[#141414]/30 bg-transparent opacity-70 hover:opacity-100 hover:border-[#141414]"
                    }`}
                  >
                    <div className="font-bold leading-tight line-clamp-2 uppercase font-mono text-[9px]">
                      {paper.title}
                    </div>
                    <div className="flex justify-between items-center mt-1 text-[9px] font-mono text-gray-600">
                      <span>{paper.authors.split(',')[0]} et al. ({paper.year})</span>
                      <span className="bg-[#141414]/10 text-[#141414] px-1 text-[8px] uppercase">
                        {paper.journal.substring(0, 15)}...
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* System status metadata indicators */}
          <section className="mt-auto border-t border-[#141414] pt-3 bg-stone-100 p-2 border">
            <div className="font-mono text-[9px] opacity-40 uppercase tracking-widest mb-1.5">Statistical Boundaries</div>
            <div className="space-y-1 font-mono text-[9px]">
              <div className="flex justify-between">
                <span className="opacity-60">Confidence Limit</span>
                <span className="font-bold">95.00%</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-60">Estimator Mode</span>
                <span className="font-bold">OLS FE-Standard</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-60">Covariance Type</span>
                <span className="font-bold">Heteroscedastic-Robust</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-60">Software Matrix</span>
                <span className="font-bold">EconoResearch Engine 2.5</span>
              </div>
            </div>
          </section>
        </aside>

        {/* Central Dashboard & Workspace */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#E4E3E0]">
          
          {/* Topic header banner */}
          <div className="p-4 border-b border-[#141414] bg-white">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div>
                <span className="text-[10px] font-mono text-[#141414]/60 uppercase tracking-widest flex items-center gap-1">
                  Active Synthesis Context / Query
                </span>
                <h1 className="text-xl md:text-2xl font-serif italic uppercase tracking-tight leading-tight mt-0.5 text-stone-900 border-b border-[#141414]/10 pb-1">
                  {synthesis.topic}
                </h1>
                <p className="opacity-70 text-[11px] leading-relaxed mt-1 font-sans">
                  {synthesis.overview.substring(0, 320)}...
                </p>
                {synthesis.isFallback && (
                  <div className="mt-2 p-2 border border-amber-500 bg-amber-50 font-mono text-[9px] text-amber-900 uppercase tracking-tight leading-tight flex items-start gap-1">
                    <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Dynamic Scholars Engine Fallback Active:</span>
                      <span>{synthesis.isFallbackReason || "Loaded high-fidelity scholarly database dynamic synthesis."} Configure your GEMINI_API_KEY in Settings to enable real-time academic search grounding.</span>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                <button 
                  onClick={handlePrintReport}
                  className="px-3 py-1.5 bg-white border border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] transition-all font-mono font-bold uppercase tracking-wider text-[10px] shadow-[1px_1px_0px_#141414] cursor-pointer flex items-center gap-1"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Print Report
                </button>
              </div>
            </div>
            
            {/* Horizontal Workspace Tab selection */}
            <div className="flex border border-[#141414] bg-[#F0EFED] mt-4 p-0.5 max-w-lg">
              <button
                onClick={() => setActiveTab("sandbox")}
                className={`flex-1 py-1.5 font-mono font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer text-center ${
                  activeTab === "sandbox"
                    ? "bg-[#141414] text-[#E4E3E0]"
                    : "text-[#141414] hover:bg-white/50"
                }`}
              >
                [1] Interactive Regression Sandbox
              </button>
              <button
                onClick={() => setActiveTab("academic")}
                className={`flex-1 py-1.5 font-mono font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer text-center ${
                  activeTab === "academic"
                    ? "bg-[#141414] text-[#E4E3E0]"
                    : "text-[#141414] hover:bg-white/50"
                }`}
              >
                [2] Sourced Paper Microdata
              </button>
              <button
                onClick={() => setActiveTab("synthesis")}
                className={`flex-1 py-1.5 font-mono font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer text-center ${
                  activeTab === "synthesis"
                    ? "bg-[#141414] text-[#E4E3E0]"
                    : "text-[#141414] hover:bg-white/50"
                }`}
              >
                [3] Qualitative Literature Synthesis
              </button>
            </div>
          </div>

          {/* ACTIVE REGRESSION SANDBOX TAB PANEL */}
          {activeTab === "sandbox" && (
            <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-0 overflow-y-auto">
              
              {/* OLS Parameter Estimates Table & Raw Coordinate Controls */}
              <section className="xl:col-span-6 border-b xl:border-b-0 xl:border-r border-[#141414] flex flex-col min-h-[400px]">
                
                {/* Dataset Preset Selection Banner */}
                <div className="p-2.5 bg-[#F0EFED] border-b border-[#141414] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <span className="block font-mono text-[9px] opacity-40 uppercase tracking-widest">PRESET DATASET ANALYSIS</span>
                    <span className="font-serif italic font-bold uppercase tracking-tight text-stone-800">
                      {activeDataset.name}
                    </span>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {DEMO_DATASETS.map((ds, idx) => (
                      <button
                        key={ds.name}
                        onClick={() => handleSelectDataset(idx)}
                        className={`px-2 py-1 text-[9px] font-mono border cursor-pointer border-[#141414] transition-all ${
                          activeDatasetIndex === idx
                            ? "bg-[#141414] text-[#E4E3E0]"
                            : "bg-white text-[#141414] hover:bg-[#F0EFED]"
                        }`}
                      >
                        SET {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 border-b border-[#141414]/25 bg-amber-50/50 flex gap-2 items-start">
                  <Sliders className="w-4 h-4 text-amber-900 shrink-0 mt-0.5" />
                  <p className="text-[10.5px] italic text-stone-700 leading-normal font-serif">
                    {activeDataset.description} Modify the input coordinates table below. The OLS parameters, residual errors, confidence bounds, and scatter plots immediately recompute dynamically!
                  </p>
                </div>

                {/* Left Side Splits: Coordinate editor vs Regression Output list */}
                <div className="flex-1 flex flex-col md:flex-row min-h-0">
                  
                  {/* Raw Data Input grid */}
                  <div className="w-full md:w-1/2 border-b md:border-b-0 md:border-r border-[#141414]/30 flex flex-col max-h-[300px] md:max-h-none overflow-hidden">
                    <div className="p-2 bg-stone-200 border-b border-[#141414] flex justify-between items-center shrink-0">
                      <span className="font-mono font-bold text-[9px] uppercase tracking-wider text-stone-700">
                        Obs Database (N={activeDataset.data.length})
                      </span>
                    </div>
                    
                    {/* Add records form inline */}
                    <form onSubmit={handleAddDataPoint} className="p-2.5 border-b border-[#141414]/20 bg-stone-50 flex flex-col gap-1.5 shrink-0">
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="flex flex-col gap-0.5">
                          <label className="text-[8px] font-mono uppercase opacity-60">Label</label>
                          <input
                            type="text"
                            placeholder="Q1 Sales"
                            value={newPointLabel}
                            onChange={(e) => setNewPointLabel(e.target.value)}
                            className="bg-white border border-[#141414]/40 p-1 text-[10px] font-mono outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <label className="text-[8px] font-mono uppercase opacity-60">Independent (X)</label>
                          <input
                            type="number"
                            step="any"
                            placeholder="X point"
                            value={newPointX}
                            onChange={(e) => setNewPointX(e.target.value === "" ? "" : Number(e.target.value))}
                            className="bg-white border border-[#141414]/40 p-1 text-[10px] font-mono outline-none"
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <label className="text-[8px] font-mono uppercase opacity-60">Dependent (Y)</label>
                          <input
                            type="number"
                            step="any"
                            placeholder="Y point"
                            value={newPointY}
                            onChange={(e) => setNewPointY(e.target.value === "" ? "" : Number(e.target.value))}
                            className="bg-white border border-[#141414]/40 p-1 text-[10px] font-mono outline-none"
                            required
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="py-1 bg-[#141414] text-white text-[9px] font-mono uppercase hover:bg-stone-800 transition-all cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Insert Record to Matrix
                      </button>
                    </form>

                    {/* Coordinates roster */}
                    <div className="flex-1 overflow-y-auto font-mono text-[10px] custom-scrollbar">
                      <table className="w-full text-left">
                        <thead className="bg-stone-100 hover:bg-stone-50 text-[9px] border-b border-[#141414]/20 sticky top-0">
                          <tr>
                            <th className="p-1.5">Observation Row</th>
                            <th className="p-1.5 text-right flex-col">X Val</th>
                            <th className="p-1.5 text-right">Y Val</th>
                            <th className="p-1.5 text-center">Rem</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeDataset.data.map((point, index) => (
                            <tr key={`${point.label}-${point.x}-${index}`} className="border-b border-stone-200 hover:bg-stone-100/80 transition-colors">
                              <td className="p-1.5 font-bold">{point.label}</td>
                              <td className="p-1.5 text-right font-bold text-indigo-700">{point.x}</td>
                              <td className="p-1.5 text-right font-bold text-amber-700">{point.y}</td>
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDataPoint(index)}
                                  className="text-stone-500 hover:text-red-700 cursor-pointer p-0.5"
                                  title="Delete coordinate"
                                >
                                  <Trash2 className="w-3 h-3 mx-auto" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Econometric Matrix display */}
                  <div className="w-full md:w-1/2 flex flex-col max-h-none overflow-hidden bg-white">
                    <div className="p-2 bg-stone-200 border-b border-[#141414] flex justify-between items-center shrink-0">
                      <span className="font-mono font-bold text-[9px] uppercase tracking-wider text-stone-700">
                        Ordinary Least Squares estimates
                      </span>
                    </div>

                    {regressionResult ? (
                      <div className="flex-1 flex flex-col justify-between overflow-y-auto">
                        <div>
                          {/* Top-line Stats summary */}
                          <div className="grid grid-cols-2 border-b border-stone-200 font-mono text-[9.5px]">
                            <div className="p-2 border-r border-[#141414]/10 bg-stone-50/50">
                              <span className="block text-[8px] opacity-50 uppercase">R-SQUARED Goodness of Fit</span>
                              <span className="text-sm font-bold text-stone-900">{regressionResult.rSquared}</span>
                            </div>
                            <div className="p-2 bg-stone-50/50">
                              <span className="block text-[8px] opacity-50 uppercase">ADJUSTED R-SQUARED</span>
                              <span className="text-sm font-bold text-stone-950">{regressionResult.adjustedRSquared}</span>
                            </div>
                            <div className="p-2 border-r border-t border-[#141414]/10">
                              <span className="block text-[8px] opacity-50 uppercase">RESIDUAL STD. ERROR</span>
                              <span className="font-bold">{regressionResult.residualStdError} (df={regressionResult.sampleSize - 2})</span>
                            </div>
                            <div className="p-2 border-t border-[#141414]/10">
                              <span className="block text-[8px] opacity-50 uppercase">DURBIN-WATSON STAT</span>
                              <span className="font-bold">{regressionResult.durbinWatson}</span>
                            </div>
                          </div>

                          <div className="p-2.5 border-b border-stone-200 bg-white font-mono text-[9.5px]">
                            <span className="block text-[8px] opacity-50 uppercase tracking-widest mb-1">
                              Fitted Regression Equation
                            </span>
                            <div className="bg-stone-100 border border-stone-200 p-2 rounded leading-tight break-words">
                              <span className="font-bold text-amber-900">{regressionResult.dependentVarName}</span>
                              <span> = </span>
                              <span className="font-bold">{regressionResult.beta0}</span>
                              <span> + </span>
                              <span className="font-bold">{regressionResult.beta1}</span>
                              <span> * </span>
                              <span className="font-bold text-indigo-800">{regressionResult.independentVarName}</span>
                            </div>
                            <div className="flex justify-between mt-1 text-[8.5px] uppercase text-stone-500">
                              <span>Beta: <span className="font-bold text-[#141414]">{regressionResult.beta1}</span></span>
                              <span>R2: <span className="font-bold text-[#141414]">{regressionResult.rSquared}</span></span>
                            </div>
                          </div>

                          {/* Traditional Econometric OLS Table representation */}
                          <div className="p-2 border-b border-stone-200 shrink-0">
                            <span className="block text-[9px] font-mono uppercase tracking-widest text-[#141414]/50 mb-1">
                              COEFFICIENTS MATRIX (95% CI CRITERIA)
                            </span>
                            
                            <div className="border border-[#141414]/20 overflow-hidden rounded">
                              <table className="w-full text-left font-mono text-[9px]">
                                <thead className="bg-stone-50 border-b border-[#141414]/20 text-[8px] uppercase">
                                  <tr>
                                    <th className="p-1 border-r border-[#141414]/10">Regressor</th>
                                    <th className="p-1 border-r border-[#141414]/10 text-right">β Coeff</th>
                                    <th className="p-1 border-r border-[#141414]/10 text-right">Std.Err.</th>
                                    <th className="p-1 border-r border-[#141414]/10 text-right">t-Stat</th>
                                    <th className="p-1 text-right">P &gt; |t|</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {/* Slope (beta1) */}
                                  <tr className="border-b border-[#141414]/10 h-8">
                                    <td className="p-1 border-r border-[#141414]/10 font-bold max-w-[65px] truncate" title={regressionResult.independentVarName}>
                                      Beta_1 (X)
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right font-bold text-amber-800">
                                      {regressionResult.beta1}
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right text-stone-500">
                                      {regressionResult.se_beta1}
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right font-bold text-stone-700">
                                      {regressionResult.t_beta1}
                                    </td>
                                    <td className="p-1 text-right text-blue-700 font-bold">
                                      {formatPValue(regressionResult.p_beta1)}
                                    </td>
                                  </tr>
                                  {/* Intercept (beta0) */}
                                  <tr className="h-8">
                                    <td className="p-1 border-r border-[#141414]/10 font-mono italic text-stone-500">
                                      Intercept (_cons)
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right font-bold text-[#141414]">
                                      {regressionResult.beta0}
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right text-stone-500">
                                      {regressionResult.se_beta0}
                                    </td>
                                    <td className="p-1 border-r border-[#141414]/10 text-right text-stone-600">
                                      {regressionResult.t_beta0}
                                    </td>
                                    <td className="p-1 text-right text-blue-600">
                                      {formatPValue(regressionResult.p_beta0)}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Extra econometric details */}
                          <div className="p-2.5 font-mono text-[9px] text-[#141414]/60 space-y-1">
                            <div className="flex justify-between">
                              <span>F-STATISTIC (1, {regressionResult.sampleSize - 2}):</span>
                              <span className="font-bold text-[#141414]">{regressionResult.fStatistic} (p={regressionResult.pValueF})</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Sum of Squares Residual (RSS):</span>
                              <span>{regressionResult.residualSumOfSquares}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Sum of Squares Explained (ESS):</span>
                              <span>{regressionResult.regressionSumOfSquares}</span>
                            </div>
                          </div>
                        </div>

                        {sandboxError && (
                          <div className="m-2 p-2 border border-red-500 bg-red-50 font-mono text-[9.5px] text-red-900 rounded uppercase">
                            {sandboxError}
                          </div>
                        )}

                        <div className="p-2 border-t border-stone-200 bg-stone-50/50">
                          <span className="block font-mono text-[8px] opacity-40 uppercase">Economic Interpretation of Beta_1</span>
                          <p className="text-[10px] leading-tight text-gray-700 italic mt-0.5">
                            For every additional 1-unit increase in <span className="font-mono font-bold text-[#141414]">{regressionResult.independentVarName}</span>, the model projects <span className="font-mono font-bold text-amber-800">{regressionResult.beta1}</span> change in <span className="font-mono font-bold text-[#141414]">{regressionResult.dependentVarName}</span>, holding all else constant. This is statistically {Math.abs(regressionResult.p_beta1) < 0.05 ? "SIGNIFICANT" : "NOT SIGNIFICANT"} at the 5% margin criterion.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 text-center font-mono text-gray-500">
                        Select a dataset to begin calculation.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Graphical Recharts Plot and Stakeholder forecast simulator */}
              <section className="xl:col-span-6 bg-white flex flex-col min-h-[400px]">
                <div className="p-2 bg-stone-100 border-b border-[#141414] flex justify-between items-center text-[10px] uppercase font-mono">
                  <span className="font-bold text-[#141414]">OLS Fitted Regression Line & Shaded 95% Confidence Band</span>
                  <span className="bg-[#141414] text-[#E4E3E0] px-1.5 text-[8.5px]">Plot Arena</span>
                </div>

                <div className="flex-1 p-3 min-h-[280px]">
                  {regressionResult ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={chartData}
                        margin={{ top: 15, right: 15, bottom: 20, left: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                        
                        {/* Define limits manually with padding to avoid weird layout limits */}
                        <XAxis 
                          type="number" 
                          dataKey="x" 
                          domain={['auto', 'auto']}
                          label={{ 
                            value: activeDataset.independent, 
                            position: 'insideBottom', 
                            offset: -12, 
                            fontFamily: 'monospace', 
                            fontSize: 9,
                            fill: '#141414'
                          }} 
                          stroke="#141414"
                          tick={{ fontFamily: 'monospace', fontSize: 9 }}
                        />
                        
                        <YAxis 
                          type="number" 
                          domain={['auto', 'auto']}
                          label={{ 
                            value: activeDataset.dependent, 
                            angle: -90, 
                            position: 'insideLeft', 
                            offset: 2, 
                            fontFamily: 'monospace', 
                            fontSize: 9,
                            fill: '#141414'
                          }} 
                          stroke="#141414"
                          tick={{ fontFamily: 'monospace', fontSize: 9 }}
                        />
                        
                        <Tooltip 
                          contentStyle={{ 
                            fontFamily: 'monospace', 
                            fontSize: '10px', 
                            backgroundColor: '#E4E3E0', 
                            border: '1px solid #141414' 
                          }}
                          labelFormatter={(value) => `Regressor X: ${value}`}
                        />
                        
                        {/* Area for 95% Confidence Interval Level Standard deviation */}
                        <Area 
                          name="95% Confidence Interval"
                          type="monotone"
                          dataKey="yUpper"
                          stroke="none"
                          fill="#8884d8" 
                          fillOpacity={0.15} 
                          legendType="none"
                          baseLine={chartData.map((item) => ({ x: item.x, y: item.yLower }))}
                        />

                        {/* Fitted Regression line */}
                        <Line 
                          name="OLS Best Fit Trendline"
                          type="monotone" 
                          dataKey="yLine" 
                          stroke="#141414" 
                          strokeWidth={2.5} 
                          dot={false} 
                        />

                        {/* Interactive dynamic scatter plot representation */}
                        <Scatter 
                          name="Direct Observations"
                          data={getRawScatters()} 
                          fill="#d97706" 
                          line={false}
                          shape="circle"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center font-mono italic text-stone-400">
                      Loading econometric charts...
                    </div>
                  )}
                </div>

                {/* Bottom section: Dynamic Forecast Simulator */}
                <div className="border-t border-[#141414] bg-[#F0EFED] p-3.5">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-800" />
                    <span className="font-serif italic font-bold uppercase text-[10.5px] tracking-wide text-stone-800">
                      Predictive Forecast / Policy Simulator for Stakeholders
                    </span>
                  </div>
                  
                  {regressionResult ? (
                    <div className="p-2 bg-white border border-[#141414]/20 flex flex-col sm:flex-row gap-4 items-center justify-between">
                      <div className="w-full sm:w-1/2 flex flex-col gap-1.5">
                        <label className="text-[9px] font-mono uppercase text-[#141414]/70 flex justify-between">
                          <span>Set Test Value ({regressionResult.independentVarName})</span>
                          <span className="font-bold text-[#141414]">{counterfactualX}</span>
                        </label>
                        <input
                          type="range"
                          min={Math.floor(Math.min(...activeDataset.data.map(p => p.x)) * 0.7)}
                          max={Math.ceil(Math.max(...activeDataset.data.map(p => p.x)) * 1.3)}
                          step="0.5"
                          value={counterfactualX}
                          onChange={(e) => setCounterfactualX(Number(e.target.value))}
                          className="w-full h-1 bg-stone-300 rounded-lg appearance-none cursor-pointer accent-[#141414]"
                        />
                        <span className="text-[8.5px] font-mono text-stone-500">
                          Range standard error adjusts based on proximity to mean X metric.
                        </span>
                      </div>

                      <div className="w-full sm:w-1/2 flex flex-col items-center justify-center border-t sm:border-t-0 sm:border-l border-stone-200 pt-2 sm:pt-0 sm:pl-4">
                        <div className="text-[9px] font-mono uppercase text-gray-500">PROJECTED OUTCOME (Y*)</div>
                        <div className="text-xl font-serif italic text-amber-800 font-bold leading-tight">
                          {(regressionResult.beta0 + regressionResult.beta1 * counterfactualX).toFixed(3)}
                        </div>
                        <div className="text-[8.5px] font-mono text-gray-600 mt-0.5 text-center leading-none">
                          Expected {regressionResult.dependentVarName}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="font-mono text-[10px] text-zinc-500 italic">Regression results absent.</div>
                  )}
                </div>
              </section>

            </div>
          )}

          {/* ACTIVE SOURCED MICROMODULE TAB PANEL */}
          {activeTab === "academic" && (
            <div className="flex-1 p-4 overflow-y-auto">
              <div className="max-w-4xl mx-auto space-y-4">
                
                {/* Meta-Analysis Forest Plot Preview (Dynamic Summary) */}
                {synthesis.metaAnalysisResult && (
                  <div className="p-3.5 border border-[#141414] bg-[#F0EFED] rounded">
                    <span className="font-mono text-[9px] uppercase tracking-widest text-[#141414]/50 flex items-center gap-1">
                      <Scale className="w-3.5 h-3.5" /> Pool Weighted Statistical Meta-Analysis
                    </span>
                    <h2 className="text-sm font-serif italic uppercase font-bold text-stone-800 mt-1">
                      Overall Empirical Standard & Fixed Effects Aggregate Estimate
                    </h2>
                    
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-8 bg-white border border-[#141414]/10 p-3 rounded">
                        <div className="flex items-center justify-between border-b border-stone-200 pb-1.5 font-mono text-[9px] uppercase font-bold text-stone-500">
                          <span>Paper Model ID</span>
                          <span>Treatment Elasticity (β) & 95% Confidence Ranges</span>
                        </div>
                        
                        <div className="space-y-2 mt-2 font-mono text-[10px]">
                          {synthesis.papers.map((p) => {
                            // Focus point between -1.5x and 1.5x offset for visual plotting
                            const val = p.focusCoefficient;
                            const leftPct = Math.min(Math.max(((val + 1.5) / 3.0) * 100, 5), 95);
                            return (
                              <div key={p.id} className="flex justify-between items-center h-5">
                                <span className="font-bold text-[#141414]/80">{p.id}</span>
                                <div className="flex-1 max-w-[240px] mx-4 relative h-1 bg-stone-200">
                                  {/* Dot indicator representing point estimate */}
                                  <div 
                                    className="absolute w-2 h-2 rounded-full bg-amber-700 -top-0.5 transform -translate-x-1/2"
                                    style={{ left: `${leftPct}%` }}
                                    title={`Coefficient: ${val}`}
                                  />
                                </div>
                                <span className="font-bold w-20 text-right">{val.toFixed(3)}</span>
                              </div>
                            );
                          })}

                          {/* Pooled Estimate summary layout */}
                          <div className="flex justify-between items-center h-5 border-t border-stone-300 pt-1.5 text-stone-900 font-bold">
                            <span>POOLED SYSTEM EFFECT</span>
                            <div className="flex-1 max-w-[240px] mx-4 relative h-1.5 bg-stone-300">
                              <div 
                                className="absolute w-2.5 h-2.5 bg-black rotate-45 -top-0.5 transform -translate-x-1/2"
                                style={{ left: `${Math.min(Math.max(((synthesis.metaAnalysisResult.pooledEstimate + 1.5) / 3.0) * 100, 5), 95)}%` }}
                              />
                            </div>
                            <span className="w-20 text-right text-emerald-800 font-bold underline">
                              {synthesis.metaAnalysisResult.pooledEstimate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-4 space-y-2">
                        <div className="p-2 border border-stone-300 bg-white rounded font-mono text-[9px] space-y-1">
                          <div className="flex justify-between"><span>POOLED BETA:</span><span className="font-bold text-[#141414]">{synthesis.metaAnalysisResult.pooledEstimate}</span></div>
                          <div className="flex justify-between"><span>POOLED STD. ERR:</span><span>{synthesis.metaAnalysisResult.pooledSE}</span></div>
                          <div className="flex justify-between"><span>HETEROGENEITY Q:</span><span>{synthesis.metaAnalysisResult.heterogeneityQ}</span></div>
                          <div className="flex justify-between"><span>I² VALUE (COHERENCE):</span><span className="font-bold text-indigo-700">{synthesis.metaAnalysisResult.heterogeneityI2}%</span></div>
                        </div>
                        <p className="text-[10px] leading-tight text-stone-600 italic">
                          {synthesis.metaAnalysisResult.interpretation}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Main Paper Microdata inspector section split */}
                <h2 className="text-sm font-serif italic uppercase font-bold text-[#141414] border-b border-[#141414] pb-1.5">
                  Sourced peer-reviewed academic database details (N=4)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Selected Paper Details Grid */}
                  <div className="md:col-span-8 space-y-3">
                    {selectedPaper ? (
                      <div className="p-4 border border-[#141414] bg-white rounded shadow-[3px_3px_0px_#141414]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141414]/10 pb-2">
                          <span className="text-[9px] font-mono bg-[#141414] text-[#E4E3E0] px-1.5 py-0.5 uppercase tracking-wider">
                            {selectedPaper.id}
                          </span>
                          <span className="text-[9px] font-mono text-[#141414]/60">
                            approx. Citations: <span className="font-bold text-[#141414]">{selectedPaper.citationCount}+</span>
                          </span>
                        </div>

                        <h3 className="text-base font-serif italic text-stone-900 font-bold leading-tight mt-2 uppercase">
                          {selectedPaper.title}
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[9.5px] mt-3 pb-3 border-b border-stone-200">
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">AUTHORS / RESEARCHERS</span>
                            <span className="font-bold text-stone-850">{selectedPaper.authors}</span>
                          </div>
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">PUBLISHING OUTLET / JOURNAL</span>
                            <span className="font-bold text-stone-850">{selectedPaper.journal} ({selectedPaper.year})</span>
                          </div>
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">SOURCE DOMAIN</span>
                            <span className="font-bold text-stone-850">{selectedPaper.sourceDomain || "Not provided"}</span>
                          </div>
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">SOURCE URL</span>
                            {selectedPaper.sourceUrl ? (
                              <a
                                href={selectedPaper.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-bold text-amber-900 underline break-all"
                              >
                                {selectedPaper.sourceUrl}
                              </a>
                            ) : (
                              <span className="font-bold text-stone-850">Not provided</span>
                            )}
                          </div>
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">SAMPLE SIZE CONTROLS</span>
                            <span className="font-bold text-stone-850">{selectedPaper.sampleSize}</span>
                          </div>
                          <div>
                            <span className="text-[8px] opacity-40 uppercase block">ECONOMETRIC METHODOLOGY</span>
                            <span className="font-mono text-amber-900 font-bold underline">{selectedPaper.methodology}</span>
                          </div>
                        </div>

                        {/* Interactive analytical insights from chosen study */}
                        <div className="mt-3.5 space-y-3 font-sans text-xs">
                          <div>
                            <span className="block font-serif italic font-bold text-stone-800 text-[10.5px]">Focus Estimates Structure:</span>
                            <div className="mt-1 bg-stone-100 p-2 border border-stone-200 grid grid-cols-3 gap-2 font-mono text-[9px] text-center">
                              <div>
                                <span className="block opacity-50 uppercase text-[7.5px]">Independent Regressor</span>
                                <span className="font-bold leading-tight">{selectedPaper.focusVariableIndependent}</span>
                              </div>
                              <div>
                                <span className="block opacity-50 uppercase text-[7.5px]">Dependent Metric</span>
                                <span className="font-bold leading-tight">{selectedPaper.focusVariableDependent}</span>
                              </div>
                              <div>
                                <span className="block opacity-50 uppercase text-[7.5px]">Beta Estimate / Stat</span>
                                <span className="font-bold text-amber-800 underline text-[10px]">{selectedPaper.focusCoefficient}</span>
                                <span className="block text-[8px] opacity-60">CI: {selectedPaper.focusCoefficientCI}</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <span className="block font-serif italic font-bold text-[10.5px] text-stone-800">Sourced Core Conclusion:</span>
                            <p className="text-stone-700 italic leading-relaxed mt-0.5 pl-3 border-l-2 border-[#141414] font-serif">
                              "{selectedPaper.keyFinding}"
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-stone-100">
                            <div className="bg-orange-50/50 p-2.5 border border-orange-200 rounded">
                              <span className="block font-mono text-[9px] text-orange-950 font-bold uppercase tracking-wider mb-0.5">Endogeneity & Bias Correctives</span>
                              <p className="text-[10.5px] text-stone-700 leading-tight">
                                {selectedPaper.endogeneityConcerns}
                              </p>
                            </div>
                            <div className="bg-red-50/30 p-2.5 border border-red-205 rounded">
                              <span className="block font-mono text-[9px] text-red-950 font-bold uppercase tracking-wider mb-0.5">Stated Limitations</span>
                              <p className="text-[10.5px] text-stone-700 leading-tight">
                                {selectedPaper.limitations}
                              </p>
                            </div>
                          </div>
                        </div>

                      </div>
                    ) : (
                      <div className="text-center font-mono opacity-50 py-10">
                        No paper selected. Click a listing on the sidebar to inspect raw microdata coefficients.
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-4 space-y-3">
                    <div className="p-3 bg-stone-100 border border-[#141414] rounded">
                      <h4 className="font-serif italic font-bold text-stone-800 text-[11px] uppercase tracking-wide">
                        Synthesis Methodology Note
                      </h4>
                      <p className="text-[10px] text-stone-600 leading-relaxed mt-1">
                        EconoResearch extracts parameters dynamically through the Google Scholar repository and matches estimated coefficients by mapping standard deviations and degrees of freedom to standard Student-t and normal distributions.
                      </p>
                      <ul className="mt-2.5 space-y-1 text-[9px] font-mono text-stone-700 list-disc pl-4">
                        <li>Standard Errors standardized for variance filters.</li>
                        <li>Contiguous county fixed-effects are calculated.</li>
                        <li>Adjusted covariance matrix limits.</li>
                      </ul>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ACTIVE QUALITATIVE SYNTHESIS TAB PANEL */}
          {activeTab === "synthesis" && (
            <div className="flex-1 p-4 overflow-y-auto">
              <div className="max-w-4xl mx-auto space-y-4 font-sans text-xs">
                <form onSubmit={handleAnalyzeQuestion} className="p-4 bg-white border border-[#141414] rounded shadow-[2.5px_2.5px_0px_#141414] space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-stone-200 pb-2">
                    <div>
                      <span className="text-[9px] font-mono uppercase text-gray-500 block">PAPER-CONTEXT QUESTION ANALYSIS</span>
                      <h2 className="text-base font-serif italic uppercase font-bold text-[#141414] mt-0.5">
                        Ask The Loaded Papers
                      </h2>
                    </div>
                    <div className="flex border border-[#141414] bg-[#F0EFED] p-0.5">
                      {(["qualitative", "quantitative", "econometric"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setAnalysisType(mode)}
                          className={`px-2 py-1 font-mono text-[9px] uppercase font-bold ${
                            analysisType === mode
                              ? "bg-[#141414] text-[#E4E3E0]"
                              : "text-[#141414] hover:bg-white"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    value={analysisQuestion}
                    onChange={(e) => setAnalysisQuestion(e.target.value)}
                    rows={3}
                    placeholder="Ask: compare identification strategies, run an econometric interpretation, summarize qualitative themes, or rank evidence strength."
                    className="w-full p-2 border border-[#141414] bg-white text-[#141414] font-mono text-[10px] outline-none placeholder-[#141414]/40 focus:ring-1 focus:ring-[#141414] resize-y"
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-mono text-[9px] text-stone-500 uppercase">
                      Context: {synthesis.papers.length} loaded papers from current synthesis
                    </span>
                    <button
                      type="submit"
                      disabled={isAnalyzing}
                      className="px-3 py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] hover:bg-transparent hover:text-[#141414] transition-all font-mono font-bold uppercase text-[10px] cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {isAnalyzing ? "Analyzing..." : "Analyze Question"}
                    </button>
                  </div>

                  {analysisError && (
                    <div className="p-2 border border-amber-600 bg-amber-50 uppercase font-mono text-[9px] text-amber-900 leading-tight">
                      {analysisError}
                    </div>
                  )}

                  {questionAnalysis && (
                    <div className="border-t border-stone-200 pt-3 space-y-3">
                      <div>
                        <span className="font-mono text-[8.5px] uppercase text-stone-500">Answer</span>
                        <p className="text-[11.5px] leading-relaxed text-stone-750 mt-1">
                          {questionAnalysis.answer}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                          ["Evidence", questionAnalysis.evidence],
                          ["Quantitative Findings", questionAnalysis.quantitativeFindings],
                          ["Econometric Notes", questionAnalysis.econometricNotes],
                          ["Limitations / Next Steps", [...questionAnalysis.limitations, ...questionAnalysis.nextSteps]]
                        ].map(([title, items]) => (
                          <div key={title as string} className="bg-stone-50 border border-stone-200 p-2.5 rounded">
                            <span className="font-mono text-[8.5px] uppercase font-bold text-stone-600">{title as string}</span>
                            <ul className="mt-1.5 space-y-1.5 text-[10.5px] leading-tight text-stone-700">
                              {(items as string[]).map((item, idx) => (
                                <li key={idx} className="pl-2 border-l border-stone-300">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </form>

                <div className="p-4 bg-white border border-[#141414] rounded shadow-[2.5px_2.5px_0px_#141414] space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-stone-200 pb-2">
                    <div>
                      <span className="text-[9px] font-mono uppercase text-gray-500 block">LITERATURE GAP BUILDER</span>
                      <h2 className="text-base font-serif italic uppercase font-bold text-[#141414] mt-0.5">
                        Gap Analysis From Loaded Papers
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateLiteratureGap}
                        disabled={isGeneratingGap}
                        className="px-3 py-2 bg-[#141414] text-[#E4E3E0] border border-[#141414] hover:bg-transparent hover:text-[#141414] transition-all font-mono font-bold uppercase text-[10px] cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {isGeneratingGap ? "Generating..." : "Generate Gap"}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadLiteratureGapDoc}
                        disabled={!literatureGap}
                        className="px-3 py-2 bg-white border border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] disabled:opacity-40 disabled:pointer-events-none transition-all font-mono font-bold uppercase text-[10px] cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        DOC
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadLiteratureGapPdf}
                        disabled={!literatureGap}
                        className="px-3 py-2 bg-white border border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] disabled:opacity-40 disabled:pointer-events-none transition-all font-mono font-bold uppercase text-[10px] cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        PDF
                      </button>
                    </div>
                  </div>

                  <p className="font-mono text-[9px] text-stone-500 uppercase">
                    Uses all currently loaded papers as context. Search any number of papers, then generate a gap report for export.
                  </p>

                  {literatureGap && (
                    <div className="border-t border-stone-200 pt-3 space-y-3">
                      <div>
                        <span className="font-mono text-[8.5px] uppercase text-stone-500">Gap Summary</span>
                        <p className="text-[11.5px] leading-relaxed text-stone-750 mt-1">
                          {literatureGap.answer}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                          ["Evidence Base", literatureGap.evidence],
                          ["Quantitative Gaps", literatureGap.quantitativeFindings],
                          ["Econometric Gaps", literatureGap.econometricNotes],
                          ["Future Work", literatureGap.nextSteps]
                        ].map(([title, items]) => (
                          <div key={title as string} className="bg-stone-50 border border-stone-200 p-2.5 rounded">
                            <span className="font-mono text-[8.5px] uppercase font-bold text-stone-600">{title as string}</span>
                            <ul className="mt-1.5 space-y-1.5 text-[10.5px] leading-tight text-stone-700">
                              {(items as string[]).map((item, idx) => (
                                <li key={idx} className="pl-2 border-l border-stone-300">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Lit review overview */}
                <div className="p-4 bg-white border border-[#141414] rounded shadow-[2.5px_2.5px_0px_#141414]">
                  <span className="text-[9px] font-mono uppercase text-gray-500 block">EXECUTIVE SUMMATION</span>
                  <h2 className="text-base font-serif italic uppercase font-bold text-[#141414] pb-1.5 border-b border-stone-200 mt-0.5">
                    Consensus, Methodology Critiques, and Policy Levers
                  </h2>
                  <p className="text-[11.5px] leading-relaxed text-stone-700 mt-2.5 pl-4 border-l-2 border-stone-400">
                    {synthesis.consensusSummary}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Common methodologies and gaps */}
                  <div className="p-3.5 bg-white border border-[#141414] rounded">
                    <span className="text-[8.5px] font-mono uppercase text-gray-500 tracking-wider">METHODOLOGICAL COMPARATIVE ANALYSIS</span>
                    <h3 className="font-serif italic uppercase font-bold text-stone-850 mt-0.5 pb-1 border-b border-stone-200 text-xs">
                      Applied Econometric Models
                    </h3>
                    <p className="text-[11px] leading-relaxed text-stone-700 mt-2">
                      {synthesis.commonMethodologies}
                    </p>
                  </div>

                  <div className="p-3.5 bg-white border border-[#141414] rounded">
                    <span className="text-[8.5px] font-mono uppercase text-gray-500 tracking-wider">IDENTIFIED GAPS & THREATS TO VALIDITY</span>
                    <h3 className="font-serif italic uppercase font-bold text-stone-850 mt-0.5 pb-1 border-b border-stone-200 text-xs">
                      Omitted Variable Bias & Gaps
                    </h3>
                    <p className="text-[11px] leading-relaxed text-stone-700 mt-2">
                      {synthesis.gapsInLiterature}
                    </p>
                  </div>
                </div>

                {/* Core extracted themes */}
                {synthesis.themes && synthesis.themes.length > 0 && (
                  <div className="p-3.5 bg-stone-100 border border-[#141414] rounded">
                    <span className="text-[9px] font-mono uppercase text-stone-500 tracking-wider block">CORE CONCEPTUAL THEMES</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                      {synthesis.themes.map((theme, idx) => (
                        <div key={theme} className="bg-white border border-stone-300 p-2.5 rounded flex items-start gap-1.5">
                          <span className="font-mono font-bold text-amber-800 text-xs text-stone-500 shrink-0">0{idx + 1}.</span>
                          <span className="font-serif italic text-[11px] font-bold leading-tight text-stone-900 uppercase">
                            {theme}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Policy recommendations */}
                {synthesis.policyRecommendations && synthesis.policyRecommendations.length > 0 && (
                  <div className="p-4 bg-white border border-[#141414] rounded shadow-[2.5px_2.5px_0px_#141414] space-y-2">
                    <span className="text-[9px] font-mono uppercase text-stone-500 tracking-widest block">EVIDENCE-BACKED POLICY RECOMMENDATIONS</span>
                    <h3 className="text-xs uppercase font-serif italic font-bold text-stone-800 pb-1 border-b border-stone-100">
                      Organizational or State Levers Derived from Estimations
                    </h3>
                    <div className="space-y-3 pt-1">
                      {synthesis.policyRecommendations.map((rec, idx) => (
                        <div key={idx} className="flex gap-2 items-start text-[11px] text-stone-700 leading-normal pl-2">
                          <CornerDownRight className="w-4.5 h-4.5 text-amber-700 shrink-0 mt-0.5" />
                          <p>
                            <span className="font-bold text-[#141414] uppercase text-[10px] font-mono mr-1">ACTION LEVEL 0{idx + 1}:</span>
                            {rec}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}

          {/* Brutalist terminal status bar */}
          <footer className="bg-[#141414] text-[#E4E3E0] flex flex-col md:flex-row items-center justify-between px-4 py-3 gap-3 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="font-mono font-bold uppercase tracking-wider text-[10px]">
                  {isSearching ? "SEARCHING WORLD ACADEMIC DATABASES" : "AWAITING USER EXECUTION"}
                </span>
              </div>
              <p className="text-[9.5px] opacity-75 italic font-sans max-w-lg">
                Specify research target parameters using inputs above to synthesize. Switch to OLS interactive sandbox to modify coordinate levels with custom Apple Sales.
              </p>
            </div>
            
            <div className="flex gap-1.5 font-mono text-[9.5px]">
              <button 
                onClick={() => {
                  // Reload baseline preset
                  const pwt = PREBUILT_LITERATURE["minimum wage"];
                  setSynthesis(pwt);
                  setSelectedPaper(pwt.papers[0]);
                  setSearchError(null);
                }}
                className="px-3 py-1.5 border border-[#E4E3E0] hover:bg-[#E4E3E0]/10 transition-all cursor-pointer uppercase text-[9px] font-bold"
              >
                RESET_WORKSPACE
              </button>
              
              <button
                onClick={() => {
                  setResearchTopic("Socioeconomic impacts of high density metropolitan transport infrastructure");
                  handlePerformResearch();
                }}
                className="px-3 py-1.5 bg-[#E4E3E0] text-[#141414] font-bold hover:bg-white transition-all cursor-pointer uppercase text-[9px]"
              >
                TEST_SYNTHESIS
              </button>
            </div>
          </footer>

        </main>
      </div>

    </div>
  );
}
