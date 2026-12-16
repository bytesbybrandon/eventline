# Data Model: keyword highlighters

- **Keyword**: `{ word, after }` from `lib/keywords.js`, unchanged.
- **declarationPattern(list = KEYWORDS)**: returns the string `^(\s*)(word(?=after)|...)`, in list order; group 1 is the indent, group 2 the keyword.
