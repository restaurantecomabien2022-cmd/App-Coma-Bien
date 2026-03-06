import React, { useState, useEffect, useMemo } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase";
import { CashClosure, Expense, AccountPayable } from "../../types";
import { formatCurrency, parseLocalDate } from "../../utils/finance";
import { 
  TrendingDown, 
  Wallet, 
  AlertCircle, 
  ChevronRight,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieChartIcon,
  Activity,
  ArrowRight,
  Filter,
  Download,
  LayoutDashboard,
  DollarSign
} from "lucide-react";
import { Link } from "react-router-dom";
import { startOfMonth, endOfMonth, isWithinInterval, startOfWeek, endOfWeek, startOfDay, endOfDay, format, subDays } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "motion/react";
import { useUserProfile } from "../../hooks/useAuth";
import { auth } from "../../firebase";
import { cn } from "../../utils/cn";
import { Card } from "../../components/Card";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from "recharts";

export const FinanceDashboardPage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [closures, setClosures] = useState<CashClosure[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<"HOY" | "SEMANA" | "MES">("MES");

  useEffect(() => {
    if (!profile) return;

    const isAdmin = profile.role === "ADMIN" || profile.role === "MANAGER";

    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const unsubClosures = onSnapshot(
      collection(db, "cashClosures"), 
      (snapshot) => {
        setClosures(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CashClosure)));
      },
      (error) => {
        if (error.code !== "permission-denied") {
          console.error("Error fetching cashClosures:", error);
        }
        setClosures([]);
      }
    );

    const unsubExpenses = onSnapshot(
      collection(db, "expenses"), 
      (snapshot) => {
        setExpenses(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
      },
      (error) => {
        if (error.code !== "permission-denied") {
          console.error("Error fetching expenses:", error);
        }
        setExpenses([]);
      }
    );

    const unsubPayables = onSnapshot(
      collection(db, "accountsPayable"), 
      (snapshot) => {
        setPayables(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AccountPayable)));
        setLoading(false);
      },
      (error) => {
        if (error.code !== "permission-denied") {
          console.error("Error fetching accountsPayable:", error);
        }
        setLoading(false);
        setPayables([]);
      }
    );

    return () => {
      unsubClosures();
      unsubExpenses();
      unsubPayables();
    };
  }, [profile]);

  const metrics = useMemo(() => {
    const now = new Date();
    let range: { start: Date; end: Date };

    switch (timeFilter) {
      case "HOY":
        range = { start: startOfDay(now), end: endOfDay(now) };
        break;
      case "SEMANA":
        range = { start: startOfWeek(now), end: endOfWeek(now) };
        break;
      case "MES":
        range = { start: startOfMonth(now), end: endOfMonth(now) };
        break;
    }

    const filteredClosures = closures.filter(c => {
      const date = parseLocalDate(c.dateKey);
      return isWithinInterval(date, range);
    });

    const sales = filteredClosures.reduce((acc, c) => 
      acc + c.sales.cash + c.sales.daviplata + c.sales.nequi, 0);
    
    const filteredExpenses = expenses.filter(e => {
      if (!e.date) return false;
      const date = e.date.toDate();
      return isWithinInterval(date, range);
    });

    const totalExpenses = filteredExpenses.reduce((acc, e) => acc + e.amount, 0);

    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const monthExpenses = expenses.filter(e => {
      if (!e.date) return false;
      const date = e.date.toDate();
      return isWithinInterval(date, { start: monthStart, end: monthEnd });
    }).reduce((acc, e) => acc + e.amount, 0);

    const pendingPayables = payables.filter(p => p.status === "PENDIENTE");
    const totalPayables = pendingPayables.reduce((acc, p) => acc + p.amount, 0);

    // Chart Data: Sales by method
    const salesByMethod = [
      { name: "Efectivo", value: filteredClosures.reduce((acc, c) => acc + c.sales.cash, 0), color: "#10b981" },
      { name: "Daviplata", value: filteredClosures.reduce((acc, c) => acc + c.sales.daviplata, 0), color: "#ef4444" },
      { name: "Nequi", value: filteredClosures.reduce((acc, c) => acc + c.sales.nequi, 0), color: "#8b5cf6" },
    ].filter(d => d.value > 0);

    // Chart Data: Last 7 days trend
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = subDays(now, 6 - i);
      const key = format(d, "yyyy-MM-dd");
      const daySales = closures.filter(c => c.dateKey === key).reduce((acc, c) => acc + c.sales.cash + c.sales.daviplata + c.sales.nequi, 0);
      const dayExpenses = expenses.filter(e => format(e.date.toDate(), "yyyy-MM-dd") === key).reduce((acc, e) => acc + e.amount, 0);
      return {
        name: format(d, "EEE", { locale: es }),
        ventas: daySales,
        gastos: dayExpenses
      };
    });

    return {
      sales,
      totalExpenses,
      monthExpenses,
      pendingPayablesCount: pendingPayables.length,
      totalPayables,
      expenseCount: filteredExpenses.length,
      salesByMethod,
      trendData: last7Days
    };
  }, [closures, expenses, payables, timeFilter]);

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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-12 pb-24 max-w-[1400px] mx-auto"
    >
      {/* Editorial Header */}
      <header className="relative pt-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-[#F27D26]">
              <div className="w-12 h-[2px] bg-[#F27D26]" />
              Finance Overview
            </div>
            <h1 className="text-7xl md:text-9xl font-black text-[#0F172A] tracking-tighter leading-[0.8]">
              FINANZAS
            </h1>
            <p className="text-xl text-slate-400 font-medium max-w-lg leading-relaxed">
              Visión integral del flujo de caja y salud financiera de <span className="text-[#0F172A] font-black italic">Coma Bien</span>.
            </p>
          </div>

          <div className="flex flex-col items-end gap-6">
            <div className="flex bg-slate-100 p-1.5 rounded-[24px] border border-slate-200 shadow-inner">
              {(["HOY", "SEMANA", "MES"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setTimeFilter(f)}
                  className={cn(
                    "px-8 py-3 rounded-[18px] text-[10px] font-black transition-all duration-500 uppercase tracking-widest",
                    timeFilter === f 
                      ? "bg-[#0F172A] text-white shadow-2xl shadow-black/20 scale-105" 
                      : "text-slate-400 hover:text-slate-600 hover:bg-white/50"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button className="w-12 h-12 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-[#F27D26] hover:border-[#F27D26]/20 transition-all shadow-sm flex items-center justify-center">
                <Download size={20} />
              </button>
              <button className="w-12 h-12 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-[#F27D26] hover:border-[#F27D26]/20 transition-all shadow-sm flex items-center justify-center">
                <Filter size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Stats - Bento Grid Style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard 
          title={`Ventas ${timeFilter}`}
          value={formatCurrency(metrics.sales)}
          icon={<ArrowUpRight size={24} />}
          color="emerald"
          trend="+12.5%"
          subtitle={timeFilter === "HOY" ? "vs. ayer" : "Total periodo"}
          className="md:col-span-2 bg-[#0F172A] text-white border-none shadow-3xl shadow-emerald-900/10"
        />
        <StatCard 
          title={`Gastos ${timeFilter}`}
          value={formatCurrency(metrics.totalExpenses)}
          icon={<ArrowDownRight size={24} />}
          color="rose"
          subtitle={`${metrics.expenseCount} transacciones`}
        />
        <StatCard 
          title="Cuentas por Pagar"
          value={formatCurrency(metrics.totalPayables)}
          icon={<AlertCircle size={24} />}
          color="orange"
          subtitle={`${metrics.pendingPayablesCount} facturas pendientes`}
        />
      </div>

      {/* Charts & Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Trend Chart */}
        <Card className="lg:col-span-8 p-12 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#F27D26] to-transparent opacity-30" />
          <div className="flex items-center justify-between mb-12">
            <div className="space-y-2">
              <h3 className="text-3xl font-black text-[#0F172A] tracking-tighter">Flujo de Caja</h3>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <Activity size={14} className="text-[#F27D26]" /> 
                Tendencia de los últimos 7 días
              </p>
            </div>
            <div className="flex items-center gap-8 text-[10px] font-black uppercase tracking-[0.2em]">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-lg bg-[#F27D26] shadow-lg shadow-[#F27D26]/20" /> 
                <span className="text-slate-400">Ventas</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-lg bg-slate-100" /> 
                <span className="text-slate-400">Gastos</span>
              </div>
            </div>
          </div>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.trendData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="12 12" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#94a3b8', textTransform: 'uppercase' }} 
                  dy={20}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#94a3b8' }}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ 
                    borderRadius: '32px', 
                    border: 'none', 
                    boxShadow: '0 40px 80px -12px rgb(0 0 0 / 0.25)', 
                    padding: '24px',
                    backgroundColor: '#0F172A',
                    color: 'white'
                  }}
                  itemStyle={{ fontSize: '12px', fontWeight: '900', textTransform: 'uppercase', color: 'white' }}
                  labelStyle={{ marginBottom: '12px', opacity: 0.5, fontSize: '10px', fontWeight: '900', color: 'white' }}
                />
                <Bar dataKey="ventas" fill="#F27D26" radius={[12, 12, 0, 0]} barSize={48} />
                <Bar dataKey="gastos" fill="#f1f5f9" radius={[12, 12, 0, 0]} barSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Distribution */}
        <Card className="lg:col-span-4 p-12 flex flex-col">
          <div className="space-y-2 mb-12">
            <h3 className="text-3xl font-black text-[#0F172A] tracking-tighter">Canales</h3>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
              <PieChartIcon size={14} className="text-[#F27D26]" /> 
              Distribución de ingresos
            </p>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="h-[280px] w-full relative">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Total</span>
                <span className="text-3xl font-black text-[#0F172A] tracking-tighter">{formatCurrency(metrics.sales)}</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.salesByMethod}
                    innerRadius={90}
                    outerRadius={120}
                    paddingAngle={10}
                    dataKey="value"
                    stroke="none"
                  >
                    {metrics.salesByMethod.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 40px -12px rgb(0 0 0 / 0.15)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full space-y-4 mt-12">
              {metrics.salesByMethod.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-5 rounded-[24px] bg-slate-50/50 hover:bg-slate-50 transition-all duration-500 group cursor-default border border-transparent hover:border-slate-100">
                  <div className="flex items-center gap-4">
                    <div className="w-4 h-4 rounded-lg shadow-sm" style={{ backgroundColor: item.color }} />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-[#0F172A]">{formatCurrency(item.value)}</div>
                    <div className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">
                      {((item.value / metrics.sales) * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Navigation Tools */}
      <section className="space-y-10">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h3 className="text-4xl font-black text-[#0F172A] tracking-tighter">Módulos de Gestión</h3>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Acceso rápido a herramientas contables</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <NavCard 
            to="/admin/finance/cash-closures" 
            icon={<Wallet size={28} />} 
            title="Cierres" 
            desc="Control diario de ventas" 
            color="emerald" 
            summary={`Ventas del mes: ${formatCurrency(metrics.sales)}`}
          />
          <NavCard 
            to="/admin/finance/expenses" 
            icon={<TrendingDown size={28} />} 
            title="Gastos" 
            desc="Registro de egresos" 
            color="rose" 
            summary={`Total mes: ${formatCurrency(metrics.totalExpenses)}`}
          />
          <NavCard 
            to="/admin/finance/accounts-payable" 
            icon={<AlertCircle size={28} />} 
            title="Cuentas" 
            desc="Deudas a proveedores" 
            color="orange" 
            summary={`${metrics.pendingPayablesCount} facturas pendientes`}
          />
          <NavCard 
            to="/admin/finance/accounts" 
            icon={<Activity size={28} />} 
            title="Saldos" 
            desc="Estado de cuentas" 
            color="violet" 
            summary="Balance y disponibilidad"
          />
          <NavCard 
            to="/admin/finance/categories" 
            icon={<Calendar size={28} />} 
            title="Categorías" 
            desc="Clasificación contable" 
            color="blue" 
            summary="Configurar rubros"
          />
        </div>
      </section>
    </motion.div>
  );
};

const StatCard = ({ title, value, icon, color, subtitle, trend, className }: any) => {
  const colorMap: any = {
    emerald: "text-emerald-500 bg-emerald-500/10",
    rose: "text-rose-500 bg-rose-500/10",
    blue: "text-blue-500 bg-blue-500/10",
    orange: "text-orange-500 bg-orange-500/10",
    violet: "text-violet-500 bg-violet-500/10"
  };

  return (
    <Card 
      hoverable
      className={cn(
        "p-10 transition-all duration-700 relative overflow-hidden group",
        className
      )}
    >
      <div className="flex items-center justify-between mb-10">
        <div className={cn("w-14 h-14 rounded-[20px] flex items-center justify-center transition-all duration-700 group-hover:scale-110 group-hover:rotate-6", colorMap[color])}>
          {icon}
        </div>
        {trend && (
          <div className="px-4 py-2 bg-emerald-500/20 text-emerald-400 rounded-2xl text-[10px] font-black tracking-widest border border-emerald-500/20">
            {trend}
          </div>
        )}
      </div>
      <div className="space-y-2">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40">{title}</p>
        <p className="text-5xl font-black tracking-tighter">{value}</p>
      </div>
      <div className="mt-8 flex items-center text-[10px] font-black uppercase tracking-[0.2em] opacity-30">
        <span>{subtitle}</span>
      </div>
      
      {/* Subtle background glow */}
      <div className={cn("absolute -right-12 -bottom-12 w-48 h-48 rounded-full blur-[80px] opacity-0 group-hover:opacity-20 transition-opacity duration-700", colorMap[color].split(' ')[0].replace('text-', 'bg-'))} />
    </Card>
  );
};

const NavCard = ({ to, icon, title, desc, color, summary }: any) => {
  const colorMap: any = {
    emerald: "text-emerald-500 bg-emerald-50",
    rose: "text-rose-500 bg-rose-50",
    blue: "text-blue-500 bg-blue-50",
    orange: "text-orange-500 bg-orange-50",
    violet: "text-violet-500 bg-violet-50"
  };

  return (
    <Link to={to} className="group block h-full">
      <Card 
        hoverable
        className="p-8 h-full flex flex-col border-slate-100/50"
      >
        <div className={cn("w-16 h-16 rounded-[24px] flex items-center justify-center mb-8 transition-all duration-700 group-hover:rounded-[32px] group-hover:scale-110 group-hover:rotate-3 shadow-sm", colorMap[color])}>
          {icon}
        </div>
        <div className="flex-1">
          <h3 className="text-2xl font-black text-[#0F172A] mb-3 tracking-tighter group-hover:text-[#F27D26] transition-colors">{title}</h3>
          <p className="text-[10px] text-slate-400 mb-4 font-black uppercase tracking-widest leading-relaxed">{desc}</p>
          {summary && (
            <div className="mb-8 p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-[9px] font-black text-[#0F172A] uppercase tracking-tighter">{summary}</p>
            </div>
          )}
        </div>
        <div className={cn("flex items-center font-black text-[10px] uppercase tracking-[0.3em] transition-all", colorMap[color].split(' ')[0])}>
          Abrir <ChevronRight size={16} className="ml-2 group-hover:translate-x-3 transition-transform duration-700" />
        </div>
      </Card>
    </Link>
  );
};
