# Resume Builder

Edit your resume in the browser and download it as a PDF. Single A4 column in
Source Sans Pro, with section icons and contact details as icon lines.

## Example

[`docs/example.pdf`](docs/example.pdf) is an example resume made with this app, for a
made-up person (the built-in sample content). Click a page to open the PDF.

<p>
  <a href="docs/example.pdf"><img src="docs/example-page1.png" width="49%" alt="Example resume, page 1"></a>
  <a href="docs/example.pdf"><img src="docs/example-page2.png" width="49%" alt="Example resume, page 2"></a>
</p>

## Run

Use it online at https://ramomar.github.io/credentials/, or run it locally.

Open `index.html` directly in any browser (Safari included), or serve the folder:

    python3 -m http.server 5178    # then visit http://localhost:5178

## Use

- Edit on the left; the A4 preview on the right re-paginates live.
- **Download PDF** builds the PDF in the page itself (`pdf-export.js`, using
  the bundled pdf-lib + fontkit in `vendor/`) from the exact preview layout, so
  the output is identical in Safari, Chrome, Firefox, with no print dialog,
  paper-size or margin settings involved. Text stays selectable, links stay
  clickable. (Cmd+P still works as a fallback in Chrome.)
- Edits autosave in the browser (localStorage). **Save JSON / Load JSON** to
  keep versions as files. **Reset** restores the sample content.
  `my-resume.json` is git-ignored, so you can keep your own resume next to the
  app without committing it.
- Bullets: one per line. Group items (under "Details & lists"): one per line;
  append `| https://…` or `| mailto:…` to make an item a green link.

## Details & lists

Each group (Details, Links, Skills, Languages…) can be placed in the header
below the headline, at the top, under a section's heading, or after a section,
and shown as a contact line (items with small icons) or as a small section with
a heading.

## Typography notes

Source Sans Pro glyphs are drawn ~6.9% (regular) / ~5.9% (semibold) above
nominal size with unchanged line metrics, via `size-adjust` in `styles.css`.
Body text is line-broken in `app.js`: no breaks at hyphens, and word spaces may
shrink by up to 20% so a slightly long line still fits.
