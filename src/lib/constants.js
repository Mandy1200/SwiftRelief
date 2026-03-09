// ------------------------------------------------------------------------
// NO-FLY ZONES & RESTRICTED AIRSPACE (ODISHA)
// ------------------------------------------------------------------------
// These zones represent real-world flight restrictions in Odisha.
// Operating drones within these circular boundaries is prohibited.
// 
// Format: 
// [ Latitude, Longitude, Radius (in meters), Name, Warning Type ]
// ------------------------------------------------------------------------
export const ODISHA_NO_FLY_ZONES = [
    // 1. DGCA Declared Permanent Red Zones & Heritage Sites
    [19.8048, 85.8179, 2000, "Shree Jagannath Temple, Puri", "RED_ZONE"],  // Anti-Drone Systems Active
    [20.2383, 85.8336, 1000, "Lingaraj Temple, Bhubaneswar", "RED_ZONE"],
    [19.8876, 86.0945, 1000, "Konark Sun Temple / UNESCO Site", "RED_ZONE"],

    // 2. Airports (Permanent No-Fly Zones)
    [20.2526, 85.8178, 5000, "Biju Patnaik International Airport (BPIA)", "AIRSPACE"],
    [21.9332, 84.0041, 5000, "Veer Surendra Sai Airport, Jharsuguda", "AIRSPACE"],

    // 3. Sensitive / VVIP Areas (Bhubaneswar Urban Core)
    [20.2796, 85.8153, 1500, "Raj Bhavan / Governor House", "VVIP_SECURITY"],
    [20.2965, 85.8329, 1500, "Odisha Legislative Assembly & Secretariat", "VVIP_SECURITY"],
    [20.2879, 85.8238, 1000, "Kalinga Stadium Complex", "VVIP_SECURITY"],

    // 4. Military & Strategic Assets
    [20.7554, 87.0506, 12000, "Dr. Abdul Kalam Island (Missile Testing)", "MILITARY"],
    [19.2981, 84.8837, 8000, "INS Chilka (Naval Base)", "MILITARY"],
    [20.3541, 85.8753, 5000, "CISF KRTC Mundali Base", "MILITARY"],

    // 5. Environmental Protected / Eco-Sensitive Zones
    [21.6558, 86.2974, 5000, "Similipal Tiger Reserve Core", "ECO_SENSITIVE"],
    [20.4000, 85.8147, 3000, "Nandankanan Zoological Park", "ECO_SENSITIVE"],
];
