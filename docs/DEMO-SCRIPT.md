# Cross-session memory demo (about 3 minutes)

Proves the rule-book requirement: **close, reopen, it remembers.**
Status: written from the code, **not yet rehearsed against live Geniffy and Gemini**. Rehearse once before 26 Dec. Gemini wording varies; what matters is that the answer reflects what was saved.

## Before you start
- `.env` has `GENIFFY_API_KEY` and `GEMINI_API_KEY`. `npm run dev` is running with a seeded database.
- Use a brand-new email so the shopper's space starts empty.
- Two browser windows ready: a normal one (Session 1) and a private one (Session 2).

## Session 1: teach it
1. `/signup`. Tick the personalisation consent box. Say: "Consent is asked up front and can be switched off any time."
2. `/fit-passport`. Choose a relaxed fit and a style, add a past purchase like *Tantu, M, fit well*. Save. Say: "Measurements stay in Postgres. Only preferences go to memory."
3. `/concierge`. Type: *"I want a linen shirt for work. I don't like tight collars and I usually take M in Tantu."* Point at the line under the reply showing memory was checked and the chat saved.
4. Open `/account/memory`. Show the saved memories and the activity panel. Say: "Everything it remembers is listed here, with where it came from."

## Close it
5. Sign out. **Close the window completely.** Say: "Nothing is in the browser. The memory lives in this shopper's own Geniffy space."

## Session 2: it remembers
6. Open the private window, log in with the same account.
7. `/concierge`. Ask: *"What size should I get in a shirt?"* Say: "Recall runs before the model answers." Expect the reply to use the size and collar preference from Session 1, without being told again.

## Control it (bonus criteria)
8. `/account/memory`. Open one memory, show its source sentence, **correct** it (for example M to L). Ask the concierge the same question: the answer should follow the correction.
9. **Forget** one memory, then ask again: that detail is gone.
10. **Forget all** (or Erase my data). Ask once more: the concierge now starts from nothing. Say: "Orders are kept for accounting; everything used for personalisation is gone."

## If something fails live
- Geniffy unreachable: the chat still answers and says memory was unavailable. Show that as the graceful path, then retry.
- Gemini unreachable: the chat reports it clearly. The `/account/memory` steps still prove the memory layer on their own.
- Keep a short screen recording of a clean run as the backup.

## Optional: the spatial moment (30 seconds)
Open any shirt, for example the Oxford formal shirt. Pick a size and press **View in 3D**. Switch from M to XXL: the shirt grows to scale, and the measurements below it change with it. Press a numbered point to see which measurement it is. Say: "This is drawn from the size chart, and every number is also in the table. It is an illustration, not a simulation of cloth."
