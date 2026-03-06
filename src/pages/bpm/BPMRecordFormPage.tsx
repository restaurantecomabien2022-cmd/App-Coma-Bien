import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  ArrowLeft, 
  Save, 
  AlertCircle, 
  CheckCircle2,
  Trash2,
  Thermometer,
  ClipboardCheck,
  Search,
  TrendingUp,
  Plus,
  Minus
} from "lucide-react";
import { motion } from "motion/react";
import { db, auth } from "../../firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { BPMType, BPMStatus, UserProfile } from "../../types";
import { cn } from "../../utils/cn";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { useUserProfile } from "../../hooks/useAuth";

export const BPMRecordFormPage: React.FC = () => {
  const { type } = useParams<{ type: string }>();
  const navigate = useNavigate();
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [payload, setPayload] = useState<any>({});

  const bpmType = type as BPMType;

  const calculateStatus = (type: BPMType, data: any): BPMStatus => {
    switch (type) {
      case "RESIDUOS":
        const resValues = [data.estadoFisico, data.bolsa, data.tapa, data.separacionResiduos];
        if (resValues.includes("Malo")) return "CRITICO";
        if (resValues.includes("Regular")) return "CON_HALLAZGOS";
        return "OK";
      case "TEMP_NEVERAS":
        if (data.refrigeration > 7 || data.freezing > -12) return "CON_HALLAZGOS";
        if (data.refrigeration > 10 || data.freezing > -5) return "CRITICO";
        return "OK";
      case "CHECKLIST_LIMPIEZA":
        const criticalFields = ["campana", "refrigeradores"];
        const missingCritical = criticalFields.some(f => !data[f]);
        if (missingCritical) return "CON_HALLAZGOS";
        return "OK";
      case "INSPECCION":
        const inspValues = Object.values(data.areas || {});
        if (inspValues.includes("Hallazgo grave")) return "CRITICO";
        if (inspValues.includes("Hallazgo leve")) return "CON_HALLAZGOS";
        return "OK";
      case "TEMP_COMIDA":
        const temps = [
          data.sopa, data.crema, data.principio1, data.principio2, data.principio3,
          data.carne1, data.carne2, data.carne3, data.carne4
        ].filter(v => v !== undefined && v !== null);
        
        if (temps.length === 0) return "OK";
        
        const hasCritical = temps.some(t => t < 55);
        const hasWarning = temps.some(t => t < 60);
        
        if (hasCritical) return "CRITICO";
        if (hasWarning) return "CON_HALLAZGOS";
        return "OK";
      default:
        return "OK";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !profile) return;

    setLoading(true);
    setError(null);

    try {
      const status = calculateStatus(bpmType, payload);
      
      const recordData = {
        type: bpmType,
        date,
        payload,
        status,
        createdBy: auth.currentUser.uid,
        creatorName: profile.displayName || "Empleado",
        createdAt: serverTimestamp(),
        restaurantId: "default", // For now
      };

      const docRef = await addDoc(collection(db, "bpmRecords"), recordData);

      // If critical or findings, create a notification for admins
      if (status !== 'OK') {
        await addDoc(collection(db, "notifications"), {
          userId: "ADMIN_GROUP", // Or specific admin IDs
          type: "BPM_ALERT",
          message: `Alerta BPM: Registro de ${bpmType} con estado ${status}`,
          read: false,
          createdAt: serverTimestamp(),
          recordId: docRef.id
        });
      }

      // Audit log
      await addDoc(collection(db, "auditLogs"), {
        userId: auth.currentUser.uid,
        action: "CREATE_BPM_RECORD",
        details: { type: bpmType, recordId: docRef.id, status },
        createdAt: serverTimestamp()
      });

      setSuccess(true);
      setTimeout(() => navigate("/bpm"), 2000);
    } catch (err: any) {
      console.error("Error saving BPM record:", err);
      setError("No se pudo guardar el registro. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-24 h-24 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center"
        >
          <CheckCircle2 size={48} />
        </motion.div>
        <h2 className="text-3xl font-black text-[#141414]">¡Registro Guardado!</h2>
        <p className="text-gray-500 font-medium">Redirigiendo al inicio...</p>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto space-y-10 pb-24"
    >
      <header className="flex items-center gap-6 py-6">
        <Link to="/bpm/new">
          <button className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#141414] hover:shadow-md transition-all">
            <ArrowLeft size={20} />
          </button>
        </Link>
        <div>
          <h1 className="text-4xl font-black text-[#141414] tracking-tighter">Registrar {bpmType.replace('_', ' ')}</h1>
          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Completa todos los campos requeridos</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Input 
              label="Fecha del Registro"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="pt-6 border-t border-gray-50">
            {bpmType === "RESIDUOS" && <ResiduosForm payload={payload} setPayload={setPayload} />}
            {bpmType === "TEMP_NEVERAS" && <TemperaturasForm payload={payload} setPayload={setPayload} />}
            {bpmType === "CHECKLIST_LIMPIEZA" && <LimpiezaForm payload={payload} setPayload={setPayload} />}
            {bpmType === "INSPECCION" && <InspeccionForm payload={payload} setPayload={setPayload} />}
            {bpmType === "TEMP_COMIDA" && <TempComidaForm payload={payload} setPayload={setPayload} />}
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl flex items-center gap-3 font-bold text-sm">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <div className="flex justify-end gap-4">
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => navigate("/bpm/new")}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button 
            type="submit" 
            loading={loading}
            icon={Save}
          >
            Guardar Registro
          </Button>
        </div>
      </form>
    </motion.div>
  );
};

// --- Sub-Forms ---

const ChipSelector = ({ label, options, value, onChange }: { label: string, options: string[], value: string, onChange: (val: string) => void }) => (
  <div className="space-y-3">
    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">{label}</label>
    <div className="flex flex-wrap gap-2">
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold transition-all border",
            value === opt 
              ? "bg-[#141414] text-white border-[#141414] shadow-lg shadow-black/10" 
              : "bg-gray-50 text-gray-400 border-gray-100 hover:bg-gray-100"
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  </div>
);

const ResiduosForm = ({ payload, setPayload }: any) => {
  const update = (field: string, val: string) => setPayload({ ...payload, [field]: val });
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
      <ChipSelector 
        label="Tipo de Residuo" 
        options={["VERDE", "NEGRO", "BLANCO"]} 
        value={payload.tipoResiduo} 
        onChange={(v) => update("tipoResiduo", v)} 
      />
      <ChipSelector 
        label="Estado Físico" 
        options={["Bueno", "Regular", "Malo"]} 
        value={payload.estadoFisico} 
        onChange={(v) => update("estadoFisico", v)} 
      />
      <ChipSelector 
        label="Bolsa" 
        options={["Bueno", "Regular", "Malo"]} 
        value={payload.bolsa} 
        onChange={(v) => update("bolsa", v)} 
      />
      <ChipSelector 
        label="Tapa" 
        options={["Bueno", "Regular", "Malo"]} 
        value={payload.tapa} 
        onChange={(v) => update("tapa", v)} 
      />
      <ChipSelector 
        label="Separación Residuos" 
        options={["Bueno", "Regular", "Malo"]} 
        value={payload.separacionResiduos} 
        onChange={(v) => update("separacionResiduos", v)} 
      />
    </div>
  );
};

