How the valley in "How a site is scored" was made. Run from the project root, in this order:

    mkdir -p film/tiles
    python3 tools/valley/get.py     # Sentinel-2 photograph and Copernicus heights, about 140 MB
    python3 tools/valley/bake.py    # heights onto the valley's own grid
    python3 tools/valley/color.py   # photograph onto the same grid
    python3 tools/valley/pack.py    # removes clouds, traces the river, writes public/data/valley and src/data/valley.json

Needs numpy, scipy and Pillow, and `cwebp` on the path. `film/` holds working files and can be deleted afterwards.

The satellite pictures in the Lender Risk Report come from `python3 tools/report/strip.py` (about 48 MB, same needs). `public/images/study-report.webp` is a screenshot of the live scene on the home page.

The site serves the large photographs as AVIF. After a rerun, convert them with sharp, which Astro already brings, and delete the WebP files: `photo-4096` and `photo-2048` at quality 47 and 50, `report-valley` at 46. `study-report-1000.webp` is `study-report.webp` at 1000 pixels wide.

`public/fonts/noto-deva-var.woff2` holds only the Nepali letters the site uses. Before adding new Nepali words, cut it again from the full Noto Sans Devanagari with `pyftsubset`.
