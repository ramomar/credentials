// Builds the PDF straight from the rendered preview pages, so the result is the
// same in every browser (no print dialog, paper size or margin settings involved).
// Every word, icon and link is copied at the exact position the browser laid it out.
(() => {
  "use strict";

  const PT = 4 / 3; // CSS px per pt
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  // Must match `size-adjust` in styles.css: the design draws glyphs larger than nominal.
  const SIZE_ADJUST = { regular: 1.069, semibold: 1.059 };

  const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

  function parseColor(css) {
    const m = css.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return a === 0 ? null : PDFLib.rgb(r / 255, g / 255, b / 255);
  }

  async function exportResumePdf(pageEls, meta) {
    const { PDFDocument, PDFString, LineCapStyle, pushGraphicsState, popGraphicsState, setCharacterSpacing } = PDFLib;
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const fonts = {
      regular: await doc.embedFont(b64ToBytes(window.PDF_FONTS.regular), { subset: true }),
      semibold: await doc.embedFont(b64ToBytes(window.PDF_FONTS.semibold), { subset: true }),
    };
    doc.setTitle(meta.title || "");
    doc.setAuthor(meta.author || "");
    doc.setCreator("Resume Builder");
    doc.setProducer("Resume Builder");

    const ctx = document.createElement("canvas").getContext("2d");

    for (const pageEl of pageEls) {
      const page = doc.addPage([PAGE_W, PAGE_H]);
      const box = pageEl.getBoundingClientRect();
      const k = box.width / (PAGE_W * PT); // preview zoom factor
      const X = (px) => (px - box.left) / k / PT;
      const Y = (px) => PAGE_H - (px - box.top) / k / PT;

      // Text, word by word (keeps the browser's exact spacing and line breaks)
      const walker = document.createTreeWalker(pageEl, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.nodeValue.replace(/​/g, "");
        if (!text.trim()) continue;
        const style = getComputedStyle(node.parentElement);
        const color = parseColor(style.color);
        if (!color || style.visibility === "hidden") continue;
        const weight = Number(style.fontWeight) >= 600 ? "semibold" : "regular";
        const sizePx = parseFloat(style.fontSize);
        ctx.font = `${style.fontWeight} ${sizePx}px ${style.fontFamily}`;
        const size = (sizePx / PT) * SIZE_ADJUST[weight];

        // Word positions come from the element box (sub-pixel exact) plus measured text
        // offsets; range rects alone are pixel-snapped in Safari, which skews word gaps.
        const el = node.parentElement;
        const box0 = el.getBoundingClientRect();
        const wordSpacing = (parseFloat(style.wordSpacing) || 0) * k;
        const lineH = (parseFloat(style.lineHeight) || sizePx * 1.25) * k;
        const fm = ctx.measureText("Hg");
        const asc = fm.fontBoundingBoxAscent * k;
        const contentH = (fm.fontBoundingBoxAscent + fm.fontBoundingBoxDescent) * k;
        const isInline = style.display === "inline";
        const left0 = box0.left + (parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth)) * k;
        const top0 = box0.top + (isInline ? 0 : (parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth)) * k);
        const exact = el.firstChild === node; // text starts at the element's content edge
        const measure = (str) => ctx.measureText(str).width * k + wordSpacing * (str.match(/ /g) || []).length;

        let lineTop = null, lineIdx = 0, lineStart = 0;
        for (const m of node.nodeValue.matchAll(/[^\s\u200b]+/g)) {
          const range = document.createRange();
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          const r = range.getClientRects()[0];
          if (!r) continue;
          if (lineTop === null || Math.abs(r.top - lineTop) > lineH / 2) {
            if (lineTop !== null) lineIdx += Math.max(1, Math.round((r.top - lineTop) / lineH));
            lineTop = r.top;
            lineStart = m.index;
          }
          let x, baseline;
          if (exact) {
            x = left0 + measure(node.nodeValue.slice(lineStart, m.index).replace(/^\s+/, ""));
            baseline = isInline ? box0.top + asc : top0 + lineIdx * lineH + (lineH - contentH) / 2 + asc;
          } else {
            x = r.left;
            baseline = r.top + asc;
          }
          // Keep a real space after the word so copied text / resume parsers see word breaks.
          const spaced = /\s/.test(node.nodeValue[m.index + m[0].length] || "") ? m[0] + " " : m[0];
          // The browser kerns; pdf-lib doesn't. Spread the width difference over the
          // letters so each word is exactly as wide as on screen (keeps gaps even).
          const target = ctx.measureText(m[0]).width / PT;
          const tc = (target - fonts[weight].widthOfTextAtSize(m[0], size)) / [...m[0]].length;
          page.pushOperators(pushGraphicsState(), setCharacterSpacing(tc));
          page.drawText(spaced, { x: X(x), y: Y(baseline), size, font: fonts[weight], color });
          page.pushOperators(popGraphicsState());
        }
      }

      // Icons (inline SVGs made of <path>s)
      for (const svg of pageEl.querySelectorAll("svg")) {
        const r = svg.getBoundingClientRect();
        const vb = svg.viewBox.baseVal;
        const scale = r.width / k / PT / vb.width;
        for (const path of svg.querySelectorAll("path")) {
          const st = getComputedStyle(path);
          const fill = st.fill === "none" ? null : parseColor(st.fill);
          const stroke = st.stroke === "none" ? null : parseColor(st.stroke);
          page.drawSvgPath(path.getAttribute("d"), {
            x: X(r.left), y: Y(r.top), scale,
            color: fill || undefined,
            borderColor: stroke || undefined,
            borderWidth: stroke ? parseFloat(st.strokeWidth) * scale : 0,
            borderLineCap: LineCapStyle.Round,
          });
        }
      }

      // Clickable links
      for (const a of pageEl.querySelectorAll("a[href]")) {
        for (const r of a.getClientRects()) {
          const annot = doc.context.obj({
            Type: "Annot", Subtype: "Link", Border: [0, 0, 0],
            Rect: [X(r.left), Y(r.bottom), X(r.right), Y(r.top)],
            A: { Type: "Action", S: "URI", URI: PDFString.of(a.href) },
          });
          page.node.addAnnot(doc.context.register(annot));
        }
      }
    }

    const bytes = await doc.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = (meta.fileName || "resume") + ".pdf";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return bytes;
  }

  window.exportResumePdf = exportResumePdf;
})();
