/* ========================================
   PORTFOLIO MOTION
   ======================================== */

const root = document.documentElement;
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");
const wideScreen = window.matchMedia("(min-width: 900px)");
const motionOn = () => root.classList.contains("motion");

/* ===== HEADLINES: split into words ===== */
$$(".split-text").forEach((heading) => {
  let index = 0;
  $$(".word", heading).forEach((word) => {
    const parts = word.textContent.trim().split(/\s+/);
    word.replaceChildren(
      ...parts.flatMap((part, i) => {
        const span = document.createElement("span");
        span.className = "w";
        span.style.setProperty("--w", index++);
        span.textContent = part;
        return i ? [" ", span] : [span];
      }),
    );
  });
});

/* ===== REVEAL ON ARRIVAL ===== */
$$(".stat, .skill-row dd span").forEach((el) => {
  el.style.setProperty("--d", Array.from(el.parentElement.children).indexOf(el));
});

const countUp = (el) => {
  const target = Number(el.dataset.target);
  const start = performance.now();
  const step = (now) => {
    const progress = clamp((now - start) / 1000);
    el.textContent = Math.round(target * (1 - Math.pow(1 - progress, 4)));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add("is-visible");
      revealObserver.unobserve(target);
      const number = target.querySelector(":scope > [data-target]");
      if (number && motionOn()) countUp(number);
    });
  },
  { threshold: 0.15, rootMargin: "0px 0px -8%" },
);
$$(
  ".split-text, .reveal-text, .reveal-para, .reveal-fade, .reveal-stat, .skill-row, .exp-item, .project",
).forEach((el) => revealObserver.observe(el));

/* ===== PROJECT ARC =====
   A shallow arc shows four cards at a time (three on small laptops). Scroll
   position picks the first card; the page itself scrolls normally. */
const grid = document.querySelector(".project-grid");
const cards = $$(".project-card", grid);
const hudButtons = $$(".gallery-hud button");
const hudCurrent = document.querySelector(".gallery-count b");
const hudTotal = document.querySelector(".gallery-count span");
const ARC_GAP = 22;
const ARC_TILT = 3; // degrees between neighbours
const arc = { position: 0, target: 0, spread: 0, spreadTarget: 0, first: 0 };

const arcOn = () => root.classList.contains("arc-ready");
const visibleCards = () => cards.filter((card) => !card.classList.contains("is-hidden"));

const perView = () => (window.innerWidth >= 1100 ? 4 : 3);
// How many times the row can advance by one card.
const arcSteps = () => Math.max(visibleCards().length - perView(), 0);
const sizeArc = () => {
  const pitch = Math.min((root.clientWidth - 40) / perView(), 460);
  grid.style.setProperty("--steps", arcSteps());
  grid.style.setProperty("--card", `${(pitch - ARC_GAP).toFixed(1)}px`);
  return pitch;
};

const arcRange = () => {
  const stage = grid.firstElementChild;
  return {
    top: grid.getBoundingClientRect().top + window.scrollY - 86,
    length: grid.offsetHeight - stage.offsetHeight,
  };
};

const measureArc = () => {
  if (!arcOn()) return;
  const { top, length } = arcRange();
  arc.target = length > 0 ? clamp((window.scrollY - top) / length) * arcSteps() : 0;
  if (window.scrollY + window.innerHeight * 0.55 > top) arc.spreadTarget = 1;
};

const drawArc = () => {
  const shown = visibleCards();
  const steps = arcSteps();
  const pitch = sizeArc();
  const inView = Math.min(perView(), shown.length);
  const centre = arc.position + (inView - 1) / 2;
  shown.forEach((card, index) => {
    const offset = (index - centre) * arc.spread;
    const drop = offset * offset * pitch * 0.026;
    // Fully visible inside the row, faded out one card beyond it.
    const opacity = clamp((inView + 1) / 2 - Math.abs(index - centre));
    card.style.transform = `translate(-50%, -50%) translate(${(offset * pitch).toFixed(1)}px, ${drop.toFixed(1)}px) rotate(${(offset * ARC_TILT).toFixed(2)}deg)`;
    card.style.opacity = opacity.toFixed(2);
    card.style.pointerEvents = opacity < 0.5 ? "none" : "";
  });

  arc.first = clamp(Math.round(arc.position), 0, steps);
  const pad = (number) => String(number).padStart(2, "0");
  hudCurrent.textContent =
    inView > 1 ? `${pad(arc.first + 1)}–${pad(arc.first + inView)}` : pad(1);
  hudTotal.textContent = pad(shown.length);
  hudButtons[0].disabled = arc.first === 0;
  hudButtons[1].disabled = arc.first >= steps;
  grid.style.setProperty("--arc", (arc.position + inView) / shown.length);
};

