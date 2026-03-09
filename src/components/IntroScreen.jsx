// IntroScreen.jsx — Cinematic Launch Experience
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";

/**
 * IntroScreen: The "Front Door" of the application.
 * It features a cinematic launch sequence where air streams fuel the drone.
 * 
 * DESIGN: When 'Launch' is clicked, it feels high-velocity and impactful.
 */
export default function IntroScreen({ started, setStarted }) {
    const [isLaunching, setIsLaunching] = useState(false);

    // Reset the "Launching" state when we return to this screen from the dashboard.
    // This allows the user to re-launch the experience multiple times.
    useEffect(() => {
        if (!started) {
            setIsLaunching(false);
        }
    }, [started]);

    const handleLaunch = () => {
        setIsLaunching(true);
        // Snappy handoff timed perfectly at 400ms
        setTimeout(() => {
            setStarted(true);
        }, 380);
    };

    return (
        <AnimatePresence>
            {!started && (
                <motion.div
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, scale: 1.05, filter: "brightness(2)" }}
                    transition={{ duration: 0.4 }}
                    className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden"
                    style={{ background: "#09090b" }}
                >
                    {/* AIR STREAMS: 50 lines that converge on the drone like fuel/air */}
                    <AnimatePresence>
                        {isLaunching && (
                            <div className="absolute inset-0 pointer-events-none">
                                {[...Array(50)].map((_, i) => (
                                    <motion.div
                                        key={i}
                                        initial={{
                                            opacity: 0,
                                            x: (Math.random() - 0.5) * 2500,
                                            y: (Math.random() - 0.5) * 2500,
                                            scaleX: 10,
                                            scaleY: 0.1,
                                            rotate: Math.atan2((Math.random() - 0.5) * 1500, (Math.random() - 0.5) * 1500) * (180 / Math.PI)
                                        }}
                                        animate={{
                                            opacity: [0, 1, 1, 0],
                                            x: 0,
                                            y: 0,
                                            scaleX: 0.1
                                        }}
                                        transition={{
                                            duration: 0.38,
                                            ease: "circOut"
                                        }}
                                        className="absolute top-1/2 left-1/2 w-64 h-[1px] bg-white/80"
                                    />
                                ))}
                                {/* SCREEN FLASH: A subtle white glow during the launch */}
                                <motion.div
                                    className="absolute inset-0 bg-white"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: [0, 0.6, 0] }}
                                    transition={{ duration: 0.4 }}
                                />
                            </div>
                        )}
                    </AnimatePresence>

                    <motion.div
                        className="text-center max-w-md px-6 relative z-10"
                        animate={isLaunching ? { scale: 0.95, opacity: 0.5 } : {}}
                        transition={{ duration: 0.1 }}
                    >
                        {/* THE DRONE: It bobs gently until launch, then jumps up */}
                        <motion.div
                            className="w-20 h-20 mx-auto mb-6 flex items-center justify-center"
                            animate={{
                                y: isLaunching ? [0, -20] : [-5, 5, -5],
                                scale: isLaunching ? 1.5 : 1
                            }}
                            transition={{
                                y: { duration: isLaunching ? 0.12 : 4, repeat: isLaunching ? 0 : Infinity, ease: "easeInOut" },
                                scale: { duration: 0.12 }
                            }}
                        >
                            <img src="/drone.png" alt="Swift Relief Drone" className="w-full h-full object-contain" />
                        </motion.div>

                        <h1 className="text-3xl font-bold text-white tracking-tight mb-2">
                            Swift Relief
                        </h1>
                        <p className="text-zinc-500 text-base mb-8 leading-relaxed italic">
                            Intelligent drones delivering emergency care in minutes
                        </p>

                        <button
                            onClick={handleLaunch}
                            disabled={isLaunching}
                            className={`
                                relative px-8 py-3 rounded-lg font-bold transition-all overflow-hidden
                                ${isLaunching ? 'bg-white text-black scale-105' : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_20px_rgba(79,70,229,0.3)]'}
                            `}
                        >
                            <span className={isLaunching ? 'opacity-0' : 'opacity-100'}>Launch Dashboard</span>
                            {isLaunching && (
                                <motion.div
                                    className="absolute inset-0 bg-white flex items-center justify-center"
                                    initial={{ x: "-100%" }}
                                    animate={{ x: "100%" }}
                                    transition={{ duration: 0.15 }}
                                />
                            )}
                        </button>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
