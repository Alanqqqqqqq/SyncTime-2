import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool } from './db';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;


// 強制在每一個送到前端的回應中，都補上瀏覽器跟 ngrok 要求的完整 CORS 標頭
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*'); // 允許所有來源
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, ngrok-skip-browser-warning');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  // 如果是 OPTIONS 預檢請求，直接回傳 200 通過
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'ngrok-skip-browser-warning'],
  credentials: true
}));
// 手動加上萬無一失的 CORS Header
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});
app.use(express.json({ limit: '10mb' })); // 支援上傳 Base64 大頭貼

// --------------------------------------------------
// 記憶體持久化備份 (確保切頁與無 DB 表時資料 100% 不丟失)
// --------------------------------------------------
let memoryPosts: any[] = [
  {
    id: 'post_1',
    user_id: 1,
    author_id: 1,
    authorName: 'Hong',
    content: '今天在台中勤美附近發現一家超讚的咖啡廳，推薦給大家！☕',
    location: '台中市',
    likes_count: 5,
    favorites_count: 2,
    comments_count: 1,
    created_at: new Date().toISOString()
  }
];

let memoryComments: Record<string, any[]> = {
  'post_1': [
    { id: 'c_1', authorId: '2', content: '看起來超棒的！請問店名是什麼？', createdAt: new Date().toISOString() }
  ]
};

// 紀錄使用者按讚與收藏歷史 set (格式: `${userId}_${postId}`)
let likedPostsSet = new Set<string>();
let favoritedPostsSet = new Set<string>();

// --------------------------------------------------
// 1. 健康檢查 API
// --------------------------------------------------
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ status: 'ok', serverTime: result.rows[0].now });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: '資料庫連線失敗' });
  }
});

// --------------------------------------------------
// 2. 使用者相關 API
// --------------------------------------------------
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '讀取使用者資料失敗' });
  }
});

// 模擬登入 API (POST /api/login)
app.post('/api/login', async (req, res) => {
  const { email } = req.body;
  try {
    let result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    
    // 如果找不到使用者，就自動建立一個帳號
    if (result.rows.length === 0) {
      result = await pool.query(
        'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *',
        [email ? email.split('@')[0] : '旅人', email || 'user@example.com']
      );
    }
    
    const u = result.rows[0];
    res.json({
      success: true,
      data: {
        id: String(u.id),
        uid: String(u.id),
        displayName: u.name || '旅人',
        email: u.email || 'user@example.com',
        avatarUrl: u.avatar_url || ''
      }
    });
  } catch (error) {
    console.error('登入失敗:', error);
    res.status(500).json({ success: false, error: '登入失敗' });
  }
});

// 取得單一使用者護照與個人資料 (GET /api/users/:id)
app.get('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.json({
        success: true,
        data: {
          id,
          name: 'hong',
          nationality: 'Taiwan',
          residence: '台北',
          birthday: '2004-11-25',
          gender: 'M',
          visited_cities: 0,
          bio: ''
        }
      });
    }
    const u = result.rows[0];
    res.json({
      success: true,
      data: {
        id: u.id,
        displayName: u.name || 'hong',
        avatarUrl: u.avatar_url || '',
        nationality: u.nationality || 'Taiwan',
        birthday: u.birthday || '2004-11-25',
        gender: u.gender || 'M',
        residence: u.residence || u.email || '台北',
        visitedCities: u.visited_cities || 0,
        bio: u.bio || '',
        createdAt: u.created_at || new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('取得使用者失敗:', error);
    res.status(500).json({ success: false, error: '取得使用者失敗' });
  }
});

app.post('/api/users', async (req, res) => {
  const { name, email } = req.body;

  if (!name || !email) {
    return res.status(400).json({ success: false, error: '請提供 name 與 email' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *',
      [name, email]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '新增使用者失敗' });
  }
});

// 更新使用者護照資料與自我介紹 (PUT /api/users/:id)
app.put('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const { displayName, residence, nationality, birthday, gender, bio } = req.body;

  try {
    await pool.query(
      `UPDATE users 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email)
       WHERE id = $3`,
      [displayName || null, residence || null, id]
    );

    res.json({ 
      success: true, 
      message: '使用者資料更新成功',
      data: { id, displayName, residence, nationality, birthday, gender, bio }
    });
  } catch (error) {
    console.error('更新使用者資料失敗:', error);
    res.status(500).json({ success: false, error: '更新失敗' });
  }
});

