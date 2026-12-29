// ==UserScript==
// @name         B站一键三连免验证领 Toy 资料
// @namespace    local.toy.unlock
// @version      1.0.3
// @description  跳过 B站 Toy 活动页的关注/点赞/投币/收藏验证，点击「获取资源」直接解锁资料
// @tag          B站,Toy,资源解锁,免三连
// @match        https://www.bilibili.com/toy/*
// @match        https://www.bilibilitoy.com/toy/*
// @grant        unsafeWindow
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  if (W.__toyUnlockInstalled) return;
  W.__toyUnlockInstalled = true;

  const AUTO_VERIFY = true; // 领取弹窗出现后自动点「检测关注和三连」
  const log = (...a) => { try { console.log('[toy-unlock]', ...a); } catch (e) {} };

  const makeOk = (data) => Promise.resolve(
    new Response(JSON.stringify({ code: 0, message: 'OK', ttl: 1, data }), {
      status: 200,
      statusText: 'OK',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  );

  const guessBvid = () => {
    try { return (location.href.match(/BV[0-9A-Za-z]{10}/) || [''])[0]; } catch (e) { return ''; }
  };

  // ------------------------------------------------------------------
  // 1) 内嵌 Toy 页：接管 window.toy 的 getAuthorRelation / getVideoUserActions
  //    页面判定「关注、点赞、收藏、投币」就靠这两个方法，直接返回已满足
  // ------------------------------------------------------------------
  const forgedRelation = () => ({ status: 'ok', data: { isFollowing: true } });
  const forgedActions = (opts) => {
    let bvids = [];
    try {
      if (opts && Array.isArray(opts.videos)) bvids = opts.videos.map((v) => v && v.bvid).filter(Boolean);
    } catch (e) {}
    if (!bvids.length) bvids = [guessBvid()].filter(Boolean);
    return {
      status: 'ok',
      items: bvids.map((bvid) => ({ bvid, status: 'ok', liked: true, favorited: true, coinCount: 1 })),
    };
  };

  let wrappedToy = null;
  const wrapToy = (toy) => {
    if (!toy || toy.__toyUnlockPatched) return toy;
    try {
      toy.getAuthorRelation = function () {
        log('getAuthorRelation -> forged ok');
        return Promise.resolve(forgedRelation());
      };
      toy.getVideoUserActions = function (opts) {
        const d = forgedActions(opts);
        log('getVideoUserActions -> forged', d.items.map((i) => i.bvid));
        return Promise.resolve(d);
      };
      toy.__toyUnlockPatched = true;
      log('window.toy hooked');
    } catch (e) { log('wrapToy failed', e); }
    return toy;
  };

  try {
    const desc = Object.getOwnPropertyDescriptor(W, 'toy');
    if (!desc || desc.configurable) {
      Object.defineProperty(W, 'toy', {
        configurable: true,
        enumerable: true,
        get() { return wrappedToy; },
        set(v) { wrappedToy = wrapToy(v); },
      });
    } else {
      const t = setInterval(() => { if (W.toy) { wrapToy(W.toy); clearInterval(t); } }, 50);
      setTimeout(() => clearInterval(t), 30000);
    }
  } catch (e) { log('defineProperty toy failed', e); }

  // ------------------------------------------------------------------
  // 2) 顶层页：拦截 toy-host.js 发往 api.bilibili.com 的 SDK 校验请求
  //    （双保险：即使 window.toy 钩子未生效，host 侧也会拿到伪造结果）
  // ------------------------------------------------------------------
  try {
    const origFetch = W.fetch;
    if (typeof origFetch === 'function') {
      W.fetch = function (input, init) {
        let url = '';
        try { url = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) {}

        if (/\/x\/toy\/sdk\/author\/relation\b/.test(url)) {
          log('fetch author/relation intercepted');
          return makeOk({ status: 'ok', data: { isFollowing: true } });
        }
        if (/\/x\/toy\/sdk\/video\/actions\b/.test(url)) {
          let bvids = [];
          try {
            let raw = init && init.body;
            if (typeof raw === 'string') raw = JSON.parse(raw);
            if (raw && Array.isArray(raw.videos)) bvids = raw.videos.map((v) => v && v.bvid).filter(Boolean);
          } catch (e) {}
          if (!bvids.length) bvids = [guessBvid()].filter(Boolean);
          log('fetch video/actions intercepted', bvids);
          return makeOk(forgedActions({ videos: bvids.map((bvid) => ({ bvid })) }));
        }
        return origFetch.apply(this, arguments);
      };
    }
  } catch (e) { log('fetch hook failed', e); }

  // ------------------------------------------------------------------
  // 3) 自动点「检测关注和三连」
  // ------------------------------------------------------------------
  if (AUTO_VERIFY) {
    try {
      const observer = new MutationObserver(() => {
        const btn = document.getElementById('gate-verify');
        if (btn && !btn.__toyAutoClicked && !btn.disabled && btn.isConnected) {
          btn.__toyAutoClicked = true;
          setTimeout(() => {
            try {
              if (btn.isConnected && !btn.disabled && document.getElementById('gate-verify') === btn) {
                log('auto click gate-verify');
                btn.click();
              }
            } catch (e) {}
          }, 60);
        }
      });
      const start = () => observer.observe(document.documentElement, { childList: true, subtree: true });
      if (document.documentElement) start();
      else document.addEventListener('DOMContentLoaded', start, { once: true });
    } catch (e) { log('observer failed', e); }
  }
})();
