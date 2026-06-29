import React, { useEffect, useState } from 'react';
import { Sliders, CheckCircle, AlertTriangle, RefreshCw, Calendar, TrendingDown, Clock } from 'lucide-react';

interface HourProfile {
  hour: string;
  temp: number;
  humidity: number;
  evaporation_rate: number;
  suitability: string;
}

interface ConcreteResults {
  thermal_cracking_risk: string;
  plastic_shrinkage_risk: string;
  fresh_concrete_temp_uncooled: number;
  fresh_concrete_temp_cooled: number;
  peak_core_temp: number;
  ice_required_kg: number;
  admixture_type: string;
  admixture_dosage_percent: number;
  hourly_profile: HourProfile[];
  recommendations: string[];
}

interface AsphaltResults {
  laydown_temp_c: number;
  rolling_window_mins: number;
  compaction_suitability: string;
  recommendations: string[];
}

interface GeotechResults {
  soil_mass_tonnes: number;
  binder_required_tonnes: number;
  geogrid_sheets_required: number;
  dewatering_consumption: number;
  dewatering_energy_unit: string;
  recommendations: string[];
}

interface CarbonValue {
  baseline: number;
  optimized: number;
}

interface CarbonComparison {
  ipcc: CarbonValue;
  greet: CarbonValue;
  defra: CarbonValue;
}

interface ExecutionResponse {
  mix_category: string;
  concrete_results: ConcreteResults | null;
  asphalt_results: AsphaltResults | null;
  geotech_results: GeotechResults | null;
  carbon_comparison: CarbonComparison;
}

interface ExecutionModuleProps {
  mixCategory: string;
  setMixCategory: (cat: string) => void;
  ambientTemp: number;
  setAmbientTemp: (temp: number) => void;
  humidity: number;
  setHumidity: (hum: number) => void;
  pourVolume: number;
  setPourVolume: (vol: number) => void;
  placementTime: string;
  setPlacementTime: (time: string) => void;
  cementBlend: string;
  setCementBlend: (blend: string) => void;
  recycledAggregateRatio: number;
  setRecycledAggregateRatio: (ratio: number) => void;
  plantTypeConcrete: string;
  setPlantTypeConcrete: (type: string) => void;
  carbonCuring: boolean;
  setCarbonCuring: (curing: boolean) => void;

  // Custom Mix States
  useCustomMix: boolean;
  setUseCustomMix: (use: boolean) => void;
  cementKg: number;
  setCementKg: (w: number) => void;
  ggbsKg: number;
  setGgbsKg: (w: number) => void;
  flyAshKg: number;
  setFlyAshKg: (w: number) => void;
  silicaFumeKg: number;
  setSilicaFumeKg: (w: number) => void;
  waterKg: number;
  setWaterKg: (w: number) => void;
  coarseAggregateKg: number;
  setCoarseAggregateKg: (w: number) => void;
  fineAggregateKg: number;
  setFineAggregateKg: (w: number) => void;
  admixtureKg: number;
  setAdmixtureKg: (w: number) => void;
  co2MineralizedKg: number;
  setCo2MineralizedKg: (w: number) => void;

  // Asphalt States
  asphaltType: string;
  setAsphaltType: (type: string) => void;
  rapRatio: number;
  setRapRatio: (ratio: number) => void;
  layTemp: number;
  setLayTemp: (temp: number) => void;

  // Geotechnical States
  stabilizationType: string;
  setStabilizationType: (type: string) => void;
  stabilizationArea: number;
  setStabilizationArea: (area: number) => void;
  stabilizationDepth: number;
  setStabilizationDepth: (depth: number) => void;
  dewateringPowerKw: number;
  setDewateringPowerKw: (power: number) => void;
  dewateringDurationDays: number;
  setDewateringDurationDays: (days: number) => void;
  dewateringEnergySource: string;
  setDewateringEnergySource: (src: string) => void;

  // Execution Results from parent api calls
  runOptimization: () => void;
  optResults: ExecutionResponse | null;
  optLoading: boolean;

  // Project Session ID
  activeProjectId: string;
}

