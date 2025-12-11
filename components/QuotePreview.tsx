
import React, { useState, useEffect, useMemo } from 'react';
import { JobData, Accessories, ActionType, UnderlaymentType, ValleyType, SidingType, DeckMaterial } from '../types';
import { generateScopeOfWork, generateComplianceReport } from '../services/geminiService';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Wand2, Loader2, Printer, CheckCircle2, Trash2, Hammer, AlertTriangle, CloudLightning, BookOpen, FileCheck, Building2, Link, Layers, Download, Ruler, PlusCircle, Percent, ShieldAlert, X, CheckSquare, Square, Share2, Copy, Grid3X3, PaintBucket, LayoutGrid } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { MASTER_WINDOWS } from '../products';

interface QuotePreviewProps {
  job: JobData;
  setJob: (job: JobData) => void;
  onDownload?: () => void;
}

const FormattedReport: React.FC<{ text: string }> = ({ text }) => {
    // Simple Markdown Parser for specific structure
    const parseLine = (line: string, idx: number) => {
        const trimmed = line.trim();
        
        // H2 Headers (##)
        if (trimmed.startsWith('## ')) {
            return (
                <h3 key={idx} className="text-lg md:text-xl font-bold text-slate-900 uppercase tracking-wide mt-6 mb-3 pb-1 border-b-2 border-slate-200 font-sans">
                    {trimmed.replace(/^##\s+/, '')}
                </h3>
            );
        }
        
        // H3 Headers (###)
        if (trimmed.startsWith('### ')) {
            return (
                <h4 key={idx} className="text-base font-bold text-slate-800 mt-4 mb-2 font-sans">
                    {trimmed.replace(/^###\s+/, '')}
                </h4>
            );
        }

        // Bullet Points
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
             return (
                 <li key={idx} className="ml-5 list-disc pl-1 mb-1 text-slate-700 leading-relaxed">
                     {renderBold(trimmed.replace(/^[-*]\s+/, ''))}
                 </li>
             );
        }

        // Empty Lines
        if (!trimmed) return <div key={idx} className="h-2" />;

        // Standard Paragraphs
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
                        {/* Definitions */}
                        <defs>
                            <pattern id="diagonalHatch" patternUnits="userSpaceOnUse" width="4" height="4">
                                <path d="M-1,1 l2,-2 M0,4 l4,-4 M3,5 l2,-2" style={{stroke: '#3b82f6', strokeWidth: 1, opacity: 0.5}} />
                            </pattern>
                        </defs>

                        {/* Wall Structure */}
                        <rect x="100" y="150" width="20" height="100" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
                        <text x="110" y="220" fontSize="10" textAnchor="middle" fill="#64748b" transform="rotate(-90 110,220)" fontWeight="bold">EXT. WALL</text>
                        
                        {/* Roof Deck Triangle (approx 6/12 pitch visual) */}
                        <path d="M10,150 L450,50 L450,150 Z" fill="#f8fafc" stroke="none" />
                        <line x1="10" y1="150" x2="450" y2="50" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
                        
                        {/* Soffit/Overhang Line */}
                        <line x1="10" y1="150" x2="100" y2="150" stroke="#334155" strokeWidth="2" />
                        <text x="55" y="165" fontSize="10" textAnchor="middle" fill="#475569" fontWeight="bold">SOFFIT</text>
                        
                        {/* Ceiling Line (Interior) */}
                        <line x1="120" y1="150" x2="450" y2="150" stroke="#94a3b8" strokeWidth="1" strokeDasharray="5,5" />

                        {/* Ice & Water Layer (Blue Highlight) */}
                        {/* Covering Soffit (90px) + Wall (20px) + 24" Interior (approx 80px scale) */}
                        <path d="M10,146 L220,98" stroke="#3b82f6" strokeWidth="6" strokeOpacity="0.8" strokeLinecap="butt" />
                        
                        {/* 24" Requirement Measurement */}
                        <line x1="120" y1="150" x2="200" y2="150" stroke="#ef4444" strokeWidth="2" />
                        <line x1="120" y1="145" x2="120" y2="155" stroke="#ef4444" strokeWidth="2" />
                        <line x1="200" y1="145" x2="200" y2="155" stroke="#ef4444" strokeWidth="2" />
                        <text x="160" y="165" fontSize="10" textAnchor="middle" fill="#ef4444" fontWeight="bold">24" MIN. INSIDE</text>

                        {/* Bracket for IWS */}
                        <path d="M15,135 L15,125 L215,80 L215,90" fill="none" stroke="#2563eb" strokeWidth="1.5" />
                        <rect x="85" y="95" width="60" height="18" rx="4" fill="white" stroke="#2563eb" />
                        <text x="115" y="107" fontSize="9" textAnchor="middle" fill="#2563eb" fontWeight="bold">IWS LAYER</text>
                        
                        {/* Formula Annotations */}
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

export const QuotePreview: React.FC<QuotePreviewProps> = ({ job, setJob, onDownload }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingCompliance, setIsGeneratingCompliance] = useState(false);
  const [shareLinkCopied, setShareLinkCopied] = useState(false);

  // Set document title for PDF filename
  useEffect(() => {
    if (job.customerName) {
        document.title = `Quote_${job.customerName.replace(/[^a-zA-Z0-9]/g, '_')}`;
    } else {
        document.title = 'ProRoof_Quote';
    }
    
    return () => {
        document.title = 'ProRoof Quote & Inspect';
    };
  }, [job.customerName]);

  const removePhotoFromQuote = (photoId: string) => {
      const currentExcluded = new Set(job.excludedQuotePhotoIds || []);
      currentExcluded.add(photoId);
      setJob({ ...job, excludedQuotePhotoIds: Array.from(currentExcluded) });
  };
  
  const toggleOptionalItem = (itemId: string) => {
      if (!job.customItems) return;
      const updatedItems = job.customItems.map(item => 
        item.id === itemId ? { ...item, isSelected: !item.isSelected } : item
      );
      setJob({ ...job, customItems: updatedItems });
  };
  
  const handleShare = () => {
      if (job.id) {
          // Use production URL for sharing, unless explicitly on localhost
          const baseUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
            ? window.location.origin 
            : 'https://fieldquote.vercel.app';
            
          const url = `${baseUrl}/?jobId=${job.id}`;
          navigator.clipboard.writeText(url).then(() => {
              setShareLinkCopied(true);
              setTimeout(() => setShareLinkCopied(false), 2000);
          });
      } else {
          alert("Please save the project first to generate a link.");
      }
  };

  const getPricingKey = (key: string) => {
    if (key.startsWith('gutters')) return key.replace('gutters', 'gutter');
    if (key.startsWith('downspouts')) return key.replace('downspouts', 'downspout');
    if (key.startsWith('gutterGuards')) return key.replace('gutterGuards', 'gutterGuard');
    return key;
  };

  const getAddItems = () => {
      // 1. Accessories ending in 'Add' with quantity > 0 OR Code Req items
      const codeReqSet = new Set(job.codeRequiredItems || []);
      const addKeys = ['guttersAdd', 'downspoutsAdd', 'gutterGuardsAdd'];

      const accItems = (Object.entries(job.accessories) as [string, number][])
        .filter(([key, count]) => {
            if (count <= 0) return false;
            // Include if it's a standard 'Add' item
            if (addKeys.includes(key)) return true;
            // Include if explicitly marked as Code Required (inheriting from Audit)
            if (codeReqSet.has(key)) return true;
            return false;
        })
        .map(([key, count]) => ({ key, count, isComponent: false }));

      // 2. Removal components marked as ActionType.ADD (Matching Scope Audit)
      const compItems = (Object.entries(job.removal.components) as [string, any][])
        .filter(([key, val]) => val === ActionType.ADD)
        .map(([key, _]) => ({ key, count: 1, isComponent: true }));

      return [...accItems, ...compItems];
  };

  const getPricingForItem = (key: string, count: number, isComponent: boolean) => {
      const multiplier = 1 + job.pricing.profitMargin/100;

      if (isComponent) {
          let estimatedCost = 0;
          
          if (key === 'iceWaterEave') {
              const len = job.measurements.eaveLength || 0;
              const rolls = len > 0 ? Math.ceil(len / 65) : 1;
              estimatedCost = rolls * job.pricing.accessories.iceWater;
          } else if (key === 'iceWaterValley') {
              const len = job.measurements.valleyLength || 0;
              const rolls = len > 0 ? Math.ceil(len / 65) : 1;
              estimatedCost = rolls * job.pricing.accessories.iceWater;
          } else if (key === 'iceWaterRake') {
              const len = job.measurements.rakeLength || 0;
              const rolls = len > 0 ? Math.ceil(len / 65) : 1;
              estimatedCost = rolls * job.pricing.accessories.iceWater;
          } else if (key === 'dripEdgeEave') {
              const len = job.measurements.eaveLength || 0;
              const pcs = len > 0 ? Math.ceil(len / 10) : 1;
              estimatedCost = pcs * job.pricing.accessories.dripEdge;
          } else if (key === 'dripEdgeRake') {
              const len = job.measurements.rakeLength || 0;
              const pcs = len > 0 ? Math.ceil(len / 10) : 1;
              estimatedCost = pcs * job.pricing.accessories.dripEdge;
          } else if (key === 'starterShinglesEave') {
              estimatedCost = (job.measurements.eaveLength || 0) * job.pricing.linear.starter;
          } else if (key === 'existingRidgeVent') {
              const len = job.measurements.ridgeLength || 0;
              const pcs = len > 0 ? Math.ceil(len / 4) : 1;
              estimatedCost = pcs * job.pricing.accessories.ridgeVent;
          }
          
          return estimatedCost * multiplier;
      }

      // Existing Logic for standard accessories
      const pricingKey = getPricingKey(key);
      let unitPrice = 0;
      
      // @ts-ignore
      if (pricingKey in job.pricing.accessories) unitPrice = job.pricing.accessories[pricingKey] || 0;
      
      const totalCost = (count * unitPrice) * multiplier;
      
      return totalCost;
  };

  const calculateAdditionsBreakdown = () => {
      const addItems = getAddItems();
      const codeReqSet = new Set(job.codeRequiredItems || []);
      const customItems = job.customItems || [];
      
      let codeTotal = 0;
      let upgradeTotal = 0;

      // Standard items marked as Add or Code
      addItems.forEach(({key, count, isComponent}) => {
          const itemTotal = getPricingForItem(key, count, isComponent);

          if (codeReqSet.has(key)) {
              codeTotal += itemTotal;
          } else {
              upgradeTotal += itemTotal;
          }
      });
      
      // Custom Items
      customItems.forEach(item => {
          if (item.type === 'existing') return;
          
          const multiplier = 1 + job.pricing.profitMargin/100;
          const cost = (item.quantity * item.pricePerUnit) * multiplier;
          
          if (item.type === 'code') {
              codeTotal += cost;
          } else if (item.type === 'optional' && item.isSelected) {
              upgradeTotal += cost;
          }
      });

      return { codeTotal, upgradeTotal };
  };

  const pricingCalculations = useMemo(() => {
    const calculateTotal = (tierName: 'good' | 'better' | 'best') => {
        const { measurements, accessories, pricing, removal, scope, sidingMeasurements, sidingScope, windowDetails } = job;
        
        let totalBaseCost = 0;
        let totalStorySurcharges = 0;
        let totalSteepSurcharges = 0;
        let totalUnderlaymentCost = 0;
        let linearCost = 0;
        
        const wasteMult = 1 + measurements.wasteFactor / 100;

        // --- ROOFING COSTS ---
        if (scope.roof) {
            // Calculate total square footage needed (gross)
            const grossSquares = measurements.squaresLayered.reduce((acc, l) => acc + l.squares, 0) * wasteMult;
            
            // Calculate deducted square footage for underlayment (since IWS takes its place)
            const iwsDeductionSq = accessories.iceWaterShield * 2; 
            const netUnderlaymentSquares = Math.max(0, grossSquares - iwsDeductionSq);

            // Calculate costs per story layer
            measurements.squaresLayered.forEach(layer => {
                const actualSquares = layer.squares * wasteMult;
                
                // Base Material & Labor (Using specific tier price)
                const materialRate = pricing.shingles[tierName].pricePerSq;
                let baseRate = materialRate + pricing.laborPerSq;

                totalBaseCost += actualSquares * baseRate;
                
                // Story Surcharge
                if (layer.story > 1) {
                    totalStorySurcharges += actualSquares * pricing.surcharges.story;
                }
                
                // Steep Surcharge
                if (measurements.pitch > 7) {
                    totalSteepSurcharges += actualSquares * pricing.surcharges.steep;
                }
            });
            
            // Underlayment Cost
            const underlayType = removal.components.underlaymentInstall;
            let underlayRate = 0;
            if (underlayType === UnderlaymentType.FELT_15) underlayRate = pricing.underlayment.felt15;
            else if (underlayType === UnderlaymentType.FELT_30) underlayRate = pricing.underlayment.felt30;
            else if (underlayType === UnderlaymentType.SYNTHETIC) underlayRate = pricing.underlayment.synthetic;
            else if (underlayType === UnderlaymentType.ICE_WATER_FULL) underlayRate = pricing.underlayment.iceWaterFull;
            
            totalUnderlaymentCost = netUnderlaymentSquares * underlayRate;

            // Linear Items
            linearCost = 
            (measurements.ridgeLength * pricing.linear.ridge) +
            (measurements.hipLength * pricing.linear.hip) +
            (measurements.rakeLength * pricing.linear.rake) +
            (measurements.eaveLength * pricing.linear.eave) +
            (measurements.transitionLength * pricing.linear.transition) +
            (measurements.parapetLength * pricing.linear.parapet) +
            (measurements.miscLength * pricing.linear.misc) +
            ((measurements.wallFlashing + measurements.stepFlashing) * pricing.linear.flashing);

            // Valley Pricing
            let valleyPrice = pricing.linear.valley; // Base labor/mat
            const valleyType = removal.components.valleyInstall;
            if (valleyType === ValleyType.METAL) valleyPrice += pricing.valley.metal;
            if (valleyType === ValleyType.W_METAL) valleyPrice += pricing.valley.wMetal;
            if (valleyType === ValleyType.COPPER) valleyPrice += pricing.valley.copper;
            
            if (removal.components.valleyRemove !== ValleyType.NONE) {
                valleyPrice += pricing.valley.removal || 0;
            }

            linearCost += measurements.valleyLength * valleyPrice;
            
            // Starter Strip
            let starterLength = 0;
            if (removal.components.starterShinglesEave !== ActionType.NONE) starterLength += measurements.eaveLength;
            if (removal.components.starterShinglesRake !== ActionType.NONE) starterLength += measurements.rakeLength;
            linearCost += starterLength * (pricing.linear.starter || 0);
        }

        // --- ACCESSORIES (Standard) ---
        const accessoryCost = 
        (accessories.ridgeCaps * pricing.accessories.ridgeCap) +
        (accessories.dripEdge * pricing.accessories.dripEdge) +
        (accessories.iceWaterShield * pricing.accessories.iceWater) +
        (accessories.sheathing * pricing.accessories.sheathing) +
        (accessories.wallFlashing * pricing.accessories.wallFlashing) +
        (accessories.stepFlashing * pricing.accessories.stepFlashing) +

        // Rain Management
        (accessories.guttersReplace * (pricing.accessories.gutterReplace || 0)) +
        (accessories.guttersDetachReset * (pricing.accessories.gutterReset || 0)) +
        (accessories.guttersAdd * (pricing.accessories.gutterAdd || 0)) +
        
        (accessories.downspoutsReplace * (pricing.accessories.downspoutReplace || 0)) +
        (accessories.downspoutsDetachReset * (pricing.accessories.downspoutReset || 0)) +
        (accessories.downspoutsAdd * (pricing.accessories.downspoutAdd || 0)) +

        (accessories.gutterGuardsReplace * (pricing.accessories.gutterGuardReplace || 0)) +
        (accessories.gutterGuardsDetachReset * (pricing.accessories.gutterGuardReset || 0)) +
        (accessories.gutterGuardsAdd * (pricing.accessories.gutterGuardAdd || 0)) +

        // Vents & Penetrations
        (accessories.ridgeVents * pricing.accessories.ridgeVent) +
        (accessories.offRidgeVents * pricing.accessories.offRidgeVent) +
        (accessories.boxVents * pricing.accessories.boxVent) +
        (accessories.turbineVents * pricing.accessories.turbineVent) +
        (accessories.powerAtticFans * pricing.accessories.powerFan) +
        (accessories.bathVents * pricing.accessories.bathVent) +
        (accessories.kitchenVents * pricing.accessories.kitchenVent) +
        
        (accessories.pipeJacks * pricing.accessories.pipeJack) +
        (accessories.leadTops * pricing.accessories.leadTop) +
        (accessories.exhaustCaps * pricing.accessories.exhaustCap) +
        (accessories.rainCaps * pricing.accessories.rainCap) +
        (accessories.electricalMast * pricing.accessories.elecMast) +
        
        // Skylights & Solar
        (accessories.skylightFlashing * pricing.accessories.skylightFlash) +
        (accessories.skylightReplacement * pricing.accessories.skylightReplace) +
        (accessories.solarTubes * pricing.accessories.solarTube) +
        (accessories.solarPanels * pricing.accessories.solarPanel) +
        
        // Chimney & Wall
        (accessories.chimneyFlashing * pricing.accessories.chimneyFlash) +
        (accessories.chimneyCricket * pricing.accessories.chimneyCricket) +
        (accessories.counterFlashing * pricing.accessories.counterFlash) +
        (accessories.cupola * pricing.accessories.cupola) +
        
        // Misc
        (accessories.satelliteDishes * pricing.accessories.satellite) +
        (accessories.antennas * pricing.accessories.antenna);

        // --- REMOVAL ---
        let removalCost = 0;
        if (scope.roof) {
            const squaresTotal = measurements.squaresLayered.reduce((acc, s) => acc + s.squares, 0) * wasteMult;
            removalCost += squaresTotal * (removal.layers.length * 50); // Base tear off
            if (removal.components.isAsbestos) {
                removalCost += squaresTotal * pricing.removal.asbestosPerSq;
            }
        }

        const dumpsterCost = (removal.dumpster?.count || 1) * 600;
        
        // --- SIDING COSTS ---
        let sidingCost = 0;
        if (scope.siding && sidingMeasurements && sidingScope) {
            const sidingWasteMult = 1 + (sidingMeasurements.wasteFactor / 100);
            const grossWallSq = sidingMeasurements.netWallArea * sidingWasteMult;
            const grossWallSquares = grossWallSq / 100;

            // Removal
            if (sidingScope.removeType !== 'None') {
                sidingCost += grossWallSquares * (pricing.siding?.removal || 0);
            }

            // Material & Labor
            const materialRate = sidingScope.installType === SidingType.HARDIE 
                ? (pricing.siding?.hardieMaterial || 0) 
                : (pricing.siding?.vinylMaterial || 0);
            
            const laborRate = sidingScope.installType === SidingType.HARDIE 
                ? (pricing.siding?.laborHardie || 0) 
                : (pricing.siding?.laborVinyl || 0);

            sidingCost += grossWallSquares * (materialRate + laborRate);

            // Components
            sidingCost += (accessories.sidingCorners || 0) * (pricing.siding?.cornerPost || 0);
            sidingCost += (accessories.sidingJChannel || 0) * (pricing.siding?.jChannel || 0);
            sidingCost += (accessories.sidingStarter || 0) * (pricing.siding?.starter || 0);
            
            // Accessories
            sidingCost += (accessories.mountingBlocks || 0) * (pricing.accessories?.mountingBlock || 0);
            sidingCost += (accessories.splitBlocks || 0) * (pricing.accessories?.splitBlock || 0);
            sidingCost += (accessories.dryerVents || 0) * (pricing.accessories?.dryerVent || 0);
            sidingCost += (accessories.shutters || 0) * (pricing.accessories?.shutters || 0);

            if (sidingScope.houseWrap) sidingCost += grossWallSquares * (pricing.siding?.houseWrap || 0);
            if (sidingScope.insulation) sidingCost += grossWallSquares * (pricing.siding?.insulation || 0);
        }

        // --- WINDOWS COSTS ---
        let windowsCost = 0;
        if (scope.windows && pricing.windows) {
            const laborPerUnit = pricing.windows.installLabor || 0;
            
            // Determine Base Material Price Logic
            // If a specific Product ID is selected, look it up in the Catalog Prices
            // Else fall back to generic small/standard/large prices
            
            const getWindowPrice = (type: 'small' | 'standard' | 'large' | 'slider' | 'entry') => {
                let basePrice = 0;
                
                // If a specific product line is selected, use its base price
                if (windowDetails?.productId && pricing.windowCatalogPrices) {
                    const catalogPrice = pricing.windowCatalogPrices[windowDetails.productId] || 0;
                    if (catalogPrice > 0) {
                        // Apply size multipliers to the catalog base price
                        if (type === 'small') basePrice = catalogPrice * 0.7;
                        else if (type === 'standard') basePrice = catalogPrice;
                        else if (type === 'large') basePrice = catalogPrice * 1.5;
                        else if (type === 'slider') basePrice = catalogPrice * 2.5; // Patio door
                        else if (type === 'entry') basePrice = 1200; // Entry doors usually distinct
                    }
                }

                // Fallback to generic if no catalog price found or selected
                if (basePrice === 0) {
                    if (type === 'small') basePrice = pricing.windows.smallUnit;
                    else if (type === 'standard') basePrice = pricing.windows.standardUnit;
                    else if (type === 'large') basePrice = pricing.windows.largeUnit;
                    else if (type === 'slider') basePrice = pricing.windows.sliderDoor;
                    else if (type === 'entry') basePrice = pricing.windows.entryDoor;
                }
                
                return basePrice + laborPerUnit;
            };

            windowsCost += (accessories.windowSmall || 0) * getWindowPrice('small');
            windowsCost += (accessories.windowStandard || 0) * getWindowPrice('standard');
            windowsCost += (accessories.windowLarge || 0) * getWindowPrice('large');
            windowsCost += (accessories.slidingGlassDoor || 0) * getWindowPrice('slider');
            windowsCost += (accessories.entryDoorSingle || 0) * getWindowPrice('entry');
            windowsCost += (accessories.entryDoorDouble || 0) * (getWindowPrice('entry') * 1.8);
        }

        // --- PAINT COSTS ---
        let paintCost = 0;
        if (scope.paint && pricing.paint) {
            // Body (Using Siding Net Area as proxy if exists, else 0)
            const bodyArea = sidingMeasurements ? sidingMeasurements.netWallArea : 0;
            const bodyRate = (pricing.paint.bodyLabor || 0) + (pricing.paint.bodyMaterial || 0);
            paintCost += bodyArea * bodyRate;

            // Trim
            const trimRate = (pricing.paint.trimLabor || 0) + (pricing.paint.trimMaterial || 0);
            paintCost += (measurements.paintTrimLength || 0) * trimRate;
            
            // Doors
            paintCost += (measurements.exteriorDoorCount || 0) * 150; // Flat rate $150 per door paint
        }

        // --- DECK COSTS ---
        let deckCost = 0;
        if (scope.deck && pricing.deck) {
            const deckMaterialRate = job.deckMaterial === DeckMaterial.COMPOSITE_TREX || job.deckMaterial === DeckMaterial.COMPOSITE_AZEK 
                ? pricing.deck.composite 
                : pricing.deck.treatedWood;
            
            const deckBaseRate = (pricing.deck.laborPerSq || 0) + (deckMaterialRate || 0);
            deckCost += (measurements.deckArea || 0) * deckBaseRate;

            // Railing
            const railingRate = job.deckMaterial === DeckMaterial.COMPOSITE_TREX || job.deckMaterial === DeckMaterial.COMPOSITE_AZEK 
                ? pricing.deck.railingAluminum // Assume Alu for composite
                : pricing.deck.railingWood;
            deckCost += (measurements.deckRailing || 0) * (railingRate || 0);

            // Footings
            deckCost += (accessories.deckFootings || 0) * (pricing.deck.footing || 0);
            
            // Stairs (Approx $100 per riser)
            deckCost += (accessories.deckStairRisers || 0) * 100;
        }

        // Custom Items Cost Calculation
        let customItemsCost = 0;
        if (job.customItems) {
            job.customItems.forEach(item => {
                // 'optional' items only count if selected
                if (item.type === 'optional' && !item.isSelected) return;
                
                const multiplier = 1 + pricing.profitMargin / 100;
                customItemsCost += (item.quantity * item.pricePerUnit) * multiplier;
            });
        }

        const subtotal = totalBaseCost + totalUnderlaymentCost + totalStorySurcharges + totalSteepSurcharges + linearCost + accessoryCost + removalCost + dumpsterCost + customItemsCost + sidingCost + windowsCost + paintCost + deckCost;
        const margin = subtotal * (pricing.profitMargin / 100);
        
        const grossTotal = subtotal + margin;
        const discountAmount = grossTotal * ((job.discountPercentage || 0) / 100);

        return grossTotal - discountAmount;
    };

    return {
        good: calculateTotal('good'),
        better: calculateTotal('better'),
        best: calculateTotal('best')
    };
  }, [job.measurements, job.accessories, job.pricing, job.removal, job.discountPercentage, job.customItems, job.sidingMeasurements, job.sidingScope, job.scope, job.windowDetails, job.deckMaterial, job.paintColors]);

  const { good: goodPrice, better: betterPrice, best: bestPrice } = pricingCalculations;

  const chartData = [
    { name: 'Good', price: Math.round(goodPrice), desc: job.pricing.shingles.good.name, warranty: job.pricing.shingles.good.warranty },
    { name: 'Better', price: Math.round(betterPrice), desc: job.pricing.shingles.better.name, warranty: job.pricing.shingles.better.warranty },
    { name: 'Best', price: Math.round(bestPrice), desc: job.pricing.shingles.best.name, warranty: job.pricing.shingles.best.warranty },
  ];

  const handleGenerateAI = async () => {
    setIsGenerating(true);
    const summary = await generateScopeOfWork(job);
    setJob({ ...job, generatedSummary: summary });
    setIsGenerating(false);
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

  const getStandardAccessories = () => {
    // Exclude keys that appear in getAddItems (Accessory type only) to avoid duplication
    const addItems = getAddItems().filter(i => !i.isComponent).map(i => i.key);
    const sKeys = ['sidingPanels', 'sidingCorners', 'sidingJChannel', 'sidingStarter', 'mountingBlocks', 'splitBlocks', 'dryerVents', 'shutters'];
    const wKeys = ['windowSmall', 'windowStandard', 'windowLarge', 'slidingGlassDoor', 'entryDoorSingle', 'entryDoorDouble'];
    const dKeys = ['deckFootings', 'deckPostWraps', 'deckStairRisers'];
    
    return (Object.entries(job.accessories) as [string, number][])
        .filter(([key, count]) => !addItems.includes(key) && !sKeys.includes(key) && !wKeys.includes(key) && !dKeys.includes(key) && count > 0);
  };

  const formatAccessoryLabel = (key: string) => {
      if (key === 'sheathing') return 'Decking / Sheathing (Sheets)';
      if (key === 'ridgeCaps') return 'Ridge & Hip Caps (Bundles)';
      if (key === 'dripEdge') return 'Drip Edge (10\' pcs)';
      if (key === 'iceWaterShield') return 'Ice & Water Shield (Rolls)';
      if (key === 'wallFlashing') return 'Wall Flashing (10\' pcs)';
      if (key === 'stepFlashing') return 'Step Flashing (Tins)';
      if (key.includes('Replace')) return key.replace('Replace', ' Replace (LF)');
      if (key.includes('DetachReset')) return key.replace('DetachReset', ' D&R (LF)');
      if (key.includes('Add')) return key.replace('Add', ' Add New (LF)');
      if (key === 'ridgeVents' || key === 'offRidgeVents') return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()) + " (4' pc)";
      
      let label = key.replace(/([A-Z])/g, ' $1').trim().replace(/^./, str => str.toUpperCase());
      return label;
  };

  const totalSquares = job.measurements.squaresLayered.reduce((sum, item) => sum + item.squares, 0);
  const maxStories = Math.max(...job.measurements.squaresLayered.map(s => s.story));
  const showIceWaterDiagram = 
    job.accessories.iceWaterShield > 0 || 
    job.removal.components.iceWaterEave !== ActionType.NONE || 
    job.removal.components.iceWaterValley !== ActionType.NONE || 
    job.removal.components.iceWaterRake !== ActionType.NONE;
  
  // Filter photos based on exclusions
  const safePhotos = Array.isArray(job.photos) ? job.photos : [];
  const visiblePhotos = safePhotos.filter(p => p.url && !(job.excludedQuotePhotoIds || []).includes(p.id));
  
  // Separation of items
  const addItems = getAddItems();
  const codeReqSet = new Set(job.codeRequiredItems || []);
  const upgradeItems = addItems.filter(({key}) => !codeReqSet.has(key));
  const codeItems = addItems.filter(({key}) => codeReqSet.has(key));
  
  // Custom Items Separation
  const customItems = job.customItems || [];
  const customExisting = customItems.filter(i => i.type === 'existing');
  const customCode = customItems.filter(i => i.type === 'code');
  const customOptional = customItems.filter(i => i.type === 'optional');

  const { codeTotal, upgradeTotal } = calculateAdditionsBreakdown();

  // Helper to display window brand info
  const windowManuf = MASTER_WINDOWS.find(m => m.id === job.windowDetails?.manufacturerId);
  const windowProd = windowManuf?.products.find(p => p.id === job.windowDetails?.productId);
  const windowDisplay = windowManuf ? `${windowManuf.name} ${windowProd?.name || ''}` : job.windowBrand;

  return (
    <div className="space-y-8 print:space-y-6">
      {/* Header Controls */}
      <div className="flex justify-between items-center no-print bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-lg">
        <div>
            <h2 className="text-xl font-bold text-white">Quote Preview</h2>
            <p className="text-xs text-slate-400">Generate & customize the final proposal</p>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
            {/* Share Button */}
            <button 
                onClick={handleShare}
                className="bg-slate-700 border border-slate-600 text-slate-200 px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-600 transition-colors shadow-sm"
            >
                {shareLinkCopied ? <CheckCircle2 size={18} className="text-green-400"/> : <Share2 size={18} />}
                <span className="hidden md:inline">{shareLinkCopied ? 'Link Copied!' : 'Share Link'}</span>
            </button>

            <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 shadow-sm">
                <Percent size={16} className="text-slate-500" />
                <div className="flex flex-col">
                    <label className="text-[9px] font-bold text-slate-500 uppercase leading-none">Discount</label>
                    <div className="flex items-center">
                        <input 
                            type="number" 
                            min="0" 
                            max="10" 
                            step="0.5"
                            value={job.discountPercentage || 0}
                            onChange={(e) => {
                                let val = parseFloat(e.target.value);
                                if (val < 0) val = 0;
                                if (val > 10) val = 10;
                                setJob({ ...job, discountPercentage: val });
                            }}
                            className="w-10 text-sm font-bold outline-none text-right p-0 m-0 bg-transparent text-white"
                        />
                        <span className="text-sm font-bold text-slate-400">%</span>
                    </div>
                </div>
            </div>
            <button 
                type="button"
                onClick={onDownload} 
                className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition-colors font-bold shadow-md"
            >
                <Download size={18} /> <span className="hidden md:inline">PDF</span>
            </button>
        </div>
      </div>

      {/* Quote Document Layout */}
      {/* IMPORTANT: The ID 'quote-preview-content' MUST have bg-white for PDF generation to look like paper */}
      <div id="quote-preview-content" className="bg-white shadow-lg border border-slate-200 p-8 md:p-12 print:shadow-none print:border-none print:p-0 max-w-4xl mx-auto print:w-full print:max-w-none text-slate-900">
        
        {/* Header */}
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-8 print:pb-4 print:mb-6">
            <div>
                <h1 className="text-3xl font-bold text-slate-900 uppercase tracking-wider">
                    {job.scope.roof ? 'Roof Replacement Quote' : 'Exterior Renovation Quote'}
                </h1>
                <div className="mt-2 text-slate-500 text-sm">
                    <p>Date: {new Date().toLocaleDateString()}</p>
                    <p>Quote ID: #{job.id ? job.id.slice(-6).toUpperCase() : 'DRAFT'}</p>
                </div>
            </div>
            <div className="text-right flex flex-col items-end">
                {job.company.logoUri ? (
                    <img 
                        src={job.company.logoUri} 
                        alt={job.company.name} 
                        className="h-16 md:h-20 object-contain mb-2" 
                    />
                ) : (
                    <h3 className="text-xl font-bold text-slate-800">{job.company.name}</h3>
                )}
                {!job.company.logoUri && (
                    <>
                        <p className="text-slate-600 text-sm">{job.company.address}</p>
                        <p className="text-slate-600 text-sm">{job.company.cityStateZip}</p>
                    </>
                )}
                {job.company.logoUri && (
                    <p className="text-slate-800 font-bold text-sm mt-1">{job.company.name}</p>
                )}
                <p className="text-slate-600 text-sm">{job.company.phone}</p>
                <p className="text-slate-600 text-sm">{job.company.website}</p>
            </div>
        </div>

        {/* Customer Info */}
        <div className="grid grid-cols-2 gap-8 mb-10 print:mb-6">
            <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Prepared For</h4>
                <p className="font-semibold text-lg text-slate-900">{job.customerName || 'Valued Customer'}</p>
                <p className="text-slate-600">{job.address}</p>
                <p className="text-slate-600">{job.email}</p>
                {job.phone && <p className="text-slate-600">{job.phone}</p>}
                {job.stormDate && (
                    <p className="text-slate-600 mt-1">
                        <span className="font-bold text-xs uppercase text-slate-400">Storm Date: </span>
                        {new Date(job.stormDate).toLocaleDateString()}
                    </p>
                )}
            </div>
            <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Project Specs</h4>
                <div className="grid grid-cols-2 gap-y-1 text-sm">
                    {job.scope.roof && (
                        <>
                            <span className="text-slate-600">Roof Area:</span>
                            <span className="font-medium text-slate-900">{totalSquares} SQ</span>
                            <span className="text-slate-600">Pitch:</span>
                            <span className="font-medium text-slate-900">{job.measurements.pitch}/12</span>
                        </>
                    )}
                    {job.scope.siding && (
                        <>
                            <span className="text-slate-600">Siding Area:</span>
                            <span className="font-medium text-slate-900">{job.sidingMeasurements?.netWallArea || 0} sq ft</span>
                            <span className="text-slate-600">Material:</span>
                            <span className="font-medium text-slate-900">{job.sidingScope?.installType === SidingType.HARDIE ? 'Hardie' : 'Vinyl'}</span>
                        </>
                    )}
                    {job.scope.windows && (
                        <>
                            <span className="text-slate-600">Windows:</span>
                            <span className="font-medium text-slate-900">{windowDisplay}</span>
                        </>
                    )}
                </div>
            </div>
        </div>

        {/* Removal & Existing Conditions Section (ROOF) */}
        {job.scope.roof && (
            <div className="mb-8 border-b border-slate-200 pb-8 page-break print:mb-6 print:pb-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Hammer className="text-slate-500" size={18} /> Removal & Logistics (Roof)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-100 print:bg-white print:border-slate-200">
                    <div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Existing Layers (Tear Off)</h4>
                        {job.removal.layers.length > 0 ? (
                            <ul className="text-sm text-slate-700 space-y-1">
                                {job.removal.layers.map((layer, i) => (
                                    <li key={layer.id} className="flex items-center gap-2">
                                        <span className="w-4 h-4 bg-slate-200 rounded-full flex items-center justify-center text-[10px] font-bold print:border print:border-slate-300">{i+1}</span>
                                        {layer.type}
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-slate-400 italic">No tear off specified.</p>}
                        
                        {/* Hazard Flags */}
                        {(job.removal.components.isAsbestos || job.removal.components.isDiscontinued || job.removal.components.isOrganic) && (
                            <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-lg print:bg-white print:border-red-300">
                                <h5 className="text-[10px] font-bold text-red-800 uppercase flex items-center gap-1 mb-1">
                                    <AlertTriangle size={12} /> Condition Alerts
                                </h5>
                                <ul className="text-xs text-red-700 font-semibold space-y-1">
                                    {job.removal.components.isAsbestos && <li>• Asbestos Material Detected</li>}
                                    {job.removal.components.isDiscontinued && <li>• Discontinued Shingle Type</li>}
                                    {job.removal.components.isOrganic && <li>• Organic Shingle Mat</li>}
                                </ul>
                            </div>
                        )}
                    </div>
                    <div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Scope Actions</h4>
                        <div className="text-sm text-slate-700 space-y-1.5">
                            {/* Underlayment */}
                             <div className="text-xs flex justify-between border-b border-slate-200 pb-1">
                                <span className="text-slate-500">Remove:</span>
                                <span className="font-medium text-red-600">{job.removal.components.underlaymentRemove}</span>
                            </div>
                            <div className="text-xs flex justify-between border-b border-slate-200 pb-1">
                                <span className="text-slate-500">Install:</span>
                                <span className="font-medium text-green-600">{job.removal.components.underlaymentInstall}</span>
                            </div>

                            {/* Valley Construction */}
                            <div className="text-xs flex justify-between border-b border-slate-200 pb-1">
                                <span className="text-slate-500">Valley Rem:</span>
                                <span className="font-medium text-red-600">{job.removal.components.valleyRemove}</span>
                            </div>
                            <div className="text-xs flex justify-between border-b border-slate-200 pb-1">
                                <span className="text-slate-500">Valley Inst:</span>
                                <span className="font-medium text-green-600">{job.removal.components.valleyInstall}</span>
                            </div>

                            {/* Components with ActionType */}
                            {[
                                { l: 'Eave Drip Edge', v: job.removal.components.dripEdgeEave },
                                { l: 'Rake Drip Edge', v: job.removal.components.dripEdgeRake },
                                { l: 'Eave I&W', v: job.removal.components.iceWaterEave },
                                { l: 'Valley I&W', v: job.removal.components.iceWaterValley },
                                { l: 'Ridge Vent', v: job.removal.components.existingRidgeVent },
                            ].map((item, idx) => (
                                 item.v !== ActionType.NONE && (
                                    <div key={idx} className="flex justify-between items-center">
                                        <span>{item.l}:</span>
                                        <span className={`font-bold text-xs px-2 py-0.5 rounded ${item.v === ActionType.REPLACE ? 'bg-orange-100 text-orange-700 print:border print:border-orange-200' : 'bg-green-100 text-green-700 print:border print:border-green-200'}`}>
                                            {item.v === ActionType.REPLACE ? 'REPLACE' : 'ADD NEW'}
                                        </span>
                                    </div>
                                 )
                            ))}
                        </div>
                    </div>
                    <div className="md:col-span-2 mt-2 pt-2 border-t border-slate-200 flex justify-between items-center">
                         <div className="text-xs text-slate-500">
                            Estimated Weight: <strong>{Math.round(job.removal.dumpster.totalWeightLbs).toLocaleString()} lbs</strong>
                         </div>
                         <div className="text-xs font-bold text-slate-700 flex items-center gap-2">
                            <Trash2 size={14} />
                            Required: {job.removal.dumpster.count}x {job.removal.dumpster.recommendedSize}
                         </div>
                    </div>
                </div>
            </div>
        )}

        {/* SIDING SECTION */}
        {job.scope.siding && job.sidingScope && (
            <div className="mb-8 border-b border-slate-200 pb-8 page-break print:mb-6 print:pb-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Layers className="text-slate-500" size={18} /> Siding Scope
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div className="bg-slate-50 p-3 rounded border border-slate-100">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Install Material</div>
                        <div className="font-bold text-slate-800">{job.sidingScope.installType}</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded border border-slate-100">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Removal</div>
                        <div className="font-bold text-slate-800">{job.sidingScope.removeType}</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded border border-slate-100">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">House Wrap</div>
                        <div className="font-bold text-slate-800">{job.sidingScope.houseWrap ? 'Included' : 'None'}</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded border border-slate-100">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Substrate Repair</div>
                        <div className="font-bold text-slate-800">{job.sidingScope.substrateRepair ? 'Estimated' : 'None'}</div>
                    </div>
                </div>
                
                {/* Siding Accessories List */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { l: 'Mounting Blocks', v: job.accessories.mountingBlocks },
                        { l: 'Split Blocks', v: job.accessories.splitBlocks },
                        { l: 'Dryer Vents', v: job.accessories.dryerVents },
                        { l: 'Shutters (Pr)', v: job.accessories.shutters },
                    ].filter(i => i.v > 0).map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-slate-50 p-2 rounded border border-slate-100">
                             <span className="text-sm text-slate-700 font-medium">{item.l}</span>
                             <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-sm font-bold text-slate-800">{item.v}</span>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {/* ADDITIONAL TRADES (Windows, Paint, Deck) */}
        {(job.scope.windows || job.scope.paint || job.scope.deck) && (
            <div className="mb-8 border-b border-slate-200 pb-8 page-break print:mb-6 print:pb-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Grid3X3 className="text-slate-500" size={18} /> Additional Scopes
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {job.scope.windows && (
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                            <h4 className="font-bold text-sm text-blue-700 mb-2 uppercase">Windows & Doors</h4>
                            <div className="text-sm space-y-1">
                                <div className="flex justify-between"><span>Product:</span> <strong>{windowDisplay}</strong></div>
                                <div className="flex justify-between"><span>Style:</span> <strong>{job.windowDetails?.style}</strong></div>
                                <div className="flex justify-between"><span>Frame:</span> <strong>{job.windowDetails?.frame}</strong></div>
                                {job.accessories.windowStandard > 0 && <div className="flex justify-between"><span>Standard:</span> <strong>{job.accessories.windowStandard}</strong></div>}
                                {job.accessories.windowLarge > 0 && <div className="flex justify-between"><span>Large:</span> <strong>{job.accessories.windowLarge}</strong></div>}
                                {job.accessories.entryDoorSingle > 0 && <div className="flex justify-between"><span>Entry Door:</span> <strong>{job.accessories.entryDoorSingle}</strong></div>}
                            </div>
                        </div>
                    )}
                    {job.scope.paint && (
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                            <h4 className="font-bold text-sm text-purple-700 mb-2 uppercase">Exterior Paint</h4>
                            <div className="text-sm space-y-1">
                                <div className="flex justify-between"><span>Body Color:</span> <strong>{job.paintColors?.body || 'TBD'}</strong></div>
                                <div className="flex justify-between"><span>Trim Color:</span> <strong>{job.paintColors?.trim || 'TBD'}</strong></div>
                                <div className="flex justify-between"><span>Trim LF:</span> <strong>{job.measurements.paintTrimLength} ft</strong></div>
                            </div>
                        </div>
                    )}
                    {job.scope.deck && (
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                            <h4 className="font-bold text-sm text-yellow-700 mb-2 uppercase">Decking</h4>
                            <div className="text-sm space-y-1">
                                <div className="flex justify-between"><span>Material:</span> <strong>{job.deckMaterial}</strong></div>
                                <div className="flex justify-between"><span>Area:</span> <strong>{job.measurements.deckArea} sq ft</strong></div>
                                <div className="flex justify-between"><span>Railing:</span> <strong>{job.measurements.deckRailing} ft</strong></div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* System Components / Accessories List (Roof) */}
        {job.scope.roof && (
            <div className="mb-8 border-b border-slate-200 pb-8 page-break print:mb-6 print:pb-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Layers className="text-slate-500" size={18} /> System Components
                </h3>
                {getStandardAccessories().length > 0 || customExisting.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {getStandardAccessories().map(([key, count]) => (
                            <div key={key} className="flex items-center justify-between bg-slate-50 p-2 rounded border border-slate-100 print:bg-white print:border-slate-200">
                                 <span className="text-sm text-slate-700 font-medium">{formatAccessoryLabel(key)}</span>
                                 <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-sm font-bold text-slate-800 min-w-[2rem] text-center">
                                     {count}
                                 </span>
                            </div>
                        ))}
                        {customExisting.map(item => (
                             <div key={item.id} className="flex items-center justify-between bg-slate-50 p-2 rounded border border-slate-100 print:bg-white print:border-slate-200">
                                 <span className="text-sm text-slate-700 font-medium">{item.name} <span className="text-[9px] text-slate-400">({item.unit})</span></span>
                                 <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-sm font-bold text-slate-800 min-w-[2rem] text-center">
                                     {item.quantity}
                                 </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-slate-400 italic">No additional standard accessories specified.</p>
                )}
            </div>
        )}
        
        {/* ADD ITEMS / New Additions Section */}
        {(addItems.length > 0 || customCode.length > 0 || customOptional.length > 0) && (
            <div className="mb-8 border-b border-slate-200 pb-8 page-break print:mb-6 print:pb-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <PlusCircle className="text-green-600" size={18} /> New System Additions
                </h3>
                <div className="bg-green-50 border border-green-100 rounded-xl overflow-hidden print:bg-white print:border-green-200">
                    <div className="p-4 grid grid-cols-1 gap-6">
                        
                        {/* 1. Optional Upgrades Section */}
                        {(upgradeItems.length > 0 || customOptional.length > 0) && (
                            <div>
                                <h4 className="text-xs font-bold text-green-800 uppercase mb-2 flex items-center gap-2">
                                    <CheckCircle2 size={14} /> Optional System Upgrades
                                </h4>
                                <div className="space-y-2">
                                    {upgradeItems.map(({key, count, isComponent}) => {
                                        const price = getPricingForItem(key, count, isComponent);
                                        return (
                                            <div key={key} className="flex items-center justify-between bg-white p-3 rounded border border-green-100 shadow-sm print:border-slate-200">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                                                    <div>
                                                        <span className="text-sm text-slate-800 font-bold block">{formatAccessoryLabel(key)}</span>
                                                        <span className="text-xs text-slate-500">Qty: {count} {isComponent ? '(System)' : ''}</span>
                                                    </div>
                                                </div>
                                                <span className="font-bold text-slate-800">
                                                    ${Math.round(price).toLocaleString()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    
                                    {customOptional.map(item => {
                                        const multiplier = 1 + job.pricing.profitMargin/100;
                                        const price = (item.quantity * item.pricePerUnit) * multiplier;
                                        return (
                                            <div key={item.id} className={`flex items-center justify-between bg-white p-3 rounded border shadow-sm print:border-slate-200 transition-colors ${item.isSelected ? 'border-green-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-75'}`}>
                                                <div className="flex items-center gap-3">
                                                    <button onClick={() => toggleOptionalItem(item.id)} className="text-slate-400 hover:text-green-600 no-print">
                                                        {item.isSelected ? <CheckSquare size={18} className="text-green-600"/> : <Square size={18}/>}
                                                    </button>
                                                    <div className="hidden print:block w-1.5 h-1.5 rounded-full bg-green-500"></div>
                                                    <div>
                                                        <span className={`text-sm font-bold block ${item.isSelected ? 'text-slate-800' : 'text-slate-500'}`}>{item.name}</span>
                                                        <span className="text-xs text-slate-500">Qty: {item.quantity} {item.unit}</span>
                                                    </div>
                                                </div>
                                                <span className={`font-bold ${item.isSelected ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                                                    ${Math.round(price).toLocaleString()}
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {/* 2. Code Required Section */}
                        {(codeItems.length > 0 || customCode.length > 0) && (
                            <div>
                                <h4 className="text-xs font-bold text-red-800 uppercase mb-2 flex items-center gap-2">
                                    <ShieldAlert size={14} /> Code Required Upgrades
                                </h4>
                                <div className="space-y-2">
                                    {codeItems.map(({key, count, isComponent}) => {
                                        const price = getPricingForItem(key, count, isComponent);
                                        return (
                                            <div key={key} className="flex items-center justify-between bg-white p-3 rounded border border-red-100 shadow-sm print:border-slate-200">
                                                <div className="flex items-center gap-3">
                                                    <ShieldAlert size={16} className="text-red-600" />
                                                    <div>
                                                        <span className="text-sm text-slate-800 font-bold block">{formatAccessoryLabel(key)}</span>
                                                        <span className="text-xs text-slate-500">Qty: {count} {isComponent ? '(System)' : ''}</span>
                                                    </div>
                                                </div>
                                                <span className="font-bold text-slate-800">
                                                    ${Math.round(price).toLocaleString()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    
                                    {customCode.map(item => {
                                        const multiplier = 1 + job.pricing.profitMargin/100;
                                        const price = (item.quantity * item.pricePerUnit) * multiplier;
                                        return (
                                            <div key={item.id} className="flex items-center justify-between bg-white p-3 rounded border border-red-100 shadow-sm print:border-slate-200">
                                                <div className="flex items-center gap-3">
                                                    <ShieldAlert size={16} className="text-red-600" />
                                                    <div>
                                                        <span className="text-sm text-slate-800 font-bold block">{item.name}</span>
                                                        <span className="text-xs text-slate-500 ml-2">Qty: {item.quantity} {item.unit}</span>
                                                    </div>
                                                </div>
                                                <span className="font-bold text-slate-800">
                                                    ${Math.round(price).toLocaleString()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                    </div>
                    
                    {/* Subtotals Footer */}
                    <div className="bg-green-100/50 px-4 py-3 border-t border-green-100 flex flex-col md:flex-row justify-end items-end gap-4 print:bg-slate-50 print:border-slate-200">
                        {codeTotal > 0 && (
                             <div className="flex items-center gap-2">
                                 <span className="text-xs font-bold text-red-800 uppercase tracking-wider print:text-slate-600 flex items-center gap-1"><ShieldAlert size={12}/> Code Compliance Subtotal:</span>
                                 <span className="font-bold text-slate-800">${Math.round(codeTotal).toLocaleString()}</span>
                             </div>
                        )}
                        {upgradeTotal > 0 && (
                             <div className="flex items-center gap-2">
                                 <span className="text-xs font-bold text-green-800 uppercase tracking-wider print:text-slate-600 flex items-center gap-1"><PlusCircle size={12}/> Optional Upgrades Subtotal:</span>
                                 <span className="font-bold text-slate-800">${Math.round(upgradeTotal).toLocaleString()}</span>
                             </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* AI Summary */}
        <div className="mb-10 bg-slate-50 p-6 rounded-lg border border-slate-100 page-break print:bg-white print:border-slate-200">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-slate-800">Scope of Work</h3>
                {!job.generatedSummary && (
                    <button 
                        onClick={handleGenerateAI}
                        disabled={isGenerating}
                        className="text-blue-600 text-sm flex items-center gap-1 font-medium hover:text-blue-700 no-print"
                    >
                        {isGenerating ? <Loader2 className="animate-spin" size={14} /> : <Wand2 size={14} />}
                        {isGenerating ? 'Generating...' : 'Generate with Gemini'}
                    </button>
                )}
            </div>
            <div className="text-slate-700 leading-relaxed text-sm">
                <FormattedReport text={job.generatedSummary || "A comprehensive exterior renovation estimate including all specified removal, materials, labor, and waste disposal according to manufacturer specifications."} />
            </div>
        </div>

        {/* Pricing Options */}
        <div className="mb-12 page-break">
            <h3 className="font-bold text-slate-800 mb-6 text-xl">Investment Options</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {chartData.map((tier, idx) => (
                    <div key={tier.name} className={`border rounded-xl p-6 text-center relative overflow-hidden ${idx === 1 ? 'border-yellow-400 bg-yellow-50 ring-1 ring-yellow-400 print:border-slate-800 print:bg-white' : 'border-slate-200'}`}>
                         {idx === 1 && <div className="absolute top-0 left-0 w-full bg-yellow-400 text-slate-900 text-[10px] font-black py-1 uppercase tracking-widest print:bg-black print:text-white">Recommended</div>}
                        <h4 className="text-lg font-bold text-slate-800 mb-1">{tier.name}</h4>
                        <p className="text-slate-500 text-sm mb-4">{tier.desc}</p>
                        <div className="text-3xl font-bold text-slate-900 mb-2">
                            ${tier.price.toLocaleString()}
                        </div>
                        <ul className="text-left text-xs space-y-2 text-slate-600 mt-4 mb-6">
                            <li className="flex gap-2"><CheckCircle2 size={14} className="text-green-500 print:text-black" /> {tier.warranty} Warranty</li>
                            {job.scope.roof && <li className="flex gap-2"><CheckCircle2 size={14} className="text-green-500 print:text-black" /> Synthetic Underlayment</li>}
                            <li className="flex gap-2"><CheckCircle2 size={14} className="text-green-500 print:text-black" /> Includes Tear Off & Disposal</li>
                            {(addItems.length > 0 || customCode.length > 0 || customOptional.length > 0) && <li className="flex gap-2"><CheckCircle2 size={14} className="text-green-500 print:text-black" /> Includes New Additions</li>}
                            {job.scope.siding && <li className="flex gap-2"><CheckCircle2 size={14} className="text-green-500 print:text-black" /> Siding Installation</li>}
                            
                            {job.discountPercentage && job.discountPercentage > 0 ? (
                                <li className="flex gap-2 font-bold text-slate-800 pt-2 border-t border-slate-200 mt-2"><Percent size={14} /> Includes {job.discountPercentage}% Discount</li>
                            ) : null}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
        
        {/* Chart Visual (Hidden in Print) */}
        <div className="h-64 mb-12 no-print">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                    <XAxis dataKey="name" />
                    <YAxis hide />
                    <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
                    <Bar dataKey="price" radius={[4, 4, 0, 0]}>
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 1 ? '#facc15' : '#94a3b8'} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>

        {/* Inspection Photos Grid */}
        <div className="page-break mb-12">
            <h3 className="font-bold text-slate-800 mb-6 border-b pb-2">Inspection Report</h3>
            {visiblePhotos.length > 0 ? (
                <div className="grid grid-cols-2 gap-4">
                    {visiblePhotos.map((photo) => (
                        <div key={photo.id} className="break-inside-avoid mb-4 relative group">
                            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 mb-2 print:bg-white relative">
                                <SmartImage src={photo.url} alt={photo.label} className="w-full h-full object-cover" />
                                {/* Remove Button - Only visible on screen, not print */}
                                <button 
                                    onClick={() => removePhotoFromQuote(photo.id)}
                                    className="no-print absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-700"
                                    title="Remove from Quote"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                            <p className="text-xs font-bold text-slate-700">{photo.label}</p>
                            <p className="text-[10px] text-slate-500 uppercase">{photo.category}</p>
                            {photo.notes && <p className="text-xs text-slate-600 mt-1 italic bg-yellow-50 p-1 rounded print:bg-white print:border print:border-slate-200">{photo.notes}</p>}
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-sm text-slate-400 italic">No photos selected for this report.</p>
            )}
            
            {job.damages.length > 0 && (
                <div className="mt-6">
                     <h4 className="font-bold text-slate-800 mb-2 text-sm">Noted Damages</h4>
                     <ul className="list-disc list-inside text-sm text-red-600 print:text-black">
                        {job.damages.map((d, i) => <li key={i}>{d}</li>)}
                     </ul>
                </div>
            )}
        </div>

        {/* Weather Verification & Code Report (Styled) */}
        <div className="page-break mb-8">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <BookOpen size={18} className="text-blue-600 print:text-black" /> Weather & Code Compliance
                </h3>
                {!job.complianceReport && (
                    <button 
                        onClick={handleGenerateCompliance}
                        disabled={isGeneratingCompliance}
                        className="text-blue-600 text-sm flex items-center gap-1 font-medium hover:text-blue-700 no-print"
                    >
                        {isGeneratingCompliance ? <Loader2 className="animate-spin" size={14} /> : <CloudLightning size={14} />}
                        {isGeneratingCompliance ? 'Analyzing...' : 'Verify Weather, Codes & Permits'}
                    </button>
                )}
            </div>
            
            {/* Ice & Water Code Visualizer - Dynamic */}
            {showIceWaterDiagram && <IceWaterDiagram overhang={job.measurements.overhangLength} />}
            
            {job.complianceReport ? (
                <div className="rounded-xl overflow-hidden shadow-sm border border-slate-300 print:border-slate-400 mt-6">
                    <div className="bg-slate-800 text-white px-6 py-3 flex items-center justify-between print:bg-black print:text-white">
                        <div className="flex items-center gap-3">
                             <FileCheck size={20} className="text-blue-400 print:text-white" />
                             <div>
                                 <h4 className="text-sm font-bold uppercase tracking-wider">Official Verification Report</h4>
                                 <p className="text-[10px] text-slate-400 print:text-slate-300">Generated by ProRoof Forensic AI</p>
                             </div>
                        </div>
                        <div className="bg-green-500/20 text-green-300 text-[10px] font-bold px-2 py-1 rounded border border-green-500/30 print:border-white print:text-white">
                            VERIFIED
                        </div>
                    </div>
                    <div className="bg-white p-8 print:p-4">
                        <FormattedReport text={job.complianceReport} />
                        
                        {job.complianceSources && job.complianceSources.length > 0 && (
                            <div className="mt-6 pt-4 border-t border-slate-100">
                                <h5 className="text-xs font-bold text-slate-400 uppercase mb-2">Verification Sources</h5>
                                <ul className="space-y-1">
                                    {job.complianceSources.map((source, idx) => (
                                        <li key={idx} className="text-xs text-blue-600 truncate flex items-center gap-1 print:text-black">
                                            <Link size={10} />
                                            <a href={source.uri} target="_blank" rel="noreferrer" className="hover:underline print:no-underline">
                                                {source.title} <span className="hidden print:inline">({source.uri})</span>
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                    <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 text-[10px] text-slate-500 italic text-center print:bg-white">
                        This report relies on historical weather data and current IRC/IBC code databases. Always verify local municipal amendments.
                    </div>
                </div>
            ) : (
                <div className="bg-slate-50 p-8 rounded-xl border border-slate-200 border-dashed text-center print:hidden">
                     <p className="text-slate-500 text-sm mb-2">No report generated yet.</p>
                     <p className="text-xs text-slate-400">
                        Click "Verify Weather & Code" to analyze historical hail/wind data for {job.stormDate ? new Date(job.stormDate).toLocaleDateString() : 'the claim date'}, retrieve applicable building codes, and auto-populate permitting requirements.
                     </p>
                </div>
            )}
        </div>

        {/* Local Authority Section */}
        <div className="page-break mb-8 bg-white p-6 rounded-lg border border-slate-200">
             <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                 <Building2 className="text-slate-500" size={18} /> Local Building Authority
             </h3>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div>
                    <p className="text-sm font-semibold text-slate-800">{job.buildingDepartment.name || 'Not specified'}</p>
                    {job.buildingDepartment.contactPerson && <p className="text-sm text-slate-600">Attn: {job.buildingDepartment.contactPerson}</p>}
                    {job.buildingDepartment.address && <p className="text-sm text-slate-600 mt-1">{job.buildingDepartment.address}</p>}
                 </div>
                 <div className="text-sm text-slate-600 space-y-1">
                    {job.buildingDepartment.phone && <p>Phone: {job.buildingDepartment.phone}</p>}
                    {job.buildingDepartment.email && <p>Email: {job.buildingDepartment.email}</p>}
                    {job.buildingDepartment.website && <p>Web: {job.buildingDepartment.website}</p>}
                 </div>
             </div>
             <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-3">
                 <div className={`w-3 h-3 rounded-full ${job.permitRequired ? 'bg-orange-500 print:bg-black' : 'bg-slate-300'}`}></div>
                 <span className="text-sm font-medium text-slate-700">
                    Re-Roof Permit: {job.permitRequired ? <strong className="text-orange-600 print:text-black">REQUIRED</strong> : 'Not Required / Unknown'}
                 </span>
             </div>
        </div>
        
        {/* Footer */}
        <div className="mt-12 pt-8 border-t border-slate-200 text-center text-xs text-slate-400">
            <p>This quote is valid for 30 days. {job.company.name} is a licensed and insured contractor.</p>
        </div>

      </div>
    </div>
  );
};
