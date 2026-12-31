import React, {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Search,
  ShoppingBag,
  Globe,
  Truck,
  Banknote,
  Menu,
  X,
  Sparkles,
  Plus,
  Minus,
  Check,
  House,
  Building2,
  Palette,
  Blocks,
  BookOpen,
  CirclePlay,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Expand,
  PackageCheck,
  Shapes,
} from "lucide-react";
import {
  demo,
  topics,
  phoneNumber,
  previewCatalog,
  lineTotal,
  mediaPath,
} from "./data";
import "./style.css";
import { AdPreference, useMeasurement } from "./Measurement";
import { attribution, measure } from "./meta";
import { communes } from "../supabase/functions/amour-checkout/communes";
const C = createContext();
const useShop = () => useContext(C);
const icons = [Shapes, Palette, BookOpen, Blocks, Car];
const offlineMedia = __MEDIA__;
const offline = __OFFLINE__;
const getPath = () =>
  offline ? location.hash.slice(1) || "/" : location.pathname;
const drafts =
  !offline && new URLSearchParams(location.search).get("preview") === "drafts";
const href = (path) =>
  offline ? "#" + path : path + (drafts ? "?preview=drafts" : "");
function remember(k, d) {
  const [v, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("amour-" + k)) ?? d;
    } catch {
      return d;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("amour-" + k, JSON.stringify(v));
    } catch {}
  }, [v]);
  return [v, set];
}
function Logo() {
  return (
    <Link to="/" className="logo" aria-label="AmourKids">
      <span dir="ltr">
        Amour<b>Kids</b>
        <Heart size={16} fill="currentColor" />
        <i>✦</i>
      </span>
    </Link>
  );
}
function Link({ to, children, ...props }) {
  const { go } = useShop();
  return (
    <a
      href={href(to)}
      {...props}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          go(to);
        }
      }}
    >
      {children}
    </a>
  );
}
function App() {
  const [fr, language] = remember("fr", false),
    [cart, saveCart] = remember(drafts ? "draft-cart" : "cart", {}),
    [hearts, setHearts] = remember("likes", []);
  const [data, setData] = useState(offline ? demo : null),
    [fail, setFail] = useState(false),
    [modal, open] = useState(""),
    [path, setPath] = useState(getPath),
    [filter, setFilter] = useState(0);
  const t = (a, b) => (fr ? b : a),
    loc = (x) => x[+fr],
    price = (n) => n.toLocaleString("fr-FR") + t(" دج", " DA");
  useEffect(() => {
    if (offline) return;
    if (drafts) {
      import("./admin/store")
        .then((m) => m.draftCatalog())
        .then(setData)
        .catch(() => setFail(true));
      return;
    }
    fetch("/api/catalog")
      .then(async (r) => {
        if (!r.ok) throw Error();
        let json = await r.json();
        setData(json.demo ? previewCatalog() : json);
      })
      .catch(() => setFail(true));
  }, []);
  useEffect(() => {
    document.documentElement.dir = fr ? "ltr" : "rtl";
    document.documentElement.lang = fr ? "fr" : "ar-DZ";
  }, [fr]);
  useEffect(() => {
    function route() {
      setPath(getPath());
      open("");
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);
  function go(to, section) {
    open("");
    if (to !== path) {
      history.pushState(null, "", href(to));
      setPath(to);
    }
    if (section)
      requestAnimationFrame(() =>
        document
          .getElementById(section)
          ?.scrollIntoView({ behavior: "smooth" }),
      );
    else window.scrollTo(0, 0);
  }
  const p = data?.products.find((p) => path === "/toy/" + p.id);
  useEffect(() => {
    document.title =
      (p ? loc(p.title) : t("ألعاب تعليمية", "Jeux éducatifs")) +
      " | AmourKids";
  }, [p, fr]);
  const toggle = (id) =>
    setHearts((v) => (v.includes(id) ? v.filter((i) => i !== id) : [...v, id]));
  const setQty = (id, n) =>
    saveCart((v) => ({ ...v, [id]: Math.max(0, Math.min(9, n)) }));
  const items =
    data?.products
      .filter((p) => cart[p.id] > 0)
      .map((p) => ({ ...p, qty: cart[p.id] })) || [];
  const media = (f) => (offline ? offlineMedia[f] : mediaPath(f, data?.media));
  const ads = useMeasurement(
    path,
    p,
    data?.demo === false && !drafts && !offline,
  );
  const store = {
    fr,
    language,
    t,
    loc,
    price,
    go,
    path,
    data,
    modal,
    open,
    items,
    cart,
    setQty,
    saveCart,
    toggle,
    hearts,
    media,
    filter,
    ads,
    setFilter,
    Arrow: fr ? ArrowRight : ArrowLeft,
  };
  return (
    <C.Provider value={store}>
      {drafts && (
        <div className="draftNotice" dir="ltr">
          Admin preview · Includes inactive products · Checkout off{" "}
          <a href="/admin">Return to admin</a>
        </div>
      )}
      <Header />
      {!data ? (
        <main className="empty">
          {fail ? (
            <>
              <p>{t("ما قدرناش نحمّلو المتجر.", "Boutique indisponible.")}</p>
              <button className="primary" onClick={() => location.reload()}>
                {t("عاودي جرّبي", "Réessayer")}
              </button>
            </>
          ) : (
            <span className="loader" />
          )}
        </main>
      ) : (
        <main>
          {path === "/" ? (
            <Home />
          ) : p ? (
            <Detail key={p.id} p={p} />
          ) : path === "/checkout" ? (
            <div className="wrap standalone">
              <Order />
            </div>
          ) : (
            <Empty />
          )}
        </main>
      )}
      {data && (
        <footer>
          <div className="wrap">
            <Logo />
            <span>
              {t(
                "كل طفل يحب يتعلّم، لازم غير نلقاولو الطريقة",
                "Chaque enfant aime apprendre. À nous de trouver sa façon.",
              )}
            </span>
            <button onClick={() => open("privacy")}>
              {ads
                ? t(
                    "الخصوصية وخيارات الإعلانات",
                    "Confidentialité et préférences publicitaires",
                  )
                : t("الخصوصية", "Confidentialité")}
            </button>
          </div>
        </footer>
      )}
      {modal && data && <Panel key={modal} />}
    </C.Provider>
  );
}
function Header() {
  const { fr, language, t, open, items, hearts } = useShop();
  const count = items.reduce((n, p) => n + p.qty, 0);
  return (
    <>
      <div className="ribbon">
        <span>
          <Truck size={18} />
          {t("التوصيل مع", "Livraison avec")} Guepex
        </span>
        <i />
        <span>
          <Banknote size={18} />
          {t("الدفع عند الاستلام", "Paiement à la livraison")}
        </span>
      </div>
      <header>
        <div className="wrap head">
          <button
            className="menu icon"
            aria-label={t("القائمة", "Menu")}
            onClick={() => open("menu")}
          >
            <Menu />
          </button>
          <Logo />
          <nav>
            <Navigation />
          </nav>
          <div className="actions">
            <button
              className="lang"
              onClick={() => language(!fr)}
              aria-label={t("Français", "الدارجة")}
            >
              <Globe size={18} />
              {t("FR", "عربي")}
            </button>
            <button
              className="icon search"
              aria-label={t("بحث", "Recherche")}
              onClick={() => open("find")}
            >
              <Search />
            </button>
            <button
              className="icon likes"
              aria-label={t("المفضلة", "Favoris")}
              onClick={() => open("likes")}
            >
              <Heart />
              {hearts.length > 0 && <em />}
            </button>
            <button
              className="icon bag"
              aria-label={t("السلة", "Panier")}
              onClick={() => open("cart")}
            >
              <ShoppingBag />
              <b>{count}</b>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
function Navigation() {
  const { t, go, path, open } = useShop();
  return (
    <>
      <Link to="/" className={path === "/" ? "active" : ""}>
        {t("الرئيسية", "Accueil")}
      </Link>
      <button onClick={() => go("/", "toys")}>
        {t("ألعابنا", "Nos jeux")}
      </button>
      <button onClick={() => open("quiz")}>
        {t("ساعديني نختار", "Aidez-moi à choisir")}
      </button>
      <button onClick={() => go("/", "about")}>
        {t("شكون حنا؟", "Qui sommes-nous ?")}
      </button>
    </>
  );
}
function Home() {
  const { t, fr, go, open, Arrow, media, data, filter, setFilter } = useShop();
  return (
    <>
      <section className="hero">
        <div className="art">
          <img
            fetchPriority="high"
            src={media("story.webp")}
            alt={t(
              "أم وولدها يقراو كتاب مع بعض",
              "Une mère et son enfant partagent une histoire",
            )}
          />
        </div>
        <div className="wrap heroInside">
          <div className="copy">
            <svg
              className="doodle"
              viewBox="0 0 94 74"
              fill="none"
              stroke="#ff9462"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path
                d="M5 66Q28 72 44 51"
                strokeWidth="2.3"
                strokeDasharray="4 7"
              />
              <path d="M52 43C22 18 42 1 55 20C65-8 103 6 52 43Z" />
            </svg>
            <h1>
              {t("كل طفل يحب يتعلّم،", "Chaque enfant")}
              <br />
              {fr ? "aime " : "لازم غير "}
              <span>
                {t("نلقاولو الطريقة", "apprendre")}
                <svg viewBox="0 0 320 24" preserveAspectRatio="none">
                  <path
                    d="M3 16Q131 -6 308 9Q329 12 309 14Q142 10 10 23Z"
                    fill="#ffc247"
                  />
                </svg>
              </span>
              {fr && "."}
            </h1>
            <p>
              {t(
                "ألعاب تعليمية نختاروها بحب، باش صغيرك يكتشف، يبدع ويتعلّم وهو يلعب.",
                "À nous de trouver sa façon. Des jeux choisis avec soin pour explorer, créer et apprendre en jouant.",
              )}
            </p>
            <div className="heroBtns">
              <button className="primary" onClick={() => go("/", "toys")}>
                {t("اكتشفي الألعاب", "Voir les jeux")}
                <Arrow size={21} />
              </button>
              <button className="secondary" onClick={() => open("quiz")}>
                <Sparkles size={20} />
                {t("ساعديني نختار", "Guidez-moi")}
              </button>
            </div>
          </div>
        </div>
        <svg viewBox="0 0 1440 46" className="wave" preserveAspectRatio="none">
          <path
            fill="#fffdf9"
            d="M0 26Q166 -5 360 19T720 24T1080 22T1440 12V46H0Z"
          />
        </svg>
      </section>
      <section id="toys" className="wrap toys">
        <div className="sectionHead">
          <h2>
            {t("ألعابنا التعليمية", "Nos jeux éducatifs")}
            <Rays />
          </h2>
          <div className="filters">
            {topics.map((topic, i) => {
              if (i && !data.products.some((p) => p.topic === i)) return null;
              const I = icons[i];
              return (
                <button
                  key={i}
                  className={filter === i ? "selected" : ""}
                  onClick={() => setFilter(i)}
                  aria-pressed={filter === i}
                >
                  <I size={17} />
                  {topic[+fr]}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid">
          {data.products
            .filter((p) => !filter || filter === p.topic)
            .map((p) => (
              <Card key={p.id} p={p} />
            ))}
        </div>
        {data.demo && <Sample />}
      </section>
      <section id="about" className="wrap about">
        <div className="clip">
          {offline ? (
            <img src={media("cover.webp")} alt="AmourKids" />
          ) : (
            <video
              preload="none"
              playsInline
              controls
              poster={media("cover.webp")}
              src={media("story.mp4")}
            />
          )}
        </div>
        <div>
          <h2>
            {t("شكون حنا؟", "Qui sommes-nous ?")}
            <Rays />
          </h2>
          <p>
            {t(
              "في آمور كيدز، نعرفو بلي كل صغير عندو حاجة يحبّها. كاين اللي يعشق يرسم، وكاين اللي يحبّ يركّب ويفكّ، وكاين اللي يفرح بكل كلمة جديدة.",
              "Chez AmourKids, on part de ce qui fait briller les yeux de votre enfant. Un dessin à colorier, une tour à construire ou un mot à découvrir.",
            )}
          </p>
          <p>
            {t(
              "قوليلنا واش يحبّ صغيرك ونعاونوك تلقايلو لعبة تناسبو.",
              "Dites-nous ce qui lui plaît, on vous aide à choisir un jeu adapté.",
            )}
          </p>
          <button className="secondary" onClick={() => open("quiz")}>
            <Sparkles size={18} />
            {t("نلقاو لعبتو مع بعض", "Trouver son jeu")}
          </button>
        </div>
      </section>
      <section className="wrap faq">
        <h2>{t("أسئلة تتعاود بزاف", "Questions fréquentes")}</h2>
        {[
          [
            t("كيفاش نطلب؟", "Comment commander ?"),
            t(
              "افتحي اللعبة وعمّري معلوماتك. تقدري تاني تزيدي عدّة ألعاب للسلّة وتأكديهم في طلبية وحدة.",
              "Ouvrez une fiche et remplissez le formulaire, ou ajoutez plusieurs jeux au panier pour une seule commande.",
            ),
          ],
          [
            t("بشحال التوصيل؟", "Combien coûte la livraison ?"),
            t(
              "اختاري ولايتك وطريقة التوصيل. إذا ما بانش السعر، نعيطولك باش نأكدو معاك مصاريف التوصيل والمجموع قبل الإرسال.",
              "Choisissez la wilaya et le mode de livraison. Si le tarif est en attente, on vous appellera pour confirmer les frais et le total avant l’envoi.",
            ),
          ],
          [
            t("وقتاش نخلّص؟", "Quand faut-il payer ?"),
            t(
              "تخلّصي غير كي تستلمي الطلبية، ما تحتاجيش بطاقة ولا حساب.",
              "Paiement en espèces à la réception. Aucun compte ni carte nécessaire.",
            ),
          ],
        ].map(([q, a], i) => (
          <details key={i}>
            <summary>
              {q}
              <ChevronDown />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </>
  );
}
function Rays() {
  return (
    <svg
      className="rays"
      width="37"
      height="38"
      viewBox="0 0 37 38"
      fill="none"
      stroke="#ffaf27"
      strokeWidth="4.5"
      strokeLinecap="round"
    >
      <path d="M5 8l9 11M18 3l3 10M3 25l8 2" />
    </svg>
  );
}
function Sample() {
  const { t } = useShop();
  return (
    <small className="sample">
      {t(
        "نسخة تجريبية • الصور، الأعمار والأسعار للتوضيح فقط.",
        "Démo • Images, âges et prix donnés à titre d’exemple.",
      )}
    </small>
  );
}
function Fav({ id }) {
  const { toggle, t, hearts } = useShop();
  let yes = hearts.includes(id);
  return (
    <button
      className={"fav icon " + (yes ? "liked" : "")}
      aria-label={t("المفضلة", "Favoris")}
      aria-pressed={yes}
      onClick={() => toggle(id)}
    >
      <Heart size={19} fill={yes ? "currentColor" : "none"} />
    </button>
  );
}
function Card({ p }) {
  const { media, loc, price, Arrow } = useShop();
  return (
    <article className="card">
      <Link to={"/toy/" + p.id}>
        <div className="photo">
          <img src={media(p.images[0])} alt={loc(p.title)} />
        </div>
        <div className="cardtext">
          <small>{loc(topics[p.topic])}</small>
          <h3>{loc(p.title)}</h3>
          <div>
            <strong>{price(p.price)}</strong>
            <i>
              <Arrow size={19} />
            </i>
          </div>
        </div>
      </Link>
      <Fav id={p.id} />
    </article>
  );
}
function Empty() {
  const { go, t } = useShop();
  return (
    <div className="empty">
      <ShoppingBag size={44} />
      <p>{t("ما كاين حتى لعبة هنا.", "Aucun jeu ici pour le moment.")}</p>
      <button className="primary" onClick={() => go("/", "toys")}>
        {t("شوفي ألعابنا", "Voir les jeux")}
      </button>
    </div>
  );
}
function Quantity({ n, set }) {
  const { t } = useShop();
  return (
    <div className="qty" dir="ltr">
      <button
        type="button"
        aria-label={t("نقصي", "Diminuer")}
        disabled={n <= 1}
        onClick={() => set(n - 1)}
      >
        <Minus size={16} />
      </button>
      {n}
      <button
        type="button"
        aria-label={t("زيدي", "Augmenter")}
        disabled={n >= 9}
        onClick={() => set(n + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
function Basket({ disabled = false }) {
  const { items, t, loc, price, media, setQty } = useShop();
  return items.map((p) => (
    <div className="line" key={p.id}>
      <Link to={"/toy/" + p.id}>
        <img src={media(p.images[0])} alt={loc(p.title)} />
      </Link>
      <div>
        <strong>{loc(p.title)}</strong>
        <Quantity
          n={p.qty}
          set={(n) => {
            if (!disabled) setQty(p.id, n);
          }}
        />
      </div>
      <div>
        <button
          className="icon"
          aria-label={t("نحّي", "Supprimer")}
          disabled={disabled}
          onClick={() => setQty(p.id, 0)}
        >
          <Trash2 size={18} />
        </button>
        <b>{price(lineTotal(p))}</b>
      </div>
    </div>
  ));
}
function Panel() {
  const { ads } = useShop();
  const { t, loc, open, modal, items, data, hearts, price } = useShop(),
    ref = useRef();
  const [q, query] = useState("");
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  const names = {
    menu: t("القائمة", "Menu"),
    cart: t("سلّتك", "Panier"),
    likes: t("ألعابك المفضلة", "Favoris"),
    find: t("قلّبي على لعبة", "Rechercher"),
    quiz: t("نختارو مع بعض", "Trouver son jeu"),
    privacy: t("الخصوصية", "Confidentialité"),
  };
  const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const results = data.products.filter((p) =>
    modal === "likes"
      ? hearts.includes(p.id)
      : norm([...p.title, ...topics[p.topic]].join(" ")).includes(
          norm(q.trim()),
        ),
  );
  return (
    <dialog
      ref={ref}
      onCancel={() => open("")}
      className={modal === "quiz" || typeof modal === "object" ? "center" : ""}
      onClick={(e) => {
        if (e.target === ref.current) open("");
      }}
    >
      <div className="inner">
        <div className="panelhead">
          <h3>{names[modal]}</h3>
          <button
            className="icon"
            onClick={() => open("")}
            aria-label={t("غلق", "Fermer")}
          >
            <X />
          </button>
        </div>
        {modal === "menu" && (
          <div className="menulist">
            <Navigation />
            <button onClick={() => open("find")}>{names.find}</button>
            <button onClick={() => open("likes")}>{names.likes}</button>
          </div>
        )}
        {modal === "quiz" && <Quiz />}
        {modal === "privacy" && (
          <>
            <p>
              {data.demo
                ? t(
                    "الطلبيات التجريبية ما تتبعثش.",
                    "Aucune commande de démonstration n’est envoyée.",
                  )
                : t(
                    "نستعملو اسمك، رقمك، ولايتك وبلديتك باش نأكدو طلبك ونوصّلوه مع Guepex. نسجلو الطلبية في Supabase.",
                    "Vos coordonnées sont enregistrées dans Supabase pour confirmer et livrer la commande avec Guepex.",
                  )}{" "}
              {t(
                "اللغة، المفضلة والسلّة يبقاو في متصفحك.",
                "Votre langue, vos favoris et le panier sont conservés dans ce navigateur.",
              )}
            </p>
            <AdPreference ads={ads} t={t} />
          </>
        )}
        {modal === "cart" &&
          (items.length ? (
            <>
              <Basket />
              <div className="sum">
                <b>{t("قبل التوصيل", "Hors livraison")}</b>
                <b>{price(total(items))}</b>
              </div>
              <Link className="primary wide" to="/checkout">
                {t("كمّلي الطلبية", "Commander")}
              </Link>
            </>
          ) : (
            <Empty />
          ))}
        {modal === "find" && (
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder={t("اسم اللعبة ولا المهارة…", "Nom ou activité…")}
          />
        )}
        {["find", "likes"].includes(modal) &&
          (results.length ? (
            results.map((p) => (
              <Link key={p.id} className="result" to={"/toy/" + p.id}>
                <img src={thumbnail(data, p)} alt="" />
                <div>
                  {loc(p.title)}
                  <strong>{price(p.price)}</strong>
                </div>
              </Link>
            ))
          ) : (
            <Empty />
          ))}
        {modal.src && (
          <img className="zoom" src={modal.src} alt={modal.title} />
        )}
      </div>
    </dialog>
  );
}
function thumbnail(data, p) {
  return offline
    ? offlineMedia[p.images[0]]
    : mediaPath(p.images[0], data.media);
}
function total(items) {
  return items.reduce((s, p) => s + lineTotal(p), 0);
}
function ageLabel(n, t) {
  return t(
    n === 1 ? "عام" : n === 2 ? "عامين" : n + " سنين",
    n + (n === 1 ? " an" : " ans"),
  );
}
function Quiz() {
  const { t, loc, data } = useShop();
  const [a, age] = useState(),
    [b, topic] = useState();
  const matches = data.products.filter((p) => a >= p.min_age && a <= p.max_age),
    chosen = matches.filter((p) => p.topic === b);
  return (
    <div className="quiz">
      {!a ? (
        <>
          <h3>{t("شحال في عمر صغيرك؟", "Quel âge a votre enfant ?")}</h3>
          <div className="ages">
            {Array.from({ length: 10 }, (_, i) => (
              <button key={i} onClick={() => age(i + 1)}>
                {ageLabel(i + 1, t)}
              </button>
            ))}
          </div>
        </>
      ) : !matches.length ? (
        <p>
          {t(
            "ما عندناش حالياً لعبة مناسبة لهذا العمر.",
            "Aucun jeu disponible pour cet âge actuellement.",
          )}
        </p>
      ) : !b ? (
        <>
          <h3>{t("واش يحبّ يدير؟", "Quelle activité lui plaît ?")}</h3>
          {[...new Set(matches.map((p) => p.topic))].map((i) => (
            <button className="secondary wide" key={i} onClick={() => topic(i)}>
              {loc(topics[i])}
            </button>
          ))}
        </>
      ) : (
        <>
          <h3>{t("جرّبي هاد الاختيار", "Notre sélection")}</h3>
          <div className="grid">
            {chosen.map((p) => (
              <Card p={p} key={p.id} />
            ))}
          </div>
        </>
      )}
      {a && (
        <button
          className="textBtn"
          onClick={() => {
            age(null);
            topic(null);
          }}
        >
          {t("نعاود نختار", "Recommencer")}
        </button>
      )}
      {data.demo && <Sample />}
    </div>
  );
}
function Detail({ p }) {
  const { data, fr, t, price, media, loc, go, setQty, cart, open } = useShop();
  const [index, show] = useState(0),
    [sticky, setSticky] = useState(true);
  const title = loc(p.title),
    src = media(p.images[index]),
    player = useRef(null),
    start = useRef();
  function watchVideo() {
    const video = player.current;
    video.scrollIntoView({ block: "center" });
    video.focus({ preventScroll: true });
    video.play().catch(() => {
      // Keep native playback controls available if inline play is blocked.
    });
  }
  const order = () =>
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  useEffect(() => {
    function scroll() {
      setSticky(
        document.getElementById("order")?.getBoundingClientRect().top >
          innerHeight - 70,
      );
    }
    scroll();
    window.addEventListener("scroll", scroll);
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  const move = (n) => show((index + n + p.images.length) % p.images.length);
  return (
    <div className="wrap detail">
      <div className="crumbs">
        <button onClick={() => go("/", "toys")}>
          {t("ألعابنا", "Nos jeux")}
        </button>{" "}
        / {title}
      </div>
      <div className="product">
        <div className="gallery">
          <div
            className="stage"
            onTouchStart={(e) => (start.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const d = start.current - e.changedTouches[0].clientX;
              if (Math.abs(d) > 50) move((d > 0 ? 1 : -1) * (fr ? 1 : -1));
            }}
          >
            <button
              onClick={() => open({ src, title })}
              aria-label={t("كبري الصورة", "Agrandir")}
            >
              <img src={src} alt={title} />
              <Expand />
            </button>
            <Fav id={p.id} />
            {p.images.length > 1 && (
              <>
                <button
                  className="icon prev"
                  onClick={() => move(fr ? -1 : 1)}
                  aria-label={t("الصورة التالية", "Précédente")}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="icon next"
                  onClick={() => move(fr ? 1 : -1)}
                  aria-label={t("الصورة السابقة", "Suivante")}
                >
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
          <div className="thumbs">
            {p.images.map((f, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                onClick={() => show(i)}
              >
                <img src={media(f)} alt={title + " " + (i + 1)} />
              </button>
            ))}
            {p.video && (
              <button
                type="button"
                className="videoThumb"
                aria-label={t("شوفي الفيديو", "Voir la vidéo")}
                aria-controls="product-video"
                onClick={watchVideo}
              >
                <CirclePlay aria-hidden="true" size={29} />
              </button>
            )}
          </div>
        </div>
        <div className="info">
          <small>
            {loc(topics[p.topic])}　•　{p.min_age} – {p.max_age}{" "}
            {t("سنين", "ans")}
          </small>
          <h1>{title}</h1>
          <strong>{price(p.price)}</strong>
          {p.pair_price != null && (
            <div className="pairOffer">
              {t("زوج بـ ", "Les deux pour ")}
              {price(p.pair_price)}
            </div>
          )}
          <p>{loc(p.description)}</p>
          <div className="buy">
            <button className="primary" onClick={order}>
              {t("اطلبي الآن", "Commander")}
              <ShoppingBag size={19} />
            </button>
            <button
              className="secondary"
              onClick={() => {
                if (!data.demo && (cart[p.id] || 0) < 9)
                  measure("AddToCart", [p], p.price);
                setQty(p.id, (cart[p.id] || 0) + 1);
                open("cart");
              }}
            >
              <Plus size={19} />
              {t("زيدي للسلّة", "Au panier")}
            </button>
          </div>
          <div className="perks">
            <span>
              <Truck />
              {t("التوصيل مع", "Livraison avec")} Guepex
            </span>
            <span>
              <Banknote />
              {t("الدفع عند الاستلام", "Paiement à la livraison")}
            </span>
          </div>
          <div className="tip">
            <b>
              <Sparkles size={18} />
              {t("فكرة باش تلعبو مع بعض", "À essayer ensemble")}
            </b>
            {loc(p.tip)}
          </div>
          {data.demo && <Sample />}
        </div>
      </div>
      {p.video && (
        <section className="vsl" aria-labelledby="video-title">
          <h2 id="video-title">
            {p.id === "book"
              ? t("شوفي الكتاب الناطق كيفاش يخدم", "Le livre parlant en action")
              : t("شوفيها كيفاش تخدم", "Le jeu en action")}
          </h2>
          <video
            id="product-video"
            ref={player}
            aria-labelledby="video-title"
            src={media(p.video)}
            controls
            playsInline
            preload="none"
            poster={media(
              p.video === "book-vsl.mp4" ? "book-vsl.webp" : p.images[0],
            )}
          />
        </section>
      )}
      <Order product={p} />
      {sticky && (
        <div className="sticky">
          <strong>{price(p.price)}</strong>
          <button className="primary" onClick={order}>
            {t("اطلبي الآن", "Commander")}
          </button>
        </div>
      )}
    </div>
  );
}
function Order({ product }) {
  const { data, t, loc, items, media, price, saveCart, go, open, fr, ads } =
    useShop();
  const [qty, set] = useState(1),
    [form, change] = useState({
      name: "",
      phone: "",
      zone: "",
      commune: "",
      method: "home",
    }),
    [busy, wait] = useState(false),
    [receipt, done] = useState(null),
    [error, warn] = useState("");
  const key = useRef({}),
    lock = useRef(false);
  const lines = product ? [{ ...product, qty }] : items,
    zone = data.zones.find((z) => z.code === form.zone),
    phoneQuote = zone
      ? zone.quote_by_phone
      : data.zones.length > 0 && data.zones.every((z) => z.quote_by_phone),
    fee = phoneQuote ? null : zone?.[form.method],
    sum = total(lines) + (fee ?? 0);
  const started = useRef(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!ads?.enabled || !focused || started.current) return;
    started.current = true;
    measure("InitiateCheckout", lines, total(lines));
  }, [ads?.enabled, focused, lines]);
  const options = [...(communes[form.zone] || [])].sort((a, b) =>
    loc(a).localeCompare(loc(b), fr ? "fr" : "ar"),
  );
  function field(name, label, extra = {}) {
    return (
      <label>
        {label}
        <input
          name={name}
          required
          maxLength={90}
          value={form[name]}
          onChange={(e) => {
            warn("");
            change({ ...form, [name]: e.target.value });
          }}
          {...extra}
        />
      </label>
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    let phone = phoneNumber(form.phone);
    if (!/^0[567]\d{8}$/.test(phone)) return warn("phone");
    if (
      form.name.trim().length < 2 ||
      !options.some(([, name]) => name === form.commune)
    )
      return warn("fields");
    if (!zone || (!phoneQuote && fee == null) || !lines.length) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      let payload = {
        ...form,
        phone,
        items: lines.map((p) => ({ id: p.id, qty: p.qty, price: p.price })),
        fee,
        total: sum,
      };
      const signature = JSON.stringify(payload);
      if (key.current.signature !== signature)
        key.current = {
          signature,
          id: data.demo ? "demo" : crypto.randomUUID(),
        };
      let id = "DEMO";
      if (!data.demo) {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            request_id: key.current.id,
            meta: ads?.enabled ? attribution() : undefined,
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) {
          warn(
            res.status === 409
              ? "changed"
              : res.status === 429
                ? "limit"
                : "failed",
          );
          return;
        }
        id = (await res.json()).reference;
        if (!id) throw Error();
      }
      done({ id, sum, phoneQuote });
      if (!product) saveCart({});
      requestAnimationFrame(() =>
        document.getElementById("order")?.scrollIntoView({ block: "center" }),
      );
    } catch {
      warn("failed");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  if (receipt)
    return (
      <div id="order" className="empty receipt">
        <PackageCheck size={52} />
        <h2>
          {data.demo
            ? t("كملتي التجربة بنجاح", "Simulation terminée")
            : t("وصلتنا طلبيتك، شكراً!", "Merci pour votre commande !")}
        </h2>
        <p>
          {data.demo
            ? t(
                "ما تبعثت حتى طلبية وما تسجّلت حتى معلومة.",
                "Aucune commande envoyée. Aucune coordonnée enregistrée.",
              )
            : receipt.phoneQuote
              ? t(
                  "مصاريف التوصيل مازال ما تحدّدوش. نعيطولك باش نأكدو معاك المجموع قبل ما نبعثو الطلبية.",
                  "Frais de livraison en attente. On vous appellera pour confirmer les frais et le total avant l’envoi.",
                )
              : t(
                  "نتصلو بيك باش نأكّدو الطلبية.",
                  "Nous vous appellerons pour confirmer.",
                )}
        </p>
        <strong>
          <bdi>{receipt.id}</bdi> · {price(receipt.sum)}{" "}
          {receipt.phoneQuote && t("بلا توصيل", "hors livraison")}
        </strong>
        <button className="primary" onClick={() => go("/", "toys")}>
          {t("ارجعي للألعاب", "Retour aux jeux")}
        </button>
      </div>
    );
  if (!lines.length) return <Empty />;
  return (
    <section id="order">
      <h2>
        {t("كمّلي طلبيتك", "Finalisez votre commande")}
        <Rays />
      </h2>
      {data.demo && (
        <p className="notice">
          {t(
            "تجربة فقط • الأسعار والتوصيل أمثلة. استعملي معلومات خيالية، الطلبية ما تتبعثش.",
            "Simulation uniquement. Tarifs fictifs, utilisez des coordonnées fictives. Aucune commande envoyée.",
          )}
        </p>
      )}
      <form onSubmit={submit} onFocus={() => setFocused(true)}>
        <fieldset disabled={busy}>
          <div className="cells">
            {field("name", t("الاسم واللقب", "Nom et prénom"), {
              autoComplete: "name",
            })}
            {field("phone", t("رقم الهاتف", "Téléphone"), {
              type: "tel",
              dir: "ltr",
              autoComplete: "tel",
              placeholder: "05 00 00 00 00",
              maxLength: 23,
            })}
            <label>
              {t("الولاية", "Wilaya")}
              <select
                required
                name="zone"
                value={form.zone}
                onChange={(e) => {
                  let zone = e.target.value,
                    z = data.zones.find((z) => z.code === zone);
                  change({
                    ...form,
                    zone,
                    method:
                      !z?.quote_by_phone && z?.home == null ? "desk" : "home",

                    commune: "",
                  });
                }}
              >
                <option value="">
                  {t("اختاري الولاية", "Choisir la wilaya")}
                </option>
                {data.zones.map((z) => (
                  <option value={z.code} key={z.code}>
                    {z.code} — {loc(z.title)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("البلدية", "Commune")}
              <select
                required
                name="commune"
                disabled={!zone}
                value={form.commune}
                onChange={(e) => {
                  warn("");
                  change({ ...form, commune: e.target.value });
                }}
              >
                <option value="">
                  {zone
                    ? t("اختاري البلدية", "Choisir la commune")
                    : t("اختاري الولاية أولاً", "Choisir la wilaya d’abord")}
                </option>
                {options.map((pair) => (
                  <option key={pair[1]} value={pair[1]}>
                    {loc(pair)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <b>
            {phoneQuote
              ? t("طريقة التوصيل اللي تفضّليها", "Mode de livraison souhaité")
              : t("طريقة التوصيل", "Livraison")}{" "}
            · Guepex
          </b>
          <div className="methods">
            {["home", "desk"].map((m, i) => (
              <button
                key={m}
                type="button"
                aria-pressed={form.method === m}
                disabled={!!zone && !phoneQuote && zone[m] == null}
                onClick={() => {
                  if (form.method !== m) change({ ...form, method: m });
                }}
              >
                {i ? <Building2 size={19} /> : <House size={19} />}
                {i ? t("للمكتب", "En agence") : t("للدار", "À domicile")}
                {zone && !phoneQuote && (
                  <small>
                    {zone[m] != null
                      ? price(zone[m])
                      : t("غير متوفر", "Indisponible")}
                  </small>
                )}
              </button>
            ))}
          </div>
          <p className="callNote">
            {form.method === "home"
              ? t(
                  "نعيطولك باش نأكدو عنوان التوصيل.",
                  "On vous appellera pour préciser l’adresse de livraison.",
                )
              : t(
                  "نعيطولك باش نختارو مكتب الاستلام.",
                  "On vous appellera pour choisir l’agence de retrait.",
                )}
          </p>
        </fieldset>
        <aside>
          <h3>{t("ملخّص الطلبية", "Récapitulatif")}</h3>
          {product ? (
            <div className="line">
              <img src={media(product.images[0])} alt="" />
              <div>
                <strong>{loc(product.title)}</strong>
                <Quantity
                  n={qty}
                  set={(n) => {
                    if (!busy) set(n);
                  }}
                />
              </div>
            </div>
          ) : (
            <Basket disabled={busy} />
          )}
          <div className="sum">
            {phoneQuote
              ? t("المبلغ بلا توصيل", "Sous-total hors livraison")
              : t("الألعاب", "Jeux")}
            <b>{price(total(lines))}</b>
          </div>
          <div className="sum">
            {t("التوصيل", "Livraison")}
            <b>
              {phoneQuote
                ? t("نأكّدوه بالهاتف", "En attente")
                : fee == null
                  ? t("اختاري الولاية", "Choisir une wilaya")
                  : price(fee)}
            </b>
          </div>
          {phoneQuote ? (
            <p role="status" className="notice">
              {t(
                "مصاريف التوصيل ماشي داخلة في السعر. بعد ما تبعثي الطلبية، نعيطولك باش نأكدو معاك مصاريف التوصيل والمجموع قبل الإرسال.",
                "Les frais de livraison ne sont pas inclus. Après votre commande, on vous appellera pour confirmer les frais et le total avant l’envoi.",
              )}
            </p>
          ) : (
            <div className="sum final">
              {t("المجموع", "Total")}
              <b>{fee == null ? "—" : price(sum)}</b>
            </div>
          )}
          <span className="cod">
            <Banknote size={19} />
            {t("تخلّصي كي تستلمي الطلبية", "Paiement à la livraison")}
          </span>
          {error && (
            <p role="alert">
              {
                {
                  phone: t(
                    "تأكدي من رقم الهاتف.",
                    "Vérifiez le numéro de mobile.",
                  ),
                  fields: t("كمّلي المعلومات.", "Complétez les champs."),
                  changed: t(
                    "تبدّلت الأسعار أو المخزون. حدّثي الصفحة.",
                    "Stock ou tarifs modifiés. Actualisez la page.",
                  ),
                  limit: t(
                    "استناي شوية قبل ما تعاودي.",
                    "Patientez avant de réessayer.",
                  ),
                  failed: t(
                    "ما قدرناش نأكدو الطلبية. عاودي بنفس المعلومات.",
                    "Confirmation impossible. Réessayez avec les mêmes détails.",
                  ),
                }[error]
              }
            </p>
          )}
          <button className="primary wide" type="submit" disabled={busy}>
            {busy
              ? "…"
              : data.demo
                ? t("جرّبي تأكيد الطلبية", "Simuler la commande")
                : phoneQuote
                  ? t("ابعثي طلبيتك", "Envoyer ma commande")
                  : t("أكّدي طلبيتك", "Confirmer la commande")}
            <Check size={19} />
          </button>
          <button
            type="button"
            className="textBtn"
            onClick={() => open("privacy")}
          >
            {t("كيفاش نستعملو معلوماتك؟", "Utilisation des données")}
          </button>
        </aside>
      </form>
    </section>
  );
}
// Supabase may return a login link to its default Site URL.
if (
  !offline &&
  location.pathname === "/" &&
  /^#access_token=/.test(location.hash)
) {
  history.replaceState(null, "", "/admin" + location.hash);
}
const root = createRoot(document.getElementById("root"));
if (!offline && /^\/admin\/?$/.test(location.pathname)) {
  document.documentElement.dir = "ltr";
  document.documentElement.lang = "en";
  document.title = "AmourKids | Admin";
  import("./admin/Admin.jsx").then(({ default: Admin }) =>
    root.render(<Admin />),
  );
} else root.render(<App />);
