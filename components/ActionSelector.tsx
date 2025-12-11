
import React from 'react';
import { ActionType } from '../types';
import { triggerHaptic } from '../utils/ui';

interface ActionSelectorProps {
    label: string;
    value: ActionType;
    onChange: (v: ActionType) => void;
}

export const ActionSelector: React.FC<ActionSelectorProps> = ({ label, value, onChange }) => (
    <div className="mb-4">
        <div className="text-xs font-bold text-slate-400 uppercase mb-2">{label}</div>
        <div className="flex rounded-lg border border-slate-700 overflow-hidden bg-slate-950 shadow-sm">
            {[ActionType.NONE, ActionType.REPLACE, ActionType.ADD].map((type) => (
                <button
                    key={type}
                    type="button"
                    onClick={() => {
                        triggerHaptic(5);
                        onChange(type);
                    }}
                    className={`flex-1 py-2.5 text-xs font-bold transition-colors border-r border-slate-700 last:border-0
                        ${value === type 
                            ? (type === ActionType.REPLACE ? 'bg-orange-900/40 text-orange-400' : type === ActionType.ADD ? 'bg-green-900/40 text-green-400' : 'bg-slate-700 text-white')
                            : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                        }
                        ${value === type && type === ActionType.REPLACE ? 'ring-inset ring-1 ring-orange-800' : ''}
                        ${value === type && type === ActionType.ADD ? 'ring-inset ring-1 ring-green-800' : ''}
                        ${value === type && type === ActionType.NONE ? 'ring-inset ring-1 ring-slate-600' : ''}
                    `}
                >
                   {type === ActionType.NONE ? 'N/A' : type === ActionType.REPLACE ? 'Replace' : 'Add New'}
                </button>
            ))}
        </div>
        <div className="text-[10px] text-slate-500 mt-1 text-right">
            {value}
        </div>
    </div>
);
