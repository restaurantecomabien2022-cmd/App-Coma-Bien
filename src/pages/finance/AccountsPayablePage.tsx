import React, { useState, useEffect, useMemo } from "react";
import { collection, onSnapshot, query, orderBy, addDoc, updateDoc, deleteDoc, doc, Timestamp, serverTimestamp } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { AccountPayable } from "../../types";
import { formatCurrency, uploadReceipt, parseLocalDate } from "../../utils/finance";
import { 
  Plus, 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  X, 
  AlertCircle,
  CheckCircle2,
  Calendar as CalendarIcon,
  CreditCard,
  User,
  Upload,
  FileText,
  ExternalLink,
  ArrowLeft,
  ChevronRight,
  Receipt,
  MoreVertical,
  DollarSign
} from "lucide-react";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { Input } from "../../components/Input";
import { Card } from "../../components/Card";
import { cn } from "../../utils/cn";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { useUserProfile } from "../../hooks/useAuth";

export const AccountsPayablePage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  // Form State
  const [form, setForm] = useState({
    vendor: "",
    amount: 0,
    dueDate: new Date().toISOString().split('T')[0],
    notes: "",
    status: "PENDIENTE" as "PENDIENTE" | "PAGADO",
    paymentMethod: null as string | null,
    receiptUrl: null as string | null
  });

  useEffect(() => {
    if (!profile) return;

    const isAdmin = profile.role === "ADMIN" || profile.role === "MANAGER";
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, "accountsPayable"), orderBy("dueDate", "asc"));
    const unsubscribe = onSnapshot(
      q, 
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
    return unsubscribe;
  }, [profile]);

  const filteredPayables = useMemo(() => {
    const now = new Date();
    const monthRange = { start: startOfMonth(now), end: endOfMonth(now) };

    return payables.filter(p => {
      const date = parseLocalDate(p.dueDate);
      const isInMonth = isWithinInterval(date, monthRange);
      const matchesSearch = p.vendor.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           p.notes.toLowerCase().includes(searchTerm.toLowerCase());
      
      return (showHistory || isInMonth) && matchesSearch;
    });
  }, [payables, searchTerm, showHistory]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const url = await uploadReceipt(file, 'payables');
      setForm(prev => ({ ...prev, receiptUrl: url }));
    } catch (error) {
      console.error("Error uploading receipt:", error);
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (p: AccountPayable) => {
    setEditingId(p.id);
    setForm({
      vendor: p.vendor,
      amount: p.amount,
      dueDate: format(p.dueDate.toDate(), "yyyy-MM-dd"),
      notes: p.notes,
      status: p.status,
      paymentMethod: p.paymentMethod,
      receiptUrl: p.receiptUrl
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("¿Estás seguro de eliminar esta cuenta?")) return;
    try {
      await deleteDoc(doc(db, "accountsPayable", id));
    } catch (err) {
      console.error("Error deleting payable:", err);
    }
  };

  const handleMarkAsPaid = async (p: AccountPayable) => {
    if (!window.confirm("¿Marcar esta cuenta como PAGADA?")) return;
    try {
      await updateDoc(doc(db, "accountsPayable", p.id), {
        status: "PAGADO",
        paidAt: serverTimestamp(),
        paymentMethod: "EFECTIVO",
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error("Error updating payable:", err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);

    const data = {
      vendor: form.vendor,
      amount: form.amount,
      dueDate: Timestamp.fromDate(parseLocalDate(form.dueDate)),
      notes: form.notes,
      status: form.status,
      paymentMethod: form.paymentMethod,
      receiptUrl: form.receiptUrl,
      updatedAt: serverTimestamp()
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "accountsPayable", editingId), data);
      } else {
        await addDoc(collection(db, "accountsPayable"), {
          ...data,
          createdBy: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          paidAt: form.status === "PAGADO" ? serverTimestamp() : null
        });
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Error saving payable:", err);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      vendor: "",
      amount: 0,
      dueDate: new Date().toISOString().split('T')[0],
      notes: "",
      status: "PENDIENTE",
      paymentMethod: null,
      receiptUrl: null
    });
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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10 pb-24 max-w-[1200px] mx-auto"
    >
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <Link to="/admin/finance" className="w-14 h-14 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-[#F27D26] hover:border-[#F27D26]/20 transition-all shadow-sm group">
            <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div>
            <h1 className="text-4xl font-black text-[#0F172A] tracking-tighter">Cuentas por Pagar</h1>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-1">Control de pasivos y facturas pendientes</p>
          </div>
        </div>
        <Button onClick={() => { resetForm(); setIsModalOpen(true); }} className="rounded-[24px] h-16 px-8 shadow-xl shadow-[#F27D26]/20 font-black uppercase tracking-widest text-xs">
          <Plus size={20} className="mr-2" /> Nueva Cuenta
        </Button>
      </header>

      {/* Search and Stats Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-2 flex items-center">
          <div className="relative flex-1 group">
            <Search size={20} className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#F27D26] transition-colors" />
            <input 
              type="text"
              placeholder="Buscar por proveedor o notas..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-16 pr-6 py-6 bg-transparent text-sm font-bold outline-none placeholder:text-slate-300"
            />
          </div>
        </Card>
        <Card className="p-6 bg-[#0F172A] text-white flex items-center justify-between overflow-hidden relative">
          <div className="relative z-10">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Total Pendiente</p>
            <h3 className="text-3xl font-black tracking-tighter">
              {formatCurrency(payables.filter(p => p.status === "PENDIENTE").reduce((acc, curr) => acc + curr.amount, 0))}
            </h3>
          </div>
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center relative z-10">
            <AlertCircle size={32} className="text-[#F27D26]" />
          </div>
          <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-[#F27D26]/10 rounded-full blur-3xl" />
        </Card>
      </div>

      {/* Payables List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
              {showHistory ? "HISTORIAL COMPLETO" : "CUENTAS DEL MES ACTUAL"} ({filteredPayables.length})
            </h2>
            {!showHistory && (
              <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">Mostrando solo registros de este mes</p>
            )}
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
            <button className="p-2 text-slate-300 hover:text-slate-600 transition-colors"><Filter size={18} /></button>
          </div>
        </div>

        <div className="grid gap-4">
          <AnimatePresence mode="popLayout">
            {filteredPayables.map((p, index) => (
              <motion.div 
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.05 }}
                key={p.id} 
              >
                <Card 
                  hoverable
                  className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 group"
                >
                  <div className="flex items-center gap-6">
                    <div className={cn(
                      "w-16 h-16 rounded-[24px] flex items-center justify-center transition-all duration-500",
                      p.status === "PAGADO" ? "bg-emerald-50 text-emerald-500" : "bg-rose-50 text-rose-500"
                    )}>
                      {p.status === "PAGADO" ? <CheckCircle2 size={32} /> : <Receipt size={32} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-black text-[#0F172A] tracking-tight group-hover:text-[#F27D26] transition-colors">{p.vendor}</h3>
                        <Badge status={p.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        <div className="flex items-center gap-2">
                          <CalendarIcon size={14} className="text-[#F27D26]" />
                          <span>Vence: {p.dueDate ? format(p.dueDate.toDate(), "d MMM, yyyy", { locale: es }) : "..."}</span>
                        </div>
                        {p.paymentMethod && (
                          <div className="flex items-center gap-2">
                            <CreditCard size={14} className="text-slate-300" />
                            <span>{p.paymentMethod}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <p className="text-2xl font-black text-[#0F172A] tracking-tighter">{formatCurrency(p.amount)}</p>
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Monto Total</p>
                    </div>
                    
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-4 group-hover:translate-x-0">
                      {p.receiptUrl && (
                        <a 
                          href={p.receiptUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="p-3 text-slate-400 hover:text-[#F27D26] hover:bg-[#F27D26]/5 rounded-xl transition-all"
                          title="Ver comprobante"
                        >
                          <ExternalLink size={20} />
                        </a>
                      )}
                      {p.status === "PENDIENTE" && (
                        <button 
                          onClick={() => handleMarkAsPaid(p)} 
                          className="px-6 py-3 bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
                        >
                          Pagar
                        </button>
                      )}
                      <button 
                        onClick={() => handleEdit(p)} 
                        className="p-3 text-slate-400 hover:text-[#F27D26] hover:bg-[#F27D26]/5 rounded-xl transition-all"
                      >
                        <Edit2 size={20} />
                      </button>
                      <button 
                        onClick={() => handleDelete(p.id)} 
                        className="p-3 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredPayables.length === 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-32 text-center space-y-4"
            >
              <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                <Receipt size={48} />
              </div>
              <div>
                <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No se encontraron cuentas</p>
                <p className="text-slate-300 text-[10px] mt-1">Intenta ajustar los términos de búsqueda</p>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-2xl rounded-[48px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative z-10"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-[#F27D26]" />
              
              <header className="p-12 border-b border-slate-50 flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-black text-[#0F172A] tracking-tighter">
                    {editingId ? "Editar Cuenta" : "Nueva Cuenta"}
                  </h2>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Control de deudas y facturas</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 hover:text-[#0F172A] flex items-center justify-center transition-colors">
                  <X size={24} />
                </button>
              </header>

              <form onSubmit={handleSubmit} className="p-12 overflow-y-auto space-y-8 custom-scrollbar">
                <Input 
                  label="Proveedor"
                  required
                  value={form.vendor}
                  onChange={e => setForm({...form, vendor: e.target.value})}
                  placeholder="Nombre de la empresa o persona"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Monto</label>
                    <div className="relative group">
                      <div className="absolute left-6 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 group-focus-within:bg-[#F27D26]/10 group-focus-within:text-[#F27D26] transition-all font-bold">$</div>
                      <input 
                        type="number" step="0.01" min="0" required
                        value={form.amount}
                        onChange={e => setForm({...form, amount: parseFloat(e.target.value) || 0})}
                        className="w-full pl-16 pr-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                      />
                    </div>
                  </div>
                  <Input 
                    label="Fecha de Vencimiento"
                    type="date"
                    required
                    value={form.dueDate}
                    onChange={e => setForm({...form, dueDate: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Estado</label>
                    <select 
                      value={form.status}
                      onChange={e => setForm({...form, status: e.target.value as any})}
                      className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="PENDIENTE">Pendiente</option>
                      <option value="PAGADO">Pagado</option>
                    </select>
                  </div>
                  {form.status === "PAGADO" && (
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Método de Pago</label>
                      <select 
                        value={form.paymentMethod || "EFECTIVO"}
                        onChange={e => setForm({...form, paymentMethod: e.target.value})}
                        className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="EFECTIVO">Efectivo</option>
                        <option value="DAVIPLATA">Daviplata</option>
                        <option value="NEQUI">Nequi</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Notas</label>
                  <textarea 
                    value={form.notes}
                    onChange={e => setForm({...form, notes: e.target.value})}
                    className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-[32px] text-sm font-medium min-h-[120px] focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none resize-none"
                    placeholder="Detalles de la factura, número de orden, etc."
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">Comprobante (Opcional)</label>
                  <div className="flex items-center gap-4">
                    {form.receiptUrl ? (
                      <div className="flex items-center gap-4 p-6 bg-emerald-50 text-emerald-700 rounded-[32px] border border-emerald-100 w-full">
                        <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                          <FileText size={24} />
                        </div>
                        <div className="flex-1">
                          <span className="text-xs font-black uppercase tracking-widest block">Recibo subido</span>
                          <a href={form.receiptUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold underline opacity-70 hover:opacity-100 transition-opacity">Ver archivo</a>
                        </div>
                        <button 
                          type="button"
                          onClick={() => setForm({...form, receiptUrl: null})}
                          className="w-10 h-10 bg-white/50 hover:bg-white rounded-xl flex items-center justify-center transition-colors"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-6 w-full px-6 py-12 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[40px] cursor-pointer hover:bg-white hover:border-[#F27D26]/30 transition-all group">
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-16 h-16 bg-white rounded-[24px] flex items-center justify-center shadow-sm group-hover:scale-110 group-hover:shadow-xl transition-all duration-500">
                            <Upload size={28} className="text-slate-300 group-hover:text-[#F27D26]" />
                          </div>
                          <div className="text-center">
                            <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                              {uploading ? "Subiendo..." : "Subir Recibo o Factura"}
                            </span>
                            <span className="text-[10px] font-bold text-slate-300 mt-1 block">JPG, PNG o PDF</span>
                          </div>
                        </div>
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/*,application/pdf"
                          onChange={handleFileUpload}
                          disabled={uploading}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </form>

              <footer className="p-12 border-t border-slate-50 bg-slate-50/30 flex gap-4">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 h-16 rounded-3xl font-black uppercase tracking-widest text-xs">Cancelar</Button>
                <Button onClick={handleSubmit} isLoading={saving} className="flex-1 h-16 rounded-3xl font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">Guardar Cuenta</Button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
