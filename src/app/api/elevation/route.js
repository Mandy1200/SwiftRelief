export async function POST(req) {
    try {
        const { route } = await req.json(); // Array of [lat, lon] tuples
        if (!route || route.length === 0) {
            return new Response(JSON.stringify({ error: "Route array required" }), { status: 400 });
        }

        // Sample the route down to 20 points max to not overload APIs
        const maxPoints = 20;
        const sampledRoute = [];
        const step = Math.max(1, Math.floor(route.length / maxPoints));
        for (let i = 0; i < route.length; i += step) {
            sampledRoute.push(route[i]);
        }
        // ensure last is included
        if (sampledRoute[sampledRoute.length - 1] !== route[route.length - 1]) {
            sampledRoute.push(route[route.length - 1]);
        }

        // Open-Meteo takes array params
        const lats = sampledRoute.map(r => r[0]).join(',');
        const lons = sampledRoute.map(r => r[1]).join(',');

        const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Elevation API failed");

        const data = await res.json();
        const elevations = data.elevation || [];

        // Find the highest point on the route
        const maxElevation = Math.max(...elevations);

        // Warn if elevation exceeds typical 50m drone cruise height from takeoff
        const startElevation = elevations[0] || 0;
        const peakRelativeAltitude = maxElevation - startElevation;
        const warning = peakRelativeAltitude > 30 ? "Route crosses high terrain relative to takeoff." : null;

        return new Response(JSON.stringify({
            elevations,
            maxElevation,
            startElevation,
            peakRelativeAltitude,
            warning
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    } catch (error) {
        console.error("Elevation Error:", error);
        return new Response(JSON.stringify({ error: "Failed to check elevation" }), { status: 500 });
    }
}
