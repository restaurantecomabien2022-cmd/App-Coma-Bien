import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, where, orderBy } from "firebase/firestore";
import { db, auth } from "../firebase";
import { PayrollEntry, EmployeeDebt, PayrollPeriod } from "../types";
import { 
  Banknote, 
  CreditCard, 
  TrendingDown, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  ChevronDown,
  ChevronUp,
  History
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { formatCurrency } from "../utils/finance";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../utils/cn";

export const EmployeePayrollPage: React.FC = () => {
  const [entries, setEntries] = useState<PayrollEntry[]>([]);
  const [debts, setDebts] = useState<EmployeeDebt[]>([]);
  const [periods, setPeriods] = useState<Record<string, PayrollPeriod>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubEntries = onSnapshot(
      query(collection(db, "payrollEntries"), where("employeeUid", "==", user.uid), orderBy("createdAt", "desc")),
      (snapshot) => {
        setEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PayrollEntry)));
      },
      (error) => {
        console.error("Error fetching payroll entries:", error);
      }
    );

    const unsubDebts = onSnapshot(
      query(collection(db, "employeeDebts"), where("employeeUid", "==", user.uid), orderBy("createdAt", "desc")),
      (snapshot) => {
        setDebts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeDebt)));
      },
      (error) => {
        console.error("Error fetching employee debts:", error);
      }
    );

    const unsubPeriods = onSnapshot(
      collection(db, "payrollPeriods"),
      (snapshot) => {
        const periodMap: Record<string, PayrollPeriod> = {};
        snapshot.docs.forEach(d => {
          periodMap[d.id] = { id: d.id, ...d.data() } as PayrollPeriod;
        });
        setPeriods(periodMap);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching periods:", error);
        // If we can't read all periods, we'll still show the entries
        setLoading(false);
      }
    );

    return () => {
      unsubEntries();
      unsubDebts();
      unsubPeriods();
    };
  }, []);

  const totalDebtBalance = debts
    .filter(d => d.status === "ACTIVA")
    .reduce((acc, d) => acc + d.balance, 0);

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
      <header className="py-6">
        <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Mi Nómina</h1>
        <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Consulta tus pagos y préstamos activos</p>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#141414] p-8 rounded-[40px] text-white shadow-2xl shadow-black/20 group transition-all duration-500">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-white/10 text-[#F27D26] rounded-2xl">
              <CreditCard size={24} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Saldo Pendiente en Deudas</span>
          </div>
          <div className="space-y-1">
            <p className="text-4xl font-black tracking-tighter text-[#F27D26]">{formatCurrency(totalDebtBalance)}</p>
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Total acumulado de tus préstamos</p>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm group hover:shadow-2xl transition-all duration-500">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 bg-orange-50 text-[#F27D26] rounded-2xl group-hover:scale-110 transition-transform">
              <Banknote size={24} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Último Pago Recibido</span>
          </div>
          <div className="space-y-1">
            <p className="text-4xl font-black text-[#141414] tracking-tighter">
              {entries.find(e => e.status === 'PAGADO') ? formatCurrency(entries.find(e => e.status === 'PAGADO')!.netPay) : formatCurrency(0)}
            </p>
            <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">
              {entries.find(e => e.status === 'PAGADO')?.paidAt ? format(entries.find(e => e.status === 'PAGADO')!.paidAt!.toDate(), "dd MMM yyyy", { locale: es }) : "Sin pagos registrados"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Payroll History */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-4">
            <History size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Historial de Pagos</h2>
          </div>
          <div className="space-y-4">
            {entries.map(entry => (
              <PayrollEntryCard key={entry.id} entry={entry} period={periods[entry.periodId]} />
            ))}
            {entries.length === 0 && (
              <div className="py-20 text-center bg-white rounded-[40px] border-2 border-dashed border-gray-50">
                <p className="text-xs font-bold text-gray-300 uppercase tracking-widest">No hay registros de nómina</p>
              </div>
            )}
          </div>
        </div>

        {/* Debts Section */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-4">
            <AlertCircle size={18} className="text-gray-400" />
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Mis Deudas y Préstamos</h2>
          </div>
          <div className="space-y-4">
            {debts.map(debt => (
              <DebtCard key={debt.id} debt={debt} />
            ))}
            {debts.length === 0 && (
              <div className="py-20 text-center bg-white rounded-[40px] border-2 border-dashed border-gray-50">
                <p className="text-xs font-bold text-gray-300 uppercase tracking-widest">No tienes deudas registradas</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const PayrollEntryCard: React.FC<{ entry: PayrollEntry; period?: PayrollPeriod }> = ({ entry, period }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden transition-all hover:shadow-md">
      <div className="p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className={cn(
            "w-12 h-12 rounded-2xl flex items-center justify-center",
            entry.status === 'PAGADO' ? 'bg-emerald-50 text-emerald-500' : 'bg-orange-50 text-[#F27D26]'
          )}>
            {entry.status === 'PAGADO' ? <CheckCircle2 size={24} /> : <Clock size={24} />}
          </div>
          <div>
            <h3 className="font-black text-[#141414] tracking-tight">
              {period ? `${format(period.startDate.toDate(), "dd MMM", { locale: es })} - ${format(period.endDate.toDate(), "dd MMM", { locale: es })}` : "Periodo de Nómina"}
            </h3>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
              {entry.status} • {entry.paidAt ? format(entry.paidAt.toDate(), "dd/MM/yyyy", { locale: es }) : "Pendiente"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-lg font-black text-[#141414] tracking-tighter">{formatCurrency(entry.netPay)}</p>
          </div>
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 bg-gray-50 text-gray-400 rounded-xl hover:bg-gray-100 transition-all"
          >
            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-6 pb-6 border-t border-gray-50 bg-gray-50/30"
          >
            <div className="grid grid-cols-3 gap-4 pt-6">
              <div className="text-center">
                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Base</p>
                <p className="text-sm font-bold text-gray-700">{formatCurrency(entry.basePay)}</p>
              </div>
              <div className="text-center">
                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Bonos</p>
                <p className="text-sm font-bold text-emerald-600">+{formatCurrency(entry.bonuses)}</p>
              </div>
              <div className="text-center">
                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Deducciones</p>
                <p className="text-sm font-bold text-rose-600">-{formatCurrency(entry.deductions)}</p>
              </div>
            </div>
            {entry.notes && (
              <div className="mt-4 p-3 bg-white rounded-xl border border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 italic">"{entry.notes}"</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const DebtCard: React.FC<{ debt: EmployeeDebt }> = ({ debt }) => {
  return (
    <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm p-6 flex items-center justify-between gap-4 transition-all hover:shadow-md">
      <div className="flex items-center gap-4">
        <div className={cn(
          "w-12 h-12 rounded-2xl flex items-center justify-center",
          debt.status === 'SALDADA' ? 'bg-emerald-50 text-emerald-500' : 'bg-orange-50 text-[#F27D26]'
        )}>
          {debt.status === 'SALDADA' ? <CheckCircle2 size={24} /> : <TrendingDown size={24} />}
        </div>
        <div>
          <h3 className="font-black text-[#141414] tracking-tight">{debt.reason}</h3>
          <div className="flex items-center gap-2">
            <span className={cn(
              "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full",
              debt.status === 'SALDADA' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-[#F27D26]'
            )}>
              {debt.status}
            </span>
            <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">
              {debt.type} • {format(debt.startDate.toDate(), "dd MMM yyyy", { locale: es })}
            </span>
          </div>
        </div>
      </div>
      <div className="text-right">
        <p className="text-lg font-black text-[#141414] tracking-tighter">{formatCurrency(debt.balance)}</p>
        <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">Saldo Pendiente</p>
      </div>
    </div>
  );
};
