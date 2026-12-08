// Vertical ("במאונך") layout: an input board the child fills digit by digit,
// and a read-only worked solution. Numbers are always laid out left-to-right
// in a CSS grid with one column per place value, even inside the RTL page.

import { longMultiplication, longDivision, longAddition, longSubtraction } from "./curriculum.js";

const digitsOf = (n) => String(n).split("");

/** Render a grid model (rows of cell specs) into a div. */
function renderGrid(cols, rows, extraClass = "") {
  const el = document.createElement("div");
  el.className = `vgrid ${extraClass}`;
  el.style.setProperty("--cols", cols);
  rows.forEach((row, r) => {
    for (let c = 0; c < cols; c++) {
      const spec = row[c];
      const cell = spec?.input ? spec.input.el : document.createElement("div");
      if (!spec?.input) {
        cell.className = "vc " + (spec?.cls || "");
        cell.textContent = spec?.text ?? "";
      } else if (spec.cls) cell.classList.add(...spec.cls.split(" ").filter(Boolean));
      cell.style.gridRow = r + 1;
      cell.style.gridColumn = c + 1;
      el.appendChild(cell);
    }
  });
  return el;
}

const blankRows = (n, cols) => Array.from({ length: n }, () => Array(cols).fill(null));

// ---------------------------------------------------------------- input board

export class VerticalBoard {
  /**
   * q: vertical question. opts.steps: show partial-product rows for a multi-digit multiplier.
   * onSelect: called after the cursor moves (so the page can scroll it into view).
   */
  constructor(q, { steps = false, onSelect = () => {} } = {}) {
    this.q = q;
    this.onSelect = onSelect;
    this.sequence = []; // main typing order
    this.cells = [];
    this.current = null;
    this.returnTo = null; // after writing a carry, go back to where we were
    this.rightToLeft = q.op !== "÷"; // + − × are written from the units; ÷ from the left
    this.el = q.op === "÷" ? this.buildDiv() : q.op === "×" ? this.buildMul(steps) : this.buildAddSub();
    this.select(this.sequence[0]);
  }

