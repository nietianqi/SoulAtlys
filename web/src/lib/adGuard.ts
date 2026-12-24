/**
 * 谷歌的脚本加载以后，站内跳转不会卸掉它，它会跟着用户走，只有整页打开才能清掉。
 * 下面这些是所有人看到都一样的公开内容，带着它切换也不泄露什么，所以照常无刷新切换；
 * 去其他页面（首页、日记、测评、社区、我的、求助……）时整页打开，不让它跟过去。
 * 固定广告位和「看广告」都一样，在 googleScript.ts 加载脚本的地方统一打开。
 * 在日生活的文章能看出一个人的处境，不放进来。改这里时，隐私政策第 6 节和“广告与隐私”也要一起改。
 */
const PUBLIC = /^\/[^/]+\/(tarot\/(guide|cards|spreads)|zodiac|outlook|sky|library)(\/|$)/;
let on = false;

const stays = (pathname: string) => PUBLIC.test(pathname);

function click(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (!a || a.target || a.origin !== window.location.origin || a.pathname === window.location.pathname || stays(a.pathname)) return;
  // 站内链接看到 defaultPrevented 就不再自己跳转，链接上的 onClick 照常执行
  e.preventDefault();
  window.setTimeout(() => window.location.assign(a.href));
}

/** 谷歌的脚本开始加载时调用 */
export function guard() {
  if (on) return;
  on = true;
  window.addEventListener("click", click, true);
}

/** 脚本被拦住或没加载出来，就不用管了 */
export function unguard() {
  on = false;
  window.removeEventListener("click", click, true);
}

/** 每次换页后调用。返回键和按钮跳转不经过链接，到了不该带着脚本的页面就刷新一次 */
export function arrived(pathname: string) {
  if (on && !stays(pathname)) window.location.reload();
}
