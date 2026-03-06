import React, { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useNavigate } from "react-router-dom";

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // Redirect logic will be handled by App.tsx or a hook
    } catch (err: any) {
      setError("Credenciales inválidas. Por favor intenta de nuevo.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#F5F5F0]">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[#F27D26]/10 mb-2">
            <span className="text-4xl">🍴</span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-[#141414]">Coma Bien</h1>
          <p className="text-gray-500 font-medium">Gestión de Operaciones</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6 bg-white p-8 rounded-[32px] shadow-sm border border-gray-100">
          <Input
            label="Correo Electrónico"
            type="email"
            placeholder="ejemplo@comabien.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Contraseña"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="text-sm text-red-500 text-center">{error}</p>}

          <Button type="submit" className="w-full py-4 text-lg" isLoading={loading}>
            ENTRAR →
          </Button>
        </form>

        <div className="text-center">
          <button className="text-sm font-semibold text-gray-400 hover:text-[#F27D26] transition-colors">
            ¿Olvidaste tu contraseña?
          </button>
        </div>

        <div className="pt-12 flex justify-center space-x-8 opacity-20 grayscale">
          <span className="text-2xl">🍕</span>
          <span className="text-2xl">🍳</span>
          <span className="text-2xl">🍷</span>
        </div>
        
        <p className="text-center text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400 pt-8">
          COMA BIEN © 2024 • SISTEMA UNIVERSAL
        </p>
      </div>
    </div>
  );
};
