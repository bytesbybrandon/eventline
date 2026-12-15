# Data Model: bundle trim

No parsed-model entities change.
`stripComments(source: string): string` is the only new interface; it throws an `Error` naming the offset on unterminated input or on input that contains `\0`.
