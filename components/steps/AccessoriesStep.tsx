
import React, { useState, useEffect } from 'react';
import { JobData, Accessories, CustomItem, CustomItemType, SidingMeasurements, Measurements, ActionType } from '../../types';
import { Home, Layers, Droplets, Grid3X3, PaintBucket, LayoutGrid, PackagePlus, X, Ruler, ShieldAlert } from 'lucide-react';
import { StickyFooter } from '../StickyFooter';
import { ACCESSORY_GROUPS, SIDING_ACCESSORY_GROUP, WINDOW_ACCESSORY_GROUP, DECK_ACCESSORY_GROUP, GUTTER_ACCESSORY_GROUP } from '../../constants';
import { triggerHaptic } from '../../utils/ui';
import { ActionSelector } from '../ActionSelector';

interface AccessoriesStepProps {
    job: JobData;
    setJob: (job: JobData | null | ((prev: JobData | null) => JobData | null)) => void;
    updateAccessory: (key: keyof Accessories, change: number) => void;
    setAccessoryValue: (key: keyof Accessories, value: number) => void;
    handleSheathingAll: () => void;
    onBack: () => void;
    onNext: () => void;
}

export const AccessoriesStep: React.FC<AccessoriesStepProps> = ({
    job, setJob, updateAccessory, setAccessoryValue, handleSheathingAll, onBack, onNext
}) => {
    // Custom Item Form State
    const [customItemForm, setCustomItemForm] = useState<Partial<CustomItem>>({
        name: '', quantity: 1, unit: 'ea', pricePerUnit: 0, type: 'existing'
    });

    // Auto-calc Ice & Water based on configuration
    useEffect(() => {
        if (!job.scope.roof) return;
        
        const { measurements, removal } = job;
        const comp = removal.components;
        
        let totalLF = 0;
        
        // Eave Logic
        let eaveRows = 1;
        // If overhang + 24" (code) exceeds 36" (roll width), need 2 rows
        if ((measurements.overhangLength || 0) + 24 > 36) eaveRows = 2;
        
        if (comp.iceWaterEave !== ActionType.NONE) {
             totalLF += (measurements.eaveLength || 0) * eaveRows;
        }
        
        // Rake Logic
        if (comp.iceWaterRake !== ActionType.NONE) {
             totalLF += (measurements.rakeLength || 0);
        }
        
        // Valley Logic
        if (comp.iceWaterValley !== ActionType.NONE) {
             totalLF += (measurements.valleyLength || 0);
        }
        
        // Calculation: Standard roll is ~200 sq ft (2 squares) => 66.6 ft long x 3 ft wide.
        // Using 65 as divider for safety/overlap.
        const calculatedRolls = Math.ceil(totalLF / 65);
        
        // Only update if different to avoid loop
        if (job.accessories.iceWaterShield !== calculatedRolls) {
            setAccessoryValue('iceWaterShield', calculatedRolls);
        }
        
    }, [
        job.removal.components.iceWaterEave, 
        job.removal.components.iceWaterRake, 
        job.removal.components.iceWaterValley,
        job.measurements.eaveLength,
        job.measurements.rakeLength,
        job.measurements.valleyLength,
        job.measurements.overhangLength,
        job.scope.roof,
        // Include setAccessoryValue dependency implicitly or via stable callback
    ]);

    const handleAddCustomItem = () => {
        if (!customItemForm.name || !customItemForm.pricePerUnit) {
            alert("Please enter at least a name and price.");
            return;
        }
        triggerHaptic(10);
        const newItem: CustomItem = {
            id: Date.now().toString(),
            name: customItemForm.name,
            quantity: customItemForm.quantity || 1,
            unit: customItemForm.unit || 'ea',
            pricePerUnit: customItemForm.pricePerUnit,
            type: customItemForm.type || 'existing',
            isSelected: true
        };
        
        setJob(prev => prev ? ({
            ...prev,
            customItems: [...(prev.customItems || []), newItem]
        }) : null);
        setCustomItemForm({ name: '', quantity: 1, unit: 'ea', pricePerUnit: 0, type: 'existing' });
    };
    
    const handleRemoveCustomItem = (id: string) => {
        triggerHaptic(5);
        setJob(prev => prev ? ({
            ...prev,
            customItems: prev.customItems.filter(i => i.id !== id)
        }) : null);
    };

    const updateLocalMeasurement = (key: keyof Measurements, val: number) => {
        setJob(prev => {
            if(!prev) return null;
            return {
                ...prev,
                measurements: { ...prev.measurements, [key]: val }
            };
        });
    };

    const updateLocalSidingMeasurement = (key: keyof SidingMeasurements, val: number) => {
        setJob(prev => {
            if(!prev) return null;
            return {
                ...prev,
                sidingMeasurements: { ...prev.sidingMeasurements, [key]: val }
            };
        });
    };

    const updateComponent = (key: string, value: any) => {
        setJob(prev => {
            if (!prev) return null;
            return {
                ...prev,
                removal: {
                    ...prev.removal,
                    components: {
                        ...prev.removal.components,
                        [key]: value
                    }
                }
            };
        });
    };

    return (
        <div className="space-y-6 max-w-2xl mx-auto pb-24">
            {/* MOVED SCOPE SECTION HERE */}
            <section className="bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-700">
                <h3 className="text-sm font-bold text-slate-400 uppercase mb-3">Project Scope</h3>
                <div className="grid grid-cols-3 gap-2">
                    {['roof', 'siding', 'gutters', 'windows', 'paint', 'deck'].map((s) => (
                        <button
                            key={s}
                            onClick={() => {
                                triggerHaptic(5);
                                setJob({ ...job, scope: { ...job.scope, [s]: !(job.scope as any)[s] } });
                            }}
                            className={`py-3 rounded-lg font-bold text-xs uppercase border-2 transition-all flex flex-col items-center justify-center gap-1 ${
                                (job.scope as any)[s] 
                                    ? 'border-blue-600 bg-blue-900/30 text-blue-400' 
                                    : 'border-slate-700 bg-slate-900 text-slate-500 hover:border-slate-600'
                            }`}
                        >
                            {s === 'roof' && <Home size={16} />}
                            {s === 'siding' && <Layers size={16} />}
                            {s === 'gutters' && <Droplets size={16} />}
                            {s === 'windows' && <Grid3X3 size={16} />}
                            {s === 'paint' && <PaintBucket size={16} />}
                            {s === 'deck' && <LayoutGrid size={16} />} 
                            {s}
                        </button>
                    ))}
                </div>
            </section>
            
            {/* Ice & Water Logic Section */}
            {job.scope.roof && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4 flex items-center gap-2">
                        <ShieldAlert size={16} className="text-blue-400"/> Ice & Water Shield Logic
                    </h3>
                    <div className="space-y-4">
                        <ActionSelector 
                            label="Eave Protection" 
                            value={job.removal.components.iceWaterEave} 
                            onChange={(v) => updateComponent('iceWaterEave', v)} 
                        />
                        <ActionSelector 
                            label="Valley Protection" 
                            value={job.removal.components.iceWaterValley} 
                            onChange={(v) => updateComponent('iceWaterValley', v)} 
                        />
                        <ActionSelector 
                            label="Rake Protection" 
                            value={job.removal.components.iceWaterRake} 
                            onChange={(v) => updateComponent('iceWaterRake', v)} 
                        />
                        
                        <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700 text-xs text-slate-400">
                            <span className="text-blue-400 font-bold">Auto-Calc:</span> Rolls calculated based on selected areas and roof pitch/overhang code requirements (2 rows if overhang {'>'} 12").
                        </div>
                    </div>
                </section>
            )}
            
            {/* Conditionally Render Groups */}
            
            {/* Standard Roof Groups */}
            {job.scope.roof && ACCESSORY_GROUPS.map((group: any, idx: number) => (
                <section key={idx} className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold text-white text-sm uppercase tracking-wide">{group.title}</h3>
                        {group.items[0].k === 'sheathing' && (
                            <button 
                                onClick={handleSheathingAll}
                                className="text-[10px] bg-blue-900/50 text-blue-300 px-2 py-1 rounded hover:bg-blue-800 border border-blue-800"
                            >
                                Apply to All
                            </button>
                        )}
                    </div>
                    <div className="space-y-3">
                        {group.items.map((item: any) => (
                            <div key={item.k} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                                <div className="flex-1">
                                    <div className="text-sm font-medium text-slate-300">{item.l}</div>
                                    <div className="text-[10px] text-slate-500">{item.u}</div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, -1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >-</button>
                                    <input 
                                        type="number"
                                        value={(job.accessories as any)[item.k] || 0}
                                        onChange={(e) => setAccessoryValue(item.k as keyof Accessories, parseInt(e.target.value) || 0)}
                                        className="w-12 text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500"
                                        // Disable manual input for Ice & Water if auto-calc logic is active
                                        disabled={item.k === 'iceWaterShield' && (job.removal.components.iceWaterEave !== ActionType.NONE || job.removal.components.iceWaterValley !== ActionType.NONE)}
                                    />
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, 1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            ))}

            {/* Gutter Accessories */}
            {job.scope.gutters && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4">{GUTTER_ACCESSORY_GROUP.title}</h3>
                    <div className="space-y-3">
                        {GUTTER_ACCESSORY_GROUP.items.map((item: any) => (
                            <div key={item.k} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                                <div className="flex-1">
                                    <div className="text-sm font-medium text-slate-300">{item.l}</div>
                                    <div className="text-[10px] text-slate-500">{item.u}</div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, -10)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >-</button>
                                    <input 
                                        type="number"
                                        value={(job.accessories as any)[item.k] || 0}
                                        onChange={(e) => setAccessoryValue(item.k as keyof Accessories, parseInt(e.target.value) || 0)}
                                        className="w-12 text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500"
                                    />
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, 10)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Siding Accessories */}
            {job.scope.siding && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4">{SIDING_ACCESSORY_GROUP.title}</h3>
                    <div className="space-y-3">
                        {(SIDING_ACCESSORY_GROUP as any).items.map((item: any) => (
                            <div key={item.k} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                                <div className="flex-1">
                                    <div className="text-sm font-medium text-slate-300">{item.l}</div>
                                    <div className="text-[10px] text-slate-500">{item.u}</div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, -1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >-</button>
                                    <input 
                                        type="number"
                                        value={(job.accessories as any)[item.k] || 0}
                                        onChange={(e) => setAccessoryValue(item.k as keyof Accessories, parseInt(e.target.value) || 0)}
                                        className="w-12 text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500"
                                    />
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, 1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Paint Quantities */}
            {job.scope.paint && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4 flex items-center gap-2">
                        <PaintBucket size={16} className="text-yellow-500"/> Exterior Paint Quantities
                    </h3>
                    <div className="space-y-3">
                        <div className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                            <div className="flex-1">
                                <div className="text-sm font-medium text-slate-300">Paintable Wall Area</div>
                                <div className="text-[10px] text-slate-500">Sq Ft</div>
                            </div>
                            <div className="w-24">
                                <input 
                                    type="number"
                                    value={job.sidingMeasurements?.netWallArea || 0}
                                    onChange={(e) => updateLocalSidingMeasurement('netWallArea', parseInt(e.target.value) || 0)}
                                    className="w-full text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500 p-1"
                                />
                            </div>
                        </div>
                        <div className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                            <div className="flex-1">
                                <div className="text-sm font-medium text-slate-300">Trim Length</div>
                                <div className="text-[10px] text-slate-500">Linear Feet</div>
                            </div>
                            <div className="w-24">
                                <input 
                                    type="number"
                                    value={job.measurements?.paintTrimLength || 0}
                                    onChange={(e) => updateLocalMeasurement('paintTrimLength', parseInt(e.target.value) || 0)}
                                    className="w-full text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500 p-1"
                                />
                            </div>
                        </div>
                        <div className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                            <div className="flex-1">
                                <div className="text-sm font-medium text-slate-300">Exterior Doors</div>
                                <div className="text-[10px] text-slate-500">Count</div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button 
                                    onClick={() => updateLocalMeasurement('exteriorDoorCount', Math.max(0, (job.measurements?.exteriorDoorCount || 0) - 1))}
                                    className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                >-</button>
                                <span className="w-12 text-center text-white font-bold">{job.measurements?.exteriorDoorCount || 0}</span>
                                <button 
                                    onClick={() => updateLocalMeasurement('exteriorDoorCount', (job.measurements?.exteriorDoorCount || 0) + 1)}
                                    className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                >+</button>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Windows & Doors Counts */}
            {job.scope.windows && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4">{WINDOW_ACCESSORY_GROUP.title}</h3>
                    <div className="space-y-3">
                        {(WINDOW_ACCESSORY_GROUP as any).items.map((item: any) => (
                            <div key={item.k} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                                <div className="flex-1">
                                    <div className="text-sm font-medium text-slate-300">{item.l}</div>
                                    <div className="text-[10px] text-slate-500">{item.u}</div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, -1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >-</button>
                                    <input 
                                        type="number"
                                        value={(job.accessories as any)[item.k] || 0}
                                        onChange={(e) => setAccessoryValue(item.k as keyof Accessories, parseInt(e.target.value) || 0)}
                                        className="w-12 text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500"
                                    />
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, 1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Deck Components */}
            {job.scope.deck && (
                <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                    <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4">{DECK_ACCESSORY_GROUP.title}</h3>
                    <div className="space-y-3">
                        {(DECK_ACCESSORY_GROUP as any).items.map((item: any) => (
                            <div key={item.k} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800">
                                <div className="flex-1">
                                    <div className="text-sm font-medium text-slate-300">{item.l}</div>
                                    <div className="text-[10px] text-slate-500">{item.u}</div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, -1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >-</button>
                                    <input 
                                        type="number"
                                        value={(job.accessories as any)[item.k] || 0}
                                        onChange={(e) => setAccessoryValue(item.k as keyof Accessories, parseInt(e.target.value) || 0)}
                                        className="w-12 text-center bg-transparent text-white font-bold outline-none border-b border-slate-600 focus:border-blue-500"
                                    />
                                    <button 
                                        onClick={() => updateAccessory(item.k as keyof Accessories, 1)}
                                        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
                                    >+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Custom Line Items */}
            <section className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700">
                <h3 className="font-bold text-white text-sm uppercase tracking-wide mb-4 flex items-center gap-2">
                    <PackagePlus size={16} /> Custom Line Items
                </h3>
                
                {/* Add Form */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                    <input 
                        placeholder="Item Name" 
                        className="col-span-2 md:col-span-2 p-2 bg-slate-950 border border-slate-700 rounded text-sm text-white"
                        value={customItemForm.name}
                        onChange={e => setCustomItemForm({...customItemForm, name: e.target.value})}
                    />
                    <input 
                        placeholder="Qty" 
                        type="number"
                        className="p-2 bg-slate-950 border border-slate-700 rounded text-sm text-white"
                        value={customItemForm.quantity}
                        onChange={e => setCustomItemForm({...customItemForm, quantity: parseFloat(e.target.value)})}
                    />
                    <input 
                        placeholder="Price" 
                        type="number"
                        className="p-2 bg-slate-950 border border-slate-700 rounded text-sm text-white"
                        value={customItemForm.pricePerUnit || ''}
                        onChange={e => setCustomItemForm({...customItemForm, pricePerUnit: parseFloat(e.target.value)})}
                    />
                    <button 
                        onClick={handleAddCustomItem}
                        className="bg-blue-600 text-white rounded font-bold hover:bg-blue-700 text-xs uppercase"
                    >
                        Add
                    </button>
                    
                    <div className="col-span-2 md:col-span-5 flex gap-2 mt-1">
                        <select 
                            className="flex-1 p-1 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={customItemForm.type}
                            onChange={e => setCustomItemForm({...customItemForm, type: e.target.value as CustomItemType})}
                        >
                            <option value="existing">Base Scope (Included)</option>
                            <option value="optional">Optional Upgrade (Selectable)</option>
                            <option value="code">Code Requirement (Flagged)</option>
                        </select>
                        <input 
                            placeholder="Unit (ea, lf)" 
                            className="w-20 p-1 bg-slate-950 border border-slate-700 rounded text-xs text-white"
                            value={customItemForm.unit}
                            onChange={e => setCustomItemForm({...customItemForm, unit: e.target.value})}
                        />
                    </div>
                </div>

                {/* List */}
                <div className="space-y-2">
                    {job.customItems?.map((item: any) => (
                        <div key={item.id} className="flex justify-between items-center bg-slate-900/30 p-2 rounded border border-slate-800 text-sm">
                            <div>
                                <div className="font-bold text-slate-300">{item.name}</div>
                                <div className="text-xs text-slate-500">
                                    {item.quantity} {item.unit} @ ${item.pricePerUnit} 
                                    <span className="ml-2 uppercase bg-slate-800 px-1 rounded text-[9px] border border-slate-700">{item.type}</span>
                                </div>
                            </div>
                            <button 
                                onClick={() => handleRemoveCustomItem(item.id)}
                                className="text-slate-500 hover:text-red-400 p-1"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    ))}
                </div>
            </section>

            <StickyFooter 
                onBack={onBack}
                onNext={onNext}
            />
        </div>
    );
};
