# Import Mermaid

Run `python scripts/mermaid_extract.py SOURCE --out extracted.json`. Accept `.mmd`, `.mermaid`, or Markdown with fenced Mermaid blocks. The parser treats Mermaid as text only: it does not execute JavaScript, click targets or remote links.

Preserve: node labels, edges, edge labels, subgraph meaning, sequence order and state names. Rebuild: layout, shapes, typography, color and spacing. Choose `simplified`, `balanced` or `faithful` before drawing.