  makeCell(group, extra = {}) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `vc in ${group === "carry" ? "carry" : ""}`;
    el.setAttribute("aria-label", "משבצת ספרה");
    const cell = { el, value: "", group, ...extra };
    el.addEventListener("click", () => this.select(cell, true));
    this.cells.push(cell);
    return cell;
  }

  buildMul(steps) {
    const { a, b } = this.q;
    const la = String(a).length, lb = String(b).length;
    const W = la + lb + 1;
    const col = (place) => W - 1 - place;
    const rows = [];

    // carries (scratch, not checked)
    const carryRow = Array(W).fill(null);
    for (let p = 1; p <= la; p++) carryRow[col(p)] = { input: this.makeCell("carry", { place: p }) };
    rows.push(carryRow);

    const aRow = Array(W).fill(null);
    digitsOf(a).reverse().forEach((d, p) => (aRow[col(p)] = { text: d, cls: "given" }));
    rows.push(aRow);

    const bRow = Array(W).fill(null).map(() => ({ cls: "ul" }));
    digitsOf(b).reverse().forEach((d, p) => (bRow[col(p)] = { text: d, cls: "given ul" }));
    bRow[col(Math.max(la, lb))] = { text: "×", cls: "op ul" };
    rows.push(bRow);

    this.partialRows = [];
    if (steps && lb > 1) {
      for (let j = 0; j < lb; j++) {
        const row = Array(W).fill(null);
        const cells = [];
        for (let p = 0; p < j; p++) row[col(p)] = { text: "0", cls: "placeholder" };
        for (let p = j; p <= j + la; p++) {
          const cell = this.makeCell("partial", { place: p, row: j });
          cells.push(cell);
          row[col(p)] = { input: cell };
        }
        if (j === lb - 1) {
          for (let c = 0; c < W; c++) row[c] = row[c] ? { ...row[c], cls: `${row[c].cls || ""} ul` } : { cls: "ul" };
          row[col(j + la + 1)] = { text: "+", cls: "op ul" };
        }
        this.partialRows.push(cells);
        this.sequence.push(...cells);
        rows.push(row);
      }
    }

    const ansRow = Array(W).fill(null);
    this.answerCells = [];
    for (let p = 0; p < la + lb; p++) {
      const cell = this.makeCell("answer", { place: p });
      this.answerCells.push(cell);
      ansRow[col(p)] = { input: cell };
    }
    this.sequence.push(...this.answerCells);
    rows.push(ansRow);
    return renderGrid(W, rows, "mul");
  }

  buildAddSub() {
    const { a, b, op } = this.q;
    const la = String(a).length, lb = String(b).length;
    const ansLen = op === "+" ? Math.max(la, lb) + 1 : la;
    const W = Math.max(ansLen, la, lb) + 1;
    const col = (place) => W - 1 - place;
    const rows = [];
    // scratch row: carries (+) or borrowed digits (−)
    const scratch = Array(W).fill(null);
    for (let p = op === "+" ? 1 : 0; p < (op === "+" ? ansLen : la); p++) scratch[col(p)] = { input: this.makeCell("carry", { place: p }) };
    rows.push(scratch);
    const aRow = Array(W).fill(null);
    digitsOf(a).reverse().forEach((d, p) => (aRow[col(p)] = { text: d, cls: "given" }));
    rows.push(aRow);
    const bRow = Array(W).fill(null).map(() => ({ cls: "ul" }));
    digitsOf(b).reverse().forEach((d, p) => (bRow[col(p)] = { text: d, cls: "given ul" }));
    bRow[col(Math.max(la, lb))] = { text: op, cls: "op ul" };
    rows.push(bRow);
    const ansRow = Array(W).fill(null);
    this.answerCells = [];
    this.partialRows = [];
    for (let p = 0; p < ansLen; p++) {
      const cell = this.makeCell("answer", { place: p });
      this.answerCells.push(cell);
      ansRow[col(p)] = { input: cell };
    }
    this.sequence.push(...this.answerCells);
    rows.push(ansRow);
    return renderGrid(W, rows, "mul");
  }

  buildDiv() {
    const { a, b, hasRemainder } = this.q;
    const lD = String(b).length, lN = String(a).length;
    const W = lD + lN;
    const rows = blankRows(2, W);
    this.quotientCells = [];
    for (let i = 0; i < lN; i++) {
      const cell = this.makeCell("quotient", { index: i });
      this.quotientCells.push(cell);
      rows[0][lD + i] = { input: cell };
    }
    digitsOf(b).forEach((d, i) => (rows[1][i] = { text: d, cls: "given divisor" }));
    digitsOf(a).forEach((d, i) => (rows[1][lD + i] = { text: d, cls: `given top ${i === 0 ? "wall" : ""}` }));
    this.sequence.push(...this.quotientCells);

    const wrap = document.createElement("div");
    wrap.className = "div-wrap";
    wrap.appendChild(renderGrid(W, rows, "div"));
    this.remainderCells = [];
    if (hasRemainder) {
      const rem = document.createElement("div");
      rem.className = "remainder-row";
      rem.innerHTML = `<span>שארית:</span>`;
      const box = document.createElement("div");
      box.className = "vgrid rem";
      box.style.setProperty("--cols", lD);
      for (let i = 0; i < lD; i++) {
        const cell = this.makeCell("remainder", { index: i });
        this.remainderCells.push(cell);
        box.appendChild(cell.el);
      }
      rem.appendChild(box);
      wrap.appendChild(rem);
      this.sequence.push(...this.remainderCells);
    }
    return wrap;
  }

  select(cell, byTap = false) {
    if (!cell) return;
    if (cell.group === "carry" && byTap && this.current && this.current.group !== "carry") this.returnTo = this.current;
    if (cell.group !== "carry") this.returnTo = null;
    this.current?.el.classList.remove("cursor");
    this.current = cell;
    cell.el.classList.add("cursor");
    this.onSelect(cell.el);
  }

  type(digit) {
    const cell = this.current;
    if (!cell) return;
    cell.value = digit;
    cell.el.textContent = digit;
    cell.el.classList.remove("wrong", "right");
    if (cell.group === "carry") {
      if (this.returnTo) this.select(this.returnTo);
      return;
    }
    const i = this.sequence.indexOf(cell);
    if (i < this.sequence.length - 1) this.select(this.sequence[i + 1]);
  }

  back() {
    const cell = this.current;
    if (!cell) return;
    if (cell.value || cell.group === "carry") {
      cell.value = "";
      cell.el.textContent = "";
      cell.el.classList.remove("wrong", "right");
      return;
    }
    const i = this.sequence.indexOf(cell);
    if (i > 0) {
      this.select(this.sequence[i - 1]);
      this.back();
    }
  }

  /** Move the cursor with the arrow keys (visual left/right). */
  move(dir) {
    const i = this.sequence.indexOf(this.current);
    if (i < 0) return;
    // multiplication types right-to-left, division left-to-right
    const step = this.rightToLeft ? -dir : dir;
    const next = this.sequence[i + step];
    if (next) this.select(next);
  }

  /** Reads digits high place → low place. Returns {value, status: "ok"|"empty"|"gap"}. */
  static readNumber(cellsHighToLow) {
    const vals = cellsHighToLow.map((c) => c.value);
    const first = vals.findIndex((v) => v !== "");
    if (first < 0) return { status: "empty", value: null };
    const tail = vals.slice(first);
    const lastFilled = tail.length - 1 - [...tail].reverse().findIndex((v) => v !== "");
    if (tail.slice(0, lastFilled + 1).includes("")) return { status: "gap", value: null };
    if (lastFilled < tail.length - 1) return { status: "short", value: null };
    return { status: "ok", value: Number(tail.join("")) };
  }

  /** The remainder box: digits joined wherever they were typed, blank = 0. */
  static readRemainder(cells) {
    return Number(cells.map((c) => c.value).join("") || 0);
  }

  read() {
    if (this.rightToLeft) {
      const r = VerticalBoard.readNumber([...this.answerCells].reverse());
      return { ...r, remainder: 0 };
    }
    const r = VerticalBoard.readNumber(this.quotientCells);
    let remainder = 0;
    if (this.remainderCells.length && r.status === "ok") {
      remainder = VerticalBoard.readRemainder(this.remainderCells);
    }
    return { ...r, remainder };
  }

  isCorrect() {
    const r = this.read();
    return r.status === "ok" && r.value === this.q.answer && r.remainder === this.q.remainder;
  }

  /** Paint each answer cell right/wrong; partial rows are only marked where filled. */
  mark() {
    const markCells = (cells, expected) => {
      // cells and expected are aligned high → low; expected "" means "should be blank (or a leading 0)"
      let leading = true;
      cells.forEach((c, i) => {
        const e = expected[i];
        if (e !== "") leading = false;
        const ok = c.value === e || (e === "" && leading && (c.value === "" || c.value === "0"));
        c.el.classList.toggle("wrong", !ok);
        c.el.classList.toggle("right", ok && c.value !== "");
      });
    };
    const padTo = (n, len) => {
      const s = String(n);
      return [...Array(Math.max(0, len - s.length)).fill(""), ...s.split("")];
    };
    if (this.rightToLeft) {
      const high = [...this.answerCells].reverse();
      markCells(high, padTo(this.q.answer, high.length));
      this.partialRows.forEach((cells, j) => {
        if (!cells.some((c) => c.value)) return;
        const high = [...cells].reverse();
        markCells(high, padTo(this.q.a * Number(digitsOf(this.q.b).reverse()[j]), high.length));
      });
    } else {
      markCells(this.quotientCells, padTo(this.q.answer, this.quotientCells.length));
      if (this.remainderCells.length) {
        const ok = VerticalBoard.readRemainder(this.remainderCells) === this.q.remainder;
        this.remainderCells.forEach((c) => {
          c.el.classList.toggle("wrong", !ok);
          c.el.classList.toggle("right", ok && c.value !== "");
        });
      }
    }
  }

  setDisabled(on) {
    this.cells.forEach((c) => (c.el.disabled = on));
    if (on) this.current?.el.classList.remove("cursor");
  }
}

