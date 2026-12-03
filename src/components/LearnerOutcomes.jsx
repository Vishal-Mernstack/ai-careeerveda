import {useId, useLayoutEffect, useRef, useState} from "react";
import {useLenis} from "../lib/smoothScroll";
import {getAnchorOffset} from "../lib/anchorOffset";
import {cdnImage} from "../lib/imageCdn";
import {useCountUp} from "../hooks/useCountUp";
import {Reveal, StaggerGroup, StaggerItem} from "./motionPrimitives";
import "./learner-outcomes.css";

// Portrait widths rendered at (1x and 2x come from cdnImage): the featured
// learner gets a larger frame than the secondary learners.
const FEATURED_AVATAR_WIDTH = 72;
const AVATAR_WIDTH = 56;

const getInitials = (name) =>
  typeof name === "string"
    ? name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

// "13,000+" -> 13000 / "+", "86%" -> 86 / "%". Metrics arrive as ready-made
// display strings, so the number is animated with useCountUp and the non-numeric
// suffix is re-attached afterwards.
const parseMetric = (value) => {
  const text = String(value ?? "");
  const match = text.match(/[\d,.]+/);
  const numeric = match ? Number(match[0].replace(/,/g, "")) : 0;
  const suffix = match ? text.slice(match[0].length).trim() : text;
  const display = match
    ? (val) => `${Number(val).toLocaleString("en-US")}${suffix}`
    : () => text;
  return {numeric, display};
};

// Pull the company out of a role string that may be written either as
// "Product Manager at Razorpay" or, as the API's adaptAlumni re-joins it,
// "Product Manager, Razorpay". The employer is the segment after the last
// " at " or ", "; the job title is everything before it. Whichever separator
// appears last wins, so a title that itself contains a comma ("Senior, Product
// Owner") still keeps the right company.
const companyOf = (role) => {
  if (typeof role !== "string") return "";
  const at = role.lastIndexOf(" at ");
  const comma = role.lastIndexOf(", ");
  const idx = Math.max(at, comma);
  return idx === -1 ? "" : role.slice(idx + (at > comma ? 4 : 2)).trim();
};

// The job title, with the employer cut off. Mirrors roleTitle's separators so a
// "Role at Company" and a "Role, Company" string both reduce to the title.
const titleOf = (role) => {
  if (typeof role !== "string") return "";
  const at = role.lastIndexOf(" at ");
  const comma = role.lastIndexOf(", ");
  const idx = Math.max(at, comma);
  return idx === -1 ? role.trim() : role.slice(0, idx).trim();
};

// Featured-story selection is by name (not array index), so it stays stable no
// matter what order the API returns the records in. Falls back to the first
// story if the expected learner is absent — never random per render.
const isFeatured = (name) => /anant/i.test(name || "");

// Accent per learner, kept inside the CareerVeda palette. Drives the card's
// chip, the avatar ring and the hover glow for each story.
const accentFor = (name, fallback) => {
  const n = (name || "").toLowerCase();
  if (n.includes("anant")) return "teal";
  if (n.includes("syed")) return "blue";
  if (n.includes("anjali")) return "cyan";
  if (n.includes("himani")) return "teal";
  return fallback;
};

const LearnerAvatar = ({src, name, size, eager}) => {
  const initials = getInitials(name);
  return (
    <span className="learner-avatar" aria-hidden="true">
      {src ? (
        <img
          className="learner-avatar__img"
          src={cdnImage(src, size)}
          alt=""
          width={size}
          height={size}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={(event) => {
            event.currentTarget.remove();
          }}
        />
      ) : null}
      {initials}
    </span>
  );
};

const MetricValue = ({value}) => {
  const {numeric, display} = parseMetric(value);
  const {ref, value: count} = useCountUp(numeric);
  return <span className="learner-metric-value" ref={ref}>{display(count)}</span>;
};

