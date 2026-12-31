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
  waveSpeed: 1,          // 1 = one wave every 2 seconds
  waveAmplitude: 24,     // pixels in the 1080 export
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
let phase = 0;            // where the wave is right now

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
  drawWaveRibbon();
}

function setFont(size) {
  drawingContext.font = `700 ${size}px "${state.fontFamily}", sans-serif`;
}

// Put words onto lines, shrinking the type until everything fits
function layoutText(words) {
  let size = START_SIZE;
  while (true) {
    setFont(size);
    const lines = [];
    let line = [];
    for (const word of words) {
      const attempt = [...line, word].join(" ");
      if (line.length && drawingContext.measureText(attempt).width > MAX_WIDTH) {
        lines.push(line);
        line = [word];
      } else {
        line.push(word);
      }
    }
    if (line.length) lines.push(line);

    const fitsWidth = words.every(w => drawingContext.measureText(w).width <= MAX_WIDTH);
    const fitsHeight = lines.length * size * 1.15 <= MAX_WIDTH;
    if ((fitsWidth && fitsHeight) || size <= 70) return { lines, size };
    size -= 5;
  }
}

function drawWaveRibbon() {
  const words = state.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const { lines, size } = layoutText(words);
  setFont(size);
  drawingContext.textBaseline = "middle";
  drawingContext.textAlign = "left";

  const lineHeight = size * 1.15;
  let y = SIZE / 2 - ((lines.length - 1) * lineHeight) / 2;
  let wordIndex = 0;

  for (const line of lines) {
    let x = (SIZE - drawingContext.measureText(line.join(" ")).width) / 2;
    for (const word of line) {
      // The last word uses the accent colour
      drawingContext.fillStyle = wordIndex === words.length - 1 ? state.accentColor : state.textColor;
      for (const letter of word) {
        // The wave follows position across the canvas, so lines never collide
        const lift = Math.sin(phase - x * 0.008) * state.waveAmplitude;
        drawingContext.fillText(letter, x, y + lift);
        x += drawingContext.measureText(letter).width;
      }
      x += drawingContext.measureText(" ").width;
      wordIndex++;
    }
    y += lineHeight;
  }
}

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
// motionMode is stored now; every brand draws Wave Ribbon until the other styles exist.
function selectBrand(key) {
  const { bgColor, textColor, accentColor, fontFamily, motionMode } = BRAND_PRESETS[key];
  Object.assign(state, { brand: key, bgColor, textColor, accentColor, fontFamily, motionMode });
  for (const button of byId("brandPicker").children) {
    button.setAttribute("aria-pressed", button.dataset.brand === key);
  }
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
