# Fonts

The site serves these files itself, so a build never needs Google Fonts (#53). All three families are under the SIL Open Font License (the `OFL-*.txt` files).

Source: the `ofl/` folder of github.com/google/fonts. To make the files again:

```sh
# Keep only the weights the site uses (variable fonts).
python3 -m fontTools.varLib.instancer 'CormorantGaramond[wght].ttf' wght=400:500 -o cg.ttf
python3 -m fontTools.varLib.instancer 'CormorantGaramond-Italic[wght].ttf' wght=400:500 -o cgi.ttf
python3 -m fontTools.varLib.instancer 'SofiaSans[wght].ttf' wght=300:600 -o ss.ttf
# Latin + Cyrillic, all OpenType features (the Russian `locl` forms in globals.css need them), no hinting.
# Hinting tables make FreeType round the advances, and the text then sets wider than on Google Fonts.
U='U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0301,U+0304,U+0308,U+0329,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2000-206F,U+20AC,U+2116,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
pyftsubset cg.ttf --unicodes="$U" --layout-features='*' --no-hinting --flavor=woff2 --output-file=CormorantGaramond-Variable.woff2
# The same for cgi.ttf, ss.ttf, IBMPlexMono-Regular.ttf and IBMPlexMono-Medium.ttf.
```
