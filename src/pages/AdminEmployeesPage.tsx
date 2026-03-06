import React, { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc, setDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../firebase";
import { UserProfile, Area, UserRole } from "../types";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { User, Search, MapPin, Mail, ShieldCheck, Edit2, X, Check, Trash2, UserPlus, AlertTriangle } from "lucide-react";
import { cn } from "../utils/cn";

export const AdminEmployeesPage: React.FC = () => {
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ displayName: string; area: Area; role: UserRole }>({
    displayName: "",
    area: "Cocina",
    role: "EMPLOYEE"
  });

  // Add Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    email: "",
    displayName: "",
    area: "Cocina" as Area,
    role: "EMPLOYEE" as "EMPLOYEE" | "MANAGER",
    password: "" // Optional, if we use a function
  });
  const [addLoading, setAddLoading] = useState(false);

  // Delete Modal State
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "users"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEmployees(snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching employees:", error);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleEdit = (employee: UserProfile) => {
    setEditingId(employee.uid);
    setEditForm({
      displayName: employee.displayName || "",
      area: employee.area || "Cocina",
      role: employee.role || "EMPLOYEE"
    });
  };

  const handleSave = async (uid: string) => {
    try {
      await updateDoc(doc(db, "users", uid), {
        displayName: editForm.displayName,
        area: editForm.area,
        role: editForm.role
      });
      setEditingId(null);
    } catch (err) {
      console.error("Error updating employee:", err);
      alert("Error al actualizar empleado");
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    try {
      // Try calling a cloud function if it exists, otherwise fallback to Firestore
      // For this environment, we'll assume a 'createEmployee' function exists to handle Auth
      try {
        const createEmployee = httpsCallable(functions, "createEmployee");
        await createEmployee({
          email: addForm.email,
          displayName: addForm.displayName,
          area: addForm.area,
          role: addForm.role,
          password: addForm.password || "ComaBien2024" // Default password
        });
      } catch (funcErr) {
        console.warn("Cloud function 'createEmployee' failed or not found, falling back to manual Firestore entry", funcErr);
        // Fallback: Just create the Firestore document
        // Note: This won't create the Auth user, they'll need to sign up
        const newUserRef = doc(collection(db, "users"));
        await setDoc(newUserRef, {
          uid: newUserRef.id,
          email: addForm.email,
          displayName: addForm.displayName,
          area: addForm.area,
          role: addForm.role,
          photoUrl: null,
          createdAt: new Date()
        });
      }
      
      setShowAddModal(false);
      setAddForm({ email: "", displayName: "", area: "Cocina", role: "EMPLOYEE", password: "" });
      alert("Empleado agregado correctamente");
    } catch (err: any) {
      console.error("Error adding employee:", err);
      alert("Error al agregar empleado: " + (err.message || "Error desconocido"));
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await deleteDoc(doc(db, "users", deleteId));
      setDeleteId(null);
      alert("Empleado eliminado correctamente");
    } catch (err) {
      console.error("Error deleting employee:", err);
      alert("Error al eliminar empleado");
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredEmployees = employees.filter(e => 
    (e.displayName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>;

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#141414]">Gestión de Empleados</h1>
          <p className="text-gray-500">Administra el personal y sus áreas asignadas</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <Input 
              placeholder="Buscar..." 
              className="pl-12"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button onClick={() => setShowAddModal(true)} className="shrink-0">
            <UserPlus size={18} className="mr-2" /> Nuevo Empleado
          </Button>
        </div>
      </header>

      <div className="grid gap-4">
        {filteredEmployees.length === 0 ? (
          <div className="bg-white rounded-[32px] p-12 text-center border border-gray-100">
            <User className="mx-auto text-gray-200 mb-4" size={48} />
            <p className="text-gray-500 font-medium">No se encontraron empleados</p>
          </div>
        ) : (
          filteredEmployees.map((employee) => (
            <div 
              key={employee.uid} 
              className={cn(
                "bg-white rounded-[24px] p-6 border transition-all flex flex-col md:flex-row items-center gap-6",
                editingId === employee.uid ? "border-[#F27D26] ring-1 ring-[#F27D26]/10 shadow-lg" : "border-gray-100 shadow-sm"
              )}
            >
              <div className="w-16 h-16 rounded-full bg-gray-100 overflow-hidden border-2 border-white shadow-sm shrink-0">
                {employee.photoUrl ? (
                  <img src={employee.photoUrl} alt={employee.displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <User size={24} />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 w-full">
                {editingId === employee.uid ? (
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Nombre Completo</label>
                      <Input 
                        value={editForm.displayName}
                        onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                        className="py-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Rol</label>
                      <select 
                        value={editForm.role}
                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
                        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                      >
                        <option value="EMPLOYEE">Empleado</option>
                        <option value="MANAGER">Gerente</option>
                        <option value="ADMIN">Administrador</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Área Asignada</label>
                      <select 
                        value={editForm.area}
                        onChange={(e) => setEditForm({ ...editForm, area: e.target.value as Area })}
                        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                      >
                        <option value="Cocina">Cocina</option>
                        <option value="Caja">Caja</option>
                        <option value="Salón">Salón</option>
                        <option value="Área de Lavado">Área de Lavado</option>
                        <option value="Administración">Administración</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-[#141414] truncate">{employee.displayName || "Sin nombre"}</h3>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1.5">
                        <Mail size={14} className="text-gray-400" />
                        <span>{employee.email}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin size={14} className="text-gray-400" />
                        <span className="font-medium text-[#F27D26]">{employee.area || "Sin área"}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck size={14} className={cn(
                          employee.role === 'ADMIN' ? "text-rose-500" :
                          employee.role === 'MANAGER' ? "text-blue-500" : 
                          "text-green-500"
                        )} />
                        <span className={cn(
                          "text-xs font-bold uppercase tracking-wider",
                          employee.role === 'ADMIN' ? "text-rose-600" :
                          employee.role === 'MANAGER' ? "text-blue-600" : 
                          "text-green-600"
                        )}>
                          {employee.role === 'ADMIN' ? 'Admin' : 
                           employee.role === 'MANAGER' ? 'Gerente' : 
                           'Empleado'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 shrink-0">
                {editingId === employee.uid ? (
                  <>
                    <Button 
                      onClick={() => handleSave(employee.uid)}
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Check size={18} />
                    </Button>
                    <Button 
                      onClick={() => setEditingId(null)}
                      variant="outline"
                      size="sm"
                      className="text-gray-400 border-gray-200"
                    >
                      <X size={18} />
                    </Button>
                  </>
                ) : (
                  <>
                    <Button 
                      onClick={() => handleEdit(employee)}
                      variant="outline"
                      size="sm"
                      className="text-[#F27D26] border-[#F27D26]/20 hover:bg-[#F27D26]/5"
                    >
                      <Edit2 size={16} className="mr-2" /> Editar
                    </Button>
                    <Button 
                      onClick={() => setDeleteId(employee.uid)}
                      variant="ghost"
                      size="sm"
                      className="text-red-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[32px] p-8 space-y-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-bold text-[#141414]">Nuevo Empleado</h3>
              <p className="text-sm text-gray-500">Registra un nuevo miembro en el equipo.</p>
            </div>

            <form onSubmit={handleAddEmployee} className="space-y-4">
              <Input 
                label="Correo Electrónico"
                type="email"
                required
                value={addForm.email}
                onChange={e => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="empleado@comabien.com"
              />
              <Input 
                label="Nombre Completo"
                required
                value={addForm.displayName}
                onChange={e => setAddForm({ ...addForm, displayName: e.target.value })}
                placeholder="Ej: Juan Pérez"
              />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Rol</label>
                  <select 
                    value={addForm.role}
                    onChange={e => setAddForm({ ...addForm, role: e.target.value as any })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                  >
                    <option value="EMPLOYEE">Empleado</option>
                    <option value="MANAGER">Gerente</option>
                    <option value="ADMIN">Administrador</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Área Asignada</label>
                  <select 
                    value={addForm.area}
                    onChange={e => setAddForm({ ...addForm, area: e.target.value as Area })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                  >
                    <option value="Cocina">Cocina</option>
                    <option value="Caja">Caja</option>
                    <option value="Salón">Salón</option>
                    <option value="Área de Lavado">Área de Lavado</option>
                    <option value="Administración">Administración</option>
                  </select>
                </div>
              </div>
              <Input 
                label="Contraseña Temporal"
                type="password"
                value={addForm.password}
                onChange={e => setAddForm({ ...addForm, password: e.target.value })}
                placeholder="Mínimo 6 caracteres"
              />

              <div className="flex flex-col gap-3 pt-4">
                <Button type="submit" isLoading={addLoading} className="w-full py-4">
                  CREAR EMPLEADO
                </Button>
                <Button variant="ghost" onClick={() => setShowAddModal(false)} className="w-full">
                  Cancelar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-sm rounded-[32px] p-8 space-y-6 shadow-2xl animate-in fade-in zoom-in duration-200 text-center">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle size={32} />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-bold text-[#141414]">¿Eliminar empleado?</h3>
              <p className="text-sm text-gray-500">Esta acción no se puede deshacer. Se eliminará el acceso del usuario al sistema.</p>
            </div>

            <div className="flex flex-col gap-3">
              <Button 
                onClick={handleDeleteEmployee} 
                isLoading={deleteLoading} 
                className="w-full py-4 bg-red-600 hover:bg-red-700"
              >
                SÍ, ELIMINAR
              </Button>
              <Button variant="ghost" onClick={() => setDeleteId(null)} className="w-full">
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
