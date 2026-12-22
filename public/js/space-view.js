// Space:个人主页(封面 / 头像 / 昵称 / 简介 / 作品集 / 自定义文字)+ 图文动态时间线。
// 版式移植自 InternalBeyond-Mobile 的 Space 名片与动态(见 THIRD-PARTY-NOTICES.md);
// 数据走本项目自己的持久化(服务端 lib/space.js),不引入 IB 的好友、评论和可见范围。
//
// ★ 昵称和头像**就是**设置里的 userName / user_avatar:这里改,私聊气泡旁和设置页一起变;
//   那两处改,名片也跟着变。Space 自己只存封面、简介、作品集、自定义文字和动态。
// ★ 这一页只读 state、只出 HTML。上传、发帖、删除都在壳(app.js)的动作委托里。
import { esc, escAttr, monogram } from './util.js';
import { state, protectedAssetUrl } from './state.js';

const COVER_RATIOS = [['21/9', '21 : 9(窄条)'], ['16/6', '16 : 6(默认 · 横幅)'], ['16/9', '16 : 9'], ['3/2', '3 : 2'], ['4/3', '4 : 3'], ['1/1', '1 : 1(方形)']];
const COVER_POSITIONS = [['12%', '偏上'], ['42%', '居中偏上'], ['50%', '居中'], ['78%', '偏下']];
const POST_IMAGE_LIMIT = 9;

