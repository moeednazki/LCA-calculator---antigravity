import React, { useState } from 'react';
import { Award, Leaf, TrendingDown, Printer, RefreshCw, FileText, Clipboard, Check } from 'lucide-react';

interface StageCarbon {
  baseline: number;
  optimized: number;
}

interface ModelStages {
  A1_A3: StageCarbon;
  A4_A5: StageCarbon;
  B1_B7: StageCarbon;
  C1_C4: StageCarbon;
  D: StageCarbon;
}

interface LifecycleStages {
  ipcc: ModelStages;
  greet: ModelStages;
  defra: ModelStages;
}

interface YearCost {
  year: number;
  baseline_cumulative: number;
  optimized_cumulative: number;
  baseline_annual_opex: number;
  optimized_annual_opex: number;
  baseline_annual_maint: number;
  optimized_annual_maint: number;
}

interface CarbonStats {
  baseline: number;
  optimized: number;
  saved: number;
  pct: number;
}

interface ComplianceResponse {
  carbon_ipcc: CarbonStats;
  carbon_greet: CarbonStats;
  carbon_defra: CarbonStats;
  total_baseline_capex: number;
  total_optimized_capex: number;
  capex_saving_delta: number;
  carbon_credit_value_aed: number;
  payback_year: number;
  uae_net_zero_grade: string;
  estidama_pearls_potential: number;
  al_safat_rating: string;
  lcc_projection: YearCost[];
  mrv_summary: {
    reporting_standard: string;
    verification_protocol: string;
    compliance_status: string;
    carbon_intensity_index: string;
    reporting_schedule: string;
    monitoring_frequency: string;
  };
  lifecycle_stages: LifecycleStages;
}

export interface SubstitutionItem {
  id: string;
  code: string;
  description: string;
  material: string;
  quantity: number;
  unit: string;
  baseline_amount: number;
  optimized_amount: number;
  baseline_carbon_ipcc: number;
  optimized_carbon_ipcc: number;
  substituted: boolean;
}

interface ComplianceModuleProps {
  report: ComplianceResponse | null;
  loading: boolean;
  activeProjectName: string;
  activeProjectId: string;
  items: SubstitutionItem[];
  onSaveToCloud: () => void;
  savingState: boolean;
}

