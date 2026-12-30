#!/usr/bin/env python3
"""Assembles modular GENESIS source files into a single self-contained Canvas HTML deliverable."""
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, 'src')
OUT = os.path.abspath(os.path.join(BASE, 'dist', 'genesis.html'))

def main():
    template_path = os.path.join(SRC, 'index.template.html')
    modules = ['data.js', 'simulationEngine.js', 'globeEngine.js', 'uiController.js']

    with open(template_path, 'r', encoding='utf-8') as f:
        html = f.read()

    scripts = []
    for mod in modules:
        mod_path = os.path.join(SRC, mod)
        with open(mod_path, 'r', encoding='utf-8') as mf:
            code = mf.read()
        code = code.replace("const data = require('./data.js');", "const data = root.GenesisData;")
        scripts.append(f'  <!-- Module: {mod} -->\n  <script>\n{code}\n  </script>')

    bundle = '\n'.join(scripts)
    placeholder = '  <!-- INLINE_MODULES_PLACEHOLDER -->'
    assert placeholder in html, 'Placeholder not found in index.template.html'
    final_html = html.replace(placeholder, bundle, 1)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as out_f:
        out_f.write(final_html)

    print(f'Built {OUT} ({len(final_html):,} bytes)')

if __name__ == '__main__':
    main()
