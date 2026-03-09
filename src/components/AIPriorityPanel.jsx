import React from 'react';
import { motion } from 'framer-motion';

// Mock live data representing AI Prioritized Crisis Zones in Odisha
const ACTIVE_CRISES = [
    {
        id: 1,
        village: "Baliapal Sector 4",
        district: "Balasore",
        coordinates: [21.6500, 87.2800],
        urgency: "CRITICAL", // CRITICAL, URGENT, HIGH
        payload: "MEDICINE", // MEDICINE, WATER, FOOD
        score: 98,
        details: "Flood waters rising. Anti-venom and emergency medical kits required immediately."
    },
    {
        id: 2,
        village: "Brahmagiri Outpost",
        district: "Puri",
        coordinates: [19.8000, 85.6500],
        urgency: "URGENT",
        payload: "WATER",
        score: 85,
        details: "Freshwater supply contaminated post-cyclone. High risk of cholera outbreak."
    },
    {
        id: 3,
        village: "Astaranga Coastal Hub",
        district: "Puri",
        coordinates: [19.9800, 86.2700],
        urgency: "HIGH",
        payload: "FOOD",
        score: 72,
        details: "Roadways blocked by fallen trees. 300+ residents require high-calorie food packets."
    }
];

const getUrgencyColor = (urgency) => {
    switch (urgency) {
        case 'CRITICAL': return 'bg-red-500/20 text-red-500 border-red-500/30';
        case 'URGENT': return 'bg-blue-500/20 text-blue-500 border-blue-500/30';
        case 'HIGH': return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
        default: return 'bg-zinc-800 text-zinc-400 border-zinc-700';
    }
};

const getUrgencyIcon = (urgency) => {
    switch (urgency) {
        case 'CRITICAL': return '🔴';
        case 'URGENT': return '🔵';
        case 'HIGH': return '🟡';
        default: return '⚪';
    }
};

export default function AIPriorityPanel({ onDispatch, currentState }) {
    return (
        <section className="bg-zinc-950 border-t border-zinc-900 border-b relative z-10">
            <div className="p-5 flex flex-col gap-4">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                    <div>
                        <h3 className="text-xs font-bold text-indigo-400 flex items-center gap-2">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                            </span>
                            AI TRIAGE SYSTEM ACTIVE
                        </h3>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider mt-1">Satellite & Ground Sensor Fusion</p>
                    </div>
                </div>

                {/* Crisis List */}
                <div className="space-y-3">
                    {ACTIVE_CRISES.map((crisis, index) => (
                        <motion.div
                            key={crisis.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="bg-zinc-900/50 rounded-lg p-3 border border-zinc-800/80 hover:border-zinc-700 transition-colors"
                        >
                            <div className="flex items-start justify-between mb-2">
                                <div>
                                    <h4 className="text-sm font-bold text-zinc-200">{crisis.village}</h4>
                                    <p className="text-[11px] text-zinc-500 uppercase font-mono tracking-wider">{crisis.district} | SCORE: {crisis.score}</p>
                                </div>
                                <div className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1.5 ${getUrgencyColor(crisis.urgency)}`}>
                                    <span>{getUrgencyIcon(crisis.urgency)}</span>
                                    {crisis.payload} - {crisis.urgency}
                                </div>
                            </div>

                            <p className="text-xs text-zinc-400 mb-3 leading-relaxed">
                                {crisis.details}
                            </p>

                            <button
                                onClick={() => onDispatch(crisis)}
                                disabled={currentState.isRouting}
                                className="w-full py-2 bg-zinc-800 hover:bg-indigo-600 hover:text-white transition-all text-xs font-bold uppercase text-zinc-300 rounded border border-zinc-700 hover:border-indigo-500 active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                            >
                                {currentState.isRouting ? 'Routing...' : 'Dispatch Drone'}
                            </button>
                        </motion.div>
                    ))}
                </div>

            </div>
        </section>
    );
}
