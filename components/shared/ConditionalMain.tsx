"use client";

import { usePathname } from "next/navigation";

const USER_ROUTES = ["/sos", "/profile", "/status", "/dashboard"];

function isUserRoute(p: string) {
    return USER_ROUTES.some((r) => p === r || p.startsWith(r + "/"));
}

export default function ConditionalMain({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const user = isUserRoute(pathname);
    return (
        <main
            className={
                user ? "flex-1" : "flex-1 px-4 pb-6 pt-20 sm:px-6 lg:px-10"
            }
        >
            {children}
        </main>
    );
}