const scrollToCard = (first) => {
  const { top, length } = arcRange();
  const steps = arcSteps();
  window.scrollTo({ top: top + (steps > 0 ? (clamp(first, 0, steps) / steps) * length : 0) });
};

hudButtons.forEach((button) => {
  button.addEventListener("click", () => {
    scrollToCard(arc.first + Number(button.dataset.step));
  });
});

// Keyboard users tabbing through project links bring each card into the row.
cards.forEach((card) => {
  card.addEventListener("focusin", (event) => {
    if (!arcOn() || !event.target.matches(":focus-visible")) return;
    const index = visibleCards().indexOf(card);
    const last = arc.first + perView() - 1;
    if (index > last) scrollToCard(index - perView() + 1);
    else scrollToCard(Math.min(index, arc.first));
  });
});

const setupArc = () => {
  const enable = motionOn() && wideScreen.matches;
  root.classList.toggle("arc-ready", enable);
  if (enable) {
    sizeArc();
    measureArc();
    arc.position = arc.target;
    drawArc();
  } else {
    cards.forEach((card) => {
      ["transform", "opacity", "z-index", "pointer-events"].forEach((property) =>
        card.style.removeProperty(property),
      );
    });
  }
  wake();
};

/* ===== FILTERS ===== */
$$(".filter").forEach((button) => {
  button.setAttribute("aria-pressed", String(button.classList.contains("active")));
  button.addEventListener("click", () => {
    $$(".filter").forEach((other) => {
      other.classList.toggle("active", other === button);
      other.setAttribute("aria-pressed", String(other === button));
    });
    const category = button.dataset.filter;
    $$(".project-card").forEach((card) => {
      card.classList.toggle(
        "is-hidden",
        category !== "all" && card.dataset.category !== category,
      );
    });
    if (arcOn()) {
      // Deal the remaining cards out again from a single pile.
      sizeArc();
      arc.spread = 0;
      arc.spreadTarget = 0;
      measureArc();
      arc.position = arc.target;
      drawArc();
    }
    wake();
  });
});

/* ===== STATEMENT: words light up as they are read =====
   Idea from "A little further", Subframe Motion Library (MIT),
   https://www.subframe.com/motion/poem-scroll */
const lead = document.querySelector(".lead");
const leadWords = lead.textContent.trim().split(/\s+/).map((text) => {
  const span = document.createElement("span");
  span.className = "lit";
  span.textContent = text;
  return span;
});
lead.replaceChildren(...leadWords.flatMap((span, i) => (i ? [" ", span] : [span])));

/* ===== COPY EMAIL ===== */
const copyEmail = document.querySelector(".copy-email");
let copyTimer = 0;
copyEmail.addEventListener("click", async () => {
  const address = document.querySelector(".contact-email").textContent.trim();
  let message = "Copied";
  try {
    await navigator.clipboard.writeText(address);
  } catch {
    message = "Press and hold the address to copy";
  }
  copyEmail.textContent = message;
  document.querySelector("#copy-status").textContent = message;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyEmail.textContent = "Copy email";
    document.querySelector("#copy-status").textContent = "";
  }, 2000);
});

/* ===== SCROLL-LINKED VALUES ===== */
const featured = document.querySelector(".featured-shot");
const capSlots = $$(".cap-slot");
const marquee = document.querySelector(".marquee-track");
const tilt = { x: 0, y: 0, targetX: 0, targetY: 0 };
let lastScroll = window.scrollY;
let marqueeRate = 1;

