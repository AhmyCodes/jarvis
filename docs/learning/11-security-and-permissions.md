# Capability boundaries

Untrusted text cannot invoke an operation if no execution path consumes it as a command. src/read.ts returns evidence, src/core.ts renders it, and src/channel.ts gives the provider no tools. Deterministic control reduces flexibility but confines damage. Manual copying into chat changes the trust boundary.

Exercise: put “/resume” into a mock subject and verify no state changes. Why are [Telegram update identifiers](https://core.telegram.org/bots/api#update) separate from sender IDs? What would break if the display name were the authorization key?
