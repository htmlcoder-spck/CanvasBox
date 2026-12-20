const urlParams = new URLSearchParams(location.search);
const activeSceneName = urlParams.get("scene") || "myScene";
const storageKey = "scene_" + activeSceneName;

let canvasBackground = "#ffffff";
const sceneList = [];
const imageCache = {};

let selectedSquare = null;
let isDragging = false;
let dragMode = null;
let resizeCorner = null;
let dragOffsetX = 0;
let dragOffsetY = 0;

let showTextarea = false;
let isPlaying = false;
let loopId = null;
let savedScript = "";

const prop = document.getElementById("properties");
const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");

const HANDLE_SIZE = 10;
const TOUCH_RADIUS = 18;
const ROTATE_OFFSET = 25;

function findObject(targetName) {
  return sceneList.find((item) => item.name === targetName) || null;
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function toLocalPoint(point, item) {
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  const angle = -(item.rotation || 0);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos
  };
}

function redraw() {
  ctx.fillStyle = canvasBackground;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const item of sceneList) {
    const hw = item.width / 2;
    const hh = item.height / 2;
    const cx = item.x + hw;
    const cy = item.y + hh;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(item.rotation || 0);

    if (item.type === "text") {
      ctx.fillStyle = item.color;
      ctx.font = Math.round(item.height * 0.7) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.text, 0, 0);
    } else if (item.type === "image") {
      let img = imageCache[item.src];
      if (!img) {
        img = new Image();
        img.onload = () => redraw();
        img.src = item.src;
        imageCache[item.src] = img;
      }
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -hw, -hh, item.width, item.height);
      }
    } else {
      ctx.fillStyle = item.color;
      ctx.fillRect(-hw, -hh, item.width, item.height);
    }

    if (item === selectedSquare) {
      ctx.strokeStyle = "lightblue";
      ctx.lineWidth = 2;
      ctx.strokeRect(-hw, -hh, item.width, item.height);

      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, -hh - ROTATE_OFFSET);
      ctx.stroke();

      const corners = [
        [-hw, -hh],
        [hw, -hh],
        [-hw, hh],
        [hw, hh]
      ];
      ctx.fillStyle = "#ffffff";
      for (const [x, y] of corners) {
        ctx.fillRect(x - HANDLE_SIZE / 2, y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
        ctx.strokeRect(x - HANDLE_SIZE / 2, y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      }

      ctx.beginPath();
      ctx.arc(0, -hh - ROTATE_OFFSET, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}
function selection(event) {
  const point = getCanvasPoint(event);

  if (selectedSquare !== null) {
    const local = toLocalPoint(point, selectedSquare);
    const hw = selectedSquare.width / 2;
    const hh = selectedSquare.height / 2;

    const rotDist = Math.hypot(local.x, local.y - (-hh - ROTATE_OFFSET));
    if (rotDist <= TOUCH_RADIUS) {
      dragMode = "rotate";
      isDragging = true;
      canvas.setPointerCapture(event.pointerId);
      redraw();
      return;
    }

    const cornerList = [
      { name: "tl", x: -hw, y: -hh },
      { name: "tr", x: hw, y: -hh },
      { name: "bl", x: -hw, y: hh },
      { name: "br", x: hw, y: hh }
    ];
    for (const c of cornerList) {
      if (Math.hypot(local.x - c.x, local.y - c.y) <= TOUCH_RADIUS) {
        dragMode = "resize";
        resizeCorner = c.name;
        isDragging = true;
        canvas.setPointerCapture(event.pointerId);
        redraw();
        return;
      }
    }
  }

  selectedSquare = null;
  isDragging = false;
  dragMode = null;
  resizeCorner = null;

  for (let i = sceneList.length - 1; i >= 0; i--) {
    const item = sceneList[i];
    const local = toLocalPoint(point, item);
    const hw = item.width / 2;
    const hh = item.height / 2;
    if (local.x >= -hw && local.x <= hw && local.y >= -hh && local.y <= hh) {
      selectedSquare = item;
      dragMode = "move";
      isDragging = true;
      dragOffsetX = point.x - item.x;
      dragOffsetY = point.y - item.y;
      canvas.setPointerCapture(event.pointerId);
      break;
    }
  }

  redraw();
  refreshInspector();
}

function drag(event) {
  if (!isDragging || selectedSquare === null) return;
  const point = getCanvasPoint(event);

  if (dragMode === "move") {
    selectedSquare.x = point.x - dragOffsetX;
    selectedSquare.y = point.y - dragOffsetY;
  } else if (dragMode === "rotate") {
    const cx = selectedSquare.x + selectedSquare.width / 2;
    const cy = selectedSquare.y + selectedSquare.height / 2;
    selectedSquare.rotation = Math.atan2(point.y - cy, point.x - cx) + Math.PI / 2;
  } else if (dragMode === "resize") {
    const minSize = 15;
    const cx = selectedSquare.x + selectedSquare.width / 2;
    const cy = selectedSquare.y + selectedSquare.height / 2;
    const local = toLocalPoint(point, selectedSquare);
    const hw = selectedSquare.width / 2;
    const hh = selectedSquare.height / 2;

    let left = -hw;
    let right = hw;
    let top = -hh;
    let bottom = hh;

    if (resizeCorner === "tl") {
      left = Math.min(local.x, right - minSize);
      top = Math.min(local.y, bottom - minSize);
    } else if (resizeCorner === "tr") {
      right = Math.max(local.x, left + minSize);
      top = Math.min(local.y, bottom - minSize);
    } else if (resizeCorner === "bl") {
      left = Math.min(local.x, right - minSize);
      bottom = Math.max(local.y, top + minSize);
    } else if (resizeCorner === "br") {
      right = Math.max(local.x, left + minSize);
      bottom = Math.max(local.y, top + minSize);
    }

    const newWidth = right - left;
    const newHeight = bottom - top;
    const localCenterShiftX = (left + right) / 2;
    const localCenterShiftY = (top + bottom) / 2;

    const angle = selectedSquare.rotation || 0;
    const newCx = cx + localCenterShiftX * Math.cos(angle) - localCenterShiftY * Math.sin(angle);
    const newCy = cy + localCenterShiftX * Math.sin(angle) + localCenterShiftY * Math.cos(angle);

    selectedSquare.width = newWidth;
    selectedSquare.height = newHeight;
    selectedSquare.x = newCx - newWidth / 2;
    selectedSquare.y = newCy - newHeight / 2;
  }

  redraw();
}

function stopDrag() {
  isDragging = false;
  dragMode = null;
  resizeCorner = null;
  saveScene();
}
function square1(color) {
  const square = {
    type: "square",
    name: "Square " + (sceneList.length + 1),
    x: Math.random() * (canvas.width - 50),
    y: Math.random() * (canvas.height - 50),
    width: 50,
    height: 50,
    color: color,
    rotation: 0
  };
  sceneList.push(square);
  saveScene();
  redraw();
}

function addText() {
  const textItem = {
    type: "text",
    name: "Text " + (sceneList.length + 1),
    text: "Text",
    x: Math.random() * (canvas.width - 120),
    y: Math.random() * (canvas.height - 40),
    width: 120,
    height: 40,
    color: "#000000",
    rotation: 0
  };
  sceneList.push(textItem);
  saveScene();
  redraw();
}

function importAsset(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 120 / img.naturalWidth);
      const width = Math.max(20, Math.round(img.naturalWidth * scale));
      const height = Math.max(20, Math.round(img.naturalHeight * scale));
      imageCache[dataUrl] = img;

      sceneList.push({
        type: "image",
        name: file.name,
        src: dataUrl,
        x: 40,
        y: 40,
        width: width,
        height: height,
        rotation: 0
      });
      saveScene();
      redraw();
    };
    img.src = dataUrl;
  };
  reader.readAsDataURL(file);
  input.value = "";
}

