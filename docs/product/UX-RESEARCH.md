# UX research and redesign (Dec 2026)

**Why.** The owner reviewed the screens and found Hoje, Check-in, Semana and the weekly review visually polluted. Example: every task carried three full-width buttons, every block had a box around it, and buttons used the pixel font.

**What was done.** We looked at the apps people use for the same job, what their users praise and complain about, and the design guidance behind them. Then we redesigned the daily loop.

## What the best apps do, and what users say

| App | Praised for | Complained about | Lesson for Life Quest |
|---|---|---|---|
| **Streaks** (Apple Design Award) | Minimal screen; one tap completes a habit; ~4.8 on iOS | A cap on habits that isn't explained | One tap to complete. The rest stays out of sight. |
| **Daylio** | Check-in in a few taps: a mood, then a few icons, no typing; extras such as photo and note are optional | An early rating prompt | Check-in as a short sequence of big choices. Writing is optional and comes last. |
| **Productive** | Clean look; habits grouped as morning / afternoon / evening | Paywall after setup | Group today by period instead of one long list. |
| **Finch** | Gentle tone; no scolding for unfinished goals; the pet celebrates wins | A day can look daunting with 20+ goals | Celebrate what was done. Never shame. Keep the visible list short. |
| **Habitica** | Gamification helps some users | Overwhelming for non-gamers: HP bars, gear and stats sit between users and their habits; long task lists recreate the overwhelm; RPG setup made new users quit | Keep the game in the World tab. Today shows a single level chip, not HP or coins. |
| **Duolingo** | Home redesigned as a path with a clear next step. Core tabs refresh: fewer type styles and whitespace instead of boxed containers raised engagement | Streak pressure | A clear next step on top. Whitespace instead of boxes. Few type styles. |
| **Fabulous** | A visible roadmap of progress | Dense text; many tactics with no fit; asks for data before showing value | Each screen does one thing; text is short. |
| **Way of Life** | A calendar of coloured dots without a streak counter: the pattern matters more than the run | Dated visuals | Weekly dots, not streaks. |

Evidence on how tracking feels:
- UCL (2025) studied 13,799 negative posts about fitness and calorie-tracking apps. Users reported shame, being "pestered" by notifications, and quitting after missed streaks or targets. The authors recommend less blame-driven feedback and more intrinsic motivation.
- Writers on streak anxiety note that a reset to zero feels worse than never starting. Forgiving trackers keep history visible and make misses recoverable.

Design guidance:
- **Progressive disclosure** (Nielsen): show the basics first and reveal details on demand; avoid too many layers.
- **Apple's design tips:** controls at least 44 × 44 pt, text at least 11 pt, ample contrast, controls close to what they change.

## Principles applied

1. **One clear next step per screen.** Today opens on what to do now, and each check-in or review screen asks one thing.
2. **One tap to complete.** Each activity has a single check control. The 2-minute version and "not today" are one tap away in the row's details, not three buttons on every card.
3. **Group by period** (manhã / tarde / noite). Show today's count, not a wall.
4. **Whitespace, not boxes.** Lists use hairline separators; only surfaces that act get a container. There is one primary button per screen.
5. **Two type voices.** The pixel font is for titles and numbers (the game's voice); Inter is for everything people read or tap.
6. **Forgiving by design.** No red marks for "not done", no streak counter, weekly dots, wins celebrated, and the reason for a miss is optional.
7. **Progressive disclosure.** The line to the goal, the anchor and the 2-minute version appear when a row is opened. Goal details live under "Detalhes".
8. **The game stays in its tab.** Daily screens show a level chip only.
9. **Short sequences beat long forms.** Check-in and the weekly review become one question per screen, with progress "1 de 4" and back.

## Screen changes

| Screen | Before | After |
|---|---|---|
| Hoje | XP panel + a big button + a card per task with 3 full-width buttons | Header with level chip and "2 de 3 hoje"; the next step highlighted; rows per period with one check; tap a row for details, 2 min and "hoje não"; a quiet "Fechar o dia" |
| Check-in | Long form: every task with 3 buttons and a wall of reasons | One activity per screen with three big choices (Fiz · 2 min · Não deu); "o que atrapalhou" only after "Não deu", skippable; a sentence at the end; summary |
| Semana | All 7 days stacked, two big buttons, panels | The week strip selects a day; one line of consistency; goals as compact rows; review offered as one card when it makes sense |
| Revisão | Everything on one page | A path of single questions: summary → wish 0–10 → "se fosse fácil" → obstacle → hypothesis (agree or correct) → one sentence |
| Metas | Long cards with every field | Each goal shows title, progress and the week. Price, if-then, realism and activities sit under "Detalhes". The vision shows 3 lines with "ler tudo" |
| Foco e guarda | 24 rows × 2 buttons | Choose the mode at the top (Foco or Guarda); each area is a single tappable row |
| Global | Pixel font on buttons, 2px borders everywhere | Inter on buttons and body, softer surfaces, hairline lists, one primary action |

## Sources

- unstar.app, "Habit tracker apps ranked 2026" (Streaks, Habitica, Productive, Way of Life, HabitBull)
- Engadget, Finch review
- screensdesign.com, Daylio showcase
- habi.app, Habitica alternatives (written by a competitor)
- habitdoom.com, streak anxiety (written by a competitor)
- UCL News (Oct 2025), emotional strain of fitness and calorie apps
- Duolingo blog: new home screen design; core tabs redesign
- The Behavioral Scientist, Fabulous critique
- The Decision Lab, progressive disclosure
- Apple Developer, design tips
- ChoosingTherapy, Habitica review
- AppleInsider, Structured review
