
import React, { useState } from 'react';
import { JobData, ActionType } from '../types';
import { generateComplianceReport } from '../services/geminiService';
import { SmartImage } from './SmartImage';
import { Download, Loader2, CheckCircle2, PlusCircle, Layers, Ruler, User, Calendar, AlertTriangle, ShieldAlert, BookOpen, CloudLightning, FileCheck, Link, Building2, X, Camera } from 'lucide-react';

interface ScopeAuditProps {
  job: JobData;
  setJob: (job: JobData) => void;
}

const FormattedReport: React.FC<{ text: string }> = ({ text }) => {
    const parseLine = (line: string, idx: number) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('## ')) {
            return (
                <h3 key={idx} className="text-lg md:text-xl font-bold text-slate-900 uppercase tracking-wide mt-6 mb-3 pb-1 border-b-2 border-slate-200 font-sans">
                    {trimmed.replace(/^##\s+/, '')}
                </h3>
            );
        }
        if (trimmed.startsWith('### ')) {
            return (
                <h4 key={idx} className="text-base font-bold text-slate-800 mt-4 mb-2 font-sans">
                    {trimmed.replace(/^###\s+/, '')}
                </h4>
            );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
             return (
                 <li key={idx} className="ml-5 list-disc pl-1 mb-1 text-slate-700 leading-relaxed">
                     {renderBold(trimmed.replace(/^[-*]\s+/, ''))}
                 </li>
             );
        }
        if (!trimmed) return <div key={idx} className="h-2" />;
        return (
            <p key={idx} className="mb-2 text-slate-700 leading-relaxed">
                {renderBold(trimmed)}
            </p>
        );
    };

    const renderBold = (text: string) => {
        const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
        return parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className="font-bold text-slate-900">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**')) {
                 return <em key={i} className="italic text-slate-800">{part.slice(1, -1)}</em>;
            }
            return part;
        });
    };

    return <div className="font-serif text-sm md:text-base">{text.split('\n').map((line, i) => parseLine(line, i))}</div>;
};