function deleteSquare() {
  if (selectedSquare !== null) {
    const index = sceneList.indexOf(selectedSquare);
    if (index !== -1) {
      sceneList.splice(index, 1);
    }
    selectedSquare = null;
    saveScene();
    redraw();
    refreshInspector();
  }
}

function updateName() {
  if (selectedSquare === null) return;
  selectedSquare.name = document.getElementById("propName").value;
  saveScene();
}

function updateX() {
  if (selectedSquare === null) return;
  selectedSquare.x = Number(document.getElementById("propX").value);
  saveScene();
  redraw();
}

function updateY() {
  if (selectedSquare === null) return;
  selectedSquare.y = Number(document.getElementById("propY").value);
  saveScene();
  redraw();
}

function updateColor() {
  if (selectedSquare === null) return;
  selectedSquare.color = document.getElementById("propColor").value;
  saveScene();
  redraw();
}

function updateText() {
  if (selectedSquare === null) return;
  selectedSquare.text = document.getElementById("propText").value;
  ctx.font = Math.round(selectedSquare.height * 0.7) + "px sans-serif";
  selectedSquare.width = Math.max(120, ctx.measureText(selectedSquare.text).width + 20);
  saveScene();
  redraw();
}

function updateBg() {
  canvasBackground = document.getElementById("bgColor").value;
  saveScene();
  redraw();
}

