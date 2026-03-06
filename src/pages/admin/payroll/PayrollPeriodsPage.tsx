import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { db, auth } from "../../../firebase";
import { PayrollPeriod, PayrollPeriodType } from "../../../types";
import { 
  Calendar, 
  Plus, 
  ArrowLeft, 
  ChevronRight,
  Clock,
  CheckCircle2,
  X,
  Save
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../../components/Button";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "../../../utils/cn";
import { parseLocalDate } from "../../../utils/finance";

export const PayrollPeriodsPage: React.FC = () => {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    periodType: "SEMANAL" as PayrollPeriodType,
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
    notes: ""
  });

  useEffect(() => {
    const q = query(collection(db, "payrollPeriods"), orderBy("startDate", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPeriods(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PayrollPeriod)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching periods:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);

    try {
      const docRef = await addDoc(collection(db, "payrollPeriods"), {
        periodType: formData.periodType,
        startDate: Timestamp.fromDate(parseLocalDate(formData.startDate)),
        endDate: Timestamp.fromDate(parseLocalDate(formData.endDate)),
        status: "BORRADOR",
        notes: formData.notes,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setIsModalOpen(false);
      navigate(`/admin/payroll/periods/${docRef.id}`);
    } catch (error) {
      console.error("Error creating period:", error);
      alert("Error al crear el periodo");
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
            <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Periodos</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Historial de nóminas generadas</p>
          </div>
        </div>
        <Button onClick={() => setIsModalOpen(true)} className="rounded-[24px] h-16 px-10 shadow-2xl shadow-[#F27D26]/20 text-xs font-black uppercase tracking-widest">
          <Plus size={20} className="mr-3" /> Nuevo Periodo
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-4">
        {periods.map((period) => (
          <Link 
            key={period.id} 
            to={`/admin/payroll/periods/${period.id}`}
            className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-2xl hover:border-gray-200 transition-all duration-500 flex flex-col md:flex-row md:items-center justify-between gap-6 group"
          >
            <div className="flex items-center gap-6">
              <div className={cn(
                "w-16 h-16 rounded-[24px] flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-3",
                period.status === 'CERRADO' ? 'bg-emerald-50 text-emerald-500' : 'bg-orange-50 text-[#F27D26]'
              )}>
                {period.status === 'CERRADO' ? <CheckCircle2 size={28} /> : <Clock size={28} />}
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-xl font-black text-[#141414] tracking-tight">
                    {format(period.startDate.toDate(), "dd MMM", { locale: es })} - {format(period.endDate.toDate(), "dd MMM yyyy", { locale: es })}
                  </h3>
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                    period.status === 'CERRADO' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-[#F27D26]'
                  )}>
                    {period.status}
                  </span>
                </div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  {period.periodType} • {period.notes || "Sin notas adicionales"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right hidden md:block">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Creado el</p>
                <p className="text-sm font-bold text-gray-500">
                  {period.createdAt ? format(period.createdAt.toDate(), "dd/MM/yyyy") : "Reciente"}
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-2xl text-gray-400 group-hover:bg-[#141414] group-hover:text-white transition-all">
                <ChevronRight size={20} />
              </div>
            </div>
          </Link>
        ))}

        {periods.length === 0 && (
          <div className="py-40 text-center bg-white rounded-[64px] border-4 border-dashed border-gray-50">
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                <Calendar size={48} />
              </div>
              <div className="space-y-2">
                <p className="text-gray-400 font-black uppercase tracking-[0.3em]">No hay periodos registrados</p>
                <p className="text-sm text-gray-300 font-bold">Inicia tu primera nómina creando un periodo</p>
              </div>
              <Button variant="ghost" onClick={() => setIsModalOpen(true)} className="mt-4 rounded-full px-8 font-black uppercase tracking-widest text-xs">
                Crear Periodo
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal - Create Period */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="bg-white w-full max-w-md rounded-[64px] shadow-2xl overflow-hidden flex flex-col relative z-10"
            >
              <header className="p-12 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-[#F27D26] rounded-2xl text-white shadow-lg shadow-[#F27D26]/20">
                    <Calendar size={24} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-[#141414] tracking-tighter">Nuevo Periodo</h2>
                    <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Configuración de nómina</p>
                  </div>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-4 hover:bg-gray-100 rounded-2xl transition-all text-gray-400 hover:text-[#141414]">
                  <X size={28} />
                </button>
              </header>

              <form onSubmit={handleSubmit} className="p-12 space-y-10">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Tipo de Periodo</label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['SEMANAL', 'QUINCENAL', 'MENSUAL'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFormData({ ...formData, periodType: type })}
                        className={cn(
                          "py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.1em] transition-all",
                          formData.periodType === type 
                            ? "bg-[#141414] text-white shadow-xl" 
                            : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                        )}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Fecha Inicio</label>
                    <input
                      type="date"
                      required
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                    />
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Fecha Fin</label>
                    <input
                      type="date"
                      required
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">Notas (Opcional)</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none h-24 resize-none"
                    placeholder="Ej: Bono por festivo, deducciones especiales..."
                  />
                </div>

                <div className="flex gap-6 pt-6">
                  <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs">
                    Cancelar
                  </Button>
                  <Button type="submit" isLoading={saving} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                    <Save size={20} className="mr-2" /> Crear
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