export const ExecutionModule: React.FC<ExecutionModuleProps> = ({
  mixCategory,
  setMixCategory,
  ambientTemp,
  setAmbientTemp,
  humidity,
  setHumidity,
  pourVolume,
  setPourVolume,
  placementTime,
  setPlacementTime,
  cementBlend,
  setCementBlend,
  recycledAggregateRatio,
  setRecycledAggregateRatio,
  plantTypeConcrete,
  setPlantTypeConcrete,
  carbonCuring,
  setCarbonCuring,

  useCustomMix,
  setUseCustomMix,
  cementKg,
  setCementKg,
  ggbsKg,
  setGgbsKg,
  flyAshKg,
  setFlyAshKg,
  silicaFumeKg,
  setSilicaFumeKg,
  waterKg,
  setWaterKg,
  coarseAggregateKg,
  setCoarseAggregateKg,
  fineAggregateKg,
  setFineAggregateKg,
  admixtureKg,
  setAdmixtureKg,
  co2MineralizedKg,
  setCo2MineralizedKg,

  asphaltType,
  setAsphaltType,
  rapRatio,
  setRapRatio,
  layTemp,
  setLayTemp,

  stabilizationType,
  setStabilizationType,
  stabilizationArea,
  setStabilizationArea,
  stabilizationDepth,
  setStabilizationDepth,
  dewateringPowerKw,
  setDewateringPowerKw,
  dewateringDurationDays,
  setDewateringDurationDays,
  dewateringEnergySource,
  setDewateringEnergySource,

  runOptimization,
  optResults,
  optLoading,
  activeProjectId
}) => {
  // Timeline Scheduler States
  const [timelineReport, setTimelineReport] = useState<any>(null);
  const [timelineLoading, setTimelineLoading] = useState<boolean>(false);
  const [reportSubTab, setReportSubTab] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  // Edit Schedule form states
  const [act1Start, setAct1Start] = useState("2026-07-01");
  const [act1End, setAct1End] = useState("2026-07-28");
  const [act2Start, setAct2Start] = useState("2026-08-01");
  const [act2End, setAct2End] = useState("2026-08-31");
  const [act3Start, setAct3Start] = useState("2026-09-01");
  const [act3End, setAct3End] = useState("2026-09-30");

  const [savingSchedule, setSavingSchedule] = useState(false);

  const fetchTimelineReport = async () => {
    setTimelineLoading(true);
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/projects/${activeProjectId || 'sandbox'}/timeline/report`);
      if (response.ok) {
        const data = await response.json();
        setTimelineReport(data);
      }
    } catch (err) {
      console.error("Failed to load timeline GWP report:", err);
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleUpdateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchedule(true);

    const payload = {
      activities: [
        {
          id: "act_1",
          name: "Substructure & Piling Concrete Work",
          start_date: act1Start,
          end_date: act1End,
          associated_item_ids: [] // populated by backend matching
        },
        {
          id: "act_2",
          name: "Superstructure Framing Steel & Decking",
          start_date: act2Start,
          end_date: act2End,
          associated_item_ids: []
        },
        {
          id: "act_3",
          name: "Envelope facade glazing and blockworks",
          start_date: act3Start,
          end_date: act3End,
          associated_item_ids: []
        }
      ]
    };

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/projects/${activeProjectId || 'sandbox'}/timeline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        await fetchTimelineReport();
        alert("Primavera schedule activity dates committed and S-Curve recalculated successfully.");
      }
    } catch (err) {
      console.error("Failed to save schedule:", err);
    } finally {
      setSavingSchedule(false);
    }
  };

  useEffect(() => {
    if (mixCategory === 'timeline') {
      fetchTimelineReport();
    } else {
      runOptimization();
    }
  }, [mixCategory, activeProjectId]);

  const totalCementitious = cementKg + ggbsKg + flyAshKg + silicaFumeKg;
  const scmRatio = totalCementitious > 0 ? ((ggbsKg + flyAshKg + silicaFumeKg) / totalCementitious * 100) : 0;
  const wbRatio = totalCementitious > 0 ? (waterKg / totalCementitious) : 0;

  // SVG S-Curve parameters
  const chartWidth = 550;
  const chartHeight = 200;
  const padding = 40;

  let plannedPoints = "";
  let actualPoints = "";
  let sCurveData = [];

  if (timelineReport && timelineReport.s_curve && timelineReport.s_curve.length > 0) {
    sCurveData = timelineReport.s_curve;
    const maxVal = Math.max(
      ...sCurveData.map((d: any) => Math.max(d.baseline_cumulative, d.optimized_cumulative)),
      1.0
    );

    const getX = (index: number) => padding + (index / (sCurveData.length - 1)) * (chartWidth - padding * 2);
    const getY = (val: number) => chartHeight - padding - (val / maxVal) * (chartHeight - padding * 2);

    plannedPoints = sCurveData.map((d: any, i: number) => `${getX(i)},${getY(d.baseline_cumulative)}`).join(' ');
    actualPoints = sCurveData.map((d: any, i: number) => `${getX(i)},${getY(d.optimized_cumulative)}`).join(' ');
  }

  return (
    <div className="dashboard-grid">
      
      {/* Category Selection Tabs */}
      <div className="span-12" style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button 
          className={`btn ${mixCategory === 'concrete' ? 'btn-primary' : ''}`}
          onClick={() => setMixCategory('concrete')}
          type="button"
        >
          Structural Concrete Mix
        </button>
        <button 
          className={`btn ${mixCategory === 'asphalt' ? 'btn-primary' : ''}`}
          onClick={() => setMixCategory('asphalt')}
          type="button"
        >
          Pavement Asphalt Layer
        </button>
        <button 
          className={`btn ${mixCategory === 'geotech' ? 'btn-primary' : ''}`}
          onClick={() => setMixCategory('geotech')}
          type="button"
        >
          Geotechnical & Dewatering
        </button>
        <button 
          className={`btn ${mixCategory === 'timeline' ? 'btn-primary' : ''}`}
          style={{ borderColor: 'var(--accent-blue)', color: mixCategory === 'timeline' ? '#000' : 'var(--accent-blue)', background: mixCategory === 'timeline' ? 'var(--accent-blue)' : 'transparent' }}
          onClick={() => setMixCategory('timeline')}
          type="button"
        >
          <Calendar size={13} style={{ marginRight: '6px' }} />
          Time-Phased Scheduler (S-Curve)
        </button>
      </div>

      {/* -------------------------------------------------------------
          SCHEDULER / TIMELINE TAB VIEW
      ------------------------------------------------------------- */}
      {mixCategory === 'timeline' ? (
        <>
          {/* Gantt Scheduler & Date Modifier */}
          <div className="span-5 card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
              <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} /> Primavera P6 Carbon Activity Schedule
              </span>
            </div>

            {/* Gantt Bar Chart visualization */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-panel)', padding: '12px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>Timeline Visualizer (Q3 2026):</div>
              
              {/* Activity 1 Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '2px' }}>
                  <span>1. Substructure Piling</span>
                  <span className="mono">{act1Start} to {act1End}</span>
                </div>
                <div style={{ width: '100%', height: '10px', background: 'var(--border-color)', borderRadius: '2px', position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '0%', width: '33%', height: '100%', background: 'var(--accent-blue)', borderRadius: '2px' }}></div>
                </div>
              </div>

              {/* Activity 2 Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '2px' }}>
                  <span>2. Superstructure Frame</span>
                  <span className="mono">{act2Start} to {act2End}</span>
                </div>
                <div style={{ width: '100%', height: '10px', background: 'var(--border-color)', borderRadius: '2px', position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '33%', width: '33%', height: '100%', background: 'var(--primary-emerald)', borderRadius: '2px' }}></div>
                </div>
              </div>

              {/* Activity 3 Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '2px' }}>
                  <span>3. Facade Envelope</span>
                  <span className="mono">{act3Start} to {act3End}</span>
                </div>
                <div style={{ width: '100%', height: '10px', background: 'var(--border-color)', borderRadius: '2px', position: 'relative' }}>
                  <div style={{ position: 'absolute', left: '66%', width: '34%', height: '100%', background: 'var(--warning-gold)', borderRadius: '2px' }}></div>
                </div>
              </div>
            </div>

            {/* Date Modifying Form */}
            <form onSubmit={handleUpdateSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
              <span className="form-label" style={{ fontSize: '11px', fontWeight: 700 }}>Adjust Activity Planned Dates:</span>
              
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">1. Concrete Substructure</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input type="date" value={act1Start} onChange={(e) => setAct1Start(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                  <input type="date" value={act1End} onChange={(e) => setAct1End(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">2. Superstructure Frame</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input type="date" value={act2Start} onChange={(e) => setAct2Start(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                  <input type="date" value={act2End} onChange={(e) => setAct2End(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">3. Facade Envelope</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input type="date" value={act3Start} onChange={(e) => setAct3Start(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                  <input type="date" value={act3End} onChange={(e) => setAct3End(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ marginTop: '6px', padding: '6px', fontSize: '12px' }} disabled={savingSchedule}>
                {savingSchedule ? "Recomputing S-Curve..." : "Commit Schedule & Update S-Curve"}
              </button>
            </form>
          </div>

          {/* Time-Phased S-Curve Curve & Daily/Weekly/Monthly Reports */}
          <div className="span-7 card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingDown size={16} /> Cumulative GWP S-Curve Tracking
              </span>
              <button onClick={fetchTimelineReport} className="btn" style={{ padding: '3px 8px', fontSize: '10px' }}>
                <RefreshCw size={10} style={{ marginRight: '4px' }} /> Refresh
              </button>
            </div>

            {/* S-Curve Graph SVG */}
            {timelineLoading ? (
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)', fontSize: '12px' }}>
                <RefreshCw className="spinner animate-spin" size={24} style={{ marginRight: '8px' }} /> Re-plotting GWP S-Curve...
              </div>
            ) : sCurveData.length > 0 ? (
              <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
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

                  {/* Planned Cumulative Baseline (Red line) */}
                  {plannedPoints && (
                    <polyline
                      fill="none"
                      stroke="var(--error-red)"
                      strokeWidth="2.5"
                      points={plannedPoints}
                    />
                  )}

                  {/* Actual Cumulative Optimized (Green line) */}
                  {actualPoints && (
                    <polyline
                      fill="none"
                      stroke="var(--primary-emerald)"
                      strokeWidth="3.5"
                      points={actualPoints}
                    />
                  )}

                  {/* Labels */}
                  <text x={chartWidth / 2} y={chartHeight - 8} fill="var(--text-tertiary)" fontSize="9" textAnchor="middle" fontFamily="monospace">Schedule Timeline (Weeks 1-12)</text>
                  <text x={8} y={chartHeight / 2} fill="var(--text-tertiary)" fontSize="9" transform={`rotate(-90 8 ${chartHeight/2})`} textAnchor="middle" fontFamily="monospace">Cumulative GWP (kg CO2e)</text>
                </svg>
              </div>
            ) : (
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--border-color)', borderRadius: '4px', fontSize: '11px', color: 'var(--text-tertiary)' }}>
                No materials assigned to activities. Adjust schedule dates on the left to initialize.
              </div>
            )}

            {/* S-Curve metrics cards */}
            {timelineReport && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', textAlign: 'center', fontSize: '11px' }}>
                <div style={{ background: 'var(--bg-panel)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <span style={{ display: 'block', fontSize: '9px', color: 'var(--text-tertiary)' }}>Daily GWP Index</span>
                  <span style={{ fontSize: '13px', fontWeight: 700 }}>{timelineReport.daily_rate_kg.toLocaleString()} <span style={{ fontSize: '9px' }}>kg/day</span></span>
                </div>
                <div style={{ background: 'var(--bg-panel)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <span style={{ display: 'block', fontSize: '9px', color: 'var(--text-tertiary)' }}>Weekly GWP Index</span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-blue)' }}>{timelineReport.weekly_rate_kg.toLocaleString()} <span style={{ fontSize: '9px' }}>kg/wk</span></span>
                </div>
                <div style={{ background: 'var(--bg-panel)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <span style={{ display: 'block', fontSize: '9px', color: 'var(--text-tertiary)' }}>Monthly GWP Index</span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary-emerald)' }}>{timelineReport.monthly_rate_kg.toLocaleString()} <span style={{ fontSize: '9px' }}>kg/mo</span></span>
                </div>
              </div>
            )}

            {/* Tabbed Report logs: Daily, Weekly, Monthly */}
            {timelineReport && (
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                  <button onClick={() => setReportSubTab('daily')} className="btn" style={{ padding: '3px 8px', fontSize: '10px', background: reportSubTab === 'daily' ? 'var(--border-color)' : 'transparent' }} type="button">Daily Logs</button>
                  <button onClick={() => setReportSubTab('weekly')} className="btn" style={{ padding: '3px 8px', fontSize: '10px', background: reportSubTab === 'weekly' ? 'var(--border-color)' : 'transparent' }} type="button">Weekly Logs</button>
                  <button onClick={() => setReportSubTab('monthly')} className="btn" style={{ padding: '3px 8px', fontSize: '10px', background: reportSubTab === 'monthly' ? 'var(--border-color)' : 'transparent' }} type="button">Monthly Logs</button>
                </div>

                <div className="table-wrapper" style={{ maxHeight: '120px', overflowY: 'auto' }}>
                  <table className="data-table" style={{ fontSize: '11px' }}>
                    <thead>
                      <tr>
                        <th>Interval / Date</th>
                        <th style={{ textAlign: 'right' }}>Planned GWP (kg)</th>
                        <th style={{ textAlign: 'right' }}>Actual GWP (kg)</th>
                        <th style={{ textAlign: 'right' }}>Saved GWP (kg)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportSubTab === 'daily' && timelineReport.reports.daily.map((rep: any, i: number) => (
                        <tr key={i}>
                          <td>{rep.date}</td>
                          <td style={{ textAlign: 'right' }}>{rep.planned_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right' }}>{rep.actual_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>{rep.saved_gwp.toLocaleString()}</td>
                        </tr>
                      ))}
                      {reportSubTab === 'weekly' && timelineReport.reports.weekly.map((rep: any, i: number) => (
                        <tr key={i}>
                          <td><strong>{rep.week}</strong> <span style={{ color: 'var(--text-tertiary)', fontSize: '9px' }}>({rep.range})</span></td>
                          <td style={{ textAlign: 'right' }}>{rep.planned_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right' }}>{rep.actual_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>{rep.saved_gwp.toLocaleString()}</td>
                        </tr>
                      ))}
                      {reportSubTab === 'monthly' && timelineReport.reports.monthly.map((rep: any, i: number) => (
                        <tr key={i}>
                          <td><strong>{rep.month}</strong></td>
                          <td style={{ textAlign: 'right' }}>{rep.planned_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right' }}>{rep.actual_gwp.toLocaleString()}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>{rep.saved_gwp.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        /* -------------------------------------------------------------
            ORIGINAL INGREDIENT PLANNERS
        ------------------------------------------------------------- */
        <>
          {/* LEFT COLUMN: Inputs & Sliders */}
          <div className="span-6 card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sliders size={18} />
                Phase 3: Impact Assessment Parameters
              </span>
              <button 
                onClick={runOptimization} 
                className="btn btn-primary" 
                style={{ padding: '4px 10px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                disabled={optLoading}
              >
                {optLoading ? <RefreshCw className="spinner animate-spin" size={10} /> : <RefreshCw size={10} />}
                Analyze LCIA
              </button>
            </div>

            {/* Universal Ambient Conditions */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">Ambient Temp (°C)</label>
                <input 
                  type="number" 
                  value={ambientTemp} 
                  onChange={(e) => setAmbientTemp(parseFloat(e.target.value) || 0)} 
                  className="form-control text-sm"
                  style={{ padding: '6px' }}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">Relative Humidity (%)</label>
                <input 
                  type="number" 
                  value={humidity} 
                  onChange={(e) => setHumidity(parseFloat(e.target.value) || 0)} 
                  className="form-control text-sm"
                  style={{ padding: '6px' }}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label text-xs">Pour Volume (m³ / t)</label>
                <input 
                  type="number" 
                  value={pourVolume} 
                  onChange={(e) => setPourVolume(parseFloat(e.target.value) || 0)} 
                  className="form-control text-sm"
                  style={{ padding: '6px' }}
                />
              </div>
            </div>

            {/* Concrete Sliders */}
            {mixCategory === 'concrete' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="toggle-container" style={{ margin: 0 }}>
                  <span className={`toggle-label ${!useCustomMix ? 'text-primary' : 'text-secondary'}`} style={{ fontWeight: 600 }}>Standard Preset Mix</span>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={useCustomMix} 
                      onChange={(e) => setUseCustomMix(e.target.checked)} 
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className={`toggle-label ${useCustomMix ? 'text-primary' : 'text-secondary'}`} style={{ fontWeight: 600 }}>Custom Mix Designer</span>
                </div>

                {useCustomMix ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-secondary)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--primary-emerald)' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--primary-emerald)' }}>Custom Recipe Proportions (kg/m³):</span>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">OPC Cement: <span className="mono">{cementKg} kg</span></label>
                        <input type="range" min="100" max="500" step="5" value={cementKg} onChange={(e) => setCementKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">GGBS Slag: <span className="mono">{ggbsKg} kg</span></label>
                        <input type="range" min="0" max="400" step="5" value={ggbsKg} onChange={(e) => setGgbsKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Fly Ash: <span className="mono">{flyAshKg} kg</span></label>
                        <input type="range" min="0" max="200" step="5" value={flyAshKg} onChange={(e) => setFlyAshKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Silica Fume: <span className="mono">{silicaFumeKg} kg</span></label>
                        <input type="range" min="0" max="50" step="1" value={silicaFumeKg} onChange={(e) => setSilicaFumeKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Water Content: <span className="mono">{waterKg} kg</span></label>
                        <input type="range" min="100" max="250" step="2" value={waterKg} onChange={(e) => setWaterKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Coarse Aggregate: <span className="mono">{coarseAggregateKg} kg</span></label>
                        <input type="range" min="800" max="1400" step="10" value={coarseAggregateKg} onChange={(e) => setCoarseAggregateKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Fine Aggregate: <span className="mono">{fineAggregateKg} kg</span></label>
                        <input type="range" min="500" max="1000" step="10" value={fineAggregateKg} onChange={(e) => setFineAggregateKg(parseInt(e.target.value))} style={{ width: '100%' }} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label text-xs">Admixture: <span className="mono">{admixtureKg} kg</span></label>
                        <input type="range" min="0" max="15" step="0.5" value={admixtureKg} onChange={(e) => setAdmixtureKg(parseFloat(e.target.value))} style={{ width: '100%' }} />
                      </div>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label text-xs">CO2 Mineralization (CarbonCure): <span className="mono" style={{ color: 'var(--primary-emerald)' }}>{co2MineralizedKg} kg/m³ captured</span></label>
                      <input type="range" min="0" max="25" step="0.5" value={co2MineralizedKg} onChange={(e) => setCo2MineralizedKg(parseFloat(e.target.value))} style={{ width: '100%' }} />
                    </div>

                    <div style={{ marginTop: '4px', fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid var(--border-color)', paddingTop: '8px' }}>
                      <div>Total Mass: <span className="mono" style={{ fontWeight: 600 }}>{(totalCementitious + waterKg + coarseAggregateKg + fineAggregateKg + admixtureKg).toFixed(1)} kg/m³</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>SCM replacement ratio: <span className="mono" style={{ fontWeight: 700, color: scmRatio > 70 ? 'var(--warning-gold)' : 'var(--primary-emerald)' }}>{scmRatio.toFixed(1)}%</span></span>
                        <span>w/b Ratio: <span className="mono" style={{ fontWeight: 700, color: wbRatio > 0.45 ? 'var(--error-red)' : 'var(--primary-emerald)' }}>{wbRatio.toFixed(2)}</span></span>
                      </div>
                      {wbRatio > 0.45 && (
                        <div style={{ color: 'var(--error-red)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <AlertTriangle size={10} /> Structural Limit Warn: w/b ratio exceeds 0.45 threshold.
                        </div>
                      )}
                      {scmRatio > 70 && (
                        <div style={{ color: 'var(--warning-gold)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <AlertTriangle size={10} /> Strength Alert: GGBS/SCM ratio exceeds 70%. Verify early strength gain.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label text-sm">Cement Blend (OPC vs. GGBS Slag)</label>
                      <select value={cementBlend} onChange={(e) => setCementBlend(e.target.value)} className="form-control">
                        <option value="OPC">100% Portland Cement (OPC Baseline)</option>
                        <option value="30_GGBS">30% GGBS / 70% OPC Slag Replacement</option>
                        <option value="70_GGBS">70% GGBS / 30% OPC High-Volume Slag Blend</option>
                      </select>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-sm">Concrete Mixing Plant</label>
                    <select value={plantTypeConcrete} onChange={(e) => setPlantTypeConcrete(e.target.value)} className="form-control">
                      <option value="dry">Dry Batching Mixer</option>
                      <option value="wet">Wet Central Mix Plant (-5% GWP)</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-sm">Placement Schedule</label>
                    <select value={placementTime} onChange={(e) => setPlacementTime(e.target.value)} className="form-control">
                      <option value="Day">Day Pour (Direct Sun Heat)</option>
                      <option value="Night">Night Pour (Ambient Cooling Advantage)</option>
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Recycled Aggregate Replacement Ratio: <span className="mono">{recycledAggregateRatio * 100}%</span></label>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.05" 
                    value={recycledAggregateRatio} 
                    onChange={(e) => setRecycledAggregateRatio(parseFloat(e.target.value))} 
                    style={{ width: '100%' }}
                  />
                </div>

                {!useCustomMix && (
                  <div className="toggle-container" style={{ margin: 0 }}>
                    <span className="toggle-label text-sm">Carbon Curing Injection (CarbonCure Tech)</span>
                    <label className="toggle-switch">
                      <input 
                        type="checkbox" 
                        checked={carbonCuring} 
                        onChange={(e) => setCarbonCuring(e.target.checked)} 
                      />
                      <span className="toggle-slider"></span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Asphalt Sliders */}
            {mixCategory === 'asphalt' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Asphalt Compaction Temperature Type</label>
                  <select value={asphaltType} onChange={(e) => setAsphaltType(e.target.value)} className="form-control">
                    <option value="HMA">Hot Mix Asphalt (HMA baseline, 160°C)</option>
                    <option value="WMA">Warm Mix Asphalt (WMA, 120°C)</option>
                    <option value="CMA">Cold Mix Asphalt (CMA emulsion, 25°C)</option>
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Reclaimed Asphalt Pavement (RAP) Ratio: <span className="mono">{rapRatio * 100}%</span></label>
                  <input 
                    type="range" 
                    min="0" 
                    max="0.6" 
                    step="0.05" 
                    value={rapRatio} 
                    onChange={(e) => setRapRatio(parseFloat(e.target.value))} 
                    style={{ width: '100%' }}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Actual Laydown Temperature (°C): <span className="mono">{layTemp}°C</span></label>
                  <input 
                    type="number" 
                    value={layTemp} 
                    onChange={(e) => setLayTemp(parseFloat(e.target.value) || 0)} 
                    className="form-control"
                  />
                </div>
              </div>
            )}

            {/* Geotech Sliders */}
            {mixCategory === 'geotech' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Subgrade Soil Stabilization Method</label>
                  <select value={stabilizationType} onChange={(e) => setStabilizationType(e.target.value)} className="form-control">
                    <option value="lime">Hydrated Lime stabilization (Baseline GWP)</option>
                    <option value="ggbs">GGBS / Slag replacement stabilization</option>
                    <option value="geogrid">Tensar Polymeric Geogrids (Zero-Chemical Binder)</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-xs">Stabilization Area (m²)</label>
                    <input 
                      type="number" 
                      value={stabilizationArea} 
                      onChange={(e) => setStabilizationArea(parseFloat(e.target.value) || 0)} 
                      className="form-control text-sm"
                      style={{ padding: '6px' }}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-xs">Treatment Depth (m)</label>
                    <input 
                      type="number" 
                      value={stabilizationDepth} 
                      onChange={(e) => setStabilizationDepth(parseFloat(e.target.value) || 0)} 
                      className="form-control text-sm"
                      style={{ padding: '6px' }}
                    />
                  </div>
                </div>

                <div className="card-header" style={{ padding: '10px 0 6px 0', borderBottom: '1px solid var(--border-color)', margin: '8px 0 0 0' }}>
                  <span className="card-title" style={{ fontSize: '12px' }}>Dewatering Pump Logistics</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-xs">Total Pump Power (kW)</label>
                    <input 
                      type="number" 
                      value={dewateringPowerKw} 
                      onChange={(e) => setDewateringPowerKw(parseFloat(e.target.value) || 0)} 
                      className="form-control text-sm"
                      style={{ padding: '6px' }}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label text-xs">Duration (Days)</label>
                    <input 
                      type="number" 
                      value={dewateringDurationDays} 
                      onChange={(e) => setDewateringDurationDays(parseFloat(e.target.value) || 0)} 
                      className="form-control text-sm"
                      style={{ padding: '6px' }}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label text-sm">Pump Energy Source</label>
                  <select value={dewateringEnergySource} onChange={(e) => setDewateringEnergySource(e.target.value)} className="form-control">
                    <option value="diesel">Diesel Generator Grid (Scope 1, 2.68 kg CO2e/L)</option>
                    <option value="utility">UAE Electric Utility Grid (Scope 2, 0.41 kg CO2e/kWh)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Optimization Charts */}
          <div className="span-6" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {optResults && (
              <div className="card">
                <div className="card-header">
                  <span className="card-title">GWP Comparative Analysis (IPCC, GREET, DEFRA)</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '8px 0' }}>
                  {Object.keys(optResults.carbon_comparison).map((modelKey) => {
                    const comp = optResults.carbon_comparison[modelKey as keyof CarbonComparison];
                    const saved = comp.baseline - comp.optimized;
                    const savedPct = comp.baseline > 0 ? (saved / comp.baseline * 100) : 0;
                    
                    const maxVal = Math.max(comp.baseline, comp.optimized, 1.0);
                    const basePctWidth = (comp.baseline / maxVal) * 100;
                    const optPctWidth = (comp.optimized / maxVal) * 100;

                    return (
                      <div key={modelKey} style={{ fontSize: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', textTransform: 'uppercase', fontWeight: 700 }}>
                          <span className="mono">{modelKey} Method</span>
                          <span style={{ color: 'var(--primary-emerald)' }}>
                            Saved: {saved.toLocaleString(undefined, {maximumFractionDigits: 0})} kg CO2e ({savedPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', background: 'var(--bg-panel)', padding: '6px', borderRadius: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="mono" style={{ width: '60px', fontSize: '10px', color: 'var(--text-secondary)' }}>Baseline:</span>
                            <div style={{ flex: 1, height: '12px', backgroundColor: 'rgba(239, 68, 68, 0.2)', borderRadius: '2px', position: 'relative' }}>
                              <div style={{ width: `${basePctWidth}%`, height: '100%', backgroundColor: 'var(--error-red)', borderRadius: '2px' }}></div>
                            </div>
                            <span className="mono" style={{ width: '70px', textAlign: 'right', fontSize: '11px', fontWeight: 600 }}>{comp.baseline.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="mono" style={{ width: '60px', fontSize: '10px', color: 'var(--text-secondary)' }}>Optimized:</span>
                            <div style={{ flex: 1, height: '12px', backgroundColor: 'rgba(16, 185, 129, 0.2)', borderRadius: '2px', position: 'relative' }}>
                              <div style={{ width: `${optPctWidth}%`, height: '100%', backgroundColor: 'var(--primary-emerald)', borderRadius: '2px' }}></div>
                            </div>
                            <span className="mono" style={{ width: '70px', textAlign: 'right', fontSize: '11px', fontWeight: 600 }}>{comp.optimized.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Concrete Curing Diagnostics */}
            {mixCategory === 'concrete' && optResults?.concrete_results && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span className="card-title">Placement Diagnostics & Curing Risk</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', textAlign: 'center' }}>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Peak Core Temp</span>
                    <span style={{ fontSize: '18px', fontWeight: 700, color: optResults.concrete_results.peak_core_temp > 70 ? 'var(--error-red)' : 'var(--primary-emerald)' }}>
                      {optResults.concrete_results.peak_core_temp}°C
                    </span>
                  </div>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Thermal Cracking</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: optResults.concrete_results.thermal_cracking_risk === 'High' ? 'var(--error-red)' : optResults.concrete_results.thermal_cracking_risk === 'Medium' ? 'var(--warning-gold)' : 'var(--primary-emerald)' }}>
                      {optResults.concrete_results.thermal_cracking_risk} Risk
                    </span>
                  </div>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Shrinkage Evap</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: optResults.concrete_results.plastic_shrinkage_risk === 'High' ? 'var(--error-red)' : 'var(--primary-emerald)' }}>
                      {optResults.concrete_results.plastic_shrinkage_risk} Risk
                    </span>
                  </div>
                </div>

                <div>
                  <span className="form-label" style={{ fontSize: '11px', display: 'block', marginBottom: '6px' }}>Evaporation Suitability Log (24h GCC profile):</span>
                  <div style={{ display: 'flex', gap: '3px', overflowX: 'auto', paddingBottom: '6px' }}>
                    {optResults.concrete_results.hourly_profile.map((h, i) => (
                      <div 
                        key={i} 
                        style={{ 
                          minWidth: '50px', 
                          background: h.suitability === 'Optimal' ? 'rgba(16, 185, 129, 0.15)' : h.suitability === 'Caution' ? 'rgba(217, 119, 6, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid ' + (h.suitability === 'Optimal' ? 'var(--primary-emerald)' : h.suitability === 'Caution' ? 'var(--warning-gold)' : 'var(--error-red)'),
                          borderRadius: '3px', 
                          padding: '4px 2px', 
                          textAlign: 'center', 
                          fontSize: '9px',
                          color: h.suitability === 'Optimal' ? 'var(--primary-emerald)' : h.suitability === 'Caution' ? 'var(--warning-gold)' : 'var(--error-red)'
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>{h.hour}</div>
                        <div style={{ marginTop: '2px' }}>{h.temp}°C</div>
                        <div style={{ fontSize: '8px', opacity: 0.8 }}>{h.evaporation_rate.toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', fontSize: '11px' }}>
                  <span style={{ fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Execution Guidelines Checklist:</span>
                  {optResults.concrete_results.recommendations.map((rec, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', lineHeight: 1.4 }}>
                      <CheckCircle size={12} style={{ color: 'var(--primary-emerald)', flexShrink: 0, marginTop: '2px' }} />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Asphalt Planners */}
            {mixCategory === 'asphalt' && optResults?.asphalt_results && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span className="card-title">Asphalt Thermal Diagnostics</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', textAlign: 'center' }}>
                  <div style={{ background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '11px', display: 'block', marginBottom: '4px' }}>Compaction Window</span>
                    <span style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-blue)' }}>
                      {optResults.asphalt_results.rolling_window_mins} Mins
                    </span>
                  </div>
                  <div style={{ background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '11px', display: 'block', marginBottom: '4px' }}>Suitability Status</span>
                    <span style={{ fontSize: '20px', fontWeight: 700, color: optResults.asphalt_results.compaction_suitability === 'Optimal' ? 'var(--primary-emerald)' : 'var(--warning-gold)' }}>
                      {optResults.asphalt_results.compaction_suitability}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', fontSize: '11px' }}>
                  <span style={{ fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Execution Guidelines Checklist:</span>
                  {optResults.asphalt_results.recommendations.map((rec, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', lineHeight: 1.4 }}>
                      <CheckCircle size={12} style={{ color: 'var(--primary-emerald)', flexShrink: 0, marginTop: '2px' }} />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Geotech Planners */}
            {mixCategory === 'geotech' && optResults?.geotech_results && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span className="card-title">Geotechnical Calculations</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', textAlign: 'center' }}>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Subgrade Soil Mass</span>
                    <span style={{ fontSize: '15px', fontWeight: 700 }}>
                      {optResults.geotech_results.soil_mass_tonnes} t
                    </span>
                  </div>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Binder Required</span>
                    <span style={{ fontSize: '15px', fontWeight: 700 }}>
                      {optResults.geotech_results.binder_required_tonnes} t
                    </span>
                  </div>
                  <div style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span className="metric-label" style={{ fontSize: '10px', display: 'block', marginBottom: '4px' }}>Dewatering Fuel</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent-blue)' }}>
                      {optResults.geotech_results.dewatering_consumption} <span style={{ fontSize: '10px' }}>{optResults.geotech_results.dewatering_energy_unit}</span>
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--bg-panel)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', fontSize: '11px' }}>
                  <span style={{ fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Execution Guidelines Checklist:</span>
                  {optResults.geotech_results.recommendations.map((rec, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', lineHeight: 1.4 }}>
                      <CheckCircle size={12} style={{ color: 'var(--primary-emerald)', flexShrink: 0, marginTop: '2px' }} />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
