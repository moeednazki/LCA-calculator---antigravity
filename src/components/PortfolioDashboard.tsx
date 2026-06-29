import React, { useState, useEffect, useRef } from 'react';
import { Shield, Trash2, Upload, AlertCircle, RefreshCw, ClipboardList, Plus, Check, FileText } from 'lucide-react';

export interface ProjectItem {
  id: string;
  name: string;
  location: string;
  project_type: string;
  standard: string;
  status: string;
  baseline_cost: number;
  optimized_cost: number;
  baseline_carbon: number;
  optimized_carbon: number;
  carbon_saved: number;
  created_at: string;
}

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  date: string;
  summary: string;
  category: string;
}

interface DbConfig {
  firebase_active: boolean;
  project_id: string;
  local_fallback: boolean;
}

interface PortfolioDashboardProps {
  projects: ProjectItem[];
  setProjects: React.Dispatch<React.SetStateAction<ProjectItem[]>>;
  fetchProjects: () => Promise<void>;
  dbConfig: DbConfig | null;
  setDbConfig: React.Dispatch<React.SetStateAction<DbConfig | null>>;
  fetchDbConfig: () => Promise<void>;
  activeProject: ProjectItem | null;
  setActiveProject: (proj: ProjectItem | null) => void;
  // Functional Unit
  functionalUnit: string;
  setFunctionalUnit: (unit: string) => void;
}

