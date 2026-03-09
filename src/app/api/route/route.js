// =============================================================================
// 🗺️  ROUTE CALCULATION API  —  /api/route
// =============================================================================
// This endpoint acts as a secure server-side proxy to the OpenRouteService
// (ORS) API for fetching real-world road/aerial directions between two GPS
// coordinates. The API key is kept server-side so it is never exposed to
// the browser.
//
// ┌─────────────────────────────────────────────────────────────────────┐
// │             HARDWARE DEVELOPER INTEGRATION GUIDE                    │
// │─────────────────────────────────────────────────────────────────────│
// │  This endpoint returns the PLANNED route for the drone.             │
// │  The coordinates returned here are what the drone firmware          │
// │  should physically fly.                                             │
// │                                                                     │
// │  FLOW:                                                              │
// │  1. Frontend calls GET /api/route?start=lon,lat&end=lon,lat         │
// │  2. This API fetches road-based waypoints from ORS                  │
// │  3. The frontend renders the route on the map                       │
// │  4. On "Confirm", the frontend sends coordinates to the drone       │
// │     via the serial API (PUT /api/serial)                            │
// │                                                                     │
// │  NOTE: The current route format is:                                 │
// │    "COORD:FROM:lat,lon:TO:lat,lon"                                  │
// │  Your firmware should parse this and store the delivery target.     │
// │                                                                     │
// │  [FUTURE] If you want to send the FULL waypoint path (not just      │
// │  start+end) to the drone, you can extract the GeoJSON coordinates   │
// │  array from the ORS response and stream them to the drone here.     │
// │  See the PLACEHOLDER section in the GET handler below.             │
// └─────────────────────────────────────────────────────────────────────┘
//
// EXTERNAL API: OpenRouteService (ORS)
// DOCS:         https://openrouteservice.org/dev/#/api-docs
// AUTH:         Bearer token set in .env.local → OPENROUTESERVICE_API_KEY
//
// PROFILE OPTIONS (change 'driving-car' below to match your use case):
//   driving-car       — standard road routing (good baseline for drone paths)
//   foot-walking      — pedestrian paths
//   cycling-regular   — cycling paths
//   [HARDWARE DEV]    — for actual aerial drones, consider switching to
//                       straight-line / as-the-crow-flies routing using
//                       ORS's 'wheelchair' profile or simply computing the
//                       Haversine distance yourself and skipping ORS entirely.
// =============================================================================