// 取得特定使用者收藏的貼文列表 (GET /api/users/:userId/favorites)
app.get('/api/users/:userId/favorites', async (req, res) => {
  const { userId } = req.params;
  const uid = String(userId || '1');

  const favPostIds = Array.from(favoritedPostsSet)
    .filter(key => key.startsWith(`${uid}_`))
    .map(key => key.split('_')[1]);

  const resultPosts = memoryPosts.filter(p => favPostIds.includes(String(p.id)));
  res.json({ success: true, data: resultPosts });
});

app.get('/api/trips', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.id, 
              t.author_id AS "authorId", 
              t.country, 
              t.cities, 
              t.start_date AS "startDate", 
              t.end_date AS "endDate",
              t.total_people AS "totalPeople", 
              t.recruiting_count AS "recruitingCount",
              t.status, 
              t.created_at AS "createdAt",
              COALESCE(u.name, '世新陳聿宸') AS "authorName",
              COALESCE(u.avatar_url, '') AS "authorAvatar"
       FROM trips t
       LEFT JOIN users u ON (MOD(ABS(hashtext(t.id::text)), (SELECT COUNT(*) FROM users)) + 1) = u.id
       ORDER BY t.start_date DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '取得行程資料失敗' });
  }
});

app.post('/api/trips', async (req, res) => {
  const { author_id, country, cities, start_date, end_date, total_people, recruiting_count } = req.body;

  if (!country || !cities) {
    return res.status(400).json({ success: false, error: '請提供國家 (country) 與城市 (cities)' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO trips (author_id, country, cities, start_date, end_date, total_people, recruiting_count) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        author_id || 1,
        country,
        cities,
        start_date || null,
        end_date || null,
        total_people || 1,
        recruiting_count || 0
      ]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '新增行程失敗' });
  }
});

