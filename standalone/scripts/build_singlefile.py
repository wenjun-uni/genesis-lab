#!/usr/bin/env python3
"""GENESIS 2.0 单文件构建脚本：默认输出至仓库内 dist/genesis.html，支持 --out 参数指定独立部署路径。"""
import argparse
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, 'src')

def main():
    parser = argparse.ArgumentParser(description='Build standalone GENESIS 2.0 single-file HTML')
    parser.add_argument('--out', default=os.path.join(BASE, 'dist', 'genesis.html'), help='Output HTML file path')
    args = parser.parse_args()

    template_path = os.path.join(SRC, 'index.template.html')
    modules = ['i18n.js', 'data.js', 'simulationEngine.js', 'aiAnalyst.js', 'globeEngine.js', 'uiController.js']

    with open(template_path, 'r', encoding='utf-8') as f:
        html = f.read()

    scripts = []
    for mod in modules:
        with open(os.path.join(SRC, mod), 'r', encoding='utf-8') as mf:
            code = mf.read()
        # 移除仅用于 Node.js 单元测试的本地 require() 路径以兼容单文件浏览器运行
        code = code.replace("const data = require('./data.js');", "const data = root.GenesisData;")
        code = code.replace("const sim = require('./simulationEngine.js');", "const sim = root.GenesisSim;")
        scripts.append(f'  <!-- Module: {mod} -->\n  <script>\n{code}\n  </script>')

    placeholder = '  <!-- INLINE_MODULES_PLACEHOLDER -->'
    assert placeholder in html, 'Missing placeholder in index.template.html'
    final_html = html.replace(placeholder, '\n'.join(scripts), 1)

    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as out_f:
        out_f.write(final_html)

    print(f'Built {out_path} ({len(final_html):,} bytes)')

if __name__ == '__main__':
    main()
