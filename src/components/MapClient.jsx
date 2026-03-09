// MapClient.jsx — Hardened Leaflet Map for Next.js
"use client";
import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";

import { useState, useMemo, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMapEvents, Circle, useMap, Tooltip } from "react-leaflet";
import L from "leaflet";
import { ODISHA_NO_FLY_ZONES } from "../lib/constants";

/** 
 * MapLayers: Only renders layers when the Map instance is absolutely stable.
 */
function MapLayers({ from, to, setFrom, setFromText, setTo, setToText, orsRoute, directRoute, activeRouteType, dronePos, liveGPSCoords, clickMode, icons }) {
  const map = useMap();
  const [isReady, setIsReady] = useState(false);

  // Buffer rendering by one tick to ensure DOM is fully attached
  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 100);
    return () => clearTimeout(timer);
  }, []);

  // Sync view
  useEffect(() => {
    if (from && isReady && map && !isNaN(from[0])) {
      map.setView(from, map.getZoom());
    }
  }, [from, isReady, map]);

  // Periodic invalidateSize to fix layout shifts
  useEffect(() => {
    if (!isReady || !map) return;
    const interval = setInterval(() => map.invalidateSize(), 2000);
    return () => clearInterval(interval);
  }, [isReady, map]);

  if (!isReady) return null;

  return (
    <>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://carto.com/">CARTO</a>'
      />

      {/* RENDER NO FLY ZONES */}
      {ODISHA_NO_FLY_ZONES.map((zone, idx) => (
        <Circle
          key={idx}
          center={[zone[0], zone[1]]}
          radius={zone[2]}
          pathOptions={{
            color: '#ef4444',
            fillColor: '#ef4444',
            fillOpacity: 0.15,
            weight: 2,
            dashArray: "5, 5"
          }}
        >
          <Tooltip direction="top" opacity={0.9} className="bg-zinc-900 text-white border-zinc-800 font-mono text-xs">
            ⚠️ RESTRICTED AIRSPACE: <br />{zone[3]}
          </Tooltip>
        </Circle>
      ))}

      <LocationPicker
        mode={clickMode}
        setFrom={setFrom}
        setFromText={setFromText}
        setTo={setTo}
        setToText={setToText}
      />

      {from && !isNaN(from[0]) && <Marker position={from} />}
      {to && !isNaN(to[0]) && <Marker position={to} />}

      {orsRoute?.length > 0 && (
        <Polyline
          positions={orsRoute}
          color={activeRouteType === 'ors' ? '#818cf8' : '#3f3f46'}
          weight={activeRouteType === 'ors' ? 4 : 2}
          opacity={activeRouteType === 'ors' ? 0.9 : 0.4}
        />
      )}

      {directRoute?.length > 0 && (
        <Polyline
          positions={directRoute}
          color={activeRouteType === 'direct' ? '#4ade80' : '#3f3f46'}
          weight={activeRouteType === 'direct' ? 4 : 2}
          opacity={activeRouteType === 'direct' ? 0.9 : 0.4}
          dashArray="10, 10"
        />
      )}

      {dronePos && !isNaN(dronePos[0]) && icons.drone && (
        <Marker position={dronePos} icon={icons.drone} />
      )}

      {liveGPSCoords && !isNaN(liveGPSCoords[0]) && icons.liveGPS && (
        <Marker position={liveGPSCoords} icon={icons.liveGPS} />
      )}

      {to && !isNaN(to[0]) && (
        <Circle
          center={to}
          radius={50}
          pathOptions={{ color: '#818cf8', fillColor: '#818cf8', fillOpacity: 0.1, weight: 1 }}
        />
      )}
    </>
  );
}

function LocationPicker({ mode, setFrom, setFromText, setTo, setToText }) {
  useMapEvents({
    click(e) {
      const coords = [e.latlng.lat, e.latlng.lng];
      const formatted = [coords[0].toFixed(6), coords[1].toFixed(6)].join(", ");
      if (mode === "from") {
        setFrom(coords);
        setFromText(formatted);
      } else {
        setTo(coords);
        setToText(formatted);
      }
    },
  });
  return null;
}

export default function MapClient(props) {
  const [clickMode, setClickMode] = useState("to");
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const icons = useMemo(() => {
    if (typeof window === "undefined") return {};
    return {
      drone: new L.Icon({
        iconUrl: "/drone.png",
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      }),
      liveGPS: new L.Icon({
        iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
        shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      })
    };
  }, []);

  if (!hasMounted) {
    return (
      <div className="w-full h-full bg-zinc-950 flex items-center justify-center">
        <div className="text-zinc-700 font-mono text-xs animate-pulse underline decoration-zinc-800">MAP_INITIALIZING...</div>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative overflow-hidden bg-zinc-950">
      {/* 
        Aligned perfectly beside the default Leaflet zoom controls (+ / -) 
        Leaflet controls are typically at top: 10px, left: 10px.
        We place this at left: 52px to sit directly next to them.
      */}
      <div className="absolute top-[11px] left-[52px] z-[1001] flex bg-zinc-950 border border-zinc-800 rounded shadow-md h-[30px] overflow-hidden">
        <button
          onClick={() => setClickMode("from")}
          className={`px-3 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${clickMode === 'from' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'}`}
        >
          Origin
        </button>
        <button
          onClick={() => setClickMode("to")}
          className={`px-3 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-all ${clickMode === 'to' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'}`}
        >
          Dest
        </button>
      </div>

      <MapContainer
        center={[20.26, 85.83]}
        zoom={14}
        zoomControl={true}
        scrollWheelZoom={false}
        className="h-full w-full z-0"
        style={{ background: '#09090b' }}
      >
        <MapLayers {...props} clickMode={clickMode} icons={icons} />
      </MapContainer>
    </div>
  );
}