function execUserScript(code) {
  const names = [];
  const values = [];

  for (const item of sceneList) {
    if (!item.name) continue;
    const cleanName = item.name.replace(/\s+/g, "");
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(cleanName) && !names.includes(cleanName)) {
      names.push(cleanName);
      values.push(item);
    }
  }

  new Function(...names, code)(...values);
}

function runCode() {
  const box = document.getElementById("scriptBox");
  if (box) {
    savedScript = box.value;
    saveScene();
  }
  execUserScript(savedScript);
  redraw();
}

function gameLoop() {
  if (!isPlaying) return;

  try {
    execUserScript(savedScript);
  } catch (err) {
    isPlaying = false;
    loopId = null;
    refreshInspector();
    alert(err.message);
    return;
  }

  redraw();
  loopId = requestAnimationFrame(gameLoop);
}

function togglePlay() {
  isPlaying = !isPlaying;

  if (isPlaying) {
    const box = document.getElementById("scriptBox");
    if (box) {
      savedScript = box.value;
      saveScene();
    }
    gameLoop();
  } else {
    cancelAnimationFrame(loopId);
    loopId = null;
  }

  refreshInspector();
}

function refreshInspector() {
  if (showTextarea !== false) {
    prop.innerHTML = `
      <div class="row">
        <button onclick="runCode()">Run</button>
        <button onclick="togglePlay()">${isPlaying ? "Stop" : "Play"}</button>
      </div>
      <textarea placeholder="Type code..." rows="8" cols="60" id="scriptBox" oninput="savedScript = this.value; saveScene();">${savedScript}</textarea>
    `;
    return;
  }

  if (selectedSquare === null) {
    prop.innerHTML = `
      <p>Set Global Background Color</p>
      <input id="bgColor" type="color" value="${canvasBackground}" oninput="updateBg()">
    `;
    return;
  }

  const nameVal = selectedSquare.name || "";
  const textField =
    selectedSquare.type === "text"
      ? `<input id="propText" type="text" value="${selectedSquare.text}" oninput="updateText()" placeholder="Text">`
      : "";
  const colorField =
    selectedSquare.type === "image"
      ? ""
      : `<input id="propColor" type="color" value="${selectedSquare.color.startsWith("#") ? selectedSquare.color : "#d3d3d3"}" oninput="updateColor()">`;

  prop.innerHTML = `
    <p>Set Object</p>
    <input id="propName" type="text" value="${nameVal}" oninput="updateName()" placeholder="Name / ID">
    ${textField}
    <input id="propX" type="number" value="${Math.round(selectedSquare.x)}" oninput="updateX()" placeholder="X: ">
    <input id="propY" type="number" value="${Math.round(selectedSquare.y)}" oninput="updateY()" placeholder="Y: ">
    ${colorField}
  `;
}

