import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, ShieldCheck, Upload, AlertTriangle, CheckCircle, FileText, RefreshCw } from 'lucide-react';

interface EpdItem {
  id: string;
  material_key: string;
  name: string;
  manufacturer: string;
  registration_code: string;
  location: string;
  unit: string;
  gwp_ipcc: number;
  gwp_greet: number;
  gwp_defra: number;
  credit_alignment: string;
  standards: string;
  pdf_link: string;
}

export const EpdRegistryModule: React.FC = () => {
  const [epds, setEpds] = useState<EpdItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  // Panel navigation state: 'pdf' vs 'manual'
  const [ingestMode, setIngestMode] = useState<'pdf' | 'manual'>('pdf');

  // PDF Parser States
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [parsing, setParsing] = useState<boolean>(false);
  const [parseResult, setParseResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New EPD Manual Form State
  const [materialKey, setMaterialKey] = useState<string>("concrete");
  const [epdName, setEpdName] = useState<string>("");
  const [manufacturer, setManufacturer] = useState<string>("");
  const [regCode, setRegCode] = useState<string>("");
  const [unit, setUnit] = useState<string>("m3");
  const [gwpIpcc, setGwpIpcc] = useState<string>("150");
  const [pdfLink, setPdfLink] = useState<string>("https://environdec.com");

  const [formStatus, setFormStatus] = useState<{ type: 'success' | 'error' | null, message: string }>({ type: null, message: "" });
  const [submitting, setSubmitting] = useState<boolean>(false);

  const fetchEpds = async (query = "") => {
    setLoading(true);
    try {
      const url = query 
        ? `http://127.0.0.1:8000/api/epds/search?q=${encodeURIComponent(query)}`
        : 'http://127.0.0.1:8000/api/epds';
      
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setEpds(data);
      }
    } catch (err) {
      console.error("Failed to fetch EPD registry database:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEpds();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEpds(searchQuery);
  };

  // PDF Drag & Drop logic
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadEpdPdfFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      uploadEpdPdfFile(e.target.files[0]);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const uploadEpdPdfFile = async (file: File) => {
    if (file.type !== "application/pdf") {
      setFormStatus({ type: 'error', message: 'Only PDF documents are supported for layout parsing.' });
      return;
    }

    setParsing(true);
    setParseResult(null);
    setFormStatus({ type: null, message: "" });

    const activeProjId = localStorage.getItem("activeProjectId") || "sandbox";
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/epds/upload-pdf?project_id=${activeProjId}`, {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        setParseResult(data);
        setFormStatus({ type: 'success', message: 'EPD PDF parsed, validated against schema, and registered.' });
        fetchEpds(); // Refresh table
      } else {
        const err = await response.json();
        setFormStatus({ type: 'error', message: `Parse Failed: ${err.detail || 'Malformed EPD format.'}` });
      }
    } catch (err) {
      console.error(err);
      setFormStatus({ type: 'error', message: 'Network error connecting to PyMuPDF extraction host.' });
    } finally {
      setParsing(false);
    }
  };

  const handleRegisterEpd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!epdName || !manufacturer || !regCode) {
      setFormStatus({ type: 'error', message: 'Name, Manufacturer, and Registration Code are required.' });
      return;
    }

    setSubmitting(true);
    setFormStatus({ type: null, message: "" });

    try {
      const response = await fetch('http://127.0.0.1:8000/api/epds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          material_key: materialKey,
          name: epdName,
          manufacturer: manufacturer,
          registration_code: regCode,
          location: "Dubai, UAE",
          unit: unit,
          gwp_ipcc: parseFloat(gwpIpcc) || 0,
          gwp_greet: (parseFloat(gwpIpcc) || 0) * 1.2,
          gwp_defra: (parseFloat(gwpIpcc) || 0) * 1.15,
          credit_alignment: "Estidama SM-14, LEED MR",
          standards: "ISO 14025, EN 15804",
          pdf_link: pdfLink
        }),
      });

      if (response.ok) {
        setFormStatus({ type: 'success', message: 'EPD certificate written to datastore ledger.' });
        setEpdName("");
        setManufacturer("");
        setRegCode("");
        fetchEpds(); // refresh list
      } else {
        setFormStatus({ type: 'error', message: 'Failed to write EPD record.' });
      }
    } catch (err) {
      setFormStatus({ type: 'error', message: 'Error connecting to EPD API.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-grid">
      
      {/* Search Header and Panel Toggle */}
      <div className="span-12" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px', flex: 1, maxWidth: '400px' }}>
          <input 
            type="text" 
            placeholder="Search manufacturer, registration code or materials..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-control"
            style={{ padding: '6px 12px', fontSize: '12px' }}
          />
          <button type="submit" className="btn btn-primary" style={{ padding: '6px 12px' }}>
            <Search size={14} />
          </button>
        </form>

        <div className="toggle-container" style={{ margin: 0 }}>
          <button 
            className={`btn ${ingestMode === 'pdf' ? 'btn-primary' : ''}`}
            onClick={() => setIngestMode('pdf')}
            style={{ padding: '4px 10px', fontSize: '11px' }}
            type="button"
          >
            PDF Submittal Ingester
          </button>
          <button 
            className={`btn ${ingestMode === 'manual' ? 'btn-primary' : ''}`}
            onClick={() => setIngestMode('manual')}
            style={{ padding: '4px 10px', fontSize: '11px' }}
            type="button"
          >
            Manual EPD Entry
          </button>
        </div>
      </div>

      {/* LEFT COLUMN: EPD Ingestion Panels */}
      <div className="span-4" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {ingestMode === 'pdf' ? (
          /* PDF SUBMITTAL PARSER WIDGET */
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
              <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Upload size={16} /> EPD PDF Submittal Parser
              </span>
            </div>
            
            <div 
              className={`upload-zone ${dragActive ? 'active' : ''}`}
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
              style={{ padding: '36px 16px', borderStyle: 'dashed', textAlign: 'center', cursor: 'pointer' }}
            >
              <FileText className="upload-icon" size={32} style={{ marginBottom: '8px', color: 'var(--accent-blue)' }} />
              <span style={{ fontSize: '12px', fontWeight: 700, display: 'block' }}>Drag & Drop Manufacturer EPD PDF</span>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px', display: 'block' }}>
                Conforming to ISO 14025 / EN 15804
              </span>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="file-input" 
                accept=".pdf" 
                onChange={handleFileChange}
                disabled={parsing}
                style={{ display: 'none' }}
              />
            </div>

            {parsing && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--accent-blue)', fontSize: '11px', padding: '10px' }}>
                <RefreshCw className="spinner animate-spin" size={14} />
                <span>Running PyMuPDF Layout Parsing & Regex mapping...</span>
              </div>
            )}

            {/* Extracted results display */}
            {parseResult && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: 'var(--bg-panel)', padding: '12px', borderRadius: '4px', border: '1px solid var(--border-color)', fontSize: '11.5px' }}>
                <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Parsed EPD Metadata:</span>
                <div>
                  <strong>Product:</strong> {parseResult.epd.name}
                </div>
                <div>
                  <strong>Manufacturer:</strong> {parseResult.epd.manufacturer}
                </div>
                <div>
                  <strong>Reg Code:</strong> <span className="mono font-bold" style={{ color: 'var(--accent-blue)' }}>{parseResult.epd.registration_code}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '6px', marginTop: '4px' }}>
                  <span>Unit: <strong className="mono">{parseResult.epd.unit}</strong></span>
                  <span>GWP (A1-A3): <strong className="mono">{parseResult.epd.gwp_ipcc.toFixed(2)}</strong> kg CO₂e</span>
                </div>

                {/* Compliance threshold indicator */}
                <div style={{ 
                  marginTop: '8px', 
                  padding: '8px 10px', 
                  borderRadius: '4px', 
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '6px',
                  background: parseResult.compliance_risk ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid ' + (parseResult.compliance_risk ? 'var(--error-red)' : 'var(--primary-emerald)'),
                  color: parseResult.compliance_risk ? 'var(--error-red)' : 'var(--primary-emerald)'
                }}>
                  {parseResult.compliance_risk ? (
                    <>
                      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '1px' }} />
                      <span>{parseResult.risk_message}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={14} style={{ flexShrink: 0, marginTop: '1px' }} />
                      <span>{parseResult.risk_message}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            {formStatus.type && (
              <div style={{ padding: '8px 10px', borderRadius: '4px', fontSize: '11px', backgroundColor: formStatus.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: '1px solid ' + (formStatus.type === 'success' ? 'var(--primary-emerald)' : 'var(--error-red)'), color: formStatus.type === 'success' ? 'var(--primary-emerald)' : 'var(--error-red)' }}>
                {formStatus.message}
              </div>
            )}
          </div>
        ) : (
          /* MANUAL ENTRY FORM */
          <div className="card">
            <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)' }}>
              <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Plus size={16} /> Register Custom EPD
              </span>
            </div>

            <form onSubmit={handleRegisterEpd} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              <div className="form-group">
                <label className="form-label text-xs">Material Category</label>
                <select value={materialKey} onChange={(e) => setMaterialKey(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }}>
                  <option value="concrete">Concrete Mixes</option>
                  <option value="steel">Structural Steel Rebar</option>
                  <option value="asphalt">Asphalt Pavement</option>
                  <option value="gfrp_rebar">GFRP Composite Rebar</option>
                  <option value="soil_stabilizer">Subgrade Soil Stabilizer</option>
                  <option value="other">Other Material</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label text-xs">Product Name</label>
                <input type="text" value={epdName} onChange={(e) => setEpdName(e.target.value)} placeholder="e.g. Vertua Low Carbon Concrete" className="form-control text-xs" style={{ padding: '4px' }} />
              </div>

              <div className="form-group">
                <label className="form-label text-xs">Manufacturer</label>
                <input type="text" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="e.g. CEMEX UAE" className="form-control text-xs" style={{ padding: '4px' }} />
              </div>

              <div className="form-group">
                <label className="form-label text-xs">Registration Code</label>
                <input type="text" value={regCode} onChange={(e) => setRegCode(e.target.value)} placeholder="e.g. S-P-04423" className="form-control text-xs" style={{ padding: '4px' }} />
              </div>

              <div className="form-group">
                <label className="form-label text-xs">Declared Functional Unit</label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }}>
                  <option value="m3">m³ (Concrete/Blockwork)</option>
                  <option value="kg">kg (Steel/GFRP/Insulation)</option>
                  <option value="tonne">tonne (Asphalt)</option>
                  <option value="m2">m² (Geogrids/Glazing)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label text-xs">GWP IPCC Tier 1 (kg CO2e/unit)</label>
                <input type="number" step="0.01" value={gwpIpcc} onChange={(e) => setGwpIpcc(e.target.value)} className="form-control text-xs" style={{ padding: '4px' }} />
              </div>

              <div className="form-group">
                <label className="form-label text-xs">EPD Verification PDF Certificate URL</label>
                <input type="text" value={pdfLink} onChange={(e) => setPdfLink(e.target.value)} placeholder="https://" className="form-control text-xs" style={{ padding: '4px' }} />
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '6px', fontSize: '11px', marginTop: '6px' }} disabled={submitting}>
                {submitting ? "Writing ledger..." : "Register Certificate"}
              </button>

              {formStatus.type && (
                <div style={{ padding: '8px 10px', borderRadius: '4px', fontSize: '11px', backgroundColor: formStatus.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: '1px solid ' + (formStatus.type === 'success' ? 'var(--primary-emerald)' : 'var(--error-red)'), color: formStatus.type === 'success' ? 'var(--primary-emerald)' : 'var(--error-red)' }}>
                  {formStatus.message}
                </div>
              )}
            </form>
          </div>
        )}

        {/* Verification Standards Guide */}
        <div className="card" style={{ padding: '12px' }}>
          <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)', marginBottom: '8px' }}>
            <span className="card-title" style={{ fontSize: '12px' }}><ShieldCheck size={12} style={{ display: 'inline', marginRight: '4px', color: 'var(--primary-emerald)' }} /> Standards Guide</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px', lineHeight: 1.3, color: 'var(--text-secondary)' }}>
            <div>
              <strong>ISO 14025 (Type III EPDs)</strong>
              <p style={{ margin: '1px 0 0 0', fontSize: '10px' }}>Requires independent validation of LCI databases and carbon models.</p>
            </div>
            <div>
              <strong>EN 15804 Standard</strong>
              <p style={{ margin: '1px 0 0 0', fontSize: '10px' }}>Standardizes reporting categories, specifically GWP raw material stage A1-A3.</p>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: EPD Registry Table (span-8) */}
      <div className="span-8 card">
        <div className="card-header">
          <span className="card-title">Environmental Product Declarations (EPD) Registry</span>
          {loading && <span style={{ fontSize: '11px', color: 'var(--accent-blue)', fontWeight: 600 }}>Querying database...</span>}
        </div>
        <div className="card-subtitle">
          Third-party verified Type III Environmental Product Declarations (EPDs) conforming to **ISO 14025** and **EN 15804** frameworks.
        </div>

        <div className="table-wrapper" style={{ maxHeight: '450px', overflowY: 'auto' }}>
          <table className="data-table" style={{ fontSize: '11px' }}>
            <thead>
              <tr>
                <th>Registration Code</th>
                <th>Manufacturer / Sourcing</th>
                <th>Product Name</th>
                <th style={{ textAlign: 'center' }}>Unit</th>
                <th style={{ textAlign: 'right' }}>IPCC (kg)</th>
                <th style={{ textAlign: 'right' }}>GREET (kg)</th>
                <th style={{ textAlign: 'right' }}>DEFRA (kg)</th>
                <th style={{ textAlign: 'center' }}>Standard certificate</th>
              </tr>
            </thead>
            <tbody>
              {epds.map((epd) => (
                <tr key={epd.id}>
                  <td className="mono" style={{ fontWeight: 700, color: 'var(--accent-blue)' }}>
                    <a href={epd.pdf_link} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                      {epd.registration_code}
                    </a>
                  </td>
                  <td>
                    <div><strong>{epd.manufacturer}</strong></div>
                    <div style={{ fontSize: '9.5px', color: 'var(--text-tertiary)' }}>{epd.location}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{epd.name}</td>
                  <td className="mono" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>{epd.unit}</td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 600 }}>{epd.gwp_ipcc.toFixed(1)}</td>
                  <td className="mono" style={{ textAlign: 'right', color: 'var(--accent-blue)' }}>{epd.gwp_greet.toFixed(1)}</td>
                  <td className="mono" style={{ textAlign: 'right', color: 'var(--warning-gold)' }}>{epd.gwp_defra.toFixed(1)}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }} title={epd.credit_alignment}>
                      {epd.standards}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
