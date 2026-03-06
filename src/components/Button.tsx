import React from "react";
import { cn } from "../utils/cn";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = "primary",
  size = "md",
  isLoading,
  disabled,
  ...props
}) => {
  const variants = {
    primary: "bg-[#F27D26] text-white hover:bg-[#E06A1B] shadow-sm shadow-[#F27D26]/20 active:scale-[0.98]",
    secondary: "bg-[#0F172A] text-white hover:bg-[#1E293B] shadow-sm shadow-[#0F172A]/10 active:scale-[0.98]",
    outline: "border border-gray-200 text-[#0F172A] hover:bg-gray-50 active:scale-[0.98]",
    danger: "bg-rose-500 text-white hover:bg-rose-600 shadow-sm shadow-rose-500/20 active:scale-[0.98]",
    ghost: "text-gray-500 hover:bg-gray-100 hover:text-[#0F172A] active:scale-[0.98]",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs h-8",
    md: "px-4 py-2 text-sm h-10",
    lg: "px-6 py-3 text-base h-12",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-xl font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-[#F27D26]/50 disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : null}
      {children}
    </button>
  );
};
