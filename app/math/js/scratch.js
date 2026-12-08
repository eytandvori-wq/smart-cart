// Scratch layer ("טיוטה"): draw with a finger right on top of the exercise.

export class Scratchpad {
  constructor(host) {
    this.host = host; // positioned element that holds the exercise
    this.canvas = document.createElement("canvas");
    this.canvas.className = "scratch";
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.active = false;
    this.drawing = false;
    const pos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.active) return;
      this.drawing = true;
      this.canvas.setPointerCapture(e.pointerId);
      this.ctx.beginPath();
      this.ctx.moveTo(...pos(e));
      e.preventDefault();
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.drawing) return;
      this.ctx.lineTo(...pos(e));
      this.ctx.stroke();
    });
    const end = () => (this.drawing = false);
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
    this.resize();
  }

  resize() {
    const w = this.host.scrollWidth, h = this.host.scrollHeight;
    const dpr = window.devicePixelRatio || 1;
    let saved = null;
    if (this.canvas.width) saved = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    if (saved) this.ctx.putImageData(saved, 0, 0);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.lineWidth = 3;
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";
    this.ctx.strokeStyle = "#e11d48";
  }

  setActive(on) {
    this.active = on;
    this.canvas.classList.toggle("active", on);
    if (on) this.resize();
  }

  clear() {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();
  }
}