const sv = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const SP_ICONS = {
  more: sv('<circle cx="12" cy="5.2" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.8" r="1.7"/>'),
  pic: sv('<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><circle cx="9" cy="9" r="1.8"/><path d="M20.5 15.5l-4.6-4.6-8.4 8.4"/>'),
  send: sv('<path d="M4.5 12.1 20 4.5l-4.2 15-4.6-6.1z"/><path d="M11.2 13.4 20 4.5"/>'),
  back: sv('<path d="M15 5l-7 7 7 7"/>'),
  user: sv('<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
  image: sv('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 15.5l4.6-4.4 4 3.8 2.6-2.4 5.8 5"/>'),
  grid: sv('<rect x="4" y="4" width="7" height="7" rx="2.6"/><rect x="13" y="4" width="7" height="7" rx="2.6"/><rect x="4" y="13" width="7" height="7" rx="2.6"/><rect x="13" y="13" width="7" height="7" rx="2.6"/>'),
};

const emptySpace = () => ({ profile: { bio: '', custom_text: '', cover: '', cover_ar: '16/6', cover_pos: '42%', gallery: ['', '', ''] }, posts: [] });

function spaceData() {
  const space = state.space && typeof state.space === 'object' ? state.space : emptySpace();
  const profile = { ...emptySpace().profile, ...(space.profile || {}) };
  return { profile, posts: Array.isArray(space.posts) ? space.posts : [] };
}

const asset = (url) => escAttr(protectedAssetUrl(url));
// url() 里的值再包一层引号转义:地址是服务端白名单过的 /uploads/…,这里只是不把引号留给它。
const cssUrl = (url) => `url('${asset(url).replace(/'/g, '%27')}')`;

// 头像:有图用图,没有就是衬线首字母。图挂了(口令过期 401)摘掉 img 露出首字母。
function avatarHtml(cls, name, url) {
  const letter = esc(monogram(name));
  if (!url) return `<span class="${cls}">${letter}</span>`;
  return `<span class="${cls} has-img">${letter}<img src="${asset(url)}" alt="" onerror="this.remove();this.parentNode&&this.parentNode.classList.remove('has-img')"></span>`;
}

// 动态的时间:一小时内说「N 分钟前」,当天说「HH:MM」,再早给日期。
function postTime(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = now.getTime() - date.getTime();
  const two = (n) => String(n).padStart(2, '0');
  if (diff >= 0 && diff < 60 * 1000) return '刚刚';
  if (diff >= 0 && diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  const clock = `${two(date.getHours())}:${two(date.getMinutes())}`;
  if (date.toDateString() === now.toDateString()) return clock;
  const day = `${date.getMonth() + 1}月${date.getDate()}日`;
  return date.getFullYear() === now.getFullYear() ? `${day} ${clock}` : `${date.getFullYear()}年${day}`;
}

function handleOf(s) {
  return `@${String(s.appName || 'CC Companion').replace(/\s+/g, '')}`;
}

function renderProfileCard(s, profile) {
  const name = s.userName || '你';
  const gallery = (profile.gallery || []).filter(Boolean);
  return `
    <section class="pf-card" aria-label="个人主页">
      <div class="pf-cover${profile.cover ? '' : ' nocover'}" style="--cover-ar:${escAttr(profile.cover_ar)};--cover-pos:${escAttr(profile.cover_pos)}">
        ${profile.cover ? `<img src="${asset(profile.cover)}" alt="" onerror="this.remove();this.parentNode&&this.parentNode.classList.add('nocover')">` : ''}
      </div>
      <div class="pf-head">
        ${avatarHtml('pf-avatar', name, s.user_avatar)}
        <div class="pf-hmain"><div class="pf-name">${esc(name)}</div><div class="bxp-at">${esc(handleOf(s))}</div></div>
        <button type="button" class="bxp-more" data-action="space-edit" aria-label="编辑主页">${SP_ICONS.more}</button>
      </div>
      ${profile.bio ? `<p class="pf-bio">${esc(profile.bio)}</p>` : '<p class="pf-bio pf-bio-empty">还没有写个人简介。</p>'}
      ${gallery.length ? `<div class="pf-gallery">${(profile.gallery || []).map((url, i) => url
        ? `<button type="button" class="pf-g" style="background-image:${cssUrl(url)}" data-action="open-lightbox" data-url="${asset(url)}" data-name="作品 ${i + 1}" aria-label="查看作品 ${i + 1}"></button>`
        : '<span class="pf-g" aria-hidden="true"></span>').join('')}</div>` : ''}
      ${profile.custom_text ? `<p class="pf-custom">${esc(profile.custom_text)}</p>` : ''}
    </section>`;
}

function renderComposer() {
  const draft = state.spaceDraft || { text: '', images: [] };
  const images = Array.isArray(draft.images) ? draft.images : [];
  const busy = Boolean(state.spaceBusy);
  return `
    <form class="bx-compose glass" data-form="space-post" aria-label="发动态">
      <textarea name="text" rows="2" maxlength="4000" placeholder="说点什么…" data-space-draft>${esc(draft.text || '')}</textarea>
      ${images.length ? `<div class="bxc-thumbs">${images.map((url, i) => `
        <span class="bxc-thumb" style="background-image:${cssUrl(url)}">
          <button type="button" data-action="space-draft-remove" data-index="${i}" aria-label="移除第 ${i + 1} 张图">×</button>
        </span>`).join('')}</div>` : ''}
      <div class="bxc-row">
        <button type="button" class="ibfc-tool" data-action="space-draft-pick" aria-label="添加图片"${images.length >= POST_IMAGE_LIMIT || busy ? ' disabled' : ''}>${SP_ICONS.pic}</button>
        ${state.spaceStatus ? `<span class="bxc-status">${esc(state.spaceStatus)}</span>` : ''}
        <button type="submit" class="ibfc-send"${busy ? ' disabled' : ''}>${SP_ICONS.send}发布</button>
      </div>
    </form>`;
}

function renderPost(post, s) {
  const name = s.userName || '你';
  const images = Array.isArray(post.images) ? post.images : [];
  const open = String(state.spaceMenu) === String(post.id);
  return `
    <article class="bx-post" data-post-id="${escAttr(String(post.id))}">
      <div class="bx-ph bx-avaline">
        ${avatarHtml('li-ava', name, s.user_avatar)}
        <span class="bx-aname">${esc(name)}</span>
        <span class="bx-hdl">${esc(handleOf(s))}</span>
        <span class="bx-lab" aria-hidden="true">/</span>
        <time class="bx-time" datetime="${escAttr(post.created_at || '')}">${esc(postTime(post.created_at))}</time>
      </div>
      <button type="button" class="bx-more" data-action="space-post-menu" data-id="${escAttr(String(post.id))}" aria-label="更多" aria-expanded="${open}">${SP_ICONS.more}</button>
      ${open ? `<div class="bx-menu" role="menu"><button type="button" role="menuitem" class="bx-menu-del" data-action="space-post-delete" data-id="${escAttr(String(post.id))}">删除这条动态</button></div>` : ''}
      ${post.text ? `<div class="bx-text">${esc(post.text)}</div>` : ''}
      ${images.length ? `<div class="bx-imgs n${Math.min(images.length, 3)}">${images.map((url, i) => `
        <button type="button" class="bx-img" style="background-image:${cssUrl(url)}" data-action="open-lightbox" data-url="${asset(url)}" data-name="图 ${i + 1}" aria-label="查看第 ${i + 1} 张图"></button>`).join('')}</div>` : ''}
    </article>`;
}

function renderFeed(posts, s) {
  if (!state.spaceLoaded && !posts.length) return '<div class="bx-empty glass">读取中…</div>';
  if (!posts.length) return '<div class="bx-empty glass">还没有动态。写下第一条吧。</div>';
  return `<section id="pf-feed" class="bx-feed" aria-label="动态时间线">${posts.map((p) => renderPost(p, s)).join('')}</section>`;
}

const options = (list, current) => list.map(([value, label]) => `<option value="${escAttr(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`).join('');

// 编辑页:整屏盖上来的一层(IB 的 .sub),顶上是标题条,底下是保存。
// ★ 图片(头像/封面/作品集)点了就传、传完即存;文字和下拉在按「保存」时一起存。
function renderSpaceEditor(s, profile) {
  const form = state.spaceForm || {};
  const val = (key, fallback) => (Object.prototype.hasOwnProperty.call(form, key) ? form[key] : fallback);
  const gallery = profile.gallery || ['', '', ''];
  return `
    <section class="sub open space-editor" role="dialog" aria-label="编辑主页">
      <header class="sub-head glass">
        <button type="button" class="icon-btn" data-action="space-edit-close" aria-label="返回">${SP_ICONS.back}</button>
        <div class="sub-title">Space</div>
        <span class="icon-btn" aria-hidden="true"></span>
      </header>
      <form class="zone" id="space-profile-form" data-form="space-profile">
        <div class="sec-label">Profile — 名片</div>
        <div class="card fx-card"><div class="fx-ico">${SP_ICONS.user}</div>
          <div class="pset-ava-row">
            <button type="button" class="pset-ava" data-action="pick-avatar" data-field="user_avatar" aria-label="换头像">${avatarHtml('li-ava', s.userName || '你', s.user_avatar)}</button>
            <div class="pset-ava-side">
              <button type="button" class="btn mini" data-action="pick-avatar" data-field="user_avatar">换头像</button>
              ${s.user_avatar ? '<button type="button" class="btn mini" data-action="clear-avatar" data-field="user_avatar">移除</button>' : ''}
            </div>
          </div>
          <p class="hint">头像和昵称与私聊、设置共用同一份,改一处处处生效。</p>
          <div class="f-group"><label for="pset-name">昵称</label><input id="pset-name" name="userName" type="text" maxlength="40" value="${escAttr(val('userName', s.userName || ''))}"></div>
          <div class="f-group"><label for="pset-bio">个人简介</label><textarea id="pset-bio" name="bio" rows="4" maxlength="600">${esc(val('bio', profile.bio))}</textarea></div>
          <div class="f-group" style="margin-bottom:0"><label for="pset-custom">自定义文本 <span class="lb-note">(以引文形式展示在名片末尾)</span></label><textarea id="pset-custom" name="custom_text" rows="3" maxlength="600">${esc(val('custom_text', profile.custom_text))}</textarea></div>
        </div>
        <div class="sec-label">Cover — 封面</div>
        <div class="card fx-card"><div class="fx-ico">${SP_ICONS.image}</div>
          <div class="f-group">
            ${profile.cover ? `<div class="bg-preview"><img src="${asset(profile.cover)}" alt="封面预览"></div>` : ''}
            <div class="btn-row">
              <button type="button" class="btn" data-action="space-pick-cover">上传封面图</button>
              ${profile.cover ? '<button type="button" class="btn" data-action="space-clear-cover">移除</button>' : ''}
            </div>
          </div>
          <div class="f-row">
            <div class="f-group"><label for="pset-ar">展示比例</label><div class="sel"><select id="pset-ar" name="cover_ar">${options(COVER_RATIOS, val('cover_ar', profile.cover_ar))}</select></div></div>
            <div class="f-group"><label for="pset-pos">裁切位置</label><div class="sel"><select id="pset-pos" name="cover_pos">${options(COVER_POSITIONS, val('cover_pos', profile.cover_pos))}</select></div></div>
          </div>
          <p class="hint" style="margin:0">封面按所选比例裁切显示,头像压在封面下缘。</p>
        </div>
        <div class="sec-label">Gallery — 作品集</div>
        <div class="card fx-card"><div class="fx-ico">${SP_ICONS.grid}</div>
          <div class="gal-grid">${[0, 1, 2].map((i) => gallery[i]
            ? `<div class="gal-slot has" style="background-image:${cssUrl(gallery[i])}">
                 <button type="button" class="gal-pick" data-action="space-pick-gallery" data-index="${i}" aria-label="更换作品 ${i + 1}"></button>
                 <button type="button" class="gal-x" data-action="space-clear-gallery" data-index="${i}" aria-label="移除作品 ${i + 1}">×</button></div>`
            : `<button type="button" class="gal-slot" data-action="space-pick-gallery" data-index="${i}" aria-label="添加作品 ${i + 1}">＋</button>`).join('')}</div>
          <p class="hint">三张自定义图片,展示在名片上。</p>
        </div>
        ${state.spaceStatus ? `<p class="hint space-editor-status">${esc(state.spaceStatus)}</p>` : ''}
      </form>
      <footer class="sub-foot glass"><button type="submit" form="space-profile-form" class="btn primary">保存设置</button></footer>
    </section>`;
}

function renderSpace() {
  const s = state.settings || {};
  const { profile, posts } = spaceData();
  return `
    <div class="space-view">
      ${renderProfileCard(s, profile)}
      ${renderComposer()}
      ${renderFeed(posts, s)}
    </div>
    ${state.spaceMenu != null ? '<button type="button" class="bx-menu-backdrop" data-action="space-post-menu" aria-label="收起菜单"></button>' : ''}
    ${state.spaceEditing ? renderSpaceEditor(s, profile) : ''}`;
}

export { renderSpace, spaceData, postTime, emptySpace, POST_IMAGE_LIMIT };
