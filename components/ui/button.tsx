import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const base =
      "inline-flex items-center justify-center border text-xs font-mono uppercase tracking-[0.22em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-50";

    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      default:
        "border-cyan-500/80 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20",
      outline:
        "border-slate-700 bg-transparent text-slate-200 hover:border-cyan-400 hover:text-cyan-200",
      ghost:
        "border-transparent bg-transparent text-slate-400 hover:bg-slate-900/60 hover:text-slate-100",
    };

    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], "px-4 py-2", className)}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

