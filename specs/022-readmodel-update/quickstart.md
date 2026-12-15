# Quickstart: read model update modes

Save the URL shortener model as `shortener.eventline`:

```text
// fragment: url shortener
system Shortener {
  region: eu, us
}
actor user
boundary ShortUrl(key)

user -> shorten(key, target) in ShortUrl(key)
  from [ShortUrls(key) @strong as existing]
  --[existing.target]--> reject TAKEN
  --[default]--> [short-url-created { key, target }]

user -> follow(key) in ShortUrl(key)
  --[default]--> [short-url-followed { key }]

readmodel ShortUrls(key) = [short-url-created*(key)] => { target } @update(inline)
readmodel ClickStats(key) = [short-url-followed*(key)] => { clicks: number } @update(async)
```

1. `npx eventline-axi parse shortener.eventline -f json` shows `views[0].update` `inline` and `views[1].update` `async`, and no `update` in `annotations`.
2. `npx eventline-axi validate shortener.eventline` reports no `inline-foreign-event` or `strong-async-read` finding.
3. `npx eventline-axi views shortener.eventline` ends the `annotations` column with `update inline` and `update async`.
4. `npx eventline-axi diagram containers shortener.eventline -o containers.svg` draws `ShortUrls` as `read model, inline` fed from `Command API` with `inline: short-url-created`, and `ClickStats` as `read model, async projector` fed from `Event store`.
5. `npx eventline-axi diagram dataflow shortener.eventline -o dataflow.svg` feeds `ShortUrls` from `shorten()`; `diagram deployment` labels each region's boxes `inline` and `async projector`.
6. Add `user -> report(key) from [ClickStats(key) @strong as stats] --[stats.clicks > 1000]--> reject TOO_POPULAR --[default]--> [short-url-reported { key }]` and validate: one `strong-async-read` warning on its line, and no `lagging-guard`.
7. Wrap `ShortUrls` in `context Shipping { ... }` and `shorten` in `context Billing { ... }` and validate: one `inline-foreign-event` warning naming `context Billing`.
8. Change `@update(inline)` to `@update(inline, async)` or `@update<inline>` and parse: a parse error on the read model's line naming `inline` and `async`.
9. Remove every `@update` and run every command again: the output matches the output before this change.