// ---------------------------------------------------------------- worked solutions

export function renderSolution(q) {
  return q.op === "×" ? mulSolution(q) : q.op === "÷" ? divSolution(q) : addSubSolution(q);
}

const PLACE_NAMES = ["אחדות", "עשרות", "מאות", "אלפים", "עשרות אלפים", "מאות אלפים"];

function addSubSolution(q) {
  const { a, b, op } = q;
  const la = String(a).length, lb = String(b).length;
  const result = op === "+" ? a + b : a - b;
  const W = Math.max(String(result).length, la, lb) + 1;
  const col = (p) => W - 1 - p;
  const rows = [];
  const notes = document.createElement("ol");
  notes.className = "sol-notes";
  const li = (html) => { const el = document.createElement("li"); el.innerHTML = html; notes.appendChild(el); };
  const aRow = Array(W).fill(null);
  if (op === "+") {
    const { carries, notes: steps } = longAddition(a, b);
    if (carries.some(Boolean)) {
      const r = Array(W).fill(null);
      carries.forEach((c, p) => c && (r[col(p)] = { text: String(c), cls: "carry-mark" }));
      rows.push(r);
    }
    digitsOf(a).reverse().forEach((d, p) => (aRow[col(p)] = { text: d }));
    steps.forEach((s) => {
      if (s.place >= Math.max(la, lb)) return li(`${PLACE_NAMES[s.place]}: מורידים את ה-<bdi>${s.carryIn}</bdi> שהעברנו`);
      const sum = `${s.x} + ${s.y}${s.carryIn ? ` + ${s.carryIn}` : ""} = ${s.sum}`;
      li(`${PLACE_NAMES[s.place]}: <bdi>${sum}</bdi>${s.sum > 9 ? `. כותבים <bdi>${s.sum % 10}</bdi> ומעבירים <bdi>1</bdi>` : ""}`);
    });
  } else {
    const { top, orig, changed, notes: steps } = longSubtraction(a, b);
    if (changed.some(Boolean)) {
      const r = Array(W).fill(null);
      changed.forEach((c, p) => c && (r[col(p)] = { text: String(top[p]), cls: "carry-mark" }));
      rows.push(r);
    }
    orig.forEach((d, p) => (aRow[col(p)] = { text: String(d), cls: changed[p] ? "crossed" : "" }));
    steps.forEach((s) => {
      if (s.place >= la) return;
      const txt = s.borrowed
        ? `<bdi>${s.orig} − ${s.y}</bdi> אי אפשר, פורטים מהמקום השמאלי: <bdi>${s.x} − ${s.y} = ${s.diff}</bdi>`
        : `<bdi>${s.x} − ${s.y} = ${s.diff}</bdi>`;
      li(`${PLACE_NAMES[s.place]}: ${txt}`);
    });
    li(`בדיקה: <bdi>${result} + ${b} = ${a}</bdi> ✔️`);
  }
  rows.push(aRow);
  const bRow = Array(W).fill(null).map(() => ({ cls: "ul" }));
  digitsOf(b).reverse().forEach((d, p) => (bRow[col(p)] = { text: d, cls: "ul" }));
  bRow[col(Math.max(la, lb))] = { text: op, cls: "op ul" };
  rows.push(bRow);
  const res = Array(W).fill(null);
  digitsOf(result).reverse().forEach((d, p) => (res[col(p)] = { text: d, cls: "result" }));
  rows.push(res);
  const wrap = document.createElement("div");
  wrap.className = "solution";
  wrap.appendChild(renderGrid(W, rows, "small"));
  wrap.appendChild(notes);
  return wrap;
}

