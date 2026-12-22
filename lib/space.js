// Space:个人主页(封面 / 简介 / 作品集 / 自定义文字)+ 图文动态时间线。
//
// ★ 名字和头像**不在这里存**。它们就是 settings.userName / settings.user_avatar ——
//   私聊气泡旁、设置页、Space 名片读的是同一个值,改一处三处一起变。
//   在这里另存一份的话,迟早出现「设置里换了头像,名片上还是旧的」。
// ★ 图片一律只收已上传资源的引用(/uploads/…),和头像同一个口径(normalizeAvatar):
//   不把 base64 塞进 store,也不收外链。
// ★ 整块落在 store.space 里:JSON 后端跟着整存;SQLite 后端当一个 kv 键
//   (lib/store-sqlite.js 的 KV_KEYS),不加表、不动 schema 版本,老库不用迁移。
import { store, saveStore, nextId, normalizeAvatar } from './state.js';
import { HttpError } from './http-util.js';

const COVER_RATIOS = ['21/9', '16/6', '16/9', '3/2', '4/3', '1/1'];
const COVER_POSITIONS = ['12%', '42%', '50%', '78%'];
const GALLERY_SLOTS = 3;
const POST_IMAGE_LIMIT = 9;
const POST_TEXT_LIMIT = 4000;
const POST_LIMIT = 2000;

const text = (value, max) => (typeof value === 'string' ? value : '').replace(/\r\n?/g, '\n').slice(0, max);

function normalizeProfile(input) {
  const data = input && typeof input === 'object' ? input : {};
  const gallery = Array.isArray(data.gallery) ? data.gallery : [];
  return {
    bio: text(data.bio, 600).trim(),
    custom_text: text(data.custom_text, 600).trim(),
    cover: normalizeAvatar(data.cover),
    cover_ar: COVER_RATIOS.includes(data.cover_ar) ? data.cover_ar : '16/6',
    cover_pos: COVER_POSITIONS.includes(data.cover_pos) ? data.cover_pos : '42%',
    gallery: Array.from({ length: GALLERY_SLOTS }, (_, i) => normalizeAvatar(gallery[i])),
  };
}

function normalizePost(input) {
  const data = input && typeof input === 'object' ? input : {};
  const id = Number(data.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const images = (Array.isArray(data.images) ? data.images : []).map(normalizeAvatar).filter(Boolean).slice(0, POST_IMAGE_LIMIT);
  const body = text(data.text, POST_TEXT_LIMIT).trim();
  if (!body && !images.length) return null;
  const created = typeof data.created_at === 'string' && !Number.isNaN(Date.parse(data.created_at))
    ? data.created_at : new Date().toISOString();
  return { id, text: body, images, created_at: created };
}

function normalizeSpace(input) {
  const data = input && typeof input === 'object' ? input : {};
  const seen = new Set();
  const posts = [];
  for (const raw of Array.isArray(data.posts) ? data.posts : []) {
    const post = normalizePost(raw);
    if (!post || seen.has(post.id)) continue;
    seen.add(post.id);
    posts.push(post);
  }
  return { profile: normalizeProfile(data.profile), posts };
}

// normalizeStore 把 store.space 原样带过来(它不能 import 这个模块 —— 会成环),
// 所以第一次碰到时在这里洗一遍;洗过的那个对象记下来,之后不重复洗。
let normalized = null;
function ensureSpace() {
  if (store.space !== normalized || !normalized) {
    store.space = normalizeSpace(store.space);
    normalized = store.space;
  }
  return store.space;
}

// 时间线:新的在上。
function publicSpace() {
  const space = ensureSpace();
  return {
    profile: { ...space.profile, gallery: [...space.profile.gallery] },
    posts: [...space.posts].sort((a, b) => b.id - a.id),
  };
}

function updateSpaceProfile(input) {
  const space = ensureSpace();
  const body = input && typeof input === 'object' ? input : {};
  // 只合并送来的字段:表单只改简介时,不该把封面和作品集洗成空。
  const merged = { ...space.profile };
  for (const key of ['bio', 'custom_text', 'cover', 'cover_ar', 'cover_pos', 'gallery']) {
    if (Object.prototype.hasOwnProperty.call(body, key)) merged[key] = body[key];
  }
  space.profile = normalizeProfile(merged);
  saveStore({ kind: 'kv' });
  return publicSpace();
}

function createSpacePost(input) {
  const space = ensureSpace();
  const draft = normalizePost({ ...(input && typeof input === 'object' ? input : {}), id: 1, created_at: new Date().toISOString() });
  if (!draft) throw new HttpError(400, 'empty_post', '动态至少要有一句话或一张图');
  const post = { ...draft, id: nextId('space_post') };
  space.posts.push(post);
  // 只留最近 POST_LIMIT 条,免得 kv 这一格无限长大。
  if (space.posts.length > POST_LIMIT) space.posts.splice(0, space.posts.length - POST_LIMIT);
  saveStore({ kind: 'kv' });   // kv 写入连 counters 一起落盘,重启后不会重发同一个 id
  return post;
}

function deleteSpacePost(id) {
  const space = ensureSpace();
  const before = space.posts.length;
  space.posts = space.posts.filter((post) => post.id !== Number(id));
  if (space.posts.length === before) return false;
  saveStore({ kind: 'kv' });
  return true;
}

export {
  COVER_RATIOS, COVER_POSITIONS, GALLERY_SLOTS, POST_IMAGE_LIMIT,
  normalizeSpace, publicSpace, updateSpaceProfile, createSpacePost, deleteSpacePost,
};