///////////////////////////////////////////////////////////////////////////////
// GET /api/route?start=lon,lat&end=lon,lat
// Returns: { forward: GeoJSON, back: GeoJSON }
//   forward → route from Start to End (delivery path)
//   back    → route from End to Start (return path)
///////////////////////////////////////////////////////////////////////////////
export async function GET(req) {
  try {
    /////////////////////////////////////////////////////////////////////////////
    // Extract start and end coordinates from the request URL query parameters.
    // Format expected: lon,lat  (longitude FIRST — this is ORS convention)
    // Example: ?start=85.8314,20.2961&end=85.8412,20.3015
    /////////////////////////////////////////////////////////////////////////////
    const { searchParams } = new URL(req.url);
    const start = searchParams.get("start"); // e.g., "85.8314,20.2961"
    const end = searchParams.get("end");   // e.g., "85.8412,20.3015"

    if (!start || !end) {
      return new Response(
        JSON.stringify({ error: "Start and End coordinates required" }),
        { status: 400 }
      );
    }

    // -------------------------------------------------------------------------
    // [HARDWARE DEV PLACEHOLDER] — ALTERNATE ROUTING ENGINE
    // -------------------------------------------------------------------------
    // ORS is designed for road vehicles. Real drones fly as-the-crow-flies.
    // If you want to bypass ORS and generate a direct aerial waypoint path,
    // implement your own straight-line or obstacle-aware routing here.
    //
    // OPTION A: Simple straight-line (no ORS call needed):
    //   const [startLon, startLat] = start.split(",").map(Number);
    //   const [endLon,   endLat]   = end.split(",").map(Number);
    //   const directRoute = {
    //     features: [{
    //       geometry: {
    //         coordinates: [[startLon, startLat], [endLon, endLat]]
    //       }
    //     }]
    //   };
    //   return new Response(JSON.stringify({ forward: directRoute, back: { features: [{ geometry: { coordinates: [[endLon, endLat], [startLon, startLat]] } }] } }), { status: 200 });
    //
    // OPTION B: Custom no-fly-zone aware routing:
    //   const routePoints = await computeAerialRoute(start, end, NO_FLY_ZONES);
    //   // computeAerialRoute() — your pathfinding logic (A*, RRT, etc.)
    //   return new Response(JSON.stringify({ forward: routePoints, back: ... }), { status: 200 });
    //
    // OPTION C: Integration with a drone autopilot planner (e.g., QGroundControl API,
    //   ArduPilot Mission Planner, PX4 mission uploader):
    //   const mission = await uploadMissionToPX4(start, end);
    //   return new Response(JSON.stringify({ mission }), { status: 200 });
    // -------------------------------------------------------------------------

    ///////////////////////////////////////////////////////////////////////////
    // ✅ First API call: Fetch directions from Start → End (delivery leg)
    ///////////////////////////////////////////////////////////////////////////
    const forwardRes = await fetch(
      `https://api.openrouteservice.org/v2/directions/driving-car?start=${start}&end=${end}`,
      {
        // API key stored in .env.local  →  OPENROUTESERVICE_API_KEY=your_key
        // Never expose this key on the client side.
        headers: { Authorization: process.env.OPENROUTESERVICE_API_KEY },
      }
    );

    const forwardData = await forwardRes.json();

    ///////////////////////////////////////////////////////////////////////////
    // ✅ Second API call: Fetch directions from End → Start (return leg)
    ///////////////////////////////////////////////////////////////////////////
    const returnRes = await fetch(
      `https://api.openrouteservice.org/v2/directions/driving-car?start=${end}&end=${start}`,
      {
        headers: { Authorization: process.env.OPENROUTESERVICE_API_KEY },
      }
    );

    const returnData = await returnRes.json();

    // -------------------------------------------------------------------------
    // [HARDWARE DEV PLACEHOLDER] — WAYPOINT FORWARDING TO DRONE FIRMWARE
    // -------------------------------------------------------------------------
    // At this point, `forwardData` contains the full GeoJSON route with all
    // intermediate waypoints. If you want to pre-upload these waypoints to the
    // drone (e.g., via MAVLink mission items or a custom firmware command),
    // this is the place to do it — before responding to the frontend.
    //
    // The waypoints are here:
    //   const waypoints = forwardData.features[0].geometry.coordinates;
    //   // Each is [lon, lat]. Convert to [lat, lon] for most drone protocols.
    //
    // Example — stream waypoints to drone via the open serial port:
    //   if (global.serialState?.port?.isOpen) {
    //     for (const [lon, lat] of waypoints) {
    //       global.serialState.port.write(`WP:${lat.toFixed(6)},${lon.toFixed(6)}\n`);
    //       await new Promise(r => setTimeout(r, 50)); // small delay between commands
    //     }
    //     global.serialState.port.write('WP_END\n'); // signal end of waypoints
    //   }
    //
    // Example — integrate with MAVLink (requires mavlink package):
    //   import { encodeMissionItemMessage } from './mavlinkHelper';
    //   for (const [lon, lat] of waypoints) {
    //     const packet = encodeMissionItemMessage(lat, lon, altitude=20);
    //     global.serialState.port.write(packet);
    //   }
    // -------------------------------------------------------------------------

    ///////////////////////////////////////////////////////////////////////////
    // ✅ Combine both legs and respond to the frontend
    ///////////////////////////////////////////////////////////////////////////
    return new Response(
      JSON.stringify({
        forward: forwardData, // Trip 1: Start → End (delivery)
        back: returnData,     // Trip 2: End → Start (return)
      }),
      { status: 200 }
    );

  } catch (err) {
    console.error("[ROUTE] API error:", err);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
    });
  }
}
