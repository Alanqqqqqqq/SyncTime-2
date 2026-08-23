import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Notification, UserProfile, Trip } from '../types';

const API_BASE_URL = 'http://localhost:5000/api';

export const NotificationsPage: React.FC<{ 
  onTripClick: (id: string) => void,
  onUserClick: (id: string) => void
}> = ({ onTripClick, onUserClick }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<(Notification & { fromProfile?: UserProfile, trip?: Trip })[]>([]);
  const [loading, setLoading] = useState(true);

  const formatDateTime = (timestamp: any) => {
    if (!timestamp) return '剛剛';
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '剛剛';
    return date.toLocaleString('zh-TW', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  // 1. 抓取通知列表 (打 API)
  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications?userId=${user.uid}`);
      const result = await res.json();
      
      if (result.success && Array.isArray(result.data)) {
        setNotifications(result.data);
      } else {
        // 若後端 API 還沒有完整的 Notification 路由，提供降級的 Mock 列表
        setNotifications([]);
      }
    } catch (err) {
      console.warn('抓取通知失敗:', err);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  // 2. 審核行程加入申請 (打 API)
  const handleActionTripJoin = async (notif: any, approved: boolean) => {
    if (!user) return;
    
    // UI 樂觀更新
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, status: approved ? 'approved' : 'rejected' } : n));

    try {
      await fetch(`${API_BASE_URL}/notifications/${notif.id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved,
          userId: user.uid,
          applicantId: notif.fromId,
          tripId: notif.tripId
        })
      });
    } catch (e) {
      console.warn('回應加入申請失敗:', e);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-apple-gray-50 pt-16 pb-32">
      <div className="px-6 mb-6">
        <h1 className="text-2xl font-bold tracking-tight">通知</h1>
      </div>
      
      <div className="flex-1 px-4 space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-white rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : notifications.length > 0 ? (
          notifications.map(n => (
            <div 
              key={n.id} 
              onClick={() => n.tripId && onTripClick(n.tripId)}
              className={`flex items-start gap-3 p-4 rounded-2xl transition-all active:scale-[0.98] ${n.status === 'pending' ? 'bg-[#E6F5FF] border border-[#CCE8FF] shadow-apple-sm' : 'bg-white border border-apple-gray-100 shadow-apple-xs'}`}
            >
              <div 
                className="w-10 h-10 rounded-full bg-apple-gray-100 overflow-hidden shadow-sm flex-shrink-0 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (n.fromId) onUserClick(n.fromId);
                }}
              >
                {n.fromProfile?.avatarUrl ? (
                  <img src={n.fromProfile.avatarUrl} className="w-full h-full object-cover" alt="頭像" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-apple-gray-300">
                    {n.fromProfile?.displayName?.[0] || '用'}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm leading-relaxed">
                  <span 
                    className="font-bold cursor-pointer hover:text-apple-blue transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (n.fromId) onUserClick(n.fromId);
                    }}
                  >
                    {n.fromProfile?.displayName || '用戶'}
                  </span>
                  {n.type === 'trip_join_request' && (
                    n.status === 'approved' ? ` 的加入申請（${n.trip?.country || '旅程'}）已同意` : 
                    n.status === 'rejected' ? ` 的加入申請（${n.trip?.country || '旅程'}）已拒絕` :
                    ` 申請加入你的 ${n.trip?.country || '旅程'}！`
                  )}
                  {n.type === 'trip_join_approved' && ` 已同意你加入 ${n.trip?.country || '旅程'}！`}
                  {n.type === 'trip_join_rejected' && ` 拒絕了你的 ${n.trip?.country || '旅程'} 申請。`}
                  {n.type === 'trip_member_removed' && ` 將你從 ${n.trip?.country || '旅程'} 中移除了。`}
                  {n.type === 'trip_member_exited' && ` 退出了你的 ${n.trip?.country || '旅程'}。`}
                </p>
                <p className="text-[10px] text-apple-gray-300 mt-1">
                  {formatDateTime(n.createdAt)}
                </p>
                
                {n.type === 'trip_join_request' && n.status === 'pending' && (
                  <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                    <button 
                      onClick={() => handleActionTripJoin(n, true)}
                      className="bg-apple-blue text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-apple-sm active:scale-95 transition-transform"
                    >
                      同意
                    </button>
                    <button 
                      onClick={() => handleActionTripJoin(n, false)}
                      className="bg-white text-apple-gray-400 px-4 py-1.5 rounded-lg text-xs font-bold border border-apple-gray-100 active:scale-95 transition-transform"
                    >
                      拒絕
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-20 text-apple-gray-300 italic">尚無通知</div>
        )}
      </div>
    </div>
  );
};