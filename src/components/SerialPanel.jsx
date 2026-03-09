"use client";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * SerialPanel: The bridge between this website and your physical drone hardware.
 * It uses the 'Serial Port' to send and receive data packets.
 *
 * DESIGN: We use a "Pop-out" expansion to make it feel like a dedicated hardware tool.
 */
export default function SerialPanel({
    serialPortPath, setSerialPortPath,
    baudRate, setBaudRate,
    isPortOpen, isPortConnecting, isPortClosing,
    handleOpenPort, handleClosePort,
    sendInput, setSendInput, handleSendSerialData, isSendingCmd,
    receivedData, sentData, liveGPSCoords
}) {
    const [isExpanded, setIsExpanded] = useState(false);
    const terminalEndRef = useRef(null);

    // Auto-scroll the terminal: Keeps the latest data visible at the bottom.
    useEffect(() => {
        terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [receivedData]);

    return (
        <div className="relative">
            {/* BACKGROUND BLUR: Dim the dashboard when the panel is "Popped out" */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsExpanded(false)}
                        className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-[4px]"
                    />
                )}
            </AnimatePresence>

            <motion.div
                layout
                initial={false}
                className={`
                    relative rounded-xl border border-zinc-800 bg-zinc-900/95 backdrop-blur-md overflow-hidden transition-all duration-300
                    ${isExpanded ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] z-[9999] shadow-[0_0_80px_rgba(79,70,229,0.3)] border-indigo-500/50 p-1' : 'w-full z-10'}
                `}
                style={isExpanded ? {
                    position: 'fixed',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    maxHeight: '85vh',
                    overflowY: 'auto'
                } : {}}
            >
                {/* Accordion Header */}
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-zinc-800/40 transition-colors"
                >
                    <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-2.5 rounded-full ${isPortOpen ? 'bg-green-400 live-pulse' : 'bg-zinc-600'}`} />
                        <span className="text-sm font-bold text-zinc-100 tracking-tight">Hardware Link</span>
                        {!isExpanded && isPortOpen && (
                            <span className="text-[10px] text-indigo-400 font-mono font-bold uppercase tracking-wider bg-indigo-500/10 px-2 py-0.5 rounded">Active</span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        {isExpanded && <span className="text-[10px] text-red-500/80 font-bold uppercase tracking-widest">remove</span>}
                        <svg
                            className={`w-4 h-4 transition-all duration-300 ${isExpanded ? 'text-red-500' : 'text-zinc-500'}`}
                            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                        >
                            {isExpanded ? (
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            )}
                        </svg>
                    </div>
                </button>

                {/* Accordion Body */}
                <AnimatePresence>
                    {isExpanded && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="px-5 pb-6 space-y-5 border-t border-zinc-800/50 pt-4">
                                {/* Port Config */}
                                <div className="grid grid-cols-1 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-zinc-500 text-[10px] uppercase font-bold tracking-[0.15em]">Serial Port Path</label>
                                        <input
                                            type="text"
                                            value={serialPortPath}
                                            onChange={(e) => setSerialPortPath(e.target.value)}
                                            placeholder="/dev/cu.usbserial-0001"
                                            className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-zinc-800 text-white text-sm font-mono placeholder-zinc-700 focus:outline-none focus:border-indigo-500 transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-zinc-500 text-[10px] uppercase font-bold tracking-[0.15em]">Baud Rate</label>
                                        <input
                                            type="number"
                                            value={baudRate}
                                            onChange={(e) => setBaudRate(e.target.value)}
                                            className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-zinc-800 text-white text-sm font-mono focus:outline-none focus:border-indigo-500 transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Port Actions */}
                                <div className="flex gap-3">
                                    <button
                                        onClick={handleOpenPort}
                                        disabled={isPortOpen || isPortConnecting}
                                        className="flex-1 py-3 rounded-lg text-xs font-bold uppercase tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-green-500/10 text-green-500 border border-green-500/20 hover:bg-green-500/20"
                                    >
                                        {isPortConnecting ? "Connecting" : "Launch Link"}
                                    </button>
                                    <button
                                        onClick={handleClosePort}
                                        disabled={!isPortOpen || isPortClosing}
                                        className="flex-1 py-3 rounded-lg text-xs font-bold uppercase tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                                    >
                                        {isPortClosing ? "Closing" : "Kill Link"}
                                    </button>
                                </div>

                                {/* Send Data */}
                                <div className="space-y-2">
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Transmit command..."
                                            value={sendInput}
                                            onChange={(e) => setSendInput(e.target.value)}
                                            disabled={!isPortOpen}
                                            onKeyDown={(e) => { if (e.key === 'Enter') handleSendSerialData(); }}
                                            className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-zinc-800 text-white text-sm font-mono placeholder-zinc-700 focus:outline-none focus:border-indigo-500 disabled:opacity-30"
                                        />
                                    </div>
                                    <button
                                        onClick={handleSendSerialData}
                                        disabled={!isPortOpen || !sendInput || isSendingCmd}
                                        className="w-full py-2.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.2em] bg-indigo-600 text-white hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-30 disabled:cursor-not-allowed"
                                    >
                                        {isSendingCmd ? "Transmitting..." : "Send Command"}
                                    </button>
                                </div>

                                {/* Terminal Output */}
                                <div className="rounded-xl bg-black border border-zinc-800 p-4 space-y-3">
                                    <div className="max-h-40 overflow-y-auto font-mono text-xs space-y-1.5 custom-scrollbar">
                                        {receivedData.length === 0 ? (
                                            <p className="text-zinc-800 italic">WAITING_FOR_DATA_PACKETS...</p>
                                        ) : (
                                            receivedData.map((data, i) => (
                                                <div key={i} className="flex gap-3">
                                                    <span className="text-zinc-700 select-none opacity-50">{i.toString().padStart(3, '0')}</span>
                                                    <span className="text-zinc-300">{data}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* Live Telemetry Metrics */}
                                {(liveGPSCoords || sentData) && (
                                    <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-800/50">
                                        {liveGPSCoords && (
                                            <div className="space-y-1">
                                                <span className="block text-zinc-600 text-[9px] font-bold uppercase tracking-wider">GPS Position</span>
                                                <div className="text-xs font-mono text-green-500 bg-green-500/5 py-1 px-2 rounded border border-green-500/10">
                                                    {liveGPSCoords[0].toFixed(4)}, {liveGPSCoords[1].toFixed(4)}
                                                </div>
                                            </div>
                                        )}
                                        {sentData && (
                                            <div className="space-y-1">
                                                <span className="block text-zinc-600 text-[9px] font-bold uppercase tracking-wider">Last Tx</span>
                                                <div className="text-xs font-mono text-indigo-400 bg-indigo-500/5 py-1 px-2 rounded border border-indigo-500/10 truncate">
                                                    {sentData}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    );
}
