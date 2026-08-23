import React, { useState, useEffect } from 'react';
import { ThumbsUp, Bookmark, MessageCircle, Send, MoreHorizontal, Trash2, Edit2, ShieldAlert, ArrowUp } from 'lucide-react';
import { BarPost, UserProfile } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const API_BASE_URL = 'http://localhost:5000/api';

interface BarPostCardProps {
  post: BarPost;
  author?: UserProfile;
  onChatClick?: (roomId: string) => void;
  onAvatarClick?: (uid: string) => void;
  onDelete?: () => void;
}

interface BarComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export const BarPostCard: React.FC<BarPostCardProps> = ({ 
  post, 
  author, 
  onChatClick, 
  onAvatarClick,
  onDelete 
}) => {
  const { user } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [displayContent, setDisplayContent] = useState(post.content);
  const [editedContent, setEditedContent] = useState(post.content);
  const [isLiked, setIsLiked] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [favoritesCount, setFavoritesCount] = useState(post.favoritesCount || 0);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<BarComment[]>([]);
  const [commentAuthors, setCommentAuthors] = useState<Record<string, UserProfile>>({});
  const [newComment, setNewComment] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);

  // 初始化重置資料與檢查該使用者按讚/收藏狀態
  useEffect(() => {
    setDisplayContent(post.content);
    setEditedContent(post.content);
    setLikesCount(post.likesCount || 0);
    setFavoritesCount(post.favoritesCount || 0);

    const currentUid = user?.uid || '1';

    // 檢查按讚狀態
    fetch(`${API_BASE_URL}/posts/${post.id}/like-status?userId=${currentUid}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setIsLiked(data.isLiked);
      })
      .catch(() => {});

    // 檢查收藏狀態
    fetch(`${API_BASE_URL}/posts/${post.id}/favorite-status?userId=${currentUid}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setIsFavorited(data.isFavorited);
      })
      .catch(() => {});
  }, [post, user?.uid]);
  // 1. 取得該貼文的留言列表
  useEffect(() => {
    if (showComments) {
      fetch(`${API_BASE_URL}/posts/${post.id}/comments`)
        .then((res) => res.json())
        .then((result) => {
          if (result.success && Array.isArray(result.data)) {
            setComments(result.data);
          }
        })
        .catch((err) => console.warn('無法獲取貼文留言:', err));
    }
  }, [post.id, showComments]);

  // 2. 按讚處理
  const handleToggleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    
    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);
    setLikesCount((prev) => (newIsLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      await fetch(`${API_BASE_URL}/posts/${post.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, isLiked: newIsLiked }),
      });
    } catch (e) {
      console.warn('按讚 API 失敗:', e);
    }
  };

  // 3. 收藏處理
  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;

    const newIsFavorited = !isFavorited;
    setIsFavorited(newIsFavorited);
    setFavoritesCount((prev) => (newIsFavorited ? prev + 1 : Math.max(0, prev - 1)));

    try {
      await fetch(`${API_BASE_URL}/posts/${post.id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, isFavorited: newIsFavorited }),
      });
    } catch (e) {
      console.warn('收藏 API 失敗:', e);
    }
  };

  // 4. 發布留言
  const handlePostComment = async () => {
    if (!newComment.trim() || !user || isPostingComment) return;
    setIsPostingComment(true);

    try {
      const res = await fetch(`${API_BASE_URL}/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: user.uid,
          content: newComment,
        }),
      });

      if (res.ok) {
        const addedComment: BarComment = {
          id: String(Date.now()),
          authorId: user.uid,
          content: newComment,
          createdAt: new Date().toISOString(),
        };
        setComments((prev) => [addedComment, ...prev]);
        setNewComment('');
      }
    } catch (e) {
      console.error('留言發布失敗:', e);
    } finally {
      setIsPostingComment(false);
    }
  };

  // 5. 聊天與刪除/編輯/檢舉
  const handleChat = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || user.uid === post.authorId) return;
    if (onChatClick) onChatClick(`room_${post.authorId}`);
  };

  const handleDelete = async () => {
    setShowMenu(false);
    if (onDelete) {
      onDelete();
    } else {
      if (!confirm('確定要刪除這則貼文嗎？')) return;
      try {
        await fetch(`${API_BASE_URL}/posts/${post.id}`, { method: 'DELETE' });
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleUpdate = async () => {
    if (!editedContent.trim()) return;
    try {
      await fetch(`${API_BASE_URL}/posts/${post.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editedContent }),
      });
      setDisplayContent(editedContent);
      setIsEditing(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleReport = (e: React.MouseEvent) => {
    e.stopPropagation();
    alert('感謝您的回報，我們會盡快處理！');
    setShowMenu(false);
  };

  const isAuthor = user?.uid === post.authorId || post.authorId === '1';

  return (
    <div className="border-b border-apple-gray-100/50 py-5 px-5 bg-white transition-colors">
      <div className="flex gap-4">
        {/* Avatar */}
        <div className="flex flex-col items-center gap-2">
          <div 
            className="w-12 h-12 rounded-full bg-apple-gray-50 border border-apple-gray-100 overflow-hidden shadow-apple-sm cursor-pointer hover:opacity-80 active:scale-95 transition-all"
            onClick={() => onAvatarClick?.(post.authorId)}
          >
            {author?.avatarUrl ? (
              <img src={author.avatarUrl} alt={author.displayName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-apple-gray-300 font-bold">
                {author?.displayName?.[0] || '?'}
              </div>
            )}
          </div>
          <div className="w-0.5 grow bg-apple-gray-100 rounded-full my-1 opacity-40" />
        </div>

        {/* Content */}
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex flex-col cursor-pointer hover:text-apple-blue transition-colors group" onClick={() => onAvatarClick?.(post.authorId)}>
               <span className="font-bold text-sm tracking-tight group-hover:underline">{author?.displayName || '用戶'}</span>
               <span className="text-[10px] text-apple-gray-300 font-medium">@{author?.username || 'unknown'}</span>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-apple-gray-300">
                {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : '剛剛'}
              </span>
              {user && (
              <div className="relative">
                <button 
                  onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
                  className="text-apple-gray-200 hover:text-apple-gray-400 p-1"
                >
                  <MoreHorizontal size={18} />
                </button>
                <AnimatePresence>
                  {showMenu && (
                    <>
                      <div className="fixed inset-0 z-[101]" onClick={() => setShowMenu(false)} />
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        className="absolute right-0 top-full mt-2 w-32 bg-white rounded-2xl shadow-xl border border-apple-gray-100 overflow-hidden z-[102]"
                      >
                        {isAuthor ? (
                          <>
                            <button 
                              onClick={(e) => { e.stopPropagation(); setIsEditing(true); setShowMenu(false); }}
                              className="w-full flex items-center gap-2 px-4 py-3 text-xs font-bold text-apple-gray-600 active:bg-apple-gray-50 transition-colors"
                            >
                              <Edit2 size={14} /> 編輯
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleDelete(); }}
                              className="w-full flex items-center gap-2 px-4 py-3 text-xs font-bold text-red-500 active:bg-apple-gray-50 border-t border-apple-gray-50 transition-colors"
                            >
                              <Trash2 size={14} /> 刪除
                            </button>
                          </>
                        ) : (
                          <button 
                            onClick={handleReport}
                            className="w-full flex items-center gap-2 px-4 py-3 text-xs font-bold text-red-500 active:bg-apple-gray-50 transition-colors"
                          >
                            <ShieldAlert size={14} /> 檢舉
                          </button>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-2">
              <textarea 
                value={editedContent}
                onChange={e => setEditedContent(e.target.value)}
                className="w-full p-3 bg-apple-gray-50 rounded-xl text-sm focus:outline-none border border-apple-gray-100"
                rows={3}
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setIsEditing(false)} className="text-xs font-bold text-apple-gray-300 px-3 py-1.5">取消</button>
                <button onClick={handleUpdate} className="text-xs font-bold text-white bg-apple-blue px-3 py-1.5 rounded-lg shadow-sm">完成</button>
              </div>
            </div>
          ) : (
            <p className="text-[15px] leading-relaxed font-normal text-apple-gray-600 whitespace-pre-wrap">
              {displayContent}
            </p>
          )}

          {post.imageUrl && (
            <div className="rounded-[24px] overflow-hidden border border-apple-gray-100 my-3 shadow-apple-sm">
              <img src={post.imageUrl} alt="post" className="w-full h-auto max-h-96 object-cover" />
            </div>
          )}

          <div className="flex items-center gap-7 pt-2 text-apple-gray-300">
            <button 
              onClick={handleToggleLike}
              className={`flex items-center gap-1.5 active:scale-90 transition-transform ${isLiked ? 'text-apple-blue' : 'hover:text-apple-blue'}`}
            >
              <ThumbsUp size={20} fill={isLiked ? "currentColor" : "none"} strokeWidth={2} />
              {likesCount > 0 && <span className="text-[11px] font-bold">{likesCount}</span>}
            </button>
            <button 
              onClick={() => setShowComments(!showComments)}
              className={`flex items-center gap-1.5 active:scale-90 transition-transform ${showComments ? 'text-apple-blue' : 'hover:text-apple-blue'}`}
            >
              <MessageCircle size={20} strokeWidth={2} />
              {(post.commentsCount || comments.length) > 0 && <span className="text-[11px] font-bold">{post.commentsCount || comments.length}</span>}
            </button>
            <button 
              onClick={handleToggleFavorite}
              className={`flex items-center gap-1.5 active:scale-90 transition-transform ${isFavorited ? 'text-red-500' : 'hover:text-red-500'}`}
            >
              <Bookmark size={20} fill={isFavorited ? "currentColor" : "none"} strokeWidth={2} />
              {favoritesCount > 0 && <span className="text-[11px] font-bold">{favoritesCount}</span>}
            </button>
            <button 
              onClick={handleChat}
              className="flex items-center gap-1.5 active:scale-90 transition-transform hover:text-apple-blue"
            >
              <Send size={20} strokeWidth={2} />
            </button>
          </div>

          {/* Comments Section */}
          <AnimatePresence>
            {showComments && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden space-y-4 pt-4 mt-2 border-t border-apple-gray-50"
              >
                {/* Comment Input */}
                <div className="flex items-center gap-2">
                  <input 
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handlePostComment();
                      }
                    }}
                    placeholder="發表留言..."
                    className="flex-1 h-10 bg-apple-gray-50 rounded-full px-4 text-xs focus:outline-none ring-1 ring-inset ring-apple-gray-100"
                  />
                  <button 
                    type="button"
                    onClick={handlePostComment}
                    disabled={!newComment.trim() || isPostingComment}
                    className="w-10 h-10 rounded-full bg-[#0081d1] text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all shadow-xs flex-shrink-0 cursor-pointer"
                    title="發送留言"
                  >
                    <ArrowUp size={20} strokeWidth={2.5} />
                  </button>
                </div>

                {/* Comment List */}
                <div className="space-y-4 max-h-60 overflow-y-auto no-scrollbar pb-2">
                  {comments.map(c => (
                    <div key={c.id} className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => onAvatarClick?.(c.authorId)}
                        className="w-7 h-7 rounded-full bg-apple-gray-50 flex-shrink-0 overflow-hidden cursor-pointer hover:opacity-80 active:scale-95 transition-all outline-none"
                      >
                        {commentAuthors[c.authorId]?.avatarUrl ? (
                          <img src={commentAuthors[c.authorId].avatarUrl} className="w-full h-full object-cover" alt="頭像" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-apple-gray-200 font-bold lowercase">
                             {commentAuthors[c.authorId]?.displayName?.[0] || '?'}
                          </div>
                        )}
                      </button>
                      <div className="flex-1 bg-apple-gray-50 rounded-2xl px-3 py-2">
                        <div className="flex items-center justify-between">
                          <button 
                            type="button" 
                            onClick={() => onAvatarClick?.(c.authorId)}
                            className="font-bold text-[10px] text-left hover:text-apple-blue transition-colors cursor-pointer outline-none"
                          >
                            {commentAuthors[c.authorId]?.displayName || '用戶'}
                          </button>
                          <span className="text-[8px] text-apple-gray-300">{new Date(c.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-[11px] text-apple-gray-600 mt-0.5 leading-relaxed">{c.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};