const readScroll = () => {
  const scrollable = root.scrollHeight - window.innerHeight;
  root.style.setProperty("--page", scrollable > 0 ? clamp(window.scrollY / scrollable) : 0);
  if (!motionOn()) return;

  // Layout position of the parent, so the shot's own tilt can't feed back in.
  const featuredTop = featured.parentElement.getBoundingClientRect().top;
  const lift = clamp((featuredTop - window.innerHeight * 0.25) / (window.innerHeight * 0.7));
  featured.style.setProperty("--lift", lift.toFixed(3));

  const leadRect = lead.getBoundingClientRect();
  const read = clamp(
    (window.innerHeight * 0.85 - leadRect.top) / (window.innerHeight * 0.35 + leadRect.height),
  );
  leadWords.forEach((word, i) => {
    word.style.setProperty("--on", clamp(read * (leadWords.length + 4) - i, 0, 4) / 4);
  });

  const slots = capSlots.map((slot) => ({
    rect: slot.getBoundingClientRect(),
    pin: parseFloat(getComputedStyle(slot).top),
  }));
  capSlots.forEach((slot, i) => {
    const next = slots[i + 1];
    if (!next) return;
    const start = slots[i].pin + slots[i].rect.height;
    slot.style.setProperty("--depth", clamp((start - next.rect.top) / (start - next.pin)).toFixed(3));
  });
  measureArc();
};

/* One loop for everything that eases; it sleeps once values settle. */
let frame = 0;
let scrollDirty = true;

const tick = () => {
  frame = 0;
  if (scrollDirty) {
    scrollDirty = false;
    readScroll();
  }
  if (!motionOn()) return;
  let moving = false;
  const ease = (object, key, target, amount) => {
    const delta = target - object[key];
    if (Math.abs(delta) < 0.002) {
      object[key] = target;
      return;
    }
    object[key] += delta * amount;
    moving = true;
  };

  if (arcOn()) {
    const before = arc.position + arc.spread * 1000;
    ease(arc, "position", arc.target, 0.16);
    ease(arc, "spread", arc.spreadTarget, 0.09);
    if (arc.position + arc.spread * 1000 !== before) drawArc();
  }

  ease(tilt, "x", tilt.targetX, 0.14);
  ease(tilt, "y", tilt.targetY, 0.14);
  featured.style.setProperty("--rx", tilt.x.toFixed(2));
  featured.style.setProperty("--ry", tilt.y.toFixed(2));

  // The client strip speeds up with the scroll, then coasts back.
  const speed = Math.abs(window.scrollY - lastScroll);
  lastScroll = window.scrollY;
  marqueeRate += (1 + Math.min(speed / 12, 5) - marqueeRate) * 0.1;
  if (Math.abs(marqueeRate - 1) < 0.01) marqueeRate = 1;
  else moving = true;
  marquee.getAnimations().forEach((animation) => {
    animation.playbackRate = marqueeRate;
  });

  if (moving) wake();
};

function wake() {
  if (!frame) frame = requestAnimationFrame(tick);
}
const onScroll = () => {
  scrollDirty = true;
  wake();
};
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", () => {
  if (arcOn()) drawArc();
  onScroll();
});
wideScreen.addEventListener("change", setupArc);

/* ===== POINTER: tilt, magnetic links, cursor ===== */
featured.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !motionOn()) return;
  const rect = featured.getBoundingClientRect();
  const x = clamp((event.clientX - rect.left) / rect.width);
  const y = clamp((event.clientY - rect.top) / rect.height);
  tilt.targetX = (0.5 - y) * 5;
  tilt.targetY = (x - 0.5) * 6;
  featured.style.setProperty("--gx", `${x * 100}%`);
  featured.style.setProperty("--gy", `${y * 100}%`);
  wake();
});
featured.addEventListener("pointerleave", () => {
  tilt.targetX = 0;
  tilt.targetY = 0;
  wake();
});

