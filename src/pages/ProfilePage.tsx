import React, { useState, useEffect } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, auth, storage } from "../firebase";
import { useUserProfile } from "../hooks/useAuth";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Area } from "../types";
import { Camera, User, MapPin, Mail, ShieldCheck } from "lucide-react";

export const ProfilePage: React.FC = () => {
  const { profile, loading } = useUserProfile(auth.currentUser?.uid);
  const [displayName, setDisplayName] = useState("");
  const [area, setArea] = useState<Area>("Cocina");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile && !displayName) {
      setDisplayName(profile.displayName || "");
    }
    if (profile && profile.area) {
      setArea(profile.area);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        displayName,
        area
      });
      alert("Perfil actualizado");
    } catch (err) {
      console.error(err);
      alert("Error al actualizar perfil");
    } finally {
      setSaving(true);
      setTimeout(() => setSaving(false), 1000);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && auth.currentUser) {
      const file = e.target.files[0];
      setUploading(true);
      try {
        const storageRef = ref(storage, `profiles/${auth.currentUser.uid}/${file.name}`);
        const snapshot = await uploadBytes(storageRef, file);
        const photoUrl = await getDownloadURL(snapshot.ref);
        await updateDoc(doc(db, "users", auth.currentUser.uid), { photoUrl });
      } catch (err) {
        console.error(err);
        alert("Error al subir foto");
      } finally {
        setUploading(false);
      }
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div></div>;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-[#141414]">Mi Perfil</h1>
        <p className="text-gray-500">Gestiona tu información personal</p>
      </header>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-[32px] p-8 border border-gray-100 shadow-sm text-center space-y-6">
            <div className="relative inline-block">
              <div className="w-32 h-32 rounded-full bg-gray-100 overflow-hidden border-4 border-white shadow-lg mx-auto">
                {profile?.photoUrl ? (
                  <img src={profile.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl bg-[#F27D26]/10 text-[#F27D26]">
                    {profile?.displayName?.charAt(0) || "U"}
                  </div>
                )}
                {uploading && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                  </div>
                )}
              </div>
              <label className="absolute bottom-0 right-0 w-10 h-10 bg-[#F27D26] text-white rounded-full flex items-center justify-center shadow-lg cursor-pointer hover:bg-[#D96A1B] transition-colors">
                <Camera size={18} />
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-[#141414]">{profile?.displayName || "Usuario"}</h2>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">{profile?.role}</p>
            </div>

            <div className="pt-6 border-t border-gray-50 space-y-4 text-left">
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <Mail size={16} className="text-gray-400" />
                <span>{profile?.email}</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <MapPin size={16} className="text-gray-400" />
                <span>{profile?.area || "Sin área asignada"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-500">
                <ShieldCheck size={16} className="text-gray-400" />
                <span>ID: {profile?.uid.slice(0, 8)}...</span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSave} className="bg-white rounded-[32px] p-8 border border-gray-100 shadow-sm space-y-8">
            <h3 className="text-xl font-bold text-[#141414]">Editar Información</h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              <Input 
                label="Nombre Completo" 
                value={displayName} 
                onChange={e => setDisplayName(e.target.value)} 
                placeholder="Tu nombre"
              />
              {profile?.role === "EMPLOYEE" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Área de Trabajo</label>
                  <select 
                    value={area} 
                    onChange={e => setArea(e.target.value as Area)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#F27D26]"
                  >
                    <option value="Cocina">Cocina</option>
                    <option value="Caja">Caja</option>
                    <option value="Salón">Salón</option>
                    <option value="Área de Lavado">Área de Lavado</option>
                  </select>
                </div>
              )}
            </div>

            <div className="pt-4">
              <Button type="submit" isLoading={saving} className="w-full md:w-auto px-12">
                GUARDAR CAMBIOS
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
