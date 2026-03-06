import React from "react";
import { cn } from "../utils/cn";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className, ...props }) => {
  return (
    <div className="w-full space-y-2">
      {label && <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{label}</label>}
      <input
        className={cn(
          "w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-medium transition-all outline-none focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 placeholder:text-slate-300",
          error && "border-rose-500 focus:ring-rose-500/5",
          className
        )}
        {...props}
      />
      {error && <p className="text-[10px] font-bold text-rose-500 ml-1 uppercase tracking-wider">{error}</p>}
    </div>
  );
};
