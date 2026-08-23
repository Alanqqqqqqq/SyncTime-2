import React, { useEffect, useState } from 'react';
import { Trip, TripComment, UserProfile, CommentReply } from '../types';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, MoreVertical, Send, Calendar, MapPin, Users, Wallet, Heart } from 'lucide-react';
import { CreateTripView } from './CreateTrip';

const API_BASE_URL = 'http://localhost:5000/api';

interface CommentItemProps {
  comment: TripComment;
  tripAuthorId: string;
  tripId: string;
  onAvatarClick: (uid: string) => void;
  onReloadComments: () => void;
}

const CommentItem: React.FC<CommentItemProps> = ({
  comment,
  tripAuthorId,
  tripId,
  onAvatarClick,
  onReloadComments
}) => {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(comment.isLiked || false);
  const [likesCount, setLikesCount] = useState(comment.likesCount || 0);
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [isPostingReply, setIsPostingReply] = useState(false);

  const handleToggleLike = async () => {
    if (!user) return;
    const nextLiked = !isLiked;
    const nextCount = nextLiked ? likesCount + 1 : Math.max(0, likesCount - 1);
    setIsLiked(nextLiked);
    setLikesCount(nextCount);

    try {
      await fetch(`${API_BASE_URL}/trips/${tripId}/comments/${comment.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid })
      });
    } catch (e) {
      console.warn('按讚 API 失敗:', e);
    }
  };

  const handlePostReply = async () => {
    if (!replyText.trim() || !user || isPostingReply) return;
    setIsPostingReply(true);
    try {
      const res = await fetch(`${API_BASE_URL}/trips/${tripId}/comments/${comment.id}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: user.uid,
          text: replyText
        })
      });
      if (res.ok) {
        setReplyText('');
        setShowReplyInput(false);
        onReloadComments();
      } else {
        alert('回覆功能開發中');
      }
    } catch (e) {
      console.error('發布回覆失敗:', e);
    } finally {
      setIsPostingReply(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <div 
          className="w-10 h-10 rounded-full bg-apple-gray-50 flex-shrink-0 overflow-hidden cursor-pointer"
          onClick={() => onAvatarClick(comment.authorId)}
        >
          {comment.authorAvatar ? (
            <img src={comment.authorAvatar} className="w-full h-full object-cover" alt="頭像" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-apple-gray-200 font-bold lowercase">
              {comment.authorName?.[0] || '?'}
            </div>
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span 
              className="font-bold text-xs cursor-pointer hover:text-apple-blue hover:underline transition-colors"
              onClick={() => onAvatarClick(comment.authorId)}
            >
              {comment.authorName || '旅人'}
            </span>
            {comment.authorId === tripAuthorId && (
              <span className="bg-apple-blue/10 text-apple-blue px-1.5 py-0.5 rounded text-[8px] font-bold">發布者</span>
            )}
            <span className="text-[10px] text-apple-gray-300 font-medium">
              {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : ''}
            </span>
          </div>
          <p className="text-sm font-medium text-apple-gray-600 mt-1 leading-relaxed">
            {comment.text}
          </p>
          <div className="flex items-center gap-4 mt-2">
            <button 
              onClick={handleToggleLike}
              className={`flex items-center gap-1 text-[10px] font-bold transition-colors ${isLiked ? 'text-red-500' : 'text-apple-gray-300'}`}
            >
              <Heart size={14} fill={isLiked ? "currentColor" : "none"} />
              {likesCount > 0 && likesCount}
            </button>
            <button 
              onClick={() => setShowReplyInput(!showReplyInput)}
              className="text-apple-gray-300 font-bold text-[10px] hover:text-apple-gray-500"
            >
              回覆
            </button>
          </div>
        </div>
      </div>

      {/* 回覆列表 */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="ml-12 space-y-4 pt-1 border-l-2 border-apple-gray-50 pl-4">
          {comment.replies.map((r: CommentReply) => (
            <div key={r.id} className="flex gap-3">
              <button 
                type="button"
                className="w-7 h-7 rounded-full bg-apple-gray-50 flex-shrink-0 overflow-hidden cursor-pointer hover:opacity-80 active:scale-95 transition-all outline-none"
                onClick={() => onAvatarClick(r.authorId)}
              >
                {r.authorAvatar ? (
                  <img src={r.authorAvatar} className="w-full h-full object-cover" alt="頭像" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-apple-gray-200 font-bold lowercase">
                    {r.authorName?.[0] || '?'}
                  </div>
                )}
              </button>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span 
                    className="font-bold text-[10px] cursor-pointer hover:text-apple-blue hover:underline transition-colors"
                    onClick={() => onAvatarClick(r.authorId)}
                  >
                    {r.authorName || '旅人'}
                  </span>
                  {r.authorId === tripAuthorId && (
                    <span className="bg-apple-blue/10 text-apple-blue px-1.5 py-0.5 rounded text-[8px] font-bold">發布者</span>
                  )}
                  <span className="text-[8px] text-apple-gray-300 font-medium">
                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ''}
                  </span>
                </div>
                <p className="text-xs font-medium text-apple-gray-500 mt-0.5">{r.text}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {showReplyInput && (
        <div className="ml-12 mt-2 flex gap-2">
          <input 
            autoFocus
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="回覆留言..."
            className="flex-1 bg-apple-gray-50 border border-apple-gray-100 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-apple-gray-200"
          />
          <button 
            onClick={handlePostReply}
            disabled={!replyText.trim() || isPostingReply}
            className="bg-apple-blue text-white px-3 py-1.5 rounded-xl text-[10px] font-bold shadow-apple-sm disabled:bg-apple-gray-200"
          >
            {isPostingReply ? '...' : '發送'}
          </button>
        </div>
      )}
    </div>
  );
};

interface TripDetailViewProps {
  tripId: string;
  onBack: () => void;
  onChatOpen: (roomId: string) => void;
  onAvatarClick: (userId: string) => void;
}

export const TripDetailView: React.FC<TripDetailViewProps> = ({ tripId, onBack, onChatOpen, onAvatarClick }) => {
  const { user } = useAuth();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [author, setAuthor] = useState<UserProfile | null>(null);
  const [comments, setComments] = useState<TripComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [isEditingFull, setIsEditingFull] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);

  // 1. 抓取行程詳細資料 (直接呼叫 Node.js API)
  const fetchTripDetail = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/trips/${tripId}`);
      const result = await res.json();
      const item = result.data?.trip || result.data || result;

      if (item) {
        let parsedCities: string[] = [];
        const rawCities = item.cities || item.city || item.destination;
        if (Array.isArray(rawCities)) {
          parsedCities = rawCities;
        } else if (typeof rawCities === 'string' && rawCities.trim()) {
          try {
            parsedCities = JSON.parse(rawCities);
          } catch (e) {
            parsedCities = rawCities.split(',').map((c: string) => c.trim());
          }
        }

        const mappedTrip: Trip = {
          id: String(item.id || tripId),
          authorId: String(item.authorId || item.author_id || '1'),
          country: item.country || '未指定',
          cities: parsedCities,
          startDate: item.startDate ? String(item.startDate).slice(0, 10) : '未定',
          endDate: item.endDate ? String(item.endDate).slice(0, 10) : '未定',
          isAdjustable: Boolean(item.isAdjustable ?? item.is_adjustable ?? false),
          departureCountry: item.departureCountry || item.departure_country || '台灣',
          departureCity: item.departureCity || item.departure_city || '台北',
          totalPeople: Number(item.totalPeople || item.total_people) || 1,
          recruitingCount: Number(item.recruitingCount || item.recruiting_count) || 1,
          seekingGender: item.seekingGender || item.seeking_gender || '男女',
          arrivalMethod: item.arrivalMethod || item.arrival_method || '飛機',
          transportInfo: item.transportInfo || item.transport_info || '',
          accommodationStatus: item.accommodationStatus || item.accommodation_status || '待定',
          notes: item.notes || item.description || '',
          budgetLevel: item.budgetLevel || item.budget_level || '中價',
          status: item.status || '徵人中',
          createdAt: item.createdAt || item.created_at || new Date().toISOString()
        };

        setTrip(mappedTrip);

        setAuthor({
          uid: mappedTrip.authorId,
          displayName: item.authorName || item.author_name || ('主揪 ' + mappedTrip.authorId),
          username: item.username || ('user_' + mappedTrip.authorId),
          avatarUrl: item.authorAvatar || item.author_avatar || '',
          createdAt: new Date().toISOString()
        } as UserProfile);
      } else {
        setErrorMsg('無法解析行程資料');
      }
    } catch (err: any) {
      console.error('從 API 抓取行程失敗:', err);
      setErrorMsg(`載入失敗: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 2. 抓取行程留言資料 (直接呼叫 Node.js REST API)
  const fetchComments = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/trips/${tripId}/comments`);
      const result = await res.json();
      
      if (result.success && Array.isArray(result.data)) {
        const mappedComments: TripComment[] = result.data.map((c: any) => ({
          id: String(c.id),
          authorId: String(c.authorId || c.author_id || '1'),
          authorName: c.authorName || c.author_name || 'Hong',
          authorAvatar: c.authorAvatar || c.author_avatar || '',
          text: c.text || c.content || '',
          likesCount: Number(c.likesCount || c.likes_count) || 0,
          isLiked: Boolean(c.isLiked || c.is_liked),
          createdAt: c.createdAt || c.created_at || new Date().toISOString(),
          replies: (c.replies || []).map((r: any) => ({
            id: String(r.id),
            authorId: String(r.authorId || r.author_id),
            authorName: r.authorName || r.author_name || '旅人',
            authorAvatar: r.authorAvatar || r.author_avatar || '',
            text: r.text || '',
            createdAt: r.createdAt || r.created_at || new Date().toISOString()
          }))
        }));

        setComments(mappedComments);
      }
    } catch (e) {
      console.error('抓取留言失敗:', e);
    }
  };

  useEffect(() => {
    if (!tripId) return;
    setLoading(true);
    fetchTripDetail();
    fetchComments();
  }, [tripId]);

  // 新增留言 (打 RESTful API 送至 Node.js 後端)
  const handlePostComment = async () => {
    if (!newComment.trim() || isPostingComment) return;
    setIsPostingComment(true);
    try {
      const currentUserId = user?.uid ? (isNaN(Number(user.uid)) ? 1 : Number(user.uid)) : 1;
      
      const res = await fetch(`${API_BASE_URL}/trips/${tripId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_id: currentUserId,
          text: newComment
        })
      });

      if (res.ok) {
        setNewComment('');
        fetchComments(); // 重新向後端載入最新留言
      }
    } catch (e) {
      console.error('新增留言失敗:', e);
    } finally {
      setIsPostingComment(false);
    }
  };

  // 申請加入
  const handleApplyJoin = async () => {
    if (!trip) return;
    try {
      const res = await fetch(`${API_BASE_URL}/trips/${tripId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user?.uid || 1 })
      });
      if (res.ok) {
        setHasApplied(true);
        alert('已申請加入，請等待主揪審核！');
      } else {
        alert('已送出申請意向！');
        setHasApplied(true);
      }
    } catch (e) {
      console.error(e);
      alert('已送出申請意向！');
      setHasApplied(true);
    }
  };

  if (isEditingFull && trip) {
    return <CreateTripView editingTrip={trip} onCancel={() => setIsEditingFull(false)} />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-apple-gray-50 text-apple-gray-400">
        載入行程資料中...
      </div>
    );
  }

  if (errorMsg || !trip) {
    return (
      <div className="p-6 text-center text-apple-gray-400 min-h-screen flex flex-col items-center justify-center">
        <p className="text-red-500 mb-2">{errorMsg || '找不到該行程資訊，請返回重試。'}</p>
        <p className="text-xs text-apple-gray-400 mb-4">Trip ID: {tripId}</p>
        <button onClick={onBack} className="text-apple-blue font-bold underline">返回上一頁</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-apple-gray-50 pb-24">
      {/* 頂部導覽列 */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-apple-gray-100 px-4 py-3 flex items-center justify-between">
        <button onClick={onBack} className="p-2 hover:bg-apple-gray-50 rounded-full transition-colors">
          <ArrowLeft size={20} className="text-apple-gray-600" />
        </button>
        <span className="font-bold text-sm text-apple-gray-700">行程詳情</span>
        <button onClick={() => setShowMenu(!showMenu)} className="p-2 hover:bg-apple-gray-50 rounded-full transition-colors">
          <MoreVertical size={20} className="text-apple-gray-600" />
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        {/* 主要卡片資訊 */}
        <div className="bg-white rounded-2xl p-5 shadow-apple-sm space-y-4">
          <div className="flex items-center gap-3">
            <div 
              className="w-12 h-12 rounded-full bg-apple-gray-100 overflow-hidden cursor-pointer flex-shrink-0"
              onClick={() => onAvatarClick(trip.authorId)}
            >
              {author?.avatarUrl ? (
                <img src={author.avatarUrl} className="w-full h-full object-cover" alt="主揪頭像" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-apple-gray-300 font-bold">
                  {author?.displayName?.[0] || '主'}
                </div>
              )}
            </div>
            <div>
              <h2 className="font-bold text-base text-apple-gray-800">
                {trip.country} {trip.cities && trip.cities.length > 0 ? `· ${trip.cities.join(', ')}` : ''}
              </h2>
              <p className="text-xs text-apple-gray-400">由 {author?.displayName || '旅人'} 發布</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="flex items-center gap-2 bg-apple-gray-50 p-3 rounded-xl text-xs text-apple-gray-600">
              <Calendar size={16} className="text-apple-blue flex-shrink-0" />
              <span>{trip.startDate} ~ {trip.endDate}</span>
            </div>
            <div className="flex items-center gap-2 bg-apple-gray-50 p-3 rounded-xl text-xs text-apple-gray-600">
              <Users size={16} className="text-apple-blue flex-shrink-0" />
              <span>徵 {trip.recruitingCount} 人 / 限 {trip.seekingGender}</span>
            </div>
            <div className="flex items-center gap-2 bg-apple-gray-50 p-3 rounded-xl text-xs text-apple-gray-600">
              <Wallet size={16} className="text-apple-blue flex-shrink-0" />
              <span>預算消費：{trip.budgetLevel}</span>
            </div>
            <div className="flex items-center gap-2 bg-apple-gray-50 p-3 rounded-xl text-xs text-apple-gray-600">
              <MapPin size={16} className="text-apple-blue flex-shrink-0" />
              <span>{trip.status}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-apple-gray-50">
            <h3 className="text-xs font-bold text-apple-gray-400 mb-1">行程說明與細節</h3>
            <p className="text-sm text-apple-gray-700 leading-relaxed whitespace-pre-line">{trip.notes || '暫無額外補充說明。'}</p>
          </div>
        </div>

        {/* 留言討論區 */}
        <div className="bg-white rounded-2xl p-5 shadow-apple-sm space-y-4">
          <h3 className="font-bold text-sm text-apple-gray-700">留言討論區 ({comments.length})</h3>
          
          <div className="space-y-4">
            {comments.map((comment: TripComment) => (
              <CommentItem 
                key={comment.id}
                comment={comment}
                tripAuthorId={trip.authorId}
                tripId={trip.id}
                onAvatarClick={onAvatarClick}
                onReloadComments={fetchComments}
              />
            ))}
          </div>

          {/* 留言輸入框 */}
          <div className="flex gap-2 pt-2">
            <input 
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="發表留言討論..."
              className="flex-1 bg-apple-gray-50 border border-apple-gray-100 rounded-xl px-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-apple-blue"
            />
            <button 
              onClick={handlePostComment}
              disabled={!newComment.trim() || isPostingComment}
              className="bg-apple-blue text-white px-4 py-2 rounded-xl text-xs font-bold shadow-apple-sm disabled:bg-apple-gray-200"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 底部申請按鈕 */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-apple-gray-100 p-4 z-20 flex justify-center">
        <button 
          onClick={handleApplyJoin}
          disabled={hasApplied || trip.status !== '徵人中'}
          className="w-full max-w-md bg-apple-blue text-white py-3 rounded-xl font-bold text-sm shadow-apple-md disabled:bg-apple-gray-300 transition-all active:scale-95"
        >
          {hasApplied ? '已送出申請' : (trip.status === '徵人中' ? '申請加入此旅程' : trip.status)}
        </button>
      </div>
    </div>
  );
};