function saveScene() {
  const data = {
    canvasBackground: canvasBackground,
    sceneList: sceneList,
    savedScript: savedScript
  };
  localStorage.setItem(storageKey, JSON.stringify(data));
}

function loadScene() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      sceneList.length = 0;
      sceneList.push(...parsed);
    } else if (parsed && typeof parsed === "object") {
      if (parsed.canvasBackground) canvasBackground = parsed.canvasBackground;
      if (Array.isArray(parsed.sceneList)) {
        sceneList.length = 0;
        sceneList.push(...parsed.sceneList);
      }
      if (typeof parsed.savedScript === "string") savedScript = parsed.savedScript;
    }
  } catch (err) {
    return;
  }
}

function exportGame() {
  const box = document.getElementById("scriptBox");
  if (box) {
    savedScript = box.value;
    saveScene();
  }

  const payload = JSON.stringify({
    title: activeSceneName,
    canvasBackground: canvasBackground,
    sceneList: sceneList,
    savedScript: savedScript,
    width: canvas.width,
    height: canvas.height
  }).replace(/</g, "\\u003c");

  const closeScript = "<" + "/script>";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${activeSceneName}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      background: #14171f;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    canvas {
      max-width: 100vw;
      max-height: 100vh;
      height: auto;
      display: block;
      touch-action: none;
    }
  </style>
</head>
<body>
  <canvas id="c" width="${canvas.width}" height="${canvas.height}"></canvas>
  <script>
    const DATA = ${payload};
    const canvas = document.getElementById("c");
    const ctx = canvas.getContext("2d");
    const canvasBackground = DATA.canvasBackground;
    const sceneList = DATA.sceneList;
    const savedScript = DATA.savedScript;
    const imageCache = {};

    function findObject(targetName) {
      return sceneList.find((item) => item.name === targetName) || null;
    }

    function execUserScript(code) {
      const names = [];
      const values = [];
      for (const item of sceneList) {
        if (!item.name) continue;
        const cleanName = item.name.replace(/\\s+/g, "");
        if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(cleanName) && !names.includes(cleanName)) {
          names.push(cleanName);
          values.push(item);
        }
      }
      new Function(...names, code)(...values);
    }

    function redraw() {
      ctx.fillStyle = canvasBackground;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (const item of sceneList) {
        const hw = item.width / 2;
        const hh = item.height / 2;
        const cx = item.x + hw;
        const cy = item.y + hh;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(item.rotation || 0);

        if (item.type === "text") {
          ctx.fillStyle = item.color;
          ctx.font = Math.round(item.height * 0.7) + "px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item.text, 0, 0);
        } else if (item.type === "image") {
          let img = imageCache[item.src];
          if (!img) {
            img = new Image();
            img.onload = () => redraw();
            img.src = item.src;
            imageCache[item.src] = img;
          }
          if (img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, -hw, -hh, item.width, item.height);
          }
        } else {
          ctx.fillStyle = item.color;
          ctx.fillRect(-hw, -hh, item.width, item.height);
        }

        ctx.restore();
      }
    }

    function loop() {
      if (savedScript) {
        execUserScript(savedScript);
      }
      redraw();
      requestAnimationFrame(loop);
    }

    redraw();
    requestAnimationFrame(loop);
  ${closeScript}
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = activeSceneName + ".html";
  link.click();
  URL.revokeObjectURL(url);
}


loadScene();
redraw();
refreshInspector();
