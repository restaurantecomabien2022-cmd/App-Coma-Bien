import React, { useState, useEffect, useMemo } from "react";
import { 
  collection, 
  onSnapshot, 
  query, 
  where, 
  doc, 
  getDoc, 
  runTransaction, 
  serverTimestamp, 
  Timestamp,
  addDoc
} from "firebase/firestore";
import { db, auth } from "../../../firebase";
import { 
  PayrollPeriod, 
  PayrollEntry, 
  UserProfile, 
  EmployeeDebt, 
  PaymentMethod,
  DebtPayment
} from "../../../types";
import { 
  ArrowLeft, 
  Plus, 
  Users, 
  Banknote, 
  CheckCircle2, 
  Clock, 
  Save, 
  X, 
  CreditCard,
  TrendingDown,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../../components/Button";
import { formatCurrency, getDateKey } from "../../../utils/finance";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../../utils/cn";

export const PayrollPeriodDetailPage: React.FC = () => {
  const { periodId } = useParams<{ periodId: string }>();
  const [period, setPeriod] = useState<PayrollPeriod | null>(null);
  const [entries, setEntries] = useState<PayrollEntry[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [activeDebts, setActiveDebts] = useState<EmployeeDebt[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<PayrollEntry | null>(null);
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [selectedEmployeeDebts, setSelectedEmployeeDebts] = useState<EmployeeDebt[]>([]);
  const [paying, setPaying] = useState(false);

  const [payForm, setPayForm] = useState({
    paymentMethod: "EFECTIVO" as PaymentMethod | "OTRO"
  });

  const [debtForm, setDebtForm] = useState({
    debtId: "",
    amount: 0,
    notes: ""
  });

  useEffect(() => {
    if (!periodId) return;

    const unsubPeriod = onSnapshot(doc(db, "payrollPeriods", periodId), (snapshot) => {
      if (snapshot.exists()) {
        setPeriod({ id: snapshot.id, ...snapshot.data() } as PayrollPeriod);
      }
    }, (error) => {
      console.error("Error fetching period detail:", error);
    });

    const unsubEntries = onSnapshot(
      query(collection(db, "payrollEntries"), where("periodId", "==", periodId)),
      (snapshot) => {
        setEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PayrollEntry)));
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching payroll entries:", error);
        setLoading(false);
      }
    );

    const unsubEmployees = onSnapshot(
      query(collection(db, "users"), where("role", "in", ["EMPLOYEE", "MANAGER", "ADMIN"])),
      (snapshot) => {
        setEmployees(snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      },
      (error) => {
        console.error("Error fetching employees for payroll:", error);
      }
    );

    const unsubDebts = onSnapshot(
      query(collection(db, "employeeDebts"), where("status", "==", "ACTIVA")),
      (snapshot) => {
        setActiveDebts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeDebt)));
      },
      (error) => {
        console.error("Error fetching active debts for payroll:", error);
      }
    );

    return () => {
      unsubPeriod();
      unsubEntries();
      unsubEmployees();
      unsubDebts();
    };
  }, [periodId]);

  const handleAddEmployee = async (employee: UserProfile) => {
    if (!periodId || !auth.currentUser) return;
    
    // Check if already added
    if (entries.some(e => e.employeeUid === employee.uid)) {
      alert("Este empleado ya está en la nómina");
      return;
    }

    try {
      await addDoc(collection(db, "payrollEntries"), {
        periodId,
        employeeUid: employee.uid,
        employeeName: employee.displayName || "Empleado",
        basePay: 0,
        bonuses: 0,
        deductions: 0,
        netPay: 0,
        status: "PENDIENTE",
        paidAt: null,
        paymentMethod: null,
        notes: "",
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setIsAddEmployeeModalOpen(false);
    } catch (error) {
      console.error("Error adding employee to payroll:", error);
    }
  };

  const handleUpdateEntry = async (entryId: string, fields: Partial<PayrollEntry>) => {
    try {
      const entry = entries.find(e => e.id === entryId);
      if (!entry) return;

      const basePay = fields.basePay !== undefined ? fields.basePay : entry.basePay;
      const bonuses = fields.bonuses !== undefined ? fields.bonuses : entry.bonuses;
      const deductions = fields.deductions !== undefined ? fields.deductions : entry.deductions;
      const netPay = basePay + bonuses - deductions;

      await runTransaction(db, async (transaction) => {
        transaction.update(doc(db, "payrollEntries", entryId), {
          ...fields,
          netPay,
          updatedAt: serverTimestamp()
        });
      });
    } catch (error) {
      console.error("Error updating payroll entry:", error);
    }
  };

  const handlePayEntry = async () => {
    if (!selectedEntry || !periodId || !auth.currentUser) return;
    setPaying(true);

    try {
      await runTransaction(db, async (transaction) => {
        // 1. Check if already paid
        const entryRef = doc(db, "payrollEntries", selectedEntry.id);
        const entrySnap = await transaction.get(entryRef);
        if (entrySnap.data()?.status === "PAGADO") {
          throw new Error("Esta entrada ya ha sido pagada");
        }

        // 2. Check if expense already exists for this entry
        const expenseQuery = query(
          collection(db, "expenses"), 
          where("source.entryId", "==", selectedEntry.id)
        );
        // Note: Can't use query in transaction easily for collection check, 
        // but we can assume the source field will prevent logical duplicates if we check it.
        // For simplicity and safety in this MVP, we just proceed as the transaction handles the entry status.

        // 3. Update Payroll Entry
        transaction.update(entryRef, {
          status: "PAGADO",
          paidAt: serverTimestamp(),
          paymentMethod: payForm.paymentMethod,
          updatedAt: serverTimestamp()
        });

        // 4. Create Expense
        const expenseRef = doc(collection(db, "expenses"));
        transaction.set(expenseRef, {
          dateKey: getDateKey(),
          date: serverTimestamp(),
          categoryId: "NOMINA",
          categoryName: "Nómina",
          vendor: selectedEntry.employeeName,
          amount: selectedEntry.netPay,
          paymentMethod: payForm.paymentMethod === "OTRO" ? "EFECTIVO" : payForm.paymentMethod,
          status: "APROBADO",
          notes: `Pago nómina periodo ${period?.periodType} (${format(period!.startDate.toDate(), "dd/MM")} - ${format(period!.endDate.toDate(), "dd/MM")})`,
          source: {
            type: "PAYROLL_ENTRY",
            entryId: selectedEntry.id,
            periodId: periodId
          },
          createdBy: auth.currentUser!.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      setIsPayModalOpen(false);
      setSelectedEntry(null);
    } catch (error: any) {
      console.error("Error paying payroll entry:", error);
      alert(error.message || "Error al procesar el pago");
    } finally {
      setPaying(false);
    }
  };

  const handleDeductDebt = async () => {
    if (!debtForm.debtId || !selectedEntry || !auth.currentUser) return;
    setPaying(true);

    try {
      await runTransaction(db, async (transaction) => {
        const debtRef = doc(db, "employeeDebts", debtForm.debtId);
        const debtSnap = await transaction.get(debtRef);
        
        if (!debtSnap.exists()) throw new Error("Deuda no encontrada");
        const debtData = debtSnap.data() as EmployeeDebt;
        
        const newBalance = debtData.balance - debtForm.amount;
        const newStatus = newBalance <= 0 ? "SALDADA" : "ACTIVA";

        // 1. Update Debt Balance
        transaction.update(debtRef, {
          balance: Math.max(0, newBalance),
          status: newStatus,
          updatedAt: serverTimestamp()
        });

        // 2. Create Debt Payment
        const paymentRef = doc(collection(db, "debtPayments"));
        transaction.set(paymentRef, {
          debtId: debtForm.debtId,
          employeeUid: selectedEntry.employeeUid,
          amount: debtForm.amount,
          date: serverTimestamp(),
          method: "DESCUENTO_NOMINA",
          periodId: periodId,
          notes: `Descuento automático de nómina. ${debtForm.notes}`,
          createdBy: auth.currentUser!.uid,
          createdAt: serverTimestamp()
        });

        // 3. Update Payroll Entry Deductions
        const entryRef = doc(db, "payrollEntries", selectedEntry.id);
        const entrySnap = await transaction.get(entryRef);
        const entryData = entrySnap.data() as PayrollEntry;
        
        const newDeductions = entryData.deductions + debtForm.amount;
        const newNetPay = entryData.basePay + entryData.bonuses - newDeductions;

        transaction.update(entryRef, {
          deductions: newDeductions,
          netPay: newNetPay,
          updatedAt: serverTimestamp()
        });
      });

      setIsDebtModalOpen(false);
      setDebtForm({ debtId: "", amount: 0, notes: "" });
    } catch (error: any) {
      console.error("Error deducting debt:", error);
      alert(error.message || "Error al procesar el descuento");
    } finally {
      setPaying(false);
    }
  };

  const openPayModal = (entry: PayrollEntry) => {
    setSelectedEntry(entry);
    setIsPayModalOpen(true);
  };

  const openDebtModal = (entry: PayrollEntry) => {
    setSelectedEntry(entry);
    const employeeDebts = activeDebts.filter(d => d.employeeUid === entry.employeeUid);
    setSelectedEmployeeDebts(employeeDebts);
    setIsDebtModalOpen(true);
  };

  if (loading || !period) {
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
        <div className="flex items-center gap-6">
          <Link to="/admin/payroll/periods" className="p-4 bg-white border border-gray-100 rounded-2xl text-gray-400 hover:text-[#141414] hover:border-[#141414] transition-all shadow-sm group">
            <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Detalle Nómina</h1>
              <span className={cn(
                "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                period.status === 'CERRADO' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-[#F27D26]'
              )}>
                {period.status}
              </span>
            </div>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px]">
              {period.periodType} • {format(period.startDate.toDate(), "dd MMM", { locale: es })} - {format(period.endDate.toDate(), "dd MMM yyyy", { locale: es })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Button 
            onClick={() => setIsAddEmployeeModalOpen(true)} 
            variant="ghost" 
            className="rounded-[24px] h-16 px-8 font-black uppercase tracking-widest text-xs border border-gray-100 bg-white"
          >
            <Plus size={20} className="mr-3" /> Agregar Empleado
          </Button>
        </div>
      </header>

      {/* Entries List */}
      <div className="space-y-6">
        {entries.map((entry) => (
          <PayrollEntryCard 
            key={entry.id} 
            entry={entry} 
            onUpdate={handleUpdateEntry}
            onPay={() => openPayModal(entry)}
            onDeduct={() => openDebtModal(entry)}
            isClosed={period.status === 'CERRADO'}
          />
        ))}

        {entries.length === 0 && (
          <div className="py-40 text-center bg-white rounded-[64px] border-4 border-dashed border-gray-50">
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                <Users size={48} />
              </div>
              <div className="space-y-2">
                <p className="text-gray-400 font-black uppercase tracking-[0.3em]">No hay empleados en esta nómina</p>
                <p className="text-sm text-gray-300 font-bold">Agrega empleados para empezar a liquidar sus pagos</p>
              </div>
              <Button onClick={() => setIsAddEmployeeModalOpen(true)} className="mt-4 rounded-full px-8 font-black uppercase tracking-widest text-xs">
                Agregar Empleado
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      <AnimatePresence>
        {isAddEmployeeModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddEmployeeModalOpen(false)}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-md rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-10 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-2xl font-black text-[#141414] tracking-tighter">Agregar Empleado</h2>
                <button onClick={() => setIsAddEmployeeModalOpen(false)} className="p-3 hover:bg-gray-100 rounded-2xl transition-all text-gray-400">
                  <X size={24} />
                </button>
              </header>
              <div className="p-10 max-h-[60vh] overflow-y-auto space-y-4">
                {employees.map(emp => (
                  <button
                    key={emp.uid}
                    onClick={() => handleAddEmployee(emp)}
                    className="w-full flex items-center justify-between p-6 bg-gray-50 hover:bg-[#141414] hover:text-white rounded-3xl transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center font-black text-[#F27D26] group-hover:bg-white/10">
                        {emp.displayName?.charAt(0) || "E"}
                      </div>
                      <div className="text-left">
                        <p className="font-black tracking-tight">{emp.displayName}</p>
                        <p className="text-[10px] font-black uppercase tracking-widest opacity-50">{emp.area || "Sin área"}</p>
                      </div>
                    </div>
                    <Plus size={20} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
                {employees.length === 0 && (
                  <p className="text-center text-gray-400 py-10 font-bold">No hay empleados registrados</p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Pay Modal */}
      <AnimatePresence>
        {isPayModalOpen && selectedEntry && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPayModalOpen(false)}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-md rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-10 border-b border-gray-100">
                <h2 className="text-3xl font-black text-[#141414] tracking-tighter">Confirmar Pago</h2>
                <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">
                  {selectedEntry.employeeName} • {formatCurrency(selectedEntry.netPay)}
                </p>
              </header>
              <div className="p-10 space-y-8">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Método de Pago</label>
                  <div className="grid grid-cols-2 gap-4">
                    {(['EFECTIVO', 'NEQUI', 'DAVIPLATA', 'OTRO'] as const).map((method) => (
                      <button
                        key={method}
                        onClick={() => setPayForm({ ...payForm, paymentMethod: method })}
                        className={cn(
                          "py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.1em] transition-all",
                          payForm.paymentMethod === method 
                            ? "bg-[#141414] text-white shadow-xl" 
                            : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                        )}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <Button variant="ghost" onClick={() => setIsPayModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs">
                    Cancelar
                  </Button>
                  <Button onClick={handlePayEntry} isLoading={paying} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                    Procesar Pago
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Debt Deduction Modal */}
      <AnimatePresence>
        {isDebtModalOpen && selectedEntry && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDebtModalOpen(false)}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-md rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-10 border-b border-gray-100">
                <h2 className="text-3xl font-black text-[#141414] tracking-tighter">Descontar Deuda</h2>
                <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">
                  Empleado: {selectedEntry.employeeName}
                </p>
              </header>
              <div className="p-10 space-y-8">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Seleccionar Deuda Activa</label>
                  <div className="space-y-3">
                    {selectedEmployeeDebts.map(debt => (
                      <button
                        key={debt.id}
                        onClick={() => setDebtForm({ ...debtForm, debtId: debt.id, amount: Math.min(debt.balance, selectedEntry.netPay) })}
                        className={cn(
                          "w-full p-6 rounded-3xl border-2 transition-all text-left group",
                          debtForm.debtId === debt.id 
                            ? "bg-[#141414] border-[#141414] text-white" 
                            : "bg-gray-50 border-transparent hover:border-gray-200"
                        )}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-black tracking-tight">{debt.reason}</p>
                            <p className={cn("text-[10px] font-black uppercase tracking-widest", debtForm.debtId === debt.id ? "text-gray-400" : "text-gray-400")}>
                              Saldo: {formatCurrency(debt.balance)}
                            </p>
                          </div>
                          {debtForm.debtId === debt.id && <CheckCircle2 size={20} className="text-[#F27D26]" />}
                        </div>
                      </button>
                    ))}
                    {selectedEmployeeDebts.length === 0 && (
                      <div className="p-10 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-100">
                        <AlertCircle size={32} className="mx-auto text-gray-200 mb-2" />
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Sin deudas activas</p>
                      </div>
                    )}
                  </div>
                </div>

                {debtForm.debtId && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-top-4">
                    <div className="space-y-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Monto a Descontar</label>
                      <input
                        type="number"
                        value={debtForm.amount}
                        onChange={(e) => setDebtForm({ ...debtForm, amount: Number(e.target.value) })}
                        className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                      />
                    </div>
                    <div className="space-y-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Notas</label>
                      <input
                        type="text"
                        value={debtForm.notes}
                        onChange={(e) => setDebtForm({ ...debtForm, notes: e.target.value })}
                        placeholder="Ej: Abono quincena 1"
                        className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-4 pt-4">
                  <Button variant="ghost" onClick={() => setIsDebtModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs">
                    Cancelar
                  </Button>
                  <Button 
                    onClick={handleDeductDebt} 
                    isLoading={paying} 
                    disabled={!debtForm.debtId || debtForm.amount <= 0}
                    className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20"
                  >
                    Aplicar Descuento
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const PayrollEntryCard: React.FC<{ 
  entry: PayrollEntry, 
  onUpdate: (id: string, fields: Partial<PayrollEntry>) => void,
  onPay: () => void,
  onDeduct: () => void,
  isClosed: boolean
}> = ({ entry, onUpdate, onPay, onDeduct, isClosed }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [localValues, setLocalValues] = useState({
    basePay: entry.basePay,
    bonuses: entry.bonuses,
    deductions: entry.deductions
  });

  // Sync local state when entry changes (e.g. from other updates)
  useEffect(() => {
    setLocalValues({
      basePay: entry.basePay,
      bonuses: entry.bonuses,
      deductions: entry.deductions
    });
  }, [entry.basePay, entry.bonuses, entry.deductions]);

  const handleBlur = (field: keyof typeof localValues) => {
    if (localValues[field] !== entry[field]) {
      onUpdate(entry.id, { [field]: localValues[field] });
    }
  };

  return (
    <div className={cn(
      "bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden transition-all duration-500",
      isExpanded ? "shadow-2xl border-gray-200" : "hover:shadow-md"
    )}>
      <div className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className={cn(
            "w-16 h-16 rounded-[24px] flex items-center justify-center transition-all duration-500",
            entry.status === 'PAGADO' ? 'bg-emerald-50 text-emerald-500' : 'bg-orange-50 text-[#F27D26]'
          )}>
            {entry.status === 'PAGADO' ? <CheckCircle2 size={28} /> : <Banknote size={28} />}
          </div>
          <div>
            <h3 className="text-xl font-black text-[#141414] tracking-tight">{entry.employeeName}</h3>
            <div className="flex items-center gap-3">
              <span className={cn(
                "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                entry.status === 'PAGADO' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-[#F27D26]'
              )}>
                {entry.status}
              </span>
              {entry.paidAt && (
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  Pagado: {entry.paidAt ? format(entry.paidAt.toDate(), "dd/MM/yyyy HH:mm") : "Procesando..."}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-8">
          <div className="text-right">
            <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Neto a Pagar</p>
            <p className="text-3xl font-black text-[#141414] tracking-tighter">{formatCurrency(entry.netPay)}</p>
          </div>
          <div className="flex gap-2">
            {entry.status === 'PENDIENTE' && !isClosed && (
              <>
                <button 
                  onClick={onDeduct}
                  className="p-4 bg-rose-50 text-rose-500 rounded-2xl hover:bg-rose-500 hover:text-white transition-all"
                  title="Descontar Deuda"
                >
                  <CreditCard size={20} />
                </button>
                <button 
                  onClick={onPay}
                  className="p-4 bg-[#141414] text-white rounded-2xl hover:bg-[#F27D26] transition-all"
                  title="Marcar como Pagado"
                >
                  <Banknote size={20} />
                </button>
              </>
            )}
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-4 bg-gray-50 text-gray-400 rounded-2xl hover:bg-gray-100 hover:text-[#141414] transition-all"
            >
              {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-gray-50 bg-gray-50/30 p-10"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              <div className="space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Salario Base</label>
                <div className="relative group">
                  <Banknote className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#F27D26] transition-colors" size={20} />
                  <input
                    type="number"
                    disabled={entry.status === 'PAGADO' || isClosed}
                    value={localValues.basePay}
                    onChange={(e) => setLocalValues({ ...localValues, basePay: Number(e.target.value) })}
                    onBlur={() => handleBlur('basePay')}
                    className="w-full pl-14 pr-6 py-5 bg-white border border-transparent rounded-[24px] text-sm font-black focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none disabled:opacity-50 shadow-sm"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Bonificaciones</label>
                <div className="relative group">
                  <TrendingDown className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-emerald-500 transition-colors rotate-180" size={20} />
                  <input
                    type="number"
                    disabled={entry.status === 'PAGADO' || isClosed}
                    value={localValues.bonuses}
                    onChange={(e) => setLocalValues({ ...localValues, bonuses: Number(e.target.value) })}
                    onBlur={() => handleBlur('bonuses')}
                    className="w-full pl-14 pr-6 py-5 bg-white border border-transparent rounded-[24px] text-sm font-black focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all outline-none disabled:opacity-50 shadow-sm"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Deducciones</label>
                <div className="relative group">
                  <TrendingDown className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-rose-500 transition-colors" size={20} />
                  <input
                    type="number"
                    disabled={entry.status === 'PAGADO' || isClosed}
                    value={localValues.deductions}
                    onChange={(e) => setLocalValues({ ...localValues, deductions: Number(e.target.value) })}
                    onBlur={() => handleBlur('deductions')}
                    className="w-full pl-14 pr-6 py-5 bg-white border border-transparent rounded-[24px] text-sm font-black focus:border-rose-500 focus:ring-4 focus:ring-rose-500/5 transition-all outline-none disabled:opacity-50 shadow-sm"
                  />
                </div>
              </div>
            </div>
            <div className="mt-10 p-6 bg-white rounded-3xl border border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-gray-50 text-gray-400 rounded-2xl">
                  <AlertCircle size={20} />
                </div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Cálculo: Base + Bonos - Deducciones</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Total Liquidado</p>
                <p className="text-2xl font-black text-[#141414] tracking-tighter">{formatCurrency(entry.netPay)}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