if (finePointer.matches && motionOn()) {
  $$(".magnetic").forEach((el) => {
    el.style.transitionProperty = "opacity, transform, translate";
    el.addEventListener("mousemove", (event) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(event.clientX - rect.left - rect.width / 2) * 0.12}px`);
      el.style.setProperty("--my", `${(event.clientY - rect.top - rect.height / 2) * 0.25}px`);
    });
    el.addEventListener("mouseleave", () => {
      el.style.setProperty("--mx", "0px");
      el.style.setProperty("--my", "0px");
    });
  });

  const dot = document.createElement("span");
  const ring = document.createElement("span");
  dot.className = "cursor-dot";
  ring.className = "cursor-ring";
  [dot, ring].forEach((el) => el.setAttribute("aria-hidden", "true"));
  document.body.append(dot, ring);

  const pointer = { x: 0, y: 0 };
  let ringAt = null;
  let cursorFrame = 0;
  const drawCursor = () => {
    ringAt.x += (pointer.x - ringAt.x) * 0.2;
    ringAt.y += (pointer.y - ringAt.y) * 0.2;
    dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
    ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0)`;
    const settled = Math.hypot(pointer.x - ringAt.x, pointer.y - ringAt.y) < 0.1;
    cursorFrame = settled ? 0 : requestAnimationFrame(drawCursor);
  };
  window.addEventListener("mousemove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    ringAt ??= { ...pointer };
    // Hide the native cursor only once the replacement is on screen.
    root.classList.add("custom-cursor");
    document.body.classList.add("cursor-active");
    document.body.classList.toggle("cursor-hover", Boolean(event.target.closest?.("a, button")));
    if (!cursorFrame) cursorFrame = requestAnimationFrame(drawCursor);
  });
  root.addEventListener("mouseleave", () => document.body.classList.remove("cursor-active"));
  document.addEventListener("mousedown", () => document.body.classList.add("cursor-pressed"));
  document.addEventListener("mouseup", () => document.body.classList.remove("cursor-pressed"));
}

/* ===== CONTOUR FIELD =====
 * Adapted from "Contour terrain", Subframe Motion Library
 * https://www.subframe.com/motion/contour-terrain
 *
 * Copyright (c) 2026 Subframe
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const CONTOUR_VERTEX = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;

const CONTOUR_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_ratio;
uniform vec3 u_pointer;
uniform vec4 u_line;
uniform vec4 u_peak;
out vec4 outColor;

float hill(vec2 p, vec2 at, float tightness) {
  vec2 d = p - at;
  return exp(-dot(d, d) * tightness);
}
float terrain(vec2 p, float edge) {
  vec2 q = p + .06 * vec2(sin(u_time * .23), cos(u_time * .19));
  float h = hill(q, vec2(edge * .52, .2), 3.6);
  h += .62 * hill(q, vec2(edge * .1, -.35), 4.5);
  h += .5 * hill(q, vec2(-edge * .75, .3), 3.0);
  h -= .3 * hill(q, vec2(edge * .3, -.08), 14.0);
  h += .03 * sin(q.x * 9.0 + sin(q.y * 7.0 + u_time * .15));
  h += u_pointer.z * .38 * hill(p, u_pointer.xy, 9.0);
  return h;
}
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * u_resolution) / u_resolution.y;
  float h = terrain(p, .5 * u_resolution.x / u_resolution.y) * 17.0;
  float distance = abs(fract(h - .5) - .5) / max(fwidth(h), 1e-4);
  float width = .55 * u_ratio;
  float line = 1.0 - smoothstep(width, width + 1.0, distance);
  float peak = smoothstep(7.0, 15.0, h);
  vec4 ink = mix(u_line, u_peak, peak);
  float alpha = line * ink.a;
  outColor = vec4(ink.rgb * alpha, alpha);
}`;

const CONTOUR_THEMES = {
  light: { line: [0.08, 0.2, 0.16, 0.22], peak: [0.059, 0.42, 0.33, 0.85] },
  dark: { line: [0.45, 0.72, 0.62, 0.2], peak: [0.88, 0.77, 0.55, 0.8] },
};
// The contact panel is dark in both themes; the hero follows the page.
const contourTheme = (canvas) =>
  CONTOUR_THEMES[canvas.dataset.contours === "panel" ? "dark" : root.dataset.theme];
const contourSyncs = [];

const startContours = (canvas) => {
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  if (!gl) return;

  const program = gl.createProgram();
  [
    [gl.VERTEX_SHADER, CONTOUR_VERTEX],
    [gl.FRAGMENT_SHADER, CONTOUR_FRAGMENT],
  ].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name) => gl.getUniformLocation(program, name);
  const uResolution = uniform("u_resolution");
  const uTime = uniform("u_time");
  const uRatio = uniform("u_ratio");
  const uPointer = uniform("u_pointer");
  const uLine = uniform("u_line");
  const uPeak = uniform("u_peak");

  // The pointer raises a hill of its own; z is its height.
  const hill = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };
  let time = 3;
  let last = 0;
  let loop = 0;
  let onScreen = false;
  let lost = false;

  const draw = () => {
    const theme = contourTheme(canvas);
    gl.uniform4fv(uLine, theme.line);
    gl.uniform4fv(uPeak, theme.peak);
    gl.uniform1f(uTime, time);
    gl.uniform3f(uPointer, hill.x, hill.y, hill.z);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const animate = (now) => {
    if (last) time += Math.min((now - last) / 1000, 0.05);
    last = now;
    hill.x += (hill.tx - hill.x) * 0.07;
    hill.y += (hill.ty - hill.y) * 0.07;
    hill.z += (hill.tz - hill.z) * 0.05;
    draw();
    loop = requestAnimationFrame(animate);
  };
  const sync = () => {
    cancelAnimationFrame(loop);
    last = 0;
    if (lost) return;
    const run =
      onScreen && motionOn() && !document.hidden && !root.classList.contains("motion-paused");
    if (run) loop = requestAnimationFrame(animate);
    else draw();
  };
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height || lost) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3000000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uRatio, ratio);
    draw();
  };

  canvas.parentElement.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const rect = canvas.getBoundingClientRect();
    hill.tx = (event.clientX - rect.left - rect.width / 2) / rect.height;
    hill.ty = (rect.top + rect.height / 2 - event.clientY) / rect.height;
    if (hill.z < 0.02) {
      hill.x = hill.tx;
      hill.y = hill.ty;
    }
    hill.tz = 1;
  });
  canvas.parentElement.addEventListener("pointerleave", () => {
    hill.tz = 0;
  });
  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    cancelAnimationFrame(loop);
    canvas.hidden = true;
  });
  document.addEventListener("visibilitychange", sync);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(canvas);
  contourSyncs.push(sync);
};
$$("[data-contours]").forEach(startContours);

/* ===== THEME ===== */
const themeToggle = document.querySelector(".theme-toggle");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

