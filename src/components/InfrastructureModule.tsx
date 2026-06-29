import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, RefreshCw, AlertTriangle, Eye, Plus, Trash2 } from 'lucide-react';
import type { SubstitutionItem } from './ProcurementModule';

interface InfrastructureModuleProps {
  items: SubstitutionItem[];
  setItems: React.Dispatch<React.SetStateAction<SubstitutionItem[]>>;
  standardActive: string;
  setStandardActive: (std: string) => void;
  onParsed: (data: any) => void;
}

export const InfrastructureModule: React.FC<InfrastructureModuleProps> = ({
  items,
  setItems,
  standardActive,
  setStandardActive,
  onParsed
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedItemDetails, setSelectedItemDetails] = useState<SubstitutionItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manual Item Form States
  const [manualCode, setManualCode] = useState("");
  const [manualDesc, setManualDesc] = useState("");
  const [manualMat, setManualMat] = useState("concrete");
  const [manualQty, setManualQty] = useState<number>(0);
  const [manualUnit, setManualUnit] = useState("m3");
  const [manualRate, setManualRate] = useState<number>(0);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const uploadFileToServer = async (file: File) => {
    setLoading(true);
    setErrorMsg(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/procurement/analyze?standard=${standardActive}&project_type=pavement`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to analyze BOQ file.");
      }

      const data = await response.json();
      onParsed(data);
    } catch (err: any) {
      setErrorMsg(err.message || "An error occurred while uploading the file.");
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFileToServer(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      uploadFileToServer(e.target.files[0]);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const loadSampleBOQ = () => {
    let csvContent = "";
    if (standardActive === "CSI") {
      csvContent = 
        "Code,Description,Unit,Quantity,Rate\n" +
        "31 32 00,Hydrated Lime subgrade stabilization base course,tonne,150,220\n" +
        "32 12 16,Superpave Hot Mix Asphalt (HMA) binder course,tonne,3400,280\n" +
        "03 30 00,Ready-mix Concrete C40/50 for bridge deck casting,m3,1200,320\n" +
        "03 21 00,Epoxy Coated Steel Rebars (corrosion protected),kg,98000,3.4\n" +
        "31 23 19,Excavation dewatering electric pump power operation,kWh,84000,0.45\n";
    } else {
      csvContent = 
        "Code,Description,Unit,Quantity,Rate\n" +
        "D 2 1,Lime stabilization processing for subgrade preparation,t,150,220\n" +
        "Q 1 1,Warm Mix Asphalt (WMA) overlay binder course,t,3400,280\n" +
        "F 5 1,Concrete Class C40/50 ready-mix for bridge piers,m3,1200,320\n" +
        "G 1 1,Reinforcing steel rebars for concrete columns,kg,98000,3.4\n" +
        "A 3 1,Continuous site excavation dewatering pump power,kWh,84000,0.45\n";
    }

    const blob = new Blob([csvContent], { type: "text/csv" });
    const file = new File([blob], `sample_${standardActive.toLowerCase()}_boq.csv`, { type: "text/csv" });
    uploadFileToServer(file);
  };

  const handleAddManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode || !manualDesc || manualQty <= 0 || manualRate <= 0) {
      alert("Please fill out all manual entry inputs with valid positive numbers.");
      return;
    }

    // Default Ecoinvent v3.10 baseline coefficients
    let f_ipcc_b = 0, f_ipcc_o = 0;
    let f_greet_b = 0, f_greet_o = 0;
    let f_defra_b = 0, f_defra_o = 0;
    let cost_mult = 1.0;

    if (manualMat === 'concrete') {
      f_ipcc_b = 350.0; f_ipcc_o = 112.0;
      f_greet_b = 413.0; f_greet_o = 132.0;
      f_defra_b = 402.5; f_defra_o = 128.8;
      cost_mult = 0.98;
    } else if (manualMat === 'rebar_steel') {
      f_ipcc_b = 2.20; f_ipcc_o = 0.70;
      f_greet_b = 2.68; f_greet_o = 0.85;
      f_defra_b = 2.46; f_defra_o = 0.78;
      cost_mult = 1.05;
    } else if (manualMat === 'gfrp_rebar') {
      f_ipcc_b = 2.20; f_ipcc_o = 0.30;
      f_greet_b = 2.68; f_greet_o = 0.35;
      f_defra_b = 2.46; f_defra_o = 0.33;
      cost_mult = 1.45;
    } else if (manualMat === 'structural_steel') {
      f_ipcc_b = 2.20; f_ipcc_o = 0.90;
      f_greet_b = 2.68; f_greet_o = 1.10;
      f_defra_b = 2.46; f_defra_o = 1.01;
      cost_mult = 1.08;
    } else if (manualMat === 'asphalt_hma') {
      f_ipcc_b = 75.0; f_ipcc_o = 52.0;
      f_greet_b = 93.75; f_greet_o = 65.0;
      f_defra_b = 88.50; f_defra_o = 61.36;
      cost_mult = 0.95;
    } else if (manualMat === 'asphalt_wma') {
      f_ipcc_b = 75.0; f_ipcc_o = 42.0;
      f_greet_b = 93.75; f_greet_o = 52.50;
      f_defra_b = 88.50; f_defra_o = 49.56;
      cost_mult = 0.98;
    } else if (manualMat === 'asphalt_cma') {
      f_ipcc_b = 75.0; f_ipcc_o = 20.0;
      f_greet_b = 93.75; f_greet_o = 25.00;
      f_defra_b = 88.50; f_defra_o = 23.60;
      cost_mult = 0.92;
    } else if (manualMat === 'soil_stabilizer') {
      f_ipcc_b = 1.10; f_ipcc_o = 0.44;
      f_greet_b = 1.32; f_greet_o = 0.53;
      f_defra_b = 1.23; f_defra_o = 0.49;
      cost_mult = 0.90;
    } else if (manualMat === 'soil_geogrid') {
      f_ipcc_b = 22.0; f_ipcc_o = 3.00;
      f_greet_b = 26.4; f_greet_o = 3.45;
      f_defra_b = 24.6; f_defra_o = 3.30;
      cost_mult = 0.75;
    } else if (manualMat === 'dewatering_fuel') {
      f_ipcc_b = 2.68; f_ipcc_o = 2.68;
      f_greet_b = 3.27; f_greet_o = 3.27;
      f_defra_b = 3.29; f_defra_o = 3.29;
      cost_mult = 1.0;
    } else if (manualMat === 'dewatering_electric') {
      f_ipcc_b = 0.41; f_ipcc_o = 0.41;
      f_greet_b = 0.48; f_greet_o = 0.48;
      f_defra_b = 0.48; f_defra_o = 0.48;
      cost_mult = 1.0;
    }

    const newItem: SubstitutionItem = {
      id: `item_manual_${Date.now()}`,
      code: manualCode,
      description: manualDesc,
      material: manualMat,
      quantity: manualQty,
      unit: manualUnit,
      baseline_rate: manualRate,
      optimized_rate: manualRate * cost_mult,
      baseline_amount: manualQty * manualRate,
      optimized_amount: manualQty * manualRate * cost_mult,
      baseline_carbon: manualQty * f_ipcc_b,
      optimized_carbon: manualQty * f_ipcc_o,
      baseline_carbon_ipcc: manualQty * f_ipcc_b,
      optimized_carbon_ipcc: manualQty * f_ipcc_o,
      baseline_carbon_greet: manualQty * f_greet_b,
      optimized_carbon_greet: manualQty * f_greet_o,
      baseline_carbon_defra: manualQty * f_defra_b,
      optimized_carbon_defra: manualQty * f_defra_o,
      substituted: true,
      risk_level: "Low",
      risk_explanation: "Manually entered custom material details.",
      code_valid: true
    };

    setItems(prev => [newItem, ...prev]);
    
    // Clear inputs
    setManualCode("");
    setManualDesc("");
    setManualQty(0);
    setManualRate(0);
  };

  const deleteItem = (itemId: string) => {
    setItems(prev => prev.filter(item => item.id !== itemId));
  };

  const toggleItemSubstitution = (itemId: string) => {
    setItems(prevItems => 
      prevItems.map(item => {
        if (item.id === itemId) {
          return { ...item, substituted: !item.substituted };
        }
        return item;
      })
    );
  };

  const activeBaselineCost = items.reduce((acc, item) => acc + item.baseline_amount, 0);
  const activeOptimizedCost = items.reduce((acc, item) => 
    acc + (item.substituted ? item.optimized_amount : item.baseline_amount), 0
  );

  const activeBaselineIPCC = items.reduce((acc, item) => acc + item.baseline_carbon_ipcc, 0);
  const activeOptimizedIPCC = items.reduce((acc, item) => 
    acc + (item.substituted ? item.optimized_carbon_ipcc : item.baseline_carbon_ipcc), 0
  );
  const activeBaselineGREET = items.reduce((acc, item) => acc + item.baseline_carbon_greet, 0);
  const activeOptimizedGREET = items.reduce((acc, item) => 
    acc + (item.substituted ? item.optimized_carbon_greet : item.baseline_carbon_greet), 0
  );
  const activeBaselineDEFRA = items.reduce((acc, item) => acc + item.baseline_carbon_defra, 0);
  const activeOptimizedDEFRA = items.reduce((acc, item) => 
    acc + (item.substituted ? item.optimized_carbon_defra : item.baseline_carbon_defra), 0
  );

  return (
    <div className="dashboard-grid">
      
      {/* Import BoQ & Manual Input Forms */}
      <div className="span-4 card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)', marginBottom: '12px' }}>
            <span className="card-title">Spreadsheet BoQ Import</span>
          </div>

          <div className="toggle-container" style={{ margin: '8px 0 16px 0' }}>
            <span className={`toggle-label ${standardActive === "CSI" ? "text-primary" : "text-secondary"}`} style={{ flex: 1 }}>
              CSI MasterFormat
            </span>
            <label className="toggle-switch">
              <input 
                type="checkbox" 
                checked={standardActive === "CESMM4"} 
                onChange={(e) => setStandardActive(e.target.checked ? "CESMM4" : "CSI")}
                disabled={loading}
              />
              <span className="toggle-slider"></span>
            </label>
            <span className={`toggle-label ${standardActive === "CESMM4" ? "text-primary" : "text-secondary"}`} style={{ flex: 1, textAlign: 'right' }}>
              CESMM4 Code
            </span>
          </div>

          <div className={`upload-zone ${dragActive ? 'active' : ''}`}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            style={{ padding: '24px 10px' }}
          >
            <Upload className="upload-icon" size={28} />
            <span style={{ fontSize: '11px', fontWeight: 600 }}>Drag infrastructure BoQ CSV here</span>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="file-input" 
              accept=".csv" 
              onChange={handleFileChange}
              disabled={loading}
            />
          </div>

          <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button type="button" className="btn" onClick={loadSampleBOQ} disabled={loading}>
              <FileSpreadsheet size={14} /> Load Sample Infrastructure BoQ
            </button>
            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '6px 0', color: 'var(--accent-blue)', fontSize: '11px' }}>
                <RefreshCw className="spinner animate-spin" size={12} />
                <span>Processing cement ratio indexes...</span>
              </div>
            )}
            {errorMsg && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 8px', background: 'var(--error-red-glow)', border: '1px solid var(--error-red)', color: 'var(--error-red)', borderRadius: 'var(--radius-sm)', fontSize: '11px', marginTop: '8px' }}>
                <AlertTriangle size={12} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Manual Material Entry Form */}
        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          <div className="card-header" style={{ padding: '0 0 10px 0', borderBottom: '1px solid var(--border-color)', marginBottom: '12px' }}>
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Plus size={14} /> Manual Inventory Entry</span>
          </div>

          <form onSubmit={handleAddManualItem} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <div className="form-group" style={{ margin: 0, flex: 1 }}>
                <label className="form-label" style={{ fontSize: '10.5px' }}>Material Code</label>
                <input type="text" value={manualCode} onChange={(e) => setManualCode(e.target.value)} placeholder="31 32 00" className="form-control text-sm" style={{ padding: '6px' }} />
              </div>
              <div className="form-group" style={{ margin: 0, flex: 1 }}>
                <label className="form-label" style={{ fontSize: '10.5px' }}>Material Class</label>
                <select value={manualMat} onChange={(e) => setManualMat(e.target.value)} className="form-control text-sm" style={{ padding: '5px' }}>
                  <option value="concrete">Concrete Mix</option>
                  <option value="rebar_steel">Steel Rebar</option>
                  <option value="gfrp_rebar">GFRP Composite</option>
                  <option value="structural_steel">Structural Steel</option>
                  <option value="asphalt_hma">HMA Asphalt</option>
                  <option value="asphalt_wma">WMA Asphalt</option>
                  <option value="asphalt_cma">CMA Asphalt</option>
                  <option value="soil_stabilizer">Soil Stabilizer</option>
                  <option value="soil_geogrid">Soil Geogrid</option>
                  <option value="dewatering_fuel">Diesel Pump</option>
                  <option value="dewatering_electric">Electric Pump</option>
                </select>
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ fontSize: '10.5px' }}>Description</label>
              <input type="text" value={manualDesc} onChange={(e) => setManualDesc(e.target.value)} placeholder="Warm Mix Overlay pavement course" className="form-control text-sm" style={{ padding: '6px' }} />
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <div className="form-group" style={{ margin: 0, flex: 1 }}>
                <label className="form-label" style={{ fontSize: '10.5px' }}>Quantity</label>
                <input type="number" step="any" value={manualQty || ""} onChange={(e) => setManualQty(parseFloat(e.target.value) || 0)} placeholder="150" className="form-control text-sm" style={{ padding: '6px' }} />
              </div>
              <div className="form-group" style={{ margin: 0, flex: 1 }}>
                <label className="form-label" style={{ fontSize: '10.5px' }}>Unit</label>
                <input type="text" value={manualUnit} onChange={(e) => setManualUnit(e.target.value)} placeholder="tonnes" className="form-control text-sm" style={{ padding: '6px' }} />
              </div>
              <div className="form-group" style={{ margin: 0, flex: 1 }}>
                <label className="form-label" style={{ fontSize: '10.5px' }}>Rate (AED)</label>
                <input type="number" step="any" value={manualRate || ""} onChange={(e) => setManualRate(parseFloat(e.target.value) || 0)} placeholder="220" className="form-control text-sm" style={{ padding: '6px' }} />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ padding: '6px', fontSize: '12px', width: '100%', marginTop: '6px' }}>
              Add Material to Inventory
            </button>
          </form>
        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="span-8 card">
        <div className="card-header">
          <span className="card-title">Infrastructure LCI Material Inventory</span>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            Total Items: {items.length} | CapEx: AED {activeOptimizedCost.toLocaleString(undefined, {maximumFractionDigits: 0})} (Saved: AED {(activeBaselineCost - activeOptimizedCost).toLocaleString(undefined, {maximumFractionDigits: 0})})
          </span>
        </div>

        {items.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '80px 20px', color: 'var(--text-tertiary)' }}>
            <FileSpreadsheet size={48} style={{ marginBottom: '16px' }} />
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)' }}>Inventory is Empty (LCI)</span>
            <span style={{ fontSize: '12px', marginTop: '4px', textAlign: 'center' }}>
              Upload an infrastructure CSV BoQ or use the manual entry form to populate construction materials.
            </span>
          </div>
        ) : (
          <>
            <div className="metrics-row" style={{ marginBottom: '16px', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="metric-card accent-emerald" style={{ padding: '10px 14px' }}>
                <span className="metric-label" style={{ fontSize: '10px' }}>IPCC Carbon Saved</span>
                <span className="metric-value" style={{ fontSize: '18px' }}>
                  {((activeBaselineIPCC - activeOptimizedIPCC) / 1000.0).toFixed(1)} tCO2e
                </span>
              </div>
              <div className="metric-card accent-blue" style={{ padding: '10px 14px' }}>
                <span className="metric-label">GREET Carbon Saved</span>
                <span className="metric-value" style={{ fontSize: '18px', color: 'var(--accent-blue)' }}>
                  {((activeBaselineGREET - activeOptimizedGREET) / 1000.0).toFixed(1)} tCO2e
                </span>
              </div>
              <div className="metric-card" style={{ padding: '10px 14px', background: 'var(--bg-panel)' }}>
                <span className="metric-label">DEFRA Carbon Saved</span>
                <span className="metric-value" style={{ fontSize: '18px', color: 'var(--warning-gold)' }}>
                  {((activeBaselineDEFRA - activeOptimizedDEFRA) / 1000.0).toFixed(1)} tCO2e
                </span>
              </div>
            </div>

            <div className="table-wrapper" style={{ maxHeight: '310px', overflowY: 'auto' }}>
              <table className="data-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th style={{ width: '50px' }}>Code</th>
                    <th>Material Type</th>
                    <th>Description</th>
                    <th style={{ textAlign: 'right' }}>Qty/Unit</th>
                    <th style={{ textAlign: 'right' }}>Base Cost (AED)</th>
                    <th style={{ width: '40px', textAlign: 'center' }}>Sub</th>
                    <th style={{ textAlign: 'right' }}>Opt. Cost (AED)</th>
                    <th style={{ textAlign: 'center' }}>Models</th>
                    <th style={{ width: '40px', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono" style={{ fontWeight: 600 }}>{item.code}</td>
                      <td className="mono" style={{ textTransform: 'capitalize', color: 'var(--text-secondary)', fontSize: '11px' }}>
                        {item.material.replace("_", " ")}
                      </td>
                      <td style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.description}>
                        {item.description}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {item.quantity.toLocaleString(undefined, { maximumFractionDigits: 1 })} <span style={{ color: 'var(--text-tertiary)', fontSize: '11px' }}>{item.unit}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {item.baseline_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input 
                           type="checkbox" 
                           className="item-checkbox" 
                           checked={item.substituted}
                           onChange={() => toggleItemSubstitution(item.id)}
                        />
                      </td>
                      <td style={{ textAlign: 'right', color: item.substituted ? 'var(--primary-emerald)' : 'inherit', fontWeight: item.substituted ? 600 : 400 }}>
                        {item.substituted 
                          ? item.optimized_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })
                          : item.baseline_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })
                        }
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          className="btn" 
                          style={{ padding: '2px 6px', fontSize: '10px' }}
                          onClick={() => setSelectedItemDetails(item)}
                          type="button"
                        >
                          <Eye size={10} /> Details
                        </button>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          className="btn" 
                          style={{ padding: '2px 6px', borderColor: 'transparent' }}
                          onClick={() => deleteItem(item.id)}
                          type="button"
                          title="Delete Item"
                        >
                          <Trash2 size={12} style={{ color: 'var(--error-red)' }} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedItemDetails && (
              <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card" style={{ width: '450px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', margin: '20px' }}>
                  <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="card-title">Carbon Models Comparison</span>
                    <button className="btn" style={{ padding: '2px 8px' }} onClick={() => setSelectedItemDetails(null)} type="button">Close</button>
                  </div>
                  <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      <div><strong>Item Code:</strong> {selectedItemDetails.code}</div>
                      <div><strong>Material:</strong> {selectedItemDetails.material}</div>
                      <div><strong>Description:</strong> {selectedItemDetails.description}</div>
                    </div>
                    
                    <table className="data-table" style={{ fontSize: '12px' }}>
                      <thead>
                        <tr>
                          <th>Standard</th>
                          <th style={{ textAlign: 'right' }}>Baseline (kg)</th>
                          <th style={{ textAlign: 'right' }}>Optimized (kg)</th>
                          <th style={{ textAlign: 'right' }}>Savings (kg)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>IPCC Tier 1</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.baseline_carbon_ipcc.toFixed(1)}</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.optimized_carbon_ipcc.toFixed(1)}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>
                            {(selectedItemDetails.baseline_carbon_ipcc - selectedItemDetails.optimized_carbon_ipcc).toFixed(1)}
                          </td>
                        </tr>
                        <tr>
                          <td>GREET (WTW)</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.baseline_carbon_greet.toFixed(1)}</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.optimized_carbon_greet.toFixed(1)}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>
                            {(selectedItemDetails.baseline_carbon_greet - selectedItemDetails.optimized_carbon_greet).toFixed(1)}
                          </td>
                        </tr>
                        <tr>
                          <td>DEFRA (WTT)</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.baseline_carbon_defra.toFixed(1)}</td>
                          <td style={{ textAlign: 'right' }}>{selectedItemDetails.optimized_carbon_defra.toFixed(1)}</td>
                          <td style={{ textAlign: 'right', color: 'var(--primary-emerald)', fontWeight: 600 }}>
                            {(selectedItemDetails.baseline_carbon_defra - selectedItemDetails.optimized_carbon_defra).toFixed(1)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
