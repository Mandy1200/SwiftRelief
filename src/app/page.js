"use client";
import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useDroneState } from "../hooks/useDroneState";
import IntroScreen from "../components/IntroScreen";
import SerialPanel from "../components/SerialPanel";
import LoginScreen from "../components/LoginScreen";
import AIPriorityPanel from "../components/AIPriorityPanel";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { db } from "../lib/firebase";
import { collection, query, where, orderBy, limit, onSnapshot } from "firebase/firestore";

const MapClient = dynamic(() => import("../components/MapClient"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-zinc-900 animate-pulse flex items-center justify-center text-zinc-500 font-mono text-sm">LOADING MAP...</div>
});

export default function Home() {
  const { user, loading, logout } = useAuth();
  const state = useDroneState(user);
  const [flightLogs, setFlightLogs] = useState([]);

  // Fetch real-time flight logs from Firestore for the current user
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "users", user.uid, "flights"),
      orderBy("timestamp", "desc"),
      limit(8)
    );
    return onSnapshot(q, (snapshot) => {
      setFlightLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [user]);

  const handleAutoDispatch = (crisis) => {
    if (!state.from) {
      toast.error("Origin coordinates missing. Please set your base location first.");
      return;
    }
    const coords = crisis.coordinates;
    state.setTo(coords);
    state.setToText(`${coords[0]}, ${coords[1]}`);
    toast.success(`Dispatched: ${crisis.payload} sequence initiated for ${crisis.village}.`);

    // Automatically trigger the route calculation engine
    state.handleGetRoute(state.from, coords);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-zinc-500 font-mono text-sm tracking-widest uppercase">Initializing Link...</p>
        </div>
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  return (
    <main className="h-screen bg-zinc-950 flex flex-col font-sans selection:bg-indigo-500/30 overflow-hidden">

      {/* Top Navigation */}
      <header className="h-14 flex-shrink-0 border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-[100] px-6 flex items-center justify-between">
        <button
          onClick={() => state.setStarted(!state.started)}
          className="flex items-center gap-3 group hover:opacity-80 transition-all active:scale-95"
          title={state.started ? "Return to Intro" : "Launch Dashboard"}
        >
          <div className="w-8 h-8 flex items-center justify-center transition-transform group-hover:scale-110">
            <img src="/drone.png" alt="Logo" className="w-full h-full object-contain" />
          </div>
          <span className="font-bold tracking-tight text-white text-base group-hover:text-indigo-400 transition-colors">Swift Relief</span>
        </button>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              <span className="text-[11px] text-zinc-300 font-medium">{user.email}</span>
            </div>
            <button
              onClick={logout}
              className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-all"
            >
              Log Out
            </button>
          </div>
        </div>
      </header>

      <IntroScreen started={state.started} setStarted={state.setStarted} />

      {state.started && (
        <div className="flex-1 flex overflow-hidden">

          {/* Left Sidebar: Controls & Telemetry */}
          <aside className="w-80 flex-shrink-0 relative z-[2000] border-r border-zinc-900 bg-zinc-950 pt-5 overflow-y-auto pb-20 scrollbar-hide flex flex-col gap-6">

            {/* Quick Actions */}
            <section className="space-y-3 px-5">
              <h3 className="text-xs font-bold text-zinc-600 uppercase tracking-[0.2em]">Mission Control</h3>
              <div className="grid grid-cols-2 gap-2">
                <ControlBtn
                  onClick={state.handleGetRoute}
                  disabled={state.isRouting}
                  active={state.isRouting}
                  label={state.isRouting ? "Routing..." : "Get Route"}
                />
                <ControlBtn
                  onClick={state.handleSimulate}
                  disabled={!state.activeRoute?.length}
                  label="Simulate"
                />
                <ControlBtn
                  onClick={state.handleConfirm}
                  disabled={state.isSendingCmd || !state.isPortOpen}
                  label="Upload"
                  variant="indigo"
                />
                <ControlBtn
                  onClick={state.handleDrop}
                  disabled={state.isSendingCmd || !state.isPortOpen}
                  label="Force Drop"
                  variant="red"
                />
                <ControlBtn onClick={state.handleStop} label="Abort Sim" />
                <ControlBtn onClick={state.handleReset} label="Reset Map" />
              </div>
            </section>

            {/* Coordinates */}
            <section className="space-y-3 px-5">
              <h3 className="text-xs font-bold text-zinc-600 uppercase tracking-[0.2em]">Coordinates</h3>
              <div className="space-y-2">
                <CoordInput placeholder="Origin" value={state.fromText} onChange={state.handleFromInput} />
                <CoordInput placeholder="Destination" value={state.toText} onChange={state.handleToInput} />
              </div>
            </section>

            {/* Environmental Monitoring */}
            {(state.weather || state.elevation) && (
              <section className="space-y-3 px-5">
                <h3 className="text-xs font-bold text-zinc-600 uppercase tracking-[0.2em]">Telemetry Alerts</h3>
                <div className="space-y-2">
                  {state.weather && (
                    <div className={`p-3 rounded-lg border ${state.weather.isSafe ? 'bg-zinc-900/50 border-zinc-800' : 'bg-red-950/20 border-red-900/50'}`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-zinc-400">WEATHER</span>
                        <span className={`text-xs font-bold ${state.weather.isSafe ? 'text-green-500' : 'text-red-500'}`}>
                          {state.weather.isSafe ? 'OFFLINE SECURE' : 'DANGER'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-y-1 text-xs font-mono text-zinc-500">
                        <span>TEMP: {state.weather.temperature}°C</span>
                        <span>WIND: {state.weather.windSpeed}kmh</span>
                      </div>
                    </div>
                  )}
                  {state.elevation && (
                    <div className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-zinc-400">TERRAIN</span>
                        <span className="text-xs font-bold text-zinc-600 uppercase">Profile Active</span>
                      </div>
                      <div className="text-xs font-mono text-zinc-500">
                        MAX REL CLIMB: {state.elevation.peakRelativeAltitude}m
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            <div className="px-5">
              <SerialPanel {...state} />
            </div>

            <AIPriorityPanel onDispatch={handleAutoDispatch} currentState={state} />
          </aside>

          {/* Main Content Area */}
          <section className="flex-1 flex flex-col bg-zinc-950 relative">

            {/* Map Area */}
            <div className="flex-1 min-h-0 relative border-b border-zinc-900">
              <MapClient
                from={state.from}
                to={state.to}
                setFrom={state.setFrom}
                setFromText={state.setFromText}
                setTo={state.setTo}
                setToText={state.setToText}
                orsRoute={state.orsRoute}
                directRoute={state.directRoute}
                activeRouteType={state.activeRouteType}
                dronePos={state.dronePos}
                liveGPSCoords={state.liveGPSCoords}
              />

              {/* Overlay: Route Selection */}
              {state.directRoute.length > 0 && (
                <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
                  <RouteToggle
                    label="Aerial (Crow)"
                    dist={state.routeDistances.direct}
                    active={state.activeRouteType === 'direct'}
                    onClick={() => state.toggleRouteType('direct')}
                    color="green"
                  />
                  <RouteToggle
                    label="Ground (ORS)"
                    dist={state.routeDistances.ors}
                    active={state.activeRouteType === 'ors'}
                    onClick={() => state.toggleRouteType('ors')}
                    disabled={!state.orsRoute.length}
                    color="indigo"
                  />
                </div>
              )}
            </div>

            {/* Footer Area: Global Flight Log Table */}
            <div className="h-64 flex-shrink-0 bg-zinc-950 p-6 flex flex-col border-t border-zinc-900">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-[0.2em]">Mission Records</h2>
                  <div className="h-px w-24 bg-zinc-900" />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto border border-zinc-900 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-zinc-900/50 text-xs font-bold text-zinc-500 uppercase border-b border-zinc-900 sticky top-0">
                    <tr>
                      <th className="px-4 py-2 ring-1 ring-zinc-900 font-bold uppercase">Timestamp</th>
                      <th className="px-4 py-2 ring-1 ring-zinc-900 font-bold uppercase">Route Type</th>
                      <th className="px-4 py-2 ring-1 ring-zinc-900 font-bold uppercase">Distance</th>
                      <th className="px-4 py-2 ring-1 ring-zinc-900 font-bold uppercase">Points (Start &rarr; End)</th>
                      <th className="px-4 py-2 ring-1 ring-zinc-900 font-bold uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-[11px] font-mono text-zinc-400">
                    {flightLogs.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-4 py-10 text-center text-zinc-600">No mission logs found on this operator frequency.</td>
                      </tr>
                    ) : (
                      flightLogs.map(log => (
                        <tr key={log.id} className="border-b border-zinc-900/50 hover:bg-zinc-900/30 transition-colors">
                          <td className="px-4 py-2 text-zinc-500">
                            {log.timestamp?.toDate().toLocaleString() || "Pending..."}
                          </td>
                          <td className="px-4 py-2">
                            <span className={log.route_type === 'direct' ? 'text-green-500/80' : 'text-indigo-400/80'}>
                              {log.route_type === 'direct' ? 'AERIAL' : 'ROAD'}
                            </span>
                          </td>
                          <td className="px-4 py-2">{(log.distance_m / 1000).toFixed(2)} km</td>
                          <td className="px-4 py-2 text-zinc-600">
                            {log.start_lat.toFixed(4)}, {log.start_lon.toFixed(4)} &rarr; {log.end_lat.toFixed(4)}, {log.end_lon.toFixed(4)}
                          </td>
                          <td className="px-4 py-2">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${log.status === 'Delivered' ? 'bg-green-500/10 text-green-500 border border-green-500/20' :
                              log.status === 'Aborted' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                                'bg-zinc-800 text-zinc-500'
                              }`}>
                              {log.status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

        </div>
      )}
    </main>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   Helper Components for Page Layout
   ───────────────────────────────────────────────────────────────────────────── */

function ControlBtn({ onClick, disabled, active, label, variant = "zinc" }) {
  const styles = {
    zinc: "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200",
    indigo: "bg-indigo-600 text-white hover:bg-indigo-500 border-transparent",
    red: "border-red-900/50 text-red-500 hover:bg-red-900/20",
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-3 py-2 rounded border text-xs font-bold uppercase tracking-tight transition-all disabled:opacity-30 disabled:cursor-not-allowed ${styles[variant]} ${active ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-black' : ''}`}
    >
      {label}
    </button>
  );
}

function CoordInput({ placeholder, value, onChange }) {
  return (
    <div className="relative group">
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full bg-zinc-950 border border-zinc-900 rounded-lg pl-3 pr-14 py-2 text-sm text-zinc-200 placeholder-zinc-700 focus:outline-none focus:border-indigo-500/50 hover:border-zinc-800 transition-all font-mono"
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-zinc-600 pointer-events-none uppercase tracking-[0.1em] bg-zinc-900/50 px-1.5 py-0.5 rounded-md border border-zinc-800/50 shadow-sm">{placeholder.slice(0, 3)}</span>
    </div>
  );
}

function RouteToggle({ label, dist, active, onClick, disabled, color }) {
  const themes = {
    green: "active:border-green-500/50 active:text-green-400 inactive:text-zinc-600 inactive:bg-zinc-900/80 transition-all",
    indigo: "active:border-indigo-500/50 active:text-indigo-400 inactive:text-zinc-600 inactive:bg-zinc-900/80 transition-all",
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 rounded-lg border text-left min-w-[160px] backdrop-blur-md disabled:opacity-20 ${active
        ? `bg-zinc-900/90 ${color === 'green' ? 'border-green-500/30 text-green-400' : 'border-indigo-500/30 text-indigo-400'}`
        : 'bg-black/40 border-zinc-900 text-zinc-500 hover:border-zinc-800'
        }`}
    >
      <div className="text-xs font-bold uppercase tracking-widest leading-tight">{label}</div>
      <div className="text-sm font-mono">{dist ? (dist / 1000).toFixed(2) : '0.00'} KM</div>
    </button>
  );
}
