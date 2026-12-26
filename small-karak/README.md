# Small Karak

A T-shirt shop. Spreadshop takes the payment, prints, delivers and handles returns, and pays a margin per shirt.

- `shop.json` holds everything you change: put the Spreadshop address in `spreadshop`, or a direct address in each shirt's `link`, and a `price` if you want one shown. The buy buttons switch on by themselves.
- `node build.mjs` makes the pages. Render does this at every deploy.
- The print files are not in this public folder, so nobody can copy them.
