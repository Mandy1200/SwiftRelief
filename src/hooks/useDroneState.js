// useDroneState.js — The "Brain" of the Ground Control Station
import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { db } from "../lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { ODISHA_NO_FLY_ZONES } from "../lib/constants";

/**
 * Voice Alerts: This function makes the computer speak alerts out loud.
 * Helpful for pilots who need to keep their eyes on the drone.
 */
const speak = (text) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const msg = new SpeechSynthesisUtterance(text);
        msg.rate = 0.95;
        msg.pitch = 1.0;
        window.speechSynthesis.speak(msg);
    }
};

/**
 * Math Helper: Calculates the physical distance between two GPS pins.
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

/**
 * Routing Engine: Dynamic Obstacle Avoidance for NO_FLY_ZONES
 * Creates safe detour waypoints if the path intersects a restricted zone.
 */
const generateSafeRoute = (startCoord, endCoord) => {
    let route = [startCoord, endCoord];
    let maxIterations = 15; // Increased to ensure complex overlaps resolve
    let iteration = 0;

    while (iteration < maxIterations) {
        let isSafe = true;
        let newRoute = [route[0]];

        for (let i = 0; i < route.length - 1; i++) {
            const ptA = route[i];
            const ptB = route[i + 1];

            const distAB = calculateDistance(ptA[0], ptA[1], ptB[0], ptB[1]);
            // Sample densely to ensure we don't 'jump' over a zone
            const steps = Math.min(200, Math.max(2, Math.floor(distAB / 100)));

            let collision = null;

            for (let j = 1; j < steps; j++) {
                const fraction = j / steps;
                const lat = ptA[0] + (ptB[0] - ptA[0]) * fraction;
                const lon = ptA[1] + (ptB[1] - ptA[1]) * fraction;

                for (const zone of ODISHA_NO_FLY_ZONES) {
                    const safeRadius = zone[2] + 400; // 400m physical buffer from actual red zone
                    const distToCenter = calculateDistance(lat, lon, zone[0], zone[1]);

                    if (distToCenter < safeRadius) {
                        collision = { lat: zone[0], lon: zone[1], radius: safeRadius, breachPoint: [lat, lon] };
                        break;
                    }
                }
                if (collision) break;
            }

            if (collision) {
                isSafe = false;

                // We collided! We must push the waypoint significantly outward to clear the chord.
                const cLat = collision.lat;
                const cLon = collision.lon;

                // Vector from center to breach point
                let dLat = collision.breachPoint[0] - cLat;
                let dLon = collision.breachPoint[1] - cLon;

                // If it went straight through the dead center, force a sideways detour
                if (Math.abs(dLat) < 0.0001 && Math.abs(dLon) < 0.0001) {
                    dLat = 0.001; dLon = 0.001;
                }

                // Normalize the direction vector
                const mag = Math.sqrt(dLat * dLat + dLon * dLon);
                dLat /= mag;
                dLon /= mag;

                // 1 degree latitude is approx 111,000 meters. 
                // We push the point out by 1.5x the safe radius to create a wide "balloon" detour around the zone.
                const offsetMeters = collision.radius * 1.5;
                const offsetDegLat = offsetMeters / 111000;
                // Longitude conversion varies by latitude, approximate by cos(lat)
                const offsetDegLon = offsetMeters / (111000 * Math.cos(cLat * Math.PI / 180));

                const detourLat = cLat + dLat * offsetDegLat;
                const detourLon = cLon + dLon * offsetDegLon;

                newRoute.push([detourLat, detourLon]);
            }
            newRoute.push(ptB);
        }

        route = newRoute;
        if (isSafe) break;
        iteration++;
    }
    return route;
};

