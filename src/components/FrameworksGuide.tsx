import React, { useState } from 'react';
import { BookOpen, Shield, FileText, CheckCircle } from 'lucide-react';

interface FrameworkTopic {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  keyPoints: string[];
  regionalApplicability: string;
  referenceStandard: string;
}

export const FrameworksGuide: React.FC = () => {
  const [activeTopic, setActiveTopic] = useState<string>("iso_14040");

  const topics: FrameworkTopic[] = [
    {
      id: "iso_14040",
      title: "ISO 14040/44: LCA Principles & Guidelines",
      subtitle: "International Standard for Life Cycle Assessment",
      description: "ISO 14040 and ISO 14044 govern the execution of Life Cycle Assessments. They mandate a four-stage iterative process (Goal/Scope, Inventory LCI, Impact Assessment LCIA, and Interpretation) to ensure assessments are transparent, scientifically rigorous, and comparable across different products.",
      keyPoints: [
        "Defines the Functional Unit as the reference flow for comparative analysis.",
        "Mandates system boundaries to establish which processes are included.",
        "Requires data quality assessments covering temporal, geographical, and technological coverage.",
        "Establishes strict rules for multi-input allocation and mass/energy cut-offs."
      ],
      regionalApplicability: "Global standard, required for all third-party verified environmental product declarations (EPD).",
      referenceStandard: "ISO 14040:2006 & ISO 14044:2006"
    },
    {
      id: "en_15978",
      title: "EN 15978: Sustainability of Buildings",
      subtitle: "Environmental Performance of Construction Works",
      description: "EN 15978 translates the general ISO LCA principles into specific rules for buildings and infrastructure works. It segments the building's lifecycle into distinct modules from cradle to gate, use stage, end of life, and benefits beyond system boundaries.",
      keyPoints: [
        "Product Stage (A1-A3): Raw materials, supply, transport to factory, and manufacturing.",
        "Construction Stage (A4-A5): Transport of materials to site and physical installation.",
        "Use Stage (B1-B7): Maintenance, repair, replacement, and operational energy/water utilities.",
        "End of Life (C1-C4): Demolition, transport of waste, sorting, and landfill disposal.",
        "Module D: External loads and reuse benefits (credits for recycling steel, aggregates, and asphalt)."
      ],
      regionalApplicability: "European standard adopted globally for whole-building life cycle assessments (WBLCA).",
      referenceStandard: "EN 15978:2011"
    },
    {
      id: "dubai_circular",
      title: "Dubai Municipality Circular 202/2012",
      subtitle: "Green Concrete Regulations & SCM Mandates",
      description: "Circular 202/2012 (issued under Dubai Green Building Regulations) mandates the substitution of Portland cement (OPC) with Supplementary Cementitious Materials (SCMs) in all structural concrete elements in contact with soil, to reduce carbon emissions and increase durability against chemical attacks.",
      keyPoints: [
        "Mandates a minimum of 66% GGBS (slag) substitution for concrete structures in contact with soil.",
        "Alternatively, mandates a minimum of 30% Fly Ash replacement for structural mixes.",
        "Aims to reduce the A1-A3 carbon intensity of structural foundation concrete by over 50%.",
        "Directly aligned with Section 702 (Materials & Resources) of the Dubai Al Sa'fat Green Building Code."
      ],
      regionalApplicability: "Mandatory for all building permits issued in the Emirate of Dubai, UAE.",
      referenceStandard: "Dubai Municipality Green Concrete circular 202 (2012)"
    },
    {
      id: "estidama",
      title: "Abu Dhabi Estidama Pearl System (SM-12/14)",
      subtitle: "Structural Materials and Sourcing Transparency",
      description: "Abu Dhabi's Estidama Pearl Rating System rewards projects that minimize the embodied carbon of structural elements. Credit SM-12 (Material Description) and Credit SM-14 (EPD and Sourcing) reward cement replacements, recycled steel usage, and regional logistics.",
      keyPoints: [
        "SM-12 (Pearl Credits): Requires sourcing structural steel with >50% recycled content from EAF routes.",
        "SM-14 (Transparency): Rewards using structural materials that hold Type III EPDs verified under ISO 14025.",
        "A4 Transport offsets: Sourcing regional GCC materials yields significant points by replacing sea shipping with local road logistics.",
        "Directly impacts the project's Pearl Rating (1 to 5 Pearls certificate)."
      ],
      regionalApplicability: "Mandatory for all public and private developments in the Emirate of Abu Dhabi, UAE.",
      referenceStandard: "Estidama Pearl Building Rating System (PBRS v1.5)"
    },
    {
      id: "saudi_sbc",
      title: "Saudi Green Building Code (SBC 304/1001)",
      subtitle: "National Directives on Embodied Carbon & Thermal Envelope",
      description: "The Saudi Green Building Code (SBC 1001/1002) outlines strict guidelines for reducing raw Portland cement clinker content, optimizing local mineral additives, and installing low-embodied-carbon thermal insulation to meet national carbon neutrality targets.",
      keyPoints: [
        "SBC 1001 Chapter 5: Demands material disclosure and regional materials sourcing incentives.",
        "Encourages SCM replacements (POZ, slag, silica fume) to lower raw material carbon index.",
        "Implements strict thermal transmittance (U-value) caps for facades (glazing and insulation).",
        "Aligned with Saudi Vision 2030 sustainability initiatives."
      ],
      regionalApplicability: "Mandatory framework for structural designs in the Kingdom of Saudi Arabia (KSA).",
      referenceStandard: "Saudi Building Code (SBC 304, SBC 1001 & SBC 1002)"
    },
    {
      id: "leed_wblca",
      title: "LEED v4.1 Whole-Building LCA Credit",
      subtitle: "Building Life-Cycle Impact Reduction",
      description: "LEED v4.1 rewards projects that conduct a cradle-to-grave Whole-Building Life-Cycle Assessment (WBLCA). Up to 4 points are awarded if the optimized design shows a minimum 10% reduction in GWP (Global Warming Potential) alongside other impact indicators (ozone, acidification, eutrophication).",
      keyPoints: [
        "EPD Option 1: Sourcing products with EPDs (worth 1 point).",
        "EPD Option 2: Sourcing products with GWP below industry baseline (worth 1 point).",
        "WBLCA Credit: Up to 4 points for demonstrating a 10% GWP saving and a 5% saving in two other categories.",
        "Specifically maps raw materials to Ecoinvent or GREET system models."
      ],
      regionalApplicability: "Global green building standard, widely applied to commercial towers in the GCC.",
      referenceStandard: "LEED v4.1 Materials & Resources (MR) Credit"
    }
  ];

  const active = topics.find(t => t.id === activeTopic) || topics[0];

  return (
    <div className="dashboard-grid">
      
      {/* Sidebar Topics */}
      <div className="span-4 card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '12px', borderBottom: '1px solid var(--border-color)', marginBottom: '8px' }}>
          <BookOpen style={{ color: 'var(--primary-emerald)' }} size={20} />
          <span style={{ fontWeight: 800, fontSize: '14px' }}>Frameworks Directory</span>
        </div>
        {topics.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTopic(t.id)}
            className="btn"
            style={{ 
              justifyContent: 'flex-start', 
              textAlign: 'left', 
              fontSize: '12px', 
              padding: '10px 12px',
              background: activeTopic === t.id ? 'var(--primary-emerald-glow)' : 'transparent',
              borderColor: activeTopic === t.id ? 'var(--primary-emerald)' : 'var(--border-color)',
              color: activeTopic === t.id ? 'var(--primary-emerald)' : 'var(--text-secondary)'
            }}
            type="button"
          >
            {t.id === 'iso_14040' || t.id === 'saudi_sbc' ? <Shield size={14} style={{ marginRight: '8px', flexShrink: 0 }} /> : <FileText size={14} style={{ marginRight: '8px', flexShrink: 0 }} />}
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title.split(":")[0]}</div>
          </button>
        ))}
      </div>

      {/* Main Details Panel */}
      <div className="span-8 card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <span className="mono" style={{ fontSize: '10px', color: 'var(--primary-emerald)', background: 'var(--primary-emerald-glow)', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>
            {active.referenceStandard}
          </span>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '8px 0 2px 0', color: 'var(--text-primary)' }}>
            {active.title}
          </h2>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>
            {active.subtitle}
          </span>
        </div>

        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
          {active.description}
        </p>

        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
          <h4 style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-primary)', marginBottom: '12px' }}>
            Key Compliance Elements
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {active.keyPoints.map((point, index) => (
              <div key={index} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12.5px', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                <CheckCircle size={14} style={{ color: 'var(--primary-emerald)', flexShrink: 0, marginTop: '2px' }} />
                <span>{point}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px', fontSize: '12px' }}>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '4px' }}>Regional Applicability</span>
            <span style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>{active.regionalApplicability}</span>
          </div>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '4px' }}>Audit Verification Method</span>
            <span style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Requires comparing material quantities against Ecoinvent datasets and checking against EN 15978 life cycle modules.
            </span>
          </div>
        </div>
      </div>

    </div>
  );
};
