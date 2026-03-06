import React, { useState, useEffect, useMemo } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { TaskInstance, UserProfile, TaskTemplate } from "../types";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area
} from "recharts";
import { format, subDays, startOfDay, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { 
  TrendingUp, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  BarChart3, 
  Target, 
  Zap, 
  Activity,
  ArrowUpRight,
  Calendar,
  Filter,
  Download,
  LayoutGrid,
  PieChart as PieChartIcon
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../utils/cn";
import { Button } from "../components/Button";

const COLORS = ["#F27D26", "#141414", "#8E9299", "#E6E6E6", "#FF4444"];

export const AdminAnalyticsPage: React.FC = () => {
  const [tasks, setTasks] = useState<TaskInstance[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubTasks = onSnapshot(collection(db, "taskInstances"), (snapshot) => {
      setTasks(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskInstance)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching tasks:", error);
      setLoading(false);
    });

    const unsubEmployees = onSnapshot(collection(db, "users"), (snapshot) => {
      setEmployees(snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
    }, (error) => {
      console.error("Error fetching users:", error);
    });

    const unsubTemplates = onSnapshot(collection(db, "taskTemplates"), (snapshot) => {
      setTemplates(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as TaskTemplate)));
    }, (error) => {
      console.error("Error fetching templates:", error);
    });

    return () => {
      unsubTasks();
      unsubEmployees();
      unsubTemplates();
    };
  }, []);

  // 1. Status Distribution Data
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    tasks.forEach(t => {
      counts[t.status] = (counts[t.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [tasks]);

  // 2. Tasks by Area Data
  const areaData = useMemo(() => {
    const counts: Record<string, number> = {};
    tasks.forEach(t => {
      const area = t.templateArea || "Sin Área";
      counts[area] = (counts[area] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [tasks]);

  // 3. Daily Trend Data (Last 7 Days)
  const trendData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => subDays(startOfDay(new Date()), i)).reverse();
    return last7Days.map(day => {
      const completed = tasks.filter(t => {
        const date = t.createdAt?.toDate();
        return t.status === "APROBADA" && date && isSameDay(date, day);
      }).length;
      const total = tasks.filter(t => {
        const date = t.createdAt?.toDate();
        return date && isSameDay(date, day);
      }).length;
      return {
        name: format(day, "EEE", { locale: es }),
        completadas: completed,
        totales: total
      };
    });
  }, [tasks]);

  // 4. Employee Performance
  const employeePerformance = useMemo(() => {
    const performance = employees
      .filter(e => e.role === "EMPLOYEE")
      .map(e => {
        const userTasks = tasks.filter(t => t.assignedTo === e.uid);
        const completed = userTasks.filter(t => t.status === "APROBADA").length;
        return {
          name: e.displayName || "Anónimo",
          completadas: completed,
          totales: userTasks.length,
          eficiencia: userTasks.length > 0 ? Math.round((completed / userTasks.length) * 100) : 0
        };
      })
      .sort((a, b) => b.completadas - a.completadas)
      .slice(0, 5);
    return performance;
  }, [tasks, employees]);

  // Stats
  const totalTasks = tasks.length;
  const approvedTasks = tasks.filter(t => t.status === "APROBADA").length;
  const pendingTasks = tasks.filter(t => t.status === "PENDIENTE" || t.status === "EN_PROCESO").length;
  const complianceRate = totalTasks > 0 ? Math.round((approvedTasks / totalTasks) * 100) : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-[#F27D26]/20 border-t-[#F27D26] rounded-full"
        />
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
        <div>
          <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Analíticas</h1>
          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Rendimiento y cumplimiento operativo</p>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="rounded-2xl h-14 px-6 font-black uppercase tracking-widest text-[10px] bg-white border border-gray-100">
            <Calendar size={16} className="mr-2" /> Últimos 7 Días
          </Button>
          <Button className="rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-[#F27D26]/20">
            <Download size={16} className="mr-2" /> Exportar
          </Button>
        </div>
      </header>

      {/* Bento Grid Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard 
          label="Cumplimiento" 
          value={`${complianceRate}%`} 
          subValue="Tasa de aprobación"
          icon={Target}
          color="orange"
        />
        <StatCard 
          label="Completadas" 
          value={approvedTasks} 
          subValue="Tareas aprobadas"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard 
          label="En Curso" 
          value={pendingTasks} 
          subValue="Pendientes / Proceso"
          icon={Activity}
          color="blue"
        />
        <StatCard 
          label="Total Tareas" 
          value={totalTasks} 
          subValue="Instancias generadas"
          icon={Zap}
          color="dark"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Trend Chart - Main Focus */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-8 bg-white p-10 rounded-[48px] border border-gray-100 shadow-sm"
        >
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-orange-50 text-[#F27D26] rounded-2xl">
                <BarChart3 size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-black text-[#141414] tracking-tight">Tendencia Semanal</h3>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Actividad de los últimos 7 días</p>
              </div>
            </div>
          </div>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorCompletadas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F27D26" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#F27D26" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F5F5F5" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 11, fill: '#9CA3AF', fontWeight: 600}} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 11, fill: '#9CA3AF', fontWeight: 600}} 
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '24px', 
                    border: 'none', 
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    padding: '16px'
                  }}
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Area 
                  type="monotone" 
                  dataKey="completadas" 
                  stroke="#F27D26" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorCompletadas)" 
                  activeDot={{ r: 8, strokeWidth: 0 }}
                />
                <Area 
                  type="monotone" 
                  dataKey="totales" 
                  stroke="#141414" 
                  strokeWidth={2} 
                  strokeDasharray="5 5" 
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Top Employees - Sidebar style */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-4 bg-[#141414] p-10 rounded-[48px] text-white shadow-2xl shadow-black/20"
        >
          <div className="flex items-center gap-4 mb-10">
            <div className="p-3 bg-white/10 rounded-2xl">
              <Users size={24} className="text-[#F27D26]" />
            </div>
            <div>
              <h3 className="text-2xl font-black tracking-tight">Top Desempeño</h3>
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Mejores 5 empleados</p>
            </div>
          </div>
          <div className="space-y-8">
            {employeePerformance.map((emp, i) => (
              <div key={i} className="flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center font-black text-lg text-gray-500 group-hover:bg-[#F27D26] group-hover:text-white transition-all duration-500">
                    {i + 1}
                  </div>
                  <div>
                    <p className="font-black text-lg tracking-tight">{emp.name}</p>
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{emp.completadas} tareas aprobadas</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-black text-[#F27D26] tracking-tighter">{emp.eficiencia}%</p>
                  <p className="text-[10px] uppercase tracking-widest text-gray-600 font-black">Eficiencia</p>
                </div>
              </div>
            ))}
            {employeePerformance.length === 0 && (
              <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto text-gray-700">
                  <Users size={32} />
                </div>
                <p className="text-gray-500 font-black uppercase tracking-widest text-xs">Sin datos aún</p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Area Distribution - Technical Look */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-6 bg-white p-10 rounded-[48px] border border-gray-100 shadow-sm"
        >
          <div className="flex items-center gap-4 mb-10">
            <div className="p-3 bg-emerald-50 text-emerald-500 rounded-2xl">
              <LayoutGrid size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-[#141414] tracking-tight">Distribución por Área</h3>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Carga de trabajo por sector</p>
            </div>
          </div>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areaData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F5F5F5" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 11, fill: '#141414', fontWeight: 800}} 
                  width={120} 
                />
                <Tooltip 
                  cursor={{fill: '#F9FAFB', radius: 12}}
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" fill="#F27D26" radius={[0, 12, 12, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Status Distribution - Clean & Modern */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-6 bg-white p-10 rounded-[48px] border border-gray-100 shadow-sm"
        >
          <div className="flex items-center gap-4 mb-10">
            <div className="p-3 bg-violet-50 text-violet-500 rounded-2xl">
              <PieChartIcon size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-[#141414] tracking-tight">Estados de Tarea</h3>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Resumen de cumplimiento</p>
            </div>
          </div>
          <div className="h-[350px] w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={8}
                  dataKey="value"
                  strokeWidth={0}
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                />
                <Legend 
                  verticalAlign="bottom" 
                  align="center"
                  iconType="circle"
                  wrapperStyle={{ paddingTop: '20px', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

const StatCard = ({ label, value, subValue, icon: Icon, color }: { label: string, value: string | number, subValue: string, icon: any, color: string }) => {
  const colorMap: any = {
    orange: "bg-orange-50 text-[#F27D26]",
    emerald: "bg-emerald-50 text-emerald-500",
    blue: "bg-blue-50 text-blue-500",
    dark: "bg-gray-50 text-[#141414]"
  };

  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm group transition-all duration-500 hover:shadow-2xl hover:border-gray-200"
    >
      <div className="flex items-center gap-4 mb-6">
        <div className={cn("p-3 rounded-2xl transition-all duration-500 group-hover:scale-110", colorMap[color])}>
          <Icon size={20} />
        </div>
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">{label}</span>
      </div>
      <div className="space-y-1">
        <p className="text-4xl font-black text-[#141414] tracking-tighter">{value}</p>
        <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">{subValue}</p>
      </div>
    </motion.div>
  );
};
