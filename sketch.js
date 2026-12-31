// ---------- 1. Brand tokens (copied from the Figma "Brand" variables) ----------
const BRAND_PRESETS = {
  google:   { name: "Google",   bgColor: "#FFFFFF", textColor: "#202124", accentColor: "#4285F4", fontFamily: "Google Sans",       motionMode: "wave" },
  stripe:   { name: "Stripe",   bgColor: "#FFFFFF", textColor: "#061B31", accentColor: "#533AFD", fontFamily: "Inter",             motionMode: "echo" },
  shopify:  { name: "Shopify",  bgColor: "#000000", textColor: "#FFFFFF", accentColor: "#95BF47", fontFamily: "DM Sans",           motionMode: "grid" },
  ramp:     { name: "Ramp",     bgColor: "#0C0A08", textColor: "#FFFFFF", accentColor: "#E4F222", fontFamily: "Space Grotesk",     motionMode: "grid" },
  doordash: { name: "DoorDash", bgColor: "#EB1700", textColor: "#FFFFFF", accentColor: "#191919", fontFamily: "Plus Jakarta Sans", motionMode: "wave" }
};

// ---------- 2. State: every value the tool keeps track of ----------
const google = BRAND_PRESETS.google;
let state = {
  brand: "google",
  text: "Make it move.",
  waveSpeed: 1,          // 1 = one cycle every 2 seconds
  waveAmplitude: 24,     // wave height, trail spacing or pulse strength
  typeScale: 100,        // percent of the normal type size
  gridDensity: 3,        // cells across and down in Grid Pulse
  // People who ask their system for less motion start paused
  isPaused: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  bgColor: google.bgColor,
  textColor: google.textColor,
  accentColor: google.accentColor,
  fontFamily: google.fontFamily,
  motionMode: google.motionMode
};

// ---------- 3. Drawing ----------
const SIZE = 1080;        // export size
const MAX_WIDTH = 900;    // leaves a 90px margin on each side
const START_SIZE = 225;   // largest type size
let phase = 0;            // where the motion is right now

function setup() {
  const canvas = createCanvas(SIZE, SIZE);
  pixelDensity(1);
  canvas.parent("canvasHolder");
  // Fetch every brand font up front, so switching brands has no font flash
  for (const brand of Object.values(BRAND_PRESETS)) {
    document.fonts.load(`700 100px "${brand.fontFamily}"`);
  }
}

function draw() {
  if (!state.isPaused) {
    phase += (Math.min(deltaTime, 50) / 1000) * state.waveSpeed * Math.PI;
  }
  background(state.bgColor);
  const words = state.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  drawingContext.textBaseline = "middle";
  drawingContext.textAlign = "left";
  MODES[state.motionMode].draw(words);
}

function setFont(size) {
  drawingContext.font = `700 ${size}px "${state.fontFamily}", sans-serif`;
}

// Put words onto lines, shrinking the type until everything fits the box
function layoutText(words, startSize, maxWidth, maxHeight) {
  let size = Math.round(startSize);
  while (true) {
    setFont(size);
    const lines = [];
    let line = [];
    for (const word of words) {
      const attempt = [...line, word].join(" ");
      if (line.length && drawingContext.measureText(attempt).width > maxWidth) {
        lines.push(line);
        line = [word];
      } else {
        line.push(word);
      }
    }
    if (line.length) lines.push(line);

    const fitsWidth = words.every(w => drawingContext.measureText(w).width <= maxWidth);
    const fitsHeight = lines.length * size * 1.15 <= maxHeight;
    if ((fitsWidth && fitsHeight) || size <= 4) return { lines, size };
    size = Math.max(4, size > 20 ? size - 5 : size - 1);
  }
}

// Draw laid-out lines centred on (centreX, centreY), letter by letter.
// lift(x) moves each letter up or down; the last word can use the accent colour.
function drawLines({ lines, size }, centreX, centreY, { lift = () => 0, accent = state.accentColor } = {}) {
  setFont(size);
  const lineHeight = size * 1.15;
  const wordCount = lines.flat().length;
  let y = centreY - ((lines.length - 1) * lineHeight) / 2;
  let wordIndex = 0;

  for (const line of lines) {
    let x = centreX - drawingContext.measureText(line.join(" ")).width / 2;
    for (const word of line) {
      drawingContext.fillStyle = wordIndex === wordCount - 1 ? accent : state.textColor;
      for (const letter of word) {
        drawingContext.fillText(letter, x, y + lift(x));
        x += drawingContext.measureText(letter).width;
      }
      x += drawingContext.measureText(" ").width;
      wordIndex++;
    }
    y += lineHeight;
  }
}

const mainSize = () => START_SIZE * state.typeScale / 100;

function drawWaveRibbon(words) {
  const layout = layoutText(words, mainSize(), MAX_WIDTH, MAX_WIDTH);
  // The wave follows position across the canvas, so lines never collide
  drawLines(layout, SIZE / 2, SIZE / 2, { lift: x => Math.sin(phase - x * 0.008) * state.waveAmplitude });
}

// Three faded copies trail above the text, spreading out and closing again
const ECHO_OPACITY = [0.36, 0.22, 0.12];
function drawEchoTrail(words) {
  // Spacing grows with the type size, so small text never gets pulled apart
  const stepFor = size => (state.waveAmplitude / 70) * size * 0.3;
  const room = stepFor(mainSize()) * ECHO_OPACITY.length;   // space the copies need
  const layout = layoutText(words, mainSize(), MAX_WIDTH, MAX_WIDTH - room);
  const step = stepFor(layout.size);
  const centreY = SIZE / 2 + (step * ECHO_OPACITY.length) / 2;
  for (let k = ECHO_OPACITY.length; k >= 1; k--) {
    const spread = 0.65 + 0.35 * Math.cos(phase - k * 0.4);
    drawingContext.globalAlpha = ECHO_OPACITY[k - 1];
    drawLines(layout, SIZE / 2, centreY - k * step * spread);
  }
  drawingContext.globalAlpha = 1;
  drawLines(layout, SIZE / 2, centreY);
}

