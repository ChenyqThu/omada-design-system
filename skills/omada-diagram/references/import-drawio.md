# Import draw.io

Run `python scripts/drawio_extract.py SOURCE --out extracted.json`. The extractor supports `.drawio`, `.xml`, `.drawio.svg`, and PNG metadata when diagrams.net XML is present.

Treat coordinates, pastel fills and manual connector bends as hints, not truth. Preserve semantic labels, parent/group relationships and edge direction. Rebuild on the 4px grid with Omada tokens and direct labels.
