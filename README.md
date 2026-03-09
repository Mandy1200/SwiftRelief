# 🚁 Swift Relief

Swift Relief is a drone-based emergency medicine delivery system acting as a Ground Control Station (GCS). It allows an operator to plan delivery routes using OpenRouteService, seamlessly control a drone payload via real-time serial communication, and simulate logistics visually on an interactive map.

## 🚀 Key Features

*   **Interactive React-Leaflet Map:** Pinpoint origin and destination drops with a single click.
*   **OpenRouteService Routing:** Auto-calculate and simulate roads or direct paths for the delivery drone.
*   **Live Drone Simulation:** Visual demonstration of the drone moving across the map returning smoothly to base automatically tracking distance to target.
*   **Serial Communication Bridge:** Stream direct `POST`, `PUT` hardware-level commands to a tethered microcontroller via local USB serial port (`serialport`).
*   **Live GPS Tracking:** Polls hardware port dynamically rendering live `GPS_LIVE:lat,lon` coordinates on the UI map.
*   **Automated Remote Payload Drops:** Triggers an automated payload release when the drone nears the delivery radius.

## 🗂️ Architecture

Swift Relief utilizes a modern bleeding-edge Next.js architecture bridging frontend mapping with an industrial Node.js serial module backbone.

1.  **Frontend:** `React 19`, `TailwindCSS v4`, `React-Leaflet`, `Framer Motion`. 
2.  **State Management:** Extracted cleanly using a `useDroneState` Custom Hook preventing monolithic UI freezes, with `localStorage` coordinates persistence.
3.  **Backend APIs (Next.js App Router):**
    *   `/api/route`: Secure OpenRouteService Proxy.
    *   `/api/serial`: Stateful global serial bridge with robust parser management preventing listeners leaks under high GPS load.

## 🛠️ Getting Started

### 1. Prerequisites
Ensure you have Node.js 18+ and `npm` installed.

### 2. Environment Setup
Create a `.env.local` file at the root of the project with your OpenRouteService API key:
```env
OPENROUTESERVICE_API_KEY=your_api_key_here
```

### 3. Installation
Install project dependencies:
```bash
npm install
```

### 4. Running the Development Server
```bash
npm run dev
# Open http://localhost:3000
```

## 🔌 Hardware Control

Connect your Arduino or embedded flight controller over USB. Identify the port (e.g., `/dev/cu.usbserial-0001` or `COM3`) and set the baud rate (default: `115200`). Opening the port enables real-time drops (`DROP` command) and hardware GPS polling!

## ⚙️ Built With

- [Next.js](https://nextjs.org/)
- [React Leaflet](https://react-leaflet.js.org/)
- [OpenRouteService](https://openrouteservice.org/)
- [SerialPort](https://serialport.io/)
- [Sonner](https://sonner.emilkowal.ski/) - For sleek toast notifications
- [Tailwind CSS v4](https://tailwindcss.com/)

---
*Created for rapid response medical logistics.*
