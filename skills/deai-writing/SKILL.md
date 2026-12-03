---
name: deai-writing
description: Write and rewrite English prose that reads like a person, not a model. Use before drafting an article, TTS voiceover, caption, or any publishable English copy; also use when MRL-1 or `deai-check` reports B8, B9, W7, or W8, or when the user says “too AI”, “sounds generated”, or “rewrite this”.
---

# De-AI Writing

The gate catches patterns after the draft exists. This skill prevents them while
you write, and gives you a rewrite method when the gate fires. A clean scan is
the floor, not the goal: the reader should finish a paragraph knowing one more
concrete thing.

## Before the first sentence

Answer these three questions in notes, not in the draft:

1. **What does the reader see or hear?** A place, a person, an object, a number
   on a screen. If the answer is an abstraction, find the concrete thing first.
2. **What is the smallest hard fact?** A date, a price, a distance, a version, a
   quoted line. If there is no fact, the paragraph is not ready.
3. **Who does what?** Name the actor and the verb. Prefer “TSMC raised the
   price” over “prices were adjusted”.

Then write one sentence per thing. Open on the image or the fact, not on the
significance of the image or fact.

## The six patterns

| Pattern                      | What it looks like                                                                         | What to do                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **AI vocabulary**            | leverage, utilize, facilitate, delve, seamless, robust, unlock, foster, cultivate          | Name the action: “use”, “run”, “cut”, “open”, “build”. If the plain verb is weaker, the sentence needs a fact, not a bigger word. |
| **Chatbot residue**          | “Let’s dive in”, “Great question”, “I hope this helps”, “As of my last update”             | Delete the wrapper. Start on the point.                                                                                           |
| **Empty transition**         | “It’s worth noting that”, “Needless to say”, “At the end of the day”, “When it comes to”   | Delete the frame and keep the sentence underneath.                                                                                |
| **Binary contrast**          | “It’s not just a factory, it’s a symbol”; “not X but Y”                                    | State the two facts in sequence, then let the reader draw the conclusion. “The factory closed in 1998. The crane stayed.”         |
| **Triplet / summary closer** | “faster, cheaper, easier”; “In conclusion”; “The bottom line is”                           | Keep the two claims you can support. End on the last concrete fact or an action, not a bow.                                       |
| **Inflated significance**    | “pivotal moment”, “stands as a testament”, “underscores the importance”, “experts believe” | Replace the significance claim with the evidence that made you think it matters. Name the expert or cut the attribution.          |

Some words in the vocabulary list have a normal technical life: `harness`, `ecosystem`, `landscape`, `journey`, `fundamentally`. The article scan does not block the bare word. It warns on the cliché: “harness the power”, “rich ecosystem”, “evolving landscape”, “journey of discovery”, “fundamentally changes”. Keep the noun when it names a real thing; rewrite the sentence when it is decoration.

## Rewrite loop

When a finding appears, do not swap a synonym and rerun. Rewrite the whole
sentence:

1. **Locate the claim.** What is the sentence trying to tell the reader?
2. **Add the missing fact.** A name, number, date, place, or action. If you do
   not have it, ask or cut the sentence. Never invent it.
3. **Rewrite the sentence around that fact.** Keep the subject and verb close.
   One sentence, one thing.
4. **Read it aloud.** If you stumble, the reader will too.
5. **Rerun the gate.** `node scripts/deai-check.mjs <file>` for a draft, or
   `node scripts/mrl-article-check.mjs --file articles/<slug>.md` for an
   article.
6. **Reread the full passage.** A clean sentence in a hollow paragraph still
   fails the reader test.

Example:

> Before: “The building is not just a landmark, it’s a testament to the city’s
> pivotal role in the industry.”
>
> After: “The building opened in 1921. For 40 years, ships were assembled in the
> hall behind it.”

The second version makes a smaller claim and gives the reader something to
check.

## Em dashes

Use a period, comma, or colon. An em dash is allowed when it is doing real work
(an aside, a correction, a quoted title), but the article limit is **3 per
1,000 prose words**. The article scan excludes Sources, tables, block quotes,
headings, code, direct quotations, and numeric ranges such as `5—10`; voiceover
keeps quotations because the speaker says them. It does not exclude a dash you
used because you did not want to choose a punctuation mark.

## Completion

A draft is ready to leave this skill when:

- `deai-check` or MRL-1 reports **no B8/B9 blockers**;
- W7 is under 3 per 1,000 prose words and W8 has no unexplained hit;
- every section has at least one proper noun, number, date, or on-site action;
- reading the first sentence and the last sentence in sequence still makes
  sense without the middle;
- you can point to the fact behind every significance claim.

W9 (information density) stays a human judgement: for each paragraph, ask what
new fact, number, or analysis it adds. Delete the paragraph if the answer is
“none”.

## Division of labour

- This skill writes and rewrites the prose.
- `mrl-article-check` / `deai-check` decide whether a blocker remains.
- The human editor decides whether the piece is interesting, fair, and worth
  publishing. A clean gate does not replace that judgement.
