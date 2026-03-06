import React, { useState, useEffect, useMemo } from "react";
import { collection, onSnapshot, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { CashClosure, Expense, AccountPayable, PaymentMethod, AccountBalance } from "../../types";
import { formatCurrency, parseLocalDate } from "../../utils/finance";
import { 
  TrendingUp,
  DollarSign,
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight, 
  History,
  ChevronRight,
  ArrowLeft,
  Search,
  Filter,
  CreditCard,
  Banknote,
  Smartphone,
  Settings,
  X,
  Save,
  Info
} from "lucide-react";
import { format, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../utils/cn";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { useUserProfile } from "../../hooks/useAuth";
import { auth } from "../../firebase";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";

interface Transaction {
  id: string;
  date: Date;
  type: "INCOME" | "EXPENSE";
  amount: number;
  account: PaymentMethod;
  description: string;
  source: "CIERRE" | "GASTO" | "CUENTA_PAGAR";
}

export const AccountsSummaryPage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [closures, setClosures] = useState<CashClosure[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [accountBalances, setAccountBalances] = useState<AccountBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAccount, setActiveAccount] = useState<PaymentMethod | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [initialBalancesForm, setInitialBalancesForm] = useState<Record<string, number>>({
    EFECTIVO: 0,
    NEQUI: 0,
    DAVIPLATA: 0
  });

  useEffect(() => {
    if (!profile) return;

    const isAdmin = profile.role === "ADMIN" || profile.role === "MANAGER";
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const unsubClosures = onSnapshot(collection(db, "cashClosures"), (snapshot) => {
      setClosures(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CashClosure)));
    }, (error) => {
      if (error.code !== "permission-denied") {
        console.error("Error fetching closures:", error);
      }
      setClosures([]);
    });

    const unsubExpenses = onSnapshot(collection(db, "expenses"), (snapshot) => {
      setExpenses(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
    }, (error) => {
      if (error.code !== "permission-denied") {
        console.error("Error fetching expenses:", error);
      }
      setExpenses([]);
    });

    const unsubPayables = onSnapshot(collection(db, "accountsPayable"), (snapshot) => {
      setPayables(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AccountPayable)));
    }, (error) => {
      if (error.code !== "permission-denied") {
        console.error("Error fetching payables:", error);
      }
      setPayables([]);
    });

    const unsubBalances = onSnapshot(doc(db, "financeCategories", "initial_balances_config"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const balances = data.balances || {};
        
        // Convert to AccountBalance array for compatibility with existing logic
        const balancesArray: AccountBalance[] = Object.entries(balances).map(([id, initialBalance]) => ({
          id,
          initialBalance: initialBalance as number,
          updatedAt: data.updatedAt
        }));
        
        setAccountBalances(balancesArray);
        
        const form: Record<string, number> = { EFECTIVO: 0, NEQUI: 0, DAVIPLATA: 0 };
        Object.entries(balances).forEach(([id, val]) => {
          if (id in form) form[id] = val as number;
        });
        setInitialBalancesForm(form);
      } else {
        setAccountBalances([]);
        setInitialBalancesForm({ EFECTIVO: 0, NEQUI: 0, DAVIPLATA: 0 });
      }
      setLoading(false);
    }, (error) => {
      if (error.code !== "permission-denied") {
        console.error("Error fetching balances:", error);
      }
      setLoading(false);
      setAccountBalances([]);
    });

    return () => {
      unsubClosures();
      unsubExpenses();
      unsubPayables();
      unsubBalances();
    };
  }, [profile]);

  const allTransactions = useMemo(() => {
    const txs: Transaction[] = [];

    closures.forEach(c => {
      const date = parseLocalDate(c.dateKey);
      if (c.sales.cash > 0) txs.push({ id: `sale-cash-${c.id}`, date, type: "INCOME", amount: c.sales.cash, account: "EFECTIVO", description: `Ventas Efectivo - ${c.dateKey}`, source: "CIERRE" });
      if (c.sales.nequi > 0) txs.push({ id: `sale-nequi-${c.id}`, date, type: "INCOME", amount: c.sales.nequi, account: "NEQUI", description: `Ventas Nequi - ${c.dateKey}`, source: "CIERRE" });
      if (c.sales.daviplata > 0) txs.push({ id: `sale-davi-${c.id}`, date, type: "INCOME", amount: c.sales.daviplata, account: "DAVIPLATA", description: `Ventas Daviplata - ${c.dateKey}`, source: "CIERRE" });
      const totalCashOut = c.cashOut.supplies + c.cashOut.deliveries + c.cashOut.other;
      if (totalCashOut > 0) txs.push({ id: `cashout-${c.id}`, date, type: "EXPENSE", amount: totalCashOut, account: "EFECTIVO", description: `Salidas de Caja - ${c.dateKey}`, source: "CIERRE" });
    });

    expenses.forEach(e => {
      if (e.status === "APROBADO" && e.date) txs.push({ id: `exp-${e.id}`, date: e.date.toDate(), type: "EXPENSE", amount: e.amount, account: e.paymentMethod, description: `${e.categoryName} - ${e.vendor}`, source: "GASTO" });
    });

    payables.forEach(p => {
      if (p.status === "PAGADO" && p.paidAt) txs.push({ id: `pay-${p.id}`, date: p.paidAt.toDate(), type: "EXPENSE", amount: p.amount, account: (p.paymentMethod as PaymentMethod) || "EFECTIVO", description: `Pago a Proveedor: ${p.vendor}`, source: "CUENTA_PAGAR" });
    });

    return txs.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [closures, expenses, payables]);

  const balances = useMemo(() => {
    const b = { EFECTIVO: 0, NEQUI: 0, DAVIPLATA: 0, OTRO: 0 };
    const now = new Date();
    const monthRange = { start: startOfMonth(now), end: endOfMonth(now) };
    
    // Add initial balances only if showing history (total balance)
    // or if the user wants them as a baseline for the month
    accountBalances.forEach(ab => {
      if (ab.id in b) {
        b[ab.id as keyof typeof b] = ab.initialBalance;
      }
    });

    allTransactions.forEach(tx => {
      const isInMonth = isWithinInterval(tx.date, monthRange);
      if (showHistory || isInMonth) {
        if (tx.type === "INCOME") b[tx.account] += tx.amount;
        else b[tx.account] -= tx.amount;
      }
    });
    return b;
  }, [allTransactions, accountBalances, showHistory]);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const monthRange = { start: startOfMonth(now), end: endOfMonth(now) };

    return allTransactions.filter(tx => {
      const isInMonth = isWithinInterval(tx.date, monthRange);
      const matchesAccount = activeAccount === "ALL" || tx.account === activeAccount;
      const matchesSearch = tx.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           tx.account.toLowerCase().includes(searchTerm.toLowerCase());
      
      return (showHistory || isInMonth) && matchesAccount && matchesSearch;
    });
  }, [allTransactions, activeAccount, searchTerm, showHistory]);

  const handleSaveInitialBalances = async () => {
    try {
      await setDoc(doc(db, "financeCategories", "initial_balances_config"), {
        balances: initialBalancesForm,
        updatedAt: serverTimestamp(),
        isConfig: true // Helper flag
      });
      setIsSettingsOpen(false);
    } catch (error) {
      console.error("Error saving initial balances:", error);
      alert("Error al guardar los saldos iniciales. Verifica tus permisos.");
    }
  };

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

  const accountConfig = {
    EFECTIVO: { color: "emerald", icon: <Banknote size={24} />, label: "Efectivo" },
    NEQUI: { color: "violet", icon: <Smartphone size={24} />, label: "Nequi" },
    DAVIPLATA: { color: "rose", icon: <Smartphone size={24} />, label: "Daviplata" }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10 pb-24 max-w-[1200px] mx-auto"
    >
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <Link to="/admin/finance" className="w-14 h-14 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-[#F27D26] hover:border-[#F27D26]/20 transition-all shadow-sm group">
            <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div>
            <h1 className="text-4xl font-black text-[#0F172A] tracking-tighter">Saldos de Cuentas</h1>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-1">Disponibilidad de capital en tiempo real</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            onClick={() => setIsSettingsOpen(true)}
            className="rounded-2xl h-14 px-6 font-black uppercase tracking-widest text-[10px] bg-white border border-slate-100"
          >
            <Settings size={18} className="mr-2" /> Saldos Iniciales
          </Button>
        </div>
      </header>

      {/* Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="p-8 bg-[#0F172A] text-white border-none shadow-2xl shadow-black/20 relative overflow-hidden group md:col-span-1">
          <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity duration-700">
            <DollarSign size={80} />
          </div>
          <div className="relative z-10 space-y-6">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center text-[#F27D26]">
              <TrendingUp size={24} />
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
                {showHistory ? "Balance Total" : "Balance del Mes"}
              </p>
              <p className="text-4xl font-black tracking-tighter">
                {formatCurrency((Object.values(balances) as number[]).reduce((a, b) => a + b, 0))}
              </p>
            </div>
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
              {showHistory ? "Suma de todas las cuentas (Histórico)" : "Suma de movimientos del mes"}
            </p>
          </div>
        </Card>

        {(["EFECTIVO", "NEQUI", "DAVIPLATA"] as const).map((acc) => {
          const config = accountConfig[acc];
          const isActive = activeAccount === acc;
          
          return (
            <motion.button
              key={acc}
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActiveAccount(isActive ? "ALL" : acc)}
              className="text-left"
            >
              <Card 
                className={cn(
                  "p-8 transition-all relative overflow-hidden group border-2",
                  isActive 
                    ? "bg-[#0F172A] border-[#0F172A] text-white shadow-2xl shadow-black/20" 
                    : "bg-white border-transparent text-[#0F172A] hover:border-slate-100"
                )}
              >
                <div className="flex items-center justify-between mb-8">
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500",
                    isActive ? "bg-white/10 text-white" : "bg-slate-50 text-slate-400 group-hover:bg-[#F27D26]/10 group-hover:text-[#F27D26]"
                  )}>
                    {config.icon}
                  </div>
                  <div className={cn(
                    "px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em]",
                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-400"
                  )}>
                    {config.label}
                  </div>
                </div>
                
                <div className="space-y-1">
                  <p className={cn(
                    "text-[10px] font-black uppercase tracking-[0.3em] opacity-50",
                    isActive ? "text-slate-400" : "text-slate-400"
                  )}>
                    {showHistory ? "Saldo Disponible" : "Saldo del Mes"}
                  </p>
                  <p className="text-3xl font-black tracking-tighter">{formatCurrency(balances[acc])}</p>
                </div>

                {isActive && (
                  <motion.div 
                    layoutId="active-indicator"
                    className="absolute bottom-0 left-0 w-full h-1.5 bg-[#F27D26]"
                  />
                )}
              </Card>
            </motion.button>
          );
        })}
      </div>

      {/* Transactions History Section */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#0F172A] rounded-xl text-white flex items-center justify-center">
              <History size={20} />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">
                {activeAccount === "ALL" ? "Historial Global" : `Movimientos: ${accountConfig[activeAccount as keyof typeof accountConfig].label}`}
              </h2>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                {showHistory ? "Mostrando historial completo" : "Mostrando movimientos del mes actual"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => setShowHistory(!showHistory)}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                showHistory 
                  ? "bg-[#0F172A] text-white border-[#0F172A]" 
                  : "bg-white text-slate-400 border-slate-100 hover:border-slate-200"
              )}
            >
              {showHistory ? "Ver Mes Actual" : "Ver Historial"}
            </button>
            <Card className="p-1 flex items-center max-w-xs">
              <div className="relative flex-1 group">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#F27D26] transition-colors" />
                <input 
                  type="text"
                  placeholder="Buscar movimientos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-2.5 bg-transparent text-sm font-bold outline-none placeholder:text-slate-300"
                />
              </div>
            </Card>
          </div>
        </div>

        <Card className="overflow-hidden border-none shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-50 bg-slate-50/30">
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Fecha / Origen</th>
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Descripción</th>
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Cuenta</th>
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                <AnimatePresence mode="popLayout">
                  {filteredTransactions.map((tx, idx) => (
                    <motion.tr 
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ delay: idx * 0.02 }}
                      key={tx.id} 
                      className="hover:bg-slate-50/80 transition-all group"
                    >
                      <td className="px-8 py-6">
                        <div className="text-sm font-black text-[#0F172A]">
                          {format(tx.date, "d 'de' MMMM", { locale: es })}
                        </div>
                        <div className="text-[10px] text-slate-400 font-black uppercase tracking-[0.15em] mt-1 flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                          {tx.source.replace("_", " ")}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="text-sm text-slate-600 font-bold tracking-tight">{tx.description}</div>
                      </td>
                      <td className="px-8 py-6">
                        <span className={cn(
                          "px-4 py-1.5 text-[10px] font-black rounded-full uppercase tracking-widest border",
                          tx.account === "EFECTIVO" ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                          tx.account === "NEQUI" ? "bg-violet-50 text-violet-600 border-violet-100" :
                          "bg-rose-50 text-rose-600 border-rose-100"
                        )}>
                          {tx.account}
                        </span>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className={cn(
                          "text-lg font-black flex items-center justify-end gap-2 tracking-tighter",
                          tx.type === "INCOME" ? "text-emerald-600" : "text-rose-600"
                        )}>
                          {tx.type === "INCOME" ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
                          {formatCurrency(tx.amount)}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {filteredTransactions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-8 py-32 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                          <History size={40} />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">No se encontraron movimientos</p>
                          <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Ajusta los filtros de búsqueda</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Settings Modal - Initial Balances */}
      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-lg rounded-[48px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-[#F27D26]" />
              
              <header className="p-10 border-b border-slate-50 flex items-center justify-between bg-white">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#F27D26]/10 rounded-2xl flex items-center justify-center text-[#F27D26]">
                    <Settings size={24} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-[#0F172A] tracking-tighter">Saldos Iniciales</h2>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Configuración única de arranque</p>
                  </div>
                </div>
                <button onClick={() => setIsSettingsOpen(false)} className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 hover:text-[#0F172A] flex items-center justify-center transition-colors">
                  <X size={20} />
                </button>
              </header>

              <div className="p-10 space-y-8">
                <div className="p-6 bg-amber-50 rounded-2xl border border-amber-100 flex gap-4">
                  <div className="text-amber-500 shrink-0"><Info size={20} /></div>
                  <p className="text-xs text-amber-700 font-bold leading-relaxed">
                    Define el saldo real de tus cuentas al momento de iniciar el sistema. Este valor se sumará a todos los movimientos registrados.
                  </p>
                </div>

                <div className="space-y-6">
                  {(["EFECTIVO", "NEQUI", "DAVIPLATA"] as const).map(acc => (
                    <div key={acc} className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">
                        Saldo Inicial {accountConfig[acc].label}
                      </label>
                      <div className="relative group">
                        <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 font-black group-focus-within:text-[#0F172A] transition-colors">$</span>
                        <input 
                          type="number"
                          value={initialBalancesForm[acc]}
                          onChange={(e) => setInitialBalancesForm({ ...initialBalancesForm, [acc]: parseFloat(e.target.value) || 0 })}
                          className="w-full pl-10 pr-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <footer className="p-10 border-t border-slate-50 bg-slate-50/30 flex gap-4">
                <Button variant="ghost" onClick={() => setIsSettingsOpen(false)} className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-[10px]">
                  Cancelar
                </Button>
                <Button onClick={handleSaveInitialBalances} className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-[#F27D26]/20">
                  <Save size={18} className="mr-2" /> Guardar Saldos
                </Button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
