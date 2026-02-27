import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
    title: "DispatchAI — Emergency Response",
    description: "India 112 Emergency Response — DispatchAI user app",
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    themeColor: "#CC0000",
};

export default function UserLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            {/* Inject Google Fonts for user pages */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Tiro+Devanagari+Hindi&family=Poppins:wght@400;500;600;700&display=swap');

        .user-app {
          font-family: 'Poppins', sans-serif !important;
          background-color: #f8f9fa !important;
          color: #1a1a1a !important;
          min-height: 100dvh;
          padding-bottom: 80px;
        }

        .user-app main {
          min-height: calc(100dvh - 80px);
        }

        /* Override root dark styles for user routes */
        .user-app * {
          box-sizing: border-box;
        }

        @keyframes sosPulse {
          0% { transform: scale(1); opacity: 0.4; }
          70% { transform: scale(1.4); opacity: 0; }
          100% { transform: scale(1.4); opacity: 0; }
        }

        @keyframes stepPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.1); }
        }

        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>

            <div className="user-app">
                <main>{children}</main>

                {/* Bottom Navigation Bar */}
                <nav
                    style={{
                        position: "fixed",
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: "72px",
                        backgroundColor: "#ffffff",
                        borderTop: "1px solid #e5e7eb",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-around",
                        zIndex: 100,
                        boxShadow: "0 -4px 20px rgba(0,0,0,0.08)",
                    }}
                >
                    {/* Home */}
                    <Link href="/dashboard" style={{ textDecoration: "none" }}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                                color: "#6b7280",
                                minHeight: "56px",
                                justifyContent: "center",
                                padding: "0 8px",
                            }}
                        >
                            <span style={{ fontSize: "22px" }}>🏠</span>
                            <span style={{ fontSize: "10px", fontWeight: 500 }}>Home</span>
                        </div>
                    </Link>

                    {/* Status */}
                    <Link href="/status" style={{ textDecoration: "none" }}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                                color: "#6b7280",
                                minHeight: "56px",
                                justifyContent: "center",
                                padding: "0 8px",
                            }}
                        >
                            <span style={{ fontSize: "22px" }}>📍</span>
                            <span style={{ fontSize: "10px", fontWeight: 500 }}>Status</span>
                        </div>
                    </Link>

                    {/* SOS — prominent center button */}
                    <Link href="/sos" style={{ textDecoration: "none", marginTop: "-24px" }}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "4px",
                            }}
                        >
                            <div
                                style={{
                                    width: "64px",
                                    height: "64px",
                                    borderRadius: "50%",
                                    backgroundColor: "#CC0000",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    boxShadow: "0 4px 20px rgba(204,0,0,0.5)",
                                    border: "3px solid #fff",
                                }}
                            >
                                <span
                                    style={{
                                        color: "#fff",
                                        fontWeight: 700,
                                        fontSize: "16px",
                                        letterSpacing: "1px",
                                        fontFamily: "Poppins, sans-serif",
                                    }}
                                >
                                    SOS
                                </span>
                            </div>
                            <span
                                style={{
                                    fontSize: "10px",
                                    fontWeight: 600,
                                    color: "#CC0000",
                                }}
                            >
                                SOS
                            </span>
                        </div>
                    </Link>

                    {/* Profile */}
                    <Link href="/profile" style={{ textDecoration: "none" }}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                                color: "#6b7280",
                                minHeight: "56px",
                                justifyContent: "center",
                                padding: "0 8px",
                            }}
                        >
                            <span style={{ fontSize: "22px" }}>👤</span>
                            <span style={{ fontSize: "10px", fontWeight: 500 }}>Profile</span>
                        </div>
                    </Link>

                    {/* Call 112 */}
                    <a href="tel:112" style={{ textDecoration: "none" }}>
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "2px",
                                color: "#CC0000",
                                minHeight: "56px",
                                justifyContent: "center",
                                padding: "0 8px",
                            }}
                        >
                            <span style={{ fontSize: "22px" }}>📞</span>
                            <span
                                style={{
                                    fontSize: "10px",
                                    fontWeight: 600,
                                    color: "#CC0000",
                                }}
                            >
                                112
                            </span>
                        </div>
                    </a>
                </nav>

                <Toaster
                    position="top-center"
                    toastOptions={{
                        style: {
                            fontFamily: "Poppins, sans-serif",
                            fontSize: "14px",
                        },
                    }}
                />
            </div>
        </>
    );
}
