



import React, { useState, useMemo, useEffect } from 'react';
import { JobData, JobSignature, PricingTier, JobStatus, ActionType, UnderlaymentType, ValleyType, SidingType } from '../types';
import { ProjectService } from '../services/firebaseBackend';
import { SmartImage } from './SmartImage';
import { 
    CheckCircle2, ChevronDown, Check, Download, AlertTriangle, FileSignature, 
    Loader2, ShieldCheck, Square, CheckSquare, Ruler, Building2, 
    BookOpen, CloudLightning, FileCheck, Link, Hammer, Layers, PlusCircle, ShieldAlert, X, DollarSign
} from 'lucide-react';

interface CustomerQuoteViewerProps {
    job: JobData;
    setJob: (job: JobData) => void;
}

// --- Helper Components from QuotePreview (Duplicated for standalone rendering) ---

const FormattedReport: React.FC<{ text: string }> = ({ text }) => {
    const parseLine = (line: string, idx: number) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('## ')) {
            return <h3 key={idx} className="text-lg font-bold text-slate-900 mt-4 mb-2 border-b border-slate-200 pb-1">{trimmed.replace(/^##\s+/, '')}</h3>;
        }
        if (trimmed.startsWith('### ')) {
            return <h4 key={idx} className="text-base font-bold text-slate-800 mt-3 mb-1">{trimmed.replace(/^###\s+/, '')}</h4>;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
             return <li key={idx} className="ml-5 list-disc pl-1 mb-1 text-slate-700">{trimmed.replace(/^[-*]\s+/, '')}</li>;
        }
        if (!trimmed) return <div key={idx} className="h-2" />;
        return <p key={idx} className="mb-2 text-slate-700">{trimmed}</p>;
    };
    return <div className="text-sm">{text.split('\n').map((line, i) => parseLine(line, i))}</div>;
};

const IceWaterDiagram: React.FC<{ overhang: number }> = ({ overhang }) => {
    const requiredReach = overhang + 24;
    const rollWidth = 36;
    const rowsNeeded = requiredReach > rollWidth ? 2 : 1;

    return (
        <div className="mt-6 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-slate-800">
                <Ruler size={16} className="text-blue-600" />
                <span className="font-bold text-xs uppercase tracking-wider">Ice & Water Code Requirement</span>
            </div>
            <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="relative h-40 w-full max-w-sm bg-slate-50 rounded border border-slate-100 flex items-center justify-center">
                    <span className="text-xs text-slate-400 font-mono">Interactive Diagram</span>
                    {/* Simplified SVG for Customer View */}
                    <svg viewBox="0 0 300 150" className="absolute inset-0 w-full h-full p-4">
                        <path d="M20,130 L280,30 L280,130 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
                        <line x1="20" y1="130" x2="80" y2="130" stroke="#334155" strokeWidth="3" />
                        <text x="50" y="145" fontSize="10" textAnchor="middle" fill="#334155">Overhang</text>
                        <line x1="100" y1="130" x2="180" y2="130" stroke="#ef4444" strokeWidth="2" />
                        <text x="140" y="145" fontSize="10" textAnchor="middle" fill="#ef4444">+24" Min</text>
                        <path d="M20,126 L150,76" stroke="#3b82f6" strokeWidth="4" strokeOpacity="0.6" />
                    </svg>
                </div>
                <div className="flex-1 text-xs text-slate-600 space-y-2">
                     <p><strong>Requirement:</strong> Ice Barrier must extend from eave edge to 24" inside the exterior wall.</p>
                     <ul className="bg-slate-50 p-2 rounded border border-slate-100 space-y-1 font-mono">
                         <li className="flex justify-between"><span>Your Overhang:</span> <span>{overhang}"</span></li>
                         <li className="flex justify-between"><span>Code Req:</span> <span>+ 24"</span></li>
                         <li className="flex justify-between pt-1 border-t border-slate-200 font-bold text-blue-700">
                             <span>Total Needed:</span> <span>= {requiredReach}"</span>
                         </li>
                     </ul>
                     <div className={`p-2 rounded font-bold flex items-center gap-2 ${rowsNeeded > 1 ? 'bg-yellow-50 text-yellow-800' : 'bg-green-50 text-green-800'}`}>
                         {rowsNeeded > 1 ? <AlertTriangle size={14}/> : <CheckCircle2 size={14}/>}
                         {rowsNeeded > 1 ? `2 ROWS Required` : `1 ROW Sufficient`}
                     </div>
                </div>
            </div>
        </div>
    );
};

export const CustomerQuoteViewer: React.FC<CustomerQuoteViewerProps> = ({ job, setJob }) => {
    const [selectedTier, setSelectedTier] = useState<PricingTier>(job.selectedTier || 'better');
    const [signerName, setSignerName] = useState('');
    const [agreed, setAgreed] = useState(false);
    const [isSigning, setIsSigning] = useState(false);
    const [signError, setSignError] = useState<string | null>(null);

    const isLocked = job.status === JobStatus.SIGNED || job.status === JobStatus.WON;

    useEffect(() => {
        if (job.selectedTier) setSelectedTier(job.selectedTier);
    }, [job.selectedTier]);

    // --- Helpers Copied from QuotePreview to ensure consistent logic ---
    const getPricingKey = (key: string) => {
        if (key.startsWith('gutters')) return key.replace('gutters', 'gutter');
        if (key.startsWith('downspouts')) return key.replace('downspouts', 'downspout');
        if (key.startsWith('gutterGuards')) return key.replace('gutterGuards', 'gutterGuard');
        return key;
    };

    const getAddItems = () => {
        const codeReqSet = new Set(job.codeRequiredItems || []);
        const addKeys = ['guttersAdd', 'downspoutsAdd', 'gutterGuardsAdd'];
        const accItems = (Object.entries(job.accessories) as [string, number][])
            .filter(([key, count]) => {
                if (count <= 0) return false;
                if (addKeys.includes(key)) return true;
                if (codeReqSet.has(key)) return true;
                return false;
            })
            .map(([key, count]) => ({ key, count, isComponent: false }));
        const compItems = (Object.entries(job.removal.components) as [string, any][])
            .filter(([key, val]) => val === ActionType.ADD)
            .map(([key, _]) => ({ key, count: 1, isComponent: true }));
        return [...accItems, ...compItems];
    };

    const formatAccessoryLabel = (key: string) => {
        if (key === 'sheathing') return 'Decking / Sheathing (Sheets)';
        let label = key.replace(/([A-Z])/g, ' $1').trim().replace(/^./, str => str.toUpperCase());
        return label;
    };

    // Pricing Calculation
    const pricingCalculations = useMemo(() => {
        const calculateTotal = (tierName: 'good' | 'better' | 'best') => {
            const { measurements, accessories, pricing, removal, scope, sidingMeasurements, sidingScope } = job;
            const wasteMult = 1 + (Number(measurements.wasteFactor) / 100);
            
            let totalBaseCost = 0;
            let totalStorySurcharges = 0;
            let totalSteepSurcharges = 0;
            let otherCosts = 0;
            let removalCost = 0;

            // ROOF COSTS
            if (scope.roof) {
                const grossSquares = measurements.squaresLayered.reduce((acc, l) => acc + Number(l.squares), 0) * wasteMult;
                const iwsDeductionSq = Number(accessories.iceWaterShield) * 2; 
                const netUnderlaymentSquares = Math.max(0, grossSquares - iwsDeductionSq);

                measurements.squaresLayered.forEach(layer => {
                    const actualSquares = Number(layer.squares) * wasteMult;
                    const materialRate = Number(pricing.shingles[tierName].pricePerSq);
                    let baseRate = materialRate + Number(pricing.laborPerSq);
                    totalBaseCost += actualSquares * baseRate;
                    
                    const storySurcharge = Number(pricing.surcharges.story);
                    const steepSurcharge = Number(pricing.surcharges.steep);

                    if (layer.story > 1) {
                        totalStorySurcharges += actualSquares * storySurcharge;
                    }
                    if (measurements.pitch > 7) {
                        totalSteepSurcharges += actualSquares * steepSurcharge;
                    }
                });
                
                // Underlayment
                let underlayRate = 0;
                if (removal.components.underlaymentInstall === UnderlaymentType.FELT_15) underlayRate = Number(pricing.underlayment.felt15);
                else if (removal.components.underlaymentInstall === UnderlaymentType.FELT_30) underlayRate = Number(pricing.underlayment.felt30);
                else if (removal.components.underlaymentInstall === UnderlaymentType.SYNTHETIC) underlayRate = Number(pricing.underlayment.synthetic);
                else if (removal.components.underlaymentInstall === UnderlaymentType.ICE_WATER_FULL) underlayRate = Number(pricing.underlayment.iceWaterFull);
                otherCosts += netUnderlaymentSquares * underlayRate;

                // Linear Calc
                otherCosts += (Number(measurements.ridgeLength) * Number(pricing.linear.ridge)) +
                    (Number(measurements.hipLength) * Number(pricing.linear.hip)) +
                    (Number(measurements.rakeLength) * Number(pricing.linear.rake)) +
                    (Number(measurements.eaveLength) * Number(pricing.linear.eave)) +
                    (Number(measurements.transitionLength) * Number(pricing.linear.transition)) +
                    ((Number(measurements.wallFlashing) + Number(measurements.stepFlashing)) * Number(pricing.linear.flashing));

                // Removal Calc
                const squaresTotal = measurements.squaresLayered.reduce((acc, s) => acc + Number(s.squares), 0) * wasteMult;
                removalCost += squaresTotal * (removal.layers.length * 50);
                if (removal.components.isAsbestos) removalCost += squaresTotal * Number(pricing.removal.asbestosPerSq);
            }

            // Accessories Calc
            Object.entries(job.accessories).forEach(([key, count]) => {
                const pKey = getPricingKey(key);
                const accessoriesAny = pricing.accessories as any;
                const unitPrice = Number(accessoriesAny[pKey] || 0);
                otherCosts += Number(count) * unitPrice;
            });

            const dumpsterCost = (removal.dumpster?.count || 1) * 600;

            // SIDING COSTS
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

                // Components (Calculated in accessories list above already if properly mapped, but specific components are separate in pricing config usually)
                // However, calculateMaterials put them into accessories count, and we iterate accessories above.
                // But need to check if they use specific SIDING pricing keys or generic accessories keys.
                // In types.ts PricingConfig, 'siding' has specific keys: cornerPost, jChannel, starter.
                // In accessories loop above, it looks up 'pricing.accessories[key]'.
                // Siding keys (sidingCorners, etc) are NOT in pricing.accessories by default in types.ts but might be merged?
                // Actually, let's manually add the siding specific material costs here if they aren't in the general accessories loop pricing map.
                
                sidingCost += (Number(accessories.sidingCorners) || 0) * (pricing.siding?.cornerPost || 0);
                sidingCost += (Number(accessories.sidingJChannel) || 0) * (pricing.siding?.jChannel || 0);
                sidingCost += (Number(accessories.sidingStarter) || 0) * (pricing.siding?.starter || 0);
                
                if (sidingScope.houseWrap) sidingCost += grossWallSquares * (pricing.siding?.houseWrap || 0);
                if (sidingScope.insulation) sidingCost += grossWallSquares * (pricing.siding?.insulation || 0);
            }

            // Custom Items (Existing + Selected Optional + Code)
            let customItemsCost = 0;
            if (job.customItems) {
                job.customItems.forEach(item => {
                    if (item.type === 'optional' && !item.isSelected) return;
                    const multiplier = 1 + Number(pricing.profitMargin) / 100;
                    customItemsCost += (item.quantity * item.pricePerUnit) * multiplier;
                });
            }
            
            const subtotal = totalBaseCost + totalStorySurcharges + totalSteepSurcharges + otherCosts + removalCost + dumpsterCost + customItemsCost + sidingCost;
            const margin = subtotal * (Number(pricing.profitMargin) / 100);
            const grossTotal = subtotal + margin;
            const discountAmount = grossTotal * ((job.discountPercentage || 0) / 100);

            return grossTotal - discountAmount;
        };

        return {
            good: calculateTotal('good'),
            better: calculateTotal('better'),
            best: calculateTotal('best')
        };
    }, [job]);

    // Actions
    const handleToggleOptional = (itemId: string) => {
        if (isLocked) return;
        const updatedItems = job.customItems.map(item => 
            item.id === itemId ? { ...item, isSelected: !item.isSelected } : item
        );
        setJob({ ...job, customItems: updatedItems });
    };

    const handleSign = async () => {
        if (!signerName.trim()) {
            setSignError("Please enter your full name.");
            return;
        }
        if (!agreed) {
            setSignError("You must agree to the terms.");
            return;
        }

        setIsSigning(true);
        setSignError(null);

        try {
            let ip = 'Unknown';
            try {
                const res = await fetch('https://api.ipify.org?format=json');
                const data = await res.json();
                ip = data.ip;
            } catch (e) {}

            const signature: JobSignature = {
                signedByName: signerName,
                signedAt: Date.now(),
                ipAddress: ip,
                userAgent: navigator.userAgent
            };

            const updatedJob = {
                ...job,
                selectedTier,
                signature,
                status: JobStatus.WON
            };

            await ProjectService.save(job.userId, updatedJob);
            setJob(updatedJob);
        } catch (e: any) {
            console.error(e);
            setSignError("Failed to submit signature. Please check connection.");
        } finally {
            setIsSigning(false);
        }
    };

    const handleDownloadPDF = () => {
        const element = document.getElementById('customer-quote-content');
        if (!element) return;
        const html2pdf = (window as any).html2pdf;
        if (!html2pdf) { alert("PDF generator loading..."); return; }
        const opt = {
            margin: [0.3, 0.3],
            filename: `Agreement_${job.customerName.replace(/\s+/g, '_')}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
        };
        html2pdf().set(opt).from(element).save();
    };

    // Render Vars
    const addItems = getAddItems();
    const codeReqSet = new Set(job.codeRequiredItems || []);
    const upgradeItems = addItems.filter(({key}) => !codeReqSet.has(key));
    const codeItems = addItems.filter(({key}) => codeReqSet.has(key));
    const customItems = job.customItems || [];
    const customCode = customItems.filter(i => i.type === 'code');
    const customOptional = customItems.filter(i => i.type === 'optional');
    const visiblePhotos = (job.photos || []).filter(p => p.url && !(job.excludedQuotePhotoIds || []).includes(p.id));
    const showIceWaterDiagram = job.accessories.iceWaterShield > 0 || job.removal.components.iceWaterEave !== ActionType.NONE;

    const tiers = [
        { id: 'good', name: job.pricing.shingles.good.name, price: pricingCalculations.good, warranty: job.pricing.shingles.good.warranty },
        { id: 'better', name: job.pricing.shingles.better.name, price: pricingCalculations.better, warranty: job.pricing.shingles.better.warranty },
        { id: 'best', name: job.pricing.shingles.best.name, price: pricingCalculations.best, warranty: job.pricing.shingles.best.warranty },
    ];
    
    const currentPrice = pricingCalculations[selectedTier];

    return (
        <div className="min-h-screen bg-slate-100 pb-24 font-sans text-slate-900">
            {/* Sticky Header */}
            <div className="bg-white shadow-sm sticky top-0 z-50 border-b border-slate-200">
                <div className="max-w-4xl mx-auto px-4 py-3 flex justify-between items-center">
                    {job.company.logoUri ? (
                        <img src={job.company.logoUri} alt="Logo" className="h-8 md:h-10 object-contain" />
                    ) : (
                        <h1 className="font-bold text-lg text-slate-800">{job.company.name}</h1>
                    )}
                    {isLocked ? (
                         <div className="flex items-center gap-2 bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-bold border border-green-200">
                             <CheckCircle2 size={14} /> Accepted
                         </div>
                    ) : (
                        <div className="text-right">
                            <div className="text-[10px] text-slate-500 uppercase font-bold">Total Estimate</div>
                            <div className="text-lg font-black text-slate-900 leading-none">${Math.round(currentPrice).toLocaleString()}</div>
                        </div>
                    )}
                </div>
            </div>

            <div id="customer-quote-content" className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">
                
                {/* Header Section */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8">
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-6">
                        <div>
                            <h1 className="text-2xl font-black text-slate-900 uppercase tracking-widest">
                                {job.scope.roof ? 'Roof Proposal' : 'Exterior Renovation Quote'}
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">Date: {new Date().toLocaleDateString()}</p>
                        </div>
                        <div className="text-right">
                             <h3 className="text-lg font-bold">{job.company.name}</h3>
                             <p className="text-sm text-slate-500">{job.company.phone}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Prepared For</h4>
                            <p className="font-bold text-lg">{job.customerName}</p>
                            <p className="text-slate-600">{job.address}</p>
                            <p className="text-slate-600">{job.email}</p>
                        </div>
                        <div className="text-right">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Project Details</h4>
                            {job.scope.roof && (
                                <>
                                    <p className="text-sm"><strong>Total Squares:</strong> {job.measurements.squaresLayered.reduce((s,l)=>s+l.squares,0)} SQ</p>
                                    <p className="text-sm"><strong>Pitch:</strong> {job.measurements.pitch}/12</p>
                                    <p className="text-sm"><strong>Layers to Remove:</strong> {job.removal.layers.length}</p>
                                </>
                            )}
                            {job.scope.siding && (
                                <p className="text-sm mt-1"><strong>Siding:</strong> {job.sidingScope?.installType}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Scope & Logistics */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
                    <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                        <Hammer className="text-slate-500" size={20}/> Scope of Work & Logistics
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                         {job.scope.roof && (
                             <div>
                                 <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Roofing Scope</h4>
                                 <ul className="text-sm space-y-2">
                                     {job.removal.layers.map((l, i) => (
                                         <li key={i} className="flex items-center gap-2"><span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-xs font-bold">{i+1}</span> {l.type} Removal</li>
                                     ))}
                                     <li className="flex justify-between border-b border-slate-50 py-1"><span>Underlayment:</span> <span className="font-medium">{job.removal.components.underlaymentInstall}</span></li>
                                     <li className="flex justify-between border-b border-slate-50 py-1"><span>Ventilation:</span> <span className="font-medium">{job.accessories.ridgeVents > 0 ? 'Ridge Vent' : 'Standard Vents'}</span></li>
                                 </ul>
                                 {job.removal.components.isAsbestos && <div className="mt-2 text-xs text-red-600 font-bold bg-red-50 p-2 rounded flex items-center gap-1"><AlertTriangle size={12}/> Asbestos Handling Included</div>}
                             </div>
                         )}
                         {job.scope.siding && (
                             <div>
                                 <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Siding Scope</h4>
                                 <ul className="text-sm space-y-1 text-slate-700">
                                     <li className="flex justify-between border-b border-slate-50 py-1"><span>Installation:</span> <span className="font-medium">{job.sidingScope?.installType}</span></li>
                                     <li className="flex justify-between border-b border-slate-50 py-1"><span>Removal:</span> <span className="font-medium">{job.sidingScope?.removeType}</span></li>
                                     <li className="flex justify-between border-b border-slate-50 py-1"><span>House Wrap:</span> <span className="font-medium">{job.sidingScope?.houseWrap ? 'Included' : 'None'}</span></li>
                                 </ul>
                             </div>
                         )}
                    </div>
                    <div className="mt-6 pt-4 border-t border-slate-100">
                        <p className="text-sm text-slate-600"><strong>Disposal:</strong> Includes {job.removal.dumpster.count}x {job.removal.dumpster.recommendedSize} Dumpster</p>
                    </div>
                    {/* AI Summary */}
                    {job.generatedSummary && (
                        <div className="mt-6 bg-slate-50 p-4 rounded-lg text-sm text-slate-600 leading-relaxed border border-slate-100">
                            <strong className="block text-slate-800 mb-1">Project Summary</strong>
                            {job.generatedSummary}
                        </div>
                    )}
                </div>

                {/* Additions & Upgrades */}
                {(addItems.length > 0 || customCode.length > 0 || customOptional.length > 0) && (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
                         <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                            <PlusCircle className="text-green-600" size={20}/> Additions & Upgrades
                        </h3>
                        
                        {/* Code Reqs */}
                        {(codeItems.length > 0 || customCode.length > 0) && (
                            <div className="mb-6">
                                <h4 className="text-xs font-bold text-red-600 uppercase mb-3 flex items-center gap-2"><ShieldAlert size={14}/> Required Code Upgrades</h4>
                                <div className="space-y-2">
                                    {[...codeItems, ...customCode.map(c => ({ key: c.id, label: c.name, qty: c.quantity, unit: c.unit, isCustom: true }))].map((item: any) => (
                                        <div key={item.key} className="flex justify-between items-center p-3 bg-red-50 border border-red-100 rounded">
                                            <div>
                                                <span className="font-bold text-slate-800 block text-sm">{item.label}</span>
                                                <span className="text-xs text-slate-500">Qty: {item.qty} {item.unit}</span>
                                            </div>
                                            <div className="text-xs font-bold bg-white px-2 py-1 rounded text-red-600 border border-red-100">REQUIRED</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Optional Upgrades */}
                        {(upgradeItems.length > 0 || customOptional.length > 0) && (
                            <div>
                                <h4 className="text-xs font-bold text-green-600 uppercase mb-3 flex items-center gap-2"><CheckCircle2 size={14}/> Optional System Upgrades</h4>
                                <div className="space-y-2">
                                    {/* Standard Upgrade Items (Fixed) */}
                                    {upgradeItems.map((item) => (
                                        <div key={item.key} className="flex justify-between items-center p-3 bg-white border border-slate-200 rounded">
                                             <div>
                                                <span className="font-bold text-slate-800 block text-sm">{formatAccessoryLabel(item.key)}</span>
                                                <span className="text-xs text-slate-500">Qty: {item.count}</span>
                                            </div>
                                            <div className="text-xs font-bold bg-slate-100 px-2 py-1 rounded text-slate-600">INCLUDED IN QUOTE</div>
                                        </div>
                                    ))}
                                    
                                    {/* Custom Optional Items (Toggleable) */}
                                    {customOptional.map((item) => {
                                        const multiplier = 1 + Number(job.pricing.profitMargin)/100;
                                        const price = (item.quantity * item.pricePerUnit) * multiplier;
                                        return (
                                            <div 
                                                key={item.id} 
                                                onClick={() => handleToggleOptional(item.id)}
                                                className={`flex justify-between items-center p-3 border rounded cursor-pointer transition-all ${item.isSelected ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-5 h-5 rounded border flex items-center justify-center ${item.isSelected ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-slate-300'}`}>
                                                        {item.isSelected && <Check size={14}/>}
                                                    </div>
                                                    <div>
                                                        <span className="font-bold text-slate-800 block text-sm">{item.name}</span>
                                                        <span className="text-xs text-slate-500">Qty: {item.quantity} {item.unit}</span>
                                                    </div>
                                                </div>
                                                <div className="font-bold text-slate-700 text-sm">
                                                    +${Math.round(price).toLocaleString()}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Investment Options (Interactive) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
                     <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                        <DollarSign size={20} /> Investment Options
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {tiers.map((tier) => (
                            <div 
                                key={tier.id}
                                onClick={() => !isLocked && setSelectedTier(tier.id as PricingTier)}
                                className={`
                                    relative p-6 rounded-xl border-2 cursor-pointer transition-all flex flex-col
                                    ${selectedTier === tier.id 
                                        ? 'border-blue-600 bg-blue-50/50 shadow-md ring-1 ring-blue-600' 
                                        : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                                    }
                                    ${isLocked && selectedTier !== tier.id ? 'opacity-50 grayscale pointer-events-none' : ''}
                                `}
                            >
                                {selectedTier === tier.id && (
                                    <div className="absolute top-2 right-2 text-blue-600">
                                        <CheckCircle2 size={24} fill="white" />
                                    </div>
                                )}
                                <h4 className="font-bold text-slate-800 mb-1 text-lg">{tier.name}</h4>
                                <div className="text-2xl font-black text-slate-900 mb-4">
                                    ${Math.round(tier.price).toLocaleString()}
                                </div>
                                <ul className="text-sm space-y-2 text-slate-600 flex-1">
                                    <li className="flex items-center gap-2"><Check size={14} className="text-green-500"/> {tier.warranty} Warranty</li>
                                    {job.scope.roof && <li className="flex items-center gap-2"><Check size={14} className="text-green-500"/> Synthetic Felt</li>}
                                    <li className="flex items-center gap-2"><Check size={14} className="text-green-500"/> Full Cleanup</li>
                                </ul>
                                <button className={`mt-4 w-full py-2 rounded-lg text-sm font-bold ${selectedTier === tier.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                    {selectedTier === tier.id ? 'Selected' : 'Select'}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Technical Reports (Photos, Weather, Code) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
                     <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                        <CloudLightning className="text-blue-600" size={20}/> Inspection & Compliance
                    </h3>
                    
                    {/* Photos */}
                    {visiblePhotos.length > 0 && (
                        <div className="mb-8">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Site Inspection</h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {visiblePhotos.map(p => (
                                    <div key={p.id} className="relative group aspect-square bg-slate-100 rounded-lg overflow-hidden border border-slate-200">
                                        <SmartImage src={p.url} className="w-full h-full object-cover" />
                                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 p-1 text-[10px] text-white truncate text-center">
                                            {p.label}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Code / Weather */}
                    {job.complianceReport ? (
                        <div className="bg-slate-50 rounded-lg border border-slate-200 overflow-hidden">
                            <div className="bg-slate-200 px-4 py-2 flex justify-between items-center">
                                <span className="font-bold text-slate-700 text-xs uppercase flex items-center gap-2"><FileCheck size={14}/> Verification Report</span>
                                <span className="bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded">VERIFIED</span>
                            </div>
                            <div className="p-6">
                                {showIceWaterDiagram && <IceWaterDiagram overhang={job.measurements.overhangLength} />}
                                <div className="mt-6">
                                    <FormattedReport text={job.complianceReport} />
                                </div>
                            </div>
                        </div>
                    ) : null}
                </div>

                {/* Agreement & Signature Block */}
                <div className="bg-slate-900 text-white rounded-xl shadow-lg p-6 md:p-8 page-break-inside-avoid">
                    <h3 className="font-bold text-xl mb-4 flex items-center gap-2">
                        <FileSignature className="text-green-400" /> Agreement & Authorization
                    </h3>
                    
                    <div className="bg-slate-800 rounded-lg p-4 text-sm text-slate-300 h-48 overflow-y-auto mb-6 border border-slate-700 leading-relaxed">
                        <h4 className="font-bold text-white mb-2">Terms and Conditions</h4>
                        <p className="mb-2"><strong>1. Acceptance:</strong> The prices, specifications, and conditions are satisfactory and are hereby accepted. {job.company.name} is authorized to do the work as specified.</p>
                        <p className="mb-2"><strong>2. Payment:</strong> Payment is due upon completion unless otherwise specified in writing. Late payments may incur interest.</p>
                        <p className="mb-2"><strong>3. Scope:</strong> Any alteration or deviation from standard specifications involving extra costs will be executed only upon written orders and will become an extra charge.</p>
                        <p className="mb-2"><strong>4. Warranties:</strong> All work to be completed in a workmanlike manner according to standard practices. Material warranties are provided by the manufacturer.</p>
                        <p><strong>5. Cancellation:</strong> You may cancel this transaction at any time prior to midnight of the third business day after the date of this transaction.</p>
                    </div>

                    {!isLocked ? (
                        <div className="bg-white text-slate-900 p-6 rounded-lg space-y-4">
                            {signError && (
                                <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg flex items-center gap-2 border border-red-200">
                                    <AlertTriangle size={16} /> {signError}
                                </div>
                            )}

                            <div className="flex items-start gap-3">
                                <button onClick={() => setAgreed(!agreed)} className="mt-0.5 text-blue-600">
                                    {agreed ? <CheckSquare size={24} /> : <Square size={24} />}
                                </button>
                                <div className="text-sm">
                                    <p className="font-bold text-slate-800">I agree to the terms above.</p>
                                    <p className="text-slate-500 text-xs mt-1">By clicking "Sign & Accept", I acknowledge that this action constitutes a legal signature and acceptance of the proposal for <strong>${Math.round(currentPrice).toLocaleString()}</strong>.</p>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Name</label>
                                <input 
                                    type="text" 
                                    value={signerName}
                                    onChange={(e) => setSignerName(e.target.value)}
                                    placeholder="Type your full name to sign"
                                    className="w-full p-3 border border-slate-300 rounded-lg font-bold outline-none focus:ring-2 focus:ring-blue-600"
                                />
                            </div>

                            <button 
                                onClick={handleSign}
                                disabled={isSigning || !agreed || !signerName.trim()}
                                className="w-full bg-green-600 text-white py-4 rounded-lg font-bold text-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg flex items-center justify-center gap-2"
                            >
                                {isSigning ? <Loader2 className="animate-spin" size={24}/> : <FileSignature size={24}/>}
                                {isSigning ? 'Processing...' : 'Sign & Accept Proposal'}
                            </button>
                        </div>
                    ) : (
                        <div className="bg-green-900/50 border border-green-500/30 p-6 rounded-lg flex flex-col items-center text-center">
                            <ShieldCheck size={48} className="text-green-400 mb-3" />
                            <h3 className="text-xl font-bold text-white mb-1">Agreement Signed</h3>
                            <p className="text-green-200 text-sm mb-4">
                                Signed by {job.signature?.signedByName} on {job.signature?.signedAt ? new Date(job.signature.signedAt).toLocaleString() : 'Unknown Date'}
                            </p>
                            <button 
                                onClick={handleDownloadPDF}
                                className="bg-white text-slate-900 px-6 py-2 rounded-lg font-bold text-sm hover:bg-slate-100 transition-colors flex items-center gap-2"
                            >
                                <Download size={16} /> Download Signed Agreement
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
