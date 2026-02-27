"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DEMO_SEQUENCE, triggerGlobalDemo, type DemoStep } from "@/lib/demoMode";

export default function DemoPill() {
    const [running, setRunning] = useState(false);
    const [loading, setLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState<DemoStep | null>(null);
    const [stepIndex, setStepIndex] = useState(-1);
    const [showTooltip, setShowTooltip] = useState(false);
    const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

    const clearTimers = () => {
        timersRef.current.forEach(clearTimeout);
        timersRef.current = [];
    };

    const stopDemo = () => {
        clearTimers();
        setRunning(false);
        setCurrentStep(null);
        setStepIndex(-1);
        setShowTooltip(false);
    };

    const startDemo = async () => {
        if (loading || running) return;
        setLoading(true);

        const apiUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

        try {
            // Step 1 immediately — show first tooltip
            setRunning(true);
            setCurrentStep(DEMO_SEQUENCE[0]);
            setStepIndex(0);
            setShowTooltip(true);

            // Schedule each subsequent step
            DEMO_SEQUENCE.slice(1).forEach((step, idx) => {
                const t = setTimeout(() => {
                    setCurrentStep(step);
                    setStepIndex(idx + 1);
                    setShowTooltip(true);
                }, step.delay);
                timersRef.current.push(t);
            });

            // Trigger the actual crash event at step 3 (~7s)
            const triggerTimer = setTimeout(async () => {
                try {
                    await triggerGlobalDemo(apiUrl);
                    toast.custom(
                        () => (
                            <div style={{
                                background: "#0b1118",
                                borderLeft: "3px solid #ff2d2d",
                                color: "#ff2d2d",
                                padding: "10px 16px",
                                fontFamily: "monospace",
                                fontSize: "11px",
                                letterSpacing: "1px",
                            }}>
                                🚨 DEMO CRASH TRANSMITTED — Check dashboards
                            </div>
                        ),
                        { duration: 5000, position: "bottom-center" }
                    );
                } catch {
                    toast.error("Demo failed — is the server running on :4000?", { position: "bottom-center" });
                }
            }, 7000);
            timersRef.current.push(triggerTimer);

            // Auto-stop after full sequence
            const totalDuration = DEMO_SEQUENCE[DEMO_SEQUENCE.length - 1].delay + 5000;
            const endTimer = setTimeout(() => {
                stopDemo();
                toast.custom(
                    () => (
                        <div style={{
                            background: "#0b1118",
                            borderLeft: "3px solid #00ff88",
                            color: "#00ff88",
                            padding: "10px 16px",
                            fontFamily: "monospace",
                            fontSize: "11px",
                            letterSpacing: "1px",
                        }}>
                            ✓ DEMO COMPLETE — All systems responded correctly
                        </div>
                    ),
                    { duration: 5000, position: "bottom-center" }
                );
            }, totalDuration);
            timersRef.current.push(endTimer);
        } catch (err) {
            console.error(err);
            stopDemo();
            toast.error("Demo failed — server unreachable.", { position: "bottom-center" });
        } finally {
            setLoading(false);
        }
    };

    // cleanup on unmount
    useEffect(() => () => clearTimers(), []);

    return (
        <>
            {/* Floating tooltip above the pill */}
            {showTooltip && currentStep && (
                <div style={{
                    position: "fixed",
                    bottom: "148px",
                    right: "20px",
                    zIndex: 9998,
                    width: "260px",
                    backgroundColor: "rgba(6,10,15,0.95)",
                    border: "1px solid rgba(0,229,255,0.4)",
                    padding: "12px 14px",
                    backdropFilter: "blur(12px)",
                    animation: "demoFadeIn 0.3s ease",
                }}>
                    {/* Progress bar */}
                    <div style={{ height: "2px", backgroundColor: "rgba(0,229,255,0.15)", marginBottom: "10px", overflow: "hidden" }}>
                        <div style={{
                            height: "100%",
                            width: `${((stepIndex + 1) / DEMO_SEQUENCE.length) * 100}%`,
                            backgroundColor: "var(--cyan, #00e5ff)",
                            transition: "width 0.5s ease",
                        }} />
                    </div>
                    <div style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--cyan, #00e5ff)", marginBottom: "6px" }}>
                        DEMO SEQUENCE {stepIndex + 1}/{DEMO_SEQUENCE.length}
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--text, #e5e7eb)", lineHeight: 1.65, fontFamily: "var(--font-mono, monospace)" }}>
                        {currentStep.description}
                    </div>
                    <button
                        onClick={stopDemo}
                        style={{
                            marginTop: "10px",
                            width: "100%",
                            padding: "5px",
                            backgroundColor: "rgba(255,45,45,0.1)",
                            border: "1px solid rgba(255,45,45,0.3)",
                            color: "#ff2d2d",
                            fontSize: "9px",
                            letterSpacing: "2px",
                            cursor: "pointer",
                            fontFamily: "var(--font-mono, monospace)",
                        }}
                    >
                        ■ STOP DEMO
                    </button>
                    <style>{`
                        @keyframes demoFadeIn {
                            from { opacity: 0; transform: translateY(8px); }
                            to   { opacity: 1; transform: translateY(0); }
                        }
                    `}</style>
                </div>
            )}

            {/* The pill button */}
            <button
                onClick={running ? stopDemo : startDemo}
                disabled={loading}
                style={{
                    position: "fixed",
                    bottom: "90px",
                    right: "20px",
                    zIndex: 9999,
                    padding: "8px 18px",
                    backgroundColor: running
                        ? "rgba(255,45,45,0.15)"
                        : loading
                            ? "rgba(0,229,255,0.1)"
                            : "rgba(6,10,15,0.9)",
                    backdropFilter: "blur(10px)",
                    border: `1px solid ${running ? "rgba(255,45,45,0.6)" : "rgba(0,229,255,0.5)"}`,
                    color: running ? "#ff2d2d" : "#00e5ff",
                    borderRadius: "9999px",
                    fontSize: "10px",
                    fontWeight: 700,
                    letterSpacing: "2px",
                    cursor: loading ? "default" : "pointer",
                    fontFamily: "var(--font-mono, monospace)",
                    boxShadow: running
                        ? "0 4px 16px rgba(255,45,45,0.25)"
                        : "0 4px 16px rgba(0,229,255,0.15)",
                    transition: "all 0.25s ease",
                    opacity: loading ? 0.6 : 1,
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                }}
            >
                {loading ? (
                    "⏳ LOADING..."
                ) : running ? (
                    <>
                        <span style={{ width: "7px", height: "7px", borderRadius: "50%", backgroundColor: "#ff2d2d", display: "inline-block", animation: "demoPulse 1s infinite" }} />
                        DEMO LIVE
                    </>
                ) : (
                    <>
                        <span>▶</span>
                        DEMO MODE
                    </>
                )}
            </button>
            <style>{`
                @keyframes demoPulse {
                    0%,100% { opacity: 1; transform: scale(1); }
                    50%      { opacity: 0.4; transform: scale(0.8); }
                }
            `}</style>
        </>
    );
}
