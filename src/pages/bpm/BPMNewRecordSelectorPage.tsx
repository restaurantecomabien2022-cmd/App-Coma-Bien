import React from "react";
import { Link } from "react-router-dom";
import { 
  Trash2, 
  Thermometer, 
  ClipboardCheck, 
  Search, 
  TrendingUp,
  ArrowLeft,
  ChevronRight
} from "lucide-react";
import { motion } from "motion/react";
import { BPMType } from "../../types";
import { cn } from "../../utils/cn";

export const BPMNewRecordSelectorPage: React.FC = () => {
  const bpmTypes: { type: BPMType; label: string; icon: any; color: string; description: string }[] = [
    { 
      type: "RESIDUOS", 
      label: "Residuos", 
      icon: Trash2, 
      color: "bg-emerald-50 text-emerald-600",
      description: "Gestión de desechos y separación"
    },
    { 
      type: "TEMP_NEVERAS", 
      label: "Temperaturas", 
      icon: Thermometer, 
      color: "bg-blue-50 text-blue-600",
      description: "Control de frío y congelación"
    },
    { 
      type: "CHECKLIST_LIMPIEZA", 
      label: "Limpieza", 
      icon: ClipboardCheck, 
      color: "bg-purple-50 text-purple-600",
      description: "Checklist diario de aseo"
    },
    { 
      type: "INSPECCION", 
      label: "Inspección", 
      icon: Search, 
      color: "bg-orange-50 text-orange-600",
      description: "Hallazgos y acciones correctivas"
    },
    { 
      type: "TEMP_COMIDA", 
      label: "Temp. Comida", 
      icon: TrendingUp, 
      color: "bg-rose-50 text-rose-600",
      description: "Registro de temperaturas de alimentos"
    },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto space-y-10 pb-24"
    >
      <header className="flex items-center gap-6 py-6">
        <Link to="/bpm">
          <button className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#141414] hover:shadow-md transition-all">
            <ArrowLeft size={20} />
          </button>
        </Link>
        <div>
          <h1 className="text-4xl font-black text-[#141414] tracking-tighter">Nuevo Registro BPM</h1>
          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Selecciona el tipo de planilla a diligenciar</p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bpmTypes.map((bpm) => (
          <Link key={bpm.type} to={`/bpm/new/${bpm.type}`}>
            <motion.div 
              whileHover={{ x: 10 }}
              className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 flex items-center justify-between group"
            >
              <div className="flex items-center gap-6">
                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110", bpm.color)}>
                  <bpm.icon size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#141414] tracking-tight">{bpm.label}</h3>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{bpm.description}</p>
                </div>
              </div>
              <ChevronRight size={20} className="text-gray-300 group-hover:text-[#F27D26] transition-colors" />
            </motion.div>
          </Link>
        ))}
      </div>
    </motion.div>
  );
};