const IceWaterDiagram: React.FC<{ overhang: number }> = ({ overhang }) => {
    const requiredReach = overhang + 24;
    const rollWidth = 36;
    const rowsNeeded = requiredReach > rollWidth ? 2 : 1;

    return (
        <div className="mt-8 bg-white p-6 rounded-xl border border-slate-300 print:border-slate-400 break-inside-avoid shadow-sm">
            <div className="bg-slate-800 text-white px-4 py-2 rounded-t-lg -mx-6 -mt-6 mb-6 flex justify-between items-center print:bg-black print:text-white">
                <div className="flex items-center gap-2">
                    <Ruler size={16} className="text-yellow-400" />
                    <span className="font-bold text-xs uppercase tracking-wider">Ice & Water Code Requirement</span>
                </div>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded font-mono">IRC R905.1.2</span>
            </div>
            
            <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="relative h-48 w-full max-w-md flex-shrink-0">
                    <svg viewBox="0 0 500 250" className="w-full h-full">
                        <defs>
                            <pattern id="diagonalHatch" patternUnits="userSpaceOnUse" width="4" height="4">
                                <path d="M-1,1 l2,-2 M0,4 l4,-4 M3,5 l2,-2" style={{stroke: '#3b82f6', strokeWidth: 1, opacity: 0.5}} />
                            </pattern>
                        </defs>
                        <rect x="100" y="150" width="20" height="100" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
                        <text x="110" y="220" fontSize="10" textAnchor="middle" fill="#64748b" transform="rotate(-90 110,220)" fontWeight="bold">EXT. WALL</text>
                        <path d="M10,150 L450,50 L450,150 Z" fill="#f8fafc" stroke="none" />
                        <line x1="10" y1="150" x2="450" y2="50" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
                        <line x1="10" y1="150" x2="100" y2="150" stroke="#334155" strokeWidth="2" />
                        <text x="55" y="165" fontSize="10" textAnchor="middle" fill="#475569" fontWeight="bold">SOFFIT</text>
                        <line x1="120" y1="150" x2="450" y2="150" stroke="#94a3b8" strokeWidth="1" strokeDasharray="5,5" />
                        <path d="M10,146 L220,98" stroke="#3b82f6" strokeWidth="6" strokeOpacity="0.8" strokeLinecap="butt" />
                        <line x1="120" y1="150" x2="200" y2="150" stroke="#ef4444" strokeWidth="2" />
                        <line x1="120" y1="145" x2="120" y2="155" stroke="#ef4444" strokeWidth="2" />
                        <line x1="200" y1="145" x2="200" y2="155" stroke="#ef4444" strokeWidth="2" />
                        <text x="160" y="165" fontSize="10" textAnchor="middle" fill="#ef4444" fontWeight="bold">24" MIN. INSIDE</text>
                        <path d="M15,135 L15,125 L215,80 L215,90" fill="none" stroke="#2563eb" strokeWidth="1.5" />
                        <rect x="85" y="95" width="60" height="18" rx="4" fill="white" stroke="#2563eb" />
                        <text x="115" y="107" fontSize="9" textAnchor="middle" fill="#2563eb" fontWeight="bold">IWS LAYER</text>
                        <text x="300" y="100" fontSize="10" fill="#64748b">
                            <tspan x="300" dy="0" fontWeight="bold">CALCULATION:</tspan>
                            <tspan x="300" dy="12">Overhang + Wall + 24"</tspan>
                            <tspan x="300" dy="12">= Total Base Length</tspan>
                        </text>
                    </svg>
                </div>
                <div className="text-xs text-slate-600 leading-relaxed flex-1">
                    <div className="mb-4">
                        <strong>Why this matters:</strong> Building code requires the Ice Barrier to extend from the eave's edge to a point at least <strong>24 inches</strong> inside the exterior wall line of the building.
                    </div>
                    <div className="bg-slate-100 p-3 rounded border border-slate-200 mb-3">
                         <div className="font-bold text-slate-800 mb-1 text-[11px] uppercase tracking-wide">Project Specific Calculation</div>
                         <ul className="space-y-1 font-mono text-[11px]">
                             <li className="flex justify-between"><span>Your Overhang:</span> <span>{overhang}"</span></li>
                             <li className="flex justify-between"><span>Inside Wall Req:</span> <span>+ 24"</span></li>
                             <li className="flex justify-between pt-1 border-t border-slate-300 font-bold text-blue-700">
                                 <span>Total Coverage Needed:</span> <span>= {requiredReach}"</span>
                             </li>
                         </ul>
                    </div>
                    <div className={`p-2 rounded border text-[11px] font-bold flex items-center gap-2 ${rowsNeeded > 1 ? 'bg-yellow-50 border-yellow-200 text-yellow-800' : 'bg-green-50 border-green-200 text-green-800'}`}>
                         {rowsNeeded > 1 ? <AlertTriangle size={14}/> : <CheckCircle2 size={14}/>}
                         {rowsNeeded > 1 
                            ? `Standard roll width (36") is insufficient. 2 ROWS of Ice & Water Shield are required.` 
                            : `Standard roll width (36") is sufficient to meet code.`}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const ScopeAudit: React.FC<ScopeAuditProps> = ({ job, setJob }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isGeneratingCompliance, setIsGeneratingCompliance] = useState(false);

  const handleDownload = () => {
    const element = document.getElementById('scope-audit-content');
    if (!element) return;
    setIsDownloading(true);
    const html2pdf = (window as any).html2pdf;
    if (!html2pdf) { 
        alert("PDF Library not ready"); 
        setIsDownloading(false); 
        return; 
    }

    const opt = {
        margin: 0.4,
        filename: `ScopeList_${job.customerName.replace(/[^a-zA-Z0-9]/g, '_') || 'Project'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };

    html2pdf().set(opt).from(element).save()
      .then(() => setIsDownloading(false))
      .catch((err: any) => {
        console.error("PDF Error", err);
        setIsDownloading(false);
      });
  };

  const handleGenerateCompliance = async () => {
    setIsGeneratingCompliance(true);
    const result = await generateComplianceReport(job);
    
    if (result) {
        setJob({ 
            ...job, 
            complianceReport: result.complianceReport,
            permitRequired: result.permitRequired,
            buildingDepartment: result.buildingDepartment,
            complianceSources: result.sources || []
        });
    } else {
        setJob({ ...job, complianceReport: "Error: Unable to generate report. Please try again." });
    }
    
    setIsGeneratingCompliance(false);
  };

  const toggleCodeRequired = (key: string) => {
      const current = new Set(job.codeRequiredItems || []);
      if (current.has(key)) {
          current.delete(key);
      } else {
          current.add(key);
      }
      setJob({ ...job, codeRequiredItems: Array.from(current) });
  };
  
  const removePhotoFromScope = (photoId: string) => {
      const currentExcluded = new Set(job.excludedScopePhotoIds || []);
      if (currentExcluded.has(photoId)) {
          currentExcluded.delete(photoId);
      } else {
          currentExcluded.add(photoId);
      }
      setJob({ ...job, excludedScopePhotoIds: Array.from(currentExcluded) });
  };

  return (
    <div className="space-y-8" id="scope-audit-content">
        {/* Header */}
        <div className="flex justify-between items-center bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-lg">
            <div>
                <h2 className="text-xl font-bold text-white">Scope Audit</h2>
                <p className="text-xs text-slate-400">Review line items & verify compliance</p>
            </div>
            <button 
                onClick={handleDownload}
                disabled={isDownloading}
                className="bg-slate-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-600 transition-colors font-bold shadow-md"
            >
                {isDownloading ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                <span>PDF Audit</span>
            </button>
        </div>

        {/* Compliance Section */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <BookOpen size={20} className="text-blue-600" /> Weather & Code Verification
                </h3>
                {!job.complianceReport && (
                    <button 
                        onClick={handleGenerateCompliance}
                        disabled={isGeneratingCompliance}
                        className="text-blue-600 text-sm flex items-center gap-1 font-bold hover:text-blue-700"
                    >
                        {isGeneratingCompliance ? <Loader2 className="animate-spin" size={14} /> : <CloudLightning size={14} />}
                        {isGeneratingCompliance ? 'Analyzing...' : 'Run Verification'}
                    </button>
                )}
            </div>

            {job.complianceReport ? (
                <div className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm">
                        <FormattedReport text={job.complianceReport} />
                    </div>
                    {job.complianceSources && job.complianceSources.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {job.complianceSources.map((source, idx) => (
                                <a key={idx} href={source.uri} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] bg-blue-50 text-blue-600 px-2 py-1 rounded hover:underline">
                                    <Link size={10} /> {source.title}
                                </a>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <div className="text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-300">
                    <p className="text-sm text-slate-500">Run verification to check for hail history and local code requirements.</p>
                </div>
            )}
        </div>

        {/* Scope Items */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-6">
                <Layers size={20} className="text-slate-500" /> Line Items & Upgrades
            </h3>
            
            <div className="space-y-2">
                {Object.entries(job.accessories).map(([key, count]) => {
                    if ((count as number) <= 0) return null;
                    const isCodeReq = (job.codeRequiredItems || []).includes(key);
                    
                    return (
                        <div key={key} className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 transition-colors">
                            <div>
                                <div className="font-bold text-slate-800 text-sm">{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</div>
                                <div className="text-xs text-slate-500">Quantity: {count}</div>
                            </div>
                            <button 
                                onClick={() => toggleCodeRequired(key)}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-bold transition-colors ${isCodeReq ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'}`}
                            >
                                {isCodeReq ? <ShieldAlert size={14} /> : <ShieldAlert size={14} className="opacity-30" />}
                                {isCodeReq ? 'Code Required' : 'Mark as Code'}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>

        {/* Photos Review */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-6">
                <Camera size={20} className="text-slate-500" /> Photo Review
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(job.photos || []).map(photo => {
                    const isExcluded = (job.excludedScopePhotoIds || []).includes(photo.id);
                    if (!photo.url) return null;

                    return (
                        <div key={photo.id} className={`relative group rounded-lg overflow-hidden border-2 ${isExcluded ? 'border-red-300 opacity-50' : 'border-transparent'}`}>
                            <div className="aspect-square bg-slate-100">
                                <SmartImage src={photo.url} className="w-full h-full object-cover" />
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 bg-black/60 p-1 text-[10px] text-white truncate text-center">
                                {photo.label}
                            </div>
                            <button 
                                onClick={() => removePhotoFromScope(photo.id)}
                                className={`absolute top-2 right-2 p-1.5 rounded-full shadow-sm transition-colors cursor-pointer ${isExcluded ? 'bg-red-600 text-white' : 'bg-white/80 text-slate-700 hover:bg-white'}`}
                                title={isExcluded ? "Include in Report" : "Exclude from Report"}
                            >
                                {isExcluded ? <PlusCircle size={14} /> : <X size={14} />}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    </div>
  );
};