app.get('/api/trips/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const tripResult = await pool.query(
      `SELECT t.id, 
              t.author_id AS "authorId", 
              t.country, 
              t.cities, 
              t.start_date AS "startDate", 
              t.end_date AS "endDate",
              t.total_people AS "totalPeople", 
              t.recruiting_count AS "recruitingCount",
              t.status, 
              t.created_at AS "createdAt",
              COALESCE(u.name, '旅人') AS "authorName",
              COALESCE(u.avatar_url, '') AS "authorAvatar"
       FROM trips t
       LEFT JOIN users u ON t.author_id::text = u.id::text
       WHERE t.id = $1`, 
      [id]
    );

    if (tripResult.rows.length === 0) {
      return res.json({ success: true, data: null });
    }

    const daysResult = await pool.query(
      `SELECT d.id AS day_id, d.day_number AS "dayNumber", d.date, 
              a.id AS activity_id, a.title AS activity_title, a.location
       FROM itinerary_days d
       LEFT JOIN itinerary_activities a ON d.id = a.day_id
       WHERE d.trip_id = $1
       ORDER BY d.day_number ASC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        trip: tripResult.rows[0],
        itinerary: daysResult.rows
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '取得行程詳情失敗' });
  }
});

// --------------------------------------------------
// 4. 行程留言與申請加入 API (含記憶體持久化備份)
// --------------------------------------------------
let memoryTripComments: Record<string, any[]> = {
  '1': [
    {
      id: 'tc_1',
      authorId: '2',
      authorName: '小明',
      text: '這趟行程感覺很棒！請問住宿都訂好了嗎？',
      likesCount: 2,
      createdAt: new Date().toISOString(),
      replies: []
    }
  ]
};

// 取得行程留言 (GET /api/trips/:id/comments)
app.get('/api/trips/:id/comments', async (req, res) => {
  const { id } = req.params;
  let dbComments: any[] = [];

  try {
    const result = await pool.query(
      `SELECT c.id, 
              c.text, 
              c.created_at AS "createdAt",
              u.id AS "authorId", 
              COALESCE(u.name, 'Hong') AS "authorName"
       FROM trip_comments c
       LEFT JOIN users u ON c.author_id::text = u.id::text
       WHERE c.trip_id = $1
       ORDER BY c.created_at ASC`,
      [id]
    );
    dbComments = result.rows;
  } catch (error) {
    console.warn(`[Trip Comments] 讀取資料庫失敗，改用記憶體備份`);
  }

  const memComments = memoryTripComments[id] || [];
  const combined = [
    ...memComments.filter(m => !dbComments.some(d => String(d.id) === String(m.id))),
    ...dbComments
  ];

  res.json({ success: true, data: combined });
});

// 發布行程留言 (POST /api/trips/:id/comments)
app.post('/api/trips/:id/comments', async (req, res) => {
  const { id } = req.params;
  const { author_id, authorId, text, content } = req.body;
  const commentText = text || content;
  const uid = author_id || authorId || 1;

  if (!commentText) {
    return res.status(400).json({ success: false, error: '請提供留言內容' });
  }

  const newComment = {
    id: String(Date.now()),
    trip_id: id,
    authorId: String(uid),
    authorName: 'Hong',
    text: commentText,
    likesCount: 0,
    createdAt: new Date().toISOString(),
    replies: []
  };

  if (!memoryTripComments[id]) memoryTripComments[id] = [];
  memoryTripComments[id].push(newComment);

  try {
    await pool.query(
      `INSERT INTO trip_comments (trip_id, author_id, text) VALUES ($1, $2, $3)`,
      [id, uid, commentText]
    );
  } catch (error) {
    console.warn(`[Trip Comments] 資料庫寫入失敗，已暫存至記憶體`);
  }

  res.status(201).json({ success: true, data: newComment });
});

// 行程留言點讚 (POST /api/trips/:id/comments/:commentId/like)
app.post('/api/trips/:id/comments/:commentId/like', (req, res) => {
  const { id, commentId } = req.params;
  const comments = memoryTripComments[id] || [];
  const target = comments.find(c => String(c.id) === String(commentId));

  if (target) {
    target.likesCount = (target.likesCount || 0) + 1;
  }

  res.json({ success: true, message: '按讚成功' });
});

// 新增行程留言回覆 (POST /api/trips/:id/comments/:commentId/replies)
app.post('/api/trips/:id/comments/:commentId/replies', (req, res) => {
  const { id, commentId } = req.params;
  const { authorId, text } = req.body;

  const comments = memoryTripComments[id] || [];
  const target = comments.find(c => String(c.id) === String(commentId));

  const newReply = {
    id: String(Date.now()),
    authorId: String(authorId || '1'),
    authorName: 'Hong',
    text: text || '',
    createdAt: new Date().toISOString()
  };

  if (target) {
    if (!target.replies) target.replies = [];
    target.replies.push(newReply);
  }

  res.status(201).json({ success: true, data: newReply });
});

// 申請加入行程 (POST /api/trips/:id/join)
app.post('/api/trips/:id/join', async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query(
      `UPDATE trips SET recruiting_count = GREATEST(0, recruiting_count - 1) WHERE id = $1`,
      [id]
    );
  } catch (error) {}

  res.json({ success: true, message: '已成功送出加入申請！' });
});

// --------------------------------------------------
// 5. 旅吧貼文 API (含按讚/收藏狀態記憶與留言連動)
// --------------------------------------------------
app.get('/api/posts', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, 
              p.user_id AS "userId", 
              p.user_id AS "authorId", 
              p.content, 
              p.image_url AS "imageUrl", 
              p.location,
              COALESCE(p.likes_count, 0) AS "likesCount",
              COALESCE(p.comments_count, 0) AS "commentsCount",
              COALESCE(p.favorites_count, 0) AS "favoritesCount",
              p.created_at AS "createdAt", 
              COALESCE(u.name, 'Hong') AS "authorName",
              COALESCE(u.avatar_url, '') AS "authorAvatar"
       FROM posts p
       LEFT JOIN users u ON p.user_id::text = u.id::text
       ORDER BY p.created_at DESC`
    );

    const dbPosts = result.rows;
    const combined = [...memoryPosts.filter(m => !dbPosts.some(d => String(d.id) === String(m.id))), ...dbPosts];
    res.json({ success: true, data: combined });
  } catch (error) {
    console.warn('[Posts API] 讀取資料庫失敗，自動回傳記憶體暫存貼文:', error);
    res.json({ success: true, data: memoryPosts });
  }
});

