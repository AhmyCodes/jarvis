# Reserve before awaiting

A cloud request may be billed even if the socket closes. src/core.ts records a conservative estimate synchronously in src/store.ts, limits output and uses actual reported tokens when available. Failed calls can tie up budget. A cheaper optimistic design risks overspend.

Exercise: set a zero daily budget in a test and prove /tasks still works. How would two replicas race? Which [usage fields](https://developers.openai.com/api/docs/guides/reasoning) include internal reasoning?
