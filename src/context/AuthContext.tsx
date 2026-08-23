import React, { createContext, useContext, useState, useEffect } from 'react';

interface User {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  // 相容舊有的偏好設定與好友屬性
  gestureSettings?: Record<string, any>;
  hiddenItems?: string[];
  friends?: string[];
}

interface AuthContextType {
  user: User | null;
  profile: User | null;
  login: (email: string) => Promise<boolean>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  login: async () => false,
  logout: () => {},
  loading: true,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // 初始化：從 localStorage 讀取暫存登入狀態
  useEffect(() => {
    const savedUser = localStorage.getItem('app_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error('解析 User 失敗', e);
      }
    } else {
      // 預設給予 1 號使用者 (Hong) 當作測試帳號
      const defaultUser = { 
        uid: '1', 
        displayName: 'Hong', 
        email: 'hong@example.com',
        gestureSettings: {},
        hiddenItems: [],
        friends: []
      };
      setUser(defaultUser);
      localStorage.setItem('app_user', JSON.stringify(defaultUser));
    }
    setLoading(false);
  }, []);

  const login = async (email: string) => {
    try {
      const res = await fetch('http://localhost:5000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.success) {
        const fullUser = {
          ...data.data,
          gestureSettings: {},
          hiddenItems: [],
          friends: []
        };
        setUser(fullUser);
        localStorage.setItem('app_user', JSON.stringify(fullUser));
        return true;
      }
    } catch (e) {
      console.error('Login error', e);
    }
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('app_user');
  };

  return (
    <AuthContext.Provider value={{ user, profile: user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);