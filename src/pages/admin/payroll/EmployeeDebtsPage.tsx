import React, { useState, useEffect, useMemo } from "react";
import { 
  collection, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  serverTimestamp, 
  Timestamp,
  runTransaction,
  doc
} from "firebase/firestore";
import { db, auth } from "../../../firebase";
import { EmployeeDebt, DebtPayment, UserProfile, PaymentMethod } from "../../../types";
import { 
  CreditCard, 
  Plus, 
  ArrowLeft, 
  Search, 
  Filter, 
  TrendingDown, 
  CheckCircle2, 
  Clock, 
  X, 
  Save, 
  History,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Banknote
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { Button } from "../../../components/Button";
import { formatCurrency, parseLocalDate } from "../../../utils/finance";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../../utils/cn";

export const EmployeeDebtsPage: React.FC = () => {
  const [debts, setDebts] = useState<EmployeeDebt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<EmployeeDebt | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterEmployee, setFilterEmployee] = useState<string>("ALL");

  const [debtForm, setDebtForm] = useState({
    employeeUid: "",
    type: "PRESTAMO" as "PRESTAMO" | "DEUDA",
    reason: "",
    principal: 0,
    startDate: format(new Date(), "yyyy-MM-dd"),
    dueDate: "",
    notes: ""
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    method: "EFECTIVO" as PaymentMethod | "OTRO",
    notes: ""
  });

  useEffect(() => {
    const unsubDebts = onSnapshot(
      query(collection(db, "employeeDebts"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setDebts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeDebt)));
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching debts:", error);
        setLoading(false);
      }
    );

    const unsubPayments = onSnapshot(
      query(collection(db, "debtPayments"), orderBy("date", "desc")),
      (snapshot) => {
        setPayments(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as DebtPayment)));
      }
    );

    const unsubEmployees = onSnapshot(
      query(collection(db, "users"), where("role", "==", "EMPLOYEE")),
      (snapshot) => {
        setEmployees(snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      }
    );

    return () => {
      unsubDebts();
      unsubPayments();
      unsubEmployees();
    };
  }, []);

  const filteredDebts = useMemo(() => {
    if (filterEmployee === "ALL") return debts;
    return debts.filter(d => d.employeeUid === filterEmployee);
  }, [debts, filterEmployee]);

  const totalBalance = useMemo(() => {
    return filteredDebts
      .filter(d => d.status === "ACTIVA")
      .reduce((acc, d) => acc + d.balance, 0);
  }, [filteredDebts]);

  const handleCreateDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);

    const employee = employees.find(emp => emp.uid === debtForm.employeeUid);
    if (!employee) return;

    try {
      await addDoc(collection(db, "employeeDebts"), {
        employeeUid: debtForm.employeeUid,
        employeeName: employee.displayName || "Empleado",
        type: debtForm.type,
        reason: debtForm.reason,
        principal: debtForm.principal,
        balance: debtForm.principal,
        status: "ACTIVA",
        startDate: Timestamp.fromDate(parseLocalDate(debtForm.startDate)),
        dueDate: debtForm.dueDate ? Timestamp.fromDate(parseLocalDate(debtForm.dueDate)) : null,
        notes: debtForm.notes,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setIsDebtModalOpen(false);
      setDebtForm({
        employeeUid: "",
        type: "PRESTAMO",
        reason: "",
        principal: 0,
        startDate: format(new Date(), "yyyy-MM-dd"),
        dueDate: "",
        notes: ""
      });
    } catch (error) {
      console.error("Error creating debt:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebt || !auth.currentUser) return;
    setSaving(true);

    try {
      await runTransaction(db, async (transaction) => {
        const debtRef = doc(db, "employeeDebts", selectedDebt.id);
        const debtSnap = await transaction.get(debtRef);
        
        if (!debtSnap.exists()) throw new Error("Deuda no encontrada");
        const debtData = debtSnap.data() as EmployeeDebt;
        
        const newBalance = debtData.balance - paymentForm.amount;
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
          debtId: selectedDebt.id,
          employeeUid: selectedDebt.employeeUid,
          amount: paymentForm.amount,
          date: serverTimestamp(),
          method: paymentForm.method,
          periodId: null,
          notes: paymentForm.notes,
          createdBy: auth.currentUser!.uid,
          createdAt: serverTimestamp()
        });
      });

      setIsPaymentModalOpen(false);
      setSelectedDebt(null);
      setPaymentForm({ amount: 0, method: "EFECTIVO", notes: "" });
    } catch (error) {
      console.error("Error registering payment:", error);
      alert("Error al registrar el abono");
    } finally {
      setSaving(false);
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

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10 pb-24 max-w-[1400px] mx-auto"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8 py-6">
        <div className="flex items-center gap-6">
          <Link to="/admin/payroll" className="p-4 bg-white border border-gray-100 rounded-2xl text-gray-400 hover:text-[#141414] hover:border-[#141414] transition-all shadow-sm group">
            <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div>
            <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Deudas</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Préstamos y saldos de empleados</p>
          </div>
        </div>
        <Button onClick={() => setIsDebtModalOpen(true)} className="rounded-[24px] h-16 px-10 shadow-2xl shadow-[#F27D26]/20 text-xs font-black uppercase tracking-widest">
          <Plus size={20} className="mr-3" /> Registrar Deuda
        </Button>
      </header>

      {/* Filters & Summary */}
      <div className="flex flex-col md:flex-row gap-6 items-end">
        <div className="flex-1 space-y-4">
          <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Filtrar por Empleado</label>
          <div className="relative group">
            <Filter className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#F27D26] transition-colors" size={20} />
            <select
              value={filterEmployee}
              onChange={(e) => setFilterEmployee(e.target.value)}
              className="w-full pl-14 pr-6 py-5 bg-white border border-gray-100 rounded-[24px] text-sm font-black focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none appearance-none shadow-sm"
            >
              <option value="ALL">Todos los empleados</option>
              {employees.map(emp => (
                <option key={emp.uid} value={emp.uid}>{emp.displayName}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="bg-[#141414] p-8 rounded-[40px] text-white shadow-2xl shadow-black/20 min-w-[300px]">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Saldo Total Pendiente</p>
          <p className="text-4xl font-black tracking-tighter text-[#F27D26]">{formatCurrency(totalBalance)}</p>
        </div>
      </div>

      {/* Debts List */}
      <div className="space-y-6">
        {filteredDebts.map((debt) => (
          <DebtCard 
            key={debt.id} 
            debt={debt} 
            payments={payments.filter(p => p.debtId === debt.id)}
            onPay={() => {
              setSelectedDebt(debt);
              setIsPaymentModalOpen(true);
            }}
          />
        ))}

        {filteredDebts.length === 0 && (
          <div className="py-40 text-center bg-white rounded-[64px] border-4 border-dashed border-gray-50">
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                <CreditCard size={48} />
              </div>
              <div className="space-y-2">
                <p className="text-gray-400 font-black uppercase tracking-[0.3em]">No hay deudas registradas</p>
                <p className="text-sm text-gray-300 font-bold">Registra préstamos o deudas para llevar el control</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal - Create Debt */}
      <AnimatePresence>
        {isDebtModalOpen && (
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
              className="bg-white w-full max-w-xl rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-10 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-3xl font-black text-[#141414] tracking-tighter">Registrar Deuda</h2>
                <button onClick={() => setIsDebtModalOpen(false)} className="p-3 hover:bg-gray-100 rounded-2xl transition-all text-gray-400">
                  <X size={24} />
                </button>
              </header>
              <form onSubmit={handleCreateDebt} className="p-10 space-y-8 overflow-y-auto max-h-[70vh]">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Empleado</label>
                  <select
                    required
                    value={debtForm.employeeUid}
                    onChange={(e) => setDebtForm({ ...debtForm, employeeUid: e.target.value })}
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                  >
                    <option value="">Seleccionar empleado...</option>
                    {employees.map(emp => (
                      <option key={emp.uid} value={emp.uid}>{emp.displayName}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Tipo</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['PRESTAMO', 'DEUDA'] as const).map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setDebtForm({ ...debtForm, type })}
                          className={cn(
                            "py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.1em] transition-all",
                            debtForm.type === type 
                              ? "bg-[#141414] text-white shadow-xl" 
                              : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                          )}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Monto Principal</label>
                    <input
                      type="number"
                      required
                      value={debtForm.principal}
                      onChange={(e) => setDebtForm({ ...debtForm, principal: Number(e.target.value) })}
                      className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Motivo / Razón</label>
                  <input
                    type="text"
                    required
                    value={debtForm.reason}
                    onChange={(e) => setDebtForm({ ...debtForm, reason: e.target.value })}
                    placeholder="Ej: Adelanto de quincena, Daño de equipo..."
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Fecha Inicio</label>
                    <input
                      type="date"
                      required
                      value={debtForm.startDate}
                      onChange={(e) => setDebtForm({ ...debtForm, startDate: e.target.value })}
                      className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                    />
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Fecha Vencimiento (Opcional)</label>
                    <input
                      type="date"
                      value={debtForm.dueDate}
                      onChange={(e) => setDebtForm({ ...debtForm, dueDate: e.target.value })}
                      className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Notas Adicionales</label>
                  <textarea
                    value={debtForm.notes}
                    onChange={(e) => setDebtForm({ ...debtForm, notes: e.target.value })}
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none h-24 resize-none"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <Button variant="ghost" onClick={() => setIsDebtModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs">
                    Cancelar
                  </Button>
                  <Button type="submit" isLoading={saving} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                    <Save size={20} className="mr-2" /> Guardar Deuda
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal - Register Payment */}
      <AnimatePresence>
        {isPaymentModalOpen && selectedDebt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPaymentModalOpen(false)}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-md rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-10 border-b border-gray-100">
                <h2 className="text-3xl font-black text-[#141414] tracking-tighter">Registrar Abono</h2>
                <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">
                  {selectedDebt.employeeName} • Saldo: {formatCurrency(selectedDebt.balance)}
                </p>
              </header>
              <form onSubmit={handleRegisterPayment} className="p-10 space-y-8">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Monto del Abono</label>
                  <input
                    type="number"
                    required
                    max={selectedDebt.balance}
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                  />
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Método de Pago</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['EFECTIVO', 'TRANSFERENCIA', 'OTRO'] as const).map(method => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentForm({ ...paymentForm, method: method === 'TRANSFERENCIA' ? 'NEQUI' : method as any })}
                        className={cn(
                          "py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.1em] transition-all",
                          (paymentForm.method === method || (method === 'TRANSFERENCIA' && (paymentForm.method === 'NEQUI' || paymentForm.method === 'DAVIPLATA')))
                            ? "bg-[#141414] text-white shadow-xl" 
                            : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                        )}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Notas</label>
                  <input
                    type="text"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    placeholder="Ej: Abono en efectivo..."
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <Button variant="ghost" onClick={() => setIsPaymentModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs">
                    Cancelar
                  </Button>
                  <Button type="submit" isLoading={saving} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                    Registrar Abono
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const DebtCard: React.FC<{ debt: EmployeeDebt, payments: DebtPayment[], onPay: () => void }> = ({ debt, payments, onPay }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      "bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden transition-all duration-500",
      isExpanded ? "shadow-2xl border-gray-200" : "hover:shadow-md"
    )}>
      <div className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className={cn(
            "w-16 h-16 rounded-[24px] flex items-center justify-center transition-all duration-500",
            debt.status === 'SALDADA' ? 'bg-emerald-50 text-emerald-500' : 'bg-orange-50 text-[#F27D26]'
          )}>
            {debt.status === 'SALDADA' ? <CheckCircle2 size={28} /> : <CreditCard size={28} />}
          </div>
          <div>
            <h3 className="text-xl font-black text-[#141414] tracking-tight">{debt.employeeName}</h3>
            <div className="flex items-center gap-3">
              <span className={cn(
                "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                debt.status === 'SALDADA' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-[#F27D26]'
              )}>
                {debt.status}
              </span>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                {debt.type} • {debt.reason}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-8">
          <div className="text-right">
            <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Saldo Pendiente</p>
            <p className="text-3xl font-black text-[#141414] tracking-tighter">{formatCurrency(debt.balance)}</p>
          </div>
          <div className="flex gap-2">
            {debt.status === 'ACTIVA' && (
              <button 
                onClick={onPay}
                className="p-4 bg-[#141414] text-white rounded-2xl hover:bg-[#F27D26] transition-all"
                title="Registrar Abono"
              >
                <Banknote size={20} />
              </button>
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
              <div className="p-6 bg-white rounded-3xl border border-gray-100">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Monto Inicial</p>
                <p className="text-xl font-black text-[#141414]">{formatCurrency(debt.principal)}</p>
              </div>
              <div className="p-6 bg-white rounded-3xl border border-gray-100">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Fecha Inicio</p>
                <p className="text-xl font-black text-[#141414]">{format(debt.startDate.toDate(), "dd MMM yyyy", { locale: es })}</p>
              </div>
              <div className="p-6 bg-white rounded-3xl border border-gray-100">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Vencimiento</p>
                <p className="text-xl font-black text-[#141414]">{debt.dueDate ? format(debt.dueDate.toDate(), "dd MMM yyyy", { locale: es }) : "N/A"}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 mb-4">
                <History size={18} className="text-gray-400" />
                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Historial de Abonos</h4>
              </div>
              <div className="space-y-3">
                {payments.map(payment => (
                  <div key={payment.id} className="flex items-center justify-between p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-emerald-50 text-emerald-500 rounded-xl">
                        <TrendingDown size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#141414]">{formatCurrency(payment.amount)}</p>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          {payment.method} • {payment.date ? format(payment.date.toDate(), "dd/MM/yyyy HH:mm") : "Procesando..."}
                        </p>
                      </div>
                    </div>
                    {payment.notes && (
                      <p className="text-[10px] font-black text-gray-300 italic">"{payment.notes}"</p>
                    )}
                  </div>
                ))}
                {payments.length === 0 && (
                  <p className="text-center py-6 text-gray-300 text-xs font-bold uppercase tracking-widest">No hay abonos registrados</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