export const ComplianceModule: React.FC<ComplianceModuleProps> = ({
  report,
  loading,
  activeProjectName,
  activeProjectId,
  items,
  onSaveToCloud,
  savingState
}) => {
  const [activeModel, setActiveModel] = useState<'ipcc' | 'greet' | 'defra'>('ipcc');

  // FIDIC Claim Generator States
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [fidicEdition, setFidicEdition] = useState<string>("1999");
  const [claimLoading, setClaimLoading] = useState<boolean>(false);
  const [claimOutput, setClaimOutput] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const handleGenerateFidicClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) return;
    setClaimLoading(true);
    setClaimOutput("");
    setCopied(false);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/compliance/fidic-variation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: activeProjectId || "sandbox",
          item_id: selectedItemId,
          fidic_edition: fidicEdition,
          clause_reference: "Sub-Clause 13.2",
          contractor_notes: ""
        })
      });

      if (response.ok) {
        const data = await response.json();
        setClaimOutput(data.proposal_text);
      } else {
        const errData = await response.json();
        alert(`Failed: ${errData.detail}`);
      }
    } catch (err) {
      console.error("Failed to generate FIDIC claim notice:", err);
      alert("Error contacting the legal calculation server.");
    } finally {
      setClaimLoading(false);
    }
  };

  const handleCopyClaim = () => {
    if (!claimOutput) return;
    navigator.clipboard.writeText(claimOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', color: 'var(--accent-blue)' }}>
        <RefreshCw className="spinner animate-spin" size={48} style={{ marginBottom: '16px' }} />
        <span style={{ fontSize: '14px', fontWeight: 600 }}>Aggregating Life Cycle Carbon & Costing Matrix...</span>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', color: 'var(--text-tertiary)' }}>
        <Award size={48} style={{ marginBottom: '16px' }} />
        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)' }}>Compliance Assessment Pending</span>
        <span style={{ fontSize: '12px', marginTop: '4px', textAlign: 'center' }}>
          Please go back to Phase 2 (LCI) to define your project materials inventory.
        </span>
      </div>
    );
  }

  const currentStages = report.lifecycle_stages[activeModel];

  // Helper to compute SVG points for LCC chart
  const padding = 40;
  const chartWidth = 550;
  const chartHeight = 200;
  
  const maxCost = Math.max(
    ...report.lcc_projection.map(p => Math.max(p.baseline_cumulative, p.optimized_cumulative))
  );

  const getSvgX = (year: number) => padding + (year / 50) * (chartWidth - padding * 2);
  const getSvgY = (cost: number) => chartHeight - padding - (cost / maxCost) * (chartHeight - padding * 2);

  const baselinePoints = report.lcc_projection
    .map(p => `${getSvgX(p.year)},${getSvgY(p.baseline_cumulative)}`)
    .join(' ');

  const optimizedPoints = report.lcc_projection
    .map(p => `${getSvgX(p.year)},${getSvgY(p.optimized_cumulative)}`)
    .join(' ');

  const paybackX = report.payback_year > 0 && report.payback_year < 99 ? getSvgX(report.payback_year) : 0;

  const handlePrint = () => {
    window.print();
  };

  // Filter items that are substituted to enable Value Engineering claims
  const substitutedItems = items.filter(item => item.substituted);

  return (
    <div className="dashboard-grid print-section">
      
      {/* PRINT-ONLY AUDIT HEADER */}
      <div className="span-12 print-only" style={{ display: 'none', borderBottom: '2px solid #000', paddingBottom: '8px', marginBottom: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>NetZero LCA Compliance Audit Report</h2>
        <span style={{ fontSize: '12px', color: '#555' }}>Active Project Session: <strong>{activeProjectName}</strong></span>
      </div>

      {/* HEADER CONTROLS */}
      <div className="span-12" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <div className="toggle-container" style={{ margin: 0 }}>
          <button 
            className={`btn ${activeModel === 'ipcc' ? 'btn-primary' : ''}`}
            style={{ padding: '4px 10px', fontSize: '11px' }}
            onClick={() => setActiveModel('ipcc')}
            type="button"
          >
            IPCC GWP 100a
          </button>
          <button 
            className={`btn ${activeModel === 'greet' ? 'btn-primary' : ''}`}
            style={{ padding: '4px 10px', fontSize: '11px' }}
            onClick={() => setActiveModel('greet')}
            type="button"
          >
            GREET System model
          </button>
          <button 
            className={`btn ${activeModel === 'defra' ? 'btn-primary' : ''}`}
            style={{ padding: '4px 10px', fontSize: '11px' }}
            onClick={() => setActiveModel('defra')}
            type="button"
          >
            UK DEFRA Factors
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className="btn" 
            style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={onSaveToCloud}
            disabled={savingState}
          >
            <RefreshCw size={13} className={savingState ? 'animate-spin' : ''} />
            {savingState ? "Saving to NoSQL..." : "Save Project State to NoSQL"}
          </button>
          <button 
            className="btn btn-primary" 
            style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={handlePrint}
          >
            <Printer size={13} />
            Print Audit Certificate
          </button>
        </div>
      </div>

      {/* LEFT COLUMN: EN 15978 Segmented Lifecycle Stage Carbon */}
      <div className="span-6 card">
        <div className="card-header">
          <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Leaf size={16} />
            EN 15978 Life Cycle Stage Carbon Emissions (GWP, kg CO₂e)
          </span>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '8px' }}>
          {Object.keys(currentStages).map((stageKey) => {
            const stage = currentStages[stageKey as keyof ModelStages];
            const maxVal = Math.max(stage.baseline, stage.optimized, 1.0);
            const baseWidth = (stage.baseline / maxVal) * 100;
            const optWidth = (stage.optimized / maxVal) * 100;
            const saved = stage.baseline - stage.optimized;

            let stageLabel = "";
            let stageDesc = "";
            if (stageKey === 'A1_A3') { stageLabel = "A1-A3"; stageDesc = "Product Supply & Manufacture"; }
            else if (stageKey === 'A4_A5') { stageLabel = "A4-A5"; stageDesc = "Logistics Transit & Site Installation"; }
            else if (stageKey === 'B1_B7') { stageLabel = "B1-B7"; stageDesc = "Use & 50-year Maintenance Cycles"; }
            else if (stageKey === 'C1_C4') { stageLabel = "C1-C4"; stageDesc = "End-of-Life Demolition & Transport"; }
            else { stageLabel = "D"; stageDesc = "Recycling Benefits Beyond Boundary"; }

            return (
              <div key={stageKey} style={{ fontSize: '11.5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '2px' }}>
                  <span>{stageLabel} <span style={{ fontWeight: 500, color: 'var(--text-secondary)', fontSize: '10.5px' }}>({stageDesc})</span></span>
                  <span style={{ color: saved > 0 ? 'var(--primary-emerald)' : saved < 0 ? 'var(--error-red)' : 'var(--text-secondary)' }}>
                    {saved > 0 ? `Saved: ${saved.toLocaleString(undefined, {maximumFractionDigits: 0})} kg` : saved < 0 ? `Premium: ${Math.abs(saved).toLocaleString(undefined, {maximumFractionDigits: 0})} kg` : '0 kg'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', background: 'var(--bg-panel)', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="mono" style={{ width: '40px', fontSize: '9px' }}>Base:</span>
                    <div style={{ flex: 1, height: '10px', background: 'rgba(239,68,68,0.15)', borderRadius: '2px' }}>
                      <div style={{ width: `${baseWidth}%`, height: '100%', background: 'var(--error-red)', borderRadius: '2px' }}></div>
                    </div>
                    <span className="mono" style={{ width: '60px', textAlign: 'right', fontSize: '10px' }}>{stage.baseline.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="mono" style={{ width: '40px', fontSize: '9px' }}>Opt:</span>
                    <div style={{ flex: 1, height: '10px', background: 'rgba(16,185,129,0.15)', borderRadius: '2px' }}>
                      <div style={{ width: `${optWidth}%`, height: '100%', background: 'var(--primary-emerald)', borderRadius: '2px' }}></div>
                    </div>
                    <span className="mono" style={{ width: '60px', textAlign: 'right', fontSize: '10px' }}>{stage.optimized.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT COLUMN: 50-Year LCC Cumulative Costing Curve */}
      <div className="span-6 card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div className="card-header">
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingDown size={16} />
              50-Year Life Cycle Costing (LCC) Cumulative Curve
            </span>
          </div>

          <div style={{ position: 'relative', marginTop: '10px', background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                const y = chartHeight - padding - r * (chartHeight - padding * 2);
                return (
                  <line 
                    key={i} 
                    x1={padding} 
                    y1={y} 
                    x2={chartWidth - padding} 
                    y2={y} 
                    stroke="var(--border-color)" 
                    strokeDasharray="4,4" 
                  />
                );
              })}

              {/* Payback year vertical line */}
              {paybackX > 0 && (
                <line 
                  x1={paybackX} 
                  y1={padding} 
                  x2={paybackX} 
                  y2={chartHeight - padding} 
                  stroke="var(--warning-gold)" 
                  strokeWidth="2" 
                  strokeDasharray="5,5" 
                />
              )}

              {/* Baseline Curve (Red line) */}
              <polyline
                fill="none"
                stroke="var(--error-red)"
                strokeWidth="2"
                points={baselinePoints}
              />

              {/* Optimized Curve (Green line) */}
              <polyline
                fill="none"
                stroke="var(--primary-emerald)"
                strokeWidth="3"
                points={optimizedPoints}
              />

              {/* Legend & labels */}
              <text x={chartWidth / 2} y={chartHeight - 8} fill="var(--text-tertiary)" fontSize="9" textAnchor="middle" fontFamily="monospace">Timeline (Years 0 to 50)</text>
              <text x={8} y={chartHeight / 2} fill="var(--text-tertiary)" fontSize="9" transform={`rotate(-90 8 ${chartHeight/2})`} textAnchor="middle" fontFamily="monospace">Cumulative Cost (AED)</text>
              
              {paybackX > 0 && (
                <g transform={`translate(${paybackX + 6}, ${padding + 16})`}>
                  <rect width="80" height="15" rx="3" fill="var(--warning-gold)" opacity="0.9" />
                  <text x="40" y="11" fill="#000" fontSize="8" fontWeight="bold" textAnchor="middle">Payback: Yr {report.payback_year}</text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* LCC Summary Badges */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '12px', textAlign: 'center' }}>
          <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
            <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '2px' }}>CapEx Premium / Delta</span>
            <span style={{ fontSize: '15px', fontWeight: 700, color: report.capex_saving_delta >= 0 ? 'var(--primary-emerald)' : 'var(--error-red)' }}>
              {report.capex_saving_delta >= 0 ? `AED ${report.capex_saving_delta.toLocaleString(undefined, {maximumFractionDigits: 0})} Saved` : `AED ${Math.abs(report.capex_saving_delta).toLocaleString(undefined, {maximumFractionDigits: 0})} Premium`}
            </span>
          </div>
          <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
            <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '2px' }}>Payback Period</span>
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--warning-gold)' }}>
              {report.payback_year === 0 ? 'Immediate' : report.payback_year === 99 ? 'No Payback' : `${report.payback_year} Years`}
            </span>
          </div>
          <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
            <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '2px' }}>Carbon Credit Value</span>
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--primary-emerald)' }}>
              AED {report.carbon_credit_value_aed.toLocaleString(undefined, {maximumFractionDigits: 0})}
            </span>
          </div>
        </div>

        {/* National MRV Framework Compliance Audit Summary */}
        <div className="card" style={{ padding: '12px', background: 'var(--bg-panel)', border: '1px solid var(--border-color)', marginTop: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
            National MRV Framework Compliance Summary
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '10.5px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Reporting Protocol:</span>
              <span style={{ fontWeight: 600 }}>{report.mrv_summary.reporting_standard}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Verification standard:</span>
              <span style={{ fontWeight: 600 }}>{report.mrv_summary.verification_protocol}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Status:</span>
              <span style={{ color: report.mrv_summary.compliance_status === 'COMPLIANT' ? 'var(--primary-emerald)' : 'var(--error-red)', fontWeight: 700 }}>
                {report.mrv_summary.compliance_status}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Embodied Index:</span>
              <span style={{ fontWeight: 600 }}>{report.mrv_summary.carbon_intensity_index}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Submission schedule:</span>
              <span style={{ fontWeight: 600 }}>{report.mrv_summary.reporting_schedule}</span>
            </div>
          </div>
        </div>

      </div>

      {/* -------------------------------------------------------------
          FIDIC VALUE ENGINEERING CLAUSE VARIATION claims generator
      ------------------------------------------------------------- */}
      <div className="span-12 card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
        <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
          <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} />
            FIDIC Sub-Clause 13.2 Value Engineering Carbon Variation Notice
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
          
          {/* Claims Form */}
          <form onSubmit={handleGenerateFidicClaim} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label text-xs">Select Substituted BoQ Item</label>
              <select 
                value={selectedItemId} 
                onChange={(e) => setSelectedItemId(e.target.value)} 
                className="form-control text-xs"
                required
              >
                <option value="">-- Select Material Item --</option>
                {substitutedItems.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.code}: {item.description.slice(0, 30)}...
                  </option>
                ))}
              </select>
              {substitutedItems.length === 0 && (
                <span style={{ display: 'block', fontSize: '9.5px', color: 'var(--warning-gold)', marginTop: '4px' }}>
                  Note: Go to LCI Inventory Ledger first and toggle material substitutions to enable legal claim generation.
                </span>
              )}
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label text-xs">FIDIC Book Contract Edition</label>
              <select 
                value={fidicEdition} 
                onChange={(e) => setFidicEdition(e.target.value)} 
                className="form-control text-xs"
              >
                <option value="1999">FIDIC Red Book (1999 Edition)</option>
                <option value="2017">FIDIC Red/Yellow Book (2017 Edition)</option>
              </select>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ marginTop: '8px', padding: '8px', fontSize: '11.5px' }}
              disabled={claimLoading || !selectedItemId}
            >
              {claimLoading ? "Generating Claims Wording..." : "Generate Notice of Variation"}
            </button>
          </form>

          {/* Proposal Output Monospace Block */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>Generated Legal Variation Proposal:</span>
              {claimOutput && (
                <button onClick={handleCopyClaim} className="btn" style={{ padding: '3px 8px', fontSize: '10px', display: 'flex', alignItems: 'center', gap: '4px' }} type="button">
                  {copied ? (
                    <>
                      <Check size={11} style={{ color: 'var(--primary-emerald)' }} />
                      <span style={{ color: 'var(--primary-emerald)', fontWeight: 600 }}>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Clipboard size={11} />
                      <span>Copy Letter to Clipboard</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {claimOutput ? (
              <textarea
                readOnly
                value={claimOutput}
                style={{ 
                  width: '100%', 
                  height: '220px', 
                  fontFamily: 'monospace', 
                  fontSize: '11px', 
                  lineHeight: '1.4', 
                  padding: '12px', 
                  borderRadius: '4px', 
                  border: '1px solid var(--border-color)', 
                  background: 'var(--bg-panel)',
                  color: 'var(--text-primary)',
                  resize: 'none'
                }}
              />
            ) : (
              <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--border-color)', borderRadius: '4px', fontSize: '11.5px', color: 'var(--text-tertiary)', background: 'var(--bg-panel)' }}>
                Select a substituted BoQ item and click "Generate Notice of Variation" to draft the Clause 13.2 proposal.
              </div>
            )}
          </div>

        </div>
      </div>

      {/* PRINT STYLES */}
      <style>{`
        @media print {
          body {
            background: #fff !important;
            color: #000 !important;
          }
          .print-only {
            display: block !important;
          }
          .btn, .toggle-container, header, nav, .upload-zone, form {
            display: none !important;
          }
          .card {
            border: 1px solid #000 !important;
            background: #fff !important;
            box-shadow: none !important;
            margin-bottom: 20px !important;
            page-break-inside: avoid !important;
          }
          .dashboard-grid {
            display: block !important;
          }
          .span-6, .span-12 {
            width: 100% !important;
          }
        }
      `}</style>

    </div>
  );
};
