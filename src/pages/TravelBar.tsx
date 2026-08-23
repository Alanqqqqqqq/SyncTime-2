import React, { useEffect, useState } from 'react';
import { Search, Plus, ThumbsUp, Bookmark, EyeOff, ShieldAlert } from 'lucide-react';
import { BarPost, UserProfile, GestureSettings } from '../types';
import { BarPostCard } from '../components/BarPostCard';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { SwipeableWrapper } from '../components/SwipeableWrapper';

const API_BASE_URL = 'http://localhost:5000/api';

export const TravelBarView: React.FC<{ 
  onChatClick: (roomId: string) => void,
  onAvatarClick?: (uid: string) => void
}> = ({ onChatClick, onAvatarClick }) => {
  const [posts, setPosts] = useState<BarPost[]>([]);
  const [activeTab, setActiveTab] = useState<'recommended' | 'friends'>('recommended');
  const [authors, setAuthors] = useState<Record<string, UserProfile>>({});
  const [search, setSearch] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user, profile } = useAuth();

  // 1. 抓取貼文與作者資料 (打 API)
  const fetchPosts = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/posts`);
      const result = await res.json();
      
      let fetchedPosts: BarPost[] = [];
      if (result.success && Array.isArray(result.data)) {
        fetchedPosts = result.data.map((item: any) => ({
          id: String(item.id),
          authorId: String(item.author_id || item.authorId || item.user_id || item.userId || '1'),
          content: item.content || '',
          imageUrl: item.image_url || item.imageUrl || '',
          likesCount: Number(item.likes_count || item.likesCount) || 0,
          commentsCount: Number(item.comments_count || item.commentsCount) || 0,
          favoritesCount: Number(item.favorites_count || item.favoritesCount) || 0,
          createdAt: item.created_at || item.createdAt || new Date().toISOString()
        }));
      }

      setPosts(fetchedPosts);

      // 同步抓取所有作者資料
      const uRes = await fetch(`${API_BASE_URL}/users`);
      const uResult = await uRes.json();
      if (uResult.success && Array.isArray(uResult.data)) {
        const authorMap: Record<string, UserProfile> = {};
        uResult.data.forEach((u: any) => {
          authorMap[String(u.id)] = {
            uid: String(u.id),
            displayName: u.name || u.displayName || `旅人 ${u.id}`,
            username: u.username || `user_${u.id}`,
            avatarUrl: u.avatar_url || u.avatarUrl || '',
            createdAt: u.created_at || new Date().toISOString()
          };
        });
        setAuthors(authorMap);
      }
    } catch (error) {
      console.warn('從 API 讀取貼文失敗:', error);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  // 2. 新增貼文 (打 API + 即時推入畫面)
  const handleCreatePost = async () => {
    if (isSubmitting || !newPostContent.trim()) return;
    setIsSubmitting(true);

    const currentUserId = user?.uid ? (isNaN(Number(user.uid)) ? 1 : Number(user.uid)) : 1;

    try {
      const res = await fetch(`${API_BASE_URL}/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUserId,
          author_id: currentUserId,
          user_id: currentUserId,
          content: newPostContent
        })
      });

      if (res.ok) {
        const result = await res.json();
        const newPost: BarPost = {
          id: String(result.data?.id || Date.now()),
          authorId: String(currentUserId),
          content: newPostContent,
          imageUrl: '',
          likesCount: 0,
          commentsCount: 0,
          favoritesCount: 0,
          createdAt: new Date().toISOString()
        };

        setPosts(prev => [newPost, ...prev]);
        setNewPostContent('');
        setIsPosting(false);
      } else {
        alert('發布失敗，請稍後再試');
      }
    } catch (error) {
      console.error('發布貼文失敗:', error);
      alert('網路連線失敗，請確認後端狀態');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. 刪除貼文 (打 API + 前端即時移除)
  const handleDeletePost = async (postId: string) => {
    if (!confirm('確定要刪除這則見聞嗎？')) return;

    try {
      const res = await fetch(`${API_BASE_URL}/posts/${postId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setPosts(prev => prev.filter(p => String(p.id) !== String(postId)));
      } else {
        alert('刪除失敗，請稍後再試');
      }
    } catch (error) {
      console.error('刪除貼文失敗:', error);
      setPosts(prev => prev.filter(p => String(p.id) !== String(postId)));
    }
  };

  // 4. 手勢卡片互動觸發
  const handleAction = async (post: BarPost, action: '點讚' | '收藏' | '不感興趣' | '檢舉') => {
    const currentUserId = user?.uid || '1';
    
    if (action === '點讚') {
      fetch(`${API_BASE_URL}/posts/${post.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, isLiked: true })
      }).catch(err => console.warn(err));
    } else if (action === '收藏') {
      fetch(`${API_BASE_URL}/posts/${post.id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, isFavorited: true })
      }).catch(err => console.warn(err));
    } else if (action === '不感興趣') {
      alert('已隱藏該內容');
    } else if (action === '檢舉') {
      if (!confirm('確定要檢舉這則見聞嗎？我們會盡快審核。')) return;
      alert('感謝回報！');
    }
  };

  const getActionConfig = (actionName: string) => {
    switch (actionName) {
      case '點讚': return { icon: ThumbsUp, color: 'text-apple-blue', label: '點讚' };
      case '收藏': return { icon: Bookmark, color: 'text-red-500', label: '收藏' };
      case '不感興趣': return { icon: EyeOff, color: 'text-black', label: '不感興趣' };
      case '檢舉': return { icon: ShieldAlert, color: 'text-red-600', label: '檢舉' };
      default: return { icon: ThumbsUp, color: 'text-apple-blue', label: '點讚' };
    }
  };

  const gestureSettings = (profile?.gestureSettings || { barLeft: '不感興趣', barRight: '點讚' }) as GestureSettings;

  const filteredPosts = posts.filter(post => {
    if (profile?.hiddenItems?.includes(post.id)) return false;

    const s = search.toLowerCase();
    const author = authors[post.authorId];
    const matchesContent = post.content.toLowerCase().includes(s);
    const matchesAuthor = (author?.displayName?.toLowerCase() || '').includes(s) || 
                          (author?.username?.toLowerCase() || '').includes(s);
    
    if (search && !matchesContent && !matchesAuthor) return false;

    if (activeTab === 'friends') {
      return profile?.friends?.includes(post.authorId) ?? false;
    }
    return true;
  });

  return (
    <div className="flex flex-col min-h-screen bg-apple-gray-50">
      {/* Header */}
      <div className="sticky top-0 bg-apple-gray-50/80 backdrop-blur-xl z-20 px-5 pt-12 pb-2 border-b border-apple-gray-100/50">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold tracking-tight text-apple-gray-900">旅吧</h1>
          <button 
            onClick={() => setIsPosting(true)}
            className="w-10 h-10 rounded-full bg-white border border-apple-gray-100 flex items-center justify-center text-apple-gray-600 active:scale-95 transition-transform shadow-apple-sm"
          >
            <Plus size={20} className="text-apple-blue" strokeWidth={3} />
          </button>
        </div>
        
        {/* Tabs */}
        <div className="flex gap-2 bg-apple-gray-100/50 p-1 rounded-2xl w-fit mb-2">
          <button 
            onClick={() => setActiveTab('recommended')}
            className={`px-4 py-1.5 text-xs font-bold transition-all rounded-xl relative ${activeTab === 'recommended' ? 'bg-[#E6F5FF] text-[#2A2B2A] shadow-apple-sm' : 'text-apple-gray-300'}`}
          >
            推薦
          </button>
          <button 
            onClick={() => setActiveTab('friends')}
            className={`px-4 py-1.5 text-xs font-bold transition-all rounded-xl relative ${activeTab === 'friends' ? 'bg-[#E6F5FF] text-[#2A2B2A] shadow-apple-sm' : 'text-apple-gray-300'}`}
          >
            好友
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-5">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray-300 opacity-60" size={16} strokeWidth={2.5} />
          <input
            type="text"
            placeholder="搜尋旅吧見聞"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 bg-white border border-apple-gray-100 rounded-xl pl-11 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-apple-gray-200 transition-all placeholder:text-apple-gray-300"
          />
        </div>
      </div>

      {/* Posts */}
      <div className="pb-32 px-5 space-y-4">
        <AnimatePresence mode="popLayout">
          {filteredPosts.map(post => (
            <motion.div
              key={post.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SwipeableWrapper
                leftAction={{ 
                  ...getActionConfig(gestureSettings.barLeft), 
                  onTrigger: () => handleAction(post, gestureSettings.barLeft) 
                }}
                rightAction={{ 
                  ...getActionConfig(gestureSettings.barRight), 
                  onTrigger: () => handleAction(post, gestureSettings.barRight) 
                }}
              >
                <BarPostCard 
                  post={post} 
                  author={authors[post.authorId]} 
                  onChatClick={onChatClick} 
                  onAvatarClick={onAvatarClick}
                  onDelete={() => handleDeletePost(post.id)}
                />
              </SwipeableWrapper>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Create Post Modal */}
      <AnimatePresence>
        {isPosting && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-white pt-12 px-6"
          >
            <div className="flex items-center justify-between mb-8">
              <button onClick={() => setIsPosting(false)} className="text-apple-gray-400 font-light">取消</button>
              <h2 className="font-semibold">發佈見聞</h2>
              <button 
                onClick={handleCreatePost}
                disabled={!newPostContent.trim() || isSubmitting}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${newPostContent.trim() ? 'bg-apple-gray-600 text-white' : 'bg-apple-gray-50 text-apple-gray-300'}`}
              >
                {isSubmitting ? '發布中...' : '發佈'}
              </button>
            </div>
            <textarea
              autoFocus
              placeholder="分享你在旅行中遇到的趣事、美食或提醒大家避雷的事..."
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              className="w-full h-48 bg-transparent text-lg font-light focus:outline-none resize-none leading-relaxed"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};