// Contrast between two colours, using the WCAG formula
function contrast(a, b) {
  const luminance = hex => {
    const [r, g, b] = [1, 3, 5].map(i => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// A grid of repeats; a pulse of size and opacity travels out from the centre
function drawGridPulse(words) {
  const count = state.gridDensity;
  const cell = (SIZE - 68) / count;
  const start = 78 * (state.typeScale / 100) * (3 / count);
  const layout = layoutText(words, start, cell * 0.88, cell * 0.88);
  const strength = state.waveAmplitude / 70;
  const shrink = Math.min(0.7, strength * 1.3);
  const fade = Math.min(0.75, strength * 1.45);
  // Small accent text must be easy to read, otherwise use the text colour
  const accent = contrast(state.accentColor, state.bgColor) >= 4.5 ? state.accentColor : state.textColor;

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const distance = Math.hypot(col - (count - 1) / 2, row - (count - 1) / 2);
      const rest = (1 - Math.cos(phase - distance * 1.2)) / 2;   // 0 at the peak of the pulse
      drawingContext.save();
      drawingContext.translate(34 + (col + 0.5) * cell, 34 + (row + 0.5) * cell);
      drawingContext.scale(1 - shrink * rest, 1 - shrink * rest);
      drawingContext.globalAlpha = 1 - fade * rest;
      drawLines(layout, 0, 0, { accent });
      drawingContext.restore();
    }
  }
}

// Each motion mode: how it draws, and what the two sliders are called
const MODES = {
  wave: { draw: drawWaveRibbon, speed: "Wave speed",  amount: "Wave amplitude" },
  echo: { draw: drawEchoTrail,  speed: "Echo speed",  amount: "Trail spacing" },
  grid: { draw: drawGridPulse,  speed: "Pulse speed", amount: "Pulse strength" }
};

// ---------- 4. Controls ----------
const byId = id => document.getElementById(id);

// Brand picker is built from the tokens above, so colours live in one place
for (const [key, brand] of Object.entries(BRAND_PRESETS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.brand = key;
  button.setAttribute("aria-pressed", key === state.brand);
  button.addEventListener("click", () => selectBrand(key));
  const swatches = [brand.bgColor, brand.textColor, brand.accentColor]
    .map(colour => `<i style="background:${colour}"></i>`).join("");
  button.innerHTML = `<span class="swatches">${swatches}</span>${brand.name}<span class="font-name">${brand.fontFamily}</span>`;
  byId("brandPicker").appendChild(button);
}

// Swap the colours, font and motion style. Text and slider values stay as they are.
function selectBrand(key) {
  const { bgColor, textColor, accentColor, fontFamily, motionMode } = BRAND_PRESETS[key];
  Object.assign(state, { brand: key, bgColor, textColor, accentColor, fontFamily, motionMode });
  for (const button of byId("brandPicker").children) {
    button.setAttribute("aria-pressed", button.dataset.brand === key);
  }
  showMode();
}

// Highlight the current motion style and show only the controls it uses
function showMode() {
  const mode = MODES[state.motionMode];
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", button.dataset.mode === state.motionMode);
  }
  byId("waveSpeedLabel").textContent = mode.speed;
  byId("waveAmplitudeLabel").textContent = mode.amount;
  byId("gridDensityField").hidden = state.motionMode !== "grid";
}
for (const button of document.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => {
    state.motionMode = button.dataset.mode;
    showMode();
  });
}

// Emoji are blocked for now: Windows would draw Windows-style ones
const EMOJI = /\p{Extended_Pictographic}\uFE0F|[\p{Emoji_Presentation}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3]/gu;

const headline = byId("headline");
headline.value = state.text;
headline.addEventListener("input", () => {
  const clean = headline.value.replace(EMOJI, "");
  if (clean !== headline.value) headline.value = clean;
  state.text = clean;
  describeCanvas();
});

function describeCanvas() {
  byId("canvasHolder").setAttribute("aria-label", `Animated text: ${state.text}`);
}

function connectSlider(name, format) {
  const slider = byId(name);
  const show = () => {
    byId(name + "Value").textContent = format(state[name]);
    slider.setAttribute("aria-valuetext", format(state[name]));
  };
  slider.value = state[name];
  slider.addEventListener("input", () => {
    state[name] = Number(slider.value);
    show();
  });
  show();
}
connectSlider("waveSpeed", v => v.toFixed(2).replace(/0$/, "") + "×");
connectSlider("waveAmplitude", v => v + " px");
connectSlider("typeScale", v => v + "%");
connectSlider("gridDensity", v => String(v));
showMode();

const playPause = byId("playPause");
function showPlayState() {
  byId("playIcon").setAttribute("d", state.isPaused ? "M3 2L12 7L3 12Z" : "M3 2h3v10H3zM8 2h3v10H8z");
  playPause.setAttribute("aria-label", state.isPaused ? "Play" : "Pause");
}
function togglePause() {
  state.isPaused = !state.isPaused;
  showPlayState();
}
playPause.addEventListener("click", togglePause);
document.addEventListener("keydown", event => {
  // Space plays or pauses, unless you're typing or on another control
  if (event.code === "Space" && !event.target.closest("input, button")) {
    event.preventDefault();
    togglePause();
  }
});
showPlayState();
describeCanvas();
