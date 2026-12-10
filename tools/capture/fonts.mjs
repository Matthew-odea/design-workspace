// Reading fonts with fontkit, shared by capture.mjs (Node, fonts from the network) and page.mjs (the extension, fonts the
// page fetched): what a font file calls itself, and icon fonts' glyphs as SVG paths.
import { create } from 'fontkit';

// Icon fonts, by the family named inside the file. The second line is the phone app's icon sets (@expo/vector-icons);
// an Expo web build names them in lower case on the page (ionicons, material-community), so those are there too.
export const ICON_FONT = new RegExp(/Material (Icons|Symbols|Design Icons)|Google Symbols|Font ?Awesome/.source + // version 4 is "FontAwesome" (Loxo's profile)
  /|^"?(Feather|Ionicons|anticon|AntDesign|Entypo|EvilIcons|Fontisto|fontisto|fontcustom|octicons|Octicons|simple-line-icons|zocial|ionicons|material-community|material|feather|entypo|evilicons|foundation)( \d+)?"?$/.source); // "AntDesign 2": see app/server.mjs

// The family a font file names itself, which Figma knows it by. Sites load fonts under private names (next/font calls
// IBM Plex Mono "plexMono"), which neither Google Fonts nor Figma knows (see prepare). A variable font's first family
// name can be its default instance's ("Mona Sans ExtraLight"), which Figma lacks.
// A name that isn't one (react.dev's Optimistic Text calls itself ".\x7f") is no name: the page's own stays.
export const fontFamily = (font) => {
  const name = font.familyName === 'System Font' ? 'SF Pro' : (font.getName('preferredFamily') ?? font.familyName); // macOS's own file for Apple's font
  return /^[\p{L}\p{N}][\p{L}\p{N} ._'&+-]*$/u.test(name ?? '') ? name : undefined;
};

// Open the font with its FILL axis set. fontkit's own getVariation() breaks on WOFF2 files, and the
// setting only takes effect before the first glyph is read, hence a fresh copy each time.
function openIconFont(bytes, fill) {
  const font = create(bytes);
  if (font.fvar) font.variationCoords = font.fvar.axis.map((a) => (a.axisTag.trim() === 'FILL' ? fill : a.defaultValue));
  return font;
}

// The layers of a colour font's glyph. fontkit's own glyph.layers comes back empty for a WOFF2 font once it has
// read a layer glyph before (its WOFF2 _getBaseGlyph doesn't return the cached one), so look them up here.
function colourLayers(font, id) {
  const base = font.COLR.baseGlyphRecord.find((r) => r.gid === id);
  const records = base ? font.COLR.layerRecords.slice(base.firstLayerIndex, base.firstLayerIndex + base.numLayers) : [];
  return records.map((r) => ({ glyph: font._getBaseGlyph(r.gid) ?? font._glyphs[r.gid], color: font.CPAL?.colorRecords[r.paletteIndex] }));
}

// Each icon findIcons() asked for, as an SVG glyph, from the icon fonts the page loaded ({ familyName, bytes, url }).
// faceFiles maps a family to the file its @font-face names, for two files that call themselves the same family.
export function iconGlyphs(wanted, iconFonts, faceFiles) {
  const glyphs = {};
  const fonts = {};
  for (const key of wanted) {
    if (key.startsWith('fa|')) {
      // Split into subsets by character range, so find the file of the right weight that has this character.
      const [, family, weight, code] = key.split('|');
      // Version 4's "FontAwesome" is only a name for version 7's files, which call themselves "Font Awesome 7 Pro".
      const all = iconFonts.filter((f) => /Font ?Awesome/.test(f.familyName));
      const own = all.filter((f) => f.familyName.startsWith(family));
      const files = (own.length ? own : all).map((f) => (f.font ??= create(f.bytes)));
      const font = [...files.filter((f) => `${f['OS/2']?.usWeightClass}` === weight), ...files].find((f) => f.hasGlyphForCodePoint(+code));
      if (!font) continue;
      const glyph = font.glyphForCodePoint(+code);
      glyphs[key] = { em: font.unitsPerEm, advance: glyph.advanceWidth, ascent: font.ascent, descent: font.descent, paths: [{ d: glyph.path.scale(1, -1).toSVG() }] };
      continue;
    }
    const [family, fill, name] = key.split('|');
    const file =
      iconFonts.findLast((f) => f.url && f.url === faceFiles[family]) ??
      iconFonts.findLast((f) => f.familyName === family) ??
      iconFonts.findLast((f) => f.familyName.startsWith(family));
    if (!file) continue;
    const font = (fonts[`${family}|${fill}`] ??= openIconFont(file.bytes, +fill));
    // fontkit can't lay out some variable fonts once an axis is set (Google Symbols), so then try the default instance.
    let run;
    for (const open of [() => font, () => (fonts[`${family}|default`] ??= create(file.bytes))]) {
      try {
        run = open().layout(name).glyphs;
        break;
      } catch {}
    }
    if (run?.length !== 1 || !run[0].id) continue; // no ligature for this name, or no glyph for it in this file
    // Font units point up from the baseline; SVG points down from the top. The glyph fills the em square.
    const em = font.unitsPerEm;
    const d = (glyph) => glyph.path.scale(1, -1).translate(0, em).toSVG();
    // A colour font (Material Icons Two Tone) leaves the icon's own glyph empty and draws it as layers of other
    // glyphs, each in a colour of its own, or in the text colour when the layer has none.
    try {
      const layers = !run[0].path.commands.length && font.COLR ? colourLayers(font, run[0].id) : [{ glyph: run[0] }];
      glyphs[key] = {
        em,
        paths: layers.map(({ glyph, color: c }) => ({ d: d(glyph), color: c && `rgba(${c.red}, ${c.green}, ${c.blue}, ${c.alpha / 255})` })),
      };
    } catch {} // a glyph fontkit can't read, so the icon shows as its name

  }

  return glyphs;
}