const TemperaturasForm = ({ payload, setPayload }: any) => {
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <ChipSelector 
          label="Nevera" 
          options={["Nevera 1", "Nevera 2", "Nevera 3", "Congelador 1"]} 
          value={payload.nevera} 
          onChange={(v) => setPayload({ ...payload, nevera: v })} 
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Input 
          label="Refrigeración (°C)" 
          type="number" 
          step="0.1"
          placeholder="Ej: 4.5"
          value={payload.refrigeration}
          onChange={(e) => setPayload({ ...payload, refrigeration: parseFloat(e.target.value) })}
          required
        />
        <Input 
          label="Congelación (°C)" 
          type="number" 
          step="0.1"
          placeholder="Ej: -18.2"
          value={payload.freezing}
          onChange={(e) => setPayload({ ...payload, freezing: parseFloat(e.target.value) })}
          required
        />
      </div>
      <div className="p-4 bg-blue-50 rounded-2xl text-[10px] font-bold text-blue-600 uppercase tracking-widest">
        Rangos ideales: Refrigeración (-2 a 7°C) | Congelación (-30 a -12°C)
      </div>
    </div>
  );
};

const LimpiezaForm = ({ payload, setPayload }: any) => {
  const items = [
    { id: "mesasTrabajo", label: "Mesas de Trabajo" },
    { id: "utensilios", label: "Utensilios" },
    { id: "superficies", label: "Superficies" },
    { id: "campana", label: "Campana (Crítico)", critical: true },
    { id: "refrigeradores", label: "Refrigeradores (Crítico)", critical: true },
    { id: "suelos", label: "Suelos" },
    { id: "licuadoras", label: "Licuadoras" },
    { id: "banoMaria", label: "Baño María" },
  ];

  const toggle = (id: string) => setPayload({ ...payload, [id]: !payload[id] });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          onClick={() => toggle(item.id)}
          className={cn(
            "p-6 rounded-[24px] border flex items-center justify-between transition-all",
            payload[item.id] 
              ? "bg-emerald-50 border-emerald-100 text-emerald-700" 
              : "bg-white border-gray-100 text-gray-400 hover:border-gray-200"
          )}
        >
          <span className="font-bold text-sm">{item.label}</span>
          <div className={cn(
            "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
            payload[item.id] ? "bg-emerald-500 border-emerald-500 text-white" : "border-gray-200"
          )}>
            {payload[item.id] && <CheckCircle2 size={14} />}
          </div>
        </button>
      ))}
    </div>
  );
};

