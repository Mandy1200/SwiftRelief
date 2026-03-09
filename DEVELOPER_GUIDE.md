# Swift Relief - Developer & Operator Guide 🚁

Welcome to the **Swift Relief** codebase! This guide is written for everyone, whether you are a software engineer or a curious hobbyist.

## 🛠️ What is this project?
Swift Relief is a "Ground Control Station" (GCS) designed to help drones deliver medicine efficiently. It combines a high-tech dashboard, live map tracking, and a direct link to physical drone hardware.

---

## 🏗️ The Building Blocks (Requirements)
Even though this is a web app, here are the main "flavors" we use:
- **Next.js (The Frame)**: The structure that holds the whole website together.
- **Tailwind CSS (The Paint)**: This makes the dashboard look dark, sleek, and "tactical."
- **Framer Motion (The Engine)**: This handles all the smooth animations (like the drone fueling up).
- **Leaflet (The Map)**: The digital map system that shows you where the drone is.
- **Firebase (The Memory)**: This is our database. It remembers your flight history and user account.
- **SerialPort (The Bridge)**: The technology that lets your computer talk to a real drone via a USB cable.

---

## 🚀 How to Run it (The "Non-Tech" Way)
1. **Open your Terminal** (the black window where you type code).
2. Type `npm install` and press Enter. (This downloads all the parts).
3. Type `npm run dev` and press Enter.
4. Open your browser and go to `localhost:3000`.

---

## 📂 Where is the code?
Think of the folders like a house:
- `src/app`: The "Rooms." This contains the main pages you see.
- `src/components`: The "Furniture." Things like buttons, the map, and the control panel.
- `src/hooks`: The "Wiring." This is where the logic happens (like calculating distance).
- `src/lib`: The "Utilities." Small tools for connecting to the database.

---

## 🎨 Design Secrets
- **Glassmorphism**: We use semi-transparent backgrounds (`bg-zinc-950/80`) to make it look like frosted glass.
- **Indigo Glow**: We use the color Indigo as our "Active" color to guide the user's focus.
- **Atomic Components**: Every button and input is a small "Atomic" piece of code so we can reuse them easily.

---

*Fly safe, and may your missions always be successful!*