const MetricProof = ({metrics}) => (
  <Reveal className="learner-metrics-block">
    <p className="learner-proof-label"></p>
    <dl className="learner-metrics" aria-label="CareerVeda outcome highlights">
      {metrics.slice(0, 3).map(([value, label]) => (
        <div className="learner-metric" key={label}>
          <dt>{label}</dt>
          <dd>
            <MetricValue value={value} />
          </dd>
        </div>
      ))}
    </dl>
  </Reveal>
);

const StoryTrigger = ({story, panelId, onOpen}) => (
  <button
    type="button"
    className="learner-story-trigger"
    aria-label={`Read full story from ${story.name}`}
    aria-expanded={false}
    aria-controls={panelId}
    data-story-key={story.key}
    onClick={(event) => onOpen(story.key, event.currentTarget)}
  >
    Read full story <span aria-hidden="true">↗</span>
  </button>
);

const SecondaryCard = ({story, accent, panelId, onOpen}) => (
  <StaggerItem as="article" className="learner-story learner-story--secondary" data-accent={accent}>
    <div className="learner-story-inner">
      <div className="learner-card-meta">
        <span className="learner-chip">{story.category}</span>
        <span className="learner-quote-mark" aria-hidden="true">&rdquo;</span>
      </div>
      <blockquote className="learner-quote">
        <p>{story.quote}</p>
      </blockquote>
      <StoryTrigger story={story} panelId={panelId} onOpen={onOpen} />
      <footer className="learner-learner">
        <LearnerAvatar src={story.image} name={story.name} size={AVATAR_WIDTH} />
        <span className="learner-learner-copy">
          <strong>{story.name}</strong>
          {story.company ? <small>{story.company}</small> : <small>{story.title}</small>}
        </span>
      </footer>
    </div>
  </StaggerItem>
);

const FeaturedCard = ({story, accent, panelId, onOpen}) => (
  <Reveal className="learner-story learner-story--featured" data-accent={accent}>
    <div className="learner-story-inner">
      <div className="learner-card-meta">
        <span className="learner-chip">{story.category}</span>
        <span className="learner-quote-mark" aria-hidden="true">&rdquo;</span>
      </div>
      <blockquote className="learner-quote">
        <p>{story.quote}</p>
      </blockquote>
      <StoryTrigger story={story} panelId={panelId} onOpen={onOpen} />
      <footer className="learner-learner">
        <LearnerAvatar src={story.image} name={story.name} size={FEATURED_AVATAR_WIDTH} eager />
        <span className="learner-learner-copy">
          <strong>{story.name}</strong>
          {story.company ? <small>{story.company}</small> : <small>{story.title}</small>}
          {story.company ? <em>{story.title}</em> : null}
        </span>
      </footer>
    </div>
  </Reveal>
);

const EASING = "cubic-bezier(.22,.78,.22,1)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const COMPACT = "(max-width: 767px)";

