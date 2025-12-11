
import React from 'react';

export const FtInInput = ({ label, value, onChange }: { label: string, value: number, onChange: (val: number) => void }) => {
    // Value is in decimal feet
    const feet = Math.floor(value || 0);
    const inches = Math.round((value - feet) * 12) || 0;

    const handleFeetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newFeet = parseInt(e.target.value) || 0;
        onChange(newFeet + (inches / 12));
    };

    const handleInchesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let newInches = parseInt(e.target.value) || 0;
        onChange(feet + (newInches / 12));
    };

    return (
        <div className="flex flex-col">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{label}</label>
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <input 
                        type="number" 
                        value={feet === 0 && value !== 0 ? '' : feet} 
                        onChange={handleFeetChange}
                        className="w-full pl-3 pr-8 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                        placeholder="0"
                    />
                    <span className="absolute right-2 top-2 text-xs text-slate-500 font-bold">ft</span>
                </div>
                <div className="relative w-20">
                    <input 
                        type="number" 
                        value={inches === 0 && value !== 0 ? '' : inches} 
                        onChange={handleInchesChange}
                        className="w-full pl-3 pr-8 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                        placeholder="0"
                    />
                    <span className="absolute right-2 top-2 text-xs text-slate-500 font-bold">in</span>
                </div>
            </div>
        </div>
    );
};
