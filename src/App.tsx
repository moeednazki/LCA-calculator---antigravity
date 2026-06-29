import { useState, useEffect } from 'react';
import { Database, Activity, Award, Shield, Globe, BookOpen, Layers } from 'lucide-react';
import { ProcurementModule } from './components/ProcurementModule';
import { InfrastructureModule } from './components/InfrastructureModule';
import type { SubstitutionItem } from './components/ProcurementModule';
import { ExecutionModule } from './components/ExecutionModule';
import { ComplianceModule } from './components/ComplianceModule';
import { PortfolioDashboard } from './components/PortfolioDashboard';
import type { ProjectItem } from './components/PortfolioDashboard';
import { EpdRegistryModule } from './components/EpdRegistryModule';
import { FrameworksGuide } from './components/FrameworksGuide';

type TabType = 'portfolio' | 'procurement' | 'infrastructure' | 'execution' | 'compliance' | 'epd_registry' | 'frameworks_guide';

interface DbConfig {
  firebase_active: boolean;
  project_id: string;
  local_fallback: boolean;
}

function App() {
  const [activeTab, setActiveTab] = useState<TabType>('portfolio');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [dbConfig, setDbConfig] = useState<DbConfig | null>(null);
  
  // Active Project Session State
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [functionalUnit, setFunctionalUnit] = useState<string>("1 m3 of Concrete over a 50-year service lifecycle");

  // Shared LCI / BoQ State
  const [items, setItems] = useState<SubstitutionItem[]>([]);
  const [standardActive, setStandardActive] = useState<string>("CSI");
  
  // Custom Mix and Execution parameters
  const [mixCategory, setMixCategory] = useState<string>("concrete");
  const [ambientTemp, setAmbientTemp] = useState<number>(38.0);
  const [humidity, setHumidity] = useState<number>(35.0);
  const [pourVolume, setPourVolume] = useState<number>(120);
  const [placementTime, setPlacementTime] = useState<string>("Day");
  const [cementBlend, setCementBlend] = useState<string>("OPC");
  const [recycledAggregateRatio, setRecycledAggregateRatio] = useState<number>(0.0);
  const [plantTypeConcrete, setPlantTypeConcrete] = useState<string>("dry");
  const [carbonCuring, setCarbonCuring] = useState<boolean>(false);

  // Custom Concrete Mix Designer Proportions (kg/m3)
  const [useCustomMix, setUseCustomMix] = useState<boolean>(false);
  const [cementKg, setCementKg] = useState<number>(380);
  const [ggbsKg, setGgbsKg] = useState<number>(0);
  const [flyAshKg, setFlyAshKg] = useState<number>(0);
  const [silicaFumeKg, setSilicaFumeKg] = useState<number>(0);
  const [waterKg, setWaterKg] = useState<number>(165);
  const [coarseAggregateKg, setCoarseAggregateKg] = useState<number>(1100);
  const [fineAggregateKg, setFineAggregateKg] = useState<number>(700);
  const [admixtureKg, setAdmixtureKg] = useState<number>(4.0);
  const [co2MineralizedKg, setCo2MineralizedKg] = useState<number>(0.0);

  // Shared Asphalt parameters
  const [asphaltType, setAsphaltType] = useState<string>("HMA");
  const [rapRatio, setRapRatio] = useState<number>(0.0);
  const [layTemp, setLayTemp] = useState<number>(150.0);

  // Shared Geotechnical parameters
  const [stabilizationDepth, setStabilizationDepth] = useState<number>(0.3);
  const [stabilizationArea, setStabilizationArea] = useState<number>(1000);
  const [stabilizationType, setStabilizationType] = useState<string>("lime");
  const [dewateringPowerKw, setDewateringPowerKw] = useState<number>(15);
  const [dewateringDurationDays, setDewateringDurationDays] = useState<number>(14);
  const [dewateringEnergySource, setDewateringEnergySource] = useState<string>("diesel");

  // LCIA Results & Report States
  const [optResults, setOptResults] = useState<any>(null);
  const [optLoading, setOptLoading] = useState<boolean>(false);
  const [complianceReport, setComplianceReport] = useState<any>(null);
  const [complianceLoading, setComplianceLoading] = useState<boolean>(false);
  const [savingState, setSavingState] = useState<boolean>(false);

  const fetchProjects = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/projects');
      if (response.ok) {
        const data = await response.json();
        setProjects(data);
      }
    } catch (err) {
      console.error("Failed to fetch project inventory:", err);
    }
  };

  const fetchDbConfig = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/database/config');
      if (response.ok) {
        const data = await response.json();
        setDbConfig(data);
      }
    } catch (err) {
      console.error("Failed to fetch database configuration:", err);
    }
  };

  // Sync state when active project is changed (Loads nested Firestore database data)
  const handleSetActiveProject = async (proj: ProjectItem | null) => {
    setActiveProject(proj);
    setItems([]); 
    setOptResults(null);
    setComplianceReport(null);

    if (proj) {
      setStandardActive(proj.standard);
      
      // Fetch nested project data
      try {
        const response = await fetch(`http://127.0.0.1:8000/api/projects/${proj.id}/data`);
        if (response.ok) {
          const data = await response.json();
          setItems(data.items || []);
          
          if (data.execution) {
            const ex = data.execution;
            setMixCategory(ex.mix_category || "concrete");
            setAmbientTemp(ex.ambient_temp || 38.0);
            setHumidity(ex.humidity || 35.0);
            setPourVolume(ex.pour_volume || 120);
            setPlacementTime(ex.placement_time || "Day");
            setCementBlend(ex.cement_blend || "OPC");
            setRecycledAggregateRatio(ex.recycled_aggregate_ratio || 0.0);
            setPlantTypeConcrete(ex.plant_type_concrete || "dry");
            setCarbonCuring(ex.carbon_curing || false);
            
            setUseCustomMix(ex.use_custom_mix || false);
            setCementKg(ex.cement_kg !== undefined ? ex.cement_kg : 380);
            setGgbsKg(ex.ggbs_kg !== undefined ? ex.ggbs_kg : 0);
            setFlyAshKg(ex.fly_ash_kg !== undefined ? ex.fly_ash_kg : 0);
            setSilicaFumeKg(ex.silica_fume_kg !== undefined ? ex.silica_fume_kg : 0);
            setWaterKg(ex.water_kg !== undefined ? ex.water_kg : 165);
            setCoarseAggregateKg(ex.coarse_aggregate_kg !== undefined ? ex.coarse_aggregate_kg : 1100);
            setFineAggregateKg(ex.fine_aggregate_kg !== undefined ? ex.fine_aggregate_kg : 700);
            setAdmixtureKg(ex.admixture_kg !== undefined ? ex.admixture_kg : 4.0);
            setCo2MineralizedKg(ex.co2_mineralized_kg !== undefined ? ex.co2_mineralized_kg : 0.0);
            
            setAsphaltType(ex.asphalt_type || "HMA");
            setRapRatio(ex.rap_ratio || 0.0);
            setLayTemp(ex.lay_temp || 150.0);
            
            setStabilizationDepth(ex.stabilization_depth || 0.3);
            setStabilizationArea(ex.stabilization_area || 1000);
            setStabilizationType(ex.stabilization_type || "lime");
            setDewateringPowerKw(ex.dewatering_power_kw || 15);
            setDewateringDurationDays(ex.dewatering_duration_days || 14);
            setDewateringEnergySource(ex.dewatering_energy_source || "diesel");
          }
        }
      } catch (err) {
        console.error("Failed to load nested project details from backend:", err);
      }
    }
  };

  const saveProjectStateToCloud = async () => {
    if (!activeProject) return;
    setSavingState(true);

    const storeData = {
      items: items,
      execution: {
        project_type: activeProject.project_type,
        mix_category: mixCategory,
        ambient_temp: ambientTemp,
        humidity: humidity,
        pour_volume: pourVolume,
        placement_time: placementTime,
        cement_blend: cementBlend,
        recycled_aggregate_ratio: recycledAggregateRatio,
        carbon_curing: carbonCuring,
        plant_type_concrete: plantTypeConcrete,
        lay_temp: layTemp,
        asphalt_type: asphaltType,
        rap_ratio: rapRatio,
        stabilization_depth: stabilizationDepth,
        stabilization_area: stabilizationArea,
        stabilization_type: stabilizationType,
        dewatering_power_kw: dewateringPowerKw,
        dewatering_duration_days: dewateringDurationDays,
        dewatering_energy_source: dewateringEnergySource,
        cement_kg: cementKg,
        ggbs_kg: ggbsKg,
        fly_ash_kg: flyAshKg,
        silica_fume_kg: silicaFumeKg,
        water_kg: waterKg,
        coarse_aggregate_kg: coarseAggregateKg,
        fine_aggregate_kg: fineAggregateKg,
        admixture_kg: admixtureKg,
        co2_mineralized_kg: co2MineralizedKg,
        use_custom_mix: useCustomMix
      }
    };

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/projects/${activeProject.id}/data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(storeData)
      });
      if (response.ok) {
        alert("Project items and recipe settings successfully committed to NoSQL database collection!");
        fetchProjects();
      } else {
        alert("Failed to commit project settings.");
      }
    } catch (err) {
      console.error("Error saving project settings:", err);
    } finally {
      setSavingState(false);
    }
  };

  const runOptimization = async () => {
    setOptLoading(true);
    const payload = {
      project_type: activeProject ? activeProject.project_type : "building",
      mix_category: mixCategory,
      ambient_temp: ambientTemp,
      humidity: humidity,
      pour_volume: pourVolume,
      placement_time: placementTime,
      cement_blend: cementBlend,
      recycled_aggregate_ratio: recycledAggregateRatio,
      carbon_curing: carbonCuring,
      plant_type_concrete: plantTypeConcrete,
      lay_temp: layTemp,
      asphalt_type: asphaltType,
      rap_ratio: rapRatio,
      stabilization_depth: stabilizationDepth,
      stabilization_area: stabilizationArea,
      stabilization_type: stabilizationType,
      dewatering_power_kw: dewateringPowerKw,
      dewatering_duration_days: dewateringDurationDays,
      dewatering_energy_source: dewateringEnergySource,
      cement_kg: cementKg,
      ggbs_kg: ggbsKg,
      fly_ash_kg: flyAshKg,
      silica_fume_kg: silicaFumeKg,
      water_kg: waterKg,
      coarse_aggregate_kg: coarseAggregateKg,
      fine_aggregate_kg: fineAggregateKg,
      admixture_kg: admixtureKg,
      co2_mineralized_kg: co2MineralizedKg,
      use_custom_mix: useCustomMix
    };

    try {
      const response = await fetch('http://127.0.0.1:8000/api/execution/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const data = await response.json();
        setOptResults(data);
      }
    } catch (err) {
      console.error("Failed to run LCIA optimization:", err);
    } finally {
      setOptLoading(false);
    }
  };

  const fetchComplianceReport = async () => {
    if (items.length === 0) return;
    setComplianceLoading(true);
    
    // Check if GFRP rebar is substituted in items
    const gfrpActive = items.some(item => item.material === 'gfrp_rebar' && item.substituted);
    // Check if concrete is optimized
    const concreteActive = items.some(item => item.material === 'concrete' && item.substituted);

    const payload = {
      project_id: activeProject ? activeProject.id : "sandbox",
      project_type: activeProject ? activeProject.project_type : "building",
      location: activeProject ? activeProject.location : "dubai",
      items: items.map(item => ({
        material: item.material,
        quantity: item.quantity,
        unit: item.unit,
        baseline_rate: item.baseline_rate,
        optimized_rate: item.optimized_rate,
        baseline_carbon_ipcc: item.baseline_carbon_ipcc,
        optimized_carbon_ipcc: item.optimized_carbon_ipcc,
        baseline_carbon_greet: item.baseline_carbon_greet,
        optimized_carbon_greet: item.optimized_carbon_greet,
        baseline_carbon_defra: item.baseline_carbon_defra,
        optimized_carbon_defra: item.optimized_carbon_defra,
        substituted: item.substituted
      })),
      concrete_volume: pourVolume,
      concrete_blend: cementBlend,
      concrete_optimized: concreteActive,
      gfrp_selected: gfrpActive,
      use_custom_mix: useCustomMix,
      cement_kg: cementKg,
      ggbs_kg: ggbsKg,
      fly_ash_kg: flyAshKg,
      silica_fume_kg: silicaFumeKg,
      water_kg: waterKg,
      coarse_aggregate_kg: coarseAggregateKg,
      fine_aggregate_kg: fineAggregateKg,
      admixture_kg: admixtureKg,
      co2_mineralized_kg: co2MineralizedKg
    };

    try {
      const response = await fetch('http://127.0.0.1:8000/api/compliance/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const data = await response.json();
        setComplianceReport(data);
      }
    } catch (err) {
      console.error("Failed to generate compliance report:", err);
    } finally {
      setComplianceLoading(false);
    }
  };

  // Trigger compliance calculation when user visits Tab 4 (Reporting)
  useEffect(() => {
    if (activeTab === 'compliance') {
      fetchComplianceReport();
    }
  }, [activeTab]);

  const handleBOQParsed = (data: any) => {
    setItems(data.items);
    setStandardActive(data.standard_active);
    
    const concreteItem = data.items.find((item: any) => item.material === 'concrete');
    if (concreteItem && concreteItem.quantity > 0) {
      setPourVolume(Math.round(concreteItem.quantity));
    }
    
    const asphaltItem = data.items.find((item: any) => ['asphalt_hma', 'asphalt_wma', 'asphalt_cma'].includes(item.material));
    if (asphaltItem) {
      if (asphaltItem.material === 'asphalt_cma') setAsphaltType("CMA");
      else if (asphaltItem.material === 'asphalt_wma') setAsphaltType("WMA");
      else setAsphaltType("HMA");
    }

    const geotechItem = data.items.find((item: any) => item.material === 'soil_geogrid');
    if (geotechItem && geotechItem.quantity > 0) {
      setStabilizationArea(Math.round(geotechItem.quantity));
      setStabilizationType("geogrid");
    }

    const dewateringItem = data.items.find((item: any) => ['dewatering_electric', 'dewatering_fuel'].includes(item.material));
    if (dewateringItem) {
      setDewateringEnergySource(dewateringItem.material === 'dewatering_electric' ? 'utility' : 'diesel');
    }
    
    setActiveTab('execution');
  };

  const showBuildingTab = !activeProject || activeProject.project_type === 'building' || activeProject.project_type === 'miscellaneous';
  const showInfraTab = !activeProject || ['pavement', 'bridge', 'miscellaneous'].includes(activeProject.project_type);

  useEffect(() => {
    if (activeProject) {
      if (activeProject.project_type === 'building' && activeTab === 'infrastructure') {
        setActiveTab('procurement');
      } else if (['pavement', 'bridge'].includes(activeProject.project_type) && activeTab === 'procurement') {
        setActiveTab('infrastructure');
      }
    }
  }, [activeProject]);

  return (
    <div className="app-container">
      {/* Corporate Header */}
      <header className="app-header">
        <div className="brand-section">
          <Shield size={24} style={{ color: 'var(--primary-emerald)' }} />
          <span className="brand-title">NetZero LCA Agent</span>
          <span className="brand-badge">ISO 14040/44 Edition</span>
        </div>
        
        {activeProject && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
            <strong>Project Session:</strong> {activeProject.name} (<span style={{ textTransform: 'capitalize' }}>{activeProject.project_type}</span>)
          </div>
        )}

        <div className="header-status">
          <div className="status-dot" style={{ backgroundColor: dbConfig?.firebase_active ? 'var(--primary-emerald)' : 'var(--warning-gold)', boxShadow: dbConfig?.firebase_active ? '0 0 8px var(--primary-emerald)' : '0 0 8px var(--warning-gold)' }}></div>
          <span>
            NoSQL Datastore: {dbConfig?.firebase_active ? `Firebase Connected (${dbConfig.project_id})` : 'Local Fallback'}
          </span>
        </div>
      </header>

      {/* ISO 14040 4-Phase Wizard Navigation */}
      <nav className="tab-navigation">
        <button 
          className={`tab-btn ${activeTab === 'portfolio' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('portfolio');
            fetchProjects();
            fetchDbConfig();
          }}
          type="button"
        >
          <Globe size={15} />
          Phase 1: Initialization (Initiate / Select Project)
        </button>

        {showBuildingTab && (
          <button 
            className={`tab-btn ${activeTab === 'procurement' ? 'active' : ''}`}
            onClick={() => setActiveTab('procurement')}
            type="button"
          >
            <Layers size={15} />
            Phase 2: LCI Ledger (Buildings)
          </button>
        )}

        {showInfraTab && (
          <button 
            className={`tab-btn ${activeTab === 'infrastructure' ? 'active' : ''}`}
            onClick={() => setActiveTab('infrastructure')}
            type="button"
          >
            <Database size={15} />
            Phase 2: LCI Ledger (Infra)
          </button>
        )}

        <button 
          className={`tab-btn ${activeTab === 'execution' ? 'active' : ''}`}
          onClick={() => setActiveTab('execution')}
          type="button"
        >
          <Activity size={15} />
          Phase 3: Impact Assessment (LCIA)
        </button>

        <button 
          className={`tab-btn ${activeTab === 'compliance' ? 'active' : ''}`}
          onClick={() => setActiveTab('compliance')}
          type="button"
        >
          <Award size={15} />
          Phase 4: Interpretation & Report
        </button>

        <button 
          className={`tab-btn ${activeTab === 'frameworks_guide' ? 'active' : ''}`}
          onClick={() => setActiveTab('frameworks_guide')}
          type="button"
        >
          <BookOpen size={15} />
          Frameworks Guide
        </button>

        <button 
          className={`tab-btn ${activeTab === 'epd_registry' ? 'active' : ''}`}
          onClick={() => setActiveTab('epd_registry')}
          type="button"
        >
          <Layers size={15} />
          EPD Certificates
        </button>
      </nav>

      {/* Module Content */}
      <main style={{ minHeight: '520px', paddingBottom: '40px' }}>
        {activeTab === 'portfolio' && (
          <PortfolioDashboard 
            projects={projects}
            setProjects={setProjects}
            fetchProjects={fetchProjects}
            dbConfig={dbConfig}
            setDbConfig={setDbConfig}
            fetchDbConfig={fetchDbConfig}
            activeProject={activeProject}
            setActiveProject={handleSetActiveProject}
            functionalUnit={functionalUnit}
            setFunctionalUnit={setFunctionalUnit}
          />
        )}

        {activeTab === 'procurement' && (
          <ProcurementModule 
            items={items}
            setItems={setItems}
            standardActive={standardActive}
            setStandardActive={setStandardActive}
            onParsed={handleBOQParsed}
          />
        )}

        {activeTab === 'infrastructure' && (
          <InfrastructureModule 
            items={items}
            setItems={setItems}
            standardActive={standardActive}
            setStandardActive={setStandardActive}
            onParsed={handleBOQParsed}
          />
        )}

        {activeTab === 'execution' && (
          <ExecutionModule 
            mixCategory={mixCategory}
            setMixCategory={setMixCategory}
            ambientTemp={ambientTemp}
            setAmbientTemp={setAmbientTemp}
            humidity={humidity}
            setHumidity={setHumidity}
            pourVolume={pourVolume}
            setPourVolume={setPourVolume}
            placementTime={placementTime}
            setPlacementTime={setPlacementTime}
            cementBlend={cementBlend}
            setCementBlend={setCementBlend}
            recycledAggregateRatio={recycledAggregateRatio}
            setRecycledAggregateRatio={setRecycledAggregateRatio}
            plantTypeConcrete={plantTypeConcrete}
            setPlantTypeConcrete={setPlantTypeConcrete}
            carbonCuring={carbonCuring}
            setCarbonCuring={setCarbonCuring}

            useCustomMix={useCustomMix}
            setUseCustomMix={setUseCustomMix}
            cementKg={cementKg}
            setCementKg={setCementKg}
            ggbsKg={ggbsKg}
            setGgbsKg={setGgbsKg}
            flyAshKg={flyAshKg}
            setFlyAshKg={setFlyAshKg}
            silicaFumeKg={silicaFumeKg}
            setSilicaFumeKg={setSilicaFumeKg}
            waterKg={waterKg}
            setWaterKg={setWaterKg}
            coarseAggregateKg={coarseAggregateKg}
            setCoarseAggregateKg={setCoarseAggregateKg}
            fineAggregateKg={fineAggregateKg}
            setFineAggregateKg={setFineAggregateKg}
            admixtureKg={admixtureKg}
            setAdmixtureKg={setAdmixtureKg}
            co2MineralizedKg={co2MineralizedKg}
            setCo2MineralizedKg={setCo2MineralizedKg}

            asphaltType={asphaltType}
            setAsphaltType={setAsphaltType}
            rapRatio={rapRatio}
            setRapRatio={setRapRatio}
            layTemp={layTemp}
            setLayTemp={setLayTemp}

            stabilizationType={stabilizationType}
            setStabilizationType={setStabilizationType}
            stabilizationArea={stabilizationArea}
            setStabilizationArea={setStabilizationArea}
            stabilizationDepth={stabilizationDepth}
            setStabilizationDepth={setStabilizationDepth}
            dewateringPowerKw={dewateringPowerKw}
            setDewateringPowerKw={setDewateringPowerKw}
            dewateringDurationDays={dewateringDurationDays}
            setDewateringDurationDays={setDewateringDurationDays}
            dewateringEnergySource={dewateringEnergySource}
            setDewateringEnergySource={setDewateringEnergySource}

            runOptimization={runOptimization}
            optResults={optResults}
            optLoading={optLoading}
            activeProjectId={activeProject ? activeProject.id : 'sandbox'}
          />
        )}

        {activeTab === 'compliance' && (
          <ComplianceModule 
            report={complianceReport}
            loading={complianceLoading}
            activeProjectName={activeProject ? activeProject.name : "Sandbox Project"}
            activeProjectId={activeProject ? activeProject.id : 'sandbox'}
            items={items}
            onSaveToCloud={saveProjectStateToCloud}
            savingState={savingState}
          />
        )}

        {activeTab === 'frameworks_guide' && (
          <FrameworksGuide />
        )}

        {activeTab === 'epd_registry' && (
          <EpdRegistryModule />
        )}
      </main>
    </div>
  );
}

export default App;
