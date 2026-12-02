// Photo understanding with Claude (product photos and receipts).
import Anthropic from "https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.9.0/+esm";

const MODEL = "claude-opus-5-5";

/** Shrink a photo to a JPEG (base64, no prefix) small enough to upload quickly. */
export async function imageToBase64(file, maxSide = 1600) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return url.slice(url.indexOf(",") + 1);
}

async function askJSON(apiKey, imageB64, prompt, schema, effort) {
  if (!apiKey) throw new Error("חסר מפתח Claude API — הגדירו אותו במסך ההגדרות");
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort, format: { type: "json_schema", schema } },
    messages: [{
      role: "user",
      content: [
        ...(imageB64 ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageB64 } }] : []),
        { type: "text", text: prompt },
      ],
    }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude סירב לעבד את הבקשה");
  if (res.stop_reason === "max_tokens") throw new Error("התשובה נקטעה, נסו שוב");
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return JSON.parse(text);
}

const PRODUCT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "name", "brand", "size", "barcode", "search_query", "items"],
  properties: {
    kind: { type: "string", enum: ["product", "list"], description: "product = צילום של מוצר; list = צילום/צילום מסך של רשימת קניות (כתב יד, פתק, אפליקציה)" },
    items: {
      type: "array",
      description: "רק כש-kind=list: הפריטים ברשימה",
      items: {
        type: "object", additionalProperties: false, required: ["name", "qty"],
        properties: { name: { type: "string" }, qty: { type: "integer" } },
      },
    },
    name: { type: "string", description: "שם קצר לרשימת קניות בעברית, למשל 'חלב תנובה 3% 1 ליטר'" },
    brand: { type: "string" },
    size: { type: "string" },
    barcode: { type: "string", description: "ספרות הברקוד אם נראות בבירור בתמונה, אחרת מחרוזת ריקה" },
    search_query: { type: "string", description: "2-3 מילים לחיפוש המוצר בקובצי המחירים של הרשתות, למשל 'חלב 3% תנובה'" },
  },
};

export function identifyProduct(apiKey, imageB64) {
  return askJSON(apiKey, imageB64,
    "התמונה היא אחד משניים:\n" +
    "1. מוצר שאנחנו רוצים להוסיף לרשימת הקניות של הבית בישראל (kind=product): זהה את המוצר " +
    "(שם, יצרן, גודל אריזה, וברקוד אם רואים אותו). אם בתמונה יש מוצר ריק או חלק מאריזה, זהה את המוצר עצמו. items ריק.\n" +
    "2. רשימת קניות — פתק, כתב יד או צילום מסך של אפליקציה (kind=list): העתק כל פריט ל-items. " +
    "דלג על כותרות (למשל 'סופר', 'ירקות ופירות', שם של חנות). אם פריט נמצא תחת כותרת של חנות שאינה סופרמרקט " +
    "(למשל חנות כלי בית או קצביה), הוסף את שם החנות בסוגריים אחרי שם הפריט. שמור הערות קצרות של הכותב בסוגריים " +
    "(למשל 'לוטוס (אם יש מבצע)'), והורד סימני שאלה. כמות 1 אם לא כתוב. בשדות של מוצר בודד השאר מחרוזות ריקות.",
    PRODUCT_SCHEMA, "low");
}

const RECEIPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["store", "matches", "unmatched_lines"],
  properties: {
    store: { type: "string" },
    matches: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["item_id", "receipt_line", "confidence"],
        properties: {
          item_id: { type: "string" },
          receipt_line: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
    unmatched_lines: { type: "array", items: { type: "string" } },
  },
};

/** items: [{id, name}] — the open shopping list. */
export function matchReceipt(apiKey, imageB64, items) {
  const list = items.map((i) => `${i.id}\t${i.name}`).join("\n");
  return askJSON(apiKey, imageB64,
    "זו קבלה מסופר בישראל. קרא את שורות המוצרים בקבלה והתאם אותן לפריטים ברשימת הקניות שלנו. " +
    "שמות בקבלה מקוצרים לעיתים (למשל 'חלב תנ 3%' = 'חלב'). התאם כל פריט ברשימה לכל היותר פעם אחת, " +
    "והחזר רק התאמות לפריטים שבאמת מופיעים ברשימה, עם item_id בדיוק כפי שמופיע. " +
    "confidence=high כשברור שזה אותו מוצר, medium כשסביר, low כשזה ניחוש.\n\n" +
    "רשימת הקניות (item_id<TAB>שם):\n" + list,
    RECEIPT_SCHEMA, "medium");
}

const SPOKEN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty"],
        properties: {
          name: { type: "string", description: "שם המוצר בעברית, קצר, בלי הכמות" },
          qty: { type: "integer", description: "כמות; 1 אם לא נאמרה" },
        },
      },
    },
  },
};

/** Split a dictated (speech-to-text) shopping list into items. */
export async function parseSpokenList(apiKey, transcript) {
  const r = await askJSON(apiKey, null,
    "זה תמלול של הקלטה קולית שבה מישהו מכתיב פריטים לרשימת קניות של בית בישראל. " +
    "התמלול הוא בלי סימני פיסוק, ולכן פרק אותו לפריטים נפרדים. שמור על צירופים שהם מוצר אחד " +
    "(למשל 'חלב סויה', 'נייר טואלט', 'שמנת מתוקה'). תקן שגיאות תמלול ברורות. " +
    "אם נאמרה כמות ('שני חלב', 'שלוש חבילות ביצים') שים אותה ב-qty. התעלם ממילות קישור ומילים כמו 'וגם', 'אה', 'וכו'.\n\n" +
    "התמלול:\n" + transcript,
    SPOKEN_SCHEMA, "low");
  return r.items;
}
