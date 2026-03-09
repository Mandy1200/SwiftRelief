# Swift Relief - Developer & Operator Guide 🚁

Welcome to the **Swift Relief** Ground Control Station! This guide is written so that anyone—whether you are a master software engineer, a disaster management official, or a drone operator—can understand exactly how the system thinks and works.

---

## 🛠️ What is this project?
Swift Relief is a smart software platform designed to manage automated drone flights for emergency medical and relief deliveries. It combines a high-tech tracking dashboard, real-time AI analytics, and a physical bridge to talk directly to drones via a USB cable.

---

## 🧠 The "AI" and Math inside the Drone's Brain
Swift Relief isn't just a map. It mathematically calculates the safest and most critical way to fly.

### 1. Dynamic Obstacle Avoidance (Geofencing)
The app has a built-in list of "Red Zones" (like the **Jagannath Temple** or **Biju Patnaik Airport**). Drones are mathematically forbidden from flying here.
*   **The Math:** Before takeoff, the system draws a straight line to the destination. It then uses the **Haversine Formula** (which measures distance on a sphere, since the Earth is round) to check points every 100 meters along that line.
*   **The Detour:** If any point touches a Red Zone's radius, the engine calculates a **Vector Projection**, pushing the flight path outwards and drawing a safe, curved "balloon" detour around the invisible boundary.

### 2. The AI Triage Engine
In a real disaster, you might have twenty villages needing help but only five drones.
*   **How it decides:** The system analyzes physical data (like Satellite imagery, Flood/Drought Severity, and Local Population Density). 
*   **The Action:** It generates a mathematical "Danger Score" (e.g., 95/100 for a flooded village needing anti-venom). It then creates a prioritized queue for the operator, letting them **Auto-Dispatch** a drone with a single click.

---

## 🏗️ The Building Blocks (The Technology)
Even though this is a web application, here are the main "flavors" we use:
- **Next.js & React (The Frame)**: The structure that holds the whole dashboard together.
- **Tailwind CSS (The Paint)**: The styling language that gives the dashboard its dark, sleek, glass-like "tactical" look.
- **Framer Motion (The Engine)**: Handles all high-speed smooth animations (like the cinematic intro screen).
- **Leaflet (The Map)**: The digital cartography system rendering the terrain and live GPS pings.
- **Firebase (The Memory)**: Our cloud database. It remembers operator accounts and syncs every flight log securely.
- **SerialPort (The Bridge)**: The invisible data link that lets your computer physically command the actual drone hardware.

---

## 📂 Where is the code?
Think of the codebase folders like a house:
- `src/app`: The "Rooms". This contains the main pages you see on your screen.
- `src/components`: The "Furniture". Things like the map, the AI triage panel, and buttons.
- `src/hooks`: The "Wiring". This is where the drone's logic, math, and telemetry rules live (Look at `useDroneState.js`).
- `src/lib`: The "Utilities". Small tools for things like connecting to the database or storing our No-Fly Zone coordinates (`constants.js`).

---

## 🚀 How to Run It (For Operators)
Starting the Ground Control Station is simple:
1. **Open your Terminal** (the black command window on Mac/Linux, or Command Prompt on Windows).
2. Type `npm install` and press Enter. (This downloads all the necessary engine components).
3. Type `npm run dev` and press Enter. (This starts up the local simulation).
4. Open your web browser and navigate to `http://localhost:3000`.

---

*Fly safe, and may your missions always be successful!*