function mulSolution(q) {
  const { a, b } = q;
  const { rows: parts, result } = longMultiplication(a, b);
  const la = String(a).length, lb = String(b).length;
  const W = Math.max(String(result).length, la, lb) + 1;
  const col = (p) => W - 1 - p;
  const rows = [];

  if (lb === 1 && parts[0].carries.some(Boolean)) {
    const r = Array(W).fill(null);
    parts[0].carries.forEach((c, p) => c && (r[col(p)] = { text: String(c), cls: "carry-mark" }));
    rows.push(r);
  }
  const aRow = Array(W).fill(null);
  digitsOf(a).reverse().forEach((d, p) => (aRow[col(p)] = { text: d }));
  rows.push(aRow);
  const bRow = Array(W).fill(null).map(() => ({ cls: "ul" }));
  digitsOf(b).reverse().forEach((d, p) => (bRow[col(p)] = { text: d, cls: "ul" }));
  bRow[col(Math.max(la, lb))] = { text: "×", cls: "op ul" };
  rows.push(bRow);

  if (lb > 1) {
    parts.forEach((part, j) => {
      const r = Array(W).fill(null);
      for (let p = 0; p < j; p++) r[col(p)] = { text: "0", cls: "placeholder" };
      digitsOf(part.value).reverse().forEach((d, k) => (r[col(k + j)] = { text: d, cls: "partial" }));
      if (j === lb - 1) {
        const start = String(part.value).length + j;
        if (start < W) r[col(start)] = { text: "+", cls: "op" };
        for (let c = 0; c < W; c++) r[c] = { ...(r[c] || {}), cls: `${r[c]?.cls || ""} ul` };
      }
      rows.push(r);
    });
  }
  const res = Array(W).fill(null);
  digitsOf(result).reverse().forEach((d, p) => (res[col(p)] = { text: d, cls: "result" }));
  rows.push(res);

  const wrap = document.createElement("div");
  wrap.className = "solution";
  wrap.appendChild(renderGrid(W, rows, "small"));
  const notes = document.createElement("ol");
  notes.className = "sol-notes";
  if (lb > 1) {
    parts.forEach((p, j) => {
      const li = document.createElement("li");
      const mult = p.digit * 10 ** j;
      li.innerHTML = `<bdi>${a} × ${mult} = ${a * mult}</bdi>`;
      notes.appendChild(li);
    });
    const li = document.createElement("li");
    li.innerHTML = `מחברים: <bdi>${parts.map((p) => p.value * 10 ** p.shift).join(" + ")} = ${result}</bdi>`;
    notes.appendChild(li);
  } else {
    digitsOf(a).reverse().forEach((d, p) => {
      const li = document.createElement("li");
      const carry = parts[0].carries[p] || 0;
      const prod = Number(d) * b + carry;
      const placeName = ["אחדות", "עשרות", "מאות", "אלפים"][p];
      li.innerHTML = `${placeName}: <bdi>${d} × ${b}${carry ? ` + ${carry}` : ""} = ${prod}</bdi>`;
      notes.appendChild(li);
    });
  }
  wrap.appendChild(notes);
  return wrap;
}

