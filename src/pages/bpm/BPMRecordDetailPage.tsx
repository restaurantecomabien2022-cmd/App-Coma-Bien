import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { doc, getDoc, deleteDoc, collection, addDoc, serverTimestamp, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { BPMRecord, BPMFinding, UserProfile } from "../../types";
import { 
  ArrowLeft, 
  Trash2, 
  Calendar, 
  User, 
  AlertCircle, 
  CheckCircle2,
  Plus,
  X,
  ShieldAlert,
  Save,
  Clock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../utils/cn";
import { BPMStatusBadge } from "./BPMHomePage";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { useUserProfile } from "../../hooks/useAuth";

export const BPMRecordDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [record, setRecord] = useState<BPMRecord | null>(null);
  const [findings, setFindings] = useState<BPMFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFindingModalOpen, setIsFindingModalOpen] = useState(false);

  useEffect(() => {
    if (!id) return;

    const fetchRecord = async () => {
      const docRef = doc(db, "bpmRecords", id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setRecord({ id: docSnap.id, ...docSnap.data() } as BPMRecord);
      }
      setLoading(false);
    };

    fetchRecord();

    const q = query(collection(db, "bpmFindings"), where("recordId", "==", id));
    const unsubFindings = onSnapshot(q, (snapshot) => {
      setFindings(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BPMFinding)));
    }, (error) => {
      console.error("Error fetching findings:", error);
    });

    return () => unsubFindings();
  }, [id]);

  const handleDelete = async () => {
    if (!id || !window.confirm("¿Estás seguro de eliminar este registro?")) return;
    try {
      await deleteDoc(doc(db, "bpmRecords", id));
      navigate("/bpm/history");
    } catch (err) {
      console.error("Error deleting record:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 font-bold uppercase tracking-widest">Registro no encontrado</p>
        <Link to="/bpm/history" className="text-[#F27D26] mt-4 inline-block font-bold">Volver al histórico</Link>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto space-y-10 pb-24"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8 py-6">
        <div className="flex items-center gap-6">
          <Link to="/bpm/history">
            <button className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#141414] hover:shadow-md transition-all">
              <ArrowLeft size={20} />
            </button>
          </Link>
          <div>
            <h1 className="text-4xl font-black text-[#141414] tracking-tighter">Detalle de {record.type.replace('_', ' ')}</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">ID: {record.id}</p>
          </div>
        </div>
        <div className="flex gap-4">
          {profile?.role === 'ADMIN' && (
            <>
              <button 
                onClick={() => setIsFindingModalOpen(true)}
                className="flex items-center gap-2 px-6 py-3 bg-orange-600 text-white rounded-2xl font-bold hover:bg-orange-700 transition-all shadow-xl shadow-orange-600/10"
              >
                <Plus size={18} />
                <span>Crear Hallazgo</span>
              </button>
              <button 
                onClick={handleDelete}
                className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all"
              >
                <Trash2 size={20} />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Main Data */}
        <div className="lg:col-span-2 space-y-10">
          <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center text-[#F27D26]">
                  <Calendar size={24} />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Fecha del Registro</p>
                  <p className="text-xl font-black text-[#141414] tracking-tight">{record.date}</p>
                </div>
              </div>
              <BPMStatusBadge status={record.status} />
            </div>

            <div className="pt-10 border-t border-gray-50">
              <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 mb-8">Datos del Formulario</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                {Object.entries(record.payload).map(([key, value]: [string, any]) => (
                  <div key={key} className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-300">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                    {typeof value === 'object' ? (
                      <div className="space-y-2 mt-2">
                        {Object.entries(value).map(([subKey, subValue]: [string, any]) => (
                          <div key={subKey} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">{subKey}</span>
                            <span className={cn(
                              "text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg",
                              subValue === 'Sin hallazgos' ? 'bg-emerald-100 text-emerald-700' : 
                              subValue === 'Hallazgo leve' ? 'bg-orange-100 text-orange-700' : 'bg-rose-100 text-rose-700'
                            )}>
                              {subValue}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : typeof value === 'boolean' ? (
                      <div className={cn(
                        "flex items-center gap-2 font-bold text-sm",
                        value ? "text-emerald-600" : "text-rose-600"
                      )}>
                        {value ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                        {value ? "Completado" : "Pendiente"}
                      </div>
                    ) : (
                      <p className="text-sm font-bold text-[#141414]">{typeof value === 'number' ? value.toFixed(1) : value}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Findings List */}
          <div className="space-y-6">
            <div className="flex items-center gap-3 px-4">
              <ShieldAlert size={18} className="text-gray-400" />
              <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Acciones Correctivas / Hallazgos</h2>
            </div>
            <div className="space-y-4">
              {findings.map(finding => (
                <div key={finding.id} className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <span className={cn(
                      "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                      finding.severity === 'GRAVE' ? 'bg-rose-100 text-rose-700' : 'bg-orange-100 text-orange-700'
                    )}>
                      {finding.severity}
                    </span>
                    <span className={cn(
                      "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                      finding.closed ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                    )}>
                      {finding.closed ? 'Cerrado' : 'Abierto'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-[#141414]">{finding.description}</p>
                    <div className="p-4 bg-gray-50 rounded-2xl border-l-4 border-[#F27D26]">
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Acción Tomada</p>
                      <p className="text-xs font-medium text-gray-600 italic">"{finding.action}"</p>
                    </div>
                  </div>
                </div>
              ))}
              {findings.length === 0 && (
                <div className="py-12 text-center bg-white rounded-[32px] border border-dashed border-gray-100">
                  <p className="text-xs font-bold text-gray-300 uppercase tracking-widest">No hay hallazgos registrados</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-8">
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Información de Registro</h3>
            
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
                  <User size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-300">Registrado por</p>
                  <p className="text-sm font-bold text-[#141414]">{record.creatorName || "N/A"}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
                  <Clock size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-300">Fecha de Creación</p>
                  <p className="text-sm font-bold text-[#141414]">
                    {record.createdAt ? format(record.createdAt.toDate(), "dd/MM/yyyy HH:mm") : "Reciente"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Finding Modal */}
      <AnimatePresence>
        {isFindingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-sm"
              onClick={() => setIsFindingModalOpen(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-xl rounded-[40px] shadow-2xl relative z-10 overflow-hidden"
            >
              <header className="p-8 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-black text-[#141414] tracking-tight">Crear Hallazgo</h2>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">Acción correctiva para este registro</p>
                </div>
                <button onClick={() => setIsFindingModalOpen(false)} className="w-12 h-12 rounded-2xl bg-gray-50 text-gray-400 hover:text-[#141414] flex items-center justify-center transition-colors">
                  <X size={24} />
                </button>
              </header>

              <FindingForm recordId={record.id} onClose={() => setIsFindingModalOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const FindingForm = ({ recordId, onClose }: { recordId: string, onClose: () => void }) => {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    severity: "LEVE" as "LEVE" | "GRAVE",
    description: "",
    action: ""
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await addDoc(collection(db, "bpmFindings"), {
        ...form,
        recordId,
        closed: false,
        restaurantId: "default",
        createdBy: auth.currentUser?.uid,
        createdAt: serverTimestamp()
      });
      onClose();
    } catch (err) {
      console.error("Error saving finding:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-8 space-y-8">
      <div className="space-y-3">
        <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-2">Severidad</label>
        <div className="flex gap-4">
          {["LEVE", "GRAVE"].map(sev => (
            <button
              key={sev}
              type="button"
              onClick={() => setForm({ ...form, severity: sev as any })}
              className={cn(
                "flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border",
                form.severity === sev 
                  ? sev === 'GRAVE' ? "bg-rose-500 text-white border-rose-500 shadow-lg shadow-rose-500/20" : "bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-500/20"
                  : "bg-gray-50 text-gray-400 border-gray-100 hover:border-gray-200"
              )}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      <Input 
        label="Descripción del Hallazgo"
        textarea
        required
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />

      <Input 
        label="Acción Correctiva Propuesta"
        textarea
        required
        value={form.action}
        onChange={(e) => setForm({ ...form, action: e.target.value })}
      />

      <div className="flex gap-4 pt-4">
        <Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
        <Button type="submit" className="flex-1" loading={loading} icon={Save}>Guardar Hallazgo</Button>
      </div>
    </form>
  );
};
