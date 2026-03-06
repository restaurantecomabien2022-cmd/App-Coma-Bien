import React, { useState, useEffect } from "react";
import { collection, query, where, orderBy, onSnapshot, limit } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { BPMRecord, BPMType, BPMStatus } from "../../types";
import { 
  ArrowLeft, 
  Search, 
  Filter, 
  Calendar as CalendarIcon,
  ChevronRight,
  Download,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Thermometer,
  ClipboardCheck,
  TrendingUp
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../utils/cn";
import { BPMStatusBadge } from "./BPMHomePage";
import { useUserProfile } from "../../hooks/useAuth";

export const BPMHistoryPage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [records, setRecords] = useState<BPMRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<BPMType | "ALL">("ALL");
  const [filterStatus, setFilterStatus] = useState<BPMStatus | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser || !profile) return;

    setLoading(true);

    // Default: filter by user for security rules
    let q = query(
      collection(db, "bpmRecords"),
      where("createdBy", "==", currentUser.uid),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    // Admin can try to see everything
    if (profile.role === "ADMIN") {
      q = query(collection(db, "bpmRecords"), orderBy("createdAt", "desc"), limit(50));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRecords(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching BPM history:", error);
      
      // Fallback for admins if global read fails
      if (profile.role === "ADMIN" && error.code === "permission-denied") {
        const fallbackQ = query(
          collection(db, "bpmRecords"),
          where("createdBy", "==", currentUser.uid),
          orderBy("createdAt", "desc"),
          limit(50)
        );
        onSnapshot(fallbackQ, (snap) => {
          setRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
          setLoading(false);
        }, () => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [profile, auth.currentUser?.uid]);

  const filteredRecords = records.filter(r => {
    const matchesType = filterType === "ALL" || r.type === filterType;
    const matchesStatus = filterStatus === "ALL" || r.status === filterStatus;
    const matchesSearch = r.creatorName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         r.type.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesStatus && matchesSearch;
  });

  const getIcon = (type: BPMType) => {
    switch (type) {
      case "RESIDUOS": return Trash2;
      case "TEMP_NEVERAS": return Thermometer;
      case "CHECKLIST_LIMPIEZA": return ClipboardCheck;
      case "INSPECCION": return Search;
      case "TEMP_COMIDA": return TrendingUp;
      default: return AlertCircle;
    }
  };

  const exportToCSV = () => {
    if (filteredRecords.length === 0) return;
    
    const headers = ["ID", "Tipo", "Fecha", "Estado", "Creado Por", "Fecha Creación"];
    const rows = filteredRecords.map(r => [
      r.id,
      r.type,
      r.date,
      r.status,
      r.creatorName || "N/A",
      r.createdAt ? format(r.createdAt.toDate(), "yyyy-MM-dd HH:mm") : "N/A"
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `bpm_history_${format(new Date(), "yyyy-MM-dd")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10 pb-24 max-w-[1400px] mx-auto"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8 py-6">
        <div className="flex items-center gap-6">
          <Link to="/bpm">
            <button className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center text-gray-400 hover:text-[#141414] hover:shadow-md transition-all">
              <ArrowLeft size={20} />
            </button>
          </Link>
          <div>
            <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Histórico BPM</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Consulta y filtra registros anteriores</p>
          </div>
        </div>
        <button 
          onClick={exportToCSV}
          className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/10"
        >
          <Download size={18} />
          <span>Exportar CSV</span>
        </button>
      </header>

      {/* Filters */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-2">Buscar</label>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
            <input 
              type="text"
              placeholder="Por tipo o empleado..."
              className="w-full h-12 bg-gray-50 border-none rounded-2xl pl-12 pr-4 font-bold text-sm focus:ring-2 focus:ring-[#F27D26] transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-2">Tipo de Planilla</label>
          <select 
            className="w-full h-12 bg-gray-50 border-none rounded-2xl px-4 font-bold text-sm focus:ring-2 focus:ring-[#F27D26] transition-all appearance-none"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
          >
            <option value="ALL">Todos los tipos</option>
            <option value="RESIDUOS">Residuos</option>
            <option value="TEMP_NEVERAS">Temperaturas</option>
            <option value="CHECKLIST_LIMPIEZA">Limpieza</option>
            <option value="INSPECCION">Inspección</option>
            <option value="TEMP_COMIDA">Temp. Comida</option>
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-2">Estado</label>
          <select 
            className="w-full h-12 bg-gray-50 border-none rounded-2xl px-4 font-bold text-sm focus:ring-2 focus:ring-[#F27D26] transition-all appearance-none"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
          >
            <option value="ALL">Todos los estados</option>
            <option value="OK">OK</option>
            <option value="CON_HALLAZGOS">Con Hallazgos</option>
            <option value="CRITICO">Crítico</option>
          </select>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-20 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26] mx-auto"></div>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-20 text-center">
            <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">No se encontraron registros</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50">
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">Tipo</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">Fecha</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">Creado Por</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">Estado</th>
                  <th className="px-8 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredRecords.map((record) => {
                  const Icon = getIcon(record.type);
                  return (
                    <tr key={record.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500 group-hover:bg-[#141414] group-hover:text-white transition-all">
                            <Icon size={18} />
                          </div>
                          <span className="font-bold text-sm text-[#141414]">{record.type.replace('_', ' ')}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex flex-col">
                          <span className="font-bold text-sm text-[#141414]">{record.date}</span>
                          <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">
                            {record.createdAt ? format(record.createdAt.toDate(), "HH:mm") : "..."}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="font-bold text-sm text-gray-600">{record.creatorName || "N/A"}</span>
                      </td>
                      <td className="px-8 py-6">
                        <BPMStatusBadge status={record.status} />
                      </td>
                      <td className="px-8 py-6 text-right">
                        <Link to={`/bpm/record/${record.id}`}>
                          <button className="p-3 bg-gray-50 text-gray-400 rounded-xl hover:bg-[#141414] hover:text-white transition-all">
                            <ChevronRight size={18} />
                          </button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
};
