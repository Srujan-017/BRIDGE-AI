# Demo script (under 3 minutes)

## Set up

- Open the app with `?demo=1` on the end of the address. A blue bar says replies are recorded.
  **Say so out loud.** Recorded replies cover the four samples: Simple level, the suggested
  questions, all three languages. Anything else goes to the live service.
- Phone: charged, volume up, notifications off. Check that Listen has a Kannada voice
  (Chrome on Android usually does; many computers do not).
- Print one sample for the live camera scan.
- Record a backup video of this script beforehand.

## The script

| Time | Do | Say |
|---|---|---|
| 0:00 | Home screen | "Official papers hide what you need to do. BridgeAI turns one into plain language and next steps." |
| 0:20 | Scan the printed sample (live) | "A photo is enough. Our own server reads it; the photo is not sent to the AI." |
| 0:45 | Review screen | "You check the text first. Doubtful words are underlined." |
| 1:00 | Start again, open **Scholarship notice**, explain | "Short, plain, and it says it was written by AI." |
| 1:20 | **Verify**, open a source chip | "Every date and amount is traced to its sentence. This date can be read two ways, and we say so." |
| 1:45 | **Act**, tick a step | "A checklist, and an eligibility check that never decides for you." |
| 2:00 | Switch to ಕನ್ನಡ, ask "ಕೊನೆಯ ದಿನಾಂಕ ಯಾವುದು?" | "Ask in your language. If the paper does not say, neither do we." |
| 2:25 | Listen, then Save | "It reads aloud, and saves only if you agree." |
| 2:45 | Close | "Understand the information. Own the next step." |

## Numbers you may quote, with their limits

From [eval/report.md](../eval/report.md) and CI, on **12 invented documents** written by the team:

- 0 wrong dates or amounts shown without a warning
- 36 of 36 answerable questions right; 24 of 24 unanswerable ones declined
- 12 of 12 planted difficulties flagged (after one prompt fix)
- About 4 seconds to explain and 1.4 seconds to answer (median)
- OCR character errors 0% to 1.9% on average, on **computer-drawn** pages

Say "on our small test set". These are not real-world accuracy, no users have tested it yet, and
the replies mostly came from the smaller fallback model.

## Screenshots for the deck

In [docs/screenshots](screenshots/). Remake them with:

```powershell
cd frontend; $env:SCREENSHOTS=1; npx playwright test screenshots --project=phone; Remove-Item Env:SCREENSHOTS
```

## Questions judges may ask

- **"Can it be wrong?"** Yes. That is why every value is traced to the original and checked, and
  the person is told to confirm on the original. In testing, the small model once said a 15-day period started
  on receiving a letter, not on its date. Number checks cannot catch that.
- **"What happens to my document?"** Not stored on our server. The text goes to Google's Gemini;
  personal numbers are hidden first. Names and addresses are not.
- **"Which languages?"** English, Kannada, Hindi. Native-speaker review is still to be done.
