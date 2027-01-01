# The diagrams in the README

Change a `.mmd` file, then draw it again, light and dark, with [Mermaid’s command line](https://github.com/mermaid-js/mermaid-cli):

```bash
for name in system yes sign-speak; do
  for look in light dark; do
    npx --yes @mermaid-js/mermaid-cli -i .github/diagrams/$name.mmd -o .github/assets/$name-$look.png -c .github/diagrams/mermaid-$look.json -b transparent -s 2
  done
done
```

Their colours are Kakite’s own and stand in `mermaid-light.json` and `mermaid-dark.json`.
