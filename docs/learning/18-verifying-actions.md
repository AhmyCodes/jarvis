# Did Run command work?

Try **Open Calculator**, **Switch to Calculator** and **Tile Calculator and Notes**. They have different success conditions.

| Step | Evidence | What could still go wrong |
|---|---|---|
| Recognize | Editable words and an action hint | A name or negation was misheard |
| Open | macOS returned the expected running app | No usable window appeared |
| Switch | The expected process became frontmost | The desired document was not selected |
| Tile | The preview was approved and every target frame matched within two points | An app can move again later |

A useful regression test moves the first window while the second is settling. V0.8 could later accept the old preview after the first window moved back. V0.9 retires the preview permanently. The user must see the plan again before more moves.

Telegram has a similar distinction. A successful poll only proves network reachability. A voice receipt shows processing. A reply receipt shows Telegram acceptance. Only a phone-side check proves display.

## A fair performance comparison

Use the same display, windows and starting positions. Time five manual layouts and five assisted ones, alternating the order. Include preview and recovery time. Count failures separately and compare median elapsed time. Record idle CPU separately from speech and layout bursts. Never use a synthetic result as a claim about the owner’s live desktop.