export function useDroneState(currentUser) {
    // 1. POSITION STATE: Where is the drone and where is it going?
    const [started, setStarted] = useState(false);
    const [from, setFrom] = useState(null);
    const [to, setTo] = useState(null);
    const [fromText, setFromText] = useState("");
    const [toText, setToText] = useState("");

    // 2. ROUTING STATE: Road path (ORS) vs Direct flight path
    const [orsRoute, setOrsRoute] = useState([]);
    const [directRoute, setDirectRoute] = useState([]);
    const [activeRouteType, setActiveRouteType] = useState('direct');
    const [routeDistances, setRouteDistances] = useState({ direct: 0, ors: 0 });

    // 3. INTERNAL ENGINE STATE: Controls the simulation and UI stability
    const [dronePos, setDronePos] = useState(null);
    const [intervalId, setIntervalId] = useState(null);
    const [mapKey, setMapKey] = useState(0);

    // 4. TELEMETRY & ALERTS: Weather, Terrain, and Live Serial Stream
    const [weather, setWeather] = useState(null);
    const [elevation, setElevation] = useState(null);
    const [telemetryStream, setTelemetryStream] = useState(null);

    // 5. HARDWARE LINK: Connecting via USB Serial Port
    const [serialPortPath, setSerialPortPath] = useState("/dev/cu.usbserial-0001");
    const [baudRate, setBaudRate] = useState(115200);
    const [isPortOpen, setIsPortOpen] = useState(false);
    const [sentData, setSentData] = useState("");
    const [receivedData, setReceivedData] = useState([]);
    const [sendInput, setSendInput] = useState("");
    const [liveGPSCoords, setLiveGPSCoords] = useState(null);

    // 6. PROCESSING STATES: Showing loaders during operations
    const [isRouting, setIsRouting] = useState(false);
    const [isPortConnecting, setIsPortConnecting] = useState(false);
    const [isPortClosing, setIsPortClosing] = useState(false);
    const [isSendingCmd, setIsSendingCmd] = useState(false);

    // 7. REFS: Used for simulation tracking without triggering re-renders
    const routeIndexRef = useRef(0);
    const currentRouteIndex = useRef(0);

    // 8. DERIVED STATE: The currently selected route points
    const activeRoute = activeRouteType === 'direct' ? directRoute : orsRoute;

    // 4. MEMORY: Remember our previous coordinates when we refresh the page
    useEffect(() => {
        if (typeof window !== "undefined") {
            const savedFrom = localStorage.getItem("drone_from");
            const savedTo = localStorage.getItem("drone_to");
            const savedPath = localStorage.getItem("serial_port_path");
            if (savedFrom) {
                const coords = savedFrom.split(",").map(Number);
                setFrom(coords);
                setFromText(savedFrom);
            }
            if (savedTo) {
                const coords = savedTo.split(",").map(Number);
                setTo(coords);
                setToText(savedTo);
            }
            if (savedPath) {
                setSerialPortPath(savedPath);
            }
        }
    }, []);

    useEffect(() => {
        if (from) localStorage.setItem("drone_from", from.join(","));
        if (to) localStorage.setItem("drone_to", to.join(","));
        localStorage.setItem("serial_port_path", serialPortPath);
    }, [from, to, serialPortPath]);

    useEffect(() => {
        if (liveGPSCoords) {
            const formattedCoords = `${liveGPSCoords[0].toFixed(6)}, ${liveGPSCoords[1].toFixed(6)}`;
            setFromText(formattedCoords);
            setFrom(liveGPSCoords);
        }
    }, [liveGPSCoords]);

    const logFlight = async (status, currentUser) => {
        if (!from || !to) return;
        try {
            // Log to Firestore: users/{uid}/flights/{auto-id}
            // Each operator has isolated, cloud-synced flight history
            const uid = currentUser?.uid || "anonymous";
            await addDoc(collection(db, "users", uid, "flights"), {
                start_lat: from[0],
                start_lon: from[1],
                end_lat: to[0],
                end_lon: to[1],
                distance_m: routeDistances[activeRouteType] || 0,
                route_type: activeRouteType,
                status: status,
                operator_uid: uid,
                timestamp: serverTimestamp(),
            });
        } catch (e) { console.error("Flight log failed", e); }
    };

    const fetchWeatherAndElevation = async (dRoute) => {
        try {
            const wRes = await fetch(`/api/weather?lat=${from[0]}&lon=${from[1]}`);
            if (wRes.ok) {
                const wData = await wRes.json();
                setWeather(wData);
                if (!wData.isSafe) {
                    speak("Warning. Poor weather conditions detected.");
                    toast.error("Weather System: " + wData.warnings.join(", "));
                }
            }

            const eRes = await fetch(`/api/elevation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ route: dRoute })
            });

            if (eRes.ok) {
                const eData = await eRes.json();
                setElevation(eData);
                if (eData.warning) {
                    speak("Terrain warning. Route crosses high elevation.");
                    toast.warning("Elevation System: " + eData.warning);
                }
            }
        } catch (e) {
            console.error("Aux APIs failed", e);
        }
    };

    const handleGetRoute = async (overrideFrom = null, overrideTo = null) => {
        const startCoord = overrideFrom || from;
        const endCoord = overrideTo || to;

        if (!startCoord || !endCoord) {
            toast.error("Please select both From and To coordinates first.");
            return;
        }

        setIsRouting(true);
        speak("Computing dual flight routes and checking environmental conditions.");
        const toastId = toast.loading("Calculating dual routes...");

        // Dynamic Obstacle Avoidance: Route around NO_FLY_ZONES
        const forwardRoute = generateSafeRoute(startCoord, endCoord);
        const returnRoute = generateSafeRoute(endCoord, startCoord);

        // Final route is Forward + Return trip (skipping the duplicate middle point)
        const dRoute = [...forwardRoute, ...returnRoute.slice(1)];
        setDirectRoute(dRoute);

        // Calculate total direct detour distance for the full trip
        let totalDirectDist = 0;
        for (let i = 0; i < dRoute.length - 1; i++) {
            totalDirectDist += calculateDistance(dRoute[i][0], dRoute[i][1], dRoute[i + 1][0], dRoute[i + 1][1]);
        }

        // Run weather and elevation in background
        fetchWeatherAndElevation(dRoute);

        try {
            const startParam = `${startCoord[1]},${startCoord[0]}`;
            const endParam = `${endCoord[1]},${endCoord[0]}`;
            const res = await fetch(`/api/route?start=${startParam}&end=${endParam}`);
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || "Failed");

            const forwardPoints = data.forward.features[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
            const returnPoints = data.back.features[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
            const fullOrsRoute = [...forwardPoints, ...returnPoints];

            const orsDistForward = data.forward.features[0].properties.summary.distance;
            const orsDistBack = data.back.features[0].properties.summary.distance;
            const totalOrsDist = orsDistForward + orsDistBack;

            setOrsRoute(fullOrsRoute);
            setRouteDistances({ direct: totalDirectDist, ors: totalOrsDist });

            const ratio = totalDirectDist / totalOrsDist;
            if (ratio > 0.8) {
                setActiveRouteType('direct');
                toast.success("Routes loaded! Direct Aerial flight recommended.", { id: toastId });
                speak("Route planner active. Aerial direct line is recommended.");
            } else {
                setActiveRouteType('ors');
                toast.success("Routes loaded! Showing ground-road detours for reference.", { id: toastId });
                speak("Route planner active. Check ground detours.");
            }

            setDronePos(startCoord);
            routeIndexRef.current = 0;
            currentRouteIndex.current = 0;

        } catch (err) {
            toast.warning(`Road API failed: ${err.message}. Showing Direct Route only.`, { id: toastId });
            speak("Route planning degraded. Using direct line only.");
            setOrsRoute([]);
            setActiveRouteType('direct');
            setRouteDistances({ direct: totalDirectDist, ors: 0 });
            setDronePos(startCoord);
        } finally {
            setIsRouting(false);
        }
    };

    const toggleRouteType = (type) => {
        setActiveRouteType(type);
        setDronePos(type === 'direct' ? directRoute[0] : orsRoute[0]);
        currentRouteIndex.current = 0;
        if (intervalId) {
            clearInterval(intervalId);
            setIntervalId(null);
        }
    };

    const handleSimulate = () => {
        if (!activeRoute.length) {
            toast.error("No route set!");
            return;
        }

        speak("Taking off. Simulation started.");

        const totalDuration = 10000;
        const numSteps = 100;
        const stepDuration = totalDuration / numSteps;

        currentRouteIndex.current = 0;
        let currentStep = 0;
        let startPoint = activeRoute[0];
        let endPoint = activeRoute[1];

        const id = setInterval(() => {
            if (!startPoint || !endPoint) {
                clearInterval(id);
                setIntervalId(null);
                return;
            }

            if (currentRouteIndex.current < activeRoute.length - 1 || currentStep <= numSteps) {
                const progress = currentStep / numSteps;
                const interpolatedLat = startPoint[0] + (endPoint[0] - startPoint[0]) * progress;
                const interpolatedLon = startPoint[1] + (endPoint[1] - startPoint[1]) * progress;
                const currentDronePos = [interpolatedLat, interpolatedLon];
                setDronePos(currentDronePos);

                // GEOFENCING: Safety Check - Are we inside a Restricted Zone?
                let isBreached = false;
                for (const zone of ODISHA_NO_FLY_ZONES) {
                    const distToZone = calculateDistance(currentDronePos[0], currentDronePos[1], zone[0], zone[1]);
                    if (distToZone <= zone[2]) { // zone[2] is the radius in meters
                        isBreached = true;
                        clearInterval(id);
                        setIntervalId(null);
                        speak(`EMERGENCY STOP. Drone has entered restricted airspace: ${zone[3]}.`);
                        toast.error(`❌ EMERGENCY AIRSPACE BREACH ❌\nEntered: ${zone[3]}`);
                        logFlight("Geofence Breach", currentUser);
                        // Send physical hardware stop if connected
                        if (isPortOpen) {
                            fetch("/api/serial", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ data: "STOP" }),
                            }).catch(() => { });
                        }
                        break;
                    }
                }

                // If breached, stop ALL further logic for this tick.
                if (isBreached) return;

                if (to && currentDronePos) {
                    const distanceToTarget = calculateDistance(currentDronePos[0], currentDronePos[1], to[0], to[1]);

                    if (distanceToTarget <= 50 && currentRouteIndex.current < activeRoute.length / 2) {
                        handleDropAsync();
                        clearInterval(id);
                        setIntervalId(null);
                        setDronePos(to);
                        speak("Target reached. Releasing payload automatically.");
                        toast.success("🛸 Drone reached destination radius. Item dropped!");
                        logFlight("Delivered", currentUser);

                        setTimeout(() => {
                            toast("Returning to base...", { icon: '🔄' });
                            speak("Payload released. Returning to base.");

                            const returnId = setInterval(() => {
                                if (currentRouteIndex.current < activeRoute.length - 1) {
                                    const progressReturn = currentStep / numSteps;
                                    const intLat = startPoint[0] + (endPoint[0] - startPoint[0]) * progressReturn;
                                    const intLon = startPoint[1] + (endPoint[1] - startPoint[1]) * progressReturn;
                                    setDronePos([intLat, intLon]);
                                    currentStep++;
                                    if (currentStep > numSteps) {
                                        currentRouteIndex.current++;
                                        if (currentRouteIndex.current < activeRoute.length - 1) {
                                            startPoint = activeRoute[currentRouteIndex.current];
                                            endPoint = activeRoute[currentRouteIndex.current + 1];
                                            currentStep = 0;
                                        } else {
                                            clearInterval(returnId);
                                            speak("Mission accomplished. Drone landed safely.");
                                            toast.success("🚁 Drone returned to base.");
                                            setDronePos(from);
                                        }
                                    }
                                } else {
                                    clearInterval(returnId);
                                    setDronePos(from);
                                }
                            }, stepDuration);
                            setIntervalId(returnId);
                        }, 2500);
                        return;
                    }
                }

                currentStep++;
                if (currentStep > numSteps) {
                    currentRouteIndex.current++;
                    if (currentRouteIndex.current < activeRoute.length - 1) {
                        startPoint = activeRoute[currentRouteIndex.current];
                        endPoint = activeRoute[currentRouteIndex.current + 1];
                        currentStep = 0;
                    } else {
                        clearInterval(id);
                        setIntervalId(null);
                    }
                }
            } else {
                clearInterval(id);
                setIntervalId(null);
            }
        }, stepDuration);
        setIntervalId(id);
    };

    const recoverSerialPortState = async () => {
        setIsPortOpen(false);
        if (telemetryStream) {
            telemetryStream.close();
            setTelemetryStream(null);
        }
        speak("Alert. Serial connection lost.");
        toast.error("Lost connection to serial port.");
        try { await fetch("/api/serial", { method: "DELETE" }); } catch (e) { }
    };

    const handleOpenPort = async () => {
        setIsPortConnecting(true);
        const toastId = toast.loading("Opening serial port...");
        try {
            const res = await fetch("/api/serial", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ path: serialPortPath, baudRate: parseInt(baudRate) }),
            });
            const data = await res.json();
            if (res.ok) {
                toast.success(data.message, { id: toastId });
                setIsPortOpen(true);
                speak("Hardware radio connected. Port open.");

                // Initialize SSE stream for smooth live telemetry
                const src = new EventSource('/api/telemetry');
                src.onmessage = (event) => {
                    const receivedString = event.data;
                    if (receivedString.startsWith("GPS_LIVE:")) {
                        const coords = receivedString.substring(9);
                        const [lat, lon] = coords.split(",").map(parseFloat);
                        if (!isNaN(lat) && !isNaN(lon)) {
                            setLiveGPSCoords([lat, lon]);
                            setDronePos([lat, lon]);
                            setFrom([lat, lon]);
                        }
                    }
                    setReceivedData((prev) => [...prev, receivedString].slice(-10));
                };
                src.onerror = () => {
                    src.close();
                    recoverSerialPortState();
                };
                setTelemetryStream(src);

            } else {
                toast.error(`Error: ${data.error}`, { id: toastId });
                speak("Hardware error. Port could not be opened.");
            }
        } catch (error) {
            toast.error("Failed to connect to serial port.", { id: toastId });
        } finally {
            setIsPortConnecting(false);
        }
    };

    const handleClosePort = async () => {
        setIsPortClosing(true);
        speak("Disconnecting hardware.");
        const toastId = toast.loading("Closing serial port...");
        try {
            const res = await fetch("/api/serial", { method: "DELETE" });
            const data = await res.json();
            if (res.ok) {
                toast.success(data.message, { id: toastId });
                if (telemetryStream) {
                    telemetryStream.close();
                    setTelemetryStream(null);
                }
                setIsPortOpen(false);
                setLiveGPSCoords(null);
            } else {
                toast.error(`Error: ${data.error}`, { id: toastId });
            }
        } catch (error) {
            toast.error("Failed to close.", { id: toastId });
        } finally {
            setIsPortClosing(false);
        }
    };

    const handleSendSerialData = async () => {
        if (!sendInput) return;
        setIsSendingCmd(true);
        try {
            const res = await fetch("/api/serial", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: sendInput }),
            });
            const data = await res.json();
            if (res.ok) {
                setSentData(sendInput);
                setSendInput("");
                toast.success(`Sent: ${sendInput}`);
            } else {
                if (res.status === 400 && data.error === 'No serial port is currently open.') {
                    recoverSerialPortState();
                }
            }
        } finally {
            setIsSendingCmd(false);
        }
    };

    const handleStop = () => {
        if (intervalId) {
            clearInterval(intervalId);
            setIntervalId(null);
        }
        speak("Simulation aborted by operator.");
        toast("Simulation stopped.");
        logFlight("Aborted", currentUser);
    };

    const handleConfirm = async () => {
        if (!isPortOpen) return toast.error("Serial port is not open!");
        if (!from || !to) return toast.error("Coordinates required!");

        const dataToSend = `COORD:FROM:${from[0]},${from[1]}:TO:${to[0]},${to[1]}`;
        setIsSendingCmd(true);
        speak("Uploading flight coordinates to firmware.");
        try {
            const res = await fetch("/api/serial", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: dataToSend }),
            });
            if (res.ok) {
                setSentData(dataToSend);
                toast.success("✅ Coordinates uploaded!");
            }
        } finally {
            setIsSendingCmd(false);
        }
    };

    const handleDropAsync = async () => {
        try {
            await fetch("/api/serial", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: "DROP" }),
            });
        } catch (error) { }
    };

    const handleDrop = async () => {
        if (!isPortOpen) return toast.error("Port not open!");
        setIsSendingCmd(true);
        speak("Force drop initiated.");
        try {
            const res = await fetch("/api/serial", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: "DROP" }),
            });
            if (res.ok) toast.success("📦 Force Drop sent!");
        } finally {
            setIsSendingCmd(false);
        }
    };

    const handleReset = () => {
        setFrom(null); setTo(null);
        setFromText(""); setToText("");
        setOrsRoute([]); setDirectRoute([]);
        setActiveRouteType('direct');
        setRouteDistances({ direct: 0, ors: 0 });
        setDronePos(null);
        setWeather(null); setElevation(null);
        if (intervalId) clearInterval(intervalId);
        setMapKey((prev) => prev + 1);
        localStorage.removeItem("drone_from");
        localStorage.removeItem("drone_to");
        toast.success("System reset.");
    };

    const handleFromInput = (e) => {
        setFromText(e.target.value);
        const v = e.target.value.split(",").map((n) => parseFloat(n.trim()));
        if (v.length === 2 && !isNaN(v[0]) && !isNaN(v[1])) {
            setFrom(v);
            setDronePos(v);
        }
    };

    const handleToInput = (e) => {
        setToText(e.target.value);
        const v = e.target.value.split(",").map((n) => parseFloat(n.trim()));
        if (v.length === 2 && !isNaN(v[0]) && !isNaN(v[1])) setTo(v);
    };

    return {
        started, setStarted,
        from, setFrom,
        to, setTo,
        fromText, setFromText, handleFromInput,
        toText, handleToInput,
        activeRoute, orsRoute, directRoute, activeRouteType, routeDistances, toggleRouteType,
        dronePos, mapKey, setMapKey,
        serialPortPath, setSerialPortPath,
        baudRate, setBaudRate,
        isPortOpen, isPortConnecting, isPortClosing,
        sendInput, setSendInput,
        handleOpenPort, handleClosePort, handleSendSerialData,
        receivedData, sentData, liveGPSCoords,
        isRouting, handleGetRoute,
        handleSimulate, handleStop, handleConfirm, handleDrop, handleReset,
        isSendingCmd, setToText,
        weather, elevation
    };
}
