# Sand Fox, the Home screen widget

An Android Home screen widget for the Claude app: the Sand pet's arctic fox as a small pet of its own.
Made with the Claude app's widget builder; it lives as a private artifact, not on the GitHub Pages site.

- **What it shows:** the word for what the fox is doing (Happy, Fine, Bored, Hungry, Sulking, Asleep), the fox itself
  (its height, ears and eyes follow the word), three drives as bars (energy, trust, calm), and a diary of what happened.
- **What you can do:** Feed, Play, and open or shut the diary. Care earns trust; energy falls by itself; boredom rises
  until it plays. It sleeps from 22:00 to 07:00.
- **What it is not:** it is not connected to the fox on the live page. A widget cannot read a browser tab, so the two
  foxes have separate states. The drives are the same idea as the host model's, with simpler rules.
- **Look:** the builder's warm palette, not the Hex suit.

Files: `widget.js` (the widget), `widget.json` (its name and settings), `look.json` (the art direction the builder
asked for). The builder's own generated files are not kept here.

Checked by the builder's checker only (all four sizes, light and dark, after taps). Not seen on a phone.
