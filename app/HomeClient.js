"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import SiteNav from "./components/SiteNav";
import TrendingCards from "./components/TrendingCards";
import BattleSplit from "./components/BattleSplit";
import DiscussionsGrid from "./components/DiscussionsGrid";
import QuestionsWall from "./components/QuestionsWall";
import ReelsRail from "./components/ReelsRail";
import ShareRow from "./components/ShareRow";
import useScrollReveal from "./components/useScrollReveal";
import useRequireSignIn from "./components/useRequireSignIn";
import TopicSuggest from "./components/TopicSuggest";
import {
  IconBook,
  IconBriefcase,
  IconCheck,
  IconChat,
  IconHome
} from "./components/icons";
import { CATEGORY_LABELS, categoryLabel } from "../lib/categories";
import { topicSlug } from "../lib/slug";
import { SOCIALS, liveLinks, youtubeChannelUrl } from "../lib/channels";
import { storyHref } from "../lib/featured";

// Maps the modal's verdict keys onto the canonical labels the reviews/Experience
// feed groups and colours by.
const VERDICT_LABELS = {
  ramro: "Ramro chha",
  thikai: "Thikai chha",
  naramro: "Naramro chha"
};

// Channel/social hrefs live in lib/channels.js so the footer, the Reels rail
// and anything added later share one list. Rows without a url are dropped
// rather than shipped as a link to a platform's homepage.
const asFooterLinks = (items) =>
  liveLinks(items).map((item) => ({
    label: item.label,
    href: item.url,
    external: true
  }));

const FOOTER_COLUMNS = [
  {
    title: "Explore",
    links: [
      { label: "Answer Engine", href: "/chat" },
      { label: "Trending", href: "/trending" },
      { label: "Battle", href: "/battle" },
      { label: "Discussions", href: "/discussions" },
      // Reels has no page of its own yet, so this still jumps to the
      // homepage section rather than guessing at a route.
      { label: "Reels", href: "/#reels" },
      { label: "Featured", href: "/featured" }
    ]
  },
  { title: "Follow Us", links: asFooterLinks(SOCIALS) },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "Community Guidelines", href: "/guidelines" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms", href: "/terms" }
    ]
  }
];

// Inline failure notice for the share/ask modal. A 401 also offers the way out,
// since "not signed in" is the one error the visitor can actually act on.
function ModalError({ message, signIn, onSignIn }) {
  if (!message) return null;
  return (
    <div className="modal-error" role="alert">
      <span>{message}</span>
      {signIn ? (
        // A button, not a link: navigating to /sign-in would unmount this modal
        // and lose the draft the message just promised to keep. Clerk opens on
        // top instead, then the post is submitted automatically.
        <button type="button" className="modal-error-link" onClick={onSignIn}>
          Sign in ↗
        </button>
      ) : null}
    </div>
  );
}

function FeaturedIcon({ type }) {
  if (type === "home") return <IconHome className="icon" />;
  if (type === "briefcase") return <IconBriefcase className="icon" />;
  return <IconBook className="icon" />;
}

// A real photo if one was set, otherwise the fixed icon it's replacing —
// same fallback either card size already had, just conditional on whether
// this particular story has image_url. `fill` needs the positioned,
// overflow:hidden box .fc-visual already is, so no new CSS for this.
function FeaturedVisual({ story }) {
  if (story.image_url) {
    return (
      <Image
        src={story.image_url}
        alt={story.image_alt || story.title}
        fill
        sizes="(max-width: 720px) 100vw, 50vw"
        style={{ objectFit: "cover" }}
        // See BattleSplit.js: Vercel's image optimization quota was
        // exceeded (5.3K/5K), breaking images going through the standard
        // optimizer.
        unoptimized
      />
    );
  }
  return (
    <div className="fc-emoji">
      <FeaturedIcon type={story.icon} />
    </div>
  );
}

