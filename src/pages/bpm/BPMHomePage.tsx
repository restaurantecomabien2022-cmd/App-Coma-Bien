import React, { useState, useEffect } from "react";
import { collection, query, where, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { BPMRecord, BPMType, BPMStatus } from "../../types";
import { 
  ShieldCheck, 
  Trash2, 
  Thermometer, 
  ClipboardCheck, 
  Search, 
  Plus,
  History,
  TrendingUp,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Clock
} from "lucide-react";
import { motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../utils/cn";
import { Badge } from "../../components/Badge";
import { useUserProfile } from "../../hooks/useAuth";

export const BPMHomePage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [recentRecords, setRecentRecords] = useState<BPMRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser || !profile) return;

    setLoading(true);

    // Default query: if employee, must filter by createdBy to match security rules
    let q = query(
      collection(db, "bpmRecords"),
      where("createdBy", "==", currentUser.uid),
      orderBy("createdAt", "desc"),
      limit(10)
    );

    // If admin, try to fetch all records
    if (profile.role === "ADMIN") {
      q = query(
        collection(db, "bpmRecords"),
        orderBy("createdAt", "desc"),
        limit(10)
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRecentRecords(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching recent BPM records:", error);
      
      // Fallback for Admins: if global fetch fails, try fetching only their own records
      if (profile.role === "ADMIN" && error.code === "permission-denied") {
        console.warn("Admin global fetch failed, falling back to personal records");
        const fallbackQ = query(
          collection(db, "bpmRecords"),
          where("createdBy", "==", currentUser.uid),
          orderBy("createdAt", "desc"),
          limit(10)
        );
        
        onSnapshot(fallbackQ, (snapshot) => {
          setRecentRecords(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
          setLoading(false);
        }, (err) => {
          console.error("BPM Fallback query also failed:", err);
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [profile, auth.currentUser?.uid]);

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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10 pb-24 max-w-[1400px] mx-auto"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8 py-6">
        <div>
          <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Módulo BPM</h1>
          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Buenas Prácticas de Manufactura y Calidad</p>
        </div>
        <div className="flex gap-4">
          <Link to="/bpm/history">
            <button className="flex items-center gap-2 px-6 py-3 bg-white border border-gray-100 rounded-2xl font-bold text-gray-600 hover:bg-gray-50 transition-all shadow-sm">
              <History size={18} />
              <span>Histórico</span>
            </button>
          </Link>
          <Link to="/bpm/new">
            <button className="flex items-center gap-2 px-6 py-3 bg-[#141414] text-white rounded-2xl font-bold hover:bg-black transition-all shadow-xl shadow-black/10">
              <Plus size={18} />
              <span>Nuevo Registro</span>
            </button>
          </Link>
        </div>
      </header>

      {/* BPM Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {bpmTypes.map((bpm) => (
          <Link key={bpm.type} to={`/bpm/new/${bpm.type}`}>
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm hover:shadow-2xl transition-all duration-500 h-full flex flex-col group"
            >
              <div className={cn("w-16 h-16 rounded-[24px] flex items-center justify-center mb-6 transition-transform group-hover:scale-110", bpm.color)}>
                <bpm.icon size={28} />
              </div>
              <h3 className="text-xl font-black text-[#141414] tracking-tight mb-2">{bpm.label}</h3>
              <p className="text-xs font-medium text-gray-400 leading-relaxed">{bpm.description}</p>
              <div className="mt-auto pt-6 flex items-center text-[10px] font-black uppercase tracking-widest text-[#F27D26] opacity-0 group-hover:opacity-100 transition-all translate-x-[-10px] group-hover:translate-x-0">
                Registrar ahora <ChevronRight size={14} className="ml-1" />
              </div>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="space-y-6">
        <div className="flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Clock size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Registros Recientes</h2>
          </div>
          <Link to="/bpm/history" className="text-[10px] font-black uppercase tracking-widest text-[#F27D26] hover:underline">Ver todo</Link>
        </div>

        <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-20 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26] mx-auto"></div>
            </div>
          ) : recentRecords.length === 0 ? (
            <div className="p-20 text-center">
              <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">No hay registros recientes</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {recentRecords.map((record) => (
                <Link 
                  key={record.id} 
                  to={`/bpm/record/${record.id}`}
                  className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center gap-6">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center",
                      record.status === 'OK' ? 'bg-emerald-50 text-emerald-500' : 
                      record.status === 'CON_HALLAZGOS' ? 'bg-orange-50 text-orange-500' : 'bg-rose-50 text-rose-500'
                    )}>
                      {record.status === 'OK' ? <CheckCircle2 size={24} /> : 
                       record.status === 'CON_HALLAZGOS' ? <AlertCircle size={24} /> : <AlertCircle size={24} />}
                    </div>
                    <div>
                      <h4 className="font-black text-[#141414] tracking-tight">{record.type.replace('_', ' ')}</h4>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        {record.createdAt ? format(record.createdAt.toDate(), "dd MMM, HH:mm", { locale: es }) : "Reciente"} • Por {record.creatorName || "Usuario"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <BPMStatusBadge status={record.status} />
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-[#F27D26] transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export const BPMStatusBadge: React.FC<{ status: BPMStatus }> = ({ status }) => {
  const styles = {
    OK: "bg-emerald-100 text-emerald-700",
    CON_HALLAZGOS: "bg-orange-100 text-orange-700",
    CRITICO: "bg-rose-100 text-rose-700"
  };

  return (
    <span className={cn("text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full", styles[status])}>
      {status.replace('_', ' ')}
    </span>
  );
};
