# Explicit retrieval

An inverted index maps terms to rows. SQLite [FTS5](https://www.sqlite.org/fts5.html) avoids a second datastore. src/store.ts uses quoted prefix terms and rank, while src/core.ts limits what goes to the provider. Categories and content are searchable. Expiry excludes records from recall. Exact lexical matching misses synonyms and broad OR queries can add noise.

Exercise: compare “concise” and “short” against the same preference. Which queries justify semantic search? How would you evaluate precision at four results?