export default function HomeClient({
  trending = [],
  featured = [],
  battles = [],
  reviews = [],
  stats = [],
  reels = [],
  questions = [],
  trendingVotes = {},
  battleVotes = {},
  businesses = {}
}) {
  const verdictRef = useRef(null);
  const activeTabRef = useRef("share");
  // Guards against a double submit; the state twin below only drives the button
  // label, and reading state inside the handler would see a stale value.
  const busyRef = useRef(false);
  const router = useRouter();
  // True while /chat loads after a trending search was clicked. Dims the rows
  // so a second click can't start a second search.
  const [searching, startSearch] = useTransition();
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  // This form is read from the DOM at submit rather than held in state, so the
  // topic is mirrored here purely to drive the suggestions.
  const [shareTopic, setShareTopic] = useState("");
  // The thread the typed topic will join, if it already exists. Reported by
  // TopicSuggest from the server search, so it covers every thread rather than
  // only the ones this page happened to load.
  const [joiningThread, setJoiningThread] = useState(null);
  const [askTopic, setAskTopic] = useState("");
  const [existingAskQuestion, setExistingAskQuestion] = useState(null);
  // This modal reads its fields from the DOM at submit, so restoring means
  // writing the values back into the inputs and reopening the right tab.
  const requireSignIn = useRequireSignIn({
    draftKey: "home:modal",
    onRestore: (draft) => {
      openModal(draft.tab || "share");
      const set = (id, value) => {
        const el = document.getElementById(id);
        if (el && value) el.value = value;
      };
      set("sh-topic", draft.topic);
      set("sh-exp", draft.summary);
      set("ask-q", draft.question);
      set("ask-cat", draft.category);
      setShareTopic(draft.topic || "");
      setAskTopic(draft.question || "");
      setModalError("Signed in — ready to post.");
      calcProg();
    }
  });
  useScrollReveal();

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key !== "Escape") return;
      const bg = document.getElementById("modal-bg");
      if (!bg) return;
      bg.classList.remove("open");
      document.body.style.overflow = "";
    };

    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  // A trending link is a real link: it works without JavaScript, opens in a
  // new tab, can be copied. A plain click opens the chat with that search and
  // shows the row as busy while /chat loads. It is still sent as a trending
  // click (not a search of its own) so the row can't vote for itself; anything
  // other than a plain click is left to the browser.
  // Start fetching the chat page as soon as a finger or mouse gets near
  // Khojnus, so it opens faster when the tap lands.
  const prefetchChat = () => {
    router.prefetch("/chat");
  };

  const openModal = (tab) => {
    const bg = document.getElementById("modal-bg");
    if (!bg) return;
    bg.classList.add("open");
    document.body.style.overflow = "hidden";
    switchMTab(tab);
  };

  const closeModal = () => {
    const bg = document.getElementById("modal-bg");
    if (!bg) return;
    bg.classList.remove("open");
    document.body.style.overflow = "";
  };

  const closeBg = (event) => {
    if (event.target.id === "modal-bg") {
      closeModal();
    }
  };

  const switchMTab = (tab) => {
    activeTabRef.current = tab;
    // An error from the other tab has nothing to say about this one.
    setModalError("");
    setNeedsSignIn(false);
    ["share", "ask"].forEach((key) => {
      const tabBtn = document.getElementById(`tab-${key}`);
      const panel = document.getElementById(`mp-${key}`);
      if (tabBtn) tabBtn.classList.toggle("on", key === tab);
      if (panel) panel.classList.toggle("on", key === tab);
      const success = document.getElementById(`suc-${key}`);
      if (success) success.style.display = "none";
      if (panel) panel.style.display = "";
    });
    const tabs = document.querySelector(".modal-tabs");
    if (tabs) tabs.style.opacity = "1";
  };

  const pickV = (verdict) => {
    verdictRef.current = verdict;
    ["vr", "vt", "vn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove("on");
    });
    const map = { ramro: "vr", thikai: "vt", naramro: "vn" };
    const target = document.getElementById(map[verdict]);
    if (target) target.classList.add("on");
    calcProg();
  };

  const toggleT = (el) => {
    if (!el) return;
    el.classList.toggle("on");
    calcProg();
  };

  const calcProg = () => {
    const topic = document.getElementById("sh-topic");
    const exp = document.getElementById("sh-exp");
    const tags = document.querySelectorAll(".tpill.on").length;
    const steps = [
      topic && topic.value.trim().length > 0,
      verdictRef.current !== null,
      tags > 0,
      exp && exp.value.trim().length > 10,
      false
    ];

    ["sp1", "sp2", "sp3", "sp4", "sp5"].forEach((id, index) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("fill", steps[index]);
    });
  };

  // Answering an open question reuses the share flow: open the modal with the
  // question already filled in as the topic and its niche preselected, so the
  // only thing left to do is write the actual answer. Retyping the question by
  // hand is exactly the friction that stops people replying.
  const answerQuestion = (item) => {
    openModal("share");

    // Pre-fill the SUBJECT, not the question. This used to insert the whole
    // question text, so answering "Sikko calculator kasto chha?" created a
    // thread called "sikko-calculator-kasto-chha" beside the existing
    // "sikko-calculator" — two threads about one product, which is the
    // fragmentation topic slugs exist to prevent.
    //
    // item.title covers a thread from /api/topics/search (Share's shape,
    // and now Ask's too, since Ask's exact-match handler passes the whole
    // thread rather than just its nested question). item.topic/item.question
    // stay as fallbacks for the older nested shape, so this keeps working
    // wherever else answerQuestion gets called with that shape instead.
    const topicInput = document.getElementById("sh-topic");
    const prefill = item.title || item.topic || item.question || "";
    if (topicInput) topicInput.value = prefill;
    setShareTopic(prefill);

    const label = categoryLabel(item.category);
    document.querySelectorAll(".tpill").forEach((pill) => {
      pill.classList.toggle("on", pill.textContent.trim() === label);
    });

    calcProg();
    // The modal is always mounted (just hidden), so this only waits for the
    // open transition rather than for the node to exist.
    setTimeout(() => document.getElementById("sh-exp")?.focus(), 140);
  };

  // Lets an external link (the embeddable badge widget on a business's own
  // site — see public/badge-widget.js) open straight into the share flow
  // with that business's name already filled in, e.g.
  // kastochhanepal.com/?share=XYZ+Trekking. Read directly from
  // window.location rather than useSearchParams, since this only needs to
  // run once on the client after mount, not react to further navigation.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prefill = params.get("share");
    if (!prefill || !prefill.trim()) return;
    answerQuestion({ title: prefill.trim() });
    // Deliberately once-on-mount only, reading whatever the URL was when the
    // page first loaded — not meant to react to answerQuestion being
    // recreated on every render, which is what including it would trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One request path for both tabs. Errors are shown inline in the modal now:
  // window.alert() sat behind the modal backdrop on some mobile browsers, and a
  // 401 used to hard-navigate to /sign-in, throwing away whatever had just been
  // typed. Nothing here navigates, so a draft survives a failed submit.
  const submitForm = async (type) => {
    if (busyRef.current) return;

    const panel = document.getElementById(`mp-${type}`);
    const success = document.getElementById(`suc-${type}`);
    const tabs = document.querySelector(".modal-tabs");

    let endpoint = "";
    let payload = null;

    if (type === "share") {
      const title = document.getElementById("sh-topic")?.value.trim() || "";
      const summary = document.getElementById("sh-exp")?.value.trim() || "";
      const verdictKey = verdictRef.current || "";
      const categories = Array.from(document.querySelectorAll(".tpill.on")).map((el) =>
        el.textContent.trim()
      );

      if (!title || !summary || !verdictKey) {
        setModalError("Add a topic, a verdict, and your experience before posting.");
        return;
      }

      // Post into the same reviews pool the homepage discussions and Experience
      // page read from, so a shared story shows up alongside everyone else's.
      // Required when sharing. This used to fall back to "General" here, so the
      // API's own check never fired and an unselected category silently became
      // a value nobody chose — which is how threads ended up filed under
      // labels that were not in the picker.
      //
      // Asking still falls back to "Other": someone asking has not formed a
      // view yet, so being unsure where it belongs is reasonable. Someone
      // sharing has been there and can say.
      // Required only when starting a new thread. Joining one adopts its
      // category, and the picker is hidden in that case — blocking on a field
      // nobody can see would be a dead end.
      if (!categories[0] && !joiningThread) {
        setModalError("Pick a category so people can find this.");
        return;
      }

      endpoint = "/api/reviews";
      payload = {
        title,
        // The server overrides this with the thread's own category when the
        // slug matches, but sending it keeps the request honest rather than
        // relying on that.
        category: categories[0] || joiningThread?.category || "Other",
        verdict: VERDICT_LABELS[verdictKey] || "",
        summary
      };
    }

    if (type === "ask") {
      const question = document.getElementById("ask-q")?.value.trim() || "";
      const category = document.getElementById("ask-cat")?.value.trim() || "";

      if (!question) {
        setModalError("Type your question before posting.");
        return;
      }

      // An exact existing question must not be posted again. The existing
      // question is already available through "Share Experience" above.
      if (existingAskQuestion) {
        setModalError("This question already exists. Share your experience instead.");
        return;
      }

      // A question starts a discussion rather than living in its own table, so
      // it posts to the same endpoint as an experience and differs only by
      // kind. The subject names the thread; the question is its opening post.
      //
      // Asking about a subject that already has a thread adds to that thread —
      // the API folds matching slugs together — instead of forking a near
      // duplicate.
      // The question IS the thread. "BYD ko battery kati tikchha?" is its own
      // discussion, distinct from "BYD ko resale value" — each targets what
      // someone actually wants to know, and each accumulates its own answers.
      //
      // So there is no separate subject to collect. The question names the
      // thread, and the suggestions under the field are what stop a near
      // duplicate: type "byd" and every existing BYD thread appears, so joining
      // one is easier than starting another.
      endpoint = "/api/reviews";
      payload = {
        kind: "question",
        title: question,
        summary: question,
        // Optional when asking, required when sharing. Someone asking has not
        // formed a view yet, so being unsure where it belongs is reasonable;
        // someone sharing has been there and can say. "Other" is now a real
        // option in the picker, so this fallback is something they could have
        // chosen themselves rather than a value that only appears afterwards.
        category: category || "Other"
      };
    }

    if (!endpoint) return;

    setModalError("");
    setNeedsSignIn(false);
    busyRef.current = true;
    setBusy(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload)
      });

      if (response.status === 401) {
        setNeedsSignIn(true);
        setModalError("Sign in to post this — your draft stays right here.");
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setModalError(
          data?.error ||
            (type === "ask"
              ? "Could not post your question. Please try again."
              : "Could not share your experience. Please try again.")
        );
        return;
      }
    } catch {
      setModalError("Network problem — please try again.");
      return;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }

    if (panel) panel.style.display = "none";
    if (success) success.style.display = "flex";
    if (tabs) tabs.style.opacity = "0";
  };

  const resetModal = () => {
    verdictRef.current = null;
    setModalError("");
    setNeedsSignIn(false);
    document.querySelectorAll(".vbtn-m").forEach((btn) => btn.classList.remove("on"));
    document.querySelectorAll(".tpill").forEach((pill) => pill.classList.remove("on"));
    document.querySelectorAll(".pseg").forEach((seg) => seg.classList.remove("fill"));
    setShareTopic("");
    setAskTopic("");
    ["sh-topic", "sh-exp", "ask-q"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const shareSuccess = document.getElementById("suc-share");
    if (shareSuccess) shareSuccess.style.display = "none";
    const askSuccess = document.getElementById("suc-ask");
    if (askSuccess) askSuccess.style.display = "none";
    const sharePanel = document.getElementById("mp-share");
    if (sharePanel) sharePanel.style.display = "";
    const askPanel = document.getElementById("mp-ask");
    if (askPanel) askPanel.style.display = "";
    const tabs = document.querySelector(".modal-tabs");
    if (tabs) tabs.style.opacity = "1";
    switchMTab(activeTabRef.current);
  };

  // The lead falls back to the first story so a set with no row marked "main"
  // still renders a lead card instead of leaving the tall left column empty.
  // Sides are "everything except the lead", so a story marked "main" twice
  // can't drop out of the grid entirely.
  // getRecentQuestions already returns only threads with no experiences on
  // them, so everything here is open by definition.
  //
  // This used to pair a question with its answers by slugifying the entire
  // question text and looking for a thread with that exact slug —
  // "sikko-calculator-kasto-chha" against "sikko-calculator" — which almost
  // never matched. Every question showed as unanswered however many people had
  // replied. Now a question and its answers are the same thread, so there is
  // nothing to reconcile.
  // getRecentQuestions returns threads that have not yet cleared the
  // indexation gate, with a real answer count attached — so a thread with one
  // reply still shows here, and shows that one reply, rather than reading zero
  // until it vanishes.
  const openQuestions = questions.map((item) => ({
    ...item,
    answers: item.answers || 0,
    threadSlug: item.topic_slug || ""
  }));

  const featuredMain = featured.find((item) => item.slot === "main") || featured[0] || null;
  // Up to 3 side stories alongside the lead — 4 total, a plain blog-style
  // count rather than the old fixed 3-card bento layout.
  const featuredSide = featured.filter((item) => item !== featuredMain).slice(0, 3);
  // With fewer than three stories the fixed 2x2 template leaves visible holes,
  // so the grid falls back to a single column (1 story) or two (2 stories).
  const featCount = (featuredMain ? 1 : 0) + featuredSide.length;

  return (
    <>
      <SiteNav onShare={() => openModal("share")} />

      <section className="hero" id="hero">
        <div className="hero-glow"></div>
        <h1 className="hero-heading">
          KastoChha?{" "}
          <span className="hero-mark">Sodhnus,</span>
          <br />
          <span className="hero-mark">Khojnus</span> ani <span className="hero-mark hero-mark-green">Vannus.</span>
        </h1>
        <p className="hero-tagline">
          <span>Momo dekhi Mausam samma</span>, ani <span>Gaadi dekhi Gadgets samma.</span>
        </p>

        <div className="hero-actions">
          <button type="button" className="hero-act ask" onClick={() => openModal("ask")}>
            <b>Sodhnus</b>
            <span>Ask a question</span>
          </button>
          <button
            type="button"
            className={`hero-act find${searching ? " is-opening" : ""}`}
            disabled={searching}
            onPointerEnter={prefetchChat}
            onFocus={prefetchChat}
            onTouchStart={prefetchChat}
            onClick={() => startSearch(() => router.push("/chat"))}
          >
            <b>Khojnus</b>
            <span>Search and get answers</span>
          </button>
          <button type="button" className="hero-act tell" onClick={() => openModal("share")}>
            <b>Vannus</b>
            <span>Tell your experience</span>
          </button>
        </div>

      </section>

      <section className="section" id="trending">
        <div className="container">
          <div className="sec-head">
            <div className="sec-head-left">
              <div className="sec-eyebrow">
                <div className="sec-rule"></div>
              </div>
              <h2 className="sec-title">Trending <em>KastoChha</em></h2>
              <p className="sec-sub">Hot topics, debates, and questions Nepalis are talking about, updated live as the community votes.</p>
            </div>
            <a href="/trending" className="sec-all">View all ↗</a>
          </div>

          <TrendingCards topics={trending} myVotes={trendingVotes} />
        </div>
      </section>

      <section className="section section-deep" id="discussions">
        <div className="container">
          <div className="sec-head">
            <div className="sec-head-left">
              <div className="sec-eyebrow">
                <div className="sec-rule"></div>
              </div>
              <h2 className="sec-title">KastoChha <em>Discussions</em></h2>
              <p className="sec-sub">Real reviews, honest opinions, and experiences from Nepalis on everything that matters in everyday life.</p>
            </div>
            <a href="/discussions" className="sec-all">All discussions ↗</a>
          </div>

          <DiscussionsGrid reviews={reviews} limit={6} businesses={businesses} />

{/* Open questions sit directly under the discussion grid: "here is the
              conversation, and here is where it needs you". The share block
              follows both, because a call to action lands better once someone
              has seen why they'd bother than wedged between two lists. */}
  <div className="qwall-block" id="questions">
          <div className="qwall-inner">
            <div className="sec-head">
              <div className="sec-head-left">
                <div className="sec-eyebrow">
                  <div className="sec-rule"></div>
                </div>
                <h2 className="sec-title">Community is <em>Asking</em></h2>
                <p className="sec-sub">
                  Real questions from Nepalis, still waiting on someone who has been there.
                </p>
              </div>
              <button type="button" className="sec-all" onClick={() => openModal("ask")}>
                Ask a question ↗
              </button>
            </div>

            <QuestionsWall
              questions={openQuestions}
              onAnswer={answerQuestion}
              onAsk={() => openModal("ask")}
            />
          </div>
        </div>

          <div className="join-band">
            <div className="join-intro">
              <h2 className="join-title">
                Share Your <span>KastoChha</span> Experience
              </h2>
              <p className="join-intro-desc">
                Sharing your honest experience might help thousands of Nepalis
                make better decisions every day. Whether it&apos;s a product you
                bought, a job you tried, a college you attended, or a place you
                visited — your real experience matters.
              </p>
            </div>
            <div className="join-card ask" onClick={() => openModal("ask")}>
              <div className="join-heading">Ask a KastoChha</div>
              <div className="join-desc">Ask anything about Nepal and get real answers, honest reviews, and community opinions from thousands of Nepalis.</div>
              <span className="join-go">Ask Now ↗</span>
            </div>
            <div className="join-card share" onClick={() => openModal("share")}>
              <div className="join-heading">Share Your Experience</div>
              <div className="join-desc">Help others make smarter decisions with your honest review, real experience, or opinion — about anything in Nepal.</div>
              <span className="join-go">Share Now ↗</span>
            </div>
          </div>

          {stats.length > 0 ? (
            <div className="stat-strip">
              {stats.map((stat) => (
                <div className="stat-box" key={stat.id}>
                  <span className="stat-val">{stat.value}</span>
                  <div className="stat-lbl">{stat.label}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="section section-alt" id="battle">
        <div className="container">
          <div className="sec-head">
            <div className="sec-head-left">
              <div className="sec-eyebrow">
                <div className="sec-rule"></div>
              </div>
              <h2 className="sec-title">KastoChha <em>Battle</em></h2>
              <p className="sec-sub">Vote on head-to-head battles: phones, cars, matches, and more, decided by real Nepali votes.</p>
            </div>
            <a href="/battle" className="sec-all">All battles ↗</a>
          </div>

          <BattleSplit battles={battles} myVotes={battleVotes} />
        </div>
      </section>

      <section className="section" id="reels">
        <div className="container">
          <div className="sec-head">
            <div className="sec-head-left">
              <div className="sec-eyebrow">
                <div className="sec-rule"></div>
              </div>
              <h2 className="sec-title">KastoChha <em>Reels</em></h2>
              <p className="sec-sub">Watch real reviews and reactions across our niche channels, from tech to travel.</p>
            </div>
            <a href={youtubeChannelUrl()} target="_blank" rel="noopener noreferrer" className="sec-all">Follow us on YouTube ↗</a>
          </div>

          <ReelsRail reels={reels} />
        </div>
      </section>

      {featured.length > 0 ? (
        <section className="section section-alt" id="featured">
          <div className="container">
            <div className="sec-head">
              <div className="sec-head-left">
                <div className="sec-eyebrow">
                  <div className="sec-rule"></div>
                </div>
                <h2 className="sec-title">Featured <em>KastoChha</em></h2>
                <p className="sec-sub">Curated Reviews and In-Depth Editorial Opinions. Deep dives into the trends shaping everyday life in Nepal, grounded in real community insights.</p>
              </div>
              <a href="/featured" className="sec-all">Front page ↗</a>
            </div>

            <div className={`feat-grid feat-grid-${featCount} bento-grid fi`}>
              {featuredMain ? (
                <div className="fc fc-main bento-card">
                  <a href={storyHref(featuredMain)} className="fc-visual">
                    <div className="fc-star">Editor pick</div>
                    <FeaturedVisual story={featuredMain} />
                  </a>
                  <div className="fc-body">
                    {featuredMain.why_text ? (
                      <span className="fc-why">{featuredMain.why_text}</span>
                    ) : null}
                    <div className="fc-title">
                      <a href={storyHref(featuredMain)} className="fc-title-link">
                        {featuredMain.title}
                      </a>
                    </div>
                    {featuredMain.description ? (
                      <div className="fc-desc">{featuredMain.description}</div>
                    ) : null}
                    {/* Always offer a way in: a story with no link_url still has
                        its own permalink. */}
                    <a href={storyHref(featuredMain)} className="fc-read">Read full story ↗</a>
                    <ShareRow text={featuredMain.title} url={`/featured/${featuredMain.id}`} label="Share" />
                  </div>
                </div>
              ) : null}

              {featuredSide.length > 0 ? (
                <div className="feat-side-row">
                  {featuredSide.map((story) => (
                    <div className="fc fc-side bento-card" key={story.id}>
                      <a href={storyHref(story)} className="fc-visual">
                        <FeaturedVisual story={story} />
                      </a>
                      <div className="fc-body">
                        {story.why_text ? <span className="fc-why">{story.why_text}</span> : null}
                        <div className="fc-title">
                          <a href={storyHref(story)} className="fc-title-link">
                            {story.title}
                          </a>
                        </div>
                        {story.description ? (
                          <div className="fc-desc">{story.description}</div>
                        ) : null}
                        <a href={storyHref(story)} className="fc-read">Read ↗</a>
                        <ShareRow text={story.title} url={`/featured/${story.slug || story.id}`} label="Share" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <footer className="site-footer">
        <div className="foot-inner">
          <div className="foot-grid">
            <div className="foot-brand">
              <a href="/" className="foot-logo">Kasto<em>Chha</em></a>
              <p className="foot-tagline">Nepal&apos;s community-driven platform for real experiences, honest opinions, and trusted recommendations.</p>
            </div>
            {FOOTER_COLUMNS.map((column) => (
              <div className="foot-col" key={column.title}>
                <h5>{column.title}</h5>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        target={link.external ? "_blank" : undefined}
                        rel={link.external ? "noreferrer" : undefined}
                        onClick={link.href === "#" ? (event) => event.preventDefault() : undefined}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <svg className="foot-sketch" viewBox="0 0 1200 212" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <defs>
              {/* A little wobble so the lines read as pencil, not ruler */}
              <filter id="kc-wobble-a" x="-2%" y="-5%" width="104%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="4" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="6" />
              </filter>
              <filter id="kc-wobble-b" x="-2%" y="-5%" width="104%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="11" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="7" />
              </filter>
              <g id="kc-scene">
                {/* ground */}
                <path d="M10 188C200 184 400 192 600 187S1000 190 1190 186" />
                {/* momo plate, steam */}
                <ellipse cx="120" cy="180" rx="84" ry="9" />
                <path d="M62 174C62 152 80 142 95 142C110 142 128 152 128 174Z" />
                <path d="M78 150L80 162M88 146L90 160M98 145L99 160M108 147L108 161" />
                <path d="M128 176C128 158 140 150 152 150C164 150 176 158 176 176Z" />
                <path d="M90 128C84 118 96 112 90 100M108 126C102 116 114 110 108 98M152 138C146 128 158 122 152 112" />
                <path d="M70 170l8-6M78 172l8-6M86 172l8-6" />
                {/* mountains, sun, clouds, rain */}
                <path d="M230 188L320 70L350 110L380 84L470 188" />
                <path d="M298 100L310 92L320 104L332 94L342 106" />
                <path d="M430 188L500 104L570 188" />
                <path d="M340 118l-16 22M352 126l-18 26M364 136l-18 26M376 146l-18 28M388 158l-16 24" />
                <path d="M506 124l-14 20M516 136l-16 22M526 148l-16 22" />
                <circle cx="560" cy="52" r="22" />
                <path d="M560 16v-8M596 52h8M524 52h-8M586 26l6-6M534 26l-6-6" />
                <path d="M236 62c-14 0-20-12-12-22 4-14 22-16 30-6 6-12 28-10 30 6 14 0 16 22 0 22Z" />
                <path d="M384 48c-12 0-16-10-10-18 4-12 18-14 25-5 5-10 23-8 24 5 12 0 13 18 0 18Z" />
                <path d="M392 74l-4 10M406 74l-4 10M420 74l-4 10" />
                {/* car and motorbike */}
                <path d="M610 188V166L630 160L654 132H730L756 160L786 168V188" />
                <path d="M660 136L648 160H696V136ZM704 136V160H748L728 136Z" />
                <circle cx="650" cy="188" r="16" />
                <circle cx="748" cy="188" r="16" />
                <circle cx="832" cy="184" r="16" />
                <circle cx="890" cy="184" r="16" />
                <path d="M832 184L852 156H874L890 184M852 156L846 146H860M874 156L870 140H884" />
                <path d="M620 176l10-6M632 178l10-6" />
                {/* phone, laptop, headphones */}
                <rect x="930" y="130" width="34" height="58" rx="6" />
                <path d="M937 141h20" />
                <circle cx="947" cy="180" r="2" />
                <rect x="992" y="120" width="90" height="56" rx="4" />
                <path d="M976 184H1098L1090 176H984ZM1020 150h34" />
                <path d="M1112 170C1112 130 1168 130 1168 170" />
                <rect x="1106" y="164" width="12" height="22" rx="5" />
                <rect x="1162" y="164" width="12" height="22" rx="5" />
              </g>
            </defs>
            {/* soft colour washes, slightly off the lines like watercolour */}
            <g stroke="none" filter="url(#kc-wobble-b)" transform="translate(5 4)" opacity="0.85">
              <path d="M62 174C62 152 80 142 95 142C110 142 128 152 128 174Z" fill="#FFF1B8" />
              <path d="M128 176C128 158 140 150 152 150C164 150 176 158 176 176Z" fill="#FFF1B8" />
              <path d="M230 188L320 70L350 110L380 84L470 188Z" fill="#E1D3FA" />
              <path d="M430 188L500 104L570 188Z" fill="#DDF5B0" />
              <circle cx="560" cy="52" r="22" fill="#FFF1B8" />
              <path d="M610 188V166L630 160L654 132H730L756 160L786 168V188Z" fill="#F7B6E4" />
              <rect x="930" y="130" width="34" height="58" rx="6" fill="#DDF5B0" />
              <rect x="992" y="120" width="90" height="56" rx="4" fill="#E1D3FA" />
              <rect x="1106" y="164" width="12" height="22" rx="5" fill="#F7B6E4" />
              <rect x="1162" y="164" width="12" height="22" rx="5" fill="#F7B6E4" />
            </g>
            {/* the drawing itself, drawn twice with different wobble for a sketchy double line */}
            <g filter="url(#kc-wobble-a)" strokeWidth="2.6">
              <use href="#kc-scene" />
            </g>
            <g filter="url(#kc-wobble-b)" strokeWidth="1.3" opacity="0.6" transform="translate(1.5 1.2)">
              <use href="#kc-scene" />
            </g>
          </svg>
          <div className="foot-bottom">
            <span>© 2027 KastoChha. Nepal&apos;s Curious Community Network.</span>
          </div>
        </div>
      </footer>

      <div className="modal-bg" id="modal-bg" onClick={closeBg}>
        <div className="modal">
          <div className="modal-head">
            <div className="modal-tabs">
              <button type="button" className="mtab on" id="tab-share" onClick={() => switchMTab("share")}>Share Experience</button>
              <button type="button" className="mtab" id="tab-ask" onClick={() => switchMTab("ask")}>Ask a Question</button>
            </div>
            <button type="button" className="modal-x" onClick={closeModal}>x</button>
          </div>

          <div className="mpanel on" id="mp-share">
            <div className="prog" style={{ marginTop: "18px" }}>
              <div className="pseg" id="sp1"></div><div className="pseg" id="sp2"></div>
              <div className="pseg" id="sp3"></div><div className="pseg" id="sp4"></div><div className="pseg" id="sp5"></div>
            </div>
            <div className="fg">
              <div className="flbl"><span className="fstep">1</span>Topic</div>
              <textarea
                className="fta fta-topic"
                id="sh-topic"
                rows={2}
                placeholder="Tapai k ko barema experience share garna chahaunuhunchha"
                onKeyDown={(event) => {
                  // A topic is one sentence: Enter must not add a new line
                  if (event.key === "Enter") event.preventDefault();
                }}
                onInput={(event) => {
                  const el = event.target;
                  if (el.value.includes("\n")) el.value = el.value.replace(/\s*\n+\s*/g, " ");
                  setShareTopic(el.value);
                  calcProg();
                }}
              ></textarea>
              <TopicSuggest
                value={shareTopic}
                onExactMatch={setJoiningThread}
                onPick={(title) => {
                  const input = document.getElementById("sh-topic");
                  if (input) input.value = title;
                  setShareTopic(title);
                  calcProg();
                }}
              />
            </div>
            <div className="fg">
              <div className="flbl"><span className="fstep">2</span>Verdict</div>
              <div className="vgrid">
                <button type="button" className="vbtn-m ramro" id="vr" onClick={() => pickV("ramro")}>Ramro chha</button>
                <button type="button" className="vbtn-m thikai" id="vt" onClick={() => pickV("thikai")}>Thikai chha</button>
                <button type="button" className="vbtn-m naramro" id="vn" onClick={() => pickV("naramro")}>Naramro chha</button>
              </div>
            </div>
            {/* Joining an existing thread adopts its category server-side, so
                showing a picker here would ask for a value and then discard it.
                Say what is about to happen instead — the same treatment the
                /discussions form already gives it. */}
            {joiningThread ? (
              <div className="fg">
                <div className="topic-match-note">
                  <strong>Joining existing topic</strong>
                  <span>
                    {joiningThread.title} · {joiningThread.experiences} experience
                    {joiningThread.experiences === 1 ? "" : "s"}
                    {joiningThread.category ? ` · ${categoryLabel(joiningThread.category)}` : ""}
                  </span>
                </div>
              </div>
            ) : (
              <div className="fg">
                <div className="flbl"><span className="fstep">3</span>Category</div>
                <div className="trow">
                  {CATEGORY_LABELS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      className="tpill"
                      onClick={(e) => toggleT(e.currentTarget)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="fg">
              <div className="flbl"><span className="fstep">4</span>Your Experience</div>
              <textarea className="fta" id="sh-exp" placeholder="Tapai ko real experience share garnus. Cost, time, ra service mention gare ramro." onInput={calcProg}></textarea>
            </div>
            <div className="fg">
              <div className="flbl">
                <span className="fstep">5</span>
                Context{" "}
                <span style={{ fontSize: ".55rem", color: "var(--muted2)", marginLeft: "4px" }}>OPTIONAL</span>
              </div>
              <div className="f2col">
                <select className="fsel">
                  <option value="">Location</option>
                  <option>Kathmandu</option>
                  <option>Lalitpur</option>
                  <option>Bhaktapur</option>
                  <option>Pokhara</option>
                  <option>Other</option>
                </select>
                <select className="fsel">
                  <option value="">User Type</option>
                  <option>Student</option>
                  <option>Professional</option>
                  <option>Business Owner</option>
                  <option>Homemaker</option>
                </select>
              </div>
            </div>
            <ModalError
              message={modalError}
              signIn={needsSignIn}
              onSignIn={() =>
                requireSignIn(() => submitForm(activeTabRef.current), {
                  tab: activeTabRef.current,
                  topic: document.getElementById("sh-topic")?.value || "",
                  summary: document.getElementById("sh-exp")?.value || "",
                  question: document.getElementById("ask-q")?.value || "",
                  category: document.getElementById("ask-cat")?.value || ""
                })
              }
            />
            <button
              type="button"
              className="fsub"
              disabled={busy}
              onClick={() => submitForm("share")}
            >
              {busy ? "Posting..." : "Share Experience ->"}
            </button>
          </div>

          <div className="mpanel" id="mp-ask">
            <div className="fg" style={{ marginTop: "18px" }}>
              <div className="flbl">Your Question</div>
              <textarea
                className="fta"
                id="ask-q"
                placeholder="BYD ko market ma resale value?"
                onInput={(event) => setAskTopic(event.target.value)}
              ></textarea>
              <TopicSuggest
                value={askTopic}
                onExactMatch={(topic) => {
                  // The thread existing is what matters, not what kind its
                  // opening post happened to be. Reading topic?.question here
                  // meant a thread that started as an experience (most of
                  // them) never triggered this, even though the same typed
                  // text correctly matched it on the Share side — Share
                  // checks "does this thread exist", this checked "does this
                  // thread have a question on it", a narrower and different
                  // question.
                  setExistingAskQuestion(topic || null);
                }}
                onPick={(title, topic) => {
                  const input = document.getElementById("ask-q");
                  if (input) input.value = title;
                  setAskTopic(title);
                  setExistingAskQuestion(topic || null);
                }}
              />
              {existingAskQuestion ? (
                <div className="topic-match-note">
                  <strong>This question already exists.</strong>
                  <span>Share your experience instead?</span>
                  <button
                    type="button"
                    className="qcard-cta"
                    onClick={() => answerQuestion(existingAskQuestion)}
                  >
                    Share Experience
                  </button>
                </div>
              ) : null}
            </div>
            <div className="fg">
              <div className="flbl">Category</div>
              <select className="fsel" id="ask-cat">
                <option value="">Select category...</option>
                {CATEGORY_LABELS.map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            </div>
            <ModalError
              message={modalError}
              signIn={needsSignIn}
              onSignIn={() =>
                requireSignIn(() => submitForm(activeTabRef.current), {
                  tab: activeTabRef.current,
                  topic: document.getElementById("sh-topic")?.value || "",
                  summary: document.getElementById("sh-exp")?.value || "",
                  question: document.getElementById("ask-q")?.value || "",
                  category: document.getElementById("ask-cat")?.value || ""
                })
              }
            />
            <button
              type="button"
              className="fsub"
              style={{ marginTop: "6px" }}
              disabled={busy}
              onClick={() => submitForm("ask")}
            >
              {busy ? "Posting..." : "Post Question ->"}
            </button>
          </div>

          <div className="m-success" id="suc-share">
            <div className="msuc-ico g"><IconCheck className="icon" /></div>
            <h3>Experience Shared!</h3>
            <p>Tapai ko experience live cha.<br />Sathi haru padhdai chan. Dhanyabad!</p>
            <button type="button" className="msuc-btn" onClick={resetModal}>Share Another -&gt;</button>
          </div>
          <div className="m-success" id="suc-ask">
            <div className="msuc-ico b"><IconChat className="icon" /></div>
            <h3>Question Posted!</h3>
            <p>Tapai ko question live cha.<br />Reply aauna thap time lagna sakcha, tara aaucha.</p>
            <button type="button" className="msuc-btn" onClick={resetModal}>Ask Another -&gt;</button>
          </div>
        </div>
      </div>
    </>
  );
}
