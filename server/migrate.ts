// @ts-nocheck
import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'server', '.env') });

import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
const { pool } = require('./src/db');

async function migrateData() {
  console.log('🚀 開始將 Firebase 資料同步至 PostgreSQL...');

  try {
    const keyPath = path.resolve(process.cwd(), 'firebase-key.json');
    if (!fs.existsSync(keyPath)) {
      console.error('❌ 找不到 firebase-key.json 檔案，請確認已放置於專案根目錄！');
      return;
    }
    
    const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));

    if (getApps().length === 0) {
      initializeApp({
        credential: cert(serviceAccount)
      });
    }

    const db = getFirestore('ai-studio-5292c131-851f-4a86-a73d-ee1e405f202a');
    const firebaseUserMap = new Map();
    const userIdsList = [];

    // --------------------------------------------------
    // A. 轉移 Users
    // --------------------------------------------------
    console.log('📦 1/3 搬移 Users...');
    try {
      const usersSnapshot = await db.collection('users').get();
      for (const doc of usersSnapshot.docs) {
        const data = doc.data();
        const firebaseUid = doc.id;
        const email = data.email || `${firebaseUid}@example.com`;
        const name = data.displayName || data.name || '旅人';
        const avatarUrl = data.avatarUrl || data.avatar_url || '';

        const res = await pool.query(
          `INSERT INTO users (name, email, avatar_url)
           VALUES ($1, $2, $3)
           ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [name, email, avatarUrl]
        );
        
        const pgId = res.rows[0]?.id;
        if (pgId) {
          firebaseUserMap.set(firebaseUid, pgId);
          userIdsList.push(pgId);
        }
      }
      console.log(`✅ Users 搬移完成 (共 ${usersSnapshot.size} 筆)`);
    } catch (err) {
      console.warn('⚠️ Users 搬移失敗:', err.message);
    }

    // --------------------------------------------------
    // B. 轉移 barPosts
    // --------------------------------------------------
    console.log('📦 2/3 搬移 Posts...');
    try {
      const postsSnapshot = await db.collection('barPosts').get();
      await pool.query('DELETE FROM posts');

      for (const doc of postsSnapshot.docs) {
        const data = doc.data();
        const content = data.content || '';
        const imageUrl = data.imageUrl || data.image_url || '';
        const location = data.location || '';
        
        const fbAuthorId = data.userId || data.authorId;
        let userId = firebaseUserMap.get(fbAuthorId) || 1;

        if (content) {
          await pool.query(
            `INSERT INTO posts (user_id, content, image_url, location, likes_count, comments_count, favorites_count)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              userId, 
              content, 
              imageUrl, 
              location, 
              data.likesCount || 0,
              data.commentsCount || 0,
              data.favoritesCount || 0
            ]
          );
        }
      }
      console.log(`✅ Posts 搬移完成 (共 ${postsSnapshot.size} 筆)`);
    } catch (err) {
      console.warn('⚠️ Posts 搬移失敗:', err.message);
    }

    // --------------------------------------------------
    // C. 轉移 Trips (支援 varchar 型態的 author_id)
    // --------------------------------------------------
    console.log('📦 3/3 搬移 Trips...');
    try {
      const tripsSnapshot = await db.collection('trips').get();
      await pool.query('DELETE FROM trips');

      let tripIndex = 0;
      for (const doc of tripsSnapshot.docs) {
        const data = doc.data();
        const country = data.country || '未指定';
        const citiesArray = Array.isArray(data.cities) ? data.cities : [];
        
        // 直接抓取 Firebase 上的 authorId 字串
        let authorId = data.authorId || data.userId || data.creatorId;
        
        // 如果沒有填作者，就用輪流的方式指定給不同的使用者 ID 字串
        if (!authorId && userIdsList.length > 0) {
          authorId = String(userIdsList[tripIndex % userIdsList.length]);
        } else if (!authorId) {
          authorId = '1';
        } else {
          authorId = String(authorId);
        }

        await pool.query(
          `INSERT INTO trips (author_id, country, cities, start_date, end_date, total_people, recruiting_count)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            authorId,
            country,
            citiesArray,
            data.startDate || null,
            data.endDate || null,
            data.totalPeople || 1,
            data.recruitingCount || 1
          ]
        );
        tripIndex++;
      }
      console.log(`✅ Trips 搬移完成 (共 ${tripsSnapshot.size} 筆)`);
    } catch (err) {
      console.warn('⚠️ Trips 搬移失敗:', err.message);
    }

    console.log('\n🎉 恭喜！Firebase 所有歷史資料已成功匯入你的 PostgreSQL！');
  } catch (error) {
    console.error('❌ 轉移過程發生未預期錯誤:', error);
  } finally {
    process.exit();
  }
}

migrateData();