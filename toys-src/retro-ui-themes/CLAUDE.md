# Lacquer, Onebit and Bevel

Three looks for TiddlyWiki after old desktops, published in the plugin library (`/tiddlywiki`):

| Look | After | Package (edited in place: this is the source) |
|---|---|---|
| Lacquer | Mac OS X Aqua, 2001 | `plugins/jermolene/lacquer`, a plugin, as it also provides controls to use in tiddlers |
| Onebit | Macintosh, 1985 | `themes/jermolene/onebit` |
| Bevel | Windows 95 | `themes/jermolene/bevel` |

They began in a claude.ai chat in December 2026 as standalone explorer pages that exported a plugin or theme. The explorer is now part of each package, and the pages aren't published. `originals/` keeps them for reference, as they hold the code that generated the stylesheets and Onebit's bitmaps, along with the script and glyphs that made Onebit's fonts.

## In each package

- `settings.multids`: the defaults, one shadow tiddler per setting. `settings` is the tab in the control panel.
- `parameters`: a dictionary giving each setting's `min max step kind group`. The kinds are `number`, `hue` (wraps round), `choice` (jumps), `colour` (Onebit's ink and paper, which change together to a pair from its `colours` tiddler; `min` is the position in the pair) and `fixed` (never varied).
- `variables`: turns the settings into CSS custom properties. The stylesheet transcludes it into `:root`. When the variable `cell` names a tiddler, it reads the settings from that tiddler's fields instead, which is how each preview in the explorer gets its own look.
- `specimen`: what a preview shows.
- `explorer` and `explorer-styles`: **generated** from the templates here by `node build-explorers.mjs`. Edit the templates, not these.

Raise the version in `plugin.info` to release a change.

## The explorer

Randomise, Undo, Reset, a 3×3 grid of variations, locks for groups of settings, and copying and pasting settings as JSON. It has to be wikitext, because TiddlyWiki doesn't load JavaScript modules from themes. The packages need TiddlyWiki 5.3.2, for `<%if%>`. There is no random number operator in it, so numbers come from the digits of a SHA-256 hash of the time and the setting's name. The neighbours are the fields of `$:/temp/jermolene/<name>/explore/<n>`, and undo keeps earlier settings in `$:/temp/jermolene/<name>/undo/<n>`, so neither is saved with the wiki. Undo doesn't record changes made with the sliders.

## Gotchas

- Fonts are embedded with `<<datauri>>` and need exactly the types `font/ttf` or `font/woff2` to be base64-encoded.
- A theme's shadow tiddlers only take effect while it is selected. Onebit and Bevel rely on this to override `$:/palette`.
- `:root{{{…}}}` parses as a filtered transclusion: keep the spaces in `:root{ {{…}} }`.
- Wikitext turns a bare `data:` URL into a link, which disappears from a `<style>` element. Write it with a `$text` widget, as Onebit's `ob-url` does.
- The `$range` widget uses `increment`, not `step`.
- An unbalanced `[` in a CSS custom property swallows the rest of the stylesheet.
- W95FA is only crisp at whole-pixel scales, and Bevel's icons have fixed colours, so it has no High Contrast scheme.

## Testing

```
./build-wiki.sh          # the demonstration wiki, wiki/output/index.html
node test.mjs            # drives each explorer; pictures in out/
node dropdowns.mjs       # pictures of the main dropdowns, to check by eye
```

## Fonts

All free: Onebit Sans is original, Chicago Kare is by Duane King (MIT, with its units per em changed to 768), and W95FA is by Alina Sava (SIL OFL 1.1, in `licences/`).

The published demonstration wikis are separate: `demo-wikis/{lacquer,onebit,bevel}` in the repo root, built by `bld.sh`. The wiki in this folder holds all three looks and is only for the tests.
