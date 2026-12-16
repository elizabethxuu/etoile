// Home page motion: scroll reveals, a drifting hero glow and gentle card tilt.
// Everything is skipped when the visitor prefers reduced motion.
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
root.classList.add("motion-ready");

if (reduce || !("IntersectionObserver" in window)) {
  root.classList.add("no-motion");
} else {
  // Stagger children of grouped blocks.
  document.querySelectorAll("[data-stagger]").forEach((group) => {
    [...group.children].forEach((child, i) => {
      child.setAttribute("data-reveal", "");
      child.style.setProperty("--d", i);
    });
  });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // Soft tilt on the sample card, fine pointers only.
  const stage = document.getElementById("stage");
  if (stage && window.matchMedia("(pointer: fine)").matches) {
    stage.addEventListener("pointermove", (ev) => {
      const r = stage.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      stage.style.setProperty("--rx", `${(-y * 3).toFixed(2)}deg`);
      stage.style.setProperty("--ry", `${(x * 4).toFixed(2)}deg`);
    });
    stage.addEventListener("pointerleave", () => { stage.style.removeProperty("--rx"); stage.style.removeProperty("--ry"); });
  }

  // Header gains a hairline shadow once you scroll.
  const nav = document.querySelector(".nav");
  const onScroll = () => nav?.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
