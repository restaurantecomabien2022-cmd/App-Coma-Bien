import React from "react";
import { TaskStatus, Priority } from "../types";
import { cn } from "../utils/cn";

export const Badge: React.FC<{ status: TaskStatus | Priority; className?: string }> = ({ status, className }) => {
  const colors: Record<string, string> = {
    PENDIENTE: "bg-slate-100 text-slate-600 border-slate-200",
    EN_PROCESO: "bg-blue-50 text-blue-600 border-blue-100",
    EN_REVISION: "bg-amber-50 text-amber-600 border-amber-100",
    APROBADA: "bg-emerald-50 text-emerald-600 border-emerald-100",
    DEVUELTA: "bg-rose-50 text-rose-600 border-rose-100",
    ALTA: "bg-rose-50 text-rose-700 border-rose-100",
    MEDIA: "bg-orange-50 text-orange-700 border-orange-100",
    BAJA: "bg-emerald-50 text-emerald-700 border-emerald-100",
  };

  return (
    <span className={cn(
      "px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-colors", 
      colors[status], 
      className
    )}>
      {status.replace("_", " ")}
    </span>
  );
};