const InspeccionForm = ({ payload, setPayload }: any) => {
  const areas = ["lavaplatos", "almacenamiento", "canastillas", "estufas", "campana", "neveras", "salon"];
  const options = ["Sin hallazgos", "Hallazgo leve", "Hallazgo grave"];

  const updateArea = (area: string, val: string) => {
    const newAreas = { ...(payload.areas || {}), [area]: val };
    setPayload({ ...payload, areas: newAreas });
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 gap-8">
        {areas.map(area => (
          <div key={area} className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-gray-50 rounded-[32px]">
            <span className="font-black text-[#141414] uppercase tracking-widest text-xs">{area}</span>
            <div className="flex flex-wrap gap-2">
              {options.map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateArea(area, opt)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                    payload.areas?.[area] === opt 
                      ? opt === "Sin hallazgos" ? "bg-emerald-500 text-white border-emerald-500" :
                        opt === "Hallazgo leve" ? "bg-orange-500 text-white border-orange-500" :
                        "bg-rose-500 text-white border-rose-500"
                      : "bg-white text-gray-400 border-gray-100 hover:border-gray-200"
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-8">
        <Input 
          label="Descripción de Hallazgos"
          textarea
          placeholder="Describe los hallazgos encontrados..."
          value={payload.hallazgos}
          onChange={(e) => setPayload({ ...payload, hallazgos: e.target.value })}
        />
        <Input 
          label="Acción Correctiva"
          textarea
          placeholder="¿Qué acciones se tomaron?"
          value={payload.accion}
          onChange={(e) => setPayload({ ...payload, accion: e.target.value })}
        />
      </div>
    </div>
  );
};

const TempComidaForm = ({ payload, setPayload }: any) => {
  const items = [
    { id: "sopa", label: "Sopa" },
    { id: "crema", label: "Crema" },
    { id: "principio1", label: "Principio 1" },
    { id: "principio2", label: "Principio 2" },
    { id: "principio3", label: "Principio 3" },
    { id: "carne1", label: "Carne 1" },
    { id: "carne2", label: "Carne 2" },
    { id: "carne3", label: "Carne 3" },
    { id: "carne4", label: "Carne 4" },
  ];

  const update = (id: string, val: number) => {
    setPayload({ ...payload, [id]: val });
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {items.map(item => (
          <div key={item.id} className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">{item.label}</label>
            <div className="flex items-center gap-3">
              <input 
                type="number"
                step="0.1"
                className="w-full h-12 bg-gray-50 border-none rounded-xl px-4 font-bold text-[#141414] focus:ring-2 focus:ring-[#F27D26] transition-all"
                value={payload[item.id] || ""}
                onChange={(e) => update(item.id, parseFloat(e.target.value) || 0)}
              />
              <span className="text-xs font-bold text-gray-300">°C</span>
            </div>
          </div>
        ))}
      </div>
      <div className="p-4 bg-orange-50 rounded-2xl text-[10px] font-bold text-orange-600 uppercase tracking-widest">
        Estándar de seguridad: Alimentos calientes deben estar por encima de 60°C.
      </div>
    </div>
  );
};
