import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "../../../firebase";
import { EmployeeDebt, PayrollPeriod } from "../../../types";
import { 
  Banknote, 
  Users, 
  TrendingUp, 
  Calendar, 
  Plus, 
  ArrowRight,
  CreditCard,
  History,
  AlertCircle
} from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { Button } from "../../../components/Button";
import { formatCurrency } from "../../../utils/finance";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export const PayrollDashboardPage: React.FC = () => {
  const [activeDebts, setActiveDebts] = useState<EmployeeDebt[]>([]);
  const [lastPeriod, setLastPeriod] = useState<PayrollPeriod | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubDebts = onSnapshot(
      query(collection(db, "employeeDebts"), where("status", "==", "ACTIVA")),
      (snapshot) => {
        setActiveDebts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeDebt)));
      },
      (error) => {
        console.error("Error fetching active debts:", error);
      }
    );

    const unsubPeriods = onSnapshot(
      query(collection(db, "payrollPeriods"), orderBy("startDate", "desc"), limit(1)),
      (snapshot) => {
        if (!snapshot.empty) {
          const d = snapshot.docs[0];
          setLastPeriod({ id: d.id, ...d.data() } as PayrollPeriod);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching last period:", error);
        setLoading(false);
      }
    );

    return () => {
      unsubDebts();
      unsubPeriods();
    };
  }, []);

  const totalDebtBalance = activeDebts.reduce((acc, d) => acc + d.balance, 0);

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
          <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Nómina</h1>
          <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Gestión de pagos y deudas de empleados</p>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm group hover:shadow-2xl transition-all duration-500">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-orange-50 text-[#F27D26] rounded-2xl group-hover:scale-110 transition-transform">
              <AlertCircle size={24} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Deudas Activas</span>
          </div>
          <div className="space-y-1">
            <p className="text-4xl font-black text-[#141414] tracking-tighter">{activeDebts.length}</p>
            <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Préstamos pendientes</p>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm group hover:shadow-2xl transition-all duration-500">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-emerald-50 text-emerald-500 rounded-2xl group-hover:scale-110 transition-transform">
              <TrendingUp size={24} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Saldo Total Deudas</span>
          </div>
          <div className="space-y-1">
            <p className="text-4xl font-black text-[#141414] tracking-tighter">{formatCurrency(totalDebtBalance)}</p>
            <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Capital por recuperar</p>
          </div>
        </div>

        <div className="bg-[#141414] p-8 rounded-[40px] text-white shadow-2xl shadow-black/20 group transition-all duration-500">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-white/10 text-[#F27D26] rounded-2xl">
              <Calendar size={24} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Último Periodo</span>
          </div>
          <div className="space-y-1">
            <p className="text-2xl font-black tracking-tight truncate">
              {lastPeriod ? `${lastPeriod.periodType} ${lastPeriod.startDate ? format(lastPeriod.startDate.toDate(), "dd MMM", { locale: es }) : "..."}` : "Sin periodos"}
            </p>
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Estado: {lastPeriod?.status || "N/A"}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <ActionCard 
          to="/admin/payroll/periods" 
          icon={Plus} 
          label="Crear Periodo" 
          description="Iniciar nueva nómina" 
          color="orange"
        />
        <ActionCard 
          to="/admin/payroll/debts" 
          icon={CreditCard} 
          label="Registrar Deuda" 
          description="Préstamos a empleados" 
          color="dark"
        />
        <ActionCard 
          to="/admin/payroll/periods" 
          icon={History} 
          label="Ver Periodos" 
          description="Historial de nóminas" 
          color="gray"
        />
        <ActionCard 
          to="/admin/payroll/debts" 
          icon={Users} 
          label="Ver Deudas" 
          description="Estado de préstamos" 
          color="gray"
        />
      </div>
    </motion.div>
  );
};

const ActionCard = ({ to, icon: Icon, label, description, color }: { to: string, icon: any, label: string, description: string, color: 'orange' | 'dark' | 'gray' }) => {
  const colors = {
    orange: "bg-[#F27D26] text-white shadow-[#F27D26]/20",
    dark: "bg-[#141414] text-white shadow-black/10",
    gray: "bg-white text-[#141414] border border-gray-100 shadow-sm"
  };

  return (
    <Link to={to}>
      <motion.div 
        whileHover={{ y: -5 }}
        className={`p-8 rounded-[40px] h-full flex flex-col justify-between group transition-all duration-500 hover:shadow-2xl ${colors[color]}`}
      >
        <div className="flex justify-between items-start mb-8">
          <div className={`p-4 rounded-2xl ${color === 'gray' ? 'bg-gray-50' : 'bg-white/10'}`}>
            <Icon size={24} />
          </div>
          <ArrowRight size={20} className="opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all" />
        </div>
        <div>
          <h3 className="text-xl font-black tracking-tight mb-1">{label}</h3>
          <p className={`text-[10px] font-black uppercase tracking-widest ${color === 'gray' ? 'text-gray-400' : 'text-white/50'}`}>{description}</p>
        </div>
      </motion.div>
    </Link>
  );
};
