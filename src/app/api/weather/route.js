export async function GET(req) {
    const { searchParams } = new URL(req.url);
    const lat = searchParams.get('lat');
    const lon = searchParams.get('lon');

    if (!lat || !lon) {
        return new Response(JSON.stringify({ error: 'Lat and Lon required for weather' }), { status: 400 });
    }

    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation&wind_speed_unit=kmh`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Weather API failed");

        const data = await res.json();
        const current = data.current;

        // Evaluate flight safety
        let isSafe = true;
        let warnings = [];

        if (current.wind_speed_10m > 30) {
            isSafe = false;
            warnings.push("High sustained winds");
        }
        if (current.wind_gusts_10m > 40) {
            isSafe = false;
            warnings.push("Dangerous wind gusts");
        }
        if (current.precipitation > 2.0) {
            isSafe = false;
            warnings.push("Heavy rain detected");
        }

        return new Response(JSON.stringify({
            temperature: current.temperature_2m,
            windSpeed: current.wind_speed_10m,
            windGusts: current.wind_gusts_10m,
            precipitation: current.precipitation,
            isSafe,
            warnings
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    } catch (error) {
        console.error("Weather Error:", error);
        return new Response(JSON.stringify({ error: "Failed to fetch weather data" }), { status: 500 });
    }
}
