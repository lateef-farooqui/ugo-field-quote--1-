
import React from 'react';
import { JobData, Measurements, SidingMeasurements } from '../../types';
import { Ruler, Layers, LayoutGrid, Sun, Upload, Loader2, Trash2, ArrowUpRight, Shield } from 'lucide-react';
import { StickyFooter } from '../StickyFooter';
import { FtInInput } from '../ui/FtInInput';

interface MeasurementsStepProps {
    job: JobData;
    updateMeasurement: (key: keyof Measurements, value: any) => void;
    updateSidingMeasurement: (key: keyof SidingMeasurements, value: number) => void;
    googleReferenceSquares: number | null;
    fileReportRef: React.RefObject<HTMLInputElement>;
    isParsingReport: boolean;
    handleReportUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onBack: () => void;
    onNext: () => void;
}

export const MeasurementsStep: React.FC<MeasurementsStepProps> = ({
    job, updateMeasurement, updateSidingMeasurement, googleReferenceSquares,
    fileReportRef, isParsingReport, handleReportUpload, onBack, onNext
}) => {
    return (
        <div className="space-y-6 max-w-2xl mx-auto pb-24">
            {/* ROOF MEASUREMENTS (Conditional) */}
            {job.scope.roof && (
                <>
                {/* Report Upload Section */}
                <section className="bg-blue-900/20 p-4 rounded-xl border border-blue-900/50 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-blue-200">Have a Measurement Report?</h3>
                        <p className="text-xs text-blue-400">Upload PDF/Image (Roofr, EagleView) to auto-fill.</p>
                    </div>
                    <button 
                        onClick={() => fileReportRef.current?.click()}
                        disabled={isParsingReport}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50"
                    >
                        {isParsingReport ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16} />}
                        {isParsingReport ? 'Parsing...' : 'Upload Report'}
                    </button>
                    <input 
                        type="file" 
                        ref={fileReportRef} 
                        accept="application/pdf,image/*" 
                        className="hidden" 
                        onChange={handleReportUpload}
                    />
                </section>

                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                            <Layers className="text-blue-500" /> Roof Areas
                        </h3>
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={() => updateMeasurement('wasteFactor', Math.max(0, job.measurements.wasteFactor - 1))}
                                className="w-8 h-8 rounded-full bg-slate-700 text-white flex items-center justify-center font-bold hover:bg-slate-600"
                            >-</button>
                            <span className="text-sm font-bold w-12 text-center text-white">{job.measurements.wasteFactor}%</span>
                            <button 
                                onClick={() => updateMeasurement('wasteFactor', job.measurements.wasteFactor + 1)}
                                className="w-8 h-8 rounded-full bg-slate-700 text-white flex items-center justify-center font-bold hover:bg-slate-600"
                            >+</button>
                            <span className="text-xs text-slate-400 ml-1">WASTE</span>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {job.measurements.squaresLayered.map((layer, idx) => (
                            <div key={layer.id} className="flex gap-4 items-end bg-slate-900/50 p-3 rounded-lg border border-slate-700">
                                <div className="flex-1">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Story Level</label>
                                    <select 
                                        value={layer.story}
                                        onChange={(e) => {
                                            const newLayers = [...job.measurements.squaresLayered];
                                            newLayers[idx] = { ...layer, story: parseInt(e.target.value) };
                                            updateMeasurement('squaresLayered', newLayers);
                                        }}
                                        className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-white text-sm"
                                    >
                                        {[1, 1.5, 2, 2.5, 3].map(v => <option key={v} value={v}>{v} Story</option>)}
                                    </select>
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Squares</label>
                                    <input 
                                        type="number"
                                        value={layer.squares || ''}
                                        onChange={(e) => {
                                            const newLayers = [...job.measurements.squaresLayered];
                                            newLayers[idx] = { ...layer, squares: parseFloat(e.target.value) };
                                            updateMeasurement('squaresLayered', newLayers);
                                        }}
                                        className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-white text-sm"
                                        placeholder="0"
                                    />
                                </div>
                                {idx > 0 && (
                                    <button 
                                        onClick={() => {
                                            const newLayers = job.measurements.squaresLayered.filter(l => l.id !== layer.id);
                                            updateMeasurement('squaresLayered', newLayers);
                                        }}
                                        className="p-2 text-red-400 hover:bg-slate-800 rounded"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                )}
                            </div>
                        ))}
                        <button 
                            onClick={() => {
                                const newLayer = { id: Date.now().toString(), story: 1, squares: 0 };
                                updateMeasurement('squaresLayered', [...job.measurements.squaresLayered, newLayer]);
                            }}
                            className="w-full py-2 border-2 border-dashed border-slate-700 rounded-lg text-slate-400 text-sm font-bold hover:border-slate-500 hover:text-white transition-colors"
                        >
                            + Add Facet / Story
                        </button>
                    </div>
                    
                    <div className="mt-6 pt-4 border-t border-slate-700">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-bold text-slate-300">Total with Waste</span>
                            <span className="text-xl font-bold text-blue-400">
                                {Math.ceil(job.measurements.squaresLayered.reduce((acc, l) => acc + (l.squares * (1 + job.measurements.wasteFactor/100)), 0))} SQ
                            </span>
                        </div>
                        {/* New Reference Text */}
                        {googleReferenceSquares && (
                            <div className="flex justify-end items-center gap-2">
                                <span className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1">
                                    <Sun size={10} className="text-yellow-500" />
                                    Google Estimate:
                                </span>
                                <span className="text-xs text-slate-400 font-mono">
                                    {Math.ceil(googleReferenceSquares * (1 + job.measurements.wasteFactor/100))} SQ (w/ waste)
                                </span>
                            </div>
                        )}
                    </div>
                </section>

                {/* LINEAR MEASUREMENTS (Grouped) */}
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                        <Ruler className="text-blue-500" /> Linear Dimensions
                    </h3>
                    
                    {/* Basic Pitch/Overhang */}
                    <div className="grid grid-cols-2 gap-4 mb-8 bg-slate-900/30 p-4 rounded-xl border border-slate-700/50">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Pitch (/12)</label>
                            <input 
                                type="number"
                                value={job.measurements.pitch || ''}
                                onChange={(e) => updateMeasurement('pitch', parseFloat(e.target.value))}
                                className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500"
                                placeholder="0"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Overhang (in)</label>
                            <input 
                                type="number"
                                value={job.measurements.overhangLength || ''}
                                onChange={(e) => updateMeasurement('overhangLength', parseFloat(e.target.value))}
                                className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500"
                                placeholder="0"
                            />
                        </div>
                    </div>

                    <div className="space-y-6">
                        {/* Perimeter */}
                        <div>
                            <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                <LayoutGrid size={14} /> Perimeter (Start/Drip)
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FtInInput label="Eaves (Gutters)" value={job.measurements.eaveLength} onChange={v => updateMeasurement('eaveLength', v)} />
                                <FtInInput label="Rakes (Gables)" value={job.measurements.rakeLength} onChange={v => updateMeasurement('rakeLength', v)} />
                            </div>
                        </div>

                        {/* Anatomy */}
                        <div className="pt-4 border-t border-slate-700/50">
                            <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                <ArrowUpRight size={14} /> Roof Anatomy
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FtInInput label="Ridges" value={job.measurements.ridgeLength} onChange={v => updateMeasurement('ridgeLength', v)} />
                                <FtInInput label="Hips" value={job.measurements.hipLength} onChange={v => updateMeasurement('hipLength', v)} />
                                <FtInInput label="Valleys" value={job.measurements.valleyLength} onChange={v => updateMeasurement('valleyLength', v)} />
                            </div>
                        </div>

                        {/* Flashing */}
                        <div className="pt-4 border-t border-slate-700/50">
                            <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                <Shield size={14} /> Flashing & Walls
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FtInInput label="Wall Flashing" value={job.measurements.wallFlashing} onChange={v => updateMeasurement('wallFlashing', v)} />
                                <FtInInput label="Step Flashing" value={job.measurements.stepFlashing} onChange={v => updateMeasurement('stepFlashing', v)} />
                                <FtInInput label="Parapet Wall" value={job.measurements.parapetLength} onChange={v => updateMeasurement('parapetLength', v)} />
                                <FtInInput label="Transitions" value={job.measurements.transitionLength} onChange={v => updateMeasurement('transitionLength', v)} />
                            </div>
                        </div>
                        
                        <div className="pt-4 border-t border-slate-700/50">
                             <FtInInput label="Misc / Other" value={job.measurements.miscLength} onChange={v => updateMeasurement('miscLength', v)} />
                        </div>
                    </div>
                </section>
                </>
            )}

            {/* SIDING MEASUREMENTS (Conditional) */}
            {job.scope.siding && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <Layers className="text-orange-500" /> Siding Measurements
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Net Wall Area (Sq Ft)</label>
                            <input 
                                type="number"
                                value={job.sidingMeasurements?.netWallArea || ''}
                                onChange={(e) => updateSidingMeasurement('netWallArea', parseFloat(e.target.value))}
                                className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Waste %</label>
                            <input 
                                type="number"
                                value={job.sidingMeasurements?.wasteFactor || ''}
                                onChange={(e) => updateSidingMeasurement('wasteFactor', parseFloat(e.target.value))}
                                className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Outside Corners (Count)</label>
                            <input 
                                type="number"
                                value={job.sidingMeasurements?.outsideCorners || ''}
                                onChange={(e) => updateSidingMeasurement('outsideCorners', parseFloat(e.target.value))}
                                className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Trim Length (LF)</label>
                            <input 
                                type="number"
                                value={job.sidingMeasurements?.trimLength || ''}
                                onChange={(e) => updateSidingMeasurement('trimLength', parseFloat(e.target.value))}
                                className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                            />
                        </div>
                    </div>
                </section>
            )}

            {/* PAINT & DECK MEASUREMENTS (Conditional) */}
            {(job.scope.paint || job.scope.deck) && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <LayoutGrid className="text-purple-500" /> Deck & Exterior
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                        {job.scope.deck && (
                            <>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Deck Area (Sq Ft)</label>
                                    <input 
                                        type="number"
                                        value={job.measurements.deckArea || ''}
                                        onChange={(e) => updateMeasurement('deckArea', parseFloat(e.target.value))}
                                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Deck Railing (LF)</label>
                                    <input 
                                        type="number"
                                        value={job.measurements.deckRailing || ''}
                                        onChange={(e) => updateMeasurement('deckRailing', parseFloat(e.target.value))}
                                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                    />
                                </div>
                            </>
                        )}
                        {job.scope.paint && (
                            <>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Paint Trim (LF)</label>
                                    <input 
                                        type="number"
                                        value={job.measurements.paintTrimLength || ''}
                                        onChange={(e) => updateMeasurement('paintTrimLength', parseFloat(e.target.value))}
                                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Door Count</label>
                                    <input 
                                        type="number"
                                        value={job.measurements.exteriorDoorCount || ''}
                                        onChange={(e) => updateMeasurement('exteriorDoorCount', parseFloat(e.target.value))}
                                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm"
                                    />
                                </div>
                            </>
                        )}
                    </div>
                </section>
            )}

            <StickyFooter 
                onBack={onBack}
                onNext={onNext}
            />
        </div>
    );
};