function divSolution(q) {
  const { a, b } = q;
  const { quotient, remainder, steps } = longDivision(a, b);
  const nd = digitsOf(a);
  const lD = String(b).length, lN = nd.length;
  const W = lD + lN;
  const rows = [];

  const qRow = Array(W).fill(null);
  digitsOf(quotient).reverse().forEach((d, k) => (qRow[W - 1 - k] = { text: d, cls: "result" }));
  rows.push(qRow);
  const nRow = Array(W).fill(null);
  digitsOf(b).forEach((d, i) => (nRow[i] = { text: d, cls: "divisor" }));
  nd.forEach((d, i) => (nRow[lD + i] = { text: d, cls: i === 0 ? "top wall" : "top" }));
  rows.push(nRow);

  const putRight = (row, value, endCol, cls, lastCls = "") => {
    const ds = digitsOf(value);
    ds.forEach((d, k) => (row[endCol - (ds.length - 1 - k)] = { text: d, cls: `${cls} ${k === ds.length - 1 ? lastCls : ""}` }));
    return endCol - ds.length + 1; // start column
  };

  steps.forEach((s, i) => {
    const endCol = lD + s.col;
    const pRow = Array(W).fill(null);
    const start = Math.min(putRight(pRow, s.product, endCol, "ul partial"), endCol - String(s.partial).length + 1);
    for (let c = start; c <= endCol; c++) pRow[c] = { ...(pRow[c] || {}), cls: `${pRow[c]?.cls || ""} ul` };
    if (start - 1 >= 0) pRow[start - 1] = { text: "−", cls: "op" };
    rows.push(pRow);
    const rRow = Array(W).fill(null);
    const last = i === steps.length - 1;
    if (last) putRight(rRow, s.rest, endCol, last ? "result" : "");
    else putRight(rRow, s.rest * 10 + Number(nd[s.col + 1]), endCol + 1, "", "down");
    rows.push(rRow);
  });

  const wrap = document.createElement("div");
  wrap.className = "solution";
  wrap.appendChild(renderGrid(W, rows, "small div"));
  const notes = document.createElement("ol");
  notes.className = "sol-notes";
  steps.forEach((s) => {
    const li = document.createElement("li");
    li.innerHTML = `כמה פעמים <bdi>${b}</bdi> נכנס ב-<bdi>${s.partial}</bdi>? <b>${s.q}</b> פעמים: <bdi>${s.q} × ${b} = ${s.product}</bdi>, נשאר <bdi>${s.rest}</bdi>`;
    notes.appendChild(li);
  });
  const li = document.createElement("li");
  li.innerHTML = `התשובה: <bdi><b>${quotient}</b></bdi>${remainder ? ` ושארית <bdi><b>${remainder}</b></bdi>` : ""}. בדיקה: <bdi>${quotient} × ${b}${remainder ? ` + ${remainder}` : ""} = ${a}</bdi>`;
  notes.appendChild(li);
  wrap.appendChild(notes);
  return wrap;
}
