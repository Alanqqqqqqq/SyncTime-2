import React, { useEffect, useState, MouseEvent } from 'react';
import { Search, Plus, Bookmark, EyeOff, ShieldAlert } from 'lucide-react';
import { Trip, UserProfile, GestureSettings } from '../types';
import { TripCard } from '../components/TripCard';
import { useAuth } from '../context/AuthContext';
import { SwipeableWrapper } from '../components/SwipeableWrapper';
import { motion, AnimatePresence } from 'framer-motion';

interface HomeViewProps {
  onAvatarClick: (userId: string) => void;
  onTripClick: (tripId: string) => void;
  onAddClick: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onAvatarClick, onTripClick, onAddClick }) => {
  const { user, profile } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [profiles] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:5000/api/trips')
      .then((res) => res.json())
      .then((result) => {
        if (result.success) {
          const mappedTrips: Trip[] = result.data.map((item: any) => ({
            id: String(item.id),
            authorId: String(item.authorId || item.author_id || '1'),
            authorName: item.authorName || '旅人',       // ✨ 接收後端算好的作者名字
            authorAvatar: item.authorAvatar || '',     // ✨ 接收後端算好的頭像
            country: item.country || '',
            cities: Array.isArray(item.cities) 
              ? item.cities 
              : (typeof item.cities === 'string' ? JSON.parse(item.cities || '[]') : []),
            startDate: item.startDate || (item.start_date ? String(item.start_date).slice(0, 10) : ''),
            endDate: item.endDate || (item.end_date ? String(item.end_date).slice(0, 10) : ''),
            totalPeople: Number(item.totalPeople || item.total_people) || 1,
            recruitingCount: Number(item.recruitingCount || item.recruiting_count) || 1,
            seekingGender: item.seekingGender || item.seeking_gender || '不限',
            notes: item.notes || '',
            tags: item.tags || ['旅遊'],
            budget: Number(item.budget) || 0,
            status: item.status || 'open',
            createdAt: item.createdAt || item.created_at || new Date().toISOString()
          }));

          setTrips(mappedTrips);
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('從 PostgreSQL 讀取行程失敗:', error);
        setLoading(false);
      });
  }, []);
  
  const handleAction = async (_trip: Trip, action: string) => {
    if (!user) return;
    if (action === '檢舉') {
      alert('已收到檢舉，我們會盡快審核。');
    }
  };

  const getActionConfig = (actionName: string) => {
    switch (actionName) {
      case '收藏': return { icon: Bookmark, color: 'text-red-500', label: '收藏' };
      case '不感興趣': return { icon: EyeOff, color: 'text-[#000000]', label: '不感興趣' };
      case '檢舉': return { icon: ShieldAlert, color: 'text-red-600', label: '檢舉' };
      default: return { icon: Bookmark, color: 'text-red-500', label: '收藏' };
    }
  };

  const gestureSettings = (profile?.gestureSettings || { homeLeft: '不感興趣', homeRight: '收藏' }) as GestureSettings;

  const filteredTrips = trips.filter((trip: Trip) => {
    const s = search.toLowerCase();
    const author = profiles[trip.authorId];
    return (
      trip.country.toLowerCase().includes(s) ||
      trip.cities.some((c: string) => c.toLowerCase().includes(s)) ||
      trip.notes.toLowerCase().includes(s) ||
      (author?.displayName?.toLowerCase() || '').includes(s) ||
      (author?.username?.toLowerCase() || '').includes(s)
    );
  });

  return (
    <div className="flex flex-col min-h-screen text-[#1d1d1f] relative isolate">
      <div 
        className="fixed inset-0 max-w-md mx-auto pointer-events-none -z-10"
        style={{
          background: 'linear-gradient(180deg, #8AD2FF 0%, #B8E4FF 220px, #E6F5FF 480px, #FFFFFF 800px)'
        }}
      />

      <div className="sticky top-0 bg-[#8AD2FF]/20 backdrop-blur-md z-10 px-5 pt-12 pb-2 transition-all">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#1d1d1f]">為您推薦</h1>
          <button 
            onClick={onAddClick}
            className="w-10 h-10 bg-white/90 hover:bg-white text-[#1d1d1f] rounded-full flex items-center justify-center shadow-sm active:scale-95 transition-all"
          >
            <Plus size={20} />
          </button>
        </div>
        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={2.5} />
          <input
            type="text"
            placeholder="搜尋目的地或旅伴"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 bg-white/90 backdrop-blur-sm border border-white/80 rounded-xl pl-11 pr-4 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#8AD2FF] transition-all placeholder:text-gray-400 shadow-sm"
          />
        </div>
      </div>

      <div className="px-5 pb-32">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 bg-gray-100 rounded-3xl animate-pulse" />
            ))}
          </div>
        ) : filteredTrips.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {filteredTrips.map((trip: Trip) => (
              <motion.div
                key={trip.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.2 }}
              >
                <SwipeableWrapper
                  leftAction={{ 
                    ...getActionConfig(gestureSettings.homeLeft), 
                    onTrigger: () => handleAction(trip, gestureSettings.homeLeft) 
                  }}
                  rightAction={{ 
                    ...getActionConfig(gestureSettings.homeRight), 
                    onTrigger: () => handleAction(trip, gestureSettings.homeRight) 
                  }}
                  onTap={() => onTripClick(trip.id)}
                >
                  <TripCard 
                    trip={trip} 
                    onClick={() => onTripClick(trip.id)}
                    onAvatarClick={onAvatarClick}
                    onCommentClick={(e: MouseEvent) => {
                      e.stopPropagation();
                      onTripClick(trip.id);
                    }}
                  />
                </SwipeableWrapper>
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <div className="py-20 text-center text-gray-400 font-light">
            找不到相關的旅伴資訊
          </div>
        )}
        
      </div>
    </div>
  );
};