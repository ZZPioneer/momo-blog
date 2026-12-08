/**
 * EtherealZenith 原站视觉章节入口。
 *
 * 这里直接渲染原站的 App（组件与数据 100% 保留），仅做三件事：
 * 1. 在 body 上挂 `zenith-root` class，承载作用域化的 Tailwind 样式，
 *    使 createPortal 到 body 的弹层也能命中样式；
 * 2. 接管 dark class（原站挂在 documentElement，这里改挂 body 以隔离 momoblog），
 *    并把原站的明暗状态与 body 同步；
 * 3. 提供一个返回 momoblog 的悬浮入口，避免用户被困在档案页。
 *
 * 数据里的外链图片/音乐已在移植时指向本地 /heritage/ 资源，
 * 组件代码未做任何改动，视觉与原站一致。
 */
import { useEffect } from "react";
import ZenithApp from "./App";
import "./zenith.css";

function BackToMomo() {
  return (
    <a
      href="/"
      className="zenith-back"
      title="返回 Momo 主站"
      aria-label="返回 Momo 主站"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      <span>Momo</span>
    </a>
  );
}

export default function ZenithChapter() {
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;

    // 接管作用域与 dark：body 同时承载 zenith-root 和 dark。
    body.classList.add("zenith-root");

    // 原站 App 会往 documentElement 加/减 dark 并写 localStorage，
    // 这里把 documentElement 的 dark 状态镜像到 body，让 :is(.dark *) 命中。
    const syncDark = () => {
      if (html.classList.contains("dark")) body.classList.add("dark");
      else body.classList.remove("dark");
    };
    syncDark();
    const observer = new MutationObserver(syncDark);
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });

    // 档案页全屏接管：隐藏 momoblog 的滚动限制与悬浮层（body class 由 App.tsx 的 archive-mode 提供）。
    body.style.overflowY = "auto";
    body.style.height = "auto";

    return () => {
      observer.disconnect();
      body.classList.remove("zenith-root");
      body.classList.remove("dark");
      html.classList.remove("dark");
      body.style.overflowY = "";
      body.style.height = "";
    };
  }, []);

  return (
    <>
      <ZenithApp />
      <BackToMomo />
    </>
  );
}