export const PortfolioDashboard: React.FC<PortfolioDashboardProps> = ({
  projects,
  setProjects,
  fetchProjects,
  dbConfig,
  setDbConfig,
  fetchDbConfig,
  activeProject,
  setActiveProject,
  functionalUnit,
  setFunctionalUnit
}) => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [errorConfig, setErrorConfig] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New Project Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjLocation, setNewProjLocation] = useState("dubai");
  const [newProjType, setNewProjType] = useState("building");
  const [newProjStandard, setNewProjStandard] = useState("CSI");
  const [creatingProj, setCreatingProj] = useState(false);
  const [errorProj, setErrorProj] = useState<string | null>(null);

  useEffect(() => {
    fetchProjects();
    fetchDbConfig();
    fetchNews();
  }, []);

  const fetchNews = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/news');
      if (response.ok) {
        const data = await response.json();
        setNews(data);
      }
    } catch (err) {
      console.error("Failed to fetch news feed:", err);
    }
  };

  const handleConfigUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setLoadingConfig(true);
      setErrorConfig(null);
      
      const formData = new FormData();
      formData.append("file", file);

      try {
        const response = await fetch('http://127.0.0.1:8000/api/database/config', {
          method: 'POST',
          body: formData
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.detail || "Failed to configure database.");
        }

        const data = await response.json();
        setDbConfig(data);
        fetchProjects();
      } catch (err: any) {
        setErrorConfig(err.message || "An error occurred during upload.");
      } finally {
        setLoadingConfig(false);
      }
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName || !newProjName.trim()) {
      setErrorProj("Project name is required.");
      return;
    }

    setCreatingProj(true);
    setErrorProj(null);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjName.trim(),
          location: newProjLocation,
          project_type: newProjType,
          standard: newProjStandard,
          status: "Active",
          baseline_cost: 0,
          optimized_cost: 0,
          baseline_carbon: 0,
          optimized_carbon: 0,
          carbon_saved: 0
        })
      });

      if (!response.ok) {
        throw new Error("Failed to create new project.");
      }

      const newProj = await response.json();
      setProjects(prev => [newProj, ...prev]);
      setActiveProject(newProj);
      setNewProjName("");
      setShowAddForm(false);
    } catch (err: any) {
      setErrorProj(err.message || "An error occurred during project creation.");
    } finally {
      setCreatingProj(false);
    }
  };

  const deleteProject = async (projId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Confirm deletion of this project record?")) {
      try {
        const response = await fetch(`http://127.0.0.1:8000/api/projects/${projId}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          setProjects(prev => prev.filter(p => p.id !== projId));
          if (activeProject?.id === projId) {
            setActiveProject(null);
          }
        }
      } catch (err) {
        console.error("Failed to delete project:", err);
      }
    }
  };

  // Aggregated Stats
  const activeProjectsCount = projects.filter(p => p.status === 'Active').length;
  const completedProjectsCount = projects.filter(p => p.status === 'Completed').length;
  const totalCarbonSavedKg = projects.reduce((acc, p) => acc + p.carbon_saved, 0);
  const totalCarbonSavedT = totalCarbonSavedKg / 1000.0;
  const totalCapExSaved = projects.reduce((acc, p) => acc + (p.baseline_cost - p.optimized_cost), 0);
  const totalOffsetCreditValueAED = totalCarbonSavedT * 110.0;

  return (
    <div className="dashboard-grid">
      
      {/* Portfolio Aggregated Stats */}
      <div className="span-12 metrics-row" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: '8px' }}>
        <div className="metric-card accent-emerald">
          <span className="metric-label">Aggregated Carbon Savings</span>
          <span className="metric-value">{totalCarbonSavedT.toFixed(1)} tCO2e</span>
          <span className="metric-delta positive">Portfolio Savings</span>
        </div>

        <div className="metric-card accent-blue">
          <span className="metric-label">Monetized Offsets</span>
          <span className="metric-value">AED {totalOffsetCreditValueAED.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          <span className="metric-delta positive" style={{ color: 'var(--accent-blue)' }}>@ AED 110 / Tonne</span>
        </div>

        <div className="metric-card">
          <span className="metric-label">CapEx Savings / Premium</span>
          <span className="metric-value" style={{ color: totalCapExSaved >= 0 ? 'var(--primary-emerald)' : 'var(--warning-gold)' }}>
            AED {Math.abs(totalCapExSaved).toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span className={`metric-delta ${totalCapExSaved >= 0 ? 'positive' : 'negative'}`}>
            {totalCapExSaved >= 0 ? "Portfolio Cost Saving" : "Portfolio Green Premium"}
          </span>
        </div>

        <div className="metric-card">
          <span className="metric-label">Active / Completed</span>
          <span className="metric-value">{activeProjectsCount} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>active</span> / {completedProjectsCount} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>done</span></span>
          <span className="metric-delta neutral">Project Inventory</span>
        </div>
      </div>

      {/* ISO 14040 Goal & Scope Definer */}
      <div className="span-12 card" style={{ padding: '20px', borderLeft: '4px solid var(--primary-emerald)', background: 'var(--bg-secondary)' }}>
        <div className="card-header" style={{ marginBottom: '12px' }}>
          <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--primary-emerald)' }} />
            Phase 1: Goal & Scope Definition (ISO 14040)
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">System Boundary Definition</label>
            <div className="mono" style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Cradle-to-Grave (Modules A1-C4) + Module D Offset Benefits (EN 15978 compliant)
            </div>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">LCA Functional Unit Definition</label>
            <input 
              type="text" 
              value={functionalUnit} 
              onChange={(e) => setFunctionalUnit(e.target.value)}
              placeholder="e.g. 1 m3 of Concrete structure over a 50-year service lifecycle" 
              className="form-control"
              style={{ fontSize: '13px' }}
            />
            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px', display: 'block' }}>
              Standardizes all comparative GWP calculations.
            </span>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Target Standards Mapped</label>
            <div className="mono" style={{ background: 'var(--bg-panel)', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Estidama Pearl Rating, Dubai Al Sa'fat, LEED v4.1 Material Credits
            </div>
          </div>
        </div>
      </div>

      {/* Active Project Banner */}
      {activeProject && (
        <div className="span-12" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--primary-emerald-glow)', border: '1px solid var(--primary-emerald)', borderRadius: 'var(--radius-sm)', color: 'var(--primary-emerald)', fontSize: '13px' }}>
          <span>
            <strong>Active Project Session:</strong> {activeProject.name} | Type: <span style={{ textTransform: 'capitalize' }}>{activeProject.project_type}</span> | Location: <span style={{ textTransform: 'capitalize' }}>{activeProject.location.replace("_", " ")}</span> | Standard: {activeProject.standard}
          </span>
          <button 
            type="button" 
            className="btn" 
            style={{ padding: '2px 8px', fontSize: '11px', borderColor: 'var(--primary-emerald)', color: 'var(--primary-emerald)', background: 'transparent' }}
            onClick={() => setActiveProject(null)}
          >
            Deselect
          </button>
        </div>
      )}

      {/* Project Setup Form */}
      {showAddForm && (
        <div className="span-12 card" style={{ padding: '20px', borderLeft: '4px solid var(--accent-blue)', background: 'var(--bg-secondary)' }}>
          <div className="card-header" style={{ marginBottom: '16px' }}>
            <span className="card-title">Setup New Construction Project</span>
          </div>
          <form onSubmit={handleCreateProject} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Project Name</label>
              <input 
                type="text" 
                placeholder="e.g. Al Maktoum Bridge Widening" 
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                className="form-control"
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Project Type</label>
              <select value={newProjType} onChange={(e) => setNewProjType(e.target.value)} className="form-control">
                <option value="building">Building Construction (RCC/PCC)</option>
                <option value="pavement">Highway Pavement / Roads</option>
                <option value="bridge">Bridges & Marine Structures</option>
                <option value="miscellaneous">Miscellaneous / Combined Infrastructure</option>
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Location (Standards Target)</label>
              <select value={newProjLocation} onChange={(e) => setNewProjLocation(e.target.value)} className="form-control">
                <option value="dubai">Dubai, UAE (Al Sa'fat)</option>
                <option value="abu_dhabi">Abu Dhabi, UAE (Estidama PBRS)</option>
                <option value="global">Global Jurisdiction (LEED v4.1)</option>
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Classification Standard</label>
              <select value={newProjStandard} onChange={(e) => setNewProjStandard(e.target.value)} className="form-control">
                <option value="CSI">CSI MasterFormat (6-Digit)</option>
                <option value="CESMM4">CESMM4 Civil Engineering Standard</option>
              </select>
            </div>

            <div className="span-4" style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="button" className="btn" onClick={() => setShowAddForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={creatingProj}>
                {creatingProj ? "Setting up..." : "Create Project"}
              </button>
            </div>

            {errorProj && (
              <div className="span-4" style={{ padding: '8px 10px', borderRadius: '4px', fontSize: '12px', backgroundColor: 'var(--error-red-glow)', border: '1px solid var(--error-red)', color: 'var(--error-red)' }}>
                {errorProj}
              </div>
            )}
          </form>
        </div>
      )}

      {/* Projects Inventory Table */}
      <div className="span-8 card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="card-title">Project Inventory Portfolio</span>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Select a project from the list below to activate its specific calculation panels.
            </div>
          </div>
          {!showAddForm && (
            <button 
              type="button" 
              className="btn btn-primary"
              style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              onClick={() => setShowAddForm(true)}
            >
              <Plus size={14} /> Create Project
            </button>
          )}
        </div>

        {projects.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '40px 20px', color: 'var(--text-tertiary)' }}>
            <ClipboardList size={48} style={{ marginBottom: '16px', color: 'var(--text-tertiary)' }} />
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)' }}>No Projects Configured</span>
            <span style={{ fontSize: '12px', marginTop: '4px', textAlign: 'center' }}>
              Click "Create Project" above to define a new project and initialize its GWP tracking metrics.
            </span>
          </div>
        ) : (
          <div className="table-wrapper" style={{ margin: 0, maxHeight: '380px', overflowY: 'auto' }}>
            <table className="data-table" style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ width: '30px' }}>Active</th>
                  <th>Project Name</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th style={{ textAlign: 'center' }}>Standard</th>
                  <th style={{ textAlign: 'right' }}>Saved (t)</th>
                  <th style={{ textAlign: 'right' }}>CapEx Delta</th>
                  <th style={{ width: '40px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((proj) => {
                  const savedCost = proj.baseline_cost - proj.optimized_cost;
                  const isActive = activeProject?.id === proj.id;
                  return (
                    <tr 
                      key={proj.id} 
                      onClick={() => setActiveProject(proj)}
                      style={{ cursor: 'pointer', backgroundColor: isActive ? 'rgba(16, 185, 129, 0.05)' : 'inherit' }}
                    >
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: '1px solid ' + (isActive ? 'var(--primary-emerald)' : 'var(--border-color)'), display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', background: isActive ? 'var(--primary-emerald)' : 'transparent' }}>
                          {isActive && <Check size={10} style={{ color: '#000', strokeWidth: 3 }} />}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: isActive ? 'var(--primary-emerald)' : 'inherit' }}>{proj.name}</td>
                      <td style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>{proj.project_type}</td>
                      <td style={{ textTransform: 'capitalize' }}>{proj.location.replace("_", " ")}</td>
                      <td className="mono" style={{ textAlign: 'center' }}>{proj.standard}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--primary-emerald)' }}>
                        {(proj.carbon_saved / 1000.0).toFixed(1)} t
                      </td>
                      <td style={{ textAlign: 'right', color: savedCost >= 0 ? 'var(--primary-emerald)' : 'var(--warning-gold)' }}>
                        {savedCost >= 0 ? "" : "+"}AED {Math.abs(savedCost).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          className="btn" 
                          style={{ padding: '4px 8px', borderColor: 'transparent', color: 'var(--text-tertiary)' }}
                          onClick={(e) => deleteProject(proj.id, e)}
                          type="button"
                          title="Delete Project"
                        >
                          <Trash2 size={14} style={{ color: 'var(--error-red)' }} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right Column: Database Config + News Feed */}
      <div className="span-4" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* Firebase Config Card */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">NoSQL Database Connection</span>
          </div>
          
          {dbConfig && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', background: dbConfig.firebase_active ? 'var(--primary-emerald-glow)' : 'var(--warning-gold-glow)', border: '1px solid ' + (dbConfig.firebase_active ? 'rgba(16, 185, 129, 0.3)' : 'rgba(217, 119, 6, 0.3)'), borderRadius: 'var(--radius-sm)', color: dbConfig.firebase_active ? 'var(--primary-emerald)' : 'var(--warning-gold)' }}>
                {dbConfig.firebase_active ? <Shield size={16} /> : <AlertCircle size={16} />}
                <span style={{ fontSize: '13px', fontWeight: 700 }}>
                  {dbConfig.firebase_active ? "Firebase Active" : "Local Database Mode"}
                </span>
              </div>
              
              <div className="mono" style={{ marginTop: '10px', fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div>Firestore Project: {dbConfig.project_id || "None"}</div>
                <div>Storage Mode: {dbConfig.local_fallback ? "Local projects.json File" : "Google Cloud NoSQL"}</div>
              </div>
            </div>
          )}

          {/* Upload Widget */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '12px' }}>Configure NoSQL Database</label>
            <div 
              className="upload-zone" 
              style={{ padding: '16px', borderStyle: 'dashed', minHeight: '90px' }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={18} style={{ color: 'var(--text-secondary)' }} />
              <span style={{ fontSize: '11px', fontWeight: 600 }}>Upload serviceAccountKey.json</span>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="file-input" 
                accept=".json"
                onChange={handleConfigUpload}
                disabled={loadingConfig}
              />
            </div>
            
            {loadingConfig && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--accent-blue)', marginTop: '8px' }}>
                <RefreshCw className="spinner" size={12} style={{ animation: 'spin 2s linear infinite' }} />
                <span>Testing connection parameters...</span>
              </div>
            )}
            
            {errorConfig && (
              <div style={{ padding: '6px 8px', background: 'var(--error-red-glow)', border: '1px solid var(--error-red)', color: 'var(--error-red)', borderRadius: 'var(--radius-sm)', fontSize: '11px', marginTop: '8px' }}>
                {errorConfig}
              </div>
            )}
          </div>
        </div>

        {/* Curated GCC Green News Feed */}
        <div className="card" style={{ flex: 1 }}>
          <div className="card-header">
            <span className="card-title">Gulf Policy & Carbon Offset Briefing</span>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', maxHeight: '270px', paddingRight: '4px' }}>
            {news.map((item) => (
              <div key={item.id} style={{ paddingBottom: '12px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                  <span className="mono" style={{ fontSize: '10px', color: item.category === 'Policy' ? 'var(--primary-emerald)' : item.category === 'Offset' ? 'var(--accent-blue)' : 'var(--warning-gold)', background: item.category === 'Policy' ? 'var(--primary-emerald-glow)' : item.category === 'Offset' ? 'var(--accent-blue-glow)' : 'var(--warning-gold-glow)', padding: '2px 6px', borderRadius: '2px', fontWeight: 700 }}>
                    {item.category}
                  </span>
                  <span className="mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{item.date}</span>
                </div>
                <h4 style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', lineHeight: 1.3 }}>
                  {item.title}
                </h4>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {item.summary}
                </p>
                <div style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px', fontWeight: 600 }}>
                  Source: {item.source}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      <style>{`
        .spinner {
          animation: spin 2s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
