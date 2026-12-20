# 📦 CanvasBox

**CanvasBox** is a lightweight, browser-based 2D game engine and scene editor built with HTML5 Canvas and vanilla JavaScript. Create scenes, attach per-object scripts, and export playable standalone HTML games in a single click—no installations or build tools required.

---

## ✨ Features

* **Visual Scene Editor:** Spawn, select, move, resize, and customize 2D objects (shapes and text) directly on an interactive HTML5 Canvas.
* **Inspector Panel:** Real-time editing for object properties, names/IDs, colors, and canvas background settings.
* **Per-Object Scripting:** Attach custom JavaScript behaviors directly to individual scene objects.
* **Save & Load Projects:** Built-in scene serialization using `localStorage` so your work stays saved in the browser.
* **One-Click HTML Export:** Package your entire scene, assets, and game logic into a single standalone `.html` file ready to share or host anywhere.
* **Mobile & Desktop Ready:** Supports both mouse/keyboard and touch/tap inputs out of the box.

---

## 🚀 Getting Started

CanvasBox runs completely client-side with zero dependencies:

1. **Open the Editor:** Double-click `index.html` to launch CanvasBox in any modern desktop or mobile browser.
2. **Start Building:**
   * Use the toolbar to spawn objects onto the canvas.
   * Click any object to edit its properties or write custom logic in the **Inspector**.
   * Click **Export** to download your playable standalone HTML game.

---

## 🎮 Scripting Example

Each object in CanvasBox can run its own update logic every frame. For example, to move an object horizontally across the screen:

```javascript
// Runs every frame for the selected object
this.x += 2;

if (this.x > canvas.width) {
  this.x = -this.width;
}
```

---

## 🗺️ Roadmap

* [x] Core 2D Canvas renderer & scene object list
* [x] Real-time Inspector & `localStorage` save/load
* [x] Standalone single-file HTML export
* [x] Touch and tap input support for exported games
* [ ] Sprite & custom image importing
* [ ] Built-in audio & sound effect triggers
* [ ] Basic AABB collision detection helpers

---

## 🤝 Contributing

CanvasBox is currently in active development. Bug reports, feature ideas, and pull requests are welcome! Feel free to open an issue to share feedback.

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
