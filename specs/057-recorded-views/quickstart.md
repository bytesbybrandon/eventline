# Quickstart: loose ends on the board

1. Build the site: `node products/eventline/scripts/build-site.js`, and serve `products/eventline/site/`.
2. Open the playground with the browser storage key `eventline.showUnused` cleared, and paste a model with:
   - a command recording `order-placed` and `readmodel Orders(id) = [order-placed]` that nothing reads;
   - `readmodel Profiles(id) = [user-created]` where nothing records `user-created`;
   - `payment-received { id } -> billing -> charge(id)` and `readmodel Payments(id) = [payment-received]`;
   - `worker idle` that no policy runs.
   Expected with "Show loose ends" off: `Orders` and `Payments` are drawn; `Profiles` and `idle` are not.
3. Tick "Show loose ends". Expected: `Profiles` and `idle` appear.
4. Run `npm test` from the root.
