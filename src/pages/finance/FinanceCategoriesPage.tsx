import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy,
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { FinanceCategory } from '../../types';
import { Plus, Edit2, Trash2, X, Save, Tag, ArrowLeft, Search, Filter, Hash, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { cn } from '../../utils/cn';

export const FinanceCategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    type: 'EXPENSE' as 'EXPENSE' | 'INCOME'
  });

  useEffect(() => {
    const q = query(collection(db, 'financeCategories'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(
      q, 
      (snapshot) => {
        const cats = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as FinanceCategory[];
        setCategories(cats);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching financeCategories:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const filteredCategories = useMemo(() => {
    return categories.filter(c => 
      c.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [categories, searchTerm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    setSaving(true);
    try {
      if (editingCategory) {
        await updateDoc(doc(db, 'financeCategories', editingCategory.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'financeCategories'), {
          ...formData,
          createdBy: auth.currentUser?.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      closeModal();
    } catch (error) {
      console.error("Error saving category:", error);
      alert("Error al guardar la categoría");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('¿Estás seguro de eliminar esta categoría?')) {
      try {
        await deleteDoc(doc(db, 'financeCategories', id));
      } catch (error) {
        console.error("Error deleting category:", error);
        alert("Error al eliminar la categoría");
      }
    }
  };

  const openModal = (category?: FinanceCategory) => {
    if (category) {
      setEditingCategory(category);
      setFormData({ name: category.name, type: category.type });
    } else {
      setEditingCategory(null);
      setFormData({ name: '', type: 'EXPENSE' });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    setFormData({ name: '', type: 'EXPENSE' });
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
          <Link to="/admin/finance" className="p-4 bg-white border border-gray-100 rounded-2xl text-gray-400 hover:text-[#141414] hover:border-[#141414] transition-all shadow-sm group">
            <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div>
            <h1 className="text-5xl font-black text-[#141414] tracking-tighter">Categorías</h1>
            <p className="text-gray-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-1">Clasificación de ingresos y gastos</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative group hidden md:block">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#F27D26] transition-colors" size={18} />
            <input 
              type="text"
              placeholder="Buscar categorías..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-12 pr-6 py-4 bg-white border border-gray-100 rounded-2xl text-sm font-bold focus:outline-none focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all w-[300px] shadow-sm"
            />
          </div>
          <Button onClick={() => openModal()} className="rounded-[24px] h-16 px-10 shadow-2xl shadow-[#F27D26]/20 text-xs font-black uppercase tracking-widest">
            <Plus size={20} className="mr-3" /> Nueva Categoría
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {filteredCategories.map((category) => (
            <motion.div
              key={category.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm flex justify-between items-center group hover:shadow-2xl hover:border-gray-200 transition-all duration-500"
            >
              <div className="flex items-center gap-6">
                <div className={cn(
                  "w-16 h-16 rounded-[24px] flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-3",
                  category.type === 'EXPENSE' ? 'bg-rose-50 text-rose-500' : 'bg-emerald-50 text-emerald-500'
                )}>
                  <Tag size={28} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-[#141414] tracking-tight">{category.name}</h3>
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                    category.type === 'EXPENSE' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                  )}>
                    {category.type === 'EXPENSE' ? 'Gasto' : 'Ingreso'}
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => openModal(category)}
                  className="p-3 text-gray-400 hover:text-[#141414] hover:bg-gray-100 rounded-2xl transition-all duration-300"
                >
                  <Edit2 size={20} />
                </button>
                <button
                  onClick={() => handleDelete(category.id)}
                  className="p-3 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all duration-300"
                >
                  <Trash2 size={20} />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {filteredCategories.length === 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="col-span-full py-40 text-center bg-white rounded-[64px] border-4 border-dashed border-gray-50"
          >
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                <Layers size={48} />
              </div>
              <div className="space-y-2">
                <p className="text-gray-400 font-black uppercase tracking-[0.3em]">No se encontraron categorías</p>
                <p className="text-sm text-gray-300 font-bold">Crea categorías para organizar tus finanzas</p>
              </div>
              <Button variant="ghost" onClick={() => openModal()} className="mt-4 rounded-full px-8 font-black uppercase tracking-widest text-xs">
                Nueva Categoría
              </Button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Modal - High End Design */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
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
                    <Hash size={24} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-[#141414] tracking-tighter">
                      {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
                    </h2>
                    <p className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Organización financiera</p>
                  </div>
                </div>
                <button onClick={closeModal} className="p-4 hover:bg-gray-100 rounded-2xl transition-all text-gray-400 hover:text-[#141414]">
                  <X size={28} />
                </button>
              </header>

              <form onSubmit={handleSubmit} className="p-12 space-y-10">
                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">
                    Nombre de la Categoría
                  </label>
                  <div className="relative group">
                    <Tag className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#F27D26] transition-colors" size={20} />
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full pl-14 pr-6 py-5 bg-gray-50 border border-transparent rounded-[24px] text-sm font-black focus:bg-white focus:border-[#F27D26] focus:ring-4 focus:ring-[#F27D26]/5 transition-all outline-none"
                      placeholder="Ej: Insumos, Renta, Limpieza..."
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 ml-1">
                    Tipo de Movimiento
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    {(['EXPENSE', 'INCOME'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFormData({ ...formData, type })}
                        className={cn(
                          "py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-300",
                          formData.type === type 
                            ? "bg-[#141414] text-white shadow-xl scale-105" 
                            : "bg-gray-50 text-gray-400 hover:bg-gray-100"
                        )}
                      >
                        {type === 'EXPENSE' ? 'Gasto' : 'Ingreso'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-6 pt-6">
                  <Button variant="ghost" onClick={closeModal} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs hover:bg-gray-50">
                    Cancelar
                  </Button>
                  <Button type="submit" isLoading={saving} className="flex-1 h-16 rounded-[24px] font-black uppercase tracking-widest text-xs shadow-2xl shadow-[#F27D26]/20">
                    <Save size={20} className="mr-2" />
                    {editingCategory ? 'Actualizar' : 'Guardar'}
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
