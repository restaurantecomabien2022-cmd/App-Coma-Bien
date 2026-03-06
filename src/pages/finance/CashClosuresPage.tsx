import React, { useState, useEffect, useMemo } from "react";
import { collection, onSnapshot, query, orderBy, addDoc, updateDoc, deleteDoc, doc, Timestamp, serverTimestamp } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { CashClosure, CashClosureStatus } from "../../types";
import { getDateKey, formatCurrency, calculateExpectedCash, parseLocalDate } from "../../utils/finance";
import { 
  Plus, 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  X, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  ChevronRight,
  Wallet,
  ArrowLeft,
  Calendar as CalendarIcon,
  Info,
  ArrowUpRight,
  ArrowDownRight,
  History,
  LayoutDashboard,
  FileText,
  DollarSign
} from "lucide-react";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { Input } from "../../components/Input";
import { Card } from "../../components/Card";
import { cn } from "../../utils/cn";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { useUserProfile } from "../../hooks/useAuth";

export const CashClosuresPage: React.FC = () => {
  const { profile } = useUserProfile(auth.currentUser?.uid);
  const [closures, setClosures] = useState<CashClosure[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  // Form State
  const [form, setForm] = useState({
    dateKey: getDateKey(),
    period: "DIA" as "DIA" | "TURNO",
    shift: null as "AM" | "PM" | null,
    openingCash: 0,
    sales: { cash: 0, daviplata: 0, nequi: 0 },
    cashOut: { supplies: 0, deliveries: 0, other: 0 },
    countedCash: 0,
    notes: "",
    status: "BORRADOR" as CashClosureStatus
  });

  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;

    const isAdmin = profile.role === "ADMIN" || profile.role === "MANAGER";
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, "cashClosures"), orderBy("dateKey", "desc"));
    const unsubscribe = onSnapshot(
      q, 
      (snapshot) => {
        setClosures(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CashClosure)));
        setLoading(false);
      },
      (error) => {
        if (error.code !== "permission-denied") {
          console.error("Error fetching cashClosures:", error);
        }
        setLoading(false);
        setClosures([]);
      }
    );
    return unsubscribe;
  }, [profile]);

  const expectedCash = useMemo(() => {
    return calculateExpectedCash(form.openingCash, form.sales, form.cashOut);
  }, [form.openingCash, form.sales, form.cashOut]);

  const difference = useMemo(() => {
    return form.countedCash - expectedCash;
  }, [form.countedCash, expectedCash]);

  const filteredClosures = useMemo(() => {
    const now = new Date();
    const monthRange = { start: startOfMonth(now), end: endOfMonth(now) };

    return closures.filter(c => {
      const date = parseLocalDate(c.dateKey);
      const isInMonth = isWithinInterval(date, monthRange);
      const matchesSearch = c.dateKey.includes(searchTerm) || 
                           c.notes.toLowerCase().includes(searchTerm.toLowerCase());
      
      return (showHistory || isInMonth) && matchesSearch;
    });
  }, [closures, searchTerm, showHistory]);

  const handleEdit = (closure: CashClosure) => {
    setEditingId(closure.id);
    setForm({
      dateKey: closure.dateKey,
      period: closure.period,
      shift: closure.shift,
      openingCash: closure.openingCash,
      sales: { ...closure.sales },
      cashOut: { ...closure.cashOut },
      countedCash: closure.countedCash,
      notes: closure.notes,
      status: closure.status
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    console.log("Iniciando proceso de borrado para ID:", id);
    setItemToDelete(id);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    
    console.log("Confirmando borrado para ID:", itemToDelete);
    console.log("Perfil actual:", profile);

    if (!profile || (profile.role !== 'ADMIN' && profile.role !== 'MANAGER')) {
      console.warn("Permisos insuficientes para borrar.");
      alert("No tienes permisos para realizar esta acción.");
      setItemToDelete(null);
      return;
    }

    try {
      console.log("Llamando a deleteDoc...");
      await deleteDoc(doc(db, "cashClosures", itemToDelete));
      console.log("Documento borrado exitosamente de Firestore.");
      setItemToDelete(null);
      alert("Cierre eliminado exitosamente.");
    } catch (err: any) {
      console.error("Error al borrar el cierre:", err);
      alert("Error al eliminar el cierre: " + (err.code === 'permission-denied' ? "Permisos insuficientes en la base de datos." : err.message));
      setItemToDelete(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);

    const data = {
      ...form,
      expectedCash,
      difference,
      updatedAt: serverTimestamp(),
      evidence: { photoUrl: null }
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "cashClosures", editingId), data);
      } else {
        await addDoc(collection(db, "cashClosures"), {
          ...data,
          createdBy: auth.currentUser.uid,
          createdAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Error saving closure:", err);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      dateKey: getDateKey(),
      period: "DIA",
      shift: null,
      openingCash: 0,
      sales: { cash: 0, daviplata: 0, nequi: 0 },
      cashOut: { supplies: 0, deliveries: 0, other: 0 },
      countedCash: 0,
      notes: "",
      status: "BORRADOR"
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
            <h1 className="text-4xl font-black text-[#0F172A] tracking-tighter">Cierres de Caja</h1>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-1">Control de ingresos y arqueos diarios</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Card className="p-1 hidden md:flex items-center max-w-xs">
            <div className="relative flex-1 group">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#F27D26] transition-colors" />
              <input 
                type="text"
                placeholder="Buscar cierres..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-transparent text-sm font-bold outline-none placeholder:text-slate-300"
              />
            </div>
          </Card>
          <Button onClick={() => { resetForm(); setIsModalOpen(true); }} className="rounded-[24px] h-16 px-8 shadow-xl shadow-[#F27D26]/20 font-black uppercase tracking-widest text-xs">
            <Plus size={20} className="mr-2" /> Nuevo Cierre
          </Button>
        </div>
      </header>

      {/* Closures List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
              {showHistory ? "HISTORIAL COMPLETO" : "CIERRES DEL MES ACTUAL"} ({filteredClosures.length})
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
            {filteredClosures.map((c, index) => (
              <motion.div 
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.05 }}
                key={c.id} 
              >
                <Card 
                  hoverable
                  className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-8 group"
                >
                  <div className="flex items-center gap-8">
                    <div className="w-20 h-20 bg-slate-50 text-slate-400 rounded-[32px] flex items-center justify-center transition-all duration-500 group-hover:bg-[#F27D26]/10 group-hover:text-[#F27D26] group-hover:scale-110 group-hover:rotate-3">
                      <Wallet size={36} />
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-4">
                        <h3 className="text-3xl font-black text-[#0F172A] tracking-tighter group-hover:text-[#F27D26] transition-colors">{c.dateKey}</h3>
                        <Badge status={c.status} />
                        {c.period === "TURNO" && (
                          <span className="px-4 py-1.5 bg-slate-100 text-slate-500 text-[10px] font-black rounded-full uppercase tracking-widest border border-slate-200">
                            Turno {c.shift}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-10 gap-y-2">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Ventas Totales</span>
                          <span className="text-xl font-black text-[#0F172A] tracking-tighter">
                            {formatCurrency(c.sales.cash + c.sales.daviplata + c.sales.nequi)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Diferencia</span>
                          <span className={cn("text-xl font-black tracking-tighter", c.difference < 0 ? "text-rose-500" : "text-emerald-500")}>
                            {formatCurrency(c.difference)}
                          </span>
                        </div>
                        {c.notes && (
                          <div className="flex flex-col max-w-xs">
                            <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Observaciones</span>
                            <span className="text-xs text-slate-400 font-bold truncate">{c.notes}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 transition-all duration-300">
                    <button 
                      type="button"
                      onClick={() => handleEdit(c)} 
                      className="p-4 text-slate-400 hover:text-[#F27D26] hover:bg-[#F27D26]/5 rounded-2xl transition-all"
                    >
                      <Edit2 size={22} />
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        console.log("Botón de borrar presionado para:", c.id);
                        handleDelete(c.id);
                      }} 
                      className="p-4 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all"
                    >
                      <Trash2 size={22} />
                    </button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredClosures.length === 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-40 text-center space-y-6"
            >
              <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                <Wallet size={48} />
              </div>
              <div>
                <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No se encontraron cierres</p>
                <p className="text-slate-300 text-[10px] mt-1">Inicia un nuevo arqueo de caja para comenzar</p>
              </div>
              <Button variant="ghost" onClick={() => setIsModalOpen(true)} className="rounded-full px-8 font-black uppercase tracking-widest text-[10px]">
                Nuevo Arqueo
              </Button>
            </motion.div>
          )}
        </div>
      </div>

      {/* Modal de Confirmación de Borrado */}
      <AnimatePresence>
        {itemToDelete && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setItemToDelete(null)}
              className="absolute inset-0 bg-[#0F172A]/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden relative z-10 p-10 text-center"
            >
              <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={40} />
              </div>
              <h3 className="text-2xl font-black text-[#0F172A] tracking-tighter mb-2">¿Confirmar eliminación?</h3>
              <p className="text-sm text-slate-500 font-bold mb-8">
                Esta acción es permanente y no se puede deshacer. El registro de cierre de caja será eliminado de la base de datos.
              </p>
              <div className="flex gap-4">
                <Button 
                  variant="ghost" 
                  onClick={() => setItemToDelete(null)} 
                  className="flex-1 h-14 rounded-2xl font-black uppercase tracking-widest text-[10px]"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={confirmDelete} 
                  className="flex-1 h-14 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black uppercase tracking-widest text-[10px] shadow-lg shadow-rose-500/20"
                >
                  Eliminar
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-3xl rounded-[64px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative z-10"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-[#F27D26]" />
              
              <header className="p-12 border-b border-slate-50 flex items-center justify-between bg-white sticky top-0 z-20">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-[#F27D26]/10 rounded-[24px] flex items-center justify-center text-[#F27D26]">
                    <FileText size={32} />
                  </div>
                  <div>
                    <h2 className="text-4xl font-black text-[#0F172A] tracking-tighter">
                      {editingId ? "Editar Arqueo" : "Nuevo Arqueo"}
                    </h2>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Control de flujo de caja diario</p>
                  </div>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 hover:text-[#0F172A] flex items-center justify-center transition-colors">
                  <X size={28} />
                </button>
              </header>

              <form onSubmit={handleSubmit} className="p-12 overflow-y-auto space-y-12 custom-scrollbar flex-1">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <Input 
                    label="Fecha de Operación"
                    type="date"
                    required
                    value={form.dateKey}
                    onChange={e => setForm({...form, dateKey: e.target.value})}
                  />
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-1">Modalidad</label>
                    <select 
                      value={form.period}
                      onChange={e => setForm({...form, period: e.target.value as any, shift: e.target.value === "DIA" ? null : "AM"})}
                      className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value="DIA">Día Completo</option>
                      <option value="TURNO">Por Turno</option>
                    </select>
                  </div>
                  {form.period === "TURNO" && (
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-1">Turno Específico</label>
                      <select 
                        value={form.shift || "AM"}
                        onChange={e => setForm({...form, shift: e.target.value as any})}
                        className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none appearance-none cursor-pointer"
                      >
                        <option value="AM">Mañana (AM)</option>
                        <option value="PM">Tarde/Noche (PM)</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Sales Section */}
                <div className="space-y-8">
                  <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center">
                      <ArrowUpRight size={20} />
                    </div>
                    <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-[#0F172A]">Ingresos por Canal</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <InputField label="Efectivo" value={form.sales.cash} onChange={v => setForm({...form, sales: {...form.sales, cash: v}})} color="emerald" />
                    <InputField label="Daviplata" value={form.sales.daviplata} onChange={v => setForm({...form, sales: {...form.sales, daviplata: v}})} color="rose" />
                    <InputField label="Nequi" value={form.sales.nequi} onChange={v => setForm({...form, sales: {...form.sales, nequi: v}})} color="violet" />
                  </div>
                </div>

                {/* Cash Out Section */}
                <div className="space-y-8">
                  <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                    <div className="w-10 h-10 bg-rose-50 text-rose-500 rounded-xl flex items-center justify-center">
                      <ArrowDownRight size={20} />
                    </div>
                    <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-[#0F172A]">Salidas de Caja (Efectivo)</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <InputField label="Insumos" value={form.cashOut.supplies} onChange={v => setForm({...form, cashOut: {...form.cashOut, supplies: v}})} color="rose" />
                    <InputField label="Domicilios" value={form.cashOut.deliveries} onChange={v => setForm({...form, cashOut: {...form.cashOut, deliveries: v}})} color="rose" />
                    <InputField label="Otros Gastos" value={form.cashOut.other} onChange={v => setForm({...form, cashOut: {...form.cashOut, other: v}})} color="rose" />
                  </div>
                </div>

                {/* Reconciliation Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-6">
                  <div className="p-10 bg-slate-50 rounded-[40px] space-y-8 border border-slate-100">
                    <div className="flex justify-between items-center">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Fondo de Apertura</span>
                        <p className="text-xs text-slate-300 font-bold">Efectivo inicial en caja</p>
                      </div>
                      <div className="relative group">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-black group-focus-within:text-[#0F172A] transition-colors">$</span>
                        <input 
                          type="number" step="0.01" min="0" required
                          value={form.openingCash}
                          onChange={e => setForm({...form, openingCash: parseFloat(e.target.value) || 0})}
                          className="w-40 pl-8 pr-6 py-4 bg-white border border-slate-100 rounded-2xl text-right font-black text-lg focus:border-[#F27D26] outline-none transition-all shadow-sm"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center border-t border-slate-200 pt-8">
                      <div className="space-y-1">
                        <span className="text-sm font-black text-[#0F172A] uppercase tracking-widest">Efectivo Esperado</span>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Cálculo automático</p>
                      </div>
                      <span className="text-4xl font-black text-[#0F172A] tracking-tighter">{formatCurrency(expectedCash)}</span>
                    </div>
                  </div>

                  <div className="p-10 bg-[#0F172A] text-white rounded-[40px] space-y-8 shadow-3xl shadow-black/20 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity duration-700">
                      <Wallet size={120} />
                    </div>
                    <div className="flex justify-between items-center relative z-10">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Efectivo Contado</span>
                        <p className="text-xs text-slate-500 font-bold">Arqueo físico real</p>
                      </div>
                      <div className="relative group/input">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-black group-focus-within/input:text-white transition-colors">$</span>
                        <input 
                          type="number" step="0.01" min="0" required
                          value={form.countedCash}
                          onChange={e => setForm({...form, countedCash: parseFloat(e.target.value) || 0})}
                          className="w-40 pl-8 pr-6 py-4 bg-white/10 border border-white/10 rounded-2xl text-right font-black text-lg text-white focus:bg-white/20 outline-none transition-all"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center border-t border-white/10 pt-8 relative z-10">
                      <div className="space-y-1">
                        <span className="text-sm font-black uppercase tracking-widest">Diferencia Final</span>
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-wider">Sobrante / Faltante</p>
                      </div>
                      <span className={cn("text-4xl font-black tracking-tighter", difference < 0 ? "text-rose-400" : "text-emerald-400")}>
                        {formatCurrency(difference)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-1">Notas y Observaciones</label>
                  <textarea 
                    value={form.notes}
                    onChange={e => setForm({...form, notes: e.target.value})}
                    className="w-full px-8 py-6 bg-slate-50 border border-slate-100 rounded-[32px] text-sm font-bold min-h-[140px] focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none resize-none"
                    placeholder="Escribe aquí cualquier detalle relevante sobre el arqueo..."
                  />
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-1">Estado del Registro</label>
                  <div className="grid grid-cols-3 gap-6">
                    {(["BORRADOR", "CERRADO", "APROBADO"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setForm({...form, status: s})}
                        className={cn(
                          "py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-500",
                          form.status === s 
                            ? "bg-[#0F172A] text-white shadow-2xl scale-105" 
                            : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              <footer className="p-12 border-t border-slate-50 bg-slate-50/30 flex gap-6 sticky bottom-0 z-20 backdrop-blur-md">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs hover:bg-white">
                  Descartar
                </Button>
                <Button onClick={handleSubmit} isLoading={saving} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                  Confirmar Arqueo
                </Button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const InputField = ({ label, value, onChange, color }: { label: string, value: number, onChange: (v: number) => void, color?: string }) => {
  const colorMap: any = {
    emerald: "focus:border-emerald-500 focus:ring-emerald-500/5",
    rose: "focus:border-rose-500 focus:ring-rose-500/5",
    violet: "focus:border-violet-500 focus:ring-violet-500/5",
    orange: "focus:border-orange-500 focus:ring-orange-500/5"
  };

  return (
    <div className="space-y-3">
      <label className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400 ml-1">{label}</label>
      <div className="relative group">
        <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 font-black group-focus-within:text-[#0F172A] transition-colors">$</span>
        <input 
          type="number" step="0.01" min="0" required
          value={value}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className={cn(
            "w-full pl-12 pr-6 py-5 bg-slate-50 border border-slate-100 rounded-[24px] text-sm font-bold transition-all outline-none focus:bg-white focus:ring-4 shadow-sm",
            color ? colorMap[color] : "focus:border-[#F27D26] focus:ring-[#F27D26]/5"
          )}
        />
      </div>
    </div>
  );
};