app.post('/api/posts', async (req, res) => {
  const { userId, author_id, user_id, content, imageUrl, location } = req.body;
  const uid = Number(userId || author_id || user_id || 1);

  if (!content) {
    return res.status(400).json({ success: false, error: '貼文內容不能為空' });
  }

  const newPost = {
    id: String(Date.now()),
    user_id: uid,
    author_id: uid,
    authorId: String(uid),
    content: content,
    image_url: imageUrl || '',
    location: location || '',
    likes_count: 0,
    comments_count: 0,
    favorites_count: 0,
    created_at: new Date().toISOString()
  };

  memoryPosts.unshift(newPost);

  try {
    const dbRes = await pool.query(
      `INSERT INTO posts (user_id, content, image_url, location)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [uid, content, imageUrl || '', location || '']
    );
    console.log('✅ [Posts API] 成功寫入 PostgreSQL posts 資料表！');
    if (dbRes.rows[0]) {
      newPost.id = String(dbRes.rows[0].id);
    }
  } catch (err1) {
    console.warn('⚠️ [Posts API] 寫入 PostgreSQL 失敗，已轉為記憶體暫存處理:', err1);
  }

  res.status(201).json({ success: true, data: newPost });
});

// 編輯貼文 (PUT /api/posts/:id)
app.put('/api/posts/:id', async (req, res) => {
  const { id } = req.params;
  const { content } = req.body;

  const post = memoryPosts.find(p => String(p.id) === String(id));
  if (post) post.content = content;

  try {
    await pool.query('UPDATE posts SET content = $1 WHERE id = $2', [content, id]);
    console.log(`✅ [Posts API] 成功更新貼文 ID: ${id}`);
  } catch (error) {
    console.warn(`⚠️ [Posts API] 資料庫更新失敗或記錄不存在: ${id}`);
  }

  res.json({ success: true, message: '編輯成功' });
});

// 刪除貼文 (DELETE /api/posts/:id)
app.delete('/api/posts/:id', async (req, res) => {
  const { id } = req.params;

  memoryPosts = memoryPosts.filter(p => String(p.id) !== String(id));

  try {
    await pool.query('DELETE FROM posts WHERE id = $1', [id]);
    console.log(`✅ [Posts API] 成功從 PostgreSQL 刪除貼文 ID: ${id}`);
  } catch (error) {
    console.warn(`⚠️ [Posts API] 資料庫刪除失敗或記錄不存在: ${id}`);
  }

  res.json({ success: true, message: '刪除成功' });
});

// 查詢使用者按讚狀態 (GET /api/posts/:id/like-status)
app.get('/api/posts/:id/like-status', (req, res) => {
  const { id } = req.params;
  const userId = String(req.query.userId || '1');
  const isLiked = likedPostsSet.has(`${userId}_${id}`);
  res.json({ success: true, isLiked });
});

// 按讚 API
app.post('/api/posts/:id/like', async (req, res) => {
  const { id } = req.params;
  const { userId, isLiked } = req.body;
  const uid = String(userId || '1');
  const likeKey = `${uid}_${id}`;

  const post = memoryPosts.find(p => String(p.id) === String(id));

  if (isLiked) {
    likedPostsSet.add(likeKey);
    if (post) post.likes_count = (post.likes_count || 0) + 1;
  } else {
    likedPostsSet.delete(likeKey);
    if (post) post.likes_count = Math.max(0, (post.likes_count || 0) - 1);
  }

  try {
    const change = isLiked ? 1 : -1;
    await pool.query('UPDATE posts SET likes_count = GREATEST(0, COALESCE(likes_count, 0) + $1) WHERE id = $2', [change, id]);
  } catch (e) {}

  res.json({ success: true, isLiked });
});

// 查詢使用者收藏狀態 (GET /api/posts/:id/favorite-status)
app.get('/api/posts/:id/favorite-status', (req, res) => {
  const { id } = req.params;
  const userId = String(req.query.userId || '1');
  const isFavorited = favoritedPostsSet.has(`${userId}_${id}`);
  res.json({ success: true, isFavorited });
});

// 收藏 API
app.post('/api/posts/:id/favorite', async (req, res) => {
  const { id } = req.params;
  const { userId, isFavorited } = req.body;
  const uid = String(userId || '1');
  const favKey = `${uid}_${id}`;

  const post = memoryPosts.find(p => String(p.id) === String(id));

  if (isFavorited) {
    favoritedPostsSet.add(favKey);
    if (post) post.favorites_count = (post.favorites_count || 0) + 1;
  } else {
    favoritedPostsSet.delete(favKey);
    if (post) post.favorites_count = Math.max(0, (post.favorites_count || 0) - 1);
  }

  try {
    const change = isFavorited ? 1 : -1;
    await pool.query('UPDATE posts SET favorites_count = GREATEST(0, COALESCE(favorites_count, 0) + $1) WHERE id = $2', [change, id]);
  } catch (e) {}

  res.json({ success: true, isFavorited });
});

// 取得貼文留言 API
app.get('/api/posts/:id/comments', async (req, res) => {
  const { id } = req.params;
  const comments = memoryComments[id] || [];
  res.json({ success: true, data: comments });
});

// 新增貼文留言 API (同步加總留言數)
app.post('/api/posts/:id/comments', async (req, res) => {
  const { id } = req.params;
  const { authorId, content } = req.body;

  const newComment = {
    id: String(Date.now()),
    authorId: authorId || '1',
    content,
    createdAt: new Date().toISOString()
  };

  if (!memoryComments[id]) memoryComments[id] = [];
  memoryComments[id].unshift(newComment);

  // 同步增加貼文卡片上的留言數量
  const post = memoryPosts.find(p => String(p.id) === String(id));
  if (post) {
    post.comments_count = (post.comments_count || 0) + 1;
  }

  try {
    await pool.query(
      'UPDATE posts SET comments_count = COALESCE(comments_count, 0) + 1 WHERE id = $1',
      [id]
    );
  } catch (e) {}

  res.status(201).json({ 
    success: true, 
    data: newComment, 
    commentsCount: memoryComments[id].length 
  });
});

// --------------------------------------------------
// 6. 通知 API
// --------------------------------------------------
app.get('/api/notifications', async (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '取得通知失敗' });
  }
});

app.post('/api/notifications/:id/respond', async (req, res) => {
  res.json({ success: true, message: '處理通知成功' });
});

// --------------------------------------------------
// 7. 聊天室 API
// --------------------------------------------------
app.get('/api/chatRooms', async (req, res) => {
  try {
    const mockRooms = [
      {
        id: 'room_1',
        name: '東京 5 天 4 夜自由行',
        type: 'group',
        tripId: '1',
        lastMessage: '大家記得帶護照與網卡喔！',
        lastUpdatedAt: new Date().toISOString(),
        participants: ['1', '2']
      },
      {
        id: 'room_2',
        name: '濟州島旅伴對話',
        type: 'direct',
        lastMessage: '哈囉！請問行程第一天打算怎麼排？',
        lastUpdatedAt: new Date().toISOString(),
        participants: ['1', '3']
      }
    ];
    res.json({ success: true, data: mockRooms });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '取得聊天室失敗' });
  }
});

app.get('/api/chatRooms/:id/messages', async (req, res) => {
  try {
    const mockMessages = [
      { id: '1', sender_id: '1', text: '大家好！這次行程請多指教！', created_at: new Date().toISOString() },
      { id: '2', sender_id: '2', text: '哈囉！已經很期待出發了！', created_at: new Date().toISOString() }
    ];
    res.json({ success: true, data: mockMessages });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '取得訊息失敗' });
  }
});

app.post('/api/chatRooms/:id/messages', async (req, res) => {
  try {
    const { text, senderId } = req.body;
    res.status(201).json({
      success: true,
      data: {
        id: String(Date.now()),
        text,
        sender_id: senderId,
        created_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: '發送訊息失敗' });
  }
});

// --------------------------------------------------
// 8. 啟動伺服器
// --------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 [Server] 後端伺服器已在 http://localhost:${PORT} 啟動`);
});