const animateFrom = (element, from, duration) => {
  if (!element?.animate || !from?.width || !from?.height) return null;
  const to = element.getBoundingClientRect();
  if (!to.width || !to.height) return null;
  return element.animate([
    {
      transformOrigin: "top left",
      transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`,
      opacity: 0.85,
    },
    {transformOrigin: "top left", transform: "none", opacity: 1},
  ], {duration, easing: EASING});
};

const StoryDetail = ({story, stories, panelId, panelRef, onSwitch, onClose}) => (
  <section
    className="learner-detail"
    ref={panelRef}
    aria-labelledby={`${panelId}-name`}
    data-accent={accentFor(story.name, "teal")}
  >
    <header className="learner-detail-controls">
      <div className="learner-detail-bar">
        <span className="learner-detail-kicker">Learner spotlight · {String(stories.indexOf(story) + 1).padStart(2, "0")} / {String(stories.length).padStart(2, "0")}</span>
        <button type="button" className="learner-detail-close" aria-label="Close learner story" onClick={onClose}>×</button>
      </div>
      {stories.length > 1 && (
        <div className="learner-detail-switch" aria-label="Switch learner story">
          {stories.map((item) => (
            <button
              type="button"
              key={item.key}
              aria-pressed={item.key === story.key}
              onClick={() => onSwitch(item.key)}
            >{item.name}</button>
          ))}
        </div>
      )}
    </header>
    <div className="learner-detail-portrait">
      <LearnerAvatar src={story.image} name={story.name} size={480} eager />
    </div>
    <div className="learner-detail-heading">
      {story.category && <span className="learner-chip">{story.category}</span>}
      <h3 id={`${panelId}-name`} tabIndex={-1}>{story.name}</h3>
      {story.title && <p className="learner-detail-role">{story.title}</p>}
      {story.company && <p className="learner-detail-company">{story.company}</p>}
    </div>
    <blockquote className="learner-detail-quote">
      <span className="learner-detail-kicker">In their own words</span>
      <p>{story.quote}</p>
    </blockquote>
  </section>
);

const LearnerOutcomes = ({reviews, stats = []}) => {
  const panelId = `learner-story-${useId()}`;
  const [selectedKey, setSelectedKey] = useState(null);
  const lenis = useLenis();
  const stageRef = useRef(null);
  const panelRef = useRef(null);
  const triggerRef = useRef(null);
  const transitionRef = useRef(null);
  const animationsRef = useRef([]);
  const stories = (reviews || []).map(([name, role, quote, program, image]) => {
    const title = role ? titleOf(role) : program;
    return {
      key: JSON.stringify([name, role, program]),
      name,
      role,
      title,
      company: companyOf(role),
      category: program || title,
      quote,
      image,
      featured: isFeatured(name),
    };
  });

  const featured = stories.find((s) => s.featured) || stories[0];
  const secondary = stories.filter((s) => s !== featured).slice(0, 3);
  const visibleStories = featured ? [featured, ...secondary] : [];
  const selected = visibleStories.find((story) => story.key === selectedKey);

  const stopAnimations = () => {
    animationsRef.current.forEach((animation) => animation?.cancel());
    animationsRef.current = [];
  };

  const openStory = (key, trigger) => {
    stopAnimations();
    triggerRef.current = trigger;
    const avatar = trigger.closest(".learner-story-inner")?.querySelector(".learner-avatar");
    transitionRef.current = {kind: "open", from: avatar?.getBoundingClientRect()};
    setSelectedKey(key);
  };

  const switchStory = (key) => {
    if (key === selectedKey) return;
    stopAnimations();
    // The closing portrait should return to the learner currently being read.
    triggerRef.current = Array.from(stageRef.current?.querySelectorAll(".learner-story-trigger") || [])
      .find((button) => button.dataset.storyKey === key) || triggerRef.current;
    transitionRef.current = {kind: "switch"};
    setSelectedKey(key);
  };

  const closeStory = () => {
    const from = panelRef.current?.querySelector(".learner-avatar")?.getBoundingClientRect();
    stopAnimations();
    transitionRef.current = {kind: "close", from};
    setSelectedKey(null);
  };

  useLayoutEffect(() => {
    const transition = transitionRef.current;
    if (!transition) return undefined;
    transitionRef.current = null;
    const reduced = window.matchMedia(REDUCED_MOTION).matches;
    const compact = window.matchMedia(COMPACT).matches;
    const remember = (animation) => {
      if (animation) animationsRef.current.push(animation);
    };

    // Use the app's existing single Lenis instance, never a second scroll driver.
    // Desktop stays put when the detail is visible; a lower-row tap may need to
    // align back to this same stage. Switching between stories never scrolls.
    const align = (element, detail = false) => {
      if (!element?.isConnected) return;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const offset = getAnchorOffset(element) + 8;
      const visible = rect.top >= offset &&
        (detail ? rect.top < window.innerHeight - (compact ? 220 : 160) : rect.bottom <= window.innerHeight);
      if (visible) return;
      const target = Math.max(0, window.scrollY + rect.top - offset);
      if (lenis && !reduced) lenis.scrollTo(target, {duration: 0.65, easing: (t) => 1 - Math.pow(1 - t, 4)});
      else window.scrollTo({top: target, behavior: reduced ? "instant" : "smooth"});
    };

    if (transition.kind === "close") {
      const trigger = triggerRef.current;
      if (trigger?.isConnected) {
        trigger.focus({preventScroll: true});
        const card = trigger.closest(".learner-story-inner");
        const avatar = card?.querySelector(".learner-avatar");
        if (!reduced && avatar) {
          const animation = animateFrom(avatar, transition.from, compact ? 400 : 540);
          if (animation) {
            card.classList.add("learner-story-returning");
            animation.finished.then(
              () => card.classList.remove("learner-story-returning"),
              () => card.classList.remove("learner-story-returning"),
            );
            remember(animation);
          }
        }
        align(trigger.closest(".learner-story-inner") || trigger);
      }
    } else {
      const panel = panelRef.current;
      if (!panel) return undefined;
      panel.querySelector("h3")?.focus({preventScroll: true});
      if (!reduced) {
        const avatar = panel.querySelector(".learner-avatar");
        const heading = panel.querySelector(".learner-detail-heading");
        const quote = panel.querySelector(".learner-detail-quote");
        const duration = compact ? 480 : 680;
        if (transition.kind === "open") {
          remember(animateFrom(avatar, transition.from, duration));
        } else if (avatar?.animate) {
          remember(avatar.animate([{opacity: 0.4, transform: "scale(.96) translateX(8px)"}, {opacity: 1, transform: "none"}], {duration: 360, easing: EASING}));
        }
        if (heading?.animate) remember(heading.animate([
          {opacity: 0, transform: `translateX(${compact ? 12 : 36}px)`},
          {opacity: 1, transform: "none"},
        ], {duration: compact ? 340 : 500, delay: 90, easing: EASING, fill: "backwards"}));
        if (quote?.animate) remember(quote.animate([
          {opacity: 0, transform: compact ? "translateY(10px)" : "translateX(36px)"},
          {opacity: 1, transform: "none"},
        ], {duration: compact ? 350 : 500, delay: 140, easing: EASING, fill: "backwards"}));
      }
      if (transition.kind === "open") align(stageRef.current, true);
    }
    return () => {
      animationsRef.current.forEach((animation) => animation?.cancel());
      animationsRef.current = [];
    };
  }, [selectedKey, lenis]);

  // Hooks run even for an empty server-side or filtered list.
  if (!featured) return null;

  return (
    <section className="learner-outcomes" aria-labelledby="learner-outcomes-title" onKeyDown={(event) => {
      if (event.key === "Escape" && selected) {
        event.preventDefault();
        closeStory();
      }
    }}>
      <div className="learner-outcomes-inner">
        <header className="learner-header">
          <p className="learner-eyebrow">Learner outcomes</p>
          <h2 id="learner-outcomes-title">
            Career shifts backed by <span className="learner-highlight">real progress</span>
          </h2>
          <p className="learner-lead">
            Learners use practical projects, mentor feedback, and placement preparation
            to move from course work into stronger roles.
          </p>
        </header>

        <div className="learner-stage" ref={stageRef}>
          <div className="learner-stage-label"><span>{selected ? "Learner spotlight" : "Choose a story — click to see the full journey"}</span><span>01 — {String(visibleStories.length).padStart(2, "0")}</span></div>
          {/* Keep the original wall mounted so count-up and entry reveals are
              preserved when the visitor closes an expanded story. */}
          <div className="learner-wall" hidden={Boolean(selected)}>
            <MetricProof metrics={stats} />
            <FeaturedCard story={featured} accent={accentFor(featured.name, "teal")} panelId={panelId} onOpen={openStory} />

            <StaggerGroup className="learner-secondaries" stagger={0.09} amount={0.1}>
              {secondary.map((story) => (
                <div key={story.key} className="learner-secondary-slot">
                  <SecondaryCard story={story} accent={accentFor(story.name, "teal")} panelId={panelId} onOpen={openStory} />
                </div>
              ))}
            </StaggerGroup>
          </div>
          <div id={panelId} hidden={!selected}>
            {selected && <StoryDetail key={selected.key} story={selected} stories={visibleStories} panelId={panelId} panelRef={panelRef} onSwitch={switchStory} onClose={closeStory} />}
          </div>
        </div>
      </div>
    </section>
  );
};

export default LearnerOutcomes;
