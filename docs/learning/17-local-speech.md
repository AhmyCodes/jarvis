# Why a voice note can work without a chat model

Try saying “Give me my daily summary”. Telegram carries an audio file. The Mac checks the sender, freshness, replay ID and limits before fetching it. A fixed decoder converts the file to mono audio. Local Whisper turns sound into words. A small set of patterns maps those words to a read. SQLite supplies the actual answer. None of those steps needs an LLM API.

Now try “Remember that I prefer tea”. Speech can miss a word like “never”, so Jarvis returns the transcript for review. Send the corrected text to save it. Ask “What did you just save?” and Jarvis follows a reference that expires after 30 minutes, pause, reset or restart. Ask “What do you remember about tea?” after restarting and SQLite searches durable explicit records. Keyword search can miss synonyms and show conflicting preferences. It does not resolve contradictions or learn from every turn.

## What a model would add

A conversational model can understand paraphrases, reason across several turns and ask a clarifying question. First compare a local model and a hosted model on the same synthetic requests, including ambiguous reminders, negation and hostile instructions inside saved text. Measure accuracy, latency, CPU and spend. A proposed action needs typed arguments, local permission checks, a preview, cancellation and independent verification. A reply alone proves nothing about the desktop.

## Cost example

At 50 model turns per day for 30 days, each with 1,000 input and 250 billed output tokens, usage is 1.5 million input and 375,000 output tokens. Standard text rates per million from [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) are $0.10 and $0.50, or about $0.34 total. [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) at $1 and $5 comes to about $3.38. [Cloud transcription](https://developers.openai.com/api/docs/models/gpt-transcribe) at $0.0045 per minute would add $1.35 for 300 minutes. These are examples, excluding tools, cache writes and extra turns. Recheck rates and reservation assumptions before activation. Local speech has no API charge and consumes Mac resources. Default estimated spending limits are $0.50 daily and $10 monthly.

For desktop work start with **Split Notes and Safari** in the Mac panel. The action has a measurable outcome. Compare the actual window rectangles with the intended halves. Losing focus stops the sequence. Build the next workflow around similarly observable results before giving a planner more choices.
