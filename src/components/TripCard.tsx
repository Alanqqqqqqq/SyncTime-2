import React from 'react';
import { Trip } from '../types';
import { Calendar, Users, Wallet, MessageSquare } from 'lucide-react';

interface TripCardProps {
  trip: Trip;
  onClick: () => void;
  onAvatarClick: (userId: string) => void;
  onCommentClick: (e: React.MouseEvent) => void;
}

export const TripCard: React.FC<TripCardProps> = ({
  trip,
  onClick,
  onAvatarClick,
  onCommentClick,
}) => {
  // 直接使用後端透過關聯撈出來的真實作者名字
  const displayName = trip.authorName || '世新陳聿宸';

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-all cursor-pointer mb-4 space-y-3"
    >
      {/* 頂部作者資訊 */}
      <div className="flex items-center justify-between">
        <div
          className="flex items-center gap-3"
          onClick={(e) => {
            e.stopPropagation();
            onAvatarClick(trip.authorId);
          }}
        >
          <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center font-bold text-blue-500 overflow-hidden flex-shrink-0">
            {trip.authorAvatar ? (
              <img src={trip.authorAvatar} alt="頭像" className="w-full h-full object-cover" />
            ) : (
              displayName[0] || '旅'
            )}
          </div>
          <div>
            <div className="font-bold text-sm text-gray-800">
              {displayName}
            </div>
            <div className="text-[10px] text-gray-400">
              {trip.createdAt ? new Date(trip.createdAt).toLocaleDateString() : '剛剛'}
            </div>
          </div>
        </div>

        <span className="bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full text-xs font-bold">
          {trip.status || '徵人中'}
        </span>
      </div>

      {/* 行程標題與簡述 */}
      <div>
        <h3 className="text-base font-bold text-gray-900">
          {trip.country} {trip.cities && trip.cities.length > 0 ? `· ${trip.cities.join(', ')}` : ''}
        </h3>
        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
          {trip.notes || '暫無額外行程說明'}
        </p>
      </div>

      {/* 標籤/細節資訊 */}
      <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-gray-600">
        <div className="flex items-center gap-1.5 bg-gray-50 p-2 rounded-xl">
          <Calendar size={14} className="text-blue-500" />
          <span className="truncate">{trip.startDate || '時間未定'}</span>
        </div>
        <div className="flex items-center gap-1.5 bg-gray-50 p-2 rounded-xl">
          <Users size={14} className="text-blue-500" />
          <span>徵 {trip.recruitingCount} 人 ({trip.seekingGender})</span>
        </div>
      </div>

      {/* 底部互動區 */}
      <div className="flex justify-between items-center pt-2 border-t border-gray-50 text-xs text-gray-400">
        <div className="flex items-center gap-1">
          <Wallet size={14} />
          <span>預算：{trip.budgetLevel || '中價'}</span>
        </div>

        <button
          onClick={onCommentClick}
          className="flex items-center gap-1 text-gray-400 hover:text-blue-500 transition-colors"
        >
          <MessageSquare size={14} />
          <span>{trip.commentsCount || 0} 討論</span>
        </button>
      </div>
    </div>
  );
};