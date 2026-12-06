import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { useSite } from "./store";
import { watchSiteDay } from "./daily-refresh";
import { themeCatAsset, useSiteTheme } from "./theme";
import { currentPath, withBase } from "./base";
import { mediaUrl, zonedDay } from "../../shared/model";
import { Cat, Dialog, Editable, EditButton } from "./components/Common";
import {
  Hero,
  PhotoCard,
  ClockCard,
  ProjectCard,
  ArticleCard,
  CalendarCard,
  CheckinCard,
  CollectionCard,
  useClock,
  type Panel,
} from "./components/HomeCards";
import { MusicCard } from "./components/Music";
import { ClassicHome } from "./components/ClassicHome";
import { AboutPage } from "./components/AboutPage";
import { LabPage } from "./components/LabPage";
// 档案页：EtherealZenith 原站视觉章节（含作用域化 Tailwind 样式），按需加载。
const ZenithChapter = lazy(() =>
  import("./zenith").then((module) => ({ default: module.default })),
);
import { FloatingMusic } from "./components/FloatingMusic";
import { ModeToggle, type HomeMode } from "./components/ModeToggle";
import { AdminBar, LoginDialog } from "./components/Auth";
import type { EditorSection } from "./components/Editor";
import {
  usePageNavigation,
  pageUrl,
  pageNames,
  sectionNames,
  type Page,
  type Section,
} from "./navigation";
const Editor = lazy(() =>
  import("./components/Editor").then((module) => ({ default: module.Editor })),
);
const ThemePicker = lazy(() =>
  import("./components/ThemePicker").then((module) => ({
    default: module.ThemePicker,
  })),
);
const ContentDialog = lazy(() =>
  import("./components/Drawers").then((module) => ({
    default: module.ContentDialog,
  })),
);
const ContentPage = lazy(() =>
  import("./components/Drawers").then((module) => ({
    default: module.ContentPage,
  })),
);
const InboxDialog = lazy(() =>
  import("./components/Contact").then((module) => ({
    default: module.InboxDialog,
  })),
);
function ModalFallback({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="正在打开…" onClose={onClose}>
      <p>稍等一下，内容马上就好。</p>
    </Dialog>
  );
}
export default function App() {
  const {
    home,
    content,
    loading,
    error,
    refresh,
    toast,
    auth,
    refreshAuth,
    editing,
  } = useSite();
  useSiteTheme(content?.theme);
  const avatarId = home?.content.profile.avatarId;
  const fallbackIcon = themeCatAsset(home?.content.theme);
  useEffect(() => {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!favicon) return;
    favicon.type = avatarId ? "image/webp" : "image/svg+xml";
    favicon.href = avatarId ? mediaUrl(avatarId, true) : fallbackIcon;
  }, [avatarId, fallbackIcon]);
  const [panel, setPanel] = useState<{ kind: Panel; id?: string } | null>(null),
    [editor, setEditor] = useState<EditorSection | null>(null),
    [login, setLogin] = useState(currentPath() === "/login");
  const route = usePageNavigation();
  const [inbox, setInbox] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [homeMode, setHomeMode] = useState<HomeMode>(() => {
    const saved = localStorage.getItem("momoblog:homeMode");
    return saved === "classic" ? "classic" : "bento";
  });
  const [modeSwitching, setModeSwitching] = useState(false);
  useEffect(() => {
    localStorage.setItem("momoblog:homeMode", homeMode);
  }, [homeMode]);
  // 经典模式是阅读流布局，暂时收起左下角的看板娘，避免遮挡侧栏信息。
  useEffect(() => {
    const active = homeMode === "classic" && route.page === "home";
    document.body.classList.toggle("home-classic-mode", active);
    return () => document.body.classList.remove("home-classic-mode");
  }, [homeMode, route.page]);
  // 关于页是整幅海报式排版，收起看板娘与悬浮播放器，避免压住右侧牌组。
  useEffect(() => {
    const active = route.page === "about";
    document.body.classList.toggle("about-mode", active);
    return () => document.body.classList.remove("about-mode");
  }, [route.page]);
  // 文章页复刻 windndream /technology 的干净卡片栅格，同样收起看板娘、聊天气泡与悬浮播放器。
  useEffect(() => {
    const active = route.page === "articles";
    document.body.classList.toggle("articles-mode", active);
    return () => document.body.classList.remove("articles-mode");
  }, [route.page]);
  // 实验室页是组件预览 + 源码并列展示，同样收起看板娘与悬浮播放器，避免压住预览与代码。
  useEffect(() => {
    const active = route.page === "lab";
    document.body.classList.toggle("lab-mode", active);
    return () => document.body.classList.remove("lab-mode");
  }, [route.page]);
  // 档案页自带音乐播放器与全屏作品弹层，收起全局悬浮播放器避免重叠。
  useEffect(() => {
    const active = route.page === "archive";
    document.body.classList.toggle("archive-mode", active);
    return () => document.body.classList.remove("archive-mode");
  }, [route.page]);
  const switchHomeMode = (next: HomeMode) => {
    if (next === homeMode) return;
    setHomeMode(next);
    setModeSwitching(true);
    window.setTimeout(() => setModeSwitching(false), 460);
  };
  useEffect(() => {
    if (!editing) setEditor(null);
  }, [editing]);
  const main = useRef<HTMLElement>(null);
  const previousRoute = useRef({ page: route.page, id: route.id });
  const now = useClock();
  const savedTimeZone = home?.content.location.timeZone;
  useEffect(() => {
    if (savedTimeZone) return watchSiteDay(savedTimeZone, refreshAuth);
  }, [savedTimeZone]);
  useEffect(() => {
    const previous = previousRoute.current;
    const changedPage = previous.page !== route.page;
    const changedDetail =
      previous.id !== route.id &&
      (route.page === "projects" ||
        route.page === "articles" ||
        route.page === "collections");
    previousRoute.current = { page: route.page, id: route.id };
    if (changedPage || changedDetail) {
      main.current?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    }
    setPanel(null);
    if (content) {
      document.title = `${pageNames[route.page]} · ${content.profile.name}`;
      if (changedPage || changedDetail)
        main.current?.focus({ preventScroll: true });
    }
  }, [route.page, route.id, content?.profile.name]);
  const open = (kind: Panel, id?: string) => {
    if (kind === "about") return route.navigate("about");
    if (Object.hasOwn(sectionNames, kind)) route.navigate(kind as Section, id);
    else setPanel({ kind, id });
  };
  const actions = { open, edit: setEditor };
  if (!content)
    return (
      <div className="loading-page">
        <Cat />
        <h1>{error ? "暂时没有连接上首页。" : "正在打开这个小小的空间。"}</h1>
        <p>{error || "稍等一下，好奇心正在就位。"}</p>
        {error && (
          <button className="button dark" onClick={() => void refresh()}>
            重新加载
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    );
  // 档案页完全交给 EtherealZenith 原站呈现：原站有自带的顶部导航、明暗切换、
  // 作品弹层与音乐播放器，且依赖 window 滚动，因此全屏接管而不套 momoblog 的 shell。
  if (route.page === "archive") {
    return (
      <Suspense fallback={<div className="loading-page"><Cat /><h1>正在打开作品档案…</h1></div>}>
        <ZenithChapter />
      </Suspense>
    );
  }
  return (
    <>
      <a className="skip-link" href="#main">
        跳到页面内容
      </a>
      <div
        className={`site-shell ${route.page !== "home" ? "section-shell" : ""}`}
      >
        <AdminBar
          onLogin={() => setLogin(true)}
          onMessages={() => setInbox(true)}
          onTheme={() => setThemeOpen(true)}
        />
        <header className="site-header">
          <a
            className="brand"
            aria-label={`${content.profile.name} 首页`}
            href={withBase("/")}
            onClick={(event) => route.follow(event, "home")}
          >
            <span>
              {content.profile.name.toLowerCase()}
              <i>.</i>
            </span>
          </a>
          <nav aria-label="主导航">
            {(Object.keys(pageNames) as Page[]).map((page) => (
              <a
                key={page}
                href={pageUrl(page)}
                className={route.page === page ? "active" : ""}
                aria-current={route.page === page ? "page" : undefined}
                onClick={(event) => route.follow(event, page)}
              >
                {pageNames[page]}
              </a>
            ))}
          </nav>
          <div className="header-contact">
            {route.page === "home" && (
              <ModeToggle mode={homeMode} onChange={switchHomeMode} />
            )}
            <span>
              <i />
              <span
                className="header-location-name"
                title={[content.location.name, content.location.region]
                  .filter(Boolean)
                  .join(", ")}
              >
                {[content.location.name, content.location.region]
                  .filter(Boolean)
                  .join(", ")
                  .toUpperCase()}
              </span>
              <EditButton
                label="编辑顶部地点"
                onClick={() => setEditor("location")}
              />
            </span>
            <button className="button dark" onClick={() => open("contact")}>
              聊聊
              <ArrowUpRight size={16} />
            </button>
          </div>
        </header>
        <main
          ref={main}
          id="main"
          tabIndex={-1}
          className={
            route.page === "home"
              ? `${homeMode === "bento" ? "bento-grid" : "home-classic"}${modeSwitching ? " is-switching" : ""}`
              : route.page === "about"
                ? "page-about"
                : `section-page section-${route.page}`
          }
        >
          {route.page === "home" ? (
            homeMode === "bento" ? (
              <>
                <div className="bento-row top-row">
                  <Hero {...actions} />
                  <PhotoCard {...actions} />
                  <ClockCard now={now} edit={setEditor} />
                </div>
                <div className="bento-row middle-row">
                  <ProjectCard {...actions} />
                  <ArticleCard {...actions} />
                  <CalendarCard now={now} />
                </div>
                <div className="bento-row bottom-row">
                  <CheckinCard />
                  <CollectionCard {...actions} />
                  <MusicCard
                    onEdit={() => setEditor("tracks")}
                    onContact={() => open("contact")}
                  />
                </div>
              </>
            ) : (
              <ClassicHome now={now} {...actions} />
            )
          ) : route.page === "about" ? (
            <AboutPage now={now} {...actions} />
          ) : route.page === "lab" ? (
            <LabPage />
          ) : (
            <Suspense fallback={null}>
              <ContentPage
                key={route.page}
                panel={route.page}
                id={route.id}
                onSelect={(id) => route.navigate(route.page, id)}
                onEdit={() => setEditor(route.page as Section)}
                onAbout={() => open("about")}
              />
            </Suspense>
          )}
        </main>
        <footer className="site-footer">
          <span>
            © {zonedDay(now, content.location.timeZone).slice(0, 4)}{" "}
            {content.profile.name}
          </span>
          <div>
            <button onClick={() => open("sources")}>素材说明</button>
            <button onClick={() => setLogin(true)}>
              {auth?.authenticated ? "管理员" : "管理"}
            </button>
            <Editable field="motto" as="span" className="footer-motto" />
            <span className="footer-star">✳</span>
          </div>
        </footer>
      </div>
      <FloatingMusic />
      {panel && (
        <Suspense fallback={<ModalFallback onClose={() => setPanel(null)} />}>
          <ContentDialog
            key={`${panel.kind}:${panel.id}`}
            panel={panel.kind}
            id={panel.id}
            onClose={() => setPanel(null)}
            onEdit={
              panel.kind === "about"
                ? () => {
                    setPanel(null);
                    setEditor("profile");
                  }
                : undefined
            }
          />
        </Suspense>
      )}{" "}
      {editor && (
        <Suspense fallback={<ModalFallback onClose={() => setEditor(null)} />}>
          <Editor
            key={editor}
            section={editor}
            onClose={() => setEditor(null)}
          />
        </Suspense>
      )}{" "}
      {inbox && auth?.authenticated && (
        <Suspense fallback={<ModalFallback onClose={() => setInbox(false)} />}>
          <InboxDialog
            onClose={() => setInbox(false)}
            onLogin={() => {
              setInbox(false);
              setLogin(true);
            }}
          />
        </Suspense>
      )}
      {themeOpen && auth?.authenticated && (
        <Suspense
          fallback={<ModalFallback onClose={() => setThemeOpen(false)} />}
        >
          <ThemePicker onClose={() => setThemeOpen(false)} />
        </Suspense>
      )}
      {login && (
        <LoginDialog
          onClose={() => {
            setLogin(false);
            if (currentPath() === "/login")
              history.replaceState(null, "", withBase("/"));
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Cat />
          {toast}
        </div>
      )}
      {loading && (
        <span className="refresh-indicator" role="status">
          正在更新…
        </span>
      )}
    </>
  );
}
