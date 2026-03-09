"use client";
import { useState } from "react";
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
} from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import { toast } from "sonner";

export default function LoginScreen() {
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleEmailAuth = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            if (isSignUp) {
                await createUserWithEmailAndPassword(auth, email, password);
                toast.success("Account created. Welcome aboard.");
            } else {
                await signInWithEmailAndPassword(auth, email, password);
                toast.success("Welcome back, Operator.");
            }
        } catch (err) {
            const msg =
                err.code === "auth/wrong-password" ? "Incorrect password." :
                    err.code === "auth/user-not-found" ? "No account with this email." :
                        err.code === "auth/email-already-in-use" ? "Email already registered." :
                            err.code === "auth/weak-password" ? "Password must be 6+ characters." :
                                err.message;
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsLoading(true);
        try {
            await signInWithPopup(auth, googleProvider);
            toast.success("Signed in with Google.");
        } catch (err) {
            if (err.code !== "auth/popup-closed-by-user") {
                toast.error("Google Sign-In failed.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "#09090b" }}>
            <div className="w-full max-w-sm flex flex-col gap-8">

                {/* Brand */}
                <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <img src="/drone.png" alt="Swift Relief Logo" className="w-full h-full object-contain" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">Swift Relief</h1>
                    <p className="text-zinc-500 text-sm mt-1 font-medium italic">Now relief will be fast and sweep</p>
                </div>

                {/* Card */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-8 flex flex-col gap-6">
                    <div>
                        <h2 className="text-lg font-semibold text-white">
                            {isSignUp ? "Create account" : "Sign in"}
                        </h2>
                        <p className="text-zinc-500 text-sm mt-0.5">
                            {isSignUp ? "Set up your operator credentials" : "Access your mission dashboard"}
                        </p>
                    </div>

                    <form onSubmit={handleEmailAuth} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-zinc-400 text-xs font-medium">Email</label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="operator@swiftrelief.com"
                                className="px-3 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <label className="text-zinc-400 text-xs font-medium">Password</label>
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="px-3 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="mt-1 py-2.5 rounded-lg font-medium text-sm text-white transition-all bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 disabled:cursor-not-allowed"
                        >
                            {isLoading ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
                        </button>
                    </form>

                    {/* Divider */}
                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-px bg-zinc-800" />
                        <span className="text-zinc-600 text-xs">or</span>
                        <div className="flex-1 h-px bg-zinc-800" />
                    </div>

                    {/* Google */}
                    <button
                        onClick={handleGoogleSignIn}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2.5 py-2.5 rounded-lg border border-zinc-800 text-zinc-300 text-sm font-medium hover:bg-zinc-800/50 hover:border-zinc-700 transition-all disabled:opacity-50"
                    >
                        <svg className="w-4 h-4" viewBox="0 0 48 48">
                            <path fill="#4285F4" d="M47.5 24.5c0-1.6-.1-3.2-.4-4.7H24v8.9h13.2c-.6 3-2.3 5.5-4.9 7.2v6h7.9c4.6-4.3 7.3-10.6 7.3-17.4z" />
                            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.9-6c-2.2 1.5-5 2.3-8 2.3-6.1 0-11.3-4.1-13.2-9.7H2.7v6.2C6.6 42.5 14.7 48 24 48z" />
                            <path fill="#FBBC05" d="M10.8 28.8c-.5-1.5-.8-3-.8-4.8s.3-3.3.8-4.8v-6.2H2.7C1 16.4 0 20 0 24s1 7.6 2.7 10.9l8.1-6.1z" />
                            <path fill="#EA4335" d="M24 9.5c3.4 0 6.5 1.2 8.9 3.5l6.6-6.6C35.9 2.4 30.5 0 24 0 14.7 0 6.6 5.5 2.7 13.1l8.1 6.2C12.7 13.6 17.9 9.5 24 9.5z" />
                        </svg>
                        Continue with Google
                    </button>
                </div>

                {/* Toggle */}
                <p className="text-center text-zinc-500 text-sm">
                    {isSignUp ? "Already have an account?" : "No account yet?"}{" "}
                    <button
                        onClick={() => setIsSignUp(!isSignUp)}
                        className="text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                        {isSignUp ? "Sign In" : "Create Account"}
                    </button>
                </p>
            </div>
        </div>
    );
}