const applyTheme = (theme) => {
  root.dataset.theme = theme;
  themeToggle.setAttribute("aria-checked", String(theme === "dark"));
  document.querySelector('meta[name="theme-color"]').content =
    theme === "dark" ? "#0a1411" : "#f3f5f1";
  contourSyncs.forEach((sync) => sync());
};
applyTheme(root.dataset.theme);

themeToggle.addEventListener("click", () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("theme", theme);
  } catch {}
  if (!motionOn() || !document.startViewTransition) {
    applyTheme(theme);
    return;
  }
  const rect = themeToggle.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(() => applyTheme(theme))
    .ready.then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 500,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {}); // a second click skips the first wipe; the theme still applies
});

// Follow the system until the visitor makes a choice.
systemDark.addEventListener("change", () => {
  let saved = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {}
  if (!saved) applyTheme(systemDark.matches ? "dark" : "light");
});

/* ===== PAUSE + REDUCED MOTION ===== */
$$(".motion-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const paused = root.classList.toggle("motion-paused");
    $$(".motion-toggle").forEach((toggle) => {
      toggle.setAttribute("aria-pressed", String(paused));
    });
    contourSyncs.forEach((sync) => sync());
  });
});

reduceMotion.addEventListener("change", () => {
  root.classList.add("seen");
  root.classList.toggle("motion", !reduceMotion.matches);
  setupArc();
  contourSyncs.forEach((sync) => sync());
  onScroll();
});

/* ===== NAVIGATION ===== */
const navLinks = $$('.site-nav a[href^="#"]');
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      const link = navLinks.find((item) => item.hash === `#${target.id}`);
      if (isIntersecting) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  },
  { rootMargin: "-50% 0px -50%" },
);
navLinks.forEach((link) => {
  const section = document.querySelector(link.hash);
  if (section) sectionObserver.observe(section);
});

const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector(".site-nav");
const setMenu = (open) => {
  siteNav.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "Close" : "Menu";
};
menuToggle.addEventListener("click", () => setMenu(!siteNav.classList.contains("open")));
$$("a", siteNav).forEach((link) => link.addEventListener("click", () => setMenu(false)));

setupArc();
