'use client';

import { useState, useEffect } from 'react';
import { getUserFromToken, removeToken } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import { LogOut, User } from 'lucide-react';

export default function Header() {
  const [user, setUser] = useState<ReturnType<typeof getUserFromToken>>(null);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  
  useEffect(() => {
    setMounted(true);
    setUser(getUserFromToken());
  }, []);
  
  const handleLogout = () => {
    removeToken();
    router.push('/login');
  };
  
  if (!mounted) {
    return (
      <header className="bg-white shadow-sm border-b">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center space-x-4">
            <h2 className="text-lg font-semibold">Timetabling System</h2>
          </div>
        </div>
      </header>
    );
  }
  
  if (!user) return null;
  
  return (
    <header className="bg-white shadow-sm border-b">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center space-x-4">
          <h2 className="text-lg font-semibold">Timetabling System</h2>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <User className="w-5 h-5 text-gray-600" />
            <span className="text-sm text-gray-700">{user.email}</span>
            <span className="text-xs text-gray-500 capitalize">({user.role})</span>
          </div>
          
          <button
            onClick={handleLogout}
            className="flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}

