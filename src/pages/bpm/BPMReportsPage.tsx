import React, { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, limit, where } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { BPMRecord, BPMType, BPMStatus } from "../../types";
import { 
  ArrowLeft, 
  BarChart3, 
  PieChart as PieChartIcon, 
  TrendingUp, 
  AlertTriangle,
  Download,
  Calendar
} from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, subWeeks } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../utils/cn";
import { useUserProfile } from "../../hooks/useAuth";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line,
  Legend
} from "recharts";

export const BPMReportsPage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [records, setRecords] = useState<BPMRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser || !profile || profile.role !== "ADMIN") {
      if (profile) setLoading(false);
      return;
    }

    setLoading(true);

    const q = query(collection(db, "bpmRecords"), orderBy("createdAt", "desc"), limit(200));
    const unsub = onSnapshot(q, (snapshot) => {
      setRecords(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching BPM reports:", error);
      // For reports, if we can't read all, we just show empty or personal
      if (error.code === "permission-denied") {
        const fallbackQ = query(
          collection(db, "bpmRecords"),
          where("createdBy", "==", currentUser.uid),
          orderBy("createdAt", "desc"),
          limit(200)
        );
        onSnapshot(fallbackQ, (snap) => {
          setRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as BPMRecord)));
          setLoading(false);
        }, () => setLoading(false));
      } else {
        setLoading(false);
      }
    });
    return unsub;
  }, [profile, auth.currentUser?.uid]);

  // Data Processing
  const statusData = [
    { name: "OK", value: records.filter(r => r.status === "OK").length, color: "#10b981" },
    { name: "Hallazgos", value: records.filter(r => r.status === "CON_HALLAZGOS").length, color: "#f59e0b" },
    { name: "Crítico", value: records.filter(r => r.status === "CRITICO").length, color: "#f43f5e" },
  ].filter(d => d.value > 0);

  const typeData = [
    { name: "Residuos", value: records.filter(r => r.type === "RESIDUOS").length },
    { name: "Temperaturas", value: records.filter(r => r.type === "TEMP_NEVERAS").length },
    { name: "Limpieza", value: records.filter(r => r.type === "CHECKLIST_LIMPIEZA").length },
    { name: "Inspección", value: records.filter(r => r.type === "INSPECCION").length },
    { name: "Calidad", value: records.filter(r => r.type === "CALIDAD_COMIDA").length },
  ].filter(d => d.value > 0);

  // Quality Trend (last 7 days)
  const last7Days = eachDayOfInterval({
    start: subWeeks(new Date(), 1),
    end: new Date()
  });

  const qualityTrendData = last7Days.map(day => {
    const dayRecords = records.filter(r => r.type === "CALIDAD_COMIDA" && r.date === format(day, "yyyy-MM-dd"));
    const avg = dayRecords.length > 0 
      ? dayRecords.reduce((acc, r) => acc + (r.payload.average || 0), 0) / dayRecords.length 
      : null;
    return {
      date: format(day, "dd MMM"),
      score: avg
    };
  });

  // Temperature Trend (Nevera 1)
  const tempTrendData = last7Days.map(day => {
    const dayRecords = records.filter(r => r.type === "TEMP_NEVERAS" && r.payload.nevera === "Nevera 1" && r.date === format(day, "yyyy-MM-dd"));
    const avg = dayRecords.length > 0 
      ? dayRecords.reduce((acc, r) => acc + (r.payload.refrigeration || 0), 0) / dayRecords.length 
      : null;
    return {
      date: format(day, "dd MMM"),
      temp: avg
    };
  });

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div>
      </div>
    );
  }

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
            <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Reportes BPM</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Análisis de calidad y cumplimiento operativo</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Status Distribution */}
        <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-8">
          <div className="flex items-center gap-3">
            <PieChartIcon size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Distribución de Estados</h2>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Records by Type */}
        <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-8">
          <div className="flex items-center gap-3">
            <BarChart3 size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Registros por Tipo</h2>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <Tooltip cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="value" fill="#141414" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quality Trend */}
        <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-8">
          <div className="flex items-center gap-3">
            <TrendingUp size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Tendencia de Calidad (%)</h2>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={qualityTrendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="#F27D26" strokeWidth={4} dot={{ r: 6, fill: "#F27D26", strokeWidth: 2, stroke: "#fff" }} activeDot={{ r: 8 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Temperature Trend */}
        <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-sm space-y-8">
          <div className="flex items-center gap-3">
            <TrendingUp size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Temperaturas Nevera 1 (°C)</h2>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tempTrendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                <Tooltip />
                <Line type="monotone" dataKey="temp" stroke="#3b82f6" strokeWidth={4} dot={{ r: 6, fill: "#3b82f6", strokeWidth: 2, stroke: "#fff" }} activeDot={{ r: 